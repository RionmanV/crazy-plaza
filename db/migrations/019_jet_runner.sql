\set ON_ERROR_STOP on
BEGIN;
SELECT pg_advisory_xact_lock(514918732);
SET LOCAL ROLE crazy_plaza_owner;
SELECT NOT EXISTS(SELECT FROM plaza.schema_migrations WHERE version='019_jet_runner') AS pending \gset
\if :pending
ALTER TABLE plaza.user_gear DROP CONSTRAINT user_gear_item_id_check;
ALTER TABLE plaza.user_gear ADD CONSTRAINT user_gear_item_id_check
 CHECK(item_id IN ('hook','bamboo','arrow','straw','leather','ironHelmet','ironSuit','jetHelmet','jetSuit'));
INSERT INTO plaza.schema_migrations(version) VALUES('019_jet_runner');
\endif
COMMIT;
