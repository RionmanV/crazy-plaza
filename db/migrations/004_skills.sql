\set ON_ERROR_STOP on
BEGIN;
SELECT pg_advisory_xact_lock(514918732);
SET LOCAL ROLE crazy_plaza_owner;
SELECT NOT EXISTS(SELECT FROM plaza.schema_migrations WHERE version='004_skills') AS pending \gset
\if :pending
-- Skills an account owns (rules live in server/shared/skills.mjs). Which three are equipped
-- to the 1/2/3 keys is a per-browser choice and is not stored here.
CREATE TABLE plaza.skills (id text PRIMARY KEY, name text NOT NULL);
CREATE TABLE plaza.user_skills (
 user_id uuid REFERENCES plaza.users ON DELETE CASCADE,
 skill_id text REFERENCES plaza.skills,
 acquired_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(user_id,skill_id)
);
INSERT INTO plaza.skills VALUES ('lightning','라이트닝');
-- For now every account owns Lightning; later skills will come from the shop or draws.
INSERT INTO plaza.user_skills(user_id,skill_id) SELECT id,'lightning' FROM plaza.users;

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
  INSERT INTO plaza.user_weapons(user_id,weapon_id,equipped) VALUES(uid,'fists',true),(uid,'hammer',false);
  INSERT INTO plaza.user_roles(user_id) VALUES(uid);
  INSERT INTO plaza.user_skills(user_id,skill_id) VALUES(uid,'lightning');
 END IF;
 RETURN uid;
END $$;

CREATE OR REPLACE FUNCTION plaza.open_guest_account(session_hash char(64)) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
DECLARE uid uuid;
BEGIN
 INSERT INTO plaza.users(is_guest,display_name) VALUES(true,'게스트 '||nextval('plaza.guest_numbers')) RETURNING id INTO uid;
 INSERT INTO plaza.profiles(user_id) VALUES(uid);
 INSERT INTO plaza.user_characters VALUES(uid,'duck',true);
 INSERT INTO plaza.user_weapons(user_id,weapon_id,equipped) VALUES(uid,'fists',true),(uid,'hammer',false);
 INSERT INTO plaza.user_roles(user_id) VALUES(uid);
 INSERT INTO plaza.user_skills(user_id,skill_id) VALUES(uid,'lightning');
 INSERT INTO plaza.sessions(token_hash,user_id,expires_at) VALUES(session_hash,uid,now()+interval '365 days');
 RETURN uid;
END $$;

REVOKE ALL ON plaza.skills,plaza.user_skills FROM PUBLIC;
GRANT SELECT ON plaza.skills,plaza.user_skills TO crazy_plaza_app;
INSERT INTO plaza.schema_migrations(version) VALUES('004_skills');
\endif
COMMIT;
