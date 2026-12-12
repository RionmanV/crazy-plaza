\set ON_ERROR_STOP on
BEGIN;
SELECT pg_advisory_xact_lock(514918732);
SET LOCAL ROLE crazy_plaza_owner;
SELECT NOT EXISTS(SELECT FROM plaza.schema_migrations WHERE version='048_realty_shops') AS pending \gset
\if :pending
-- What the 오리 상점 (mart), 옷가게 (apparel) and 스킬 가게 (skills) sell, set in the admin program.
-- kind: weapon (one more copy each time), gear (tools, clothes: once) or skill (once).
CREATE TABLE plaza.shop_goods (
 shop text NOT NULL CHECK(shop IN ('mart','apparel','skills')),
 kind text NOT NULL CHECK(kind IN ('weapon','gear','skill')),
 item text NOT NULL CHECK(item ~ '^[A-Za-z0-9_]{1,40}$'),
 price bigint NOT NULL CHECK(price BETWEEN 0 AND 1000000000),
 position smallint NOT NULL CHECK(position BETWEEN 0 AND 63),
 PRIMARY KEY(shop,kind,item)
);
INSERT INTO plaza.shop_goods(shop,kind,item,price,position) VALUES('mart','weapon','hammer',500,0);

-- 부동산: the homes for sale (노을 마을 1~10번지 with a parking space each, and the 대저택), each
-- owned by at most one account and an account owning at most one. Guests may go in too.
CREATE TABLE plaza.homes (
 home text PRIMARY KEY CHECK(home ~ '^(village([1-9]|10)|mansion)$'),
 price bigint NOT NULL CHECK(price BETWEEN 0 AND 1000000000),
 for_sale boolean NOT NULL DEFAULT true,
 owner uuid UNIQUE REFERENCES plaza.users(id) ON DELETE SET NULL,
 bought_at timestamptz
);
INSERT INTO plaza.homes(home,price)
 SELECT 'village'||n,10000 FROM generate_series(1,10) n
 UNION ALL SELECT 'mansion',100000;
CREATE TABLE plaza.home_guests (
 home text NOT NULL REFERENCES plaza.homes(home) ON DELETE CASCADE,
 guest uuid NOT NULL REFERENCES plaza.users(id) ON DELETE CASCADE,
 PRIMARY KEY(home,guest)
);
REVOKE ALL ON plaza.shop_goods,plaza.homes,plaza.home_guests FROM PUBLIC;

