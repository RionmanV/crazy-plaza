\set ON_ERROR_STOP on
BEGIN;
SELECT pg_advisory_xact_lock(514918732);
SET LOCAL ROLE crazy_plaza_owner;
SELECT NOT EXISTS(SELECT FROM plaza.schema_migrations WHERE version='056_quest_chains') AS pending \gset
\if :pending
ALTER TABLE plaza.npcs DROP CONSTRAINT npcs_def_check,
 ADD CHECK(jsonb_typeof(def)='object' AND octet_length(def::text)<=65536);
ALTER TABLE plaza.npc_quests ADD COLUMN slot int NOT NULL DEFAULT 0 CHECK(slot BETWEEN 0 AND 5),
 DROP CONSTRAINT npc_quests_pkey, ADD PRIMARY KEY(user_id,npc_id,slot);

CREATE FUNCTION plaza.quest_chain_states(uid uuid) RETURNS TABLE(npc_id int,slot int,done boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
 SELECT q.npc_id,q.slot,q.done FROM plaza.npc_quests q WHERE q.user_id=uid
$$;
CREATE FUNCTION plaza.start_quest_step(uid uuid,nid int,step int) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
 INSERT INTO plaza.npc_quests(user_id,npc_id,slot) VALUES(uid,nid,step) ON CONFLICT DO NOTHING
$$;
CREATE FUNCTION plaza.drop_quest_step(uid uuid,nid int,step int) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
 DELETE FROM plaza.npc_quests WHERE user_id=uid AND npc_id=nid AND slot=step AND NOT done
$$;
CREATE FUNCTION plaza.finish_quest_step(uid uuid,nid int,step int,reward bigint,again boolean,gear text) RETURNS bigint
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
DECLARE balance bigint;
BEGIN
 IF reward NOT BETWEEN 0 AND 100000 THEN RAISE EXCEPTION 'Invalid reward' USING ERRCODE='22023'; END IF;
 IF again THEN
  DELETE FROM plaza.npc_quests WHERE user_id=uid AND npc_id=nid AND slot=step AND NOT done;
 ELSE
  UPDATE plaza.npc_quests SET done=true,updated_at=now() WHERE user_id=uid AND npc_id=nid AND slot=step AND NOT done;
 END IF;
 IF NOT FOUND THEN RETURN NULL; END IF;
 UPDATE plaza.profiles p SET gold=p.gold+reward WHERE p.user_id=uid RETURNING p.gold INTO balance;
 IF balance IS NULL THEN RAISE EXCEPTION 'No such account' USING ERRCODE='22023'; END IF;
 IF gear<>'' THEN PERFORM plaza.give_gear(uid,gear); END IF;
 RETURN balance;
END $$;
REVOKE ALL ON FUNCTION plaza.quest_chain_states(uuid),plaza.start_quest_step(uuid,int,int),
 plaza.drop_quest_step(uuid,int,int),plaza.finish_quest_step(uuid,int,int,bigint,boolean,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION plaza.quest_chain_states(uuid),plaza.start_quest_step(uuid,int,int),
 plaza.drop_quest_step(uuid,int,int),plaza.finish_quest_step(uuid,int,int,bigint,boolean,text) TO crazy_plaza_app;

CREATE OR REPLACE FUNCTION plaza.npc_quest_states(uid uuid) RETURNS TABLE(npc_id int,done boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
 SELECT q.npc_id,q.done FROM plaza.quest_chain_states(uid) q WHERE q.slot=0
$$;
CREATE OR REPLACE FUNCTION plaza.drop_npc_quest(uid uuid,nid int) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
 SELECT plaza.drop_quest_step(uid,nid,0)
$$;
CREATE OR REPLACE FUNCTION plaza.finish_npc_quest(uid uuid,nid int,reward bigint) RETURNS bigint
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
 SELECT plaza.finish_quest_step(uid,nid,0,reward,false,'')
$$;
CREATE OR REPLACE FUNCTION plaza.repeat_npc_quest(uid uuid,nid int,reward bigint) RETURNS bigint
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
 SELECT plaza.finish_quest_step(uid,nid,0,reward,true,'')
$$;
INSERT INTO plaza.schema_migrations(version) VALUES('056_quest_chains');
\endif
COMMIT;
