\set ON_ERROR_STOP on
BEGIN;
SELECT pg_advisory_xact_lock(514918732);
SET LOCAL ROLE crazy_plaza_owner;
SELECT NOT EXISTS(SELECT FROM plaza.schema_migrations WHERE version='020_winter_wear') AS pending \gset
\if :pending
-- Padded jacket, sunglasses, round glasses and scarf (handed out only; never given by default).
ALTER TABLE plaza.user_gear DROP CONSTRAINT user_gear_item_id_check;
ALTER TABLE plaza.user_gear ADD CONSTRAINT user_gear_item_id_check
 CHECK(item_id IN ('hook','bamboo','arrow','straw','leather','ironHelmet','ironSuit','jetHelmet','jetSuit','padding','sunglasses','roundGlasses','scarf'));
INSERT INTO plaza.schema_migrations(version) VALUES('020_winter_wear');
\endif
COMMIT;
