\set ON_ERROR_STOP on
BEGIN;
SELECT pg_advisory_xact_lock(514918732);
SET LOCAL ROLE crazy_plaza_owner;
SELECT NOT EXISTS(SELECT FROM plaza.schema_migrations WHERE version='016_admin_tool') AS pending \gset
\if :pending
-- The admin program (관리자.cmd): look up members (not guests) and change their bag, skills,
-- gear and gold. It reaches the game server only through an SSH tunnel to a loopback port;
-- every change is written to admin_log.
CREATE TABLE plaza.admin_log (
 id bigserial PRIMARY KEY,
 at timestamptz NOT NULL DEFAULT now(),
 user_id uuid REFERENCES plaza.users ON DELETE SET NULL,
 action text NOT NULL CHECK(length(action) BETWEEN 1 AND 40),
 detail jsonb NOT NULL DEFAULT '{}'
);
REVOKE ALL ON plaza.admin_log FROM PUBLIC;

CREATE FUNCTION plaza.admin_note(uid uuid, what text, info jsonb) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
 INSERT INTO plaza.admin_log(user_id,action,detail) VALUES(uid,what,coalesce(info,'{}'));
$$;

CREATE FUNCTION plaza.admin_recent_log(lim int)
RETURNS TABLE(at timestamptz, user_id uuid, nickname text, display_name text, action text, detail jsonb)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
 SELECT l.at,l.user_id,p.nickname,u.display_name,l.action,l.detail FROM plaza.admin_log l
 LEFT JOIN plaza.users u ON u.id=l.user_id LEFT JOIN plaza.profiles p ON p.user_id=l.user_id
 ORDER BY l.id DESC LIMIT least(greatest(coalesce(lim,50),1),500);
$$;

-- Members only (no guests), newest login first; search matches nickname, name or email.
CREATE FUNCTION plaza.admin_members(search text, lim int)
RETURNS TABLE(id uuid, display_name text, email text, nickname text, gold bigint, role text, created_at timestamptz, last_login_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
 SELECT u.id,u.display_name,u.email,p.nickname,p.gold,r.role,u.created_at,u.last_login_at
 FROM plaza.users u JOIN plaza.profiles p ON p.user_id=u.id JOIN plaza.user_roles r ON r.user_id=u.id
 WHERE NOT u.is_guest AND (coalesce(search,'')='' OR p.nickname ILIKE '%'||search||'%'
  OR u.display_name ILIKE '%'||search||'%' OR u.email ILIKE '%'||search||'%')
 ORDER BY u.last_login_at DESC LIMIT least(greatest(coalesce(lim,200),1),1000);
$$;

CREATE FUNCTION plaza.admin_set_gold(uid uuid, amount bigint) RETURNS bigint
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
DECLARE balance bigint;
BEGIN
 IF amount IS NULL OR amount<0 OR amount>1000000000000 THEN
  RAISE EXCEPTION 'Gold out of range' USING ERRCODE='22023';
 END IF;
 UPDATE plaza.profiles SET gold=amount WHERE user_id=uid RETURNING gold INTO balance;
 IF balance IS NULL THEN RAISE EXCEPTION 'No such member' USING ERRCODE='22023'; END IF;
 RETURN balance;
END $$;

-- Set a weapon's stars and copies. 0 copies takes it away (fists always stay; a weapon in
-- hand is swapped for fists first). Stars are capped at the weapon's maximum.
CREATE FUNCTION plaza.admin_set_weapon(uid uuid, chosen text, new_stars int, new_copies int) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
DECLARE top smallint;
BEGIN
 SELECT max_stars INTO top FROM plaza.weapons WHERE id=chosen;
 IF top IS NULL OR new_stars IS NULL OR new_copies IS NULL OR new_stars<0 OR new_copies<0 OR new_copies>999
  OR (chosen='repulsor' AND new_copies>0 AND NOT plaza.is_repulsor_owner(uid)) THEN
  RAISE EXCEPTION 'Weapon or amount not available' USING ERRCODE='22023';
 END IF;
 IF NOT EXISTS(SELECT FROM plaza.users WHERE id=uid AND NOT is_guest) THEN
  RAISE EXCEPTION 'No such member' USING ERRCODE='22023';
 END IF;
 IF new_copies=0 THEN
  IF chosen='fists' THEN RAISE EXCEPTION 'Fists cannot be taken away' USING ERRCODE='22023'; END IF;
  IF EXISTS(SELECT FROM plaza.user_weapons WHERE user_id=uid AND weapon_id=chosen AND equipped) THEN
   UPDATE plaza.user_weapons SET equipped=(weapon_id='fists') WHERE user_id=uid;
  END IF;
  DELETE FROM plaza.user_weapons WHERE user_id=uid AND weapon_id=chosen;
  RETURN;
 END IF;
 INSERT INTO plaza.user_weapons(user_id,weapon_id,equipped,stars,copies) VALUES(uid,chosen,false,least(new_stars,top),new_copies)
 ON CONFLICT(user_id,weapon_id) DO UPDATE SET stars=excluded.stars,copies=excluded.copies;
END $$;

CREATE FUNCTION plaza.admin_remove_skill(uid uuid, chosen text) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
 DELETE FROM plaza.user_skills WHERE user_id=uid AND skill_id=chosen;
$$;
CREATE FUNCTION plaza.admin_remove_gear(uid uuid, chosen text) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
 DELETE FROM plaza.user_gear WHERE user_id=uid AND item_id=chosen;
$$;

REVOKE ALL ON FUNCTION plaza.admin_note(uuid,text,jsonb),plaza.admin_recent_log(int),plaza.admin_members(text,int),
 plaza.admin_set_gold(uuid,bigint),plaza.admin_set_weapon(uuid,text,int,int),plaza.admin_remove_skill(uuid,text),
 plaza.admin_remove_gear(uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION plaza.admin_note(uuid,text,jsonb),plaza.admin_recent_log(int),plaza.admin_members(text,int),
 plaza.admin_set_gold(uuid,bigint),plaza.admin_set_weapon(uuid,text,int,int),plaza.admin_remove_skill(uuid,text),
 plaza.admin_remove_gear(uuid,text) TO crazy_plaza_app;
INSERT INTO plaza.schema_migrations(version) VALUES('016_admin_tool');
\endif
COMMIT;
