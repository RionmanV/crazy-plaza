\set ON_ERROR_STOP on
BEGIN;
SELECT pg_advisory_xact_lock(514918732);
SET LOCAL ROLE crazy_plaza_owner;
SELECT NOT EXISTS(SELECT FROM plaza.schema_migrations WHERE version='032_bow') AS pending \gset
\if :pending
-- 활 (server/shared/weapons.mjs): draw 1 s at 0★, 0.5 s at 1★. Handed out only; never given by default.
INSERT INTO plaza.weapons(id,name,max_stars) VALUES ('bow','활',1);
INSERT INTO plaza.schema_migrations(version) VALUES('032_bow');
\endif
COMMIT;
