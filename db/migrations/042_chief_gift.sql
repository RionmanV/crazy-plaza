\set ON_ERROR_STOP on
BEGIN;
SELECT pg_advisory_xact_lock(514918732);
SET LOCAL ROLE crazy_plaza_owner;
SELECT NOT EXISTS(SELECT FROM plaza.schema_migrations WHERE version='042_chief_gift') AS pending \gset
\if :pending
CREATE TABLE plaza.chief_gift (
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 enabled boolean NOT NULL DEFAULT true,
 revision integer NOT NULL DEFAULT 0 CHECK(revision>=0),
 campaign integer NOT NULL DEFAULT 1 CHECK(campaign>0),
 line text NOT NULL CHECK(char_length(btrim(line)) BETWEEN 1 AND 200),
 item text NOT NULL CHECK(item ~ '^[A-Za-z0-9_]{1,64}$')
);
INSERT INTO plaza.chief_gift(line,item) VALUES('메리 크리스마스! 따뜻한 겨울을 보내라고 선물을 준비했어.','santaHat');

CREATE TABLE plaza.chief_gift_claims (
 user_id uuid NOT NULL REFERENCES plaza.users(id) ON DELETE CASCADE,
 campaign integer NOT NULL CHECK(campaign>0),
 PRIMARY KEY(user_id,campaign)
);
REVOKE ALL ON plaza.chief_gift,plaza.chief_gift_claims FROM PUBLIC;

CREATE FUNCTION plaza.chief_gift_config() RETURNS TABLE(enabled boolean,revision integer,campaign integer,line text,item text)
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
 SELECT g.enabled,g.revision,g.campaign,g.line,g.item FROM plaza.chief_gift g
$$;

CREATE FUNCTION plaza.set_chief_gift(expected integer, active boolean, greeting text, reward text, new_campaign boolean) RETURNS jsonb
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
 UPDATE plaza.chief_gift g SET enabled=active,line=greeting,item=reward,revision=g.revision+1,
  campaign=g.campaign+CASE WHEN new_campaign THEN 1 ELSE 0 END
 WHERE g.revision=expected
 RETURNING jsonb_build_object('enabled',g.enabled,'revision',g.revision,'campaign',g.campaign,'line',g.line,'item',g.item)
$$;

CREATE FUNCTION plaza.claim_chief_gift(uid uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,plaza AS $$
DECLARE event plaza.chief_gift%ROWTYPE;
BEGIN
 SELECT * INTO event FROM plaza.chief_gift FOR SHARE;
 IF NOT FOUND OR NOT event.enabled THEN RETURN NULL; END IF;
 INSERT INTO plaza.chief_gift_claims(user_id,campaign) VALUES(uid,event.campaign) ON CONFLICT DO NOTHING;
 IF NOT FOUND THEN RETURN NULL; END IF;
 INSERT INTO plaza.user_gear(user_id,item_id) VALUES(uid,event.item) ON CONFLICT DO NOTHING;
 RETURN jsonb_build_object('line',event.line,'item',event.item,'received',FOUND);
END $$;

REVOKE ALL ON FUNCTION plaza.chief_gift_config(),plaza.set_chief_gift(integer,boolean,text,text,boolean),plaza.claim_chief_gift(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION plaza.chief_gift_config(),plaza.set_chief_gift(integer,boolean,text,text,boolean),plaza.claim_chief_gift(uuid) TO crazy_plaza_app;
INSERT INTO plaza.schema_migrations(version) VALUES('042_chief_gift');
\endif
COMMIT;
