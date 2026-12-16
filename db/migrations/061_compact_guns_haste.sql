\set ON_ERROR_STOP on
BEGIN;
SELECT pg_advisory_xact_lock(514918732);
SET LOCAL ROLE crazy_plaza_owner;
SELECT NOT EXISTS(SELECT FROM plaza.schema_migrations WHERE version='061_compact_guns_haste') AS pending \gset
\if :pending

ALTER TABLE plaza.user_gear DROP CONSTRAINT user_gear_item_id_check;
ALTER TABLE plaza.user_gear ADD CONSTRAINT user_gear_item_id_check
 CHECK(item_id IN ('uziTool','glockTool','hook','bamboo','arrow','straw','leather','ironHelmet','ironSuit','jetHelmet','jetSuit','padding','santaHat','santaSuit','sunglasses','roundGlasses','aiGlasses','scarf','furCoat','headset','rewind','decoy','magnet','banana','portal',
  'myCar','myBike','myRetona','myCybertruck','myBicycle','myScooter','myCamper','aiDuck',
  'frogHood','jellyHat','dandelionHat','berryBeret','mushroomHat','moonPin','cloudCrown',
  'tangerineBeanie','starWitchHat','aviatorHat','catToastHat','fireflyBand','diveHelmet','pinwheelCap',
  'starCape','sailorKnit','trailVest','berryCardigan','stadiumJacket','fireflyPoncho','yellowRaincoat',
  'galaxyPuffer','cloudVest','pilotJacket','greenhouseApron','auroraHanbok','pearlWetsuit','sunsetWindbreaker','wizardHat','wizardCloak'));
INSERT INTO plaza.weapons(id,name,max_stars) VALUES ('uzi','UZI',0),('glock','글록',0);
INSERT INTO plaza.skills VALUES ('haste','질주');
INSERT INTO plaza.schema_migrations(version) VALUES('061_compact_guns_haste');
\endif
COMMIT;
