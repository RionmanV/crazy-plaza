\set ON_ERROR_STOP on
BEGIN;
SELECT pg_advisory_xact_lock(514918732);
SET LOCAL ROLE crazy_plaza_owner;
SELECT NOT EXISTS(SELECT FROM plaza.schema_migrations WHERE version='082_titles') AS pending \gset
\if :pending
ALTER TABLE plaza.miner_progress ADD COLUMN beta boolean NOT NULL DEFAULT false,
 ADD COLUMN homeowner boolean NOT NULL DEFAULT false, ADD COLUMN trained boolean NOT NULL DEFAULT false,
 ADD COLUMN crusher boolean NOT NULL DEFAULT false, ADD COLUMN deaths int NOT NULL DEFAULT 0,
 ADD COLUMN rides int NOT NULL DEFAULT 0;
UPDATE plaza.miner_progress SET title=CASE WHEN title='' THEN '' ELSE '뉴비' END,crusher=(used>=2000);
ALTER TABLE plaza.miner_progress ALTER COLUMN title SET DEFAULT '뉴비';
INSERT INTO plaza.miner_progress(user_id,deaths)
 SELECT uid,count(*) FROM plaza.activity JOIN plaza.users u ON u.id=uid WHERE kind='death' GROUP BY uid
 ON CONFLICT(user_id) DO UPDATE SET deaths=excluded.deaths;

CREATE OR REPLACE FUNCTION plaza.miner_state(uid uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
 SELECT coalesce((SELECT jsonb_build_object('day',day,'used',used,'total',total,'nodes',nodes,'title',title,
 'honors',jsonb_build_object('beta',beta::int,'owner',homeowner::int,'dojo',trained::int*4,
 'crusher',crusher::int*2000,'deaths',deaths,'rides',rides))
 FROM plaza.miner_progress WHERE user_id=uid),'{}'::jsonb)
$$;
CREATE OR REPLACE FUNCTION plaza.wear_title(uid uuid, chosen text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
BEGIN
 INSERT INTO plaza.miner_progress(user_id) VALUES(uid) ON CONFLICT DO NOTHING;
 UPDATE plaza.miner_progress SET title=chosen WHERE user_id=uid AND
 (chosen IN ('','뉴비') OR (chosen='Beta Tester' AND beta) OR (chosen='분쇄기' AND crusher)
 OR (chosen='불사조' AND deaths>=777) OR (chosen='건물주' AND homeowner)
 OR (chosen='단련' AND trained) OR (chosen='K-PASS' AND rides>=100));
 RETURN FOUND;
END $$;

CREATE FUNCTION plaza.unlock_titles(uid uuid,participant boolean,owns boolean,trained_now boolean) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
 INSERT INTO plaza.miner_progress AS p(user_id,beta,homeowner,trained) VALUES(uid,participant,owns,trained_now)
 ON CONFLICT(user_id) DO UPDATE SET beta=p.beta OR participant,homeowner=p.homeowner OR owns,trained=p.trained OR trained_now
$$;
CREATE FUNCTION plaza.check_crusher() RETURNS trigger
LANGUAGE plpgsql SET search_path=pg_catalog,plaza AS $$
BEGIN
 NEW.crusher:=true;
 RETURN NEW;
END $$;
CREATE TRIGGER check_crusher BEFORE UPDATE OF used ON plaza.miner_progress FOR EACH ROW
 WHEN (NEW.used=2000) EXECUTE FUNCTION plaza.check_crusher();

CREATE OR REPLACE FUNCTION plaza.record_death(victim uuid, label text, killer uuid, actor text, cause text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
BEGIN
 INSERT INTO plaza.activity(kind,uid,who,other_id,other_name,reason)
 VALUES('death',victim,left(label,80),killer,left(actor,80),left(cause,80));
 IF victim IS NOT NULL THEN
  INSERT INTO plaza.miner_progress AS p(user_id,deaths) VALUES(victim,1)
  ON CONFLICT(user_id) DO UPDATE SET deaths=p.deaths+1;
 END IF;
END $$;

-- Same lock order as dig_ore. Count only successful fare payments.
CREATE FUNCTION plaza.bus_ticket(uid uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
DECLARE n int; fare int; balance bigint;
BEGIN
 PERFORM 1 FROM plaza.profiles WHERE user_id=uid FOR UPDATE;
 IF NOT FOUND THEN RETURN NULL; END IF;
 INSERT INTO plaza.miner_progress(user_id) VALUES(uid) ON CONFLICT DO NOTHING;
 SELECT rides INTO n FROM plaza.miner_progress WHERE user_id=uid FOR UPDATE;
 fare:=CASE WHEN n>=100 THEN 4 ELSE 5 END;
 balance:=plaza.spend_gold(uid,fare);
 IF balance IS NULL THEN RETURN NULL; END IF;
 UPDATE plaza.miner_progress SET rides=n+1 WHERE user_id=uid;
 RETURN jsonb_build_object('gold',balance::text,'paid',fare,'rides',n+1);
END $$;
REVOKE ALL ON FUNCTION plaza.check_crusher(),plaza.bus_ticket(uuid),plaza.unlock_titles(uuid,boolean,boolean,boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION plaza.bus_ticket(uuid),plaza.unlock_titles(uuid,boolean,boolean,boolean) TO crazy_plaza_app;
INSERT INTO plaza.schema_migrations(version) VALUES('082_titles');
\endif
COMMIT;
