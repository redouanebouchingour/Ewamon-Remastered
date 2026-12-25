# Ewamon on the Strato VPS (85.215.92.169)

Ubuntu 26.04, Docker + Compose, Caddy on the host (TLS), ufw (22, 80, 443 open). Everything else listens on
127.0.0.1 only. These files are the source of what lives on the server; copy changes over with rsync.

| On the server | From here | What |
|---|---|---|
| `/opt/ewamon/compose.yml` | `compose.yml` | postgres, server, mail (send-only Postfix + DKIM), llm (llama.cpp, gemma4-e2b, 2 threads) |
| `/opt/ewamon/dkim/` | (server only, generated) | DKIM key for `ewamon.com`; `ewamon.com.txt` is the DNS record |
| `/opt/ewamon/Dockerfile` | `Dockerfile` | `server` image + `site` (the built client) on top of the repo's `deps` target |
| `/opt/ewamon/deploy.sh` (`ewamon-deploy`) | `deploy.sh` | check out the newest tag → build → `up -d` → health check → swap `/srv/ewamon/www` |
| `/opt/ewamon/hook.py` | `hook.py` | deploy trigger on 127.0.0.1:9000 (`ewamon-hook.service`, user `ewahook`) |
| `/opt/ewamon/backup.sh` | `backup.sh` | pg_dump into `/opt/ewamon/backups`, nightly at 04:15 and before every deploy (21 kept); how to restore stands in its head |
| `/etc/caddy/Caddyfile` | `Caddyfile` | `/` static client, `/api` `/colyseus` `/npc/llm` `/_deploy` proxied |
| `/etc/systemd/system/ewamon-*` | `systemd/` | hook, deploy (+ path trigger), backup timer |
| `/opt/ewamon/.env`, `hook.env` | (server only) | Postgres password, JWT secret, origins; webhook secret + deploy token |
| `/opt/ewamon/models/gemma4-e2b/model.gguf` | `models/` (rsync) | the NPC model |

## Deploying

- **GitHub webhook** (needs repo admin): Settings → Webhooks → Add. Payload URL
  `https://ewamon.com/_deploy/github`, content type `application/json`, secret = `WEBHOOK_SECRET` from
  `/opt/ewamon/hook.env`, "Just the push event". Pushing a tag deploys; pushes to branches are ignored.
- **Releasing**: `git tag v1.2.3 && git push origin v1.2.3`. Every deploy (webhook, manual or `ewamon-deploy`) runs the
  newest tag in version order (`git tag --sort=-v:refname`), never `main`; deleting the newest tag on GitHub and
  deploying rolls back to the one before. With no tags the deploy stops and the running version stays.
- **By hand over HTTPS**: `curl -X POST https://ewamon.com/_deploy/run -H "Authorization: Bearer $DEPLOY_TOKEN"`
- **Status**: `curl https://ewamon.com/_deploy/status -H "Authorization: Bearer $DEPLOY_TOKEN"`
- **On the server**: `ewamon-deploy`, log in `/opt/ewamon/logs/deploy.log` (also `journalctl -u ewamon-deploy`).

**Before a tag, look whether files here changed since the last one** (`git diff <last tag>..HEAD --stat -- infra/server`). They do not travel with a tag: copy them
first. From the `deploy.sh` of 25 December 2026 on, a deploy compares `Dockerfile`, `compose.yml`, `deploy.sh` and `backup.sh` with the tag's and stops before it touches
anything when they differ (`EWAMON_KEEP_FILES=1 ewamon-deploy` for a difference that is meant).

**When a version does not start**, the deploy puts the previous image back by itself (`ewamon/server:previous`) and says so in the log; the site never changed.

**Going back once people have played a version** is another matter: an older server does not know the species that came with the newer one, and whoever has one in
the party can neither battle nor heal. After v0.8.26 (Periwick, Glowhelk, Beaconch, Gampire, Marmug, Marmettle) repair forward with a new tag, or restore the dump that was made before
the deploy and lose what was played since.

The hook only creates `/opt/ewamon/state/pending`; `ewamon-deploy.path` starts the deploy. A push during a deploy
queues one more run. The new client bundle goes live only after the new server answers `/health`.

## Files and caches

- The build puts everything the game loads under `/assets/`, at an address that names its content (`packages/client/vite/
  publicAssets.ts`), with a `.br` beside what gets smaller by it. Caddy lets browsers keep those for a year and sends the `.br` as it is.
  The rest (the page, `icons/`, `keyart/og.jpg`) is asked for again on each visit, which costs a 304.
- A path with a file extension that is not there is a 404, never the page: a script that is gone must not be remembered as HTML.
- A deploy keeps the previous files under `/assets/` for two weeks (hard links), so a page opened before it keeps working.
- **The trailer** is not in the repo: copy it to `/srv/ewamon/media/landing/trailer.mp4` (readable for Caddy). It stays across deploys;
  the landing page shows it as soon as it is there.
- After changing the Caddyfile: `caddy validate --config /etc/caddy/Caddyfile && systemctl reload caddy`.

