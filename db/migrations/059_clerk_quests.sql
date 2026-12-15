\set ON_ERROR_STOP on
BEGIN;
SELECT pg_advisory_xact_lock(514918732);
SET LOCAL ROLE crazy_plaza_owner;
SELECT NOT EXISTS(SELECT FROM plaza.schema_migrations WHERE version='059_clerk_quests') AS pending \gset
\if :pending
ALTER TABLE plaza.npc_quests DROP CONSTRAINT npc_quests_slot_check, ADD CHECK(slot BETWEEN 0 AND 60);
ALTER TABLE plaza.npcs DROP CONSTRAINT npcs_def_check,
 ADD CHECK(jsonb_typeof(def)='object' AND octet_length(def::text)<=524288);
CREATE UNIQUE INDEX npcs_quest_host_unique ON plaza.npcs ((def->>'host')) WHERE def ? 'host';
CREATE OR REPLACE FUNCTION plaza.save_npc(nid int,d jsonb) RETURNS int
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
DECLARE saved int;
BEGIN
 IF nid IS NULL THEN
  PERFORM pg_advisory_xact_lock(514918733);
  IF (SELECT count(*) FROM plaza.npcs WHERE NOT def ? 'host')>=40 THEN
   RAISE EXCEPTION 'Too many NPCs' USING ERRCODE='22023';
  END IF;
  INSERT INTO plaza.npcs(def) VALUES(d) RETURNING id INTO saved;
 ELSE
  UPDATE plaza.npcs SET def=d,updated_at=now() WHERE id=nid AND NOT def ? 'host' RETURNING id INTO saved;
 END IF;
 RETURN saved;
END $$;
CREATE FUNCTION plaza.save_clerk_quests(host text,definition jsonb) RETURNS int
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
DECLARE saved int;
BEGIN
 IF host NOT IN ('chief','tips','attendance') OR definition->>'host' IS DISTINCT FROM host THEN
  RAISE EXCEPTION 'Invalid quest host' USING ERRCODE='22023';
 END IF;
 INSERT INTO plaza.npcs(def) VALUES(definition)
 ON CONFLICT ((def->>'host')) WHERE def ? 'host' DO UPDATE SET def=EXCLUDED.def,updated_at=now()
 RETURNING id INTO saved;
 RETURN saved;
END $$;
REVOKE ALL ON FUNCTION plaza.save_clerk_quests(text,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION plaza.save_clerk_quests(text,jsonb) TO crazy_plaza_app;
INSERT INTO plaza.schema_migrations(version) VALUES('059_clerk_quests');
\endif
COMMIT;
