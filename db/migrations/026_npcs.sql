\set ON_ERROR_STOP on
BEGIN;
SELECT pg_advisory_xact_lock(514918732);
SET LOCAL ROLE crazy_plaza_owner;
SELECT NOT EXISTS(SELECT FROM plaza.schema_migrations WHERE version='026_npcs') AS pending \gset
\if :pending
-- NPCs made in the admin program (NPC 탭): each row is one NPC's settings (checked by
-- server/shared/npcs.mjs before it is saved), and the quests each account has taken or finished.
CREATE TABLE plaza.npcs (
 id serial PRIMARY KEY,
 def jsonb NOT NULL CHECK(jsonb_typeof(def)='object' AND octet_length(def::text)<=16384),
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE plaza.npc_quests (
 user_id uuid NOT NULL REFERENCES plaza.users ON DELETE CASCADE,
 npc_id int NOT NULL REFERENCES plaza.npcs ON DELETE CASCADE,
 done boolean NOT NULL DEFAULT false,
 updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(user_id,npc_id)
);
REVOKE ALL ON plaza.npcs, plaza.npc_quests FROM PUBLIC;
REVOKE ALL ON SEQUENCE plaza.npcs_id_seq FROM PUBLIC;

CREATE FUNCTION plaza.list_npcs() RETURNS TABLE(id int, def jsonb)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
 SELECT n.id,n.def FROM plaza.npcs n ORDER BY n.id
$$;
-- Saves one NPC: a new one when nid is null (at most 40), else that one. Returns its id
-- (null when there is no such NPC).
CREATE FUNCTION plaza.save_npc(nid int, d jsonb) RETURNS int
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
DECLARE saved int;
BEGIN
 IF nid IS NULL THEN
  PERFORM pg_advisory_xact_lock(514918733);
  IF (SELECT count(*) FROM plaza.npcs)>=40 THEN RAISE EXCEPTION 'Too many NPCs' USING ERRCODE='22023'; END IF;
  INSERT INTO plaza.npcs(def) VALUES(d) RETURNING id INTO saved;
 ELSE
  UPDATE plaza.npcs SET def=d,updated_at=now() WHERE id=nid RETURNING id INTO saved;
 END IF;
 RETURN saved;
END $$;
CREATE FUNCTION plaza.delete_npc(nid int) RETURNS boolean
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
 WITH gone AS (DELETE FROM plaza.npcs WHERE id=nid RETURNING id) SELECT EXISTS(SELECT FROM gone)
$$;
-- An account's quests: npc id and whether it is done (taken but not done: false).
CREATE FUNCTION plaza.npc_quest_states(uid uuid) RETURNS TABLE(npc_id int, done boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
 SELECT q.npc_id,q.done FROM plaza.npc_quests q WHERE q.user_id=uid
$$;
CREATE FUNCTION plaza.start_npc_quest(uid uuid, nid int) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
 INSERT INTO plaza.npc_quests(user_id,npc_id) VALUES(uid,nid) ON CONFLICT DO NOTHING
$$;
-- Finishes a taken quest once and gives its reward: the new balance (null if it was not taken
-- or is already done).
CREATE FUNCTION plaza.finish_npc_quest(uid uuid, nid int, reward bigint) RETURNS bigint
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
DECLARE balance bigint;
BEGIN
 IF reward<0 OR reward>100000 THEN RAISE EXCEPTION 'Invalid reward' USING ERRCODE='22023'; END IF;
 UPDATE plaza.npc_quests SET done=true,updated_at=now() WHERE user_id=uid AND npc_id=nid AND NOT done;
 IF NOT FOUND THEN RETURN NULL; END IF;
 UPDATE plaza.profiles p SET gold=p.gold+reward WHERE p.user_id=uid RETURNING p.gold INTO balance;
 IF balance IS NULL THEN RAISE EXCEPTION 'No such account' USING ERRCODE='22023'; END IF;
 RETURN balance;
END $$;
REVOKE ALL ON FUNCTION plaza.list_npcs(),plaza.save_npc(int,jsonb),plaza.delete_npc(int),plaza.npc_quest_states(uuid),
 plaza.start_npc_quest(uuid,int),plaza.finish_npc_quest(uuid,int,bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION plaza.list_npcs(),plaza.save_npc(int,jsonb),plaza.delete_npc(int),plaza.npc_quest_states(uuid),
 plaza.start_npc_quest(uuid,int),plaza.finish_npc_quest(uuid,int,bigint) TO crazy_plaza_app;
INSERT INTO plaza.schema_migrations(version) VALUES('026_npcs');
\endif
COMMIT;
