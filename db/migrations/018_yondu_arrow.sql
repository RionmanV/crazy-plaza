\set ON_ERROR_STOP on
BEGIN;
SELECT pg_advisory_xact_lock(514918732);
SET LOCAL ROLE crazy_plaza_owner;
SELECT NOT EXISTS(SELECT FROM plaza.schema_migrations WHERE version='018_yondu_arrow') AS pending \gset
\if :pending
-- 욘두 화살 (tool 'arrow'): a new tool that can be held in the bag. Nobody gets it automatically:
-- it is given with /give or the admin program.
ALTER TABLE plaza.user_gear DROP CONSTRAINT user_gear_item_id_check;
ALTER TABLE plaza.user_gear ADD CONSTRAINT user_gear_item_id_check
 CHECK(item_id IN ('hook','bamboo','arrow','straw','leather','ironHelmet','ironSuit'));
INSERT INTO plaza.schema_migrations(version) VALUES('018_yondu_arrow');
\endif
COMMIT;
