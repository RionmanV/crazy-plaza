\set ON_ERROR_STOP on
BEGIN;
SELECT pg_advisory_xact_lock(514918732);
SET LOCAL ROLE crazy_plaza_owner;
SELECT NOT EXISTS(SELECT FROM plaza.schema_migrations WHERE version='079_ore_marshmallow_prices') AS pending \gset
\if :pending
CREATE OR REPLACE FUNCTION plaza.sell_ore(uid uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
DECLARE qty bigint; earned bigint; balance bigint;
BEGIN
 PERFORM 1 FROM plaza.profiles WHERE user_id=uid FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Unknown profile'; END IF;
 WITH sold AS (DELETE FROM plaza.ores WHERE user_id=uid RETURNING kind,amount)
 SELECT sum(amount),sum(amount*CASE kind WHEN 'coal' THEN 1 WHEN 'copper' THEN 3
  WHEN 'silver' THEN 5 WHEN 'gold' THEN 12 WHEN 'ruby' THEN 40 WHEN 'diamond' THEN 170 END)
 INTO qty,earned FROM sold;
 IF qty IS NULL THEN RETURN NULL; END IF;
 UPDATE plaza.profiles p SET gold=p.gold+earned WHERE p.user_id=uid RETURNING p.gold INTO balance;
 RETURN jsonb_build_object('count',qty,'earned',earned,'gold',balance::text,'bag','{}'::jsonb);
END $$;
REVOKE ALL ON FUNCTION plaza.sell_ore(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION plaza.sell_ore(uuid) TO crazy_plaza_app;

-- 027의 초기값과 065에서 조정한 기본값에 적용하고 별도 설정은 유지한다.
UPDATE plaza.npcs SET def=jsonb_set(def,'{quest,reward}','7'::jsonb),updated_at=now()
 WHERE def->>'name'='우는 아이' AND def->'quest'->>'item'='marshmallowPerfect'
 AND def->'quest'->>'reward' IN ('6','10');
INSERT INTO plaza.schema_migrations(version) VALUES('079_ore_marshmallow_prices');
\endif
COMMIT;
