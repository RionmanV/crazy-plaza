\set ON_ERROR_STOP on
BEGIN;
SELECT pg_advisory_xact_lock(514918732);
SET LOCAL ROLE crazy_plaza_owner;
SELECT NOT EXISTS(SELECT FROM plaza.schema_migrations WHERE version='046_friend_request_columns') AS pending \gset
\if :pending
-- friend_id is also an output parameter. Qualify table columns in PL/pgSQL expressions.
CREATE OR REPLACE FUNCTION plaza.friend_request(uid uuid, wanted text) RETURNS TABLE(status text,friend_id uuid,nickname text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
DECLARE other uuid; other_name text;
BEGIN
 IF EXISTS(SELECT FROM plaza.users WHERE id=uid AND is_guest) THEN RETURN QUERY SELECT 'guest'::text,NULL::uuid,NULL::text; RETURN; END IF;
 SELECT p.user_id,p.nickname INTO other,other_name FROM plaza.profiles p JOIN plaza.users u ON u.id=p.user_id
  WHERE lower(p.nickname)=lower(btrim(wanted)) AND NOT u.is_guest;
 IF other IS NULL THEN RETURN QUERY SELECT 'none'::text,NULL::uuid,NULL::text; RETURN; END IF;
 IF other=uid THEN RETURN QUERY SELECT 'self'::text,NULL::uuid,NULL::text; RETURN; END IF;
 PERFORM pg_advisory_xact_lock(hashtext('friends:'||least(uid,other)::text||greatest(uid,other)::text));
 IF EXISTS(SELECT FROM plaza.friends f WHERE f.user_id=uid AND f.friend_id=other) THEN
  RETURN QUERY SELECT 'already'::text,other,other_name; RETURN;
 END IF;
 IF (SELECT count(*) FROM plaza.friends f WHERE f.user_id=uid)>=100 THEN RETURN QUERY SELECT 'full'::text,other,other_name; RETURN; END IF;
 IF EXISTS(SELECT FROM plaza.friends f WHERE f.user_id=other AND f.friend_id=uid) THEN
  UPDATE plaza.friends f SET accepted=true WHERE f.user_id=other AND f.friend_id=uid;
  INSERT INTO plaza.friends(user_id,friend_id,accepted) VALUES(uid,other,true);
  RETURN QUERY SELECT 'accepted'::text,other,other_name; RETURN;
 END IF;
 INSERT INTO plaza.friends(user_id,friend_id) VALUES(uid,other);
 RETURN QUERY SELECT 'sent'::text,other,other_name;
END $$;

INSERT INTO plaza.schema_migrations(version) VALUES('046_friend_request_columns');
\endif
COMMIT;
