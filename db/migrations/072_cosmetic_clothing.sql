\set ON_ERROR_STOP on
BEGIN;
SELECT pg_advisory_xact_lock(514918732);
SET LOCAL ROLE crazy_plaza_owner;
SELECT NOT EXISTS(SELECT FROM plaza.schema_migrations WHERE version='072_cosmetic_clothing') AS pending \gset
\if :pending
-- 의상만 재배치한다. 도장 수련과 기술 가격, 보유 장비와 선물 내역은 유지한다.
DELETE FROM plaza.shop_goods WHERE kind='gear' AND item IN ('santaHat','santaSuit');
INSERT INTO plaza.shop_goods(shop,kind,item,price,position) VALUES
 ('apparel','gear','straw',500,0),
 ('apparel','gear','roundGlasses',500,1),
 ('apparel','gear','moonPin',500,2),
 ('apparel','gear','greenhouseApron',500,3),
 ('apparel','gear','sunglasses',600,4),
 ('apparel','gear','scarf',600,5),
 ('apparel','gear','berryBeret',600,6),
 ('apparel','gear','berryCardigan',600,7),
 ('apparel','gear','tangerineBeanie',700,8),
 ('apparel','gear','catToastHat',700,9),
 ('apparel','gear','sailorKnit',700,10),
 ('apparel','gear','headset',800,11),
 ('apparel','gear','fireflyBand',800,12),
 ('apparel','gear','yellowRaincoat',800,13),
 ('apparel','gear','cloudVest',800,14),
 ('apparel','gear','leather',900,15),
 ('apparel','gear','frogHood',900,16),
 ('apparel','gear','mushroomHat',900,17),
 ('apparel','gear','pinwheelCap',900,18),
 ('apparel','gear','trailVest',900,19),
 ('apparel','gear','stadiumJacket',900,20),
 ('apparel','gear','sunsetWindbreaker',900,21),
 ('apparel','gear','padding',1000,22),
 ('apparel','gear','dandelionHat',1000,23),
 ('apparel','gear','aviatorHat',1000,24),
 ('apparel','gear','jellyHat',1100,25),
 ('apparel','gear','starWitchHat',1100,26),
 ('apparel','gear','starCape',1100,27),
 ('apparel','gear','pilotJacket',1100,28),
 ('apparel','gear','furCoat',1200,29),
 ('apparel','gear','fireflyPoncho',1200,30),
 ('apparel','gear','pearlWetsuit',1200,31),
 ('apparel','gear','diveHelmet',1300,32),
 ('apparel','gear','wizardHat',1300,33),
 ('apparel','gear','auroraHanbok',1300,34),
 ('apparel','gear','cloudCrown',1400,35),
 ('apparel','gear','galaxyPuffer',1400,36),
 ('apparel','gear','wizardCloak',1400,37),
 ('apparel','gear','aiGlasses',5000,38),
 ('dojo','gear','mongkhon',1500,4),
 ('dojo','gear','dobok',1500,5)
ON CONFLICT(shop,kind,item) DO UPDATE SET price=EXCLUDED.price,position=EXCLUDED.position;
INSERT INTO plaza.schema_migrations(version) VALUES('072_cosmetic_clothing');
\endif
COMMIT;
