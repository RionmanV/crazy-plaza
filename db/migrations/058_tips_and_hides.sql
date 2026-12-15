\set ON_ERROR_STOP on
BEGIN;
SELECT pg_advisory_xact_lock(514918732);
SET LOCAL ROLE crazy_plaza_owner;
SELECT NOT EXISTS(SELECT FROM plaza.schema_migrations WHERE version='058_tips_and_hides') AS pending \gset
\if :pending
CREATE TABLE plaza.outdoor_progress(
 user_id uuid PRIMARY KEY REFERENCES plaza.users ON DELETE CASCADE,
 tips_friend boolean NOT NULL DEFAULT false,
 hides int NOT NULL DEFAULT 0 CHECK(hides BETWEEN 0 AND 10000)
);
CREATE FUNCTION plaza.outdoor_status(uid uuid) RETURNS TABLE(tips_friend boolean,hides int)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
 SELECT p.tips_friend,p.hides FROM plaza.outdoor_progress p WHERE p.user_id=uid
$$;
CREATE FUNCTION plaza.set_tips_friend(uid uuid,enabled boolean) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
 INSERT INTO plaza.outdoor_progress(user_id,tips_friend) VALUES(uid,enabled)
 ON CONFLICT(user_id) DO UPDATE SET tips_friend=EXCLUDED.tips_friend
$$;
CREATE FUNCTION plaza.collect_hides(uid uuid,amount int) RETURNS int
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
DECLARE count_after int;
BEGIN
 IF amount NOT BETWEEN 2 AND 4 THEN RAISE EXCEPTION 'Invalid hide count' USING ERRCODE='22023'; END IF;
 INSERT INTO plaza.outdoor_progress(user_id,hides) VALUES(uid,amount)
 ON CONFLICT(user_id) DO UPDATE SET hides=plaza.outdoor_progress.hides+EXCLUDED.hides
 WHERE plaza.outdoor_progress.hides+EXCLUDED.hides<=10000 RETURNING hides INTO count_after;
 RETURN count_after;
END $$;
CREATE FUNCTION plaza.sell_hides(uid uuid) RETURNS TABLE(sold int,gold bigint)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
BEGIN
 SELECT p.hides INTO sold FROM plaza.outdoor_progress p WHERE user_id=uid FOR UPDATE;
 IF coalesce(sold,0)=0 THEN RETURN; END IF;
 UPDATE plaza.outdoor_progress SET hides=0 WHERE user_id=uid;
 UPDATE plaza.profiles p SET gold=p.gold+sold*8 WHERE p.user_id=uid RETURNING p.gold INTO gold;
 IF gold IS NULL THEN RAISE EXCEPTION 'No such account' USING ERRCODE='22023'; END IF;
 RETURN NEXT;
END $$;
REVOKE ALL ON FUNCTION plaza.outdoor_status(uuid),plaza.set_tips_friend(uuid,boolean),plaza.collect_hides(uuid,int),plaza.sell_hides(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION plaza.outdoor_status(uuid),plaza.set_tips_friend(uuid,boolean),plaza.collect_hides(uuid,int),plaza.sell_hides(uuid) TO crazy_plaza_app;
INSERT INTO plaza.schema_migrations(version) VALUES('058_tips_and_hides');
\endif
COMMIT;
