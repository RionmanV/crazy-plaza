\set ON_ERROR_STOP on
BEGIN;
SELECT pg_advisory_xact_lock(514918732);
SET LOCAL ROLE crazy_plaza_owner;
SELECT NOT EXISTS(SELECT FROM plaza.schema_migrations WHERE version='054_fixed_npcs') AS pending \gset
\if :pending
-- One durable admin note per move. Read only the last placement for each outdoor NPC.
CREATE INDEX admin_npc_position ON plaza.admin_log ((detail->>'kind'),id DESC) WHERE action='npc-position';
CREATE FUNCTION plaza.fixed_npc_positions() RETURNS SETOF jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
 SELECT DISTINCT ON (detail->>'kind') detail FROM plaza.admin_log
 WHERE action='npc-position' AND detail->>'kind' IN ('grandma','bell')
 ORDER BY detail->>'kind',id DESC;
$$;
REVOKE ALL ON FUNCTION plaza.fixed_npc_positions() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION plaza.fixed_npc_positions() TO crazy_plaza_app;
INSERT INTO plaza.schema_migrations(version) VALUES('054_fixed_npcs');
\endif
COMMIT;
