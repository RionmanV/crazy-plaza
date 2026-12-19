\set ON_ERROR_STOP on
BEGIN;
SELECT pg_advisory_xact_lock(514918732);
SET LOCAL ROLE crazy_plaza_owner;
SELECT NOT EXISTS(SELECT FROM plaza.schema_migrations WHERE version='078_pickaxe') AS pending \gset
\if :pending
INSERT INTO plaza.weapons(id,name,max_stars) VALUES ('pickaxe','곡괭이',3);
ALTER TABLE plaza.shop_goods DROP CONSTRAINT shop_goods_shop_check;
ALTER TABLE plaza.shop_goods ADD CONSTRAINT shop_goods_shop_check CHECK(
 shop IN ('mart','apparel','skills','fishing','dojo') OR
 (shop='smith' AND kind='weapon' AND item='pickaxe' AND price=500));
INSERT INTO plaza.shop_goods(shop,kind,item,price,position) VALUES('smith','weapon','pickaxe',500,0);
INSERT INTO plaza.schema_migrations(version) VALUES('078_pickaxe');
\endif
COMMIT;
