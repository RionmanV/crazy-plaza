\set ON_ERROR_STOP on
BEGIN;
SELECT pg_advisory_xact_lock(514918732);
SET LOCAL ROLE crazy_plaza_owner;
SELECT NOT EXISTS(SELECT FROM plaza.schema_migrations WHERE version='011_private_repulsor_upgrade') AS pending \gset
\if :pending
DROP TRIGGER IF EXISTS grant_starter_repulsor ON plaza.profiles;
DROP FUNCTION IF EXISTS plaza.grant_starter_repulsor();

-- The owner matches the single hashed Google account configured by server/index.mjs.
CREATE FUNCTION plaza.is_repulsor_owner(uid uuid) RETURNS boolean
LANGUAGE sql STABLE SET search_path=pg_catalog,plaza AS $$
 SELECT EXISTS (SELECT FROM plaza.users WHERE id=uid AND NOT is_guest AND
  sha256(convert_to(lower(btrim(email)),'UTF8'))=decode('b0ff622e013b541dd97fb880c22972c9247511d7a3414f3f6dd585010f4b5195','hex'));
$$;
REVOKE ALL ON FUNCTION plaza.is_repulsor_owner(uuid) FROM PUBLIC;

DELETE FROM plaza.user_weapons WHERE weapon_id='repulsor' AND NOT plaza.is_repulsor_owner(user_id);
INSERT INTO plaza.user_weapons(user_id,weapon_id,equipped,copies)
 SELECT id,'repulsor',false,2 FROM plaza.users WHERE plaza.is_repulsor_owner(id) ON CONFLICT DO NOTHING;

CREATE FUNCTION plaza.grant_owner_repulsor() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
BEGIN
 IF plaza.is_repulsor_owner(NEW.user_id) THEN
  INSERT INTO plaza.user_weapons(user_id,weapon_id,equipped,copies)
   VALUES(NEW.user_id,'repulsor',false,2) ON CONFLICT DO NOTHING;
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION plaza.grant_owner_repulsor() FROM PUBLIC;
CREATE TRIGGER grant_owner_repulsor AFTER INSERT ON plaza.profiles
 FOR EACH ROW EXECUTE FUNCTION plaza.grant_owner_repulsor();

-- Copies are upgrade materials; a positive star level keeps the owned weapon even at zero.
ALTER TABLE plaza.user_weapons DROP CONSTRAINT IF EXISTS user_weapons_copies_check;
ALTER TABLE plaza.user_weapons ADD CONSTRAINT user_weapons_copies_check CHECK(copies>=0 AND (copies>0 OR stars>0));

CREATE OR REPLACE FUNCTION plaza.upgrade_weapon(uid uuid, chosen text) RETURNS smallint
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
DECLARE result smallint;
BEGIN
 IF chosen='repulsor' AND NOT plaza.is_repulsor_owner(uid) THEN
  RAISE EXCEPTION 'Weapon not available' USING ERRCODE='22023';
 END IF;
 UPDATE plaza.user_weapons i SET stars=i.stars+1,copies=i.copies-2
  FROM plaza.weapons w WHERE i.user_id=uid AND i.weapon_id=chosen AND w.id=i.weapon_id
   AND i.copies>=2 AND i.stars<w.max_stars
  RETURNING i.stars INTO result;
 IF result IS NULL THEN RAISE EXCEPTION 'Cannot upgrade' USING ERRCODE='22023'; END IF;
 RETURN result;
END $$;

CREATE OR REPLACE FUNCTION plaza.give_weapon(uid uuid, chosen text, amount int) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
BEGIN
 IF amount IS NULL OR amount<1 OR amount>20 OR (chosen='repulsor' AND NOT plaza.is_repulsor_owner(uid)) THEN
  RAISE EXCEPTION 'Weapon or amount not available' USING ERRCODE='22023';
 END IF;
 INSERT INTO plaza.user_weapons(user_id,weapon_id,equipped,copies) VALUES(uid,chosen,false,amount)
 ON CONFLICT(user_id,weapon_id) DO UPDATE SET copies=plaza.user_weapons.copies+excluded.copies;
END $$;
INSERT INTO plaza.schema_migrations(version) VALUES('011_private_repulsor_upgrade');
\endif
COMMIT;
