\set ON_ERROR_STOP on
BEGIN;
SELECT pg_advisory_xact_lock(514918732);
SET LOCAL ROLE crazy_plaza_owner;
SELECT NOT EXISTS(SELECT FROM plaza.schema_migrations WHERE version='036_assistant_cars') AS pending \gset
\if :pending
-- 내 차 (shared/cars.mjs ownedCars): an account's own vehicles are kept as gear. Handed out only;
-- never given by default.
ALTER TABLE plaza.user_gear DROP CONSTRAINT user_gear_item_id_check;
ALTER TABLE plaza.user_gear ADD CONSTRAINT user_gear_item_id_check
 CHECK(item_id IN ('hook','bamboo','arrow','straw','leather','ironHelmet','ironSuit','jetHelmet','jetSuit','padding','santaHat','santaSuit','sunglasses','roundGlasses','aiGlasses','scarf','furCoat','headset','rewind','decoy','magnet','banana','portal',
  'myCar','myBike','myRetona','myCybertruck','myBicycle','myScooter'));

-- Game settings the admin program can change (one number each).
CREATE TABLE plaza.game_settings (
 key text PRIMARY KEY CHECK(key IN ('assistant_price')),
 value bigint NOT NULL CHECK(value>=0 AND value<=1000000000),
 updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO plaza.game_settings(key,value) VALUES('assistant_price',1000);

-- 비서봇 (shared/assistant.mjs): which account hired which desk's robot. One robot per account.
CREATE TABLE plaza.assistants (
 desk smallint PRIMARY KEY CHECK(desk>=0 AND desk<16),
 user_id uuid NOT NULL UNIQUE REFERENCES plaza.users ON DELETE CASCADE,
 hired_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON plaza.game_settings, plaza.assistants FROM PUBLIC;

CREATE FUNCTION plaza.game_settings_all() RETURNS TABLE(key text, value bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
 SELECT s.key, s.value FROM plaza.game_settings s
$$;
CREATE FUNCTION plaza.set_game_setting(chosen text, amount bigint) RETURNS bigint
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
DECLARE saved bigint;
BEGIN
 IF amount IS NULL OR amount<0 OR amount>1000000000 THEN RAISE EXCEPTION 'Bad value' USING ERRCODE='22023'; END IF;
 UPDATE plaza.game_settings SET value=amount,updated_at=now() WHERE key=chosen RETURNING value INTO saved;
 IF saved IS NULL THEN RAISE EXCEPTION 'Unknown setting' USING ERRCODE='22023'; END IF;
 RETURN saved;
END $$;
CREATE FUNCTION plaza.assistant_owners() RETURNS TABLE(desk smallint, user_id uuid)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
 SELECT a.desk, a.user_id FROM plaza.assistants a
$$;
-- Hire the robot at `chosen` desk for the current price: no row when the gold is not enough,
-- the desk is taken or the account (a member, not a guest) already has one.
CREATE FUNCTION plaza.hire_assistant(uid uuid, chosen smallint) RETURNS TABLE(gold_left bigint, price bigint)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
DECLARE cost bigint; balance bigint;
BEGIN
 IF chosen IS NULL OR chosen<0 OR chosen>=16 THEN RAISE EXCEPTION 'Bad desk' USING ERRCODE='22023'; END IF;
 IF EXISTS(SELECT FROM plaza.users u WHERE u.id=uid AND u.is_guest) THEN RETURN; END IF;
 IF EXISTS(SELECT FROM plaza.assistants a WHERE a.desk=chosen OR a.user_id=uid) THEN RETURN; END IF;
 SELECT s.value INTO cost FROM plaza.game_settings s WHERE s.key='assistant_price';
 UPDATE plaza.profiles p SET gold=p.gold-cost WHERE p.user_id=uid AND p.gold>=cost RETURNING p.gold INTO balance;
 IF balance IS NULL THEN RETURN; END IF;
 INSERT INTO plaza.assistants(desk,user_id) VALUES(chosen,uid);
 RETURN QUERY SELECT balance, cost;
END $$;
CREATE FUNCTION plaza.fire_assistant(uid uuid) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
 DELETE FROM plaza.assistants WHERE user_id=uid
$$;
REVOKE ALL ON FUNCTION plaza.game_settings_all(),plaza.set_game_setting(text,bigint),plaza.assistant_owners(),
 plaza.hire_assistant(uuid,smallint),plaza.fire_assistant(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION plaza.game_settings_all(),plaza.set_game_setting(text,bigint),plaza.assistant_owners(),
 plaza.hire_assistant(uuid,smallint),plaza.fire_assistant(uuid) TO crazy_plaza_app;
INSERT INTO plaza.schema_migrations(version) VALUES('036_assistant_cars');
\endif
COMMIT;
