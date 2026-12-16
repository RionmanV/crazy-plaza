\set ON_ERROR_STOP on
BEGIN;
SELECT pg_advisory_xact_lock(514918732);
SET LOCAL ROLE crazy_plaza_owner;
SELECT NOT EXISTS(SELECT FROM plaza.schema_migrations WHERE version='064_bear_hides') AS pending \gset
\if :pending
ALTER TABLE plaza.outdoor_progress ADD COLUMN bear_hides int NOT NULL DEFAULT 0 CHECK(bear_hides BETWEEN 0 AND 10000);
CREATE FUNCTION plaza.jungle_hides(uid uuid) RETURNS TABLE(tiger int,leopard int,bear int)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
 SELECT p.tiger_hides,p.leopard_hides,p.bear_hides FROM plaza.outdoor_progress p WHERE p.user_id=uid
$$;
CREATE FUNCTION plaza.collect_jungle_hides(uid uuid,kind text,amount int) RETURNS TABLE(tiger int,leopard int,bear int)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
BEGIN
 IF amount NOT BETWEEN 2 AND 4 OR kind NOT IN ('tiger','leopard','bear') THEN RAISE EXCEPTION 'Invalid hides' USING ERRCODE='22023'; END IF;
 INSERT INTO plaza.outdoor_progress AS p(user_id,tiger_hides,leopard_hides,bear_hides)
 VALUES(uid,CASE WHEN kind='tiger' THEN amount ELSE 0 END,CASE WHEN kind='leopard' THEN amount ELSE 0 END,CASE WHEN kind='bear' THEN amount ELSE 0 END)
 ON CONFLICT(user_id) DO UPDATE SET tiger_hides=p.tiger_hides+EXCLUDED.tiger_hides,leopard_hides=p.leopard_hides+EXCLUDED.leopard_hides,bear_hides=p.bear_hides+EXCLUDED.bear_hides
 WHERE p.tiger_hides+EXCLUDED.tiger_hides<=10000 AND p.leopard_hides+EXCLUDED.leopard_hides<=10000 AND p.bear_hides+EXCLUDED.bear_hides<=10000
 RETURNING p.tiger_hides,p.leopard_hides,p.bear_hides INTO tiger,leopard,bear;
 IF tiger IS NULL THEN RETURN; END IF;
 RETURN NEXT;
END $$;
-- Sells the counts asked for (no more than are held): 호랑이 12G, 표범 8G, 곰 18G each.
CREATE FUNCTION plaza.sell_jungle_hides(uid uuid,want_tiger int,want_leopard int,want_bear int) RETURNS TABLE(tiger_sold int,leopard_sold int,bear_sold int,tiger int,leopard int,bear int,gold bigint)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
BEGIN
 IF want_bear NOT BETWEEN 0 AND 10000 OR want_tiger NOT BETWEEN 0 AND 10000 OR want_leopard NOT BETWEEN 0 AND 10000 THEN RAISE EXCEPTION 'Invalid hide count' USING ERRCODE='22023'; END IF;
 SELECT p.tiger_hides,p.leopard_hides,p.bear_hides INTO tiger,leopard,bear FROM plaza.outdoor_progress p WHERE p.user_id=uid FOR UPDATE;
 tiger_sold:=least(coalesce(tiger,0),want_tiger);leopard_sold:=least(coalesce(leopard,0),want_leopard);
 bear_sold:=least(coalesce(bear,0),want_bear);
 IF tiger_sold+leopard_sold+bear_sold=0 THEN RETURN; END IF;
 UPDATE plaza.outdoor_progress p SET tiger_hides=p.tiger_hides-tiger_sold,leopard_hides=p.leopard_hides-leopard_sold,bear_hides=p.bear_hides-bear_sold
 WHERE p.user_id=uid RETURNING p.tiger_hides,p.leopard_hides,p.bear_hides INTO tiger,leopard,bear;
 UPDATE plaza.profiles p SET gold=p.gold+tiger_sold*12+leopard_sold*8+bear_sold*18 WHERE p.user_id=uid RETURNING p.gold INTO gold;
 IF gold IS NULL THEN RAISE EXCEPTION 'No such account' USING ERRCODE='22023'; END IF;
 RETURN NEXT;
END $$;
REVOKE ALL ON FUNCTION plaza.jungle_hides(uuid),plaza.collect_jungle_hides(uuid,text,int),plaza.sell_jungle_hides(uuid,int,int,int) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION plaza.jungle_hides(uuid),plaza.collect_jungle_hides(uuid,text,int),plaza.sell_jungle_hides(uuid,int,int,int) TO crazy_plaza_app;
INSERT INTO plaza.schema_migrations(version) VALUES('064_bear_hides');
\endif
COMMIT;