A deploy stops the `llm` service while it builds (memory: see the note in `deploy.sh`) and starts it again. To see whether a deploy
hurt: `sar -u -s 13:10:00 -e 13:40:00` (`%iowait` far over 10 means the machine ran out of memory and read its files over and over).

## Day to day

```sh
cd /opt/ewamon
docker compose --env-file .env logs -f server
docker compose --env-file .env exec postgres psql -U ewa -d ewa
# dev data scripts against production (DATABASE_URL from .env's POSTGRES_PASSWORD, port 5432 on localhost):
docker run --rm --network ewamon_default -e DATABASE_URL=postgres://ewa:$PW@postgres:5432/ewa ewamon/server pnpm grant:item ...
```

## Domain

Served at `ewamon.com` (`www` redirects), A records at 85.215.92.169; Caddy fetches the certificates. To change the
domain: edit the site blocks in `/etc/caddy/Caddyfile`, set `PUBLIC_ORIGINS` and `PUBLIC_WEB_URL` in
`/opt/ewamon/.env`, then `systemctl reload caddy && ewamon-deploy`.

## Notes

- `NPC_TOOLS=on` in `.env` (since 2026-10-27): NPCs can give / take money and Ewamon through `/npc/act`, which any
  logged-in player can call directly (the route's own caps are the only limit). `off` is the server's production default.
- One part of the world makes trouble: `DREAMRIFT`, `GIANT_DEN`, `CAMPS`, `BOUNTIES`, `RIVAL`, `NEMESES` or `ROAMING_ENCOUNTERS` `=off` in `.env`,
  then `docker compose --env-file .env up -d server` (a restart: everybody comes back by themselves).
- `/npc/llm`: the browser calls the model directly, so Caddy asks the game server first (`forward_auth` on
  `GET /npc/llm/gate`): only a signed-in player gets through, at most 30 calls a minute each, at most 6 at once in all.
  Who is refused reads a templated line. The model's container has `cpu_shares: 128` (the game's have 1024), so it only
  gets what the game leaves. Put a Caddyfile with the gate live **after** the release that has the route and sends the
  token; before it, every call is a 401 and all NPC talk is templated.
- `MAX_PLAYERS` (150, in `compose.yml`, or a line in `.env`) is how many can be in the world at once; whoever comes after waits in line.
  Change it in `.env`, then `docker compose --env-file .env up -d server`: that restarts the server, everybody comes back by themselves.
  `docker compose logs server | grep '"door'` shows a line a minute while somebody waits: `inside`, `waiting`, and `shut: true` when the
  server lets nobody new in because it is short of breath. Often `shut` below the cap means the cap is too high for this machine.
  Who was in and who waited is kept in the `data` volume (`door.json`).
- The model (`llm`) is stopped while a release builds and comes back about a minute after it. `restart: always` and the deploy unit's
  `ExecStopPost` bring it back when the build is killed or the machine restarts in between.
- A crowd: `pnpm --filter @ewa/server crowd --bots 200` (on a dev machine, never here) plays one against a local server.
  What it found and the numbers: "A crowd arrives" in `packages/server/IMPLEMENTATION-NOTES.md`.
## Mail

The `mail` service is a send-only Postfix (`boky/postfix`) that signs with DKIM and delivers straight to the
recipients' MX over outbound port 25. It publishes no port, and the `server` reaches it as `smtp://mail:587`. Mail
goes out as `MAIL_FROM` (default `Ewamon <no-reply@ewamon.com>`, override it in `.env`). Nothing receives mail for
ewamon.com here: replies and bounces go to whatever the domain's MX says.

DNS (at the registrar) plus the PTR record (Strato server panel → reverse DNS for 85.215.92.169):

| Type | Name | Value |
|---|---|---|
| A | `mail.ewamon.com` | `85.215.92.169` |
| PTR | `85.215.92.169` | `mail.ewamon.com` (set at Strato, not in DNS) |
| TXT | `ewamon.com` | `v=spf1 ip4:85.215.92.169 -all` (Strato's own SPF rule set to "Geen", only one SPF record is allowed) |
| TXT | `mail._domainkey.ewamon.com` | the `p=…` record from `cat /opt/ewamon/dkim/ewamon.com.txt` |
| TXT | `_dmarc.ewamon.com` | `v=DMARC1; p=quarantine; adkim=s; aspf=s` (Strato's own DMARC rule set to "Geen") |

| TXT | `mail.ewamon.com` | `v=spf1 ip4:85.215.92.169 -all` (SPF for the HELO name) |

All of it is in the Strato panel: Domeinbeheer → ewamon.com → DNS → TXT- en CNAME-records. That form holds every TXT
record of the zone at once and replaces them all on save, so keep the existing rows when adding one. The zone has a wildcard
`*.ewamon.com CNAME ewamon.com`, so a name without its own record still resolves (to the A record).

```sh
docker compose --env-file .env logs -f mail          # every delivery: status=sent / deferred / bounced
docker compose --env-file .env exec mail postqueue -p # what's stuck in the queue
docker compose --env-file .env exec mail postqueue -f # retry the queue now
```

Check a setup by registering with a Gmail address and choosing "Show original": SPF, DKIM and DMARC should all say
PASS. If every delivery is `deferred` with a timeout to `:25`, the provider blocks outbound port 25.
