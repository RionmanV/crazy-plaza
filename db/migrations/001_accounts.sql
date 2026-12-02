\set ON_ERROR_STOP on
BEGIN;
SELECT pg_advisory_xact_lock(514918732);
SET LOCAL ROLE crazy_plaza_owner;
CREATE SCHEMA IF NOT EXISTS plaza AUTHORIZATION crazy_plaza_owner;
REVOKE ALL ON SCHEMA plaza FROM PUBLIC;
CREATE TABLE IF NOT EXISTS plaza.schema_migrations(version text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now());
SELECT NOT EXISTS(SELECT FROM plaza.schema_migrations WHERE version='001_accounts') AS pending \gset
\if :pending
CREATE TABLE plaza.users (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 google_sub text NOT NULL UNIQUE CHECK(length(google_sub) BETWEEN 1 AND 255),
 email text NOT NULL, display_name text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(), last_login_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE plaza.profiles (
 user_id uuid PRIMARY KEY REFERENCES plaza.users ON DELETE CASCADE,
 nickname text CHECK(nickname ~ '^[가-힣A-Za-z0-9_]{2,12}$'),
 gold bigint NOT NULL DEFAULT 1000 CHECK(gold>=0)
);
CREATE UNIQUE INDEX profiles_nickname_unique ON plaza.profiles(lower(nickname)) WHERE nickname IS NOT NULL;
CREATE TABLE plaza.characters (id text PRIMARY KEY, name text NOT NULL);
CREATE TABLE plaza.weapons (id text PRIMARY KEY, name text NOT NULL);
CREATE TABLE plaza.user_characters (
 user_id uuid REFERENCES plaza.users ON DELETE CASCADE,
 character_id text REFERENCES plaza.characters,
 equipped boolean NOT NULL DEFAULT false,
 PRIMARY KEY(user_id,character_id)
);
CREATE UNIQUE INDEX one_equipped_character ON plaza.user_characters(user_id) WHERE equipped;
CREATE TABLE plaza.user_weapons (
 user_id uuid REFERENCES plaza.users ON DELETE CASCADE,
 weapon_id text REFERENCES plaza.weapons,
 equipped boolean NOT NULL DEFAULT false,
 PRIMARY KEY(user_id,weapon_id)
);
CREATE UNIQUE INDEX one_equipped_weapon ON plaza.user_weapons(user_id) WHERE equipped;
CREATE TABLE plaza.user_roles (
 user_id uuid PRIMARY KEY REFERENCES plaza.users ON DELETE CASCADE,
 role text NOT NULL DEFAULT 'USER' CHECK(role IN ('USER','SUPER_ADMIN'))
);
CREATE TABLE plaza.draw_history (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES plaza.users ON DELETE CASCADE,
 kind text NOT NULL CHECK(kind IN ('character','weapon')), item_id text NOT NULL,
 cost bigint NOT NULL CHECK(cost>=0), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE plaza.sessions (
 token_hash char(64) PRIMARY KEY, user_id uuid NOT NULL REFERENCES plaza.users ON DELETE CASCADE,
 expires_at timestamptz NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX sessions_expiry ON plaza.sessions(expires_at);
INSERT INTO plaza.characters VALUES ('duck','오리');
INSERT INTO plaza.weapons VALUES ('fists','맨주먹');
CREATE FUNCTION plaza.open_google_account(subject text, mail text, label text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
DECLARE uid uuid; fresh uuid;
BEGIN
 INSERT INTO plaza.users(google_sub,email,display_name) VALUES(subject,mail,label)
 ON CONFLICT(google_sub) DO UPDATE SET email=excluded.email,display_name=excluded.display_name,last_login_at=now()
 RETURNING id INTO uid;
 INSERT INTO plaza.profiles(user_id) VALUES(uid) ON CONFLICT DO NOTHING RETURNING user_id INTO fresh;
 IF fresh IS NOT NULL THEN
  INSERT INTO plaza.user_characters VALUES(uid,'duck',true);
  INSERT INTO plaza.user_weapons VALUES(uid,'fists',true);
  INSERT INTO plaza.user_roles(user_id) VALUES(uid);
 END IF;
 RETURN uid;
END $$;
CREATE FUNCTION plaza.choose_nickname(uid uuid, chosen text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
BEGIN
 IF chosen !~ '^[가-힣A-Za-z0-9_]{2,12}$' OR chosen IS NULL THEN RAISE EXCEPTION 'Invalid nickname' USING ERRCODE='22023'; END IF;
 UPDATE plaza.profiles SET nickname=chosen WHERE user_id=uid AND nickname IS NULL;
 IF NOT FOUND THEN RAISE EXCEPTION 'Nickname already set' USING ERRCODE='22023'; END IF;
END $$;
REVOKE ALL ON ALL TABLES IN SCHEMA plaza FROM PUBLIC;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA plaza FROM PUBLIC;
GRANT USAGE ON SCHEMA plaza TO crazy_plaza_app;
GRANT SELECT ON plaza.users,plaza.profiles,plaza.characters,plaza.weapons,plaza.user_characters,plaza.user_weapons,plaza.user_roles,plaza.draw_history TO crazy_plaza_app;
GRANT SELECT,INSERT,DELETE ON plaza.sessions TO crazy_plaza_app;
GRANT EXECUTE ON FUNCTION plaza.open_google_account(text,text,text),plaza.choose_nickname(uuid,text) TO crazy_plaza_app;
INSERT INTO plaza.schema_migrations(version) VALUES('001_accounts');
\endif
COMMIT;

