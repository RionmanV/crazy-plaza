\set ON_ERROR_STOP on
BEGIN;
SELECT pg_advisory_xact_lock(514918732);
SET LOCAL ROLE crazy_plaza_owner;
SELECT NOT EXISTS(SELECT FROM plaza.schema_migrations WHERE version='069_apartment_homes') AS pending \gset
\if :pending
ALTER TABLE plaza.homes DROP CONSTRAINT homes_home_check;
ALTER TABLE plaza.homes ADD CONSTRAINT homes_home_check CHECK(home ~ '^(village([1-9][0-9]?|10[0-9]|110)|villa[1-9]|mansion[2-4]?|apt(10[1-5]-[1-5]|20[1-4]-[1-8])0[12])$');
INSERT INTO plaza.homes(home,price)
 SELECT 'apt'||b||'-'||f||'0'||unit,CASE WHEN b<200 THEN 20000 ELSE 35000 END
 FROM unnest(ARRAY[101,102,103,104,105,201,202,203,204]) b
 CROSS JOIN LATERAL generate_series(1,CASE WHEN b<200 THEN 5 ELSE 8 END) f
 CROSS JOIN generate_series(1,2) unit ON CONFLICT DO NOTHING;
INSERT INTO plaza.schema_migrations(version) VALUES('069_apartment_homes');
\endif
COMMIT;
