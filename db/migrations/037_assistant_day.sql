\set ON_ERROR_STOP on
BEGIN;
SELECT pg_advisory_xact_lock(514918732);
SET LOCAL ROLE crazy_plaza_owner;
SELECT NOT EXISTS(SELECT FROM plaza.schema_migrations WHERE version='037_assistant_day') AS pending \gset
\if :pending
-- 비서봇 are hired for one real day (shared/assistant.mjs hireFor). After that the robot is free
-- again: owners lists only hires still running, and hiring clears the ones that ran out.
-- The results gain `until` (ms since 1970) at the end, so older servers reading the first
-- columns keep working.
DROP FUNCTION plaza.assistant_owners();
CREATE FUNCTION plaza.assistant_owners() RETURNS TABLE(desk smallint, user_id uuid, until_ms bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
 SELECT a.desk, a.user_id, (extract(epoch FROM a.hired_at + interval '1 day')*1000)::bigint
 FROM plaza.assistants a WHERE a.hired_at > now() - interval '1 day'
$$;
DROP FUNCTION plaza.hire_assistant(uuid,smallint);
CREATE FUNCTION plaza.hire_assistant(uid uuid, chosen smallint) RETURNS TABLE(gold_left bigint, price bigint, until_ms bigint)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
DECLARE cost bigint; balance bigint; started timestamptz;
BEGIN
 IF chosen IS NULL OR chosen<0 OR chosen>=16 THEN RAISE EXCEPTION 'Bad desk' USING ERRCODE='22023'; END IF;
 IF EXISTS(SELECT FROM plaza.users u WHERE u.id=uid AND u.is_guest) THEN RETURN; END IF;
 DELETE FROM plaza.assistants a WHERE a.hired_at <= now() - interval '1 day';
 IF EXISTS(SELECT FROM plaza.assistants a WHERE a.desk=chosen OR a.user_id=uid) THEN RETURN; END IF;
 SELECT s.value INTO cost FROM plaza.game_settings s WHERE s.key='assistant_price';
 UPDATE plaza.profiles p SET gold=p.gold-cost WHERE p.user_id=uid AND p.gold>=cost RETURNING p.gold INTO balance;
 IF balance IS NULL THEN RETURN; END IF;
 INSERT INTO plaza.assistants(desk,user_id) VALUES(chosen,uid) RETURNING hired_at INTO started;
 RETURN QUERY SELECT balance, cost, (extract(epoch FROM started + interval '1 day')*1000)::bigint;
END $$;
REVOKE ALL ON FUNCTION plaza.assistant_owners(),plaza.hire_assistant(uuid,smallint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION plaza.assistant_owners(),plaza.hire_assistant(uuid,smallint) TO crazy_plaza_app;
INSERT INTO plaza.schema_migrations(version) VALUES('037_assistant_day');
\endif
COMMIT;
