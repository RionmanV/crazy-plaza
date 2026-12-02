\set ON_ERROR_STOP on
BEGIN;
SELECT pg_advisory_xact_lock(514918732);
SET LOCAL ROLE crazy_plaza_owner;
SELECT NOT EXISTS(SELECT FROM plaza.schema_migrations WHERE version='008_firework') AS pending \gset
\if :pending
-- The firework skill (rules in server/shared/skills.mjs). Nobody owns it yet: an admin gives it with /skill.
INSERT INTO plaza.skills VALUES ('firework','폭죽');
INSERT INTO plaza.schema_migrations(version) VALUES('008_firework');
\endif
COMMIT;
