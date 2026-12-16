\set ON_ERROR_STOP on
BEGIN;
SELECT pg_advisory_xact_lock(514918732);
SET LOCAL ROLE crazy_plaza_owner;
SELECT NOT EXISTS(SELECT FROM plaza.schema_migrations WHERE version='063_weapon_experience') AS pending \gset
\if :pending
-- copies는 기본 무기 1개를 포함한 누적 획득량. 별을 올려도 차감하지 않는다.
INSERT INTO plaza.weapons(id,name,max_stars) VALUES ('ak47','AK-47',3) ON CONFLICT(id) DO NOTHING;
UPDATE plaza.weapons SET max_stars=3;
DROP FUNCTION plaza.upgrade_weapon(uuid,text);

CREATE FUNCTION plaza.weapon_experience() RETURNS trigger
LANGUAGE plpgsql SET search_path=pg_catalog,plaza AS $$
BEGIN
 -- 관리자가 지정한 별도 보존한다. 일반 지급은 copies만 더한다.
 NEW.copies:=greatest(NEW.copies,1+NEW.stars*(NEW.stars+1)/2);
 NEW.stars:=CASE WHEN NEW.copies>=7 THEN 3 WHEN NEW.copies>=4 THEN 2
                 WHEN NEW.copies>=2 THEN 1 ELSE 0 END;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION plaza.weapon_experience() FROM PUBLIC,crazy_plaza_app;
CREATE TRIGGER weapon_experience BEFORE INSERT OR UPDATE OF copies,stars ON plaza.user_weapons
 FOR EACH ROW EXECUTE FUNCTION plaza.weapon_experience();

-- 종전 0별은 첫 1개가 포함되고, 1별부터는 강화 뒤 남은 재료만 저장되어 있었다.
UPDATE plaza.user_weapons SET copies=copies+CASE WHEN stars=0 THEN 0 ELSE 1+stars*(stars+1)/2 END;
INSERT INTO plaza.schema_migrations(version) VALUES('063_weapon_experience');
\endif
COMMIT;
