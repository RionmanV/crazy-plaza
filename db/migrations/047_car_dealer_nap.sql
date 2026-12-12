\set ON_ERROR_STOP on
BEGIN;
SELECT pg_advisory_xact_lock(514918732);
SET LOCAL ROLE crazy_plaza_owner;
SELECT NOT EXISTS(SELECT FROM plaza.schema_migrations WHERE version='047_car_dealer_nap') AS pending \gset
\if :pending
-- 자동차 가게 (shared/dealer.mjs): what 딜러봇 sells (the admin program sets it) and the price of each.
CREATE TABLE plaza.car_dealer (
 item text PRIMARY KEY CHECK(item IN ('myRetona','myCar','myCybertruck','myBike','myBicycle','myScooter')),
 price bigint NOT NULL CHECK(price BETWEEN 0 AND 1000000000),
 position smallint NOT NULL CHECK(position BETWEEN 0 AND 15)
);
INSERT INTO plaza.car_dealer(item,price,position) VALUES('myRetona',5000,0),('myCar',3000,1);

-- 잠수 카펫 (shared/nap.mjs): how many paid minutes each account had on each Korean day.
CREATE TABLE plaza.nap_days (
 user_id uuid NOT NULL REFERENCES plaza.users(id) ON DELETE CASCADE,
 day date NOT NULL,
 minutes smallint NOT NULL CHECK(minutes BETWEEN 0 AND 60),
 PRIMARY KEY(user_id,day)
);
REVOKE ALL ON plaza.car_dealer,plaza.nap_days FROM PUBLIC;

CREATE FUNCTION plaza.car_dealer_list() RETURNS TABLE(item text,price bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
 SELECT d.item,d.price FROM plaza.car_dealer d ORDER BY d.position
$$;

-- Replaces the whole list: [{item, price}, …] in the order shown.
CREATE FUNCTION plaza.car_dealer_set(goods jsonb) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
BEGIN
 IF goods IS NULL OR jsonb_typeof(goods)<>'array' OR jsonb_array_length(goods)>6 THEN
  RAISE EXCEPTION 'Invalid dealer list' USING ERRCODE='22023';
 END IF;
 DELETE FROM plaza.car_dealer;
 INSERT INTO plaza.car_dealer(item,price,position)
  SELECT g.item,g.price,(g.ordinal-1)::smallint
  FROM jsonb_to_recordset(goods) WITH ORDINALITY AS g(item text,price bigint,ordinal bigint);
END $$;

-- Buy a car from 딜러봇: {status: ok|poor|owned|closed|account, gold, price}.
CREATE FUNCTION plaza.buy_car(uid uuid, chosen text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
DECLARE cost bigint; balance bigint;
BEGIN
 SELECT gold INTO balance FROM plaza.profiles WHERE user_id=uid FOR UPDATE;
 IF NOT FOUND THEN RETURN jsonb_build_object('status','account'); END IF;
 SELECT d.price INTO cost FROM plaza.car_dealer d WHERE d.item=chosen;
 IF NOT FOUND THEN RETURN jsonb_build_object('status','closed'); END IF;
 IF EXISTS(SELECT FROM plaza.user_gear g WHERE g.user_id=uid AND g.item_id=chosen) THEN
  RETURN jsonb_build_object('status','owned','gold',balance::text,'price',cost);
 END IF;
 IF balance<cost THEN RETURN jsonb_build_object('status','poor','gold',balance::text,'price',cost); END IF;
 UPDATE plaza.profiles SET gold=gold-cost WHERE user_id=uid RETURNING gold INTO balance;
 INSERT INTO plaza.user_gear(user_id,item_id) VALUES(uid,chosen);
 RETURN jsonb_build_object('status','ok','gold',balance::text,'price',cost);
END $$;

-- One paid minute on the 잠수 카펫: +5G while the day's 60 minutes last.
-- {status: ok|full|account, gold, minutes}.
CREATE FUNCTION plaza.nap_pay(uid uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
DECLARE today date:=(now() AT TIME ZONE 'Asia/Seoul')::date; used smallint; balance bigint;
BEGIN
 SELECT gold INTO balance FROM plaza.profiles WHERE user_id=uid FOR UPDATE;
 IF NOT FOUND THEN RETURN jsonb_build_object('status','account'); END IF;
 INSERT INTO plaza.nap_days(user_id,day,minutes) VALUES(uid,today,0) ON CONFLICT DO NOTHING;
 UPDATE plaza.nap_days SET minutes=minutes+1 WHERE user_id=uid AND day=today AND minutes<60 RETURNING minutes INTO used;
 IF used IS NULL THEN RETURN jsonb_build_object('status','full','gold',balance::text,'minutes',60); END IF;
 UPDATE plaza.profiles SET gold=gold+5 WHERE user_id=uid RETURNING gold INTO balance;
 DELETE FROM plaza.nap_days WHERE user_id=uid AND day<today-7;
 RETURN jsonb_build_object('status','ok','gold',balance::text,'minutes',used);
END $$;

-- How many minutes the account has been paid for today (for the 30 / 300 G display).
CREATE FUNCTION plaza.nap_today(uid uuid) RETURNS integer
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
 SELECT COALESCE((SELECT minutes FROM plaza.nap_days WHERE user_id=uid AND day=(now() AT TIME ZONE 'Asia/Seoul')::date),0)::integer
$$;
REVOKE ALL ON FUNCTION plaza.car_dealer_list(),plaza.car_dealer_set(jsonb),plaza.buy_car(uuid,text),plaza.nap_pay(uuid),plaza.nap_today(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION plaza.car_dealer_list(),plaza.car_dealer_set(jsonb),plaza.buy_car(uuid,text),plaza.nap_pay(uuid),plaza.nap_today(uuid) TO crazy_plaza_app;
INSERT INTO plaza.schema_migrations(version) VALUES('047_car_dealer_nap');
\endif
COMMIT;
