\set ON_ERROR_STOP on
BEGIN;
SELECT pg_advisory_xact_lock(514918732);
SET LOCAL ROLE crazy_plaza_owner;
SELECT NOT EXISTS(SELECT FROM plaza.schema_migrations WHERE version='043_phone') AS pending \gset
\if :pending
-- 휴대폰: 친구(요청 → 수락), 친구에게 골드 보내기, 내 차 호출 요금. 퀘스트 포기.
-- 한 줄이 "user_id가 friend_id에게" 보낸 요청이고, accepted가 되면 양쪽 줄이 모두 있습니다.
CREATE TABLE plaza.friends (
 user_id uuid NOT NULL REFERENCES plaza.users(id) ON DELETE CASCADE,
 friend_id uuid NOT NULL REFERENCES plaza.users(id) ON DELETE CASCADE,
 accepted boolean NOT NULL DEFAULT false,
 created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(user_id,friend_id),
 CHECK(user_id<>friend_id)
);
CREATE INDEX friends_friend ON plaza.friends(friend_id);
-- 보낸 골드 기록 (하루 보낼 수 있는 양을 세는 데도 씁니다).
CREATE TABLE plaza.gold_gifts (
 id bigserial PRIMARY KEY,
 from_id uuid NOT NULL REFERENCES plaza.users(id) ON DELETE CASCADE,
 to_id uuid NOT NULL REFERENCES plaza.users(id) ON DELETE CASCADE,
 amount bigint NOT NULL CHECK(amount>0),
 sent_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX gold_gifts_from ON plaza.gold_gifts(from_id,sent_at);
REVOKE ALL ON plaza.friends,plaza.gold_gifts FROM PUBLIC;
REVOKE ALL ON SEQUENCE plaza.gold_gifts_id_seq FROM PUBLIC;

-- 친구 목록: state = friend(서로 친구) / incoming(받은 요청) / outgoing(보낸 요청).
CREATE FUNCTION plaza.friend_list(uid uuid) RETURNS TABLE(friend_id uuid,nickname text,state text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
 SELECT f.friend_id,coalesce(p.nickname,u.display_name),CASE WHEN f.accepted THEN 'friend' ELSE 'outgoing' END
 FROM plaza.friends f JOIN plaza.users u ON u.id=f.friend_id LEFT JOIN plaza.profiles p ON p.user_id=f.friend_id
 WHERE f.user_id=uid
 UNION ALL
 SELECT f.user_id,coalesce(p.nickname,u.display_name),'incoming'
 FROM plaza.friends f JOIN plaza.users u ON u.id=f.user_id LEFT JOIN plaza.profiles p ON p.user_id=f.user_id
 WHERE f.friend_id=uid AND NOT f.accepted
  AND NOT EXISTS(SELECT FROM plaza.friends back WHERE back.user_id=uid AND back.friend_id=f.user_id)
$$;

-- 닉네임으로 친구 요청. 상대도 나에게 요청해 둔 상태면 바로 친구가 됩니다.
-- status: sent / accepted / already / self / none(없는 닉네임) / guest(게스트는 친구 불가) / full(친구·요청 100명)
CREATE FUNCTION plaza.friend_request(uid uuid, wanted text) RETURNS TABLE(status text,friend_id uuid,nickname text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
DECLARE other uuid; other_name text;
BEGIN
 IF EXISTS(SELECT FROM plaza.users WHERE id=uid AND is_guest) THEN RETURN QUERY SELECT 'guest'::text,NULL::uuid,NULL::text; RETURN; END IF;
 SELECT p.user_id,p.nickname INTO other,other_name FROM plaza.profiles p JOIN plaza.users u ON u.id=p.user_id
  WHERE lower(p.nickname)=lower(btrim(wanted)) AND NOT u.is_guest;
 IF other IS NULL THEN RETURN QUERY SELECT 'none'::text,NULL::uuid,NULL::text; RETURN; END IF;
 IF other=uid THEN RETURN QUERY SELECT 'self'::text,NULL::uuid,NULL::text; RETURN; END IF;
 PERFORM pg_advisory_xact_lock(hashtext('friends:'||least(uid,other)::text||greatest(uid,other)::text));
 IF EXISTS(SELECT FROM plaza.friends WHERE user_id=uid AND friend_id=other) THEN
  RETURN QUERY SELECT 'already'::text,other,other_name; RETURN;
 END IF;
 IF (SELECT count(*) FROM plaza.friends WHERE user_id=uid)>=100 THEN RETURN QUERY SELECT 'full'::text,other,other_name; RETURN; END IF;
 IF EXISTS(SELECT FROM plaza.friends WHERE user_id=other AND friend_id=uid) THEN
  UPDATE plaza.friends SET accepted=true WHERE user_id=other AND friend_id=uid;
  INSERT INTO plaza.friends(user_id,friend_id,accepted) VALUES(uid,other,true);
  RETURN QUERY SELECT 'accepted'::text,other,other_name; RETURN;
 END IF;
 INSERT INTO plaza.friends(user_id,friend_id) VALUES(uid,other);
 RETURN QUERY SELECT 'sent'::text,other,other_name;
END $$;

-- 받은 요청에 답하기 (수락하면 서로 친구, 거절하면 요청을 지웁니다).
CREATE FUNCTION plaza.friend_answer(uid uuid, other uuid, accept boolean) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
BEGIN
 PERFORM pg_advisory_xact_lock(hashtext('friends:'||least(uid,other)::text||greatest(uid,other)::text));
 IF NOT EXISTS(SELECT FROM plaza.friends WHERE user_id=other AND friend_id=uid AND NOT accepted) THEN RETURN false; END IF;
 IF accept THEN
  UPDATE plaza.friends SET accepted=true WHERE user_id=other AND friend_id=uid;
  INSERT INTO plaza.friends(user_id,friend_id,accepted) VALUES(uid,other,true)
   ON CONFLICT(user_id,friend_id) DO UPDATE SET accepted=true;
 ELSE
  DELETE FROM plaza.friends WHERE user_id=other AND friend_id=uid;
 END IF;
 RETURN true;
END $$;

-- 친구 끊기(또는 보낸 요청 취소): 양쪽 줄을 모두 지웁니다.
CREATE FUNCTION plaza.friend_remove(uid uuid, other uuid) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
 DELETE FROM plaza.friends WHERE (user_id=uid AND friend_id=other) OR (user_id=other AND friend_id=uid)
$$;

-- 친구에게 골드 보내기: 서로 친구일 때만, 한 번에 1~10,000G, 하루(24시간) 합계 50,000G까지.
-- status: ok / friend(친구 아님) / amount / poor(골드 부족) / limit(오늘 한도)
CREATE FUNCTION plaza.send_gold(uid uuid, other uuid, amount bigint) RETURNS TABLE(status text,gold_left bigint,sent_today bigint)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
DECLARE balance bigint; today bigint;
BEGIN
 IF amount IS NULL OR amount<1 OR amount>10000 THEN RETURN QUERY SELECT 'amount'::text,NULL::bigint,NULL::bigint; RETURN; END IF;
 IF NOT EXISTS(SELECT FROM plaza.friends WHERE user_id=uid AND friend_id=other AND accepted)
  OR NOT EXISTS(SELECT FROM plaza.friends WHERE user_id=other AND friend_id=uid AND accepted) THEN
  RETURN QUERY SELECT 'friend'::text,NULL::bigint,NULL::bigint; RETURN;
 END IF;
 -- 보내는 사람 줄을 먼저 잠가 같은 사람의 동시 송금이 한도를 넘지 못하게 합니다.
 SELECT gold INTO balance FROM plaza.profiles WHERE user_id=uid FOR UPDATE;
 SELECT coalesce(sum(g.amount),0) INTO today FROM plaza.gold_gifts g WHERE g.from_id=uid AND g.sent_at>now()-interval '24 hours';
 IF today+amount>50000 THEN RETURN QUERY SELECT 'limit'::text,balance,today; RETURN; END IF;
 IF balance IS NULL OR balance<amount THEN RETURN QUERY SELECT 'poor'::text,balance,today; RETURN; END IF;
 UPDATE plaza.profiles SET gold=gold-amount WHERE user_id=uid RETURNING gold INTO balance;
 UPDATE plaza.profiles SET gold=gold+amount WHERE user_id=other;
 INSERT INTO plaza.gold_gifts(from_id,to_id,amount) VALUES(uid,other,amount);
 RETURN QUERY SELECT 'ok'::text,balance,today+amount;
END $$;

-- 퀘스트 창의 포기: 진행 중인 퀘스트만 지웁니다(완료한 것은 그대로).
CREATE FUNCTION plaza.drop_npc_quest(uid uuid, nid int) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
 DELETE FROM plaza.npc_quests WHERE user_id=uid AND npc_id=nid AND NOT done
$$;

-- 골드 쓰기 (내 차 호출 같은 서비스 요금): 모자라면 NULL.
CREATE FUNCTION plaza.spend_gold(uid uuid, amount bigint) RETURNS bigint
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
 UPDATE plaza.profiles SET gold=gold-amount WHERE user_id=uid AND amount>0 AND gold>=amount RETURNING gold
$$;

REVOKE ALL ON FUNCTION plaza.friend_list(uuid),plaza.friend_request(uuid,text),plaza.friend_answer(uuid,uuid,boolean),
 plaza.friend_remove(uuid,uuid),plaza.send_gold(uuid,uuid,bigint),plaza.spend_gold(uuid,bigint),plaza.drop_npc_quest(uuid,int) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION plaza.friend_list(uuid),plaza.friend_request(uuid,text),plaza.friend_answer(uuid,uuid,boolean),
 plaza.friend_remove(uuid,uuid),plaza.send_gold(uuid,uuid,bigint),plaza.spend_gold(uuid,bigint),plaza.drop_npc_quest(uuid,int) TO crazy_plaza_app;
INSERT INTO plaza.schema_migrations(version) VALUES('043_phone');
\endif
COMMIT;
