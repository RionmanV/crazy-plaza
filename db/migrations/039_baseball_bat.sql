\set ON_ERROR_STOP on
BEGIN;
SELECT pg_advisory_xact_lock(514918732);
SET LOCAL ROLE crazy_plaza_owner;
SELECT NOT EXISTS(SELECT FROM plaza.schema_migrations WHERE version='039_baseball_bat') AS pending \gset
\if :pending
INSERT INTO plaza.weapons(id,name,max_stars) VALUES ('baseball_bat','야구 방망이',2);
INSERT INTO plaza.schema_migrations(version) VALUES('039_baseball_bat');
\endif
COMMIT;
