\set ON_ERROR_STOP on
BEGIN;
SELECT pg_advisory_xact_lock(514918732);
SET LOCAL ROLE crazy_plaza_owner;
SELECT NOT EXISTS(SELECT FROM plaza.schema_migrations WHERE version='013_revoke_extra_items') AS pending \gset
\if :pending
DELETE FROM plaza.user_weapons
 WHERE weapon_id NOT IN ('fists','hammer') AND NOT plaza.is_repulsor_owner(user_id);
UPDATE plaza.user_weapons w SET equipped=true
 WHERE w.weapon_id='fists' AND NOT w.equipped AND NOT plaza.is_repulsor_owner(w.user_id)
 AND NOT EXISTS (SELECT FROM plaza.user_weapons i WHERE i.user_id=w.user_id AND i.equipped);
DELETE FROM plaza.user_skills WHERE NOT plaza.is_repulsor_owner(user_id);
DELETE FROM plaza.user_gear WHERE NOT plaza.is_repulsor_owner(user_id);
INSERT INTO plaza.schema_migrations(version) VALUES('013_revoke_extra_items');
\endif
COMMIT;
