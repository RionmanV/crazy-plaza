\set ON_ERROR_STOP on
BEGIN;
SELECT pg_advisory_xact_lock(514918732);
SET LOCAL ROLE crazy_plaza_owner;
SELECT NOT EXISTS(SELECT FROM plaza.schema_migrations WHERE version='024_admin_nickname') AS pending \gset
\if :pending
-- The admin program can change a member's nickname (members choose theirs only once).
-- Same rules as choosing one: 2-12 Korean letters, Latin letters, digits or _, unique ignoring case.
CREATE FUNCTION plaza.admin_set_nickname(uid uuid, chosen text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
BEGIN
 IF chosen IS NULL OR chosen !~ '^[가-힣A-Za-z0-9_]{2,12}$' THEN
  RAISE EXCEPTION 'Invalid nickname' USING ERRCODE='22023';
 END IF;
 IF NOT EXISTS(SELECT FROM plaza.users WHERE id=uid AND NOT is_guest) THEN
  RAISE EXCEPTION 'No such member' USING ERRCODE='22023';
 END IF;
 UPDATE plaza.profiles SET nickname=chosen WHERE user_id=uid;
END $$;
REVOKE ALL ON FUNCTION plaza.admin_set_nickname(uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION plaza.admin_set_nickname(uuid,text) TO crazy_plaza_app;
INSERT INTO plaza.schema_migrations(version) VALUES('024_admin_nickname');
\endif
COMMIT;
