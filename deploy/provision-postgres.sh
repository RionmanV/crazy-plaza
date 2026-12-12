#!/usr/bin/env bash
set -euo pipefail
oauth_payload='{}'
# --reuse-music=<hash>: the upload has no dist/music because the server's current release has the
# same music (deploy/music-hash.mjs); it is copied from there.
reuse_music=''
for arg in "$@"; do
 case "$arg" in
  --oauth-stdin)
   IFS= read -r oauth_payload
   oauth_payload="${oauth_payload%$'\r'}"
   # Windows PowerShell prefixes piped stdin with a UTF-8 BOM; drop it so '{}' is recognised.
   oauth_payload="${oauth_payload#$'\xEF\xBB\xBF'}";;
  --reuse-music=*) reuse_music="${arg#--reuse-music=}";;
 esac
done
STAGE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
APP_USER="$(id -un)"
BASE=/opt/crazy-plaza
ENV_FILE=/etc/crazy-plaza/server.env
NODE="$HOME/tools/node/bin/node"
test -x "$NODE" || NODE="$(command -v node || true)"
test -n "$NODE" && test -x "$NODE"
"$NODE" -e 'const [a,b]=process.versions.node.split(".").map(Number);if(a<22||(a===22&&b<12))process.exit(1)'
NPM="$(dirname "$NODE")/npm"
test -x "$NPM" || NPM="$(command -v npm)"
export PATH="$(dirname "$NODE"):$PATH"
test -f "$STAGE/dist/index.html"
if [ -n "$reuse_music" ]; then
 [[ "$reuse_music" =~ ^[0-9a-f]{64}$ ]] || { echo 'Bad music fingerprint';exit 1; }
 test ! -e "$STAGE/dist/music"
 if [ "$(cat "$BASE/current/music-hash" 2>/dev/null || true)" != "$reuse_music" ] || [ ! -d "$BASE/current/dist/music" ]; then
  echo 'The server music changed since the check. Deploy again (the music will be uploaded).';exit 1
 fi
 cp -a "$BASE/current/dist/music" "$STAGE/dist/music"
fi
command -v caddy >/dev/null
sudo -n true
# Serialize deployments and prevent simultaneous schema or symlink changes.
exec 9>/tmp/crazy-plaza-deployment.lock
flock -n 9 || { echo 'Another deployment is running'; exit 1; }
# PostgreSQL is installed once; later deployments skip the slow package update.
pg_installed="$(dpkg-query -W -f='${Status}\n' postgresql-16 postgresql-client-16 2>/dev/null | grep -c 'install ok installed' || true)"
if [ "$pg_installed" = 2 ]; then
 echo 'PostgreSQL 16 already installed.'
else
 sudo apt-get update
 sudo DEBIAN_FRONTEND=noninteractive apt-get install -y postgresql-16 postgresql-client-16
fi
sudo systemctl enable --now postgresql
sudo install -d -m 755 "$BASE/releases" /etc/crazy-plaza /var/lib/crazy-plaza
sudo install -d -m 700 /var/backups/crazy-plaza
if [ ! -f "$ENV_FILE" ]; then
 if sudo -u postgres psql -Atqc "SELECT 1 FROM pg_roles WHERE rolname='crazy_plaza_app'" | grep -qx 1; then
  echo "Existing database login found but $ENV_FILE is missing. Restore the environment file before deploying.";exit 1
 fi
 DB_PASSWORD="$("$NODE" -e 'process.stdout.write(require("node:crypto").randomBytes(32).toString("hex"))')"
 (umask 077; printf 'PUBLIC_ORIGIN=https://crazyplaza.kro.kr\nGOOGLE_CLIENT_ID=\nGOOGLE_CLIENT_SECRET=\nDATABASE_URL=postgresql://crazy_plaza_app:%s@127.0.0.1:5432/crazy_plaza\nPORT=8080\n' "$DB_PASSWORD" | sudo tee "$ENV_FILE" >/dev/null)
 sudo chown "$APP_USER:$APP_USER" "$ENV_FILE"
 sudo chmod 600 "$ENV_FILE"
