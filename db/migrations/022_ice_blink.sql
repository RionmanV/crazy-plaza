\set ON_ERROR_STOP on
BEGIN;
SELECT pg_advisory_xact_lock(514918732);
SET LOCAL ROLE crazy_plaza_owner;
SELECT NOT EXISTS(SELECT FROM plaza.schema_migrations WHERE version='022_ice_blink') AS pending \gset
\if :pending
-- 아이스 에이지 and 점멸 skills (rules in server/shared/skills.mjs). Nobody owns them yet: an admin gives them with /skill.
INSERT INTO plaza.skills VALUES ('iceAge','아이스 에이지'),('blink','점멸');
INSERT INTO plaza.schema_migrations(version) VALUES('022_ice_blink');
\endif
COMMIT;
