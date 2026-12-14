\set ON_ERROR_STOP on
BEGIN;
SELECT pg_advisory_xact_lock(514918732);
SET LOCAL ROLE crazy_plaza_owner;
SELECT NOT EXISTS(SELECT FROM plaza.schema_migrations WHERE version='057_single_villa_parking') AS pending \gset
\if :pending
-- Keep the lowest numbered occupied spot for each villa. All cars stay in the owners' bags.
WITH keep AS (
 SELECT home,min(slot) AS slot FROM plaza.home_parking WHERE home ~ '^villa[1-9][0-9]*$' GROUP BY home
)
UPDATE plaza.home_parking p SET slot=0 FROM keep WHERE p.home=keep.home AND p.slot=keep.slot AND p.slot<>0;
DELETE FROM plaza.home_parking WHERE home ~ '^villa[1-9][0-9]*$' AND slot<>0;
INSERT INTO plaza.schema_migrations(version) VALUES('057_single_villa_parking');
\endif
COMMIT;
