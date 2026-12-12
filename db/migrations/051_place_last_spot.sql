\set ON_ERROR_STOP on
BEGIN;
SELECT pg_advisory_xact_lock(514918732);
SET LOCAL ROLE crazy_plaza_owner;
SELECT NOT EXISTS(SELECT FROM plaza.schema_migrations WHERE version='051_place_last_spot') AS pending \gset
\if :pending
-- Where a duck stood when it left (or that it was in its own 캠핑카): coming back, it is there again.
-- The bed (user_places.bed) is now only where it gets up after falling down.
ALTER TABLE plaza.user_places ADD COLUMN last jsonb CHECK(last IS NULL OR jsonb_typeof(last)='object' AND length(last::text)<200);
REVOKE ALL ON FUNCTION plaza.place_set(uuid,jsonb,jsonb) FROM crazy_plaza_app;
DROP FUNCTION plaza.place_set(uuid,jsonb,jsonb);
CREATE FUNCTION plaza.place_set(uid uuid, bed_place jsonb, camper_place jsonb, last_place jsonb) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
 INSERT INTO plaza.user_places(user_id,bed,camper,last,updated_at) VALUES(uid,bed_place,camper_place,last_place,now())
 ON CONFLICT(user_id) DO UPDATE SET bed=excluded.bed,camper=excluded.camper,last=excluded.last,updated_at=now();
$$;
REVOKE ALL ON FUNCTION plaza.place_set(uuid,jsonb,jsonb,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION plaza.place_set(uuid,jsonb,jsonb,jsonb) TO crazy_plaza_app;
INSERT INTO plaza.schema_migrations(version) VALUES('051_place_last_spot');
\endif
COMMIT;
