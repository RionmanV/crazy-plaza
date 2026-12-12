\set ON_ERROR_STOP on
BEGIN;
SELECT pg_advisory_xact_lock(514918732);
SET LOCAL ROLE crazy_plaza_owner;
SELECT NOT EXISTS(SELECT FROM plaza.schema_migrations WHERE version='045_admin_delete_member') AS pending \gset
\if :pending
-- 관리자 프로그램의 계정 삭제: 회원(게스트 아님) 한 명을 지웁니다. 가방·스킬·장비·친구·세션 등
-- 계정에 딸린 기록은 모두 함께 지워지고(ON DELETE CASCADE), 관리 기록(admin_log)만 user_id가 비워진 채 남습니다.
-- 관리자 계정(SUPER_ADMIN)은 지우지 않습니다.
-- status: ok / none(없는 회원) / admin(관리자 계정)
CREATE FUNCTION plaza.admin_delete_member(uid uuid) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
BEGIN
 PERFORM FROM plaza.users WHERE id=uid AND NOT is_guest FOR UPDATE;
 IF NOT FOUND THEN RETURN 'none'; END IF;
 IF EXISTS(SELECT FROM plaza.user_roles WHERE user_id=uid AND role<>'USER') THEN RETURN 'admin'; END IF;
 DELETE FROM plaza.users WHERE id=uid AND NOT is_guest;
 RETURN 'ok';
END $$;
REVOKE ALL ON FUNCTION plaza.admin_delete_member(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION plaza.admin_delete_member(uuid) TO crazy_plaza_app;
INSERT INTO plaza.schema_migrations(version) VALUES('045_admin_delete_member');
\endif
COMMIT;
