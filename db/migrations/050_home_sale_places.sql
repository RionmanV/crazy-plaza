\set ON_ERROR_STOP on
BEGIN;
SELECT pg_advisory_xact_lock(514918732);
SET LOCAL ROLE crazy_plaza_owner;
SELECT NOT EXISTS(SELECT FROM plaza.schema_migrations WHERE version='050_home_sale_places') AS pending \gset
\if :pending
-- 캠핑카 as a car of your own (sold at the 자동차 가게).
ALTER TABLE plaza.user_gear DROP CONSTRAINT user_gear_item_id_check;
ALTER TABLE plaza.user_gear ADD CONSTRAINT user_gear_item_id_check
 CHECK(item_id IN ('hook','bamboo','arrow','straw','leather','ironHelmet','ironSuit','jetHelmet','jetSuit','padding','santaHat','santaSuit','sunglasses','roundGlasses','aiGlasses','scarf','furCoat','headset','rewind','decoy','magnet','banana','portal',
  'myCar','myBike','myRetona','myCybertruck','myBicycle','myScooter','myCamper','aiDuck',
  'frogHood','jellyHat','dandelionHat','berryBeret','mushroomHat','moonPin','cloudCrown',
  'tangerineBeanie','starWitchHat','aviatorHat','catToastHat','fireflyBand','diveHelmet','pinwheelCap',
  'starCape','sailorKnit','trailVest','berryCardigan','stadiumJacket','fireflyPoncho','yellowRaincoat',
  'galaxyPuffer','cloudVest','pilotJacket','greenhouseApron','auroraHanbok','pearlWetsuit','sunsetWindbreaker','wizardHat','wizardCloak'));
ALTER TABLE plaza.car_dealer DROP CONSTRAINT car_dealer_item_check;
ALTER TABLE plaza.car_dealer ADD CONSTRAINT car_dealer_item_check
 CHECK(item IN ('myRetona','myCar','myCybertruck','myBike','myBicycle','myScooter','myCamper'));
INSERT INTO plaza.car_dealer(item,price,position)
 SELECT 'myCamper',20000,coalesce(max(position)+1,0) FROM plaza.car_dealer HAVING count(*)<16
 ON CONFLICT(item) DO NOTHING;

-- 집 팔기: what the owner paid (80% comes back when sold), and when the owner was last in the
-- plaza (a home whose owner has not come for two weeks is sold by itself).
ALTER TABLE plaza.homes ADD COLUMN paid bigint CHECK(paid BETWEEN 0 AND 1000000000);
ALTER TABLE plaza.homes ADD COLUMN owner_seen timestamptz;
UPDATE plaza.homes SET paid=price,owner_seen=now() WHERE owner IS NOT NULL;

