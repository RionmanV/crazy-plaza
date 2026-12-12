\set ON_ERROR_STOP on
BEGIN;
SELECT pg_advisory_xact_lock(514918732);
SET LOCAL ROLE crazy_plaza_owner;
SELECT NOT EXISTS(SELECT FROM plaza.schema_migrations WHERE version='030_charity_kettle') AS pending \gset
\if :pending
-- 구세군 자선냄비 (server/shared/charity.mjs): each account's total gift, and everyone's together.
CREATE TABLE plaza.donations (
 user_id uuid PRIMARY KEY REFERENCES plaza.users ON DELETE CASCADE,
 amount bigint NOT NULL DEFAULT 0 CHECK(amount>=0),
 updated_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON plaza.donations FROM PUBLIC;

-- Gives `give` gold: no row when the gold is not enough. Returns the gold left, the account's
-- total gift and everyone's total.
CREATE FUNCTION plaza.donate(uid uuid, give bigint) RETURNS TABLE(gold_left bigint, my_total bigint, all_total bigint)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
DECLARE balance bigint; mine bigint;
BEGIN
 IF give IS NULL OR give<=0 OR give>1000000 THEN RAISE EXCEPTION 'Bad amount' USING ERRCODE='22023'; END IF;
 UPDATE plaza.profiles p SET gold=p.gold-give WHERE p.user_id=uid AND p.gold>=give RETURNING p.gold INTO balance;
 IF balance IS NULL THEN RETURN; END IF;
 INSERT INTO plaza.donations AS d(user_id,amount) VALUES(uid,give)
  ON CONFLICT(user_id) DO UPDATE SET amount=d.amount+excluded.amount,updated_at=now()
  RETURNING d.amount INTO mine;
 RETURN QUERY SELECT balance, mine, (SELECT coalesce(sum(x.amount),0)::bigint FROM plaza.donations x);
END $$;
CREATE FUNCTION plaza.charity_state(uid uuid) RETURNS TABLE(my_total bigint, all_total bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
 SELECT coalesce((SELECT d.amount FROM plaza.donations d WHERE d.user_id=uid),0)::bigint,
  (SELECT coalesce(sum(x.amount),0)::bigint FROM plaza.donations x)
$$;
REVOKE ALL ON FUNCTION plaza.donate(uuid,bigint),plaza.charity_state(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION plaza.donate(uuid,bigint),plaza.charity_state(uuid) TO crazy_plaza_app;
INSERT INTO plaza.schema_migrations(version) VALUES('030_charity_kettle');
\endif
COMMIT;
