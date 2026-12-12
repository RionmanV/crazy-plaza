\set ON_ERROR_STOP on
BEGIN;
SELECT pg_advisory_xact_lock(514918732);
SET LOCAL ROLE crazy_plaza_owner;
SELECT NOT EXISTS(SELECT FROM plaza.schema_migrations WHERE version='049_villas_parking') AS pending \gset
\if :pending
-- 솔바람 저택 1~3호 (중형 저택, three parking spaces each) join the 부동산's homes.
ALTER TABLE plaza.homes DROP CONSTRAINT homes_home_check;
ALTER TABLE plaza.homes ADD CONSTRAINT homes_home_check CHECK(home ~ '^(village([1-9]|10)|villa[1-3]|mansion)$');
INSERT INTO plaza.homes(home,price) SELECT 'villa'||n,40000 FROM generate_series(1,3) n ON CONFLICT DO NOTHING;

-- A car the owner left in one of their home's parking spaces (a 노을 마을 space, a 솔바람 저택's
-- three, the 대저택's garage bays). It goes when the owner leaves the plaza and is back in its
-- space when they come again.
CREATE TABLE plaza.home_parking (
 home text NOT NULL REFERENCES plaza.homes(home) ON DELETE CASCADE,
 slot smallint NOT NULL CHECK(slot BETWEEN 0 AND 7),
 item text NOT NULL CHECK(item ~ '^[A-Za-z0-9_]{1,40}$'),
 PRIMARY KEY(home,slot)
);
REVOKE ALL ON plaza.home_parking FROM PUBLIC;

CREATE FUNCTION plaza.home_parking_list() RETURNS TABLE(home text,slot smallint,item text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
 SELECT p.home,p.slot,p.item FROM plaza.home_parking p ORDER BY p.home,p.slot
$$;
-- The owner parks one of their own cars (a car is in one space at most): {status: ok|none}.
CREATE FUNCTION plaza.home_park(uid uuid, target text, place smallint, car text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
BEGIN
 PERFORM FROM plaza.homes WHERE home=target AND owner=uid FOR UPDATE;
 IF NOT FOUND OR NOT EXISTS(SELECT FROM plaza.user_gear g WHERE g.user_id=uid AND g.item_id=car) THEN
  RETURN jsonb_build_object('status','none');
 END IF;
 DELETE FROM plaza.home_parking WHERE home=target AND (slot=place OR item=car);
 INSERT INTO plaza.home_parking(home,slot,item) VALUES(target,place,car);
 RETURN jsonb_build_object('status','ok');
END $$;
CREATE FUNCTION plaza.home_unpark(target text, place smallint) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
 DELETE FROM plaza.home_parking WHERE home=target AND slot=place
$$;

-- Ordered: 노을 마을, 솔바람 저택, then the 대저택.
CREATE OR REPLACE FUNCTION plaza.home_list() RETURNS TABLE(home text,price bigint,for_sale boolean,owner uuid,owner_name text,guests jsonb)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
 SELECT h.home,h.price,h.for_sale,h.owner,
  CASE WHEN h.owner IS NULL THEN NULL ELSE COALESCE((SELECT p.nickname FROM plaza.profiles p WHERE p.user_id=h.owner),(SELECT u.display_name FROM plaza.users u WHERE u.id=h.owner)) END,
  COALESCE((SELECT jsonb_agg(jsonb_build_object('id',g.guest,'name',COALESCE(p.nickname,u.display_name)) ORDER BY COALESCE(p.nickname,u.display_name))
   FROM plaza.home_guests g JOIN plaza.users u ON u.id=g.guest LEFT JOIN plaza.profiles p ON p.user_id=g.guest WHERE g.home=h.home),'[]'::jsonb)
 FROM plaza.homes h ORDER BY CASE WHEN h.home LIKE 'village%' THEN 0 WHEN h.home LIKE 'villa%' THEN 1 ELSE 2 END,length(h.home),h.home
$$;
-- A new owner or a home taken back starts with empty parking spaces.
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
 UPDATE plaza.homes SET owner=uid,bought_at=now() WHERE home=target;
 DELETE FROM plaza.home_guests WHERE home=target;
 DELETE FROM plaza.home_parking WHERE home=target;
 RETURN jsonb_build_object('status','ok','gold',balance::text,'price',place.price);
END $$;
CREATE OR REPLACE FUNCTION plaza.home_release(target text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
BEGIN
 UPDATE plaza.homes SET owner=NULL,bought_at=NULL WHERE home=target;
 IF NOT FOUND THEN RAISE EXCEPTION 'No such home' USING ERRCODE='22023'; END IF;
 DELETE FROM plaza.home_guests WHERE home=target;
 DELETE FROM plaza.home_parking WHERE home=target;
END $$;

REVOKE ALL ON FUNCTION plaza.home_parking_list(),plaza.home_park(uuid,text,smallint,text),plaza.home_unpark(text,smallint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION plaza.home_parking_list(),plaza.home_park(uuid,text,smallint,text),plaza.home_unpark(text,smallint) TO crazy_plaza_app;
INSERT INTO plaza.schema_migrations(version) VALUES('049_villas_parking');
\endif
COMMIT;
