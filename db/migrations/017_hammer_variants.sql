\set ON_ERROR_STOP on
BEGIN;
SELECT pg_advisory_xact_lock(514918732);
SET LOCAL ROLE crazy_plaza_owner;
SELECT NOT EXISTS(SELECT FROM plaza.schema_migrations WHERE version='017_hammer_variants') AS pending \gset
\if :pending
UPDATE plaza.weapons SET name='망치' WHERE id='hammer';
INSERT INTO plaza.weapons(id,name,max_stars) VALUES ('toy_hammer','뿅망치',1);
INSERT INTO plaza.schema_migrations(version) VALUES('017_hammer_variants');
\endif
COMMIT;
