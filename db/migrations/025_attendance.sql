\set ON_ERROR_STOP on
BEGIN;
SELECT pg_advisory_xact_lock(514918732);
SET LOCAL ROLE crazy_plaza_owner;
SELECT NOT EXISTS(SELECT FROM plaza.schema_migrations WHERE version='025_attendance') AS pending \gset
\if :pending
-- 출석 보상 (출석봇): one claim per attendance day, which runs 09:00-09:00 Korean time.
-- Seven days in a row give 200, 300, 300, 300, 400, 400, 500 gold; after day 7, or after a missed
-- day, the run starts again at day 1. (server/shared/attendance.mjs mirrors these rules.)
CREATE TABLE plaza.attendance (
 user_id uuid PRIMARY KEY REFERENCES plaza.users ON DELETE CASCADE,
 streak smallint NOT NULL CHECK(streak BETWEEN 1 AND 7),
 last_day date NOT NULL
);
REVOKE ALL ON plaza.attendance FROM PUBLIC;
CREATE FUNCTION plaza.attendance_today() RETURNS date
LANGUAGE sql STABLE SET search_path=pg_catalog AS $$
 SELECT ((now() AT TIME ZONE 'Asia/Seoul') - interval '9 hours')::date
$$;
-- done: days ticked in the current run (0-7); claimed: today's is taken.
CREATE FUNCTION plaza.attendance_status(uid uuid, OUT done smallint, OUT claimed boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
 SELECT (CASE WHEN a.last_day=t.today THEN a.streak
  WHEN a.last_day=t.today-1 AND a.streak<7 THEN a.streak ELSE 0 END)::smallint,
  coalesce(a.last_day=t.today,false)
 FROM (SELECT plaza.attendance_today() AS today) t LEFT JOIN plaza.attendance a ON a.user_id=uid
$$;
-- Claims today's reward: the day of the run, the gold given and the new balance
-- (all null when today's was already claimed).
CREATE FUNCTION plaza.claim_attendance(uid uuid, OUT claimed_day smallint, OUT reward bigint, OUT balance bigint)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
DECLARE today date := plaza.attendance_today();
BEGIN
 INSERT INTO plaza.attendance AS a(user_id,streak,last_day) VALUES(uid,1,today)
 ON CONFLICT (user_id) DO UPDATE
  SET streak=CASE WHEN a.last_day=today-1 AND a.streak<7 THEN a.streak+1 ELSE 1 END, last_day=today
  WHERE a.last_day<today
 RETURNING a.streak INTO claimed_day;
 IF claimed_day IS NULL THEN RETURN; END IF;
 reward := (ARRAY[200,300,300,300,400,400,500])[claimed_day];
 UPDATE plaza.profiles p SET gold=p.gold+reward WHERE p.user_id=uid RETURNING p.gold INTO balance;
 IF balance IS NULL THEN RAISE EXCEPTION 'No such account' USING ERRCODE='22023'; END IF;
END $$;
REVOKE ALL ON FUNCTION plaza.attendance_today() FROM PUBLIC;
REVOKE ALL ON FUNCTION plaza.attendance_status(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION plaza.claim_attendance(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION plaza.attendance_status(uuid) TO crazy_plaza_app;
GRANT EXECUTE ON FUNCTION plaza.claim_attendance(uuid) TO crazy_plaza_app;
INSERT INTO plaza.schema_migrations(version) VALUES('025_attendance');
\endif
COMMIT;
