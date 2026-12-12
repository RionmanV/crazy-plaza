\set ON_ERROR_STOP on
BEGIN;
SELECT pg_advisory_xact_lock(514918732);
SET LOCAL ROLE crazy_plaza_owner;
SELECT NOT EXISTS(SELECT FROM plaza.schema_migrations WHERE version='029_whitelist') AS pending \gset
\if :pending
-- 화이트리스트 (관리자.cmd → 화이트리스트 탭): while the mode is on, only the members on the list
-- (and admins) may enter the plaza. The list and the switch stay through restarts.
CREATE TABLE plaza.whitelist (
 user_id uuid PRIMARY KEY REFERENCES plaza.users ON DELETE CASCADE,
 added_at timestamptz NOT NULL DEFAULT now()
);
-- One row: whether the mode is on.
CREATE TABLE plaza.whitelist_mode (
 one boolean PRIMARY KEY DEFAULT true CHECK(one),
 enabled boolean NOT NULL DEFAULT false,
 updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO plaza.whitelist_mode(one,enabled) VALUES(true,false);
REVOKE ALL ON plaza.whitelist, plaza.whitelist_mode FROM PUBLIC;

-- The switch and the members on the list (members only: guests can never be listed).
CREATE FUNCTION plaza.whitelist_state() RETURNS TABLE(enabled boolean, ids uuid[])
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
 SELECT m.enabled, coalesce((SELECT array_agg(w.user_id ORDER BY w.added_at) FROM plaza.whitelist w),'{}')
 FROM plaza.whitelist_mode m
$$;
CREATE FUNCTION plaza.set_whitelist_mode(turn_on boolean) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
 UPDATE plaza.whitelist_mode SET enabled=turn_on,updated_at=now()
$$;
-- Adds members (guests and unknown ids are skipped); returns how many were added.
CREATE FUNCTION plaza.whitelist_add(uids uuid[]) RETURNS int
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
DECLARE added int;
BEGIN
 IF coalesce(array_length(uids,1),0)>500 THEN RAISE EXCEPTION 'Too many' USING ERRCODE='22023'; END IF;
 INSERT INTO plaza.whitelist(user_id)
  SELECT u.id FROM plaza.users u WHERE u.id=ANY(uids) AND NOT u.is_guest ON CONFLICT DO NOTHING;
 GET DIAGNOSTICS added=ROW_COUNT;
 RETURN added;
END $$;
CREATE FUNCTION plaza.whitelist_remove(uids uuid[]) RETURNS int
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
DECLARE removed int;
BEGIN
 DELETE FROM plaza.whitelist WHERE user_id=ANY(uids);
 GET DIAGNOSTICS removed=ROW_COUNT;
 RETURN removed;
END $$;
REVOKE ALL ON FUNCTION plaza.whitelist_state(),plaza.set_whitelist_mode(boolean),plaza.whitelist_add(uuid[]),
 plaza.whitelist_remove(uuid[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION plaza.whitelist_state(),plaza.set_whitelist_mode(boolean),plaza.whitelist_add(uuid[]),
 plaza.whitelist_remove(uuid[]) TO crazy_plaza_app;
INSERT INTO plaza.schema_migrations(version) VALUES('029_whitelist');
\endif
COMMIT;
