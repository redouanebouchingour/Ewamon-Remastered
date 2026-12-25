#!/usr/bin/env bash
# pg_dump of the game database into /opt/ewamon/backups, every night and before every release, the newest 21 kept.
# Restore (everything since the dump is lost). First empty the database: a dump from before a release does not know the tables that came
# after it, and dropping only its own leaves a save that is half old and half new, on which the server does not start.
#   cd /opt/ewamon && C="docker compose --env-file .env"
#   $C stop server
#   $C exec -T postgres psql -U ewa -d ewa -v ON_ERROR_STOP=1 -c 'DROP SCHEMA public CASCADE; DROP SCHEMA IF EXISTS drizzle CASCADE; CREATE SCHEMA public;'
#   gunzip -c backups/<file> | $C exec -T postgres psql -U ewa -d ewa -v ON_ERROR_STOP=1 -1
#   $C up -d server
set -euo pipefail
DIR=/opt/ewamon/backups
mkdir -p "$DIR"
OUT="$DIR/ewa-$(date +%Y%m%d-%H%M).sql.gz"
docker compose -f /opt/ewamon/compose.yml --env-file /opt/ewamon/.env exec -T postgres pg_dump -U ewa -d ewa --clean --if-exists | gzip > "$OUT.tmp"
mv "$OUT.tmp" "$OUT"
ls -1t "$DIR"/ewa-*.sql.gz | tail -n +22 | xargs -r rm -f