CREATE FUNCTION plaza.shop_goods_list() RETURNS TABLE(shop text,kind text,item text,price bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
 SELECT g.shop,g.kind,g.item,g.price FROM plaza.shop_goods g ORDER BY g.shop,g.position
$$;

-- Replaces one shop's list: [{kind, item, price}, …] in the order shown.
CREATE FUNCTION plaza.shop_goods_set(target text, goods jsonb) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
BEGIN
 IF target NOT IN ('mart','apparel','skills') OR goods IS NULL OR jsonb_typeof(goods)<>'array' OR jsonb_array_length(goods)>64 THEN
  RAISE EXCEPTION 'Invalid shop list' USING ERRCODE='22023';
 END IF;
 DELETE FROM plaza.shop_goods WHERE shop=target;
 INSERT INTO plaza.shop_goods(shop,kind,item,price,position)
  SELECT target,g.kind,g.item,g.price,(g.ordinal-1)::smallint
  FROM jsonb_to_recordset(goods) WITH ORDINALITY AS g(kind text,item text,price bigint,ordinal bigint);
END $$;

-- Buy one listed thing: {status: ok|poor|owned|closed|account, gold, price}.
CREATE FUNCTION plaza.buy_shop_good(uid uuid, target text, chosen_kind text, chosen text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
DECLARE cost bigint; balance bigint;
BEGIN
 SELECT gold INTO balance FROM plaza.profiles WHERE user_id=uid FOR UPDATE;
 IF NOT FOUND THEN RETURN jsonb_build_object('status','account'); END IF;
 SELECT g.price INTO cost FROM plaza.shop_goods g WHERE g.shop=target AND g.kind=chosen_kind AND g.item=chosen;
 IF NOT FOUND THEN RETURN jsonb_build_object('status','closed'); END IF;
 IF chosen_kind='gear' AND EXISTS(SELECT FROM plaza.user_gear g WHERE g.user_id=uid AND g.item_id=chosen)
  OR chosen_kind='skill' AND EXISTS(SELECT FROM plaza.user_skills s WHERE s.user_id=uid AND s.skill_id=chosen) THEN
  RETURN jsonb_build_object('status','owned','gold',balance::text,'price',cost);
 END IF;
 IF balance<cost THEN RETURN jsonb_build_object('status','poor','gold',balance::text,'price',cost); END IF;
 UPDATE plaza.profiles SET gold=gold-cost WHERE user_id=uid RETURNING gold INTO balance;
 CASE chosen_kind
 WHEN 'weapon' THEN PERFORM plaza.give_weapon(uid,chosen,1);
 WHEN 'gear' THEN INSERT INTO plaza.user_gear(user_id,item_id) VALUES(uid,chosen);
 WHEN 'skill' THEN INSERT INTO plaza.user_skills(user_id,skill_id) VALUES(uid,chosen);
 END CASE;
 RETURN jsonb_build_object('status','ok','gold',balance::text,'price',cost);
END $$;

-- Every home with its price, owner (id and name) and guests [{id, name}].
CREATE FUNCTION plaza.home_list() RETURNS TABLE(home text,price bigint,for_sale boolean,owner uuid,owner_name text,guests jsonb)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
 SELECT h.home,h.price,h.for_sale,h.owner,
  CASE WHEN h.owner IS NULL THEN NULL ELSE COALESCE((SELECT p.nickname FROM plaza.profiles p WHERE p.user_id=h.owner),(SELECT u.display_name FROM plaza.users u WHERE u.id=h.owner)) END,
  COALESCE((SELECT jsonb_agg(jsonb_build_object('id',g.guest,'name',COALESCE(p.nickname,u.display_name)) ORDER BY COALESCE(p.nickname,u.display_name))
   FROM plaza.home_guests g JOIN plaza.users u ON u.id=g.guest LEFT JOIN plaza.profiles p ON p.user_id=g.guest WHERE g.home=h.home),'[]'::jsonb)
 FROM plaza.homes h ORDER BY h.home='mansion',length(h.home),h.home
$$;

-- Buy a home at 부동산: {status: ok|poor|taken|has|closed|account, gold, price}.
CREATE FUNCTION plaza.buy_home(uid uuid, target text) RETURNS jsonb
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
 RETURN jsonb_build_object('status','ok','gold',balance::text,'price',place.price);
END $$;

-- The owner's 내 집 app: who else may go in (up to 30 accounts). {status: ok|none}.
CREATE FUNCTION plaza.home_set_guests(uid uuid, chosen uuid[]) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
DECLARE mine text;
BEGIN
 SELECT home INTO mine FROM plaza.homes WHERE owner=uid FOR UPDATE;
 IF NOT FOUND THEN RETURN jsonb_build_object('status','none'); END IF;
 IF chosen IS NULL OR cardinality(chosen)>30 THEN RAISE EXCEPTION 'Invalid guest list' USING ERRCODE='22023'; END IF;
 DELETE FROM plaza.home_guests WHERE home=mine;
 INSERT INTO plaza.home_guests(home,guest)
  SELECT DISTINCT mine,u.id FROM plaza.users u WHERE u.id=ANY(chosen) AND u.id<>uid;
 RETURN jsonb_build_object('status','ok','home',mine);
END $$;

-- Admin program: a home's price and whether it is for sale, and taking a home back (no refund).
CREATE FUNCTION plaza.home_set(target text, cost bigint, selling boolean) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
BEGIN
 UPDATE plaza.homes SET price=cost,for_sale=selling WHERE home=target;
 IF NOT FOUND THEN RAISE EXCEPTION 'No such home' USING ERRCODE='22023'; END IF;
END $$;
CREATE FUNCTION plaza.home_release(target text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
BEGIN
 UPDATE plaza.homes SET owner=NULL,bought_at=NULL WHERE home=target;
 IF NOT FOUND THEN RAISE EXCEPTION 'No such home' USING ERRCODE='22023'; END IF;
 DELETE FROM plaza.home_guests WHERE home=target;
END $$;

REVOKE ALL ON FUNCTION plaza.shop_goods_list(),plaza.shop_goods_set(text,jsonb),plaza.buy_shop_good(uuid,text,text,text),plaza.home_list(),
 plaza.buy_home(uuid,text),plaza.home_set_guests(uuid,uuid[]),plaza.home_set(text,bigint,boolean),plaza.home_release(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION plaza.shop_goods_list(),plaza.shop_goods_set(text,jsonb),plaza.buy_shop_good(uuid,text,text,text),plaza.home_list(),
 plaza.buy_home(uuid,text),plaza.home_set_guests(uuid,uuid[]),plaza.home_set(text,bigint,boolean),plaza.home_release(text) TO crazy_plaza_app;
INSERT INTO plaza.schema_migrations(version) VALUES('048_realty_shops');
\endif
COMMIT;
