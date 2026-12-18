\set ON_ERROR_STOP on
BEGIN;
SELECT pg_advisory_xact_lock(514918732);
SET LOCAL ROLE crazy_plaza_owner;
SELECT NOT EXISTS(SELECT FROM plaza.schema_migrations WHERE version='076_mining') AS pending \gset
\if :pending
CREATE TABLE plaza.ores(
 user_id uuid NOT NULL REFERENCES plaza.users ON DELETE CASCADE,
 kind text NOT NULL CHECK(kind IN ('coal','copper','silver','gold','ruby','diamond')),
 amount int NOT NULL CHECK(amount BETWEEN 1 AND 10000),
 PRIMARY KEY(user_id,kind)
);
REVOKE ALL ON plaza.ores FROM PUBLIC;
CREATE FUNCTION plaza.ore_bag(uid uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
 SELECT coalesce(jsonb_object_agg(kind,amount),'{}'::jsonb) FROM plaza.ores WHERE user_id=uid
$$;
CREATE FUNCTION plaza.mine_ore(uid uuid, item text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
BEGIN
 PERFORM 1 FROM plaza.profiles WHERE user_id=uid FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Unknown profile'; END IF;
 INSERT INTO plaza.ores AS o VALUES(uid,item,1)
 ON CONFLICT(user_id,kind) DO UPDATE SET amount=o.amount+1 WHERE o.amount<10000;
 IF NOT FOUND THEN RETURN NULL; END IF;
 RETURN plaza.ore_bag(uid);
END $$;
CREATE FUNCTION plaza.sell_ore(uid uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
DECLARE qty bigint; earned bigint; balance bigint;
BEGIN
 PERFORM 1 FROM plaza.profiles WHERE user_id=uid FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Unknown profile'; END IF;
 WITH sold AS (DELETE FROM plaza.ores WHERE user_id=uid RETURNING kind,amount)
 SELECT sum(amount),sum(amount*CASE kind WHEN 'coal' THEN 1 WHEN 'copper' THEN 2
  WHEN 'silver' THEN 4 WHEN 'gold' THEN 10 WHEN 'ruby' THEN 35 WHEN 'diamond' THEN 150 END)
 INTO qty,earned FROM sold;
 IF qty IS NULL THEN RETURN NULL; END IF;
 UPDATE plaza.profiles p SET gold=p.gold+earned WHERE p.user_id=uid RETURNING p.gold INTO balance;
 RETURN jsonb_build_object('count',qty,'earned',earned,'gold',balance::text,'bag','{}'::jsonb);
END $$;
REVOKE ALL ON FUNCTION plaza.ore_bag(uuid),plaza.mine_ore(uuid,text),plaza.sell_ore(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION plaza.ore_bag(uuid),plaza.mine_ore(uuid,text),plaza.sell_ore(uuid) TO crazy_plaza_app;
INSERT INTO plaza.schema_migrations(version) VALUES('076_mining');
\endif
COMMIT;
