\set ON_ERROR_STOP on
BEGIN;
SELECT pg_advisory_xact_lock(514918732);
SET LOCAL ROLE crazy_plaza_owner;
SELECT NOT EXISTS(SELECT FROM plaza.schema_migrations WHERE version='044_wizard_apparel') AS pending \gset
\if :pending
ALTER TABLE plaza.user_gear DROP CONSTRAINT user_gear_item_id_check;
ALTER TABLE plaza.user_gear ADD CONSTRAINT user_gear_item_id_check
 CHECK(item_id IN ('hook','bamboo','arrow','straw','leather','ironHelmet','ironSuit','jetHelmet','jetSuit','padding','santaHat','santaSuit','sunglasses','roundGlasses','aiGlasses','scarf','furCoat','headset','rewind','decoy','magnet','banana','portal',
  'myCar','myBike','myRetona','myCybertruck','myBicycle','myScooter','aiDuck',
  'frogHood','jellyHat','dandelionHat','berryBeret','mushroomHat','moonPin','cloudCrown',
  'tangerineBeanie','starWitchHat','aviatorHat','catToastHat','fireflyBand','diveHelmet','pinwheelCap',
  'starCape','sailorKnit','trailVest','berryCardigan','stadiumJacket','fireflyPoncho','yellowRaincoat',
  'galaxyPuffer','cloudVest','pilotJacket','greenhouseApron','auroraHanbok','pearlWetsuit','sunsetWindbreaker','wizardHat','wizardCloak'));
INSERT INTO plaza.schema_migrations(version) VALUES('044_wizard_apparel');
\endif
COMMIT;
