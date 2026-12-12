\set ON_ERROR_STOP on
BEGIN;
SELECT pg_advisory_xact_lock(514918732);
SET LOCAL ROLE crazy_plaza_owner;
SELECT NOT EXISTS(SELECT FROM plaza.schema_migrations WHERE version='038_ai_duck') AS pending \gset
\if :pending
-- AI 오리 (shared/aiduck.mjs): a gear item ('aiDuck'), handed out only — never given by default.
ALTER TABLE plaza.user_gear DROP CONSTRAINT user_gear_item_id_check;
ALTER TABLE plaza.user_gear ADD CONSTRAINT user_gear_item_id_check
 CHECK(item_id IN ('hook','bamboo','arrow','straw','leather','ironHelmet','ironSuit','jetHelmet','jetSuit','padding','santaHat','santaSuit','sunglasses','roundGlasses','aiGlasses','scarf','furCoat','headset','rewind','decoy','magnet','banana','portal',
  'myCar','myBike','myRetona','myCybertruck','myBicycle','myScooter','aiDuck'));

-- The name and personality its owner gave it in the chat (one duck per account).
CREATE TABLE plaza.ai_ducks (
 user_id uuid PRIMARY KEY REFERENCES plaza.users ON DELETE CASCADE,
 name text NOT NULL CHECK(char_length(name) BETWEEN 1 AND 12),
 persona text NOT NULL DEFAULT '' CHECK(char_length(persona)<=300),
 updated_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON plaza.ai_ducks FROM PUBLIC;

CREATE FUNCTION plaza.ai_duck_of(uid uuid) RETURNS TABLE(name text, persona text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
 SELECT d.name, d.persona FROM plaza.ai_ducks d WHERE d.user_id=uid
$$;
CREATE FUNCTION plaza.save_ai_duck(uid uuid, chosen text, about text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
BEGIN
 IF chosen IS NULL OR char_length(chosen) NOT BETWEEN 1 AND 12 OR char_length(coalesce(about,''))>300 THEN
  RAISE EXCEPTION 'Bad duck' USING ERRCODE='22023';
 END IF;
 INSERT INTO plaza.ai_ducks(user_id,name,persona) VALUES(uid,chosen,coalesce(about,''))
 ON CONFLICT(user_id) DO UPDATE SET name=excluded.name,persona=excluded.persona,updated_at=now();
END $$;
REVOKE ALL ON FUNCTION plaza.ai_duck_of(uuid),plaza.save_ai_duck(uuid,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION plaza.ai_duck_of(uuid),plaza.save_ai_duck(uuid,text,text) TO crazy_plaza_app;
INSERT INTO plaza.schema_migrations(version) VALUES('038_ai_duck');
\endif
COMMIT;
