\set ON_ERROR_STOP on
BEGIN;
SELECT pg_advisory_xact_lock(514918732);
SET LOCAL ROLE crazy_plaza_owner;
SELECT NOT EXISTS(SELECT FROM plaza.schema_migrations WHERE version='007_admin_wave') AS pending \gset
\if :pending
-- The wave skill (rules in server/shared/skills.mjs). Nobody owns it yet: an admin gives it with /skill.
INSERT INTO plaza.skills VALUES ('wave','파도');

-- Admin chat commands (/give, /skill, /money). The server checks who is an admin;
-- these only change the one account they are given.
CREATE FUNCTION plaza.give_weapon(uid uuid, chosen text, amount int) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
BEGIN
 IF amount IS NULL OR amount<1 OR amount>20 THEN RAISE EXCEPTION 'bad amount' USING ERRCODE='22023'; END IF;
 INSERT INTO plaza.user_weapons(user_id,weapon_id,equipped,copies) VALUES(uid,chosen,false,amount)
 ON CONFLICT(user_id,weapon_id) DO UPDATE SET copies=plaza.user_weapons.copies+excluded.copies;
END $$;

CREATE FUNCTION plaza.give_skill(uid uuid, chosen text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
BEGIN
 INSERT INTO plaza.user_skills(user_id,skill_id) VALUES(uid,chosen) ON CONFLICT DO NOTHING;
END $$;

-- Adds (or, negative, takes away) gold; never below zero. Returns the new balance.
CREATE FUNCTION plaza.give_gold(uid uuid, amount bigint) RETURNS bigint
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
DECLARE balance bigint;
BEGIN
 UPDATE plaza.profiles SET gold=greatest(0,gold+amount) WHERE user_id=uid RETURNING gold INTO balance;
 IF balance IS NULL THEN RAISE EXCEPTION 'no such account' USING ERRCODE='22023'; END IF;
 RETURN balance;
END $$;

REVOKE ALL ON FUNCTION plaza.give_weapon(uuid,text,int),plaza.give_skill(uuid,text),plaza.give_gold(uuid,bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION plaza.give_weapon(uuid,text,int),plaza.give_skill(uuid,text),plaza.give_gold(uuid,bigint) TO crazy_plaza_app;
INSERT INTO plaza.schema_migrations(version) VALUES('007_admin_wave');
\endif
COMMIT;
