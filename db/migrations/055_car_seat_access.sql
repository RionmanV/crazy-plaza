\set ON_ERROR_STOP on
BEGIN;
SELECT pg_advisory_xact_lock(514918732);
SET LOCAL ROLE crazy_plaza_owner;
SELECT NOT EXISTS(SELECT FROM plaza.schema_migrations WHERE version='055_car_seat_access') AS pending \gset
\if :pending
ALTER TABLE plaza.user_places ADD COLUMN seat_access jsonb NOT NULL DEFAULT '{}'
 CHECK (jsonb_typeof(seat_access)='object' AND length(seat_access::text)<20000);

CREATE FUNCTION plaza.car_seats_set(uid uuid, car_id text, access jsonb) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
 INSERT INTO plaza.user_places AS p(user_id,seat_access,updated_at) VALUES(uid,jsonb_build_object(car_id,access),now())
 ON CONFLICT(user_id) DO UPDATE SET
 seat_access=jsonb_set(p.seat_access,ARRAY[car_id],access,true),updated_at=now();
$$;
REVOKE ALL ON FUNCTION plaza.car_seats_set(uuid,text,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION plaza.car_seats_set(uuid,text,jsonb) TO crazy_plaza_app;
INSERT INTO plaza.schema_migrations(version) VALUES('055_car_seat_access');
\endif
COMMIT;