else
 # Never source an editable env file as a shell script.
 DB_PASSWORD="$("$NODE" --env-file="$ENV_FILE" -e 'const u=new URL(process.env.DATABASE_URL);if(u.hostname!=="127.0.0.1"||u.port!=="5432"||u.username!=="crazy_plaza_app"||u.pathname!=="/crazy_plaza")process.exit(1);process.stdout.write(decodeURIComponent(u.password))')"
fi
[[ "$DB_PASSWORD" =~ ^[a-f0-9]{64}$ ]] || { echo 'Unexpected database password format';exit 1; }
sudo -u postgres psql -v ON_ERROR_STOP=1 <<SQL
DO \$\$ BEGIN
 IF NOT EXISTS(SELECT FROM pg_roles WHERE rolname='crazy_plaza_owner') THEN CREATE ROLE crazy_plaza_owner NOLOGIN; END IF;
 IF NOT EXISTS(SELECT FROM pg_roles WHERE rolname='crazy_plaza_app') THEN CREATE ROLE crazy_plaza_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT; END IF;
END \$\$;
ALTER ROLE crazy_plaza_app NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS PASSWORD '$DB_PASSWORD';
SELECT 'CREATE DATABASE crazy_plaza OWNER crazy_plaza_owner' WHERE NOT EXISTS(SELECT FROM pg_database WHERE datname='crazy_plaza') \gexec
REVOKE ALL ON DATABASE crazy_plaza FROM PUBLIC;
GRANT CONNECT ON DATABASE crazy_plaza TO crazy_plaza_app;
SQL
unset DB_PASSWORD
# This server uses the Ubuntu 24.04 PostgreSQL 16 main cluster. Refuse public DB listeners.
PG_LISTEN="$(sudo -u postgres psql -Atqc 'SHOW listen_addresses')"
case "$PG_LISTEN" in localhost|127.0.0.1) ;; *) echo 'PostgreSQL must listen only on localhost before deployment';exit 1;; esac
STAMP="$(date +%Y%m%d-%H%M%S)-$$"
sudo -u postgres pg_dump -Fc crazy_plaza | sudo tee "/var/backups/crazy-plaza/pre-deploy-$STAMP.dump" >/dev/null
for migration in "$STAGE"/db/migrations/*.sql; do
 sudo -u postgres psql -v ON_ERROR_STOP=1 -d crazy_plaza < "$migration"
done
# Reuse the last server lockfile when its declared dependency set matches.
if [ -f /var/lib/crazy-plaza/server-package-lock.json ] && "$NODE" --input-type=module - "$STAGE/server/package.json" <<'CHECK'
import fs from 'node:fs';
const wanted=JSON.parse(fs.readFileSync(process.argv[2],'utf8')).dependencies;
const locked=JSON.parse(fs.readFileSync('/var/lib/crazy-plaza/server-package-lock.json','utf8')).packages[''].dependencies;
process.exit(JSON.stringify(wanted)===JSON.stringify(locked)?0:1);
CHECK
then
 cp /var/lib/crazy-plaza/server-package-lock.json "$STAGE/server/package-lock.json"
 "$NPM" --prefix "$STAGE/server" ci --omit=dev --ignore-scripts --no-audit --no-fund
else
 "$NPM" --prefix "$STAGE/server" install --omit=dev --ignore-scripts --no-audit --no-fund
fi
sudo install -m 644 "$STAGE/server/package-lock.json" /var/lib/crazy-plaza/server-package-lock.json
RELEASE="$BASE/releases/$STAMP"
sudo install -d -m 755 "$RELEASE"
sudo cp -a "$STAGE/dist" "$STAGE/server" "$STAGE/db" "$STAGE/deploy" "$RELEASE/"
# The music's fingerprint, so the next deployment can leave unchanged music out of its upload.
"$NODE" "$STAGE/deploy/music-hash.mjs" "$RELEASE/dist/music" | sudo tee "$RELEASE/music-hash" >/dev/null
sudo chown -R root:root "$RELEASE"
sudo chmod -R a+rX "$RELEASE"
# Prepared Caddy config is validated before switching any active release.
sudo caddy validate --config "$STAGE/deploy/Caddyfile" --adapter caddyfile
sudo cp -a /etc/caddy/Caddyfile "/etc/caddy/Caddyfile.before-postgres-$STAMP"
PREVIOUS="$(readlink "$BASE/current" || true)"
cat > "$STAGE/deploy/crazy-plaza-auth.service" <<UNIT
[Unit]
Description=Crazy Plaza API and Google authentication
After=network-online.target postgresql.service
Wants=network-online.target
Requires=postgresql.service
[Service]
User=$APP_USER
WorkingDirectory=$BASE/current/server
StateDirectory=crazy-plaza/music-state
EnvironmentFile=$ENV_FILE
ExecStart=$NODE $BASE/current/server/index.mjs
Restart=on-failure
RestartSec=3
TimeoutStopSec=20
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=full
[Install]
WantedBy=multi-user.target
UNIT
sudo install -m 644 "$STAGE/deploy/crazy-plaza-auth.service" /etc/systemd/system/crazy-plaza-auth.service
sudo install -m 644 "$STAGE/deploy/crazy-plaza-env.path" /etc/systemd/system/
sudo install -m 644 "$STAGE/deploy/crazy-plaza-env.service" /etc/systemd/system/
sudo install -m 644 "$STAGE/deploy/crazy-plaza-backup.service" /etc/systemd/system/
sudo install -m 644 "$STAGE/deploy/crazy-plaza-backup.timer" /etc/systemd/system/
sudo install -m 755 "$STAGE/deploy/backup.sh" /usr/local/sbin/crazy-plaza-backup
sudo systemctl daemon-reload
sudo ln -s "$RELEASE" "$BASE/next-$STAMP"
sudo mv -Tf "$BASE/next-$STAMP" "$BASE/current"
sudo systemctl enable crazy-plaza-auth
if [ "$oauth_payload" != '{}' ]; then
 # Write privately as the deploy user, then replace the root-directory file atomically.
 oauth_temp="$(mktemp)"
 trap 'rm -f -- "$oauth_temp"' EXIT
 printf '%s' "$oauth_payload" | "$NODE" "$STAGE/deploy/oauth-env.mjs" merge "$ENV_FILE" > "$oauth_temp"
 if ! cmp -s "$oauth_temp" "$ENV_FILE"; then
  sudo install -o "$APP_USER" -g "$(id -gn)" -m 600 "$oauth_temp" "$ENV_FILE.next-$STAMP"
  sudo mv -Tf "$ENV_FILE.next-$STAMP" "$ENV_FILE"
 fi
 unset oauth_payload
fi
if ! sudo systemctl restart crazy-plaza-auth ||
   ! curl --retry 10 --retry-connrefused --retry-delay 1 --max-time 5 -fsS http://127.0.0.1:8080/api/health; then
 sudo systemctl show crazy-plaza-auth --property=Result,ExecMainCode,ExecMainStatus || true
 sudo journalctl -u crazy-plaza-auth -n 40 --no-pager || true
 if [ -n "$PREVIOUS" ]; then
  sudo ln -s "$PREVIOUS" "$BASE/rollback-$STAMP"
  sudo mv -Tf "$BASE/rollback-$STAMP" "$BASE/current"
  sudo systemctl restart crazy-plaza-auth
 fi
 echo 'Readiness failed. The new release did not pass its API health check.'
 exit 1
fi
if [ -d /srv/crazy-plaza ] && [ ! -L /srv/crazy-plaza ]; then sudo mv /srv/crazy-plaza "/srv/crazy-plaza.before-postgres-$STAMP";fi
sudo ln -s "$BASE/current/dist" "/srv/crazy-plaza-next-$STAMP"
sudo mv -Tf "/srv/crazy-plaza-next-$STAMP" /srv/crazy-plaza
sudo install -m 644 "$STAGE/deploy/Caddyfile" /etc/caddy/Caddyfile
sudo systemctl reload caddy
sudo systemctl enable --now crazy-plaza-env.path crazy-plaza-backup.timer
curl -fsS http://127.0.0.1:8080/api/auth/config
echo
echo 'Deployment complete. Use https://crazyplaza.kro.kr for Google login.'

