\set ON_ERROR_STOP on
BEGIN;
SELECT pg_advisory_xact_lock(514918732);
SET LOCAL ROLE crazy_plaza_owner;
SELECT NOT EXISTS(SELECT FROM plaza.schema_migrations WHERE version='002_guests') AS pending \gset
\if :pending
-- Guest accounts: no Google identity, kept by a long-lived cookie, removed after 90 idle days.
ALTER TABLE plaza.users ALTER COLUMN google_sub DROP NOT NULL, ALTER COLUMN email DROP NOT NULL,
 ADD COLUMN is_guest boolean NOT NULL DEFAULT false,
 ADD CONSTRAINT users_identity CHECK(is_guest OR (google_sub IS NOT NULL AND email IS NOT NULL));
CREATE INDEX users_idle_guests ON plaza.users(last_login_at) WHERE is_guest;
CREATE SEQUENCE plaza.guest_numbers;

-- The squeaky hammer becomes a real owned weapon for everyone.
INSERT INTO plaza.weapons VALUES ('hammer','뿅망치');
INSERT INTO plaza.user_weapons(user_id,weapon_id) SELECT id,'hammer' FROM plaza.users ON CONFLICT DO NOTHING;

CREATE OR REPLACE FUNCTION plaza.open_google_account(subject text, mail text, label text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
DECLARE uid uuid; fresh uuid;
BEGIN
 INSERT INTO plaza.users(google_sub,email,display_name) VALUES(subject,mail,label)
 ON CONFLICT(google_sub) DO UPDATE SET email=excluded.email,display_name=excluded.display_name,last_login_at=now()
 RETURNING id INTO uid;
 INSERT INTO plaza.profiles(user_id) VALUES(uid) ON CONFLICT DO NOTHING RETURNING user_id INTO fresh;
 IF fresh IS NOT NULL THEN
  INSERT INTO plaza.user_characters VALUES(uid,'duck',true);
  INSERT INTO plaza.user_weapons VALUES(uid,'fists',true),(uid,'hammer',false);
  INSERT INTO plaza.user_roles(user_id) VALUES(uid);
 END IF;
 RETURN uid;
END $$;

-- Creates a guest with its starter items and a one-year session in one step.
CREATE FUNCTION plaza.open_guest_account(session_hash char(64)) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
DECLARE uid uuid;
BEGIN
 INSERT INTO plaza.users(is_guest,display_name) VALUES(true,'게스트 '||nextval('plaza.guest_numbers')) RETURNING id INTO uid;
 INSERT INTO plaza.profiles(user_id) VALUES(uid);
 INSERT INTO plaza.user_characters VALUES(uid,'duck',true);
 INSERT INTO plaza.user_weapons VALUES(uid,'fists',true),(uid,'hammer',false);
 INSERT INTO plaza.user_roles(user_id) VALUES(uid);
 INSERT INTO plaza.sessions(token_hash,user_id,expires_at) VALUES(session_hash,uid,now()+interval '365 days');
 RETURN uid;
END $$;

-- A returning guest: mark them active and push their session out another year.
CREATE FUNCTION plaza.touch_guest(session_hash char(64)) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
 UPDATE plaza.sessions s SET expires_at=now()+interval '365 days' FROM plaza.users u
  WHERE s.token_hash=session_hash AND u.id=s.user_id AND u.is_guest AND s.expires_at>now();
 UPDATE plaza.users u SET last_login_at=now() FROM plaza.sessions s
  WHERE s.token_hash=session_hash AND u.id=s.user_id AND u.is_guest AND s.expires_at>now();
$$;

CREATE FUNCTION plaza.equip_weapon(uid uuid, chosen text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
BEGIN
 IF NOT EXISTS(SELECT FROM plaza.user_weapons WHERE user_id=uid AND weapon_id=chosen) THEN
  RAISE EXCEPTION 'Weapon not owned' USING ERRCODE='22023';
 END IF;
 UPDATE plaza.user_weapons SET equipped=false WHERE user_id=uid AND equipped AND weapon_id<>chosen;
 UPDATE plaza.user_weapons SET equipped=true WHERE user_id=uid AND weapon_id=chosen AND NOT equipped;
END $$;

CREATE FUNCTION plaza.cleanup_guests() RETURNS integer
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
 WITH gone AS (DELETE FROM plaza.users WHERE is_guest AND last_login_at<now()-interval '90 days' RETURNING 1)
 SELECT count(*)::integer FROM gone;
$$;

REVOKE ALL ON FUNCTION plaza.open_guest_account(char),plaza.touch_guest(char),plaza.equip_weapon(uuid,text),plaza.cleanup_guests() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION plaza.open_guest_account(char),plaza.touch_guest(char),plaza.equip_weapon(uuid,text),plaza.cleanup_guests() TO crazy_plaza_app;
INSERT INTO plaza.schema_migrations(version) VALUES('002_guests');
\endif
COMMIT;
