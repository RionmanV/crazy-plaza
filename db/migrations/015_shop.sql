\set ON_ERROR_STOP on
BEGIN;
SELECT pg_advisory_xact_lock(514918732);
SET LOCAL ROLE crazy_plaza_owner;
SELECT NOT EXISTS(SELECT FROM plaza.schema_migrations WHERE version='015_shop') AS pending \gset
\if :pending
-- The plaza shop (오리 상점): pay the price and get one more copy of the item, in one step.
-- Prices live here, not in the request. Returns the new balance, or NULL if the gold is short.
CREATE FUNCTION plaza.buy_good(uid uuid, good text) RETURNS bigint
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
DECLARE price bigint; balance bigint;
BEGIN
 price := CASE good WHEN 'hammer' THEN 500 END;
 IF price IS NULL THEN
  RAISE EXCEPTION 'Not for sale' USING ERRCODE='22023';
 END IF;
 UPDATE plaza.profiles SET gold=gold-price WHERE user_id=uid AND gold>=price RETURNING gold INTO balance;
 IF balance IS NULL THEN
  RETURN NULL;
 END IF;
 INSERT INTO plaza.user_weapons(user_id,weapon_id,equipped,copies) VALUES(uid,good,false,1)
 ON CONFLICT(user_id,weapon_id) DO UPDATE SET copies=plaza.user_weapons.copies+1;
 RETURN balance;
END $$;
REVOKE ALL ON FUNCTION plaza.buy_good(uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION plaza.buy_good(uuid,text) TO crazy_plaza_app;
INSERT INTO plaza.schema_migrations(version) VALUES('015_shop');
\endif
COMMIT;
