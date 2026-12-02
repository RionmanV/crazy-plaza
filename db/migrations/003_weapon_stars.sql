\set ON_ERROR_STOP on
BEGIN;
SELECT pg_advisory_xact_lock(514918732);
SET LOCAL ROLE crazy_plaza_owner;
SELECT NOT EXISTS(SELECT FROM plaza.schema_migrations WHERE version='003_weapon_stars') AS pending \gset
\if :pending
-- Every owned weapon has a star level and a number of copies. Two copies merge into one
-- weapon with one more star (server/shared/weapons.mjs decides what each star unlocks).
ALTER TABLE plaza.weapons ADD COLUMN max_stars smallint NOT NULL DEFAULT 0 CHECK(max_stars BETWEEN 0 AND 5);
UPDATE plaza.weapons SET max_stars=2 WHERE id='fists';
UPDATE plaza.weapons SET max_stars=1 WHERE id='hammer';
ALTER TABLE plaza.user_weapons
 ADD COLUMN stars smallint NOT NULL DEFAULT 0 CHECK(stars BETWEEN 0 AND 5),
 ADD COLUMN copies integer NOT NULL DEFAULT 1 CHECK(copies>=1);

-- Merge two copies into one more star. Returns the new star level.
CREATE FUNCTION plaza.upgrade_weapon(uid uuid, chosen text) RETURNS smallint
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
DECLARE result smallint;
BEGIN
 UPDATE plaza.user_weapons i SET stars=i.stars+1, copies=i.copies-1
  FROM plaza.weapons w
  WHERE i.user_id=uid AND i.weapon_id=chosen AND w.id=i.weapon_id AND i.copies>=2 AND i.stars<w.max_stars
  RETURNING i.stars INTO result;
 IF result IS NULL THEN RAISE EXCEPTION 'Cannot upgrade' USING ERRCODE='22023'; END IF;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION plaza.upgrade_weapon(uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION plaza.upgrade_weapon(uuid,text) TO crazy_plaza_app;
INSERT INTO plaza.schema_migrations(version) VALUES('003_weapon_stars');
\endif
COMMIT;