-- The list now says what each owner paid (the 내 집 app shows what selling gives back).
DROP FUNCTION plaza.home_list();
CREATE FUNCTION plaza.home_list() RETURNS TABLE(home text,price bigint,for_sale boolean,owner uuid,owner_name text,guests jsonb,paid bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
 SELECT h.home,h.price,h.for_sale,h.owner,
  CASE WHEN h.owner IS NULL THEN NULL ELSE COALESCE((SELECT p.nickname FROM plaza.profiles p WHERE p.user_id=h.owner),(SELECT u.display_name FROM plaza.users u WHERE u.id=h.owner)) END,
  COALESCE((SELECT jsonb_agg(jsonb_build_object('id',g.guest,'name',COALESCE(p.nickname,u.display_name)) ORDER BY COALESCE(p.nickname,u.display_name))
   FROM plaza.home_guests g JOIN plaza.users u ON u.id=g.guest LEFT JOIN plaza.profiles p ON p.user_id=g.guest WHERE g.home=h.home),'[]'::jsonb),
  h.paid
 FROM plaza.homes h ORDER BY CASE WHEN h.home LIKE 'village%' THEN 0 WHEN h.home LIKE 'villa%' THEN 1 ELSE 2 END,length(h.home),h.home
$$;
CREATE OR REPLACE FUNCTION plaza.buy_home(uid uuid, target text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
DECLARE place plaza.homes; balance bigint;
BEGIN
 SELECT gold INTO balance FROM plaza.profiles WHERE user_id=uid FOR UPDATE;
 IF NOT FOUND THEN RETURN jsonb_build_object('status','account'); END IF;
 SELECT * INTO place FROM plaza.homes WHERE home=target FOR UPDATE;
 IF NOT FOUND OR NOT place.for_sale THEN RETURN jsonb_build_object('status','closed'); END IF;
 IF place.owner IS NOT NULL THEN RETURN jsonb_build_object('status','taken','gold',balance::text,'price',place.price); END IF;
 IF EXISTS(SELECT FROM plaza.homes WHERE owner=uid) THEN RETURN jsonb_build_object('status','has','gold',balance::text,'price',place.price); END IF;
 IF balance<place.price THEN RETURN jsonb_build_object('status','poor','gold',balance::text,'price',place.price); END IF;
 UPDATE plaza.profiles SET gold=gold-place.price WHERE user_id=uid RETURNING gold INTO balance;
 UPDATE plaza.homes SET owner=uid,bought_at=now(),paid=place.price,owner_seen=now() WHERE home=target;
 DELETE FROM plaza.home_guests WHERE home=target;
 DELETE FROM plaza.home_parking WHERE home=target;
 RETURN jsonb_build_object('status','ok','gold',balance::text,'price',place.price);
END $$;
CREATE OR REPLACE FUNCTION plaza.home_release(target text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
BEGIN
 UPDATE plaza.homes SET owner=NULL,bought_at=NULL,paid=NULL,owner_seen=NULL WHERE home=target;
 IF NOT FOUND THEN RAISE EXCEPTION 'No such home' USING ERRCODE='22023'; END IF;
 DELETE FROM plaza.home_guests WHERE home=target;
 DELETE FROM plaza.home_parking WHERE home=target;
END $$;
-- The owner sells their home back: 80% of what they paid (rounded down) is added to their gold.
CREATE FUNCTION plaza.home_sell(uid uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
DECLARE place plaza.homes; refund bigint; balance bigint;
BEGIN
 SELECT * INTO place FROM plaza.homes WHERE owner=uid FOR UPDATE;
 IF NOT FOUND THEN RETURN jsonb_build_object('status','none'); END IF;
 refund:=coalesce(place.paid,place.price)*8/10;
 UPDATE plaza.profiles SET gold=gold+refund WHERE user_id=uid RETURNING gold INTO balance;
 PERFORM plaza.home_release(place.home);
 RETURN jsonb_build_object('status','ok','home',place.home,'refund',refund,'gold',balance::text);
END $$;
-- The server marks owners it sees in the plaza.
CREATE FUNCTION plaza.home_seen(uid uuid) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
 UPDATE plaza.homes SET owner_seen=now() WHERE owner=uid;
$$;
-- Homes whose owner has not been in the plaza for two weeks are sold for them (80% back).
CREATE FUNCTION plaza.home_expire() RETURNS TABLE(home text,owner uuid,refund bigint)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
DECLARE place plaza.homes; back bigint;
BEGIN
 FOR place IN SELECT * FROM plaza.homes h WHERE h.owner IS NOT NULL
  AND greatest(h.owner_seen,(SELECT u.last_login_at FROM plaza.users u WHERE u.id=h.owner))<now()-interval '14 days' FOR UPDATE LOOP
  back:=coalesce(place.paid,place.price)*8/10;
  UPDATE plaza.profiles SET gold=gold+back WHERE user_id=place.owner;
  PERFORM plaza.home_release(place.home);
  home:=place.home;owner:=place.owner;refund:=back;RETURN NEXT;
 END LOOP;
END $$;

-- Where a duck gets up (the bed it last slept in at home or in its 캠핑카) and where its 캠핑카
-- stood when it left.
CREATE TABLE plaza.user_places (
 user_id uuid PRIMARY KEY REFERENCES plaza.users(id) ON DELETE CASCADE,
 bed jsonb CHECK(bed IS NULL OR jsonb_typeof(bed)='object' AND length(bed::text)<200),
 camper jsonb CHECK(camper IS NULL OR jsonb_typeof(camper)='object' AND length(camper::text)<200),
 updated_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON plaza.user_places FROM PUBLIC;
GRANT SELECT ON plaza.user_places TO crazy_plaza_app;
CREATE FUNCTION plaza.place_set(uid uuid, bed_place jsonb, camper_place jsonb) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
 INSERT INTO plaza.user_places(user_id,bed,camper,updated_at) VALUES(uid,bed_place,camper_place,now())
 ON CONFLICT(user_id) DO UPDATE SET bed=excluded.bed,camper=excluded.camper,updated_at=now();
$$;

REVOKE ALL ON FUNCTION plaza.home_list(),plaza.home_sell(uuid),plaza.home_seen(uuid),plaza.home_expire(),plaza.place_set(uuid,jsonb,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION plaza.home_list(),plaza.home_sell(uuid),plaza.home_seen(uuid),plaza.home_expire(),plaza.place_set(uuid,jsonb,jsonb) TO crazy_plaza_app;
INSERT INTO plaza.schema_migrations(version) VALUES('050_home_sale_places');
\endif
COMMIT;
