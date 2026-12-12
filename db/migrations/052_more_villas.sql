\set ON_ERROR_STOP on
BEGIN;
SELECT pg_advisory_xact_lock(514918732);
SET LOCAL ROLE crazy_plaza_owner;
SELECT NOT EXISTS(SELECT FROM plaza.schema_migrations WHERE version='052_more_villas') AS pending \gset
\if :pending
-- 중형주택 (솔바람 저택) 4~9호: the map editor can place up to nine. Rows for all of them exist; the
-- game lists only the homes that are on the map (shared/map-layout.json), so unplaced ones stay hidden.
ALTER TABLE plaza.homes DROP CONSTRAINT homes_home_check;
ALTER TABLE plaza.homes ADD CONSTRAINT homes_home_check CHECK(home ~ '^(village([1-9]|10)|villa[1-9]|mansion)$');
INSERT INTO plaza.homes(home,price) SELECT 'villa'||n,40000 FROM generate_series(4,9) n ON CONFLICT DO NOTHING;
INSERT INTO plaza.schema_migrations(version) VALUES('052_more_villas');
\endif
COMMIT;
