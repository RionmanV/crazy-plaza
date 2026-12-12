\set ON_ERROR_STOP on
BEGIN;
SELECT pg_advisory_xact_lock(514918732);
SET LOCAL ROLE crazy_plaza_owner;
SELECT NOT EXISTS(SELECT FROM plaza.schema_migrations WHERE version='012_starter_items') AS pending \gset
\if :pending
DROP TRIGGER IF EXISTS grant_starter_katana ON plaza.profiles;
DROP TRIGGER IF EXISTS grant_owner_repulsor ON plaza.profiles;
INSERT INTO plaza.weapons(id,name,max_stars) VALUES ('roller','페인트 롤러',0);

CREATE TABLE plaza.user_gear (
 user_id uuid REFERENCES plaza.users ON DELETE CASCADE,
 item_id text CHECK(item_id IN ('hook','bamboo','straw','leather','ironHelmet','ironSuit')),
 PRIMARY KEY(user_id,item_id)
);
REVOKE ALL ON plaza.user_gear FROM PUBLIC;
GRANT SELECT ON plaza.user_gear TO crazy_plaza_app;
CREATE FUNCTION plaza.give_gear(uid uuid, chosen text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
BEGIN
 INSERT INTO plaza.user_gear(user_id,item_id) VALUES(uid,chosen) ON CONFLICT DO NOTHING;
END $$;
REVOKE ALL ON FUNCTION plaza.give_gear(uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION plaza.give_gear(uuid,text) TO crazy_plaza_app;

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
 INSERT INTO plaza.sessions(token_hash,user_id,expires_at) VALUES(session_hash,uid,now()+interval '365 days');
 RETURN uid;
END $$;

INSERT INTO plaza.schema_migrations(version) VALUES('012_starter_items');
\endif
COMMIT;
