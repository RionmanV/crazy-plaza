\set ON_ERROR_STOP on
BEGIN;
SELECT pg_advisory_xact_lock(514918732);
SET LOCAL ROLE crazy_plaza_owner;
SELECT NOT EXISTS(SELECT FROM plaza.schema_migrations WHERE version='035_first_login_reward') AS pending \gset
\if :pending
CREATE TABLE plaza.first_login_rewards (
 user_id uuid PRIMARY KEY REFERENCES plaza.users ON DELETE CASCADE,
 amount integer NOT NULL DEFAULT 1000 CHECK(amount>0),
 claimed_at timestamptz
);
REVOKE ALL ON plaza.first_login_rewards FROM PUBLIC;

ALTER TABLE plaza.profiles ALTER COLUMN gold SET DEFAULT 0;
CREATE FUNCTION plaza.init_profile_gold() RETURNS trigger
LANGUAGE plpgsql SET search_path=pg_catalog,plaza AS $$
BEGIN
 IF (SELECT is_guest FROM plaza.users WHERE id=NEW.user_id) THEN
  UPDATE plaza.profiles SET gold=100 WHERE user_id=NEW.user_id;
 ELSE
  INSERT INTO plaza.first_login_rewards(user_id) VALUES(NEW.user_id);
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION plaza.init_profile_gold() FROM PUBLIC;
CREATE TRIGGER init_profile_gold AFTER INSERT ON plaza.profiles
 FOR EACH ROW EXECUTE FUNCTION plaza.init_profile_gold();

CREATE FUNCTION plaza.pending_first_login_reward(uid uuid) RETURNS integer
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
 SELECT r.amount FROM plaza.first_login_rewards r WHERE r.user_id=uid AND r.claimed_at IS NULL
$$;
CREATE FUNCTION plaza.claim_first_login_reward(uid uuid) RETURNS bigint
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
DECLARE reward integer; balance bigint;
BEGIN
 UPDATE plaza.first_login_rewards r SET claimed_at=now()
 WHERE r.user_id=uid AND r.claimed_at IS NULL RETURNING r.amount INTO reward;
 IF NOT FOUND THEN RETURN NULL; END IF;
 UPDATE plaza.profiles p SET gold=p.gold+reward WHERE p.user_id=uid RETURNING p.gold INTO STRICT balance;
 RETURN balance;
END $$;
REVOKE ALL ON FUNCTION plaza.pending_first_login_reward(uuid),plaza.claim_first_login_reward(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION plaza.pending_first_login_reward(uuid),plaza.claim_first_login_reward(uuid) TO crazy_plaza_app;
INSERT INTO plaza.schema_migrations(version) VALUES('035_first_login_reward');
\endif
COMMIT;
