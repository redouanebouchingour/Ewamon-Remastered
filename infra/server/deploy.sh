#!/usr/bin/env bash
# Checks out the newest tag (version order), builds the images and the client bundle, restarts the stack. Run by
# ewamon-deploy.service (started by ewamon-deploy.path when the webhook drops /opt/ewamon/state/pending), or by hand:
# `ewamon-deploy`.
set -euo pipefail

ROOT=/opt/ewamon
REPO=$ROOT/repo
WWW=/srv/ewamon/www
LOG=$ROOT/logs/deploy.log

mkdir -p "$ROOT/logs" "$ROOT/state" /srv/ewamon
exec > >(tee -a "$LOG") 2>&1
exec 9>"$ROOT/state/deploy.lock"
flock 9

# taken before the fetch: a tag pushed during this deploy drops a new file and the path unit runs us again
rm -f "$ROOT/state/pending"
echo "=== deploy $(date -Is) ==="

if [ ! -d "$REPO/.git" ]; then
  git clone https://github.com/redouanebouchingour/Ewamon-Remastered.git "$REPO"
fi
# --prune-tags drops tags deleted on GitHub, --force follows tags that were moved
git -C "$REPO" fetch --quiet --force --prune --prune-tags --tags origin
TAG=$(git -C "$REPO" tag --list --sort=-v:refname | head -n1)
if [ -z "$TAG" ]; then echo "no tags on origin, nothing to deploy"; exit 1; fi
git -C "$REPO" checkout --quiet --force --detach "refs/tags/$TAG"
git -C "$REPO" clean -fdq
SHA=$(git -C "$REPO" rev-parse --short HEAD)
echo "tag $TAG, commit $SHA: $(git -C "$REPO" log -1 --format=%s)"

# These files are copied to this machine by hand: a tag must not be able to change what root runs here. When the tag has newer ones, stop
# before anything is touched, so the game goes on as it was and nobody wonders later why a new switch does nothing.
STALE=()
for f in Dockerfile compose.yml deploy.sh backup.sh; do
  cmp -s <(tr -d '\r' < "$REPO/infra/server/$f") <(tr -d '\r' < "$ROOT/$f") || STALE+=("$f")
done
if [ "${#STALE[@]}" -gt 0 ] && [ "${EWAMON_KEEP_FILES:-}" != 1 ]; then
  echo "NOT deployed: ${STALE[*]} in $ROOT differ from the ones in $TAG."
  echo "Look at them, copy them from $REPO/infra/server to $ROOT and run: ewamon-deploy. Different on purpose: EWAMON_KEEP_FILES=1 ewamon-deploy"
  exit 1
fi

# The client build wants about as much memory as the NPC model holds (3 GB), and the machine has 8 and no swap. With both, the kernel
# kept throwing files out of memory and reading them back: 430 MB a second for ten minutes, and nobody could play (v0.8.26,
# 2026-12-24). The model rests while we build; NPCs speak their templated lines meanwhile. The last step brings it back, and so do
# the trap when anything here fails, the unit's ExecStopPost when this script is killed, and `restart: always` when the machine
# goes down in between.
COMPOSE=(docker compose -f "$ROOT/compose.yml" --env-file "$ROOT/.env")
trap '"${COMPOSE[@]}" start llm > /dev/null 2>&1 || true' EXIT
"${COMPOSE[@]}" stop llm || true

# the way back, for the health check below
if docker image inspect ewamon/server:latest > /dev/null 2>&1; then docker tag ewamon/server:latest ewamon/server:previous; fi

docker build --quiet --target deps -t ewamon/deps:latest "$REPO"
docker build --quiet -f "$ROOT/Dockerfile" --target server -t ewamon/server:latest "$REPO"
rm -rf "$WWW.new"
docker build --quiet -f "$ROOT/Dockerfile" --target site --output "type=local,dest=$WWW.new" "$REPO"
chmod -R u=rwX,go=rX "$WWW.new"  # the export is root-only (0700); Caddy reads it as its own user

# Whoever has the game open still asks for the files of the page they loaded (a panel's script, the next zone's textures). Their
# names carry the content, so the old ones can lie beside the new: hard links, until two weeks after the last deploy that had them.
LIVE=$ROOT/state/assets.live
(cd "$WWW.new/assets" && find . -type f -print0) > "$LIVE.new"
if [ -d "$WWW/assets" ]; then
  (
    cd "$WWW/assets"
    if [ -f "$LIVE" ]; then xargs -0 -r touch -c < "$LIVE"; else find . -type f -exec touch {} +; fi
    find . -type f -mtime -14 -print0 | while IFS= read -r -d '' f; do
      [ -e "$WWW.new/assets/$f" ] && continue
      mkdir -p "$(dirname "$WWW.new/assets/$f")"
      ln "$f" "$WWW.new/assets/$f"
    done
  )
fi

# the database as it is before this version's migrations
bash "$ROOT/backup.sh"

# everything but the model: it reads 3 GB from the disk when it starts, and right now everybody who was playing comes back
mapfile -t GAME < <("${COMPOSE[@]}" config --services | grep -vx llm)
[ "${#GAME[@]}" -gt 0 ] || { echo "compose.yml names no services"; exit 1; }
"${COMPOSE[@]}" up -d --remove-orphans "${GAME[@]}"

for i in $(seq 1 90); do
  if curl -fs -o /dev/null http://127.0.0.1:4000/health; then break; fi
  if [ "$i" = 90 ]; then
    echo "server did not become healthy"
    "${COMPOSE[@]}" logs --tail 80 server
    # Nobody has played this version yet and migrations only add, so the last one can take over again while somebody reads the log.
    if docker image inspect ewamon/server:previous > /dev/null 2>&1; then
      docker tag ewamon/server:previous ewamon/server:latest
      "${COMPOSE[@]}" up -d server
      echo "NOT deployed: $TAG does not start. The version before it runs again."
    fi
    exit 1
  fi
  sleep 2
done

# the new bundle goes live only once the new server answers
rm -rf "$WWW.old"
[ -d "$WWW" ] && mv "$WWW" "$WWW.old"
mv "$WWW.new" "$WWW"
rm -rf "$WWW.old"
mv "$LIVE.new" "$LIVE"

echo "$TAG $SHA $(date -Is)" > "$ROOT/state/deployed"
docker image prune -f > /dev/null
docker builder prune -f --filter until=168h > /dev/null
echo "=== deployed $TAG ($SHA) ==="

# the players are back in after a minute; now the model (the trap stays for the case that this fails)
sleep 60
"${COMPOSE[@]}" up -d
