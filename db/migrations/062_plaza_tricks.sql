\set ON_ERROR_STOP on
BEGIN;
SELECT pg_advisory_xact_lock(514918732);
SET LOCAL ROLE crazy_plaza_owner;
SELECT NOT EXISTS(SELECT FROM plaza.schema_migrations WHERE version='062_plaza_tricks') AS pending \gset
\if :pending

ALTER TABLE plaza.user_gear DROP CONSTRAINT user_gear_item_id_check;
ALTER TABLE plaza.user_gear ADD CONSTRAINT user_gear_item_id_check
 CHECK(item_id IN ('umbrella','bell','uziTool','glockTool','hook','bamboo','arrow','straw','leather','ironHelmet','ironSuit','jetHelmet','jetSuit','padding','santaHat','santaSuit','sunglasses','roundGlasses','aiGlasses','scarf','furCoat','headset','rewind','decoy','magnet','banana','portal',
  'myCar','myBike','myRetona','myCybertruck','myBicycle','myScooter','myCamper','aiDuck',
  'frogHood','jellyHat','dandelionHat','berryBeret','mushroomHat','moonPin','cloudCrown',
  'tangerineBeanie','starWitchHat','aviatorHat','catToastHat','fireflyBand','diveHelmet','pinwheelCap',
  'starCape','sailorKnit','trailVest','berryCardigan','stadiumJacket','fireflyPoncho','yellowRaincoat',
  'galaxyPuffer','cloudVest','pilotJacket','greenhouseApron','auroraHanbok','pearlWetsuit','sunsetWindbreaker','wizardHat','wizardCloak'));
INSERT INTO plaza.weapons(id,name,max_stars) VALUES ('boomerang','부메랑',0),('pan','프라이팬',0),('brush','붓펜',0),('rod','낚싯대',0);
INSERT INTO plaza.skills VALUES ('swap','자리 바꾸기'),('giant','거대화'),('spring','회복의 샘');
INSERT INTO plaza.schema_migrations(version) VALUES('062_plaza_tricks');
\endif
COMMIT;
