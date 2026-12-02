#!/usr/bin/env bash
set -euo pipefail
umask 077
install -d -m 700 /var/backups/crazy-plaza
STAMP="$(date +%Y%m%d-%H%M%S)"
sudo -u postgres pg_dump -Fc crazy_plaza > "/var/backups/crazy-plaza/nightly-$STAMP.dump.tmp"
mv "/var/backups/crazy-plaza/nightly-$STAMP.dump.tmp" "/var/backups/crazy-plaza/nightly-$STAMP.dump"
find /var/backups/crazy-plaza -maxdepth 1 -type f -name 'nightly-*.dump' -mtime +14 -delete

