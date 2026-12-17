\set ON_ERROR_STOP on
BEGIN;
SELECT pg_advisory_xact_lock(514918732);
SET LOCAL ROLE crazy_plaza_owner;
SELECT NOT EXISTS(SELECT FROM plaza.schema_migrations WHERE version='070_dojo') AS pending \gset
\if :pending

ALTER TABLE plaza.user_gear DROP CONSTRAINT user_gear_item_id_check;
ALTER TABLE plaza.user_gear ADD CONSTRAINT user_gear_item_id_check
 CHECK(item_id IN ('umbrella','bell','uziTool','glockTool','hook','bamboo','arrow','straw','leather','ironHelmet','ironSuit','jetHelmet','jetSuit','padding','santaHat','santaSuit','sunglasses','roundGlasses','aiGlasses','scarf','furCoat','headset','rewind','decoy','magnet','banana','portal',
  'myCar','myBike','myRetona','myCybertruck','myBicycle','myScooter','myCamper','aiDuck',
  'frogHood','jellyHat','dandelionHat','berryBeret','mushroomHat','moonPin','cloudCrown',
  'tangerineBeanie','starWitchHat','aviatorHat','catToastHat','fireflyBand','diveHelmet','pinwheelCap',
  'starCape','sailorKnit','trailVest','berryCardigan','stadiumJacket','fireflyPoncho','yellowRaincoat',
  'galaxyPuffer','cloudVest','pilotJacket','greenhouseApron','auroraHanbok','pearlWetsuit','sunsetWindbreaker','wizardHat','wizardCloak','dobok','mongkhon'));

INSERT INTO plaza.skills VALUES ('carry','들기'),('toss','던지기'),('kick','발차기');
ALTER TABLE plaza.shop_goods DROP CONSTRAINT shop_goods_shop_check;
ALTER TABLE plaza.shop_goods ADD CONSTRAINT shop_goods_shop_check CHECK(shop IN ('mart','apparel','skills','fishing','dojo'));
INSERT INTO plaza.shop_goods(shop,kind,item,price,position) VALUES
 ('dojo','weapon','fist',500,0),('dojo','skill','carry',500,1),('dojo','skill','toss',500,2),
 ('dojo','skill','kick',500,3),('dojo','gear','dobok',500,4),('dojo','gear','mongkhon',500,5);

CREATE OR REPLACE FUNCTION plaza.shop_goods_set(target text, goods jsonb) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
BEGIN
 IF target NOT IN ('mart','apparel','skills','fishing','dojo') OR goods IS NULL OR jsonb_typeof(goods)<>'array' OR jsonb_array_length(goods)>64 THEN
  RAISE EXCEPTION 'Invalid shop list' USING ERRCODE='22023';
 END IF;
 DELETE FROM plaza.shop_goods WHERE shop=target;
 INSERT INTO plaza.shop_goods(shop,kind,item,price,position)
  SELECT target,val->>'kind',val->>'item',(val->>'price')::bigint,(ordinal-1)::smallint
  FROM jsonb_array_elements(goods) WITH ORDINALITY AS g(val,ordinal);
END $$;

-- Buy one listed thing: {status: ok|poor|owned|closed|account, gold, price}.
CREATE OR REPLACE FUNCTION plaza.buy_shop_good(uid uuid, target text, chosen_kind text, chosen text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
DECLARE cost bigint; balance bigint;
BEGIN
 SELECT gold INTO balance FROM plaza.profiles WHERE user_id=uid FOR UPDATE;
 IF NOT FOUND THEN RETURN jsonb_build_object('status','account'); END IF;
 SELECT g.price INTO cost FROM plaza.shop_goods g WHERE g.shop=target AND g.kind=chosen_kind AND g.item=chosen;
 IF NOT FOUND THEN RETURN jsonb_build_object('status','closed'); END IF;
 IF target='dojo' AND chosen_kind='weapon' AND chosen='fist' AND
    EXISTS(SELECT FROM plaza.user_weapons WHERE user_id=uid AND weapon_id='fists' AND stars>=3) THEN
  RETURN jsonb_build_object('status','owned','gold',balance::text,'price',cost);
 END IF;
 IF chosen_kind='gear' AND EXISTS(SELECT FROM plaza.user_gear g WHERE g.user_id=uid AND g.item_id=chosen)
  OR chosen_kind='skill' AND EXISTS(SELECT FROM plaza.user_skills s WHERE s.user_id=uid AND s.skill_id=chosen) THEN
  RETURN jsonb_build_object('status','owned','gold',balance::text,'price',cost);
 END IF;
 IF balance<cost THEN RETURN jsonb_build_object('status','poor','gold',balance::text,'price',cost); END IF;
 UPDATE plaza.profiles SET gold=gold-cost WHERE user_id=uid RETURNING gold INTO balance;
 CASE chosen_kind
 WHEN 'weapon' THEN PERFORM plaza.give_weapon(uid,CASE WHEN chosen='fist' THEN 'fists' ELSE chosen END,1);
 WHEN 'gear' THEN INSERT INTO plaza.user_gear(user_id,item_id) VALUES(uid,chosen);
 WHEN 'skill' THEN INSERT INTO plaza.user_skills(user_id,skill_id) VALUES(uid,chosen);
 END CASE;
 RETURN jsonb_build_object('status','ok','gold',balance::text,'price',cost);
END $$;

INSERT INTO plaza.schema_migrations(version) VALUES('070_dojo');
\endif
COMMIT;
