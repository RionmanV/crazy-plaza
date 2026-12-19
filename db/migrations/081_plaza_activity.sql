\set ON_ERROR_STOP on
BEGIN;
SELECT pg_advisory_xact_lock(514918732);
SET LOCAL ROLE crazy_plaza_owner;
SELECT NOT EXISTS(SELECT FROM plaza.schema_migrations WHERE version='081_plaza_activity') AS pending \gset
\if :pending
CREATE TABLE plaza.miner_progress(
 user_id uuid PRIMARY KEY REFERENCES plaza.users(id) ON DELETE CASCADE,
 day date, used int NOT NULL DEFAULT 0 CHECK(used BETWEEN 0 AND 2000),
 total bigint NOT NULL DEFAULT 0, nodes jsonb NOT NULL DEFAULT '{}', title text NOT NULL DEFAULT ''
);
REVOKE ALL ON plaza.miner_progress FROM PUBLIC;
CREATE FUNCTION plaza.miner_state(uid uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
 SELECT coalesce((SELECT jsonb_build_object('day',day,'used',used,'total',total,'nodes',nodes,'title',title)
 FROM plaza.miner_progress WHERE user_id=uid),'{}'::jsonb)
$$;
CREATE FUNCTION plaza.wear_title(uid uuid, chosen text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
BEGIN
 INSERT INTO plaza.miner_progress(user_id) VALUES(uid) ON CONFLICT DO NOTHING;
 UPDATE plaza.miner_progress SET title=chosen WHERE user_id=uid AND
 (chosen IN ('','새내기','산책러','수다쟁이') OR (chosen='광부' AND total>=30)
 OR (chosen='숙련 광부' AND total>=300) OR (chosen='광산의 전설' AND total>=2000));
 RETURN FOUND;
END $$;

-- The original credit function is now only reachable inside the quota transaction.
REVOKE EXECUTE ON FUNCTION plaza.mine_ore(uuid,text) FROM crazy_plaza_app;
CREATE FUNCTION plaza.dig_ore(uid uuid,item text,rock int) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
DECLARE m plaza.miner_progress%ROWTYPE; today date; ms bigint; node jsonb; n int; bag jsonb;
BEGIN
 IF rock IS NULL OR rock NOT BETWEEN 0 AND 2 THEN RAISE EXCEPTION 'Invalid vein'; END IF;
 PERFORM 1 FROM plaza.profiles WHERE user_id=uid FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Unknown profile'; END IF;
 INSERT INTO plaza.miner_progress(user_id) VALUES(uid) ON CONFLICT DO NOTHING;
 SELECT * INTO m FROM plaza.miner_progress WHERE user_id=uid FOR UPDATE;
 ms:=floor(extract(epoch FROM clock_timestamp())*1000);
 today:=(to_timestamp(ms/1000.0) AT TIME ZONE 'Asia/Seoul')::date;
 IF m.day IS DISTINCT FROM today THEN m.used:=0; END IF;
 node:=m.nodes->(rock::text);
 IF m.used>=2000 OR (node->>'until')::bigint>ms THEN
  RETURN jsonb_build_object('state',plaza.miner_state(uid),'blocked',true);
 END IF;
 bag:=plaza.mine_ore(uid,item);
 IF bag IS NULL THEN RETURN NULL; END IF;
 n:=coalesce((node->>'hits')::int,0)+1;
 node:=CASE WHEN n>=30 THEN jsonb_build_object('until',ms+180000) ELSE jsonb_build_object('hits',n) END;
 UPDATE plaza.miner_progress SET day=today,used=m.used+1,total=m.total+1,
 nodes=jsonb_set(m.nodes,ARRAY[rock::text],node) WHERE user_id=uid;
 RETURN jsonb_build_object('bag',bag,'state',plaza.miner_state(uid));
END $$;

CREATE TABLE plaza.activity(
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, at timestamptz NOT NULL DEFAULT clock_timestamp(),
 kind text NOT NULL, uid uuid, who text NOT NULL, other_id uuid, other_name text, reason text NOT NULL,
 delta bigint, balance bigint, times int NOT NULL DEFAULT 1, nap_day date
);
CREATE INDEX activity_user ON plaza.activity(uid,id DESC);
CREATE INDEX activity_kind ON plaza.activity(kind,id DESC);
CREATE UNIQUE INDEX activity_nap ON plaza.activity(uid,nap_day) WHERE nap_day IS NOT NULL;
REVOKE ALL ON plaza.activity FROM PUBLIC;
CREATE FUNCTION plaza.record_death(victim uuid, label text, killer uuid, actor text, cause text) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
 INSERT INTO plaza.activity(kind,uid,who,other_id,other_name,reason)
 VALUES('death',victim,left(label,80),killer,left(actor,80),left(cause,80))
$$;
CREATE FUNCTION plaza.activity_list(category text, search_name text, before_id bigint) RETURNS SETOF plaza.activity
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
 SELECT * FROM plaza.activity a WHERE (category='' OR a.kind=category)
 AND (before_id IS NULL OR a.id<before_id)
 AND (search_name='' OR strpos(lower(a.who),lower(search_name))>0 OR strpos(lower(a.other_name),lower(search_name))>0
 OR a.uid::text=search_name OR a.other_id::text=search_name)
 ORDER BY a.id DESC LIMIT 200
$$;
-- Keep the reason only for this call. Source names come from the server, never a client field.
CREATE FUNCTION plaza.award_gold(uid uuid, amount bigint, source text) RETURNS bigint
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
DECLARE result bigint;
BEGIN
 PERFORM set_config('plaza.gold_source',left(source,100),true);
 result:=plaza.give_gold(uid,amount);
 PERFORM set_config('plaza.gold_source','',true);
 RETURN result;
END $$;
CREATE FUNCTION plaza.track_gold() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
DECLARE context_text text; caller text; label text; why text; nap date; change bigint;
BEGIN
 change:=NEW.gold-CASE WHEN TG_OP='INSERT' THEN 0 ELSE OLD.gold END;
 IF change=0 THEN RETURN NEW; END IF;
 GET DIAGNOSTICS context_text=PG_CONTEXT;
 -- Inspect function names only. Never persist SQL statements or parameters.
 caller:=substring(context_text from '(?:^|\s)(?:plaza\.)?(nap_pay|buy_shop_good|buy_good|buy_car|buy_home|claim_ad_reward|claim_attendance|claim_first_login_reward|donate|finish_main_quest|finish_npc_quest|finish_quest_step|repeat_npc_quest|gacha_draw|hire_assistant|home_expire|home_sell|init_profile_gold|sell_fish|sell_hides|sell_jungle_hides|sell_wildlife_hides|sell_ore|send_gold|spend_gold|toss_fountain_coin|admin_set_gold|give_gold)\(');
 why:=CASE
  WHEN TG_OP='INSERT' OR caller='init_profile_gold' THEN '시작 골드'
  WHEN caller='nap_pay' THEN '잠수 보상'
  WHEN caller='sell_ore' THEN '광물 판매'
  WHEN caller='sell_fish' THEN '물고기 판매'
  WHEN caller IN ('sell_hides','sell_jungle_hides','sell_wildlife_hides') THEN '가죽 판매'
  WHEN caller IN ('buy_shop_good','buy_good') THEN '상점 구매'
  WHEN caller='buy_car' THEN '차량 구매'
  WHEN caller='buy_home' THEN '집 구매'
  WHEN caller IN ('home_sell','home_expire') THEN '집 정산'
  WHEN caller='claim_ad_reward' THEN '광고 보상'
  WHEN caller='claim_attendance' THEN '출석'
  WHEN caller='claim_first_login_reward' THEN '첫 로그인'
  WHEN caller='donate' THEN '기부'
  WHEN caller='finish_main_quest' THEN '메인 퀘스트'
  WHEN caller IN ('finish_npc_quest','finish_quest_step','repeat_npc_quest') THEN 'NPC 퀘스트'
  WHEN caller='gacha_draw' THEN '뽑기'
  WHEN caller='hire_assistant' THEN '비서 고용'
  WHEN caller='spend_gold' THEN '서비스 이용'
  WHEN caller='toss_fountain_coin' THEN '분수대'
  WHEN caller='admin_set_gold' THEN '관리자 조정'
  WHEN caller='give_gold' THEN coalesce(nullif(current_setting('plaza.gold_source',true),''),'골드 지급')
  ELSE '기타 잔액 변동' END;
 IF caller='nap_pay' THEN nap:=(now() AT TIME ZONE 'Asia/Seoul')::date; END IF;
 label:=coalesce(NEW.nickname,(SELECT display_name FROM plaza.users WHERE id=NEW.user_id),'게스트');
 INSERT INTO plaza.activity AS a(kind,uid,who,reason,delta,balance,nap_day)
 VALUES('gold',NEW.user_id,label,why,change,NEW.gold,nap)
 ON CONFLICT(uid,nap_day) WHERE nap_day IS NOT NULL DO UPDATE SET
 at=excluded.at,who=excluded.who,delta=a.delta+excluded.delta,balance=excluded.balance,times=a.times+1;
 RETURN NEW;
END $$;
CREATE TRIGGER record_gold AFTER INSERT OR UPDATE OF gold ON plaza.profiles FOR EACH ROW EXECUTE FUNCTION plaza.track_gold();
REVOKE ALL ON FUNCTION plaza.track_gold(),plaza.miner_state(uuid),plaza.wear_title(uuid,text),plaza.dig_ore(uuid,text,int),plaza.record_death(uuid,text,uuid,text,text),plaza.activity_list(text,text,bigint),plaza.award_gold(uuid,bigint,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION plaza.miner_state(uuid),plaza.wear_title(uuid,text),plaza.dig_ore(uuid,text,int),plaza.record_death(uuid,text,uuid,text,text),plaza.activity_list(text,text,bigint),plaza.award_gold(uuid,bigint,text) TO crazy_plaza_app;
INSERT INTO plaza.schema_migrations(version) VALUES('081_plaza_activity');
\endif
COMMIT;
