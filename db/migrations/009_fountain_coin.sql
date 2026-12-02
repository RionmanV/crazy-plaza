\set ON_ERROR_STOP on
BEGIN;
SELECT pg_advisory_xact_lock(514918732);
SET LOCAL ROLE crazy_plaza_owner;
SELECT NOT EXISTS(SELECT FROM plaza.schema_migrations WHERE version='009_fountain_coin') AS pending \gset
\if :pending
CREATE FUNCTION plaza.toss_fountain_coin(uid uuid) RETURNS bigint
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
DECLARE balance bigint;
BEGIN
 UPDATE plaza.profiles SET gold=gold-1 WHERE user_id=uid AND gold>=1 RETURNING gold INTO balance;
 RETURN balance;
END $$;
REVOKE ALL ON FUNCTION plaza.toss_fountain_coin(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION plaza.toss_fountain_coin(uuid) TO crazy_plaza_app;
INSERT INTO plaza.schema_migrations(version) VALUES('009_fountain_coin');
\endif
COMMIT;
