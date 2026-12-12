\set ON_ERROR_STOP on
BEGIN;
SELECT pg_advisory_xact_lock(514918732);
SET LOCAL ROLE crazy_plaza_owner;
SELECT NOT EXISTS(SELECT FROM plaza.schema_migrations WHERE version='027_baton_crying_kid') AS pending \gset
\if :pending
-- 경찰봉: the 시민봇's stick is a real weapon now (server/shared/weapons.mjs). Only in the catalog
-- (so /give and the admin program can hand it out); nobody gets it by default.
INSERT INTO plaza.weapons(id,name,max_stars) VALUES ('baton','경찰봉',1) ON CONFLICT (id) DO NOTHING;
-- 우는 아이: a little duck crouched crying beside the green tent at the campfire camp. Bring it a
-- golden (perfectly roasted) marshmallow for a short talk and 10G (once per account). The settings
-- are what server/shared/npcs.mjs normalizeNpc gives, and the admin program's NPC 탭 can change them.
INSERT INTO plaza.npcs(def) VALUES ($npc${"name":"우는 아이","look":"duck-0","x":-97.6,"z":-36.8,"yaw":-36,"size":0.7,"pose":"crouchCry","attitude":"gentle","attackable":false,"hp":200,"weapon":"fist","damage":0,"sight":16,"move":"stand","wander":6,"pace":0.6,"respawn":10,"lines":["헤헤, 아까 그 마시멜로 진짜 맛있었어요!"],"quest":{"title":"타 버린 마시멜로","text":"마시멜로가 계속 타요 ㅠㅠ","goal":"bring","x":0,"z":0,"radius":0,"npc":0,"item":"marshmallowPerfect","reward":10,"done":"정말 맛있어요!","ending":["정말 맛있어요!","나: 맨입으로만?","네?"]},"enabled":true}$npc$::jsonb);
INSERT INTO plaza.schema_migrations(version) VALUES('027_baton_crying_kid');
\endif
COMMIT;
