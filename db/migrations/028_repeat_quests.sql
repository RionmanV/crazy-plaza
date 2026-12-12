\set ON_ERROR_STOP on
BEGIN;
SELECT pg_advisory_xact_lock(514918732);
SET LOCAL ROLE crazy_plaza_owner;
SELECT NOT EXISTS(SELECT FROM plaza.schema_migrations WHERE version='028_repeat_quests') AS pending \gset
\if :pending
-- Repeat quests (an NPC's quest with repeat: true, server/shared/npcs.mjs): finishing a taken one
-- gives the reward and forgets it, so it can be taken and done again (the new balance, or null if
-- it was not taken).
CREATE FUNCTION plaza.repeat_npc_quest(uid uuid, nid int, reward bigint) RETURNS bigint
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
DECLARE balance bigint;
BEGIN
 IF reward<0 OR reward>100000 THEN RAISE EXCEPTION 'Invalid reward' USING ERRCODE='22023'; END IF;
 DELETE FROM plaza.npc_quests WHERE user_id=uid AND npc_id=nid AND NOT done;
 IF NOT FOUND THEN RETURN NULL; END IF;
 UPDATE plaza.profiles p SET gold=p.gold+reward WHERE p.user_id=uid RETURNING p.gold INTO balance;
 IF balance IS NULL THEN RAISE EXCEPTION 'No such account' USING ERRCODE='22023'; END IF;
 RETURN balance;
END $$;
REVOKE ALL ON FUNCTION plaza.repeat_npc_quest(uuid,int,bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION plaza.repeat_npc_quest(uuid,int,bigint) TO crazy_plaza_app;
-- 우는 아이 (027) becomes a repeat quest: every golden marshmallow brought gets the talk and 10G.
-- Accounts that already finished it (done) can do it again too.
UPDATE plaza.npcs SET def=jsonb_set(def,'{quest,repeat}','true'),updated_at=now()
 WHERE def->>'name'='우는 아이' AND def->'quest'->>'item'='marshmallowPerfect';
DELETE FROM plaza.npc_quests q USING plaza.npcs n
 WHERE q.npc_id=n.id AND q.done AND (n.def->'quest'->>'repeat')::boolean;
INSERT INTO plaza.schema_migrations(version) VALUES('028_repeat_quests');
\endif
COMMIT;
