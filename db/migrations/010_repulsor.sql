\set ON_ERROR_STOP on
BEGIN;
SELECT pg_advisory_xact_lock(514918732);
SET LOCAL ROLE crazy_plaza_owner;
SELECT NOT EXISTS(SELECT FROM plaza.schema_migrations WHERE version='010_repulsor') AS pending \gset
\if :pending
INSERT INTO plaza.weapons(id,name,max_stars) VALUES ('repulsor','리펄서',1);
INSERT INTO plaza.user_weapons(user_id,weapon_id,equipped,copies)
 SELECT id,'repulsor',false,2 FROM plaza.users ON CONFLICT DO NOTHING;
CREATE FUNCTION plaza.grant_starter_repulsor() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
BEGIN
 INSERT INTO plaza.user_weapons(user_id,weapon_id,equipped,copies)
 VALUES(NEW.user_id,'repulsor',false,2) ON CONFLICT DO NOTHING;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION plaza.grant_starter_repulsor() FROM PUBLIC;
CREATE TRIGGER grant_starter_repulsor AFTER INSERT ON plaza.profiles
 FOR EACH ROW EXECUTE FUNCTION plaza.grant_starter_repulsor();
INSERT INTO plaza.schema_migrations(version) VALUES('010_repulsor');
\endif
COMMIT;
