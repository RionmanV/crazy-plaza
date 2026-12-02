\set ON_ERROR_STOP on
BEGIN;
SELECT pg_advisory_xact_lock(514918732);
SET LOCAL ROLE crazy_plaza_owner;
SELECT NOT EXISTS(SELECT FROM plaza.schema_migrations WHERE version='006_katana') AS pending \gset
\if :pending
-- Katana (rules in server/shared/weapons.mjs). 005 is left for the character work.
INSERT INTO plaza.weapons(id,name,max_stars) VALUES ('katana','카타나',2);
-- Until the shop/draws exist every account owns one katana (not equipped).
INSERT INTO plaza.user_weapons(user_id,weapon_id,equipped) SELECT id,'katana',false FROM plaza.users
 ON CONFLICT DO NOTHING;
-- New accounts get it from a trigger, so open_google_account/open_guest_account stay untouched
-- (other migrations may replace those functions).
CREATE FUNCTION plaza.grant_starter_katana() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
BEGIN
 INSERT INTO plaza.user_weapons(user_id,weapon_id,equipped) VALUES(NEW.user_id,'katana',false) ON CONFLICT DO NOTHING;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION plaza.grant_starter_katana() FROM PUBLIC;
CREATE TRIGGER grant_starter_katana AFTER INSERT ON plaza.profiles
 FOR EACH ROW EXECUTE FUNCTION plaza.grant_starter_katana();
INSERT INTO plaza.schema_migrations(version) VALUES('006_katana');
\endif
COMMIT;
