\set ON_ERROR_STOP on
BEGIN;
SELECT pg_advisory_xact_lock(514918732);
SET LOCAL ROLE crazy_plaza_owner;
SELECT NOT EXISTS(SELECT FROM plaza.schema_migrations WHERE version='034_stealth') AS pending \gset
\if :pending
INSERT INTO plaza.skills VALUES ('stealth','은신');
INSERT INTO plaza.schema_migrations(version) VALUES('034_stealth');
\endif
COMMIT;
