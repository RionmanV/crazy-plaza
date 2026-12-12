\set ON_ERROR_STOP on
BEGIN;
SELECT pg_advisory_xact_lock(514918732);
SET LOCAL ROLE crazy_plaza_owner;
SELECT NOT EXISTS(SELECT FROM plaza.schema_migrations WHERE version='041_gacha') AS pending \gset
\if :pending
CREATE TABLE plaza.gacha_machines (
 machine text PRIMARY KEY CHECK(machine IN ('left','right')),
 price bigint NOT NULL CHECK(price BETWEEN 0 AND 1000000000),
 revision integer NOT NULL DEFAULT 0,
 prizes jsonb NOT NULL DEFAULT '[]' CHECK(jsonb_typeof(prizes)='array' AND jsonb_array_length(prizes)<=128)
);
INSERT INTO plaza.gacha_machines(machine,price) VALUES ('left',100),('right',300);
CREATE TABLE plaza.gacha_receipts (
 user_id uuid NOT NULL REFERENCES plaza.users(id) ON DELETE CASCADE,
 request_id uuid NOT NULL,
 result jsonb NOT NULL,
 PRIMARY KEY(user_id,request_id)
);
REVOKE ALL ON plaza.gacha_machines,plaza.gacha_receipts FROM PUBLIC;

CREATE FUNCTION plaza.gacha_list() RETURNS TABLE(machine text,price bigint,revision integer,prizes jsonb)
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
 SELECT machine,price,revision,prizes FROM plaza.gacha_machines ORDER BY machine
$$;

CREATE FUNCTION plaza.gacha_set(side text, expected integer, cost bigint, picks jsonb) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
DECLARE pick record;
BEGIN
 IF picks IS NULL OR jsonb_typeof(picks)<>'array' OR jsonb_array_length(picks)>128 THEN
  RAISE EXCEPTION 'Invalid prizes' USING ERRCODE='22023';
 END IF;
 FOR pick IN SELECT * FROM jsonb_to_recordset(picks) AS p(kind text,id text,amount int,weight int) LOOP
  IF pick.id IS NULL OR pick.amount IS NULL OR pick.weight IS NULL OR pick.weight NOT BETWEEN 1 AND 10000 OR
   NOT COALESCE(CASE pick.kind
    WHEN 'gold' THEN pick.id='gold' AND pick.amount BETWEEN 1 AND 1000000000
    WHEN 'weapon' THEN pick.amount BETWEEN 1 AND 20 AND EXISTS(SELECT FROM plaza.weapons WHERE id=CASE WHEN pick.id='fist' THEN 'fists' ELSE pick.id END)
    WHEN 'skill' THEN pick.amount=1 AND EXISTS(SELECT FROM plaza.skills WHERE id=pick.id)
    WHEN 'gear' THEN pick.amount=1 AND pick.id ~ '^[A-Za-z0-9_]{1,64}$'
   END,false) THEN RAISE EXCEPTION 'Invalid prize' USING ERRCODE='22023'; END IF;
 END LOOP;
 UPDATE plaza.gacha_machines SET price=cost,prizes=picks,revision=revision+1 WHERE machine=side AND revision=expected;
 RETURN FOUND;
END $$;

CREATE FUNCTION plaza.gacha_draw(uid uuid, side text, expected integer, request uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
DECLARE machine_row plaza.gacha_machines%ROWTYPE; balance bigint; total integer; roll integer;
 chosen record; reward jsonb; refunded boolean:=false;
BEGIN
 SELECT gold INTO balance FROM plaza.profiles WHERE user_id=uid FOR UPDATE;
 IF NOT FOUND OR request IS NULL THEN RETURN jsonb_build_object('status','account'); END IF;
 SELECT result INTO reward FROM plaza.gacha_receipts WHERE user_id=uid AND request_id=request;
 IF FOUND THEN RETURN reward||jsonb_build_object('gold',balance::text,'replayed',true); END IF;
 SELECT * INTO machine_row FROM plaza.gacha_machines WHERE machine=side FOR SHARE;
 IF NOT FOUND OR machine_row.revision<>expected OR expected IS NULL THEN RETURN jsonb_build_object('status','changed'); END IF;
 IF jsonb_array_length(machine_row.prizes)=0 THEN RETURN jsonb_build_object('status','empty'); END IF;
 IF balance<machine_row.price THEN RETURN jsonb_build_object('status','poor'); END IF;
 SELECT sum(p.weight) INTO total FROM jsonb_to_recordset(machine_row.prizes) AS p(weight int);
 roll:=floor(random()*total)::int;
 SELECT kind,id,amount INTO chosen FROM (
  SELECT p.*,sum(weight) OVER (ORDER BY ordinal) AS limit_at
  FROM ROWS FROM (jsonb_to_recordset(machine_row.prizes) AS (kind text,id text,amount int,weight int)) WITH ORDINALITY AS p(kind,id,amount,weight,ordinal)
 ) ranked WHERE limit_at>roll ORDER BY ordinal LIMIT 1;
 CASE chosen.kind
 WHEN 'gold' THEN balance:=balance+chosen.amount;
 WHEN 'weapon' THEN
  IF chosen.id='repulsor' AND NOT plaza.is_repulsor_owner(uid) THEN refunded:=true;
  ELSE PERFORM plaza.give_weapon(uid,CASE WHEN chosen.id='fist' THEN 'fists' ELSE chosen.id END,chosen.amount); END IF;
 WHEN 'gear' THEN
  INSERT INTO plaza.user_gear(user_id,item_id) VALUES(uid,chosen.id) ON CONFLICT DO NOTHING;
  refunded:=NOT FOUND;
 WHEN 'skill' THEN
  INSERT INTO plaza.user_skills(user_id,skill_id) VALUES(uid,chosen.id) ON CONFLICT DO NOTHING;
  refunded:=NOT FOUND;
 END CASE;
 IF NOT refunded THEN balance:=balance-machine_row.price; END IF;
 UPDATE plaza.profiles SET gold=balance WHERE user_id=uid;
 reward:=jsonb_build_object('status','ok','kind',chosen.kind,'id',chosen.id,'amount',chosen.amount,'price',machine_row.price,'refunded',refunded);
 INSERT INTO plaza.gacha_receipts(user_id,request_id,result) VALUES(uid,request,reward);
 RETURN reward||jsonb_build_object('gold',balance::text);
END $$;
REVOKE ALL ON FUNCTION plaza.gacha_list(),plaza.gacha_set(text,integer,bigint,jsonb),plaza.gacha_draw(uuid,text,integer,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION plaza.gacha_list(),plaza.gacha_set(text,integer,bigint,jsonb),plaza.gacha_draw(uuid,text,integer,uuid) TO crazy_plaza_app;
INSERT INTO plaza.schema_migrations(version) VALUES('041_gacha');
\endif
COMMIT;
