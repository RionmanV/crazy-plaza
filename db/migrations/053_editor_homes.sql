\set ON_ERROR_STOP on
BEGIN;
SELECT pg_advisory_xact_lock(514918732);
SET LOCAL ROLE crazy_plaza_owner;
SELECT NOT EXISTS(SELECT FROM plaza.schema_migrations WHERE version='053_editor_homes') AS pending \gset
\if :pending
-- Fixed address slots work like villas. Only placed homes appear in the game.
ALTER TABLE plaza.homes DROP CONSTRAINT homes_home_check;
ALTER TABLE plaza.homes ADD CONSTRAINT homes_home_check CHECK(home ~ '^(village([1-9][0-9]?|10[0-9]|110)|villa[1-9]|mansion[2-4]?)$');
INSERT INTO plaza.homes(home,price) SELECT 'village'||n,10000 FROM generate_series(11,110) n ON CONFLICT DO NOTHING;
INSERT INTO plaza.homes(home,price) SELECT 'mansion'||n,100000 FROM generate_series(2,4) n ON CONFLICT DO NOTHING;
INSERT INTO plaza.schema_migrations(version) VALUES('053_editor_homes');
\endif
COMMIT;
