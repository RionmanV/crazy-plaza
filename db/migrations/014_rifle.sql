\set ON_ERROR_STOP on
BEGIN;
SELECT pg_advisory_xact_lock(514918732);
SET LOCAL ROLE crazy_plaza_owner;
SELECT NOT EXISTS(SELECT FROM plaza.schema_migrations WHERE version='014_rifle') AS pending \gset
\if :pending
INSERT INTO plaza.weapons(id,name,max_stars) VALUES ('rifle','소총',0);
INSERT INTO plaza.schema_migrations(version) VALUES('014_rifle');
\endif
COMMIT;
