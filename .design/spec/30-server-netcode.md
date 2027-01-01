# EWAMON REMASTERED — SPEC §30: @ewa/server + NETCODE

**Status:** BINDING. Codes against `00-spine.md` and may not redefine anything in it. Where this file and `00-spine.md` disagree, the spine wins. Where `20-client.md` or `50-verification-budget.md` disagree with this file on a server behaviour, this file wins.

Verified against the installed `.d.ts`, not memory: `@colyseus/core 0.18.14` (`Room.d.ts`: `onCreate/onJoin/onLeave/onDispose/onAuth(client, options, context)`, `setTimestep(cb, delayMs)` with `setSimulationInterval` as its deprecated forwarding alias, `setFixedTimestep`, `onMessage(type, validationSchema: StandardSchemaV1, cb)`, `broadcast`, `allowReconnection(client, seconds)`, `setMetadata`, `lock/unlock`, `maxClients`, `patchRate`, `clock: ClockTimer`, `presence: Presence`; `MatchMaker.d.ts`: `query`, `findOneRoomAvailable`, `createRoom`, `reserveSeatFor(room: IRoomCache, options, authData)`, `getLocalRoomById`, `remoteRoomCall`, `defineRoomType`; `RegisteredHandler.d.ts`: `filterBy`, `sortBy`; `Transport.d.ts`: `Client.view?: StateView`, `AuthContext { token?, ip, headers }`; `IPC.d.ts`: `subscribeIPC`, `requestFromIPC`; `presence/Presence.d.ts`: `setex/get/del/hincrbyex/publish/subscribe`), `@colyseus/shared-types 0.18.2` (`ISeatReservation { name, sessionId, roomId, publicAddress?, processId?, reconnectionToken? }`), `@colyseus/schema 5.0.32` (`StateView.add/remove/dispose`), `@colyseus/ws-transport 0.18` (`WebSocketTransport({ pingInterval, pingMaxRetries, beforeUpgrade })`), `colyseus 0.18.5` (re-exports `RedisPresence`, `RedisDriver`), `@colyseus/sdk 0.18.2` (`consumeSeatReservation(ISeatReservation)`), `fastify 5.12.4`, `@fastify/jwt 10.2.2` (`FastifyJWTOptions { secret, sign: { expiresIn } }`, `request.jwtVerify()`, `reply.jwtSign()`), `@node-rs/argon2 2.2.1` (`hash(password, { memoryCost, timeCost, parallelism, algorithm: Algorithm.Argon2id })`, `verify`), `drizzle-orm 0.45.2` (`.for('update', { skipLocked: true })`), `pino 9.14.0`. `@fastify/rate-limit` is **not** installed; rate limiting is a server module (§30.6.4).

<!-- amended 2026-09-25: behaviours of the installed Colyseus the first draft got wrong; every item below was read from source and is what the implemented server relies on (packages/server IMPLEMENTATION-NOTES "Verified against the installed libraries") -->
Behaviours of `@colyseus/core` 0.18.14 / `@colyseus/schema` 5.0.32 this file depends on (paths relative to the package roots):

- `Room<T extends RoomOptions>` with `RoomOptions { state?; metadata?; client? }`; auth and user data are typed on `Client<{ userData; auth }>` (`src/Room.ts` lines 107–121, `src/Transport.ts` line 213). The pre-0.18 `Room<{ state; metadata; auth; userData }>` shape does not type-check the way §30.2.1's first draft assumed.
- A payload rejected by the `onMessage(type, validator, cb)` validator closes the client with 4002 (`src/RoomMessages.ts` lines 189–196); a message with no registered handler does the same outside dev mode (lines 334–342). Hence §30.2.2 step 6: zod runs in the handler wrapper and a `'*'` handler counts unknown types.
- A non-consented close is routed to `onDrop(client, code)`, where `allowReconnection(client, seconds)` belongs; `onLeave` is called only when the reconnection fails or the leave was consented (`src/Room.ts` lines 650, 2313–2315, 2361–2373).
- `CloseCode`: 4000 consented, 4001 server shutdown, 4002 with error, 4003 failed to reconnect, 4010 may try reconnect (`@colyseus/shared-types` `src/Protocol.ts` lines 279–284); the SDK auto-reconnects on 1001/1005/1006/4010 (`@colyseus/sdk` `src/Room.ts` lines 166–173).
- `Server({ gracefullyShutdown })` defaults to registering SIGINT/SIGTERM/SIGUSR2 and `uncaughtException` handlers that end in `process.exit` (`src/Server.ts` lines 180–181, 411; `src/utils/Utils.ts` lines 67–79).
- Colyseus always mounts its HTTP matchmaking routes `POST /matchmake/:method/:roomName` for `joinOrCreate | create | join | joinById | reconnect` (`src/router/default_routes.ts` line 6, `src/matchmaker/controller.ts` line 22, `src/Server.ts` lines 331–340), guarded only by the room's **static** `onAuth`, whose default returns `true` (`src/Room.ts` lines 788–794): without §30.2.6's join ticket any authenticated client could create shards or join any zone room with arbitrary options.
- `StateView.add` throws on an instance not yet attached to the state (`@colyseus/schema` `src/encoder/StateView.ts` lines 334–349).

---

## §30.0 MODULE LAYOUT

`packages/server/src/`:

| File | Owns |
|---|---|
| `main.ts` | Boots one process: env parse → `createRepos` → Colyseus `Server` on `PORT_WS` → Fastify on `PORT_REST` → expiry/live-ops jobs. The only file with side effects at import time. |
| `env.ts` | `Env` (zod-parsed `process.env`, §30.1.2). Throws at boot on any invalid value. |
| `rooms/ZoneRoom.ts` | `ZoneRoom extends Room<{ state: ZoneState; metadata: ZoneMeta; client: ZoneClient }>`. Tick, movement, AOI, handover, sharding. |
| `rooms/matchmaking.ts` | `pickZoneRoom`, `reserveZoneSeat`: every seat carries the per-process join ticket (§30.2.6). |
| `rooms/aoi.ts` | Pure `AoiGrid` (§30.2.5). Unit-tested without Colyseus. |
| `rooms/movement.ts` | Pure `validateInput` (§30.2.4). |
| `rooms/spawnDirector.ts` | Pure `SpawnDirector` (§30.3). |
| `rooms/battleSession.ts` | `BattleSession` + `BattleCoordinator` (§30.4). |
| `rooms/raidSession.ts` | `RaidSession` (§30.4.7). |
| `rooms/tradeSession.ts` | `TradeSession` (§30.8.3). |
| `rooms/challengeStore.ts` | Pure `ChallengeStore` (§30.4.5) — the legacy `createChallengeStore` shape, ported. |
| `rooms/matchQueue.ts` | Phase D13 `MatchQueue` (presence-keyed ranked queue + leased matcher), `pairUp`, `RankedArena` (§30.4.5a). |
| `rooms/arenaQueue.ts` · `rooms/arenaLobby.ts` · `rooms/ArenaRoom.ts` | Arena PvP (§30.4.10): the per-mode presence queue, the lobby (match step, invites, training, rejoin, pushes), the `arena` room type. <!-- amended 2026-10-11: arena PvP --> |
| `rooms/storyBeats.ts` | Beat firing and completion on `interact` (§30.4.8); uses content's `nextStoryBeat`/`beatDoneFlag`/`harvestStateFor`. |
| `rooms/presenceStore.ts` | Pure `PresenceStore` (§30.7.4). |
| `rest/app.ts` | `buildRest(deps): FastifyInstance` — plugins, hooks, route registration. |
| `rest/routes/*.ts` | One file per row group of the §4.7 table. |
| `rest/auth.ts` | argon2id, JWT issue/verify, refresh rotation. |
| `rest/rateLimit.ts` | `RateLimiter` (§30.6.4). |
| `chat/filter.ts` | `censor`, `containsBlocked` over `chat/blocklist.ts` data (§30.6.5). |
| `liveops/*.ts` | Daily/weekly/battle-pass/swarm/raid scheduling (§30.9). |
| `jobs/marketExpiry.ts` | 60 s `closeExpired` loop (§30.8.2). |
| `metrics.ts`, `log.ts` | pino root logger, per-room counters (§30.10). |

Server code never imports `three`, `react`, `@ewa/render`, `@ewa/client` or `@colyseus/sdk` (eslint `ewa/server-side`). Server code never re-implements a formula that exists in `@ewa/core`; every battle number comes out of `resolveTurn`, every catch out of core, every Elo delta out of `eloDelta`.

---

## §30.1 PROCESS LAYOUT

### 30.1.1 One process, two listeners

```ts
// packages/server/src/main.ts — the shape, verbatim
import { Server, matchMaker, LocalPresence, LocalDriver } from '@colyseus/core';
import { WebSocketTransport } from '@colyseus/ws-transport';
import { RedisPresence, RedisDriver } from 'colyseus';
import Fastify from 'fastify';

export interface ServerDeps {
  readonly env: Env;
  readonly repos: ReturnType<typeof createRepos>;
  readonly content: ContentIndex;
  readonly log: Logger;               // pino
  readonly clock: () => number;       // Date.now, injected so tests can freeze it
}

export async function boot(deps: ServerDeps): Promise<{ colyseus: Server; rest: FastifyInstance; stop(): Promise<void> }>;
```

`boot`:

1. `presence = env.REDIS_URL ? new RedisPresence(env.REDIS_URL) : new LocalPresence()`; `driver = env.REDIS_URL ? new RedisDriver(env.REDIS_URL) : new LocalDriver()`.
2. `colyseus = new Server({ presence, driver, transport: new WebSocketTransport({ pingInterval: 5000, pingMaxRetries: 3, beforeUpgrade }), publicAddress: env.PUBLIC_ADDRESS, greet: false, gracefullyShutdown: false })` — `false` because the library's own handler calls `process.exit` from inside its signal handler; `main.ts` handles SIGINT/SIGTERM itself and calls `stop()` (step 7) <!-- amended 2026-09-25: server IMPLEMENTATION-NOTES R10 -->. The REST app is built (`ready()`, not listening) before this step so rooms verify access tokens with the REST instance's `@fastify/jwt` verifier (R9); listening order stays WS then REST. `beforeUpgrade` returns `new Response(null, { status: 429 })` when the connecting IP has more than 8 open sockets (counted in `PresenceStore`, §30.7.4), and `403` when the IP is on the in-memory ban cache (§30.6.7).
3. `matchMaker.defineRoomType('zone', ZoneRoom).filterBy(['zoneId', 'shard'])` — `zoneId` and `shard` are `onCreate` options and metadata fields (§30.2.6). No other room type exists: battles, raids and trades are sub-states of `ZoneRoom`.
4. `await colyseus.listen(env.PORT_WS)`.
5. `rest = buildRest(deps)`; `await rest.listen({ port: env.PORT_REST, host: '0.0.0.0' })`.
6. Start `marketExpiry` (60 s), `liveOpsRollover` (checks every 60 s for a UTC day/week boundary), `presenceSweep` (30 s).
7. `stop()` = stop jobs → `rest.close()` → `colyseus.gracefullyShutdown(false)` → DB close.

Dev ports: **2567** WebSocket, **4000** REST. The Vite client proxies `/api` → `:4000` and connects Colyseus to `ws://localhost:2567` directly. Production puts both behind one TLS terminator; the ports are not exposed.

Multi-process: only when `REDIS_URL` is set. Every cross-room call in this file uses `matchMaker.remoteRoomCall` or `presence.publish`, never a direct `getLocalRoomById` without a local fallback check, so a room on another process behaves identically. `getLocalRoomById` is used only as a fast path guarded by `if (local) … else remoteRoomCall`.

### 30.1.2 Environment

```ts
export const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT_WS: z.coerce.number().int().min(1).max(65535).default(2567),
  PORT_REST: z.coerce.number().int().min(1).max(65535).default(4000),
  PUBLIC_ADDRESS: z.string().min(1).optional(),                 // host[:port] the SDK should reach; required when REDIS_URL is set
  DATABASE_URL: z.string().url().optional(),                    // absent → the dev database postgres://ewa:ewa@localhost:5432/ewa (development only; required in production) <!-- 2026-10-27 PGlite removed: PostgreSQL everywhere -->
  DATA_DIR: z.string().min(1).default('./.data'),
  REDIS_URL: z.string().url().optional(),
  JWT_SECRET: z.string().min(32),                               // ≥ 32 bytes; no default, boot fails without it
  JWT_ACCESS_TTL_S: z.coerce.number().int().min(60).max(3600).default(900),      // 15 min
  REFRESH_TTL_D: z.coerce.number().int().min(1).max(90).default(30),
  CORS_ORIGINS: z.string().default('http://localhost:5173'),   // comma-separated exact origins
  TRUST_PROXY: z.union([z.literal('false'), z.literal('loopback'), z.string()]).default('loopback'),
  SERVER_SEED: z.string().min(1).optional(),                    // world rng seed; absent → fnv1a32(`${processId}:${bootMs}`) logged at boot
  WORLD_WEATHER: z.enum(['on', 'off']).default('on'),           // Phase D7: the overworld weather schedule; testEnv sets 'off'
  SEASON_ROLLOVER: z.enum(['on', 'off']).default('on'),         // ranked seasons: the close job (§30.4.10); testEnv sets 'off' (added 2026-10-20)
  ROAMING_ENCOUNTERS: z.enum(['on', 'off']).default('on'),      // the roaming legendary and ghost trainers in tall grass (§30.4.3a); testEnv sets 'off' (added 2026-10-20)
  WILD_ENCOUNTERS: z.enum(['grass', 'overworld']).default('grass'), // amended 2026-10-20: 'grass' = no overworld spawns, tall grass / surfing roll encounters (§30.3); testEnv sets 'overworld'
  TRAINER_SIGHT: z.enum(['on', 'off']).default('on'),           // amended 2026-10-20: an unbeaten trainer who sees the player starts its fight (§30.3); testEnv sets 'off'
  NEMESES: z.enum(['on', 'off', 'always']).default('on'),      // added 2026-10-21: nemeses (§30.4.3a, spine §3.15); 'always' promotes every qualifying escape and ambushes whenever it can (live checks); testEnv sets 'off'
  ECOSYSTEM: z.enum(['on', 'off']).default('on'),             // added 2026-10-21: a living ecosystem (§30.4.3a, spine §3.16); testEnv sets 'off'
  BOUNTIES: z.enum(['on', 'off', 'always']).default('on'),     // added 2026-10-21: the bounty board (§30.4.3a, spine §3.17); 'always' = a wanted ghost steps out of every grass encounter it can (live checks); testEnv sets 'off'
  FIELD_POWERS: z.enum(['on', 'off']).default('on'),           // added 2026-10-21: followers with field powers (§30.4.3a, spine §3.18): glides in movement validation, bramble blockers, burn / dig / dive / sense; testEnv sets 'off' (today's world for the walker and the handover-landing tests)
  CAMPS: z.enum(['on', 'off']).default('on'),                  // added 2026-10-22: camp bases (§30.4.3a, spine §3.19): claims, edits, raids (the cut, the honor hit, the shadow deed, the held point), the zone's camp state; testEnv sets 'off'
  ZONE_CAPACITY: z.coerce.number().int().min(2).max(500).default(200),
  MAX_PLAYERS: z.coerce.number().int().min(0).max(10_000).default(0),   // players in the world, 0 = no cap (§30.2.6 "The door")
  TICK_HZ: z.literal('20').default('20'),                       // not configurable in v1; present so the value is visible
  LOG_LEVEL: z.enum(['trace', 'debug', 'info', 'warn', 'error']).default('info'),
  ADMIN_BOOTSTRAP_USERNAME: z.string().optional(),              // dev only: sets is_admin on this username at boot
  // Phase C6 mail — all optional
  SMTP_URL: z.string().url().optional(),                        // smtp(s)://user:pass@host:port; wins over the SMTP_HOST group
  SMTP_HOST: z.string().min(1).optional(),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(587),
  SMTP_USER: z.string().min(1).optional(),
  SMTP_PASS: z.string().min(1).optional(),
  SMTP_SECURE: z.enum(['true', 'false']).default('false'),      // 'true' = implicit TLS (465)
  MAIL_FROM: z.string().min(3).default('Ewamon <no-reply@localhost>'),
  PUBLIC_WEB_URL: z.string().url().default('http://localhost:5173'),   // origin of the links in emails
});
export type Env = z.infer<typeof EnvSchema>;
```

`NODE_ENV=production` additionally requires `DATABASE_URL`, `PUBLIC_ADDRESS` when `REDIS_URL` is set, and refuses `ADMIN_BOOTSTRAP_USERNAME`.

Mail is optional by design (Phase C6): production without SMTP, with the `@localhost` `MAIL_FROM` or with a localhost `PUBLIC_WEB_URL` boots with a **warning** (`envWarnings`), never a refusal. The `Mailer` (`ServerDeps.mailer`, `src/mail/mailer.ts`) is nodemailer SMTP when `SMTP_URL`/`SMTP_HOST` is set; otherwise the dev transport writes each message as an `.eml` file under `DATA_DIR/mail` (nodemailer composes the MIME), and `NODE_ENV=test` defaults to an in-memory mailer. Delivery is fire-and-forget after the response: a request never waits on SMTP, and a failure is logged without the address.

---

## §30.2 ZoneRoom

### 30.2.1 Definition

```ts
export interface ZoneMeta { readonly zoneId: ZoneId; readonly shard: number }         // shard 0..
export interface ZoneJoinOptions { readonly zoneId: ZoneId; readonly shard?: number; readonly ticket?: string; readonly handover?: { readonly fromRoomId: string; readonly x: number; readonly z: number } }   // ticket: §30.2.6, never sent to a client
export interface ZoneAuth { readonly playerId: string; readonly username: string; readonly isAdmin: boolean; readonly ip: string | null }   // ip: the per-IP socket count
export interface ZoneUserData {
  readonly playerId: string;
  cell: readonly [number, number] | null;   // last AOI cell; null before first tick
  lastSeq: number;                          // last accepted input seq
  budgetMs: number;                         // §30.2.4 dt budget
  lastInputAt: number;                      // clock ms
  battleId: string | null;
  tradeId: string | null;
  limiter: RateLimiterState;                // per-message sliding windows (§30.6.4)
  // the implementation adds caches and handover bookkeeping here (flags, badges, inventory, handover, arrival, replaced, handoverDone, …; server IMPLEMENTATION-NOTES R4)
}
export type ZoneClient = Client<{ userData: ZoneUserData; auth: ZoneAuth }>;   // @colyseus/core 0.18: auth/userData are typed on Client, not on Room

export class ZoneRoom extends Room<{ state: ZoneState; metadata: ZoneMeta; client: ZoneClient }> {   // amended 2026-09-25: 0.18 RoomOptions = { state, metadata, client }
  static readonly TICK_MS = 50;             // 20 Hz
  static readonly PATCH_MS = 50;            // one schema patch per tick, sent at the end of the tick (N1, amended 2026-12-10)
  static readonly DAY_LENGTH_MS = 48 * 60_000;
  zone!: ZoneDef;
  heightfield!: Heightfield;
  aoi!: AoiGrid;
  spawns!: SpawnDirector;
  battles!: BattleCoordinator;
  raid: RaidSession | null = null;
  trades!: Map<string, TradeSession>;
  challenges!: ChallengeStore;
  worldRng!: Rng;                           // createRng(`${SERVER_SEED}:${zoneId}:${shard}:${bootMs}`).fork() per subsystem
}
```

### 30.2.2 Lifecycle (verbatim order)

**`onCreate(options: ZoneJoinOptions)`**
1. `this.zone = ZONES_BY_ID[options.zoneId]` — throws (room creation fails) on an unknown id; content ids are validated at build, so this can only be a forged join option.
2. `this.heightfield = getHeightfield(options.zoneId)` — content's memoised `buildHeightfield` (`00-spine.md` §3.11); the first call per process costs ≤ 40 ms per zone, then 0.
3. `this.maxClients = env.ZONE_CAPACITY`; `this.autoDispose = true` (`patchRate` is not set here: step 7's loop sends the patch, amended 2026-12-10); `await this.setMetadata({ zoneId: options.zoneId, shard: options.shard ?? 0 })`.
4. `this.state = new ZoneState()`; `state.harvestState = zone.harvestState` (the content default only — harvest is per player, spine §3.5/§4.1; the room never changes it); `state.timeOfDay = ((clock() % DAY_LENGTH_MS) / DAY_LENGTH_MS)` (wall-clock-anchored so every shard of every zone agrees on the hour).
5. Seed: `const root = createRng(`${env.SERVER_SEED}:${zoneId}:${shard}:${clock()}`)`; `this.worldRng = root`; `this.spawns = new SpawnDirector(zone, table, root.fork())`; `this.battles = new BattleCoordinator(root.fork(), …)`.
6. Register every message in `CLIENT_MESSAGES` with `this.onMessage(name, handler)` — **no** validator argument: `@colyseus/core` 0.18.14 closes the client with 4002 when a Standard Schema validator rejects a payload (see the header). The handler wrapper rate-limits (§30.6.4), then `CLIENT_MESSAGES[name].safeParse(payload)`; a failure is answered with `error { code: 'invalidPayload' }` and no handler logic runs. One `'*'` handler exists and only counts unknown types (`metrics.unknownMessages`), sends nothing, and closes the client with 4003 at the 5th within 10 s (spine §4.3) — without it Colyseus disconnects on the first unknown type. <!-- amended 2026-09-25: server IMPLEMENTATION-NOTES R1, R3 --> `onCreate` and `onAuth` refuse options without the per-process join ticket (§30.2.6).
7. The room loop (`rooms/timestep.ts` `RoomLoop`; amended 2026-12-10, performance round): `setTimestep` re-armed every period against a drift-free timeline (period k due at `t0 + k × TICK_MS`); each run calls `tick(periods × TICK_MS)` and then `broadcastPatch()`, and `patchRate` is `null` (no Colyseus patch timer). Colyseus' `setTimestep` and `patchRate` are each a `setInterval`, which Node re-arms from when the callback starts: the room ran at 19.3–19.97 Hz depending on load, which drained a real-time client's input budget (20–40 `dtBudget` snap-backs per walking player per minute under load), put the `tick × 50` stamps behind real time, and let the patch wander 0–51 ms after its tick. Now: 20.00 Hz, every patch 0.1–1 ms after its tick and carrying exactly one tick; a run more than half a period late counts the periods it covered once (no burst of identical patches). <!-- amended 2026-12-10: performance round — server IMPLEMENTATION-NOTES N1 -->

**`onAuth(client, options, context)`** — `context.token` is the access JWT (the SDK sends it as the auth token). Verify with the same `JWT_SECRET`/algorithm as REST (`HS256`, `aud: 'ewa'`, `iss: 'ewa-server'`). Reject (`ServerError(401)`) on invalid/expired token, on `banned_at !== null`, and when `options.zoneId` is gated (`zone.gate !== null`) and the player lacks that badge in `badges` — the badge check runs here so a player cannot enter a gated room by joining it directly. Return `{ playerId, username, isAdmin }`.

**`onJoin(client, options, auth)`**
1. Load `players` row (`repos.players.byId`) + party (`repos.creatures.party`). A player with zero party members is refused (`ServerError(409, 'noParty')`) — cannot happen after registration, guards a corrupt row.
2. Multi-tab collapse: if `state.players.has(auth.playerId)` — another socket of the same player is already in this room — the **older** client is sent `error { code: 'busy', detail: 'replaced' }` and `client.leave(4101)` (`CLOSE_CODES.replaced`; 4001 is Colyseus' own `SERVER_SHUTDOWN`, so a restart would read as "another tab took over" — amended 2026-09-25, server IMPLEMENTATION-NOTES P4); the new one takes over the existing `PlayerState` (position kept). Across rooms: `PresenceStore.enter(playerId, roomId)`; if the player is present in a different room, that room is told via `presence.publish('ewa:kick', { playerId, exceptRoomId })` and drops the older session. One avatar per player, everywhere, always.
3. Position: `options.handover` present and `fromRoomId` matches a pending handover for this player (§30.2.7) → `(x, z)` from the handover, else from the row when `row.zoneId === this.zone.id`, else the zone's arrival point `arrivalPoint(zone.id)` (spine §3.1 "Spawn and arrival point": a town's plaza, facing its centre; `mirevale`'s spawn `{ x: 0, z: 6 }`, the `players.z` default; every other zone's spawn) <!-- amended 2026-10-06: town arrival point -->. The avatar faces `arrivalPoint.angle` when it lands there (a fallback join, or a handover whose `(x, z)` is the arrival point — fast travel, spine §4.6); otherwise `row.angle` when the row is for this zone, else 0. An edge handover's entry point (§30.2.7) is unchanged. The position is then **snapped**: `isWalkable(heightfield, x, z) ? (x, z) : nearestWalkable(heightfield, x, z, 8)` (spiral search, 0.5 m step). <!-- reconciled 2026-09-18: ZoneDef.spawn exists (OQ 4) -->
4. Takeover (step 2 found a `PlayerState`): reuse it — position kept — and reset `ps.seq = 0`, because the new socket is always a new client (a reload or another tab; a Colyseus reconnection never reaches `onJoin`) whose input seqs start at 1; keeping the old seq as the stale-seq baseline froze a reload inside the 20 s reconnection window until the new count caught up. Otherwise `const ps = new PlayerState(); ps.id = playerId; ps.name = username; ps.x = x; ps.z = z; ps.body = row.body; ps.guildTag = guildTag ?? ''; state.players.set(playerId, ps)`.
5. `client.view = new StateView(); client.view.add(ps)` (after step 4's `state.players.set` — `StateView.add` throws on a detached instance); `client.userData = { playerId, cell: null, lastSeq: 0, budgetMs: 0, lastInputAt: clock(), battleId: null, tradeId: null, limiter: createLimiterState(), … }`. The viewer is registered and the avatar placed in the AOI grid immediately, so a `chat`/`interact` arriving before the first tick finds its cell and audience (amended 2026-09-25, server IMPLEMENTATION-NOTES R11).
6. Send `toast { level: 'info', text: zone.name }` is **not** done here — the client reads `state.harvestState` and the zone name from content. Nothing is sent on join except the schema.
7. `repos.players.setPosition(tx, playerId, zone.id, x, z, angle)` only when the position came from step 3's fallback branches (row was for another zone, or snapped). Handover writes are the destination's job (§30.2.7).

**`onDrop(client, code)` and `onLeave(client, code)`** <!-- amended 2026-09-25: 0.18 routes a non-consented close to onDrop and calls onLeave only when the reconnection fails (header); server IMPLEMENTATION-NOTES S1, S2 -->
1. `onDrop` (non-consented close): `this.allowReconnection(client, 20)` unless the client was replaced, kicked or has completed a handover; on success the same `PlayerState` continues (no position change); on failure Colyseus calls `onLeave`.
   **`onReconnect(client)`** <!-- added 2026-12-25 -->: the new socket gets the same `userData`. What a battle, a raid, a trade or a crossing leaves on a trainer is written to that `userData` whether or not a socket is there (`udOf`), so nothing that ended meanwhile holds them. They get a new view, `battleResync` of a battle or raid that goes on, and otherwise the last `battleEnd`, `tradeUpdate` and `towerState` they may have missed: those sent after the drop and in the 20 s before it was noticed. Arena, dream and den do the same with what they have.
2. `onLeave` (consented 4000 — the SDK's `leave(true)` always closes with 4000, including after a handover — or a failed reconnection): remove, but only when this session still owns the avatar (a per-player owner map), so a late leave of a replaced socket cannot remove the avatar a newer tab took over; skip the position write when a handover moved the player (presence now in another room, or `handoverDone`).
3. Remove = `battles.forfeitIfActive(playerId, 'disconnect')` (§30.4.4 — a PvP battle is a forfeit; wild/trainer/league end with no rewards; a raid seat is vacated), `trades.cancelFor(playerId)`, `challenges.dropFor(playerId)`, `aoi.removeEntity(ps)` (which calls `view.remove` on every viewer), `state.players.delete(playerId)`, `client.view.dispose()`, `PresenceStore.leave(playerId, roomId)`, one `setPosition` write with the last authoritative pose.

**`onDispose()`** — `spawns.dispose()`, cancel clock timers, flush metrics. Rooms auto-dispose when empty (`autoDispose = true`) after Colyseus' default grace; a zone with zero players costs zero ticks.

### 30.2.3 Heightfield contract — it lives in `@ewa/content` (`00-spine.md` §3.11)

<!-- reconciled 2026-09-18: the verbatim block this section used to hold moved to the spine (a higher section may not define a content export); `water` was added there (roster-coverage A2). The decision stands: pure content function, one Float32Array for server and client -->
The render package cannot import content (eslint `ewa/render`: three only) and the server cannot import render. Both can import `@ewa/content`, so the walkable-surface function is the pure content export `buildHeightfield(zone)` / `getHeightfield(zoneId)` of spine §3.11, built from `ZoneDef.layoutSeed`; the client hands the object to render as a descriptor (data, not code), and the server samples the same arrays with `sampleHeight`, `isWalkable`, `isWater`, `nearestWalkable`, `playableBounds`. `validate.ts` writes every zone's `digest` into `dist/content-report.json` and the full fields into `dist/heightfields/<zoneId>.json`; `50-verification-budget.md` §50.4.2 rebuilds all 21 in Node and in a browser worker and asserts equal digests. The server and the client therefore agree on walkability to the sample. **Zone bounds for movement are `playableBounds(h)`** — the field shrunk by the 16 m scenery margin: town ±64, route ±104, story ±84 (spine §3.1 extents).

### 30.2.4 Movement validation (pure)

```ts
// packages/server/src/rooms/movement.ts — verbatim
import { MOVEMENT } from '@ewa/protocol';   // 20-client.md §20.4.5: the ONE constants table for prediction and validation (reconciled 2026-09-18)
export const WALK_SPEED = MOVEMENT.walkSpeed;   // 4.2 m/s
export const RUN_SPEED = MOVEMENT.runSpeed;     // 7.0 m/s
export const SPEED_TOLERANCE = 1.15; // +15 %
export const MAX_WALK_STEP = WALK_SPEED * SPEED_TOLERANCE;   // 4.83 m/s
export const MAX_RUN_STEP = RUN_SPEED * SPEED_TOLERANCE;     // 8.05 m/s
export const BIKE_SPEED = MOVEMENT.bikeSpeed;                 // 10.5 m/s — Phase D11
export const MAX_BIKE_STEP = BIKE_SPEED * SPEED_TOLERANCE;    // 12.075 m/s
export const BUDGET_MIN_MS = -100;   // an input may not spend more than 100 ms of time the server has not seen
export const BUDGET_MAX_MS = 250;    // idle time does not bank more than 250 ms

export type InputVerdict =
  | { readonly ok: true; readonly x: number; readonly z: number; readonly angle: number; readonly running: boolean; readonly budgetMs: number; readonly bike: boolean;   // bike: Phase D11, the bike cap applied
      readonly glide: GlidePlan | null }   // added 2026-10-21 (followers, spine §3.18): the glide still in flight after this input
  | { readonly ok: false; readonly reason: 'staleSeq' | 'dtBudget' | 'speed' | 'unwalkable' | 'bounds' | 'inBattle'; readonly budgetMs: number };

export function validateInput(
  prev: { readonly x: number; readonly z: number; readonly lastSeq: number; readonly budgetMs: number; readonly inBattle: boolean; readonly canSurf?: boolean;   // canSurf = inventory['HM Surf'] > 0 (§30.3)
    readonly closedGates?: readonly RectSolid[];         // Phase A
    readonly clearedObstacles?: ReadonlySet<string>;     // Phase D10: this zone's obstacle ids the player cleared
    readonly canBike?: boolean;                          // Phase D11: inventory.bike > 0 && the start is outdoors (interiorAt === null)
    readonly canGlide?: boolean; readonly glide?: GlidePlan | null; readonly reach?: Uint8Array },   // added 2026-10-21 (followers): a Flying lead outdoors (or a glide in flight), the plan in flight, content `reachFromSpawn`
  input: z.infer<typeof InputMsg>,            // { seq, x, z, angle, running, dtMs }
  h: Heightfield,
): InputVerdict;
```

Rules, in this order (first failure wins):

1. `seq <= prev.lastSeq` → `staleSeq` (replay or reorder; dropped silently — no snap, no error, the ack will carry the real `seq`).
2. `prev.inBattle` → `inBattle` (position is frozen during a battle; see §30.4.1).
3. `budget = prev.budgetMs - dtMs`; if `budget < BUDGET_MIN_MS` → `dtBudget`. The tick adds its periods × `TICK_MS` (normally `TICK_MS`; amended 2026-12-10, N1) to every client's budget and clamps at `BUDGET_MAX_MS`, so the sum of accepted `dtMs` can never exceed real elapsed time by more than 100 ms. This is what closes the "send dt = 100 at 30 Hz" speed hack.
4. `dist = hypot(x - prev.x, z - prev.z)`; `cap = (bike ? MAX_BIKE_STEP : running ? MAX_RUN_STEP : MAX_WALK_STEP) * dtMs / 1000` where `bike = input.bike === true && prev.canBike` (Phase D11: an unearned flag is checked against run / walk); `dist > cap + 0.02` → `speed` (0.02 m absorbs float32 quantisation on the wire). <!-- amended 2026-12-20: Ewa Utopia's riding and trails --> Ewa Utopia (spine §3.22): `ride = input.ride === true && prev.canRide` (a `wild` zone, a rideable lead, outdoors) takes the bike cap over any land and wins over `bike`; with `prev.trail` set (a zone with trails) the bike cap applies only when `segmentOnTrail(trail, prev, new)`, otherwise a bike input takes the run cap; `canSurf` and gliding are off for a ridden segment too.
5. Outside the bounds of §30.2.3 → `bounds`. (Checked before walkability: the 16 m margin is `walkable = 0`, so with the opposite order `bounds` could never be observed and `movement.test.ts`'s `bounds` case could not pass; the accept set is identical — amended 2026-09-25, server IMPLEMENTATION-NOTES S3.)
6. Not standable → `unwalkable`, where standable = `!inClosedGate && (isWalkable(h, x, z) || clearedObstacles.has(obstacleAt(h, x, z)) || (canSurf && isWater(h, x, z) && !isLava))` with `canSurf = prev.canSurf && !bike` (Phase D10: a cleared obstacle's stamped samples, content `obstacleAt`; Phase D11: a ridden segment never touches open water) <!-- amended 2026-10-06: Phase D8–D11 world systems -->. Additionally the segment `prev → new` is sampled every 0.25 m; any sample that is not standable → `unwalkable` (no tunnelling through a 0.5 m wall in one 8 cm step is possible at these caps, but the check costs nothing).
6a. <!-- added 2026-10-21: followers with field powers (spine §3.18) --> The glide, between 5 and 6, only with `canGlide` (never on the bike): an input carrying `glide { x, z, dx, dz }` whose take-off lies within this message's reach of the accepted position is a take-off (unless it names the plan in flight): refused `unwalkable` while another glide flies, `speed` when prev → take-off → new exceeds the cap, `unwalkable` when the take-off or the segment to it is not standable or content's `planGlide` (over this player's own `standable`, from `reach`) answers null; a take-off point beyond reach is the last window of a glide that already landed and is ignored. With a plan (new or in flight): the new position on its line (off it by at most `GLIDE.laneM` 0.3 m, between the take-off and the landing, never back behind where the player was) is `ok`, and the plan is kept until a position at the landing on standable ground ends it (`glide: null`); a position off the line is checked by rule 6 as an ordinary step (standable ground ends the glide; a cliff face is `unwalkable`).
7. Otherwise `ok`; `angle` is wrapped into `[-π, π)`; `budgetMs = budget`. Rejections other than `staleSeq` also advance `userData.lastSeq` (a rejected seq cannot be replayed).

Application (`ZoneRoom.onInput`): on `ok`, write `ps.x/z/angle/running`, `ps.moving = dist > 0.001`, `ps.seq = input.seq`, `userData.lastSeq = seq`; Phase D8 / D11: `ps.surfing = water && !walkable` at the new pose and `ps.biking = verdict.bike`, each written only on change. `userData.clearedObstacles` is derived from the flags at join and recomputed by `applyFlags` when an `obstacle:` flag arrives. On any failure other than `staleSeq`, the server does **not** move the avatar and sets `ps.seq = input.seq` anyway — the client's reconciler (`20-client.md`) sees a `seq` acknowledged against an unchanged authoritative `x/z` and snaps to it. That single mechanism is the "ack with authoritative pose"; there is no separate correction message. `speed`, `unwalkable` and `bounds` rejections increment `metrics.rejectedInputs[reason]`; 30 rejections within 10 s from one client → `client.leave(4003)` and an `audit_log` row `movement.kick`.

`Room.input`/`defineInput` (Colyseus' built-in input buffer) is **not** used in v1: the message path above is validated by zod and by `validateInput`, and prediction runs against the `seq` echo. `setFixedTimestep` is likewise not used — 20 Hz `setTimestep` with the budget rule above is sufficient for a turn-based game whose only real-time element is walking.

### 30.2.5 AOI — `StateView` per client (the spine's §4.2 rule, implemented)

Cell size **32 units**, neighbourhood **3×3** (the spine fixes these; the earlier 24 m / 5×5 proposal is superseded).

```ts
// packages/server/src/rooms/aoi.ts — verbatim. No Colyseus import: `Viewer` is structural.
export const AOI_CELL = 32;
export interface Viewer { add(e: object): void; remove(e: object): void }
export interface AoiEntity { readonly id: string; x: number; z: number }
export type Cell = readonly [number, number];
export function cellOf(x: number, z: number): Cell;             // [Math.floor(x / AOI_CELL), Math.floor(z / AOI_CELL)]
export function neighbours(c: Cell): readonly Cell[];           // the 9 cells, sorted row-major

export class AoiGrid<E extends AoiEntity> {
  /** Entity moved or was created: updates its cell; returns the viewers whose 3x3 it entered/left. */
  place(e: E): { readonly entered: readonly string[]; readonly left: readonly string[] };   // viewer ids
  removeEntity(e: E): readonly string[];                        // viewers that could see it
  /** Viewer moved: returns entities newly inside / no longer inside its 3x3. */
  moveViewer(viewerId: string, from: Cell | null, to: Cell): { readonly show: readonly E[]; readonly hide: readonly E[] };
  removeViewer(viewerId: string): void;
  entitiesNear(c: Cell): readonly E[];                          // 3x3 union, for interact/engage range checks
  readonly stats: { cells: number; entities: number; viewers: number };
}
```

Tick order for AOI (after movement, before spawns):

1. For each client with an accepted move this tick: `to = cellOf(ps.x, ps.z)`; if `to` differs from `userData.cell`: `{ show, hide } = aoi.moveViewer(playerId, from, to)`; `for e of show: client.view.add(e)`; `for e of hide: client.view.remove(e)`; `userData.cell = to`. Own `PlayerState` is never removed (it was added in `onJoin` and `moveViewer` excludes the viewer's own entity).
2. For each entity (player or spawn) whose cell changed: `{ entered, left } = aoi.place(e)`; the corresponding clients' views get `add`/`remove`.
3. New spawn: `state.spawns.set(id, spawn)` **first** (`@colyseus/schema` 5.0.32 `StateView.add` throws on an instance not attached to the state; the `@view()` tag keeps it invisible to everyone until added), then `aoi.place(spawn)` and `view.add` on every viewer returned. Despawn: `view.remove` on every viewer from `aoi.removeEntity(spawn)`, then `state.spawns.delete(id)`. <!-- amended 2026-09-25: the draft ordered set after add, which throws — server IMPLEMENTATION-NOTES R8 -->

Only `players` and `spawns` are `@view()`-tagged; `battles`, `raid`, `tick`, `timeOfDay`, `weather`, `harvestState` broadcast to all. A client therefore receives per tick: its own row, ≤ N₉ player rows and ≤ S₉ spawn rows where N₉/S₉ are the 3×3 populations, plus the small broadcast set. The netcode harness (§30.10.3) asserts this shape. A changed row is encoded once per patch and copied to every view that sees it (`rooms/viewPatches.ts`, the library's own bytes; 2026-12-24).

### 30.2.6 Capacity and sharding

`maxClients = ZONE_CAPACITY` (200). Join flow, in the REST layer's `POST /zone/enter { zoneId }` (spine §4.7; the client calls it before every first Colyseus join and after a reload, using `GET /me`.presence.zoneId; it answers 403 `gated` when the zone's `gate` badge is missing, 409 `wrongZone` unless `zoneId` is the player's persisted `zone_id` or live presence zone, and — during a battle — a seat in the battle's own room for that zone, 409 `inBattle` for any other): <!-- reconciled 2026-09-18: OQ 3 — both the route and the `presence` field exist --> <!-- amended 2026-09-25: wrongZone, battle-room seat and join tickets — server IMPLEMENTATION-NOTES R2, P3 -->

**A tab left open over a release** <!-- added 2026-12-25 -->. `build` in the request is the name of the page's entry script (which changes with every release). A client that sends it finds out for itself: 20 s and 3 min after entering the world it asks for `/` and compares the entry script; another one shows a line with *Reload* and *Later*, once a tab, never in a battle, never forced. A request without `build` comes from a tab older than this: in production the seat carries `oldTab`, and the room sends it one info toast 8 s after the join.

**Join tickets.** Colyseus mounts `POST /matchmake/{joinOrCreate,create,join,joinById,reconnect}/:roomName` on every server, guarded only by the room's static `onAuth` (default `true`; header). Every seat the server reserves therefore carries `ticket` — a per-process random secret — in its join options; `ZoneRoom.onCreate` and `onAuth` refuse options without it (`ServerError(403, 'noTicket')`). Seat options never reach the client (`ISeatReservation` carries none), so `/zone/enter` and the handover are the only ways into a zone room. Without the ticket and `wrongZone`, a client could create shards at will or join any ungated zone and be placed at its spawn (onJoin step 3) — fast travel around the gate graph.

The three steps run one caller at a time per zone (`takeZoneSeat`), and a seat that is gone by the time it is reserved is looked for again, twice. <!-- amended 2026-12-24 -->

1. `rooms = await matchMaker.query({ name: 'zone', metadata: { zoneId } })` (typed `query<ZoneRoom>`), filtered `clients < maxClients && !locked`, sorted by `metadata.shard` ascending.
2. On `/zone/enter`, the room holding most of the player's friends goes first (amended 2026-12-24). Pick the first; if none, `await matchMaker.createRoom('zone', { zoneId, shard: (max existing shard) + 1, ticket })`.
3. `return { seat: await matchMaker.reserveSeatFor(room, { zoneId, shard, ticket }, /* authData */ null) }` → the `ISeatReservation` handed to the client as the spine's `SeatReservation` (`{ name, sessionId, roomId, publicAddress?, processId? }`), which it passes to `consumeSeatReservation` unchanged. With `authData` null the instance `onAuth` runs again when the seat is consumed, with `context.token` = the SDK's `_authToken` query parameter.

A shard is a full, independent instance of the zone (own spawns, own raid). Players on different shards of the same zone do not see each other; friends see `presence.roomId`. Without friends online shard 0 is preferred for every join, so shards ≥ 1 drain and auto-dispose as population falls. Guild/party co-location is a follow-up (cut deliberately, see end).

**The door (2026-12-24, `rooms/door.ts`).** `MAX_PLAYERS` (0 = none, the default; 150 on the live server) caps the players in the world, arenas, dreams and dens included. Only `POST /zone/enter` asks, before it reads the database; a crossing, fast travel or an arena never does. In order: whoever is in already and admins get in at once; whoever was in less than 5 minutes ago gets in over the cap if need be, their place held for 40 s (2 minutes after a restart); everybody else stands in line, first come first served, while there is room. Together they go in at 3 a second (8 at once after a pause), so a restart does not bring everybody back in one second. A caller who has to wait gets 503 `worldFull { returning, ahead, waiting, etaS, pollS }` (protocol `WorldFullErr`) and asks again after `pollS`; the line is one place per account, kept by asking, given up after 150 s of silence, and somebody silent for 70 s is passed without losing it. `etaS` comes from the places that really came free in the last 15 minutes and is null while fewer than three did. The guard: past 85 % of the one thread in use, or a longest pause of 250 ms each second (both smoothed over about ten seconds), nobody new gets in, below 70 % and 120 ms they do again; whoever was in is not touched. `DATA_DIR/door.json` (every 10 s and at the stop) carries who was in and who waited over a restart of up to 15 minutes. One door per process.

### 30.2.7 Handover — zero visible hitch

Links are `zone.links[dir]`. The link edge is the **playable** boundary on that side (`playableBounds(h)`, spine §3.11) — the field boundary sits inside the 16 m unwalkable margin and is unreachable; the trigger line is **6 m** inside the playable edge, and a fresh arrival has a 3 s trigger cooldown. Link directions: `n = −z`, `s = +z`, `e = +x`, `w = −x`. <!-- amended 2026-09-25: server IMPLEMENTATION-NOTES R6, R7 -->

Source room, in `tick`, for each player not in a battle/trade whose accepted position crosses a trigger line for direction `d` and who has no pending handover:

1. `dest = zone.links[d]`; if `DEST.gate` is a badge the player lacks (checked against a badge set cached in `userData` at join and refreshed by `progressionDelta`): send `toast { level: 'warn', text: 'The way is barred. Badge required: <name>' }`, and push the player back 1.0 m along `−d` (authoritative pose changes; the `seq` echo snaps the client). No handover.
2. Otherwise reserve: `room = await pickZoneRoom(dest)` (§30.2.6 steps 1–2, on the destination's shard 0 by preference); `seat = await matchMaker.reserveSeatFor(room, { zoneId: dest, handover: { fromRoomId: this.roomId, x: x', z: z' } }, null)`, where `(x', z')` is the entry point on the destination's opposite edge: same lateral coordinate, 6.5 m inside the destination's playable edge, snapped to `nearestWalkable`.
3. `presence.setex(`ewa:handover:${playerId}`, JSON.stringify({ fromRoomId: this.roomId, toRoomId: seat.roomId, sessionId: seat.sessionId, x: x', z: z', at: clock() }), 10)`.
4. `client.send('handover', { roomId: seat.roomId, seat, zoneId: dest, x: x', z: z' })`. `seat` is the whole `ISeatReservation` object — the spine's `SeatReservation` type (§4.4) — because `consumeSeatReservation` needs `name`, `sessionId`, `roomId`, and on multi-process `publicAddress`/`processId`. <!-- reconciled 2026-09-18: OQ 1 — the spine field was widened from string to SeatReservation; no JSON encoding -->
5. Mark `userData.handover = { toRoomId, sentAt }`; the avatar keeps ticking in the source (inputs still accepted for ≤ 5 s so the walk animation continues across the line).

Client (`20-client.md` §20.3.4): `destRoom = await sdk.consumeSeatReservation(seat)`; wait for the first `onStateChange`; send `handoverAck { roomId, seat: seat.sessionId }` to the **destination**; keep the source room open until the destination's state has arrived. The source closes the client with 4002 (`CLOSE_CODES.handoverComplete`) once the destination confirms; a client-side `sourceRoom.leave(true)` closes with 4000 (the SDK sends `LEAVE_ROOM`, the server closes consented), so the server never trusts the code alone (`userData.handoverDone`, presence).

Destination room, `onJoin` with `options.handover`: validates `presence.get('ewa:handover:<playerId>')` — must exist, `toRoomId === this.roomId`, `fromRoomId === options.handover.fromRoomId`, `sessionId === client.sessionId`. Any mismatch → `ServerError(403, 'badHandover')` (a forged handover option cannot teleport). On `handoverAck` from that client: `repos.players.setPosition(tx, playerId, dest, x', z', angle)` — **the one authoritative position write of a crossing**, then `presence.publish(`ewa:handover:done:${fromRoomId}`, { playerId })`, then `presence.del` the key.

Source room, on `ewa:handover:done` for a player it still holds, or 5 s after sending `handover` if nothing arrived: `onLeave`-style removal without a position write (removal code 4002 path). If the destination never confirms and the client is still connected to the source after 5 s, the source clears `userData.handover`, pushes the player 1.0 m back inside and lets them try again; the reservation expires by itself (Colyseus default seat reservation 15 s).

Invariant: at every instant the player exists in at least one room's `state.players` until the source removes them, and never in two rooms for more than 5 s. The position row is written exactly once per crossing, by the destination. Legacy fade-to-black (`sanitizeMapPosition` + full reload) does not exist here.

### 30.2.8 `tick(dtMs)` — verbatim order

```
1. state.tick += the 50 ms periods this run stands for (1; more after a stall — amended 2026-12-10, N1); state.timeOfDay = (clock() % DAY_LENGTH_MS) / DAY_LENGTH_MS
1a'. honor shapes the world (added 2026-10-20): once a minute, state.shadow = shadowLevel(world_honor of (season, zone)) (written only when it differs)
1b. Phase D7 weather: when weatherBucket(now) changed, state.weather = weatherAt(SERVER_SEED, zone, now) (written only when it differs;
   env WORLD_WEATHER 'off' keeps 'none' — testEnv defaults to 'off' so room tests stay clock-independent)
2. for each client: userData.budgetMs = min(BUDGET_MAX_MS, budgetMs + dtMs)   (dtMs = the run's periods × TICK_MS; amended 2026-12-10, N1)
   (inputs are applied when they arrive, in onMessage('input'); the tick only refills budget)
3. emote timers: any PlayerState with emote !== 0 whose emoteSetAt + 2000 <= now → emote = 0
4. AOI pass (§30.2.5 steps 1–2)
5. spawns.tick(now, state.timeOfDay, playerPositions) → { spawned, despawned, freed } → AOI step 3, state.spawns writes
6. handover triggers (§30.2.7)
7. battles.tick(now) — deadlines, auto-actions, resolution, persistence (§30.4.3); raid.tick(now)
8. trades.tick(now) — 120 s inactivity cancel
9. challenges.sweep(now) — 45 s TTL
10. metrics.tickMs = measured; if tickMs > 40 for 3 consecutive ticks → log warn 'tick overrun'
```

Step 7 may `await` (one DB transaction per resolved turn). The tick callback is `async`; Colyseus' `setTimestep` does not await it, so `battles.tick` must never resolve the same battle twice — `BattleSession.resolving: boolean` guards it, and a turn whose transaction is in flight when the next tick arrives is simply skipped that tick.

---

## §30.3 SPAWN DIRECTOR (server-owned wild spawns)

```ts
// packages/server/src/rooms/spawnDirector.ts — verbatim; pure, no Colyseus, no Date
export interface SpawnRecord {
  readonly id: string;              // `${zoneId}:${counter}` — counter is per-director, monotonic
  readonly speciesId: string; readonly level: number; readonly isAlpha: boolean;   // variantKey removed 2026-12-11 (coat variants retired)
  readonly isShiny?: boolean;       // Phase D4: shinyFromDraw(alpha draw) — the low 9 bits of the alpha draw's u32 are 0 (1/512); no extra draw
  readonly ability: string;         // species.abilities[rng.int(abilities.length)] — one draw at spawn (spine §3.2, roster-coverage A3)
  readonly medium: 'land' | 'water';// EncounterSlot.medium ?? 'land'
  readonly x: number; readonly z: number;
  readonly bornAt: number;          // ms
  engagedBy: string | null;         // player uuid
  engagedAt: number | null;
  despawnAt: number;                // ms; extended by engagement
}
import { ROUTE_TUNING, TOWN_SPAWN_TUNING, STORY_TUNING, type SpawnTuning } from '@ewa/content';   // spine §3.2 — reconciled 2026-09-18: tunings are content data, one copy
/** Tuning by zone: route → ROUTE_TUNING; the 3 towns with a table (saltmourn · skyrend · solenne) → TOWN_SPAWN_TUNING; story → STORY_TUNING; a zone with encounterTable null runs no director. */
export function tuningFor(zone: ZoneDef): SpawnTuning | null;

export interface LiveOpsMods { readonly alphaBonus: number; readonly swarmSpecies: readonly string[]; readonly swarmWeightBoost: number; readonly featuredSpecies?: readonly string[] }   // featuredSpecies: §30.9.2 per-species +0.01 alpha, added to the same draw (variantBonus / variantPool removed 2026-12-11)
export interface SpawnTickResult { readonly spawned: readonly SpawnRecord[]; readonly despawned: readonly string[]; readonly freed: readonly string[] }   // freed: engagements stalled past engagedTimeoutMs

export class SpawnDirector {
  constructor(zone: ZoneDef, table: EncounterTable | null, rng: Rng, h: Heightfield, tuning: SpawnTuning, content: ContentIndex);
  setLiveOps(m: LiveOpsMods): void;                                      // re-read from §30.9 at each rollover
  tick(now: number, timeOfDay: number, players: readonly { readonly x: number; readonly z: number }[]): SpawnTickResult;   // players: the ≥ 10 m clearance rule needs their positions (amended 2026-09-25, server IMPLEMENTATION-NOTES W2)
  engage(spawnId: string, playerId: string, now: number): 'ok' | 'notFound' | 'engaged' | 'tooFar';
  release(spawnId: string, outcome: 'caught' | 'ko' | 'fled' | 'timeout' | 'playerLeft', now: number): void;  // despawns for caught/ko/fled/timeout; frees for playerLeft
  get(spawnId: string): SpawnRecord | null;
  readonly all: readonly SpawnRecord[];
}
```

Rules:

- **Day/night.** `timeOfDay` in `[0.25, 0.75)` is day, else night (dawn at 06:00, dusk at 18:00 of the 48-minute day). A roll considers slots whose `timeOfDay` is `'any'` or matches. A spawn born in the day is not despawned at dusk; it lives out `lifetimeMs`.
- **Roll.** Weight-proportional pick over eligible slots (weights multiplied by `swarmWeightBoost` for `swarmSpecies`, and by `WEATHER_TYPE_BOOST` for the player's real weather's types, §30.4.3a); `level = levelMin + rng.int(levelMax - levelMin + 1)`. One `rng.pick`-equivalent draw for the slot, one for the level.
- **Alpha.** `rng.next() < ALPHA_CHANCE + alphaBonus` where `ALPHA_CHANCE = 0.02` (content §3.2) — **not** 1/120: the content constant is the source of truth and 1/120 (0.0083) is the legacy value this replaces. A slot with `tier: 'alpha'` forces `isAlpha = true`. One draw.
- **Shiny (Phase D4).** No draw of its own: `isShiny = (u * 2^32) mod 512 === 0` where `u` is the alpha draw (`next()` is `u32 / 2^32`, exact), so P = 1/512 exactly, independent of the alpha threshold (which reads the high bits) to within 2^-23, and every seeded spawn sequence is byte-identical to pre-D4 (`shiny.test.ts` pins the digest). `SpawnState.isShiny` mirrors it; `startWild` projects it (`CreatureInstance.isShiny`); the catch persists it (`creature_instances.is_shiny`) and `markCaught(…, isShiny)` sets `dex_entries.shiny_caught`. Statics, trainers and raid bosses are never shiny.
- **Retired coat draw** <!-- amended 2026-12-11: coat variants retired -->. The coat variants left the game; the director still takes their draws and throws them away (`rng.next() < RETIRED_COAT_DRAW_CHANCE` (0.03), then one more draw on a hit), so every seeded spawn sequence on a day without an event is unchanged. The event and featured-species variant bonuses are gone, so an event day's stream differs from before.
- **Position.** Up to 8 attempts: `x = originX + 1 + rng.next() * (size - 2)`, same for `z`, accepted if (`medium === 'water' ? isWater : isWalkable`) and ≥ 6 m from every other spawn and ≥ 10 m from every player. Failure → no spawn this tick. (The 16 m margin is `walkable = 0`, so spawns never land in scenery.)
- **Cadence.** When `all.length < targetCount` and `now >= nextSpawnAt`: spawn one, `nextSpawnAt = now + respawnMinMs + rng.int(respawnMaxMs - respawnMinMs + 1)`. At most one spawn per tick. Until the director first reaches `targetCount` the delay is not waited (one spawn per tick, so a fresh room is populated in < 1 s); the delay draw is consumed either way, so seeded sequences are unchanged (amended 2026-09-25, server IMPLEMENTATION-NOTES W1).
- **Footprints.** Position acceptance uses the heightfield only; it cannot see building/prop footprints (spine §3.11 open gap), so until recommendation R1 lands a spawn can be placed inside a footprint the client's collider blocks.
- **Despawn.** `now >= despawnAt` with `engagedBy === null`; engagement sets `despawnAt = max(despawnAt, now + engagedTimeoutMs)` so a 90 s stall (client vanished mid-fight) releases the creature for everyone. `SpawnState.despawnAtTick` mirrors `despawnAt` as a tick count so clients can fade it.
- **Engage.** `engageSpawn { spawnId }` from a client: requires no active battle, the spawn present in `aoi.entitiesNear(userData.cell)` (an out-of-AOI id → `notFound`), distance ≤ 3.0 m (`tooFar` → `error { code: 'notAllowed', detail: 'tooFar' }`), `engagedBy === null` (`engaged` → `busy`), and for a `medium: 'water'` spawn the player's own position on a `water` sample (`isWater(h, ps.x, ps.z)`; otherwise `notAllowed 'needSurf'` — standing on water requires the HM Surf key item, which the client checks before allowing the step onto a water-only sample and the server checks on `input`: a water-only sample is walkable for a player only when `inventory['HM Surf'] > 0`). Two players who send `engageSpawn` in the same tick for the same spawn: the first message processed wins; the second gets `error { code: 'busy' }`. Success → `SpawnState.engagedBy = playerId` (broadcast through AOI so others see it claimed) and `BattleCoordinator.startWild(...)` (§30.4.4).

The director's rng is `worldRng.fork()`; the sequence of spawns for a given `(SERVER_SEED, zoneId, shard, bootMs)` is reproducible in a test by driving `tick` with synthetic `now` values.

**Fishing** (Phase D9) <!-- amended 2026-10-06: Phase D8–D11 world systems --> — `fish { angle }`: refused while battling / trading / in a raid (`busy`); without `old_rod` (`noRod`); inside a hall or with no open-water (non-lava) sample within `FISH_REACH_M` = 2.5 m of the player's **accepted** position along `angle`, sampled every 0.5 m (`noWater`; a boardwalk sample counts — fishing from a pier); a refusal is an info toast plus `error { code: 'notAllowed', detail }`. Otherwise `rollFishing(table, fishRng, content, timeOfDay, waterPoint, id, now, liveOps)` picks one of the table's `water` slots eligible at this time of day with the spawn draws (slot, level, alpha + shiny from one draw, variant, ability; swarm and event bonuses apply) — none → `nothingBites` — and `startWild` runs it at the player like an engaged spawn (`ud.battleId = 'pending'` first). The bite never enters a director's population (`${zoneId}:fish:<n>`; the battle end's release of an unknown id is a no-op). `fishRng` is `createRng(`${seed}:${zoneId}:${shard}:${bootMs}:fish`)`, its own stream, so no fork of `worldRng` shifts.

**Tall grass and surfing** <!-- amended 2026-10-20: old-game encounters, the user's call -->: with `WILD_ENCOUNTERS = 'grass'` (the default) no creature stands in the overworld: `spawnPass` returns at once (the director is still built, for the live-ops mods `rollWild` reads) and `state.spawns` stays empty. Instead every accepted move (§30.2.4) of a player who is not battling, trading, crossing or in a raid, outside a hall, rolls once on the room's `wildRng` (`createRng(`${seed}:${zoneId}:${shard}:${bootMs}:wild`)`, its own stream) when the new position is inside a tall-grass ellipse of `zonePlan(zoneId).grassPatches` (the patches render grows the grass in; a zone with `encounterTable` null has none: medium `land`, `GRASS_RATE_PER_M` 0.07) or on open water (`PlayerState.surfing`: medium `water`, `SURF_RATE_PER_M` 0.035): the chance for `d` metres is `1 − (1 − rate)^d`, doubled by a lure. `ENCOUNTER_GRACE_M` (3 m) of such ground is walked first after joining and after every battle; `ENCOUNTER_REFUSED_GRACE_M` (12 m) after a refused start. A hit calls `rollWild(table, medium, …)` (the fishing roll with the medium as a parameter: `rollFishing` is `rollWild(…, 'water', …)` draw for draw), sets `ud.battleId = 'pending'` and starts the battle at the player like an engaged spawn (`${zoneId}:wild:<n>`, never in a director's population) unless the party has no usable creature (no battle, silently) or a repel is on and the creature is below the lead's level. Code: `rooms/encounters.ts`, `ZoneRoom.wildStep`.

**The first battles <!-- added 2026-12-24 -->.** Until an account has won or caught `GENTLE_WINS` (3) times (`history.winsUpTo` at the join, counted up at each end), a tall-grass encounter is `gentleWild` (`game/kindEncounter.ts`) of the roll: one of the table's own land slots at this hour, never an alpha, that has no super-effective attack on the lead, takes every attack the lead knows in full and knows no stalling move; at `levelMin` until the first win, at most one over it for the next two. It draws from its own stream (`kindRng`), so the grass of others does not change. No ghost, roamer or nemesis steps out before that. A lost or fled battle does not count.

**Trainer sight** <!-- amended 2026-10-20: old-game trainer battles are not optional, the user's call -->: with `TRAINER_SIGHT = 'on'` (the default), after each accepted move (before the grass roll) the nearest trainer of the zone or its halls within `SIGHT_M` (6 m) that the player has not beaten (`trainer:<id>:beaten` absent; a story trainer only while §30.4.8 rule 6 names it) and whose line to the player is clear (every 0.5 m sample walkable or water, outside every gate still shut for the player; a hall's trainers see only inside their hall) holds the player: `ud.spotted` is set, movement is refused like `inBattle`, and once the party read finds a usable creature the room sends `trainerSpotted { trainerId }` (none → the hold drops and sight is quiet for `SPOT_QUIET_MS`, 10 s). While held, only `interact { kind: 'npc', targetId: <that trainer> }` is accepted (anything else: `busy`, detail `spotted`), from any distance; it runs the trainer's beat battle (rule 6, `storyBeat start` first) or its plain fight. The client sends it after the trainer's lines; after `SPOT_TIMEOUT_MS` (45 s) without it the room starts the fight itself. A failed start drops the hold and quiets sight for `SPOT_QUIET_MS`.

---

### 30.3.9 Ewa Utopia's roaming creatures <!-- added 2026-12-19: Ewa Utopia, M2 -->

A `wild` zone (00-spine.md §3.22) has no `SpawnDirector` and never rolls the grass: its `WildDirector`
(`rooms/wildDirector.ts`, pure, its own seed `…:roamers`) keeps creatures round the trainers, from Utopia's one table
`enc_ewa_utopia` (content `data/utopia.ts`, kept out of `ENCOUNTER_TABLES`), slot by region.

- **Spawning**: every 350 ms, round the trainer with the fewest creatures within 80 m (if fewer than 22, the zone below
  260): a point 16..60 m out, never within 14 m of anyone, on ground (water for a `water` slot, never lava), the slot
  drawn from the region there by weight, by time of day, by the region's weather (`weather` slots), and a landmark's
  secret slots only within its radius (they win half the draws there). A shy or docile lead brings a herd of 2..4 with
  chance 0.35. Alpha 2 %; an alpha in a `high` or `top` region is a region giant half the time (tier `overlevel`).
- **Leaving**: 9 minutes after birth, or 15 s beyond 150 m of every trainer, unless engaged; a stalled engagement frees
  after 90 s.
- **Brains** at 5 Hz within 130 m of a trainer: wander round home (4..22 m), graze, sleep through their off half of the
  day (`nocturnal`: Ghost, Dark or a night slot), herd behind the leader, hunt prey of their food chain within 18 m (a
  caught prey is taken with chance 0.3). A trainer is noticed within the temperament's sight (shy 17, aggressive 15,
  curious 13, territorial 12, docile 6 m) inside a ±1.2 rad cone, or within 4 m all round; sneaking halves both, a
  sleeper wakes within 3 m. Then: `aggressive` (and `territorial` within 14 m of home) alert 0.9 s and charge at its run
  speed (`roamSpeeds`, under a trainer's 7 m/s), giving up past 30 m, after 12 s or 22 m from home; contact within 1.8 m
  engages it for that trainer and the room starts the battle. `shy` flee 5 s, `curious` come within 4.5 m and look for
  10 s, `docile` step aside within 3 m. Busy trainers (battle, trade, crossing, spotted) are neither charged nor
  spawned round. After a charge or a flight it ignores that trainer for 9 s (18 s after a battle they fled).
  **A herd hears its own** <!-- added 2026-12-24: wildlife -->: when one of a shy or docile herd takes fright, those of it within 22 m that
  wander or graze look up at the same trainer, each 0.17 s after the last, and run with it.
- **Sync**: `SpawnState` gains `heading`, `mode` (`WILD_MODES`), `tier` (`WILD_TIERS`), `levelRoll` and `herd` (appended;
  zero on other spawns). A move patches x / z / heading / mode and re-places the spawn in the AOI grid.
- **Levels**: a roamer's `level` field is its level at eight badges; each trainer meets it at
  `utopiaLevel(tier, levelRoll, badges, champion)` (bands under the catch cap `utopiaCatchCap`: 35 at four badges, +5 a
  badge to 55, the Champion 100; overlevel 62..70 fixed). `engageSpawn` (3.2 m) and a charge both start
  `battles.startWild` with that level; the battle's weather is the region's.
- **Weather** per region (`regionWeatherAt`): one draw per 6-minute bucket per region from its weights.

### 30.3.10 Sneaking and the thrown orb (Ewa Utopia) <!-- added 2026-12-19: Ewa Utopia, M3 -->

- **Sneak**: `InputMsg.sneak` (the client creeps at 45 % of its speed, never running or riding); the room keeps the
  last accepted input's flag and roamers notice a sneaking trainer at half their sight and hearing distances.
- **`throwOrb { orb, yaw, pitch }`** <!-- amended 2026-12-20: the aimed throw --> (one a second; a trainer throws at
  most once per 1.2 s, never mounted, flying or in a battle). The trainer aims; the room walks the shared arc (protocol
  `orbHit`: `ORB_ARC` 19 m/s, gravity 14, from 1.4 m over their feet, 1/60 s steps, 2.4 s at most) over the heightfield
  and the free roamers within 40 m (`judgeThrow`: each a capsule from its species height, `orbBody`, widened by the
  0.55 m aim assist). **A miss** (the ground, or nothing): one transaction spends the orb (audit `utopia.throw`), the
  free roamers within 6 m of where it lands are startled. **A struck roamer** above the trainer's catch cap
  (`utopiaCatchCap`) bounces it off: nothing spent, the roamer reacts. Otherwise the roamer is held
  (`engagedBy = 'throw:<player>'`: clients keep drawing it), a creature is made at the trainer's level for it at the hp
  share it has now (a lead's strikes), and core's one catch step rolls it (`rollThrow`: a one-turn wild battle whose
  only act is the throw, `catchBonus` = the awareness bonus, content `throwAwareness`: asleep x2, unaware from behind
  x2.5, unaware from the front x1.5, alert x0.5; the alpha's halved rate stands). One transaction spends the orb, marks
  the species seen, and on a catch inserts the creature whole (party, else box), marks it caught, pays trainer exp and
  advances quests; an audit row either way. Every trainer within 96 m gets **`orbFlight`** (the thrower, the orb, the
  arc's start, heading, pitch and time, where it ended, the roamer, the outcome, the shakes); the thrower also gets
  `throwResult` (`caught` / `brokeFree` / `tooStrong` / `missed`, the shakes, the awareness, the level and cap, and on a
  catch the card: shiny, alpha, party or box, new in the Dex, orbs left), `inventoryDelta` and `progressionDelta`. The
  struck roamer stays held for `catchSequenceMs(t, shakes)` (the flight, `CATCH_BEATS` pull 750, drop 650, 850 a shown
  shake, end 1100 ms) so every client's sequence ends as it is let go: a caught one leaves, a free one breaks out and
  turns on the thrower (`startle`): the aggressive and territorial charge, the curious come close, the rest run. Core
  exports `catchOdds` (the four-shake chance from the same `catchValue`), only for the aim reticle's preview.
- **`leadStrike { spawnId }`** <!-- added 2026-12-20: weakening a roamer --> (2/s; one per trainer per 1.6 s, never
  mounted, flying or in a battle): within 12 m of a free roamer, the party's first standing creature (read fresh) attacks
  it. One core battle turn (`resolveStrike`: `createBattle` + `resolveTurn`, each side's plain move picked by
  `chooseNpcAction`): the roamer's hp share after (at least 1 hp: the open never knocks it out) goes to its record and
  `SpawnState.hp`; the lead's new hp is saved in one transaction (`inventoryDelta` updates it; a fainted lead hands the
  walk to the next). The shy run, the rest stand and fight (`fight` mode, facing the trainer, 10 s), and a struck roamer
  heals 1/60 of its hp a second while nobody fights it. A battle with it (a touch, a charge) starts from that hp. Every
  trainer within 96 m gets `leadStrike` (the trainer, the roamer, the lead's species, each side's blow: move, hp share
  dealt, crit, type factor, and both hp shares after).

### 30.3.11 Ewa Utopia's hunt, the Starlit Grove and the region weather <!-- added 2026-12-19: Ewa Utopia, M5 + M7 -->

- **Landmarks and star stones** (content `UTOPIA_LANDMARKS`, `UTOPIA_STAR_STONES`): once a second a trainer within
  `DISCOVER_M` 12 m of a landmark discovers it (`utopia:found:<id>`), within `STAR_TAKE_M` 2.5 m of a star stone takes it
  (`utopia:star:<n>`): story flags written once in a transaction that advances quests (the achievements Utopia
  Cartographer and Seven Stars read them), a `progressionDelta` with the flags and a toast. The last landmark also sets
  `utopia:cartographer`, the last star `utopia:wishgranted` (the server's flags: achievements pay money and items only).
- **The Starlit Grove** spawns round a trainer only once they hold `utopia:cartographer` (its rarest finals; the grove
  is open to walk in before, but asleep).
- **Region weather**: every weather bucket the room writes `ZoneState.regionWeather` (`<region>=<kind>` pairs); battles
  fight in the weather of the region they start in (§30.3.9).

### 30.3.12 A player in a cutscene <!-- added 2026-12-23: cutscenes -->

While `sceneState` is on, the room starts nothing on the player: no roamer charge, grass encounter, trainer sight, rival, challenge,
trade, invite or match; their orbs, strikes, updrafts, fast travel and raid joins are refused. Input is acknowledged without moving
them. Askers hear `busy` / `inScene`. Both match queues keep their place. A trainer who had spotted them waits, and `SPOT_TIMEOUT`
starts again at the end. It ends on `off`, a battle, leaving, a new client, or 180 s after the last accepted `on`; the same scene renews
once, and a player gets at most 10 minutes of it in 30. `PlayerState.inScene` tells the others.

### 30.3.13 A flight round the bells <!-- added 2026-12-24: the bells of Skyrend -->

`game/windRound.ts` (pure) judges a flight, `ZoneRoom` holds it (`ZoneUserData.round`). While one is on, `validateInput` takes `fly` in the town with three limits of its own: `flyCap`, `flyLimit` 74 m and `mayLand` (`reachFromSpawn`). `flightCap(f, dx, dz, now)` is the boost's speed (with the usual 15 %) for a step that goes with the server's wind, read a little wide (cosine 0.3) and up to `WIND_AHEAD_MS` 250 ms ahead, and for `WIND_GRACE_MS` 700 ms after the last accepted one that did; the cruising speed otherwise. An honest flier with 400 ms of lag is never refused; boosting against the wind costs more time than it wins (`wind-round.test`: over 42 routes, and on the fastest one). `flownStep` starts the clock and rings what the accepted segment passed.

A flier is not handed over at a zone's edge, not challenged, meets nothing, and walks no egg. The borrowed bird is written as `PlayerState.lead` for as long as the flight lasts. The end of a round writes the best and the flags in the room's own transactions, then sends `windRound { done }` with the board.

### 30.3.14 The ring anvil <!-- added 2026-12-25: the ring anvil -->

`rooms/ringForge.ts` (no Colyseus; the room hands in who, where and how to send) keeps one piece of iron per trainer, only in Cinderhold's room and only in memory. `ringForge { start }` within `useM` 3.5 m of the stand, by a trainer who is free, whose flags allow the job and whose team has somebody on its feet; every act after that within `leaveM` 5 m. Refusals: `notAllowed` with `noAnvil`, `ringFar`, `ringBusy`, `ringNotYet`, `ringNoLead` (each with a toast), `ringNone`, `ringCannot`. The iron goes when its trainer walks off, is drawn into something else or does nothing for 5 minutes (`end`). A connection that is gone for a moment (§30.2.2) keeps it; a second page of the same trainer ends it. `leave`, and any act without iron, is always answered with `end`. The last blow on a ring of one's own writes it (`orb_rings`, under the player's row lock), with the step of the story in the same transaction, before `made` goes out. The others near get `seen`. 10 messages a second, a row of its own in `LIMITS`: a lost blow would be a lie about the iron.

### 30.3.18 Bring the colour back <!-- added 2026-12-27: bring the colour back -->

`interact { kind: 'npc', targetId: 'colour:<zone>:<n>' | 'colour:<zone>:friend' }` → `ZoneRoom.onColour`: under the player's row lock the saved flags and Dex are judged (`game/recolour.ts` `judgeColour`), the steps written with `takeSteps`, and for the
one that stayed `grantCreature` (party, else box; audit `colour.friend`) in the same transaction. Refusals: `notFound`, `notAllowed` with `tooFar`, `colourList` or `colourMissing`. Quill's and Varn's steps go with their talk, as the towns' do.

### 30.3.17 The walk home <!-- added 2026-12-25: the walk home -->

`rooms/homeward.ts` (no Colyseus) keeps one lantern per trainer, only in Vesperveil's room and only in memory, and moves it every tick by the `x`, `z` and `angle` the room holds. `start` within `HOMEWARD.useM` 3.5 m of the hook, at night, with `home:asked`, once a UTC day; `ask` and `cord` within 3.5 m of that door, `ask` only while the candle burns and the lantern is within 6 m; `light` only with a lead of the types. Refusals: `notAllowed` with `noLantern`, `homeFar`, `homeBusy`, `homeNotYet`, `homeDay`, `homeAllIn`, `homeNone`, `homeDark`, `homeBehind`, `homeNoLight`, each with the room's own toast. A fight, a scene or fifteen minutes end it. While a connection is gone for a moment (§30.2.2) the lantern waits where it is; a second page of the same trainer ends the walk. `leave`, and anything asked without a lantern, is always answered with `end`. The walk and its step of the story are one transaction. Everybody else in the town gets `seen` when somebody's lantern is lit, dark or gone, never where it is going.

### 30.3.15 The night line <!-- added 2026-12-25: the night line -->

`rooms/nightLine.ts` (no Colyseus) keeps one reel per trainer, only in Stormrook's room and only in memory. `start` within `LINE.useM` 3.5 m of the drum with the flag `line:reel`; `tie` and `untie` within 3.5 m of that post. Refusals: `notAllowed` with `noPosts`, `lineFar`, `lineBusy`, `lineNotYet`, `lineCoil`, `lineSpan`, `lineShort` (each with a toast), `lineNone`, `lineTied`. The fifth lamp writes the line (`night_lines`, under the player's row lock), with the step of the story in the same transaction, before `whole` goes out. A connection that is gone for a moment (§30.2.2) keeps the reel; a second page of the same trainer ends it. `leave`, and any knot without a reel, is always answered with `end`. Everybody else in the town gets `seen` at every knot, and an empty one when the reel is wound up: on leaving, in a battle, a trade or a scene, or after 7 minutes without a knot.

## §30.4 BATTLE SUB-STATE

### 30.4.1 Session

```ts
// packages/server/src/rooms/battleSession.ts — verbatim
export interface Seat { readonly side: 0 | 1; readonly playerId: string | null; readonly sessionId: string | null } // null player = wild/NPC/league side
export interface BattleSession {
  readonly id: string;                       // uuid
  readonly format: BattleFormat;
  readonly zoneId: ZoneId;
  readonly seats: readonly [Seat, Seat];
  state: BattleState;                        // core; the ONLY copy of the truth
  readonly seed: RngState;                   // createBattle's seed snapshot, for battle_history.seed
  readonly actionsLog: [SideChoice, SideChoice][];   // one entry per resolved resolveTurn, for battle_history.actions (Phase D6: SideChoice)
  pending: [SideChoice, SideChoice];         // actions received for the CURRENT turn; Phase D6 doubles: one [pos0, pos1] pair per player side (NPC sides null)
  deadlineAt: number;                        // ms; 60 s after the turn opened (20 s for a replacement) — amended 2026-10-12: was 30 s
  resolving: boolean;
  readonly spawnId: string | null;           // wild: the SpawnRecord it consumes
  readonly npc: { readonly trainerId: string; readonly reward: number; readonly leagueId: string | null } | null;
  readonly beatId: string | null;            // §30.4.8: the story beat this battle completes on a side-0 win
  readonly staticSpecies: string | null;     // §30.4.6 `static`: the LegendaryStatic whose flag is set on win or catch; after the title one that is not in the player's dex as caught may be met again STATIC_RETURN_MS (a day) after the last win (content `staticReturns`, else notAllowed `staticRests`) <!-- amended 2026-12-24: the third hour -->
  readonly startedAt: number;
  readonly x: number; readonly z: number;    // where the arena dresses (BattleSummary)
}
export const TURN_DEADLINE_MS = 60_000;   // amended 2026-10-12: was 30_000
export const REPLACEMENT_DEADLINE_MS = 20_000;
```

The client shows the deadline as a turn timer (§20.5.6): `battleStart`, `battleEvents` (unless the battle ended) and `battleResync` carry `deadlineMs = max(0, deadlineAt − now)` as of sending; the client counts it down on its own clock, so no clock sync is needed. <!-- amended 2026-10-12: turn timer -->

While `userData.battleId !== null`: `input` messages are rejected with `inBattle` (avatar frozen at the pre-battle pose; `PlayerState.inBattle = true`), `engageSpawn`/`challenge`/`tradeRequest`/`interact` are answered `error { code: 'busy' }`, handover triggers are skipped. Emote and chat still work.

### 30.4.2 Message → action

`battleAction { battleId, turn, action }` handler:

1. `session = battles.get(battleId)`; `!session || session.seats.every(s => s.playerId !== playerId)` → `error { code: 'notFound' }` (a forged battleId for someone else's battle leaks nothing — the same code as a non-existent id).
2. `turn !== session.state.turn + 1` (the turn being collected) → `error { code: 'notAllowed', detail: 'wrongTurn' }`. Replacement phases keep the same `turn`, so the client sends the same `turn` again with a `switch`.
3. `side = seat.side`; `err = validateAction(session.state, side, action)`; `err !== null` → `error { code: 'notAllowed', detail: err }`.
4. `session.pending[side] !== null` → `error { code: 'notAllowed', detail: 'alreadySubmitted' }` (no changing your mind).
5. `session.pending[side] = action`. If every seat that must act has acted → `resolveNow(session)`.

"Must act": in a replacement phase only the `mustSwitch` side(s); otherwise every seat with a non-null `playerId`. NPC/wild sides never act — core chooses via `chooseNpcAction` when handed `null`.

### 30.4.3 Turn pipeline (one transaction)

`resolveNow(session)`:

1. `session.resolving = true`. `const before = session.state; const result = resolveTurn(before, session.pending, content)` — pure; a thrown error here is a server bug (validateAction ran), logged at `error`, the battle is voided (`battleEnd` with `{ winner: 'draw' }` and no rewards) and `metrics.battleFaults += 1`.
2. `session.actionsLog.push(session.pending)`; `session.state = result.state`; `session.pending = [null, null]`; `deadlineAt = now + (anyMustSwitch ? REPLACEMENT_DEADLINE_MS : TURN_DEADLINE_MS)`.
3. **Persist**, one `db.transaction` — for each seat with a `playerId`, in ascending `playerId` order:
   a. `repos.players.lock(tx, playerId)`.
   b. For each battler on that side whose `creature.id` is a real row: `repos.creatures.update(tx, creature)` **only** for fields battle may change — `hp`, `moves[].pp`, `status`, `exp`, `level`, `heldItem` (consumed berry/policy → `null`) — read back from `result.state`. Creatures are projected from rows at battle start; the row is the truth between turns.
   c. Consumables used this turn (`itemUsed` events with `consumedHeld === false`): `repos.inventory.add(tx, playerId, item, -1)` — the balance was checked at `validateAction` time from a party/inventory snapshot refreshed every turn; a negative result throws and voids the battle (cannot happen without a concurrent REST use; then the battle is voided rather than the item duplicated).
   d. Orbs thrown (`catchThrow`): `inventory.add(tx, playerId, orb, -1)`.
   e. `catchResult { caught: true }`: `repos.creatures.insert(tx, wildCreature with ownerId = playerId, caughtAt: { zoneId, at: now }, 'box' or party slot if party.length < 6)`; `repos.progress.markCaught(...)` → `{ newSpecies }`; `addTrainerExp(catch + newSpecies ? catchNewSpecies : 0)`.
   f. `levelUp`/`expGain` are already in the creature rows (b). `evolveReady` and `learnMove` are events only; nothing persists (§2.16 — REST actions).
   g. On `battleEnd`: rewards (§30.4.4), `repos.history.recordBattle(tx, …)` per player seat, `audit 'battle.end'`; when `session.beatId !== null` and side 0 won, the beat completion of §30.4.8 step 4; when `session.staticSpecies !== null` (a `LegendaryStatic` battle) and the outcome is a win or a catch, `setFlags([static.flag])`.
   h. `repos.progress.markSeen` for every opposing species revealed this turn: the first `switchIn` of an opposing slot, once a battle, and with the first turn whoever stood there from the start (both of them in doubles; a lead that the start has counted already is left out).
4. Send, **after** commit: to each player seat `battleEvents { battleId, turn: result.state.turn, events: result.events, stateDigest: digestBattleState(result.state), rng: result.state.rng }`. Then, when 3 changed anything, `inventoryDelta` (absolute counts for touched items; `creaturesUpdated` with the rows written; `creaturesAdded` on catch) and `progressionDelta` (dex/trainerExp/badges/rating/flags/quests as touched). Then `battleEnd { outcome, rewards }` when ended.
5. `BattleSummary.turn = state.turn`. On end: `state.battles.delete(id)`, `PlayerState.inBattle = false`, `userData.battleId = null`, `spawns.release(spawnId, outcomeToRelease)`, `session.resolving = false`, drop the session. Wild battle ended by `fled`/`ko`/`caught` → spawn despawns for everyone; the only case that frees a spawn is `playerLeft` before turn 1 resolves.

A transaction failure rolls everything back and the session keeps `before` as its state (step 2's assignment is applied only after commit succeeds — implement as `next = …; await tx; session.state = next`). The client's preview is then wrong; the digest mismatch on the next `battleEvents` forces a `battleResync`.

`battleResync { battleId }`: answers `battleResync { battleId, state: session.state, stateDigest }` only to a seat holder; the full `BattleState` for the opposing side includes its party — for **pvp** the opposing side's unrevealed party members are sent with `hp`, `moves`, `heldItem`, `ability` intact (Pokémon-style team preview is a client choice; hiding them would require a projection the spine does not define). Accepted for v1 — spine §4.5 (reconciled 2026-09-18).

**Deadline.** `battles.tick(now)`: for a session with `now >= deadlineAt && !resolving`: for each seat that must act and has `pending === null` — replacement phase → `switch` to the lowest-index `hp > 0` party member; otherwise `{ kind: 'move', move: firstMoveWithPp }` or, if no PP anywhere, `{ kind: 'move', move: active.moves[0].id }` (core's struggle rule, if any, is core's; the spine defines none, so `validateAction` fails on `noPp` and the fallback is `forfeit` for pvp and `flee` for wild — `flee` fails when trapped, in which case the wild side simply acts). Then `resolveNow`. Two consecutive deadline auto-actions by the same player in a pvp battle = forfeit.

### 30.4.3a Battle weather (Phase D7)

`BattleDeps.weather(format, at, players)` (`players`: the human seats, amended 2026-10-20) names the ambient weather `open()` passes to `createBattle` (and records in `battle_history.start.weather`): `ZoneState.weather` for `wild` (incl. statics), `trainer` and `league` battles whose arena point is outside every interior pocket (`interiorAt(zone, x, z) === null` — halls are indoors, so every league fight and every gym-hall trainer fight starts with none); `none` for `pvp` (rating fairness) and raids. The schedule (`game/weather.ts`): `WEATHER_BUCKET_MS = 6 min`; each bucket's weather is one weighted draw from `createRng(`${SERVER_SEED}:weather:${zoneId}:${bucket}`)` over the biome's `WEATHER_SCHEDULE` weights (every zone, towns included).

**Weather from real life <!-- added 2026-10-20 -->.** A player may pick a city in Settings (`players.weather_city`). The server asks Open-Meteo (no key) for the current weather at its coordinates rounded to 0.1° (about 10 km; nothing about the player is sent) and caches each place for `REAL_WEATHER_TTL_MS` (30 min); a failed lookup keeps the last answer and is not retried for `REAL_WEATHER_RETRY_MS` (5 min); concurrent askers share one request (`game/realWeather.ts`, `RealWeather` on the runtime, `ServerDeps.fetch` injectable; tests pass a fake and the default test server is offline). WMO codes map to `WeatherKind`: drizzle, rain, showers and storms `rain`; snow `hail`; dry wind ≥ `SAND_WIND_KMH` (40 km/h) `sand`; a clear or mainly clear day `sun`; the rest `none`. The zone room keeps `realWeather` per player (looked up on join, re-read from the cache every `REAL_WEATHER_CHECK_MS` (1 min), reset when `POST /weather/city` publishes on `ewa:weather:<playerId>`) and sends `realWeather` on change. A battle with one human seat whose player has real weather starts under it instead of `ZoneState.weather` (the interior and format rules above still apply first); every other battle keeps the zone's. In tall grass, on water and fishing, the player's real weather multiplies the weight of slots whose species has one of its types by `WEATHER_TYPE_BOOST` (2): rain Water; sun Fire, Grass; hail Ice; sand Ground, Rock, Steel. With no city there is no bias and the rolls are the old ones draw for draw.

**Honor shapes the world <!-- added 2026-10-20 -->.** Every resolved turn of a world battle (wild, trainer, league, PvP; not the arena, the tower or a raid) adds its deeds to the zone's season tally in the turn's own transaction (`world_honor`, content `deedsOf`): a player side's creature landing a damaging Dark-type move 2 shadow, a wild creature fainting 1 shadow, a catch 3 light, a player side winning a trainer, league or PvP battle 3 light. The level (`shadowLevel`) is 0 below 40 points in all, else 1..4 from the shadow share at 55 / 65 / 75 / 85 %. The zone room reads its tally once a minute (`SHADOW_CHECK_MS`, tick step 1a') into `ZoneState.shadow`. In a shadowed zone Dark-type slots weigh `1 + 0.5 × level` in grass, surf and fishing rolls (`rollWild`'s last argument; 0 rolls as before). The tally is per season, so the world starts clear each season. Nothing is a story gate.

**One roaming legendary per season <!-- added 2026-10-20 -->.** The season's roamer (content `roamerOf`: Raikitsune, Sunjaw, Hyoryu in turn <!-- amended 2026-12-10: the legendary trio --> (Voltaura, Sunjaw, Glacinid before; the trio of Body, Mind and Soul never roams, a singular memory stays where it came loose), Lv `ROAMER_LEVEL` 50, legendaries the world already holds as statics) is on one route of `ROAM_ZONES` at a time, `roamerZoneAt(season, now)`: a hash of (season, period) over 30-minute periods, never the same route two periods running, the same on every server (no shared state). While it is on a room's route and the room's minute read (with the shadow, `SHADOW_CHECK_MS`) found no first catch this season, each grass or surf encounter there meets it with `ROAMER_CHANCE` 1/16, drawn from the room's own `roam` stream so the wild rolls stay as they were; its spawn id is `<zone>:roamer:<season>:<n>`. When a battle against a roamer encounter ends in a catch, `persistTurn` records the season's first catch (`season_legends`, the insert is the race) in the same transaction, writes the `legendary` history event to the party and, after the commit, tells the catcher. After that the roamer is met nowhere until the next season. Nothing gates the story.

**The bounty board <!-- added 2026-10-21 -->.** The rules are content's (spine §3.17); the server's half is `game/bounties.ts` and `rest/routes/bounties.ts`. Upkeep (`boardUpkeep`, at most once a minute per process, from `GET /bounties`, `POST /bounties` and the zone room's minute read): expired posts come down (`expireDue`, each once) and a player's whole escrow goes back with an audit row `bounty.refund`; once per `BOUNTY_PERIOD_MS` the game's bounties are posted or raised (`postGameBounties`: the ghosts still haunting, `ghostWins` since the week began and the ghost's last claim). Claims run inside the battle's end transaction with the claimer's row locked, only while env `BOUNTIES` is not 'off' (the coordinator's `bounties()`): a won ghost fight (`claimGhostBounties`) claims every open bounty on that ghost the claimer may take (not their own post, within `BOUNTY_CLAIMS_PER_DAY`), the payout (with `lawlanderBonus` when the claimer's party holds a Lawlander) joins the battle's money and rewards; an ambush whose nemesis of rank 2 or more ended `beaten` or `caught` in `settleNemesis` pays `nemesisBounty(rank)` the same way (`claimNemesisBounty`, recorded as a claimed `nemesis` row). Each claim writes an audit row `bounty.claim`; the party lead (slot 0) gets +1 honor when its species keeps the ledger and the history event `bounty`, and is sent in the turn's `inventoryDelta`; a `toast` ("You brought in <target>: ..., n (Lawlander +n).") follows `battleEnd`. The zone room reads which of its ghosts are wanted with the ghosts (`wanted`, once a minute); `ghostEncounter` tries a wanted ghost first with `WANTED_GHOST_CHANCE` (`always`: every time) from the ghost stream, then the ordinary roll. Off, nothing is read, drawn, claimed or written: the suites and the progression walker run with it off. Dev: `pnpm --filter @ewa/server bounty wins <username> <n>` (n won fights by n different trainers for that ghost, then post), `bounty post`, `bounty list`.

**Companions <!-- added 2026-12-24: companions (spine §3.27) -->.** `game/companions.ts`: `wonTogether` in the battle's end transaction (every won fight but arena training: a win for each creature that took part, the first win, the leader's last blow, the close call); `worn` before `POST /heal` and a rest at a fire heal; `CompanionRoad` fed by every accepted move outdoors for the lead, written every 100 m, when the lead changes and when the player leaves the room; `campedTogether` for `interact { kind: 'camp' }`; `raidedTogether` in the round that brings a raid's giant down, for those of each paid-or-not winner's own creatures that fought (the Dreamrift and the dens fight with copies and count nothing); `satTogether` when a second trainer sits down at a fire. `rooms/fireside.ts` keeps who sits where (memory only) and writes `PlayerState.company`. <!-- amended 2026-12-25 -->

**Camp bases <!-- added 2026-10-22 -->.** The rules are content's (spine §3.19); the server's half is `game/camps.ts`, `rest/routes/camps.ts`, the zone room and the coordinator. With env `CAMPS` 'on': the zone room of a route reads its camp at creation and on the bus topic `ewa:camp` (published by a claim, a REST edit or abandon, and a raid that took the camp over, so every shard redraws) and writes `campOwner` / `campName` / `campTrophies`; leaving the world (not a crossing, not the arena) sets the owner's guard to the party they left with (`setGuard`), beside the ghost's save; a join tells the player their unseen raids (`report`, `campWelcome`: one toast each for the first three, then how many more). `camp { action }` is answered in order: off → `campsOff`; in a battle, a trade, spotted or mid-glide → `busy`; no camp in this zone → `noCampHere`; then `claimRefusal` / `raidRefusal` with the camp, the owner's presence (`presenceMirror.lookup`), the owner's and the player's challenge runs, the raider's daily cooldown (`wonSince` 24 h), the lead level, the fire's range (`CAMP_RANGE_M` from the accepted position) read fresh, each refusal a toast plus `error notAllowed <why>`. A claim is one transaction (the player's row locked, the insert guarded by the row's keys, an audit row `camp.claim`); a raid is `BattleCoordinator.startCampRaid`: format 'trainer', `noExp`, an NPC side `campguard:<owner>` of `arenaCopies` of the guard snapshot, reward 0, no flee or catch. Its end, in the battle's own transaction (`settleRaid`): a win adds the trainer exp and quest win of a trainer battle; if the camp is still the owner's and the raider took no cut from it in 24 hours, the owner's row is locked, `campRaidCut` of their money moves to the battle's money, and an owner away `CAMP_INACTIVE_DAYS` loses the camp to a raider who holds none (`transfer`); an audit row `camp.raid`; the raider's party lead (slot 0) loses 1 honor when its species keeps the ledger (sent in the turn's `inventoryDelta`); a `toast` follows `battleEnd`. A loss: the owner's side gets `CAMP_HELD_POINTS` while `heldSince` 24 h is under `CAMP_HELD_PER_DAY`. Either way a `camp_raids` row. The world honor tally takes no `duelWon` light for a raid and `CAMP_RAID_SHADOW` shadow for a won one. REST: `GET /camps` (the camp of the presence zone with what a raid would meet, the caller's camp, `earnedTrophies` read fresh, the log, every camp), `POST /camps/edit` (`sanitizeChat` 24 + `containsBlocked` → 400 `blockedWord`; trophies must be earned ids, at most three → 409 `badTrophy`; audit row `camp.edit`), `POST /camps/abandon` (audit row `camp.abandon`). Off, nothing is read or written, the state stays empty and every action is refused: the suites and the progression walker run with it off.

**Followers with field powers <!-- added 2026-10-21 -->.** The rules are content's (spine §3.18); the server's half is `game/fieldPowers.ts`, `rooms/movement.ts` and the zone room. The lead (`fieldLeadOf`: the first party creature standing, its types and `encodeLeadFlags`) is set at join from the loaded party and written to `PlayerState.lead` / `leadFlags` only when it changes; it is re-read (`refreshLead`, one party read) whenever the room sends an `inventoryDelta` that adds, removes or updates creatures (a battle's end, a trade, a raid, a hatch) and on the bus topic `ewa:party` (`rest/partyTopic.ts`), which the REST app's `onResponse` hook publishes after any 2xx POST to a route that can change the party (`changesParty`: `/party/*`, `/creature/:id/evolve|release|nickname|setup`, `/item/use`, `/heal`, `/daycare/leave|take|collect`, `/battle-pass/claim|mythical-choice`, `/market/*`). With env `FIELD_POWERS` 'on': `state.fieldPowers` is true; the glide is checked in movement validation (§30.2.4: `canGlide` when the lead is Flying and the player stands outdoors, or a glide is in flight; `ud.glide` holds the plan until it lands; no trainer sight and no grass roll mid-glide); an unburnt bramble is one of the player's `closedGates` (`brambleSolidsFor`, recomputed by `applyFlags`, so it also blocks trainer sight like a gate); `fieldPower { power, targetId }` is answered in order: off → `powersOff`; in a battle, a trade, spotted or mid-glide → `busy`; in a hall → `powerIndoors`; the lead re-read and without the power → `noPower`; `sense` resting (`HAUNT.cooldownMs`) → `senseResting`, else `fieldPower sense` with `senseGhosts` (this zone's ghosts read with the shadow once a minute, never the player's own, the wanted flag from the bounty board) and a toast; an unknown spot → `noSpot`; beyond `FIELD_INTERACT_M` of the accepted position, or a dive not on open water → `spotFar`; a burnt bramble → `burnt`; then one transaction: the flag's set time re-checked (a burn once ever, a dig / dive once per UTC day: an old flag is cleared and set again), the flag set, the cache or the day's `fieldLoot` draw added; then `inventoryDelta`, `progressionDelta { flags }`, `fieldPower` and a success toast. A day's second dig or dive → `usedToday`. `ghostEncounter(playerId, at)`: after the wanted ghost and the ghost roll, the ghost whose haunt passes within `HAUNT.nearM` of the player steps out (`hauntingNear`), else a random one as before. Off, none of this runs (every power is refused with a toast) and movement is today's: the progression walker and the suites run with it off. The follower is visual and works either way; it costs the tick nothing (two fields written on a change).

**A living ecosystem <!-- added 2026-10-21 -->.** The rules are content's (spine §3.16); the server's half is `game/ecosystem.ts`. While env `ECOSYSTEM` is 'on' the battle coordinator gets `ecosystem()` from the zone room and, in the turn transaction of a world wild battle (not the tower or the arena) whose spawn id is a plain wild one (`countsForEcosystem`: not the roamer's, not an ambush's; a static has none), adds the turn's take (`takeOf`: a catch, or the wild side's faint) to `eco_takes` for the wild creature's species in the zone's `ecoWeek`. The zone room reads `readEcosystem` (this week's and last week's rows, the season's honor tally into `shadowLevel` / `lightLevel`) with the shadow, once a minute, and rolls grass, surf and fishing on its table (`wildTable()`); the overworld director gets the same table (`SpawnDirector.setTable`, no new draw). A reading whose weights moved is logged ("ecosystem: encounter weights changed"). `GET /world/ecosystem/:zoneId` (`rest/routes/ecosystem.ts`) answers from the same read. Off, nothing is written and every room rolls its authored table. Dev: `pnpm --filter @ewa/server eco take <zone> <species> <n> [--ko] [--last-week]` and `eco roll <zone> [n] [--night] [--water]` (the room's roll on the authored table and on this week's, same draws).

**Nemeses <!-- added 2026-10-21 -->.** The rules are content's (spine §3.15); the server's half is `game/nemesis.ts`. While env `NEMESES` is not 'off' the battle coordinator gets `nemeses()` from the zone room (`{ always, shadow }`: the zone's shadow level now) and, for a world wild battle (not the tower, the arena or a ghost fight), folds every resolved turn into the session's `nemesisTrack` (`trackNemesis`: the last of the player's creatures the wild side knocked out and the move that did it, the last orb it broke out of and who faced it, the hardest blow the player's side landed, by move type), kept only after the turn's transaction commits. In the end transaction of side 0 (`settleNemesis`): a plain wild battle (a spawn id that is not the roamer's or an ambush's, no static, not a legendary species) whose creature knocked one out or broke out and was neither caught nor knocked out rises with `nemesisPromoteChance(shadow)` (1 under `always`) from `createRng(`nemesis:${battleId}:${turn}`)`: `riseNemesis` then `nemeses.rise` (the oldest past `NEMESIS_MAX` fade). An ambush battle (`session.nemesis`) ends it when caught (`end('caught')`; the inserted creature took the nemesis's name as nickname and the ribbon `nemesis-scar:<scar>`, and gets the history line `nemesis { how: 'caught' }`) or knocked out (`end('beaten')`; the player's creature that dealt the last damage before the faint, else the active one, gets `nemesis { how: 'beaten' }`), ranks it up when it knocked one out or broke out again (`rankUpOf`), else marks it seen. Each change is a `nemesisNews` sent after `battleEnd` (a rise that fades one sends `faded` too). Ambushes: a grass / surf roll that is not a ghost or the roamer tries an ambush with `nemesisAmbushChance(shadow)` from the room's own `nemesis` stream (`always`: every time); the player's active nemeses that rose in another zone (on water: a Water, Flying or Ice species) are read, one is picked from the same stream, and `startWild` builds it (`nemesisCreature`: its species at `nemesisFightLevel(level, lead)`, its name, coat, ability and gained move) under the spawn id `<zone>:nemesis:<n>`; `nemesisAmbush` (with `tauntOf`) follows its `battleStart`. With none the grass gives a wild creature as it would have. A repel does not keep a nemesis away. In a challenge run an ambush is that zone's encounter like any wild battle (`loadPlayers` with the zone). `GET /nemeses` (`rest/routes/nemeses.ts`) lists the active ones. Off, nothing is read, drawn or written: the suites and the progression walker run with it off.

**Breeding <!-- added 2026-10-21 -->.** The rules are content's (spine §3.14); the routes are `rest/routes/daycare.ts` (spine §4.7). Leaving and taking back move the creature row between `party` / `box` and the `daycare` slot kind in one transaction under the player-row lock; a pair that can breed sets `daycare.egg_at` to now + `EGG_READY_MS`, anything else clears it. Collecting lays the egg (`game/breeding.ts layEgg`: species, steps, honor, coat, ability slot, egg moves, bandborn, and the shiny from `createRng(`${worldSeed}:egg:${playerId}:${nowMs}`)`) and restarts the timer. Steps: the zone room's `EggWalker` (`rooms/eggWalk.ts`) loads a player's carried eggs on join; each accepted `input` adds its distance (metres = steps) unless a challenge run is active; it writes the walked metres every `EGG_FLUSH_M` (20) and when the player leaves the room (a crossing included), and a write that brings an egg to its total hatches it in its own transaction: `takeHatched`, the hatchling (`hatchling`: level 1, its level moves with the egg moves) into the party while it has room else the box, its history starting `hatched`, the Dex marked caught; then `inventoryDelta` (with `placement`), `progressionDelta` (`dexCaught`) and `eggHatched`. Collecting or moving an egg publishes `ewa:eggs`; the room holding the player flushes and re-reads. No env flag: nothing about the world, encounters or battles changes for a player without eggs (one map lookup per move).

**Ghost trainers <!-- added 2026-10-20 -->.** A real leave of the world (not a crossing, not into an arena) saves the player's party as their ghost in the zone they left (`ghosts`, replacing any earlier one). Each zone room keeps its `GHOSTS_PER_ZONE` (8) most recent ghosts of the last `GHOST_DAYS` (7) days, read with the shadow once a minute (banned trainers' never walk). A tall-grass encounter (land only) meets one of them, never the player's own, with `GHOST_CHANCE` 1/10 from the room's own `ghost` stream; it fights when the owner is offline and the ghost's best level is within `GHOST_LEVEL_SPAN` (12) of the player's lead, otherwise the grass gives a wild creature as it would have. The fight (`BattleCoordinator.startGhost`) is format `trainer` against an AI side `ghost:<username>` of healed copies (own levels, at most six, synthetic ids: nothing of the owner's is read again or written); a win pays `ghostReward(topLevel)` and the trainer exp of a trainer win, without a content flag. Its end records the fight for the owner (`ghost_battles`). When the owner joins a zone, the fights not yet told are told in one toast (`ghostReport`) and marked told. Ghosts and the roaming legendary meet players in the grass only with env `ROAMING_ENCOUNTERS` 'on' (the default; testEnv 'off', so grass tests meet only the zone's table).

### 30.4.3b Achievement events (Phase D5)

`advanceQuests` events added: `catch { isAlpha?, isShiny? }` (battle catch, raid catch), `dex { caught }` after a battle catch, a raid catch and a trade that received creatures (`progress.caughtCount`), `raidClear` with the raid's rewarded clear, `streak { days }` from `dailyLogin` (its `questProgress` rides the join's `progressionDelta`); `trade` already existed. `dexCaught` / `loginStreak` objectives are absolute (max-merged, an unchanged value writes nothing); the rest count +1 per matching event. Market purchases and evolutions do not emit `dex`; the next catch or trade catches the count up.

**The first hour <!-- added 2026-12-24 -->.** Events `evolve` (`POST /creature/:id/evolve`, whose answer carries the touched `questProgress`) and `party { size }` (absolute, with every catch). `catchUpQuests` ticks the open objectives the save already proves: a badge held, a flag set, a trainer beaten, a zone visited, a species caught, a party of the size asked. It runs in the transaction of `POST /quests/claim`, which opens the next quests (the answer's `questProgress` carries them), and in `dailyLogin`, which mends older saves: a badge is earned once, so a player who won it before its quest opened could never finish that quest or any after it. Counts of wins are never made up; a count of catches outside Act I is the journey's <!-- amended 2026-12-24: the third hour -->: it starts from the highest count any `catchSpecies` objective of the save has reached, or the species in the dex without the partner, so "bring your count to twenty" means what it says. **Wanted** (`game/kindEncounter.ts` `wantedWild`): past the first three wins, a grass, surf or fishing encounter in a table that holds a species an open quest asks for is that species with `WANTED_CHANCE` (0.2), at its own hour, medium and levels, from the room's `kind` stream; never in the place of an alpha, a shiny, a roamer or a nemesis. `POST /quests/claim { choice }`: a quest with `rewards.choice` refuses a claim that names none of them (400 `choiceNeeded`).

### 30.4.3c Doubles (Phase D6)

<!-- amended 2026-10-06 Phase D6 -->
- **Start.** `startNpc` opens a doubles battle (`createBattle({ …, slots: 2 })`, `battle_history.start.slots = 2`) when the opponent is authored doubles — `TrainerDef.doubles` / `LeagueTrainer.doubles` with a team of 2+ — **and** the player's party has two usable (`hp > 0`) creatures. With one usable creature the same trainer fights singles (documented fallback, never a refusal: doubles is never a gate). Wild, static, raid and pvp battles are always singles. The two leads are the first two usable party members.
- **`battleAction { battleId, turn, action, pos? }`.** In doubles one message per field position. `pos` absent = the lowest required position still empty (so a client that sends two plain messages works); a position that needs no action (`requiredPositions`, spine §2.10 doubles) → `actionNotRequired`; a filled position → `alreadySubmitted`; `validateAction(state, side, action, content, pos)`; a second switch to the creature the other position already chose → `switchToActive`; two item uses need two of that item (`noItem`). The turn resolves when every required position of every player seat is filled; `resolveTurn(before, pending)` gets the pairs (NPC sides `null`). `pos` is ignored in singles. **Rate limit:** a position-1 `battleAction` from a player in a doubles battle counts in its own window (`LIMITS.battleActionPos1`, 4 / 1 s, the same as `battleAction`), so a client that sends both picks in one burst is never refused; in singles `pos: 1` buys nothing (every `battleAction` shares the one 4 / 1 s window).
- **Deadline / leave.** `tick` auto-fills only the missing positions (`autoPair`: replacement → the lowest unchosen bench creature; otherwise the first move that validates for that position, else forfeit). A pvp leaver (not reachable in v1: pvp is singles) forfeits from its first required position.
- **Persistence** is unchanged: the per-side diff over `party` already covers both positions; `battle_history.actions` stores the pairs, and `createBattle({ id, format, seed, ...start })` + `resolveTurn` over them reproduces `final_digest` (`packages/server/test/doubles.test.ts`, the draco_gym / aurelia rows of `battle-room.test.ts`).
- **Walker.** The progression walker (`packages/server/test/walker.ts`) drives doubles with `chooseNpcDoubles` (replacement: the best matchup per required position) and sends one `battleAction { pos }` per position; its preview passes the pair.

### 30.4.4 Formats

| Format | Start | Side 1 | Rewards on side-0 win (`RewardsSummary`) | Elo |
|---|---|---|---|---|
| `wild` | `engageSpawn` accepted | `kind: 'wild'`, one battler projected from the `SpawnRecord` (species default moves at that level via `learnableMoves`, `ability = record.ability` — rolled at spawn, spine §3.2 / roster-coverage A3, reconciled 2026-09-18 — `heldItem null`, `hp = maxHp`), `canFlee` on side 0, `canCatch` on side 0 | money 0; `trainerExp: TRAINER_EXP.wildWin` (+ `catch`/`catchNewSpecies` on catch; the catch ends the battle as `caught`, which is also a win for exp purposes) | — |
| `trainer` | `interact { kind: 'npc', targetId }` on a `TrainerDef` within 3 m; refused if `story_flags` has `trainer:<id>:beaten` and (`rematchDays === null` or fewer than `rematchDays` days since the flag was set) | `kind: 'npc'`, `trainerId = TrainerDef.id`, team from content (same projection rule) | `money: TrainerDef.reward` (rematch: `floor(reward / 2)`); `trainerExp: trainerWin`; sets flag `trainer:<id>:beaten`; quest `defeatTrainer`/`winBattles` advance | — |
| `league` | `interact { kind: 'gym', targetId: LeagueTrainer.id }` within 4 m of the gym marker; gyms require the previous badge in order (order 1 needs none); elite require all 8 badges and the previous elite (order); champion requires the 3 elite flags. Refused with `toast` when already beaten, until `champion:zeon:beaten` is held: then an already-beaten trainer (gym: badge held; Warden / Champion: its `setsFlags`) takes a **rematch** (Phase D14) unless `league:<id>:rematchAt` was set less than `LEAGUE_REMATCH_COOLDOWN_DAYS` (1) ago (toast "… wants a rest. Come back tomorrow for a rematch.", `error leagueLocked`) | `kind: 'npc'`, `trainerId = LeagueTrainer.id`, team verbatim from content including `nickname/ability/heldItem` | `money: reward`; `badge: LeagueTrainer.badge` via `awardBadge` (audit `badge.award`); `trainerExp: gymWin/eliteWin/championWin` by stage; `setFlags(setsFlags)`; `championWin` additionally sets `champion:zeon:beaten`, the id is `'zeon'`, and the check anywhere in server code is `=== 'zeon'`. **Rematch** (Phase D14): team = `LEAGUE_REMATCH[id].team` (verbatim, same projection), `money: LeagueRematch.reward` (×1.5 for the first win over that trainer in a week, ×0.5 for the next ones in it: `leagueRematchPay` over the flag's set time, read in the same transaction; amended 2026-12-25), the same stage `trainerExp`, **no** badge, **no** `setsFlags`; `league:<id>:rematchAt` is cleared and re-set in the same transaction (its set time = this win) **From the second rematch on the trainer has studied** <!-- amended 2026-12-25 --> (`game/rematch.ts`): while `league:<id>:rematchAt` is held, the last won battle against them is replayed from `battle_history` and the damage counted per creature (a row that no longer replays: the two highest levels of its party). For each of the two that did the most (at least 15 % of the damage) one member of the authored team, never the last, never a legendary and never one the trainer keeps (`KEEPS`: Karn's Caldermole and Magmolith, his weak spots against Water) <!-- amended 2026-12-25: Karn -->, gives way to a fully evolved, non-legendary species of the trainer's type, else sharing a type with their team, whose base stats add up to between 60 under and 10 over the one it replaces, with a move at that level that hits the threat at least twice as hard, and that takes no more than 1x from its types. Same level, no nickname, level moves; at most two; one if the first answers both; none if nobody fits. Chosen with the seed `rematch:<player>:<league>:<wins>`: the same team after a loss, another after a win. Always from the authored team, never on top of the last change. Reward, cooldown and hall stay; in the Champion's room the newcomer keeps the rule of whoever it replaces. |, |
| `pvp` | challenge handshake (§30.4.5), a ranked match (§30.4.5a) or an arena match (§30.4.10: Elo only for `ranked`, no creature writes) | `kind: 'player'` | `money 0`, `trainerExp: pvpWin` / `pvpLoss` to loser; `ratingDelta` from `eloDelta(winner.rating, loser.rating)` applied with `applyRating` to both, floor 0 (repo); `rankedMatches + 1`; draw → `eloDrawDelta` | yes |
| `raid` | §30.4.7 | shared boss `Side` | per participant: `trainerExp: raidClear`, `money: 50 * bossLevel`, catch window | — |

Side 0 is always the human player (pvp: the challenger). Losing a `trainer`/`league`/`wild` battle: every party creature keeps its post-battle `hp` (possibly 0); no money is lost (the legacy "blackout fee" is not carried); the client's `20-client.md` sends the player to the last healer on its own initiative via `POST /heal`, which requires being in a `healer: true` zone — so a wiped party in a route means walking back, which is the intended cost.

Exp share follows §2.16 (every participated non-fainted battler on the winning player side gets the full gain); core emits it; the server only persists rows.

### 30.4.5 PvP challenge handshake — presence re-checked before creation

```ts
// packages/server/src/rooms/challengeStore.ts — verbatim; pure
export const CHALLENGE_TTL_MS = 45_000;
export interface PendingChallenge { readonly fromId: string; readonly toId: string; readonly at: number }
export class ChallengeStore {
  offer(fromId: string, toId: string, now: number): 'ok' | 'duplicate' | 'targetBusy' | 'selfChallenge';
  /** Consumes the invite. true iff one exists from `fromId` to `toId` and now - at <= TTL. */
  consume(fromId: string, toId: string, now: number): boolean;
  dropFor(playerId: string): readonly PendingChallenge[];    // both directions; returned so the room can send challengeResult 'unavailable'
  sweep(now: number): readonly PendingChallenge[];           // expired; returned so the room can send challengeResult 'expired'
  readonly size: number;
}
```

1. `challenge { targetId }`: target must be in `state.players`, within `aoi.entitiesNear(cell)` **and** ≤ 12 m, not `inBattle`, not in a trade, not the sender. `store.offer(...)` → target gets `challengeReceived { fromId, fromName, expiresInMs: 45000 }`; sender gets `toast 'Challenge sent'`.
2. `challengeReply { fromId, accept: false }` → `store.consume`; challenger gets `challengeResult { targetId, result: 'declined' }`.
3. `challengeReply { fromId, accept: true }` → `store.consume(fromId, me)` must be true; then **re-check every condition of step 1 again against current state** (both present in this room, both not `inBattle`, both not trading, still within 12 m) — a player who walked away, entered a wild battle or disconnected during the 45 s makes the accept fail with `challengeResult { result: 'unavailable' }` to the accepter and nothing to the challenger. Only then `battles.startPvp(challenger, accepter)`: lock both players in one tx (ascending uuid) to read parties; `createBattle` with `seed = createRng(`${battleId}`).snapshot()`; write `BattleSummary`; send `battleStart` to both seats with `seat` 0/1.
4. `onLeave` of either party while pending → `dropFor` → the other side gets `'unavailable'`.

### 30.4.5a Ranked queue (Phase D13) <!-- amended 2026-10-06: Phase D13 -->

`rooms/matchQueue.ts`. The queue is keyed by player in Colyseus presence, not by room: the hash `ewa:ranked:queue` (field = playerId, value = `{ playerId, name, rating, joinedAt }`), so a queued player keeps their place across zone crossings, shards and processes. Every process ticks a matcher every `RANKED_TICK_MS = 1000`; only the holder of the lease `ewa:ranked:leader` (5 s, refreshed each tick) pairs players.

1. `rankedQueue { action: 'join' }` → the room reads the player row (rating) and party. Refused with `rankedStatus { state: 'idle', reason }`: `busy` (in a battle, trade or raid, mid-crossing, or already in an arena match), `party` (no party creature with `hp > 0`). Otherwise the entry is written (a second join keeps the first entry and its wait) and the player gets `rankedStatus { state: 'queued', waitedMs, window }`. `leave` removes the entry → `idle / left`. A real leave of the room (disconnect, not a crossing) and the start of any other battle remove the entry (the latter answers `idle / busy`).
2. **Window**: `rankedWindow(waitedMs) = min(400, 100 + 50 · floor(waitedMs / 10 000))` (protocol `RANKED_WINDOW`). Two entries pair when `|Δrating| ≤ min(window(a), window(b))`. `pairUp` walks the entries oldest first; each takes the unpaired entry with the smallest gap (ties: queue order). A gap above 400 never matches. Entries whose player has no presence key are dropped as stale.
3. **Match**: both entries are removed; the arena room is `pickZoneRoom(RANKED_ARENA.zoneId)` (`mirevale` — the one town without a badge gate — spots at (19, 16) and (25, 16), snapped walkable). The matcher publishes the match to `ewa:ranked:arena:<roomId>` (the arena room records it, expiry `RANKED_ARRIVAL_MS = 20 000`), then broadcasts `ewa:ranked:match`. The room hosting each player (not the destination side of a crossing in progress) sends `rankedStatus { state: 'matched', opponent }` and moves the player: a teleport when it is the arena room, else the §30.2.7 crossing from step 2 into that exact room (`seatHandover(…, roomId)`). A player who became busy stops the match: `idle / busy` to them, `ewa:ranked:cancel` to the rest (the other player gets `idle / cancelled`).
4. **Start**: the arena room's tick (step 9b) starts the match once both players are present with no crossing pending (handover acked) and not in a battle: `battles.startPvp(side 0 = the longer-waiting player, side 1)` at the midpoint — format `pvp`, so Elo applies exactly once per player through §30.4.4; both get `idle / started` after `battleStart`. A start refused for `noUsableParty` answers `idle / party` to that player and `idle / cancelled` to the other. A match not started by its expiry, or cancelled, sends `idle / cancelled` to whoever stands in the arena room.

### 30.4.6 Trainer NPC and league dialogue

`interact { kind: 'npc' }` on an `NpcDef` returns nothing over the wire for a plain conversation — lines are content and the client renders them (`when`/`until`/`react` flags come from `GET /me` and `progressionDelta`) — **unless** the NPC is the `speaker` of the player's next story beat in this zone, in which case §30.4.8 runs. The server otherwise acts only on interacts that change state: `TrainerDef` (battle), `gym` (league battle, or a beat whose `speaker` is the gym's league id — §30.4.8 first), `item` (ground item: once per player, flag `item:<zone>:<id>` in `story_flags`, `inventoryDelta`), `healer` (no-op over the room; healing is `POST /heal`), `shop` (no-op; `GET /shop/:zoneId`), `warp` (`ZoneDef.warps[id]`: authoritative teleport to `(toX, toZ)` snapped with `nearestWalkable`, ≤ 3 m check against `(x, z)`; the `seq` echo carries the client), `obstacle` (Phase D10, `ZoneDef.obstacles[id]`, ≤ `OBSTACLE_INTERACT_M` = 3 m from its centre: refused once cleared (`alreadyCleared`), without the kind's HM (`needHm`) or without a party member of one of `OBSTACLE_TYPES[kind]` (`needType`, fainted members count) — each with content's `obstacleRefusalText` as a warn toast; otherwise `obstacle:<zone>:<id>` and the hidden item (once) in one transaction, then `inventoryDelta`, `progressionDelta { flags }` and a success toast; movement accepts the stamped disc for that player from the next input), `static` (a `LegendaryStatic` battle — `format: 'wild'`, `canFlee: false` on the player side (the legendary cannot be run from) and `canCatch: true`; the record's `when` gate is re-checked here, the static is refused once its `flag` is held, and `flag` is set on win **or** catch). Every interact checks distance ≤ 3 m against the content coordinates and AOI membership first; an interact on an entity outside the 3×3 → `error { code: 'notFound' }`. <!-- reconciled 2026-09-18: warps have data (spine §3.1); static rules per story-bible §7.2.1 -->

### 30.4.8 Story beats — the runtime the bible left to this file

<!-- reconciled 2026-09-18: story-bible.md §5.1.2/§11.3 named `nextStoryBeat` and a server-owned done marker; no section defined them. Shapes are the spine's §3.5 exports -->
On `interact { kind: 'npc' | 'gym', targetId }` (distance and AOI checks passed), before any other handling:

1. `flags = userData.flags` (the player's `story_flags` ∪ `badge:<id>` for every held badge, cached at join and refreshed by every `progressionDelta` this room sends). `beat = nextStoryBeat(zone.id, flags)`; if `beat === null || beat.speaker !== targetId` → fall through to the plain handling above.
2. `client.send('storyBeat', { beatId: beat.id, phase: 'start' })`.
3. If `beat.battle !== null`: `battles.startTrainer(...)` against `beat.battle.trainerId` (a `TrainerDef` or `LeagueTrainer`; the league rules of §30.4.4 still apply for a league id), with `session.beatId = beat.id`. Completion waits for the win; a loss or flee completes nothing and the beat stays eligible.
4. Completion (immediately when `battle === null`, or inside the battle-end transaction of §30.4.3 step 3g when `session.beatId` is set and side 0 won): `setFlags(playerId, [...beat.set, beatDoneFlag(beat.id)])`; when `beat.harvest !== null` nothing else is persisted — `harvestStateFor` derives the state from the done flags; quest objectives of kind `flag` advance for every flag set; `audit 'story.beat'` with `{ beatId }`. After commit: `progressionDelta { flags }` then `storyBeat { beatId, phase: 'complete' }`.
5. `starter` beat: completion additionally requires the player to already own their starter (always true after registration); the flag it sets is the only thing that happens.
6. **Story trainers are fired by their beat only.** A `TrainerDef` whose id is some `StoryBeat.battle.trainerId` (the 7 story battle trainers, `rematchDays: null`, placed beside the speaking NPC) is not challengeable through the plain trainer row of §30.4.4: an `interact` on it when no eligible beat names it is handled like a plain NPC (nothing over the wire). Otherwise a player can fight the story trainer before the beat is reachable — collecting its reward and `trainer:<id>:beaten` early — and be paid a second time when the beat's own battle runs. <!-- amended 2026-09-25: packages/content IMPLEMENTATION-NOTES clarification 4 asked for this; packages/server/src/rooms/ZoneRoom.ts falls through to `case 'trainer'` (lines ~826–862) — server follow-up -->


`ZoneState.harvestState` is never written by this path. Two players in one room can therefore see the same route as `intact` and `harvested`; each renders its own `harvestStateFor` (spine §3.5). Beats are idempotent per player through the done flag; `authority.test.ts` A17 asserts a forged `interact` on a speaker whose beat's `need` is unmet writes nothing.

### 30.4.9 Battle tower (Phase D14) <!-- amended 2026-12-25: five floors, keepers, a week -->

`packages/server/src/rooms/towerSession.ts` (`TowerSessions`, one per zone room; only Solenne holds `TOWER.attendantId`, the
league hall foyer's interior NPC: elsewhere every `tower` message is refused `tooFar`). One run (a climb) per player, held by the
room and stored in `tower_runs`:

1. `tower { action: 'start', picks }`: refused (`toast` + `error { notAllowed, detail }`) unless `champion:zeon:beaten` is held
   (`locked`), no run is active (`running`; between fights the refusal brings the climb's `towerState` along), the player is in no battle / trade (`inBattle`), within `TOWER_RANGE_M` 3 m of the
   attendant (`tooFar`), and `picks` are three distinct party creature ids that have not fallen (`badPicks`). Then
   `player_streaks.current = 0` (`endRun`: a run starts at 0) and fight 1 starts.
2. A fight: the picks as `atLevel(creature, TOWER.levelCap)` copies with synthetic `tower:<id>` ids (fully healed; the stored
   rows are never written: `isPersistedId` skips them), against `towerFoes(<runId>:<wins>, week, wins)`: a climber
   (`tower.climber.<n>`, a look of their own) with three species of the floor's band, or as the floor's fourth fight its keeper
   (`tower.keeper.<rule>`) with the week's three; Lv 50, seeded ability, level-up moves. `BattleCoordinator.startTower`: format
   `trainer`, `noExp` and the floor's hall rule (`climb { week, floor }` → `CreateBattleOpts.hall`), both in the start snapshot, so
   a replay has them; no inventory snapshot (items refused `noItem`), no flee, no catch. `towerState { phase: 'fighting' }`.
3. The end transaction (§30.4.3 step g) writes, instead of trainer rewards: a win → `streaks.recordWin` and
   `champion.towerReached(week, current)`; when `current` is a multiple of `TOWER.setLength` (the keeper fell) and the floor pays,
   `champion.towerPay(week, floor)`, and only if that says true `towerReward(floor)` (money + items, audit `tower.reward`, carried
   in `RewardsSummary`); the fifth keeper the first time ever: `TOWER_FLAG`. A loss or a draw → `streaks.endRun` (current 0, best
   kept). No exp, no trainer flag, no quest `win`. `towerState { phase: 'won', reward, title? }` or `{ phase: 'lost' }`.
4. `tower { action: 'next' }` (within 8 m) → the next fight; `tower { action: 'quit' }` between fights → `endRun`, `towerState
   { phase: 'ended' }`. Walking out of the zone, leaving mid-fight or a void battle ends the run the same way; a pick that left
   the party between fights ends it with a toast.
5. Rest: a run between fights survives a dropped line, a closed tab and a restart: joining Solenne within `TOWER_RUN_IDLE_MS`
   (24 hours since the last win or resume) brings it back (`towerState` 'won'); later it is ended on that join, without a word.
6. The week of a climb is the week it **began** in (`tower_runs.started_at`), to its last fight. A climb over Sunday midnight keeps
   its floors, pays that week's rewards and stands on that week's board; the next climb belongs to the new week, which pays again.
   So nothing is lost at midnight and no floor pays twice for one week.
7. A run from before there were floors is told by its record: every win of a climb is written to `tower_weeks` in the same
   transaction, so a run whose `current` is above its week's `best` is an old one. It is ended on resume with a toast, best streak
   kept.

`GET /leaderboard?mode=towerStreak` ranks `player_streaks.best` (§30.6.3), all time; `GET /tower` has the week.

### 30.4.10 Arena PvP — battles outside the world <!-- amended 2026-10-11: arena PvP -->

The player opens the PvP screen anywhere (20-client.md §20.9.9d) and fights in a dedicated `arena` room, not a zone; the
in-world PvP (§30.4.5, §30.4.5a) is unchanged. Protocol: `packages/protocol/src/arena.ts`; server: `rooms/arenaQueue.ts`,
`rooms/arenaLobby.ts`, `rooms/ArenaRoom.ts`, `rest/routes/arena.ts`.

**Kinds.** `standard` (own levels), `level50`, `ranked` (Lv 50, Elo), `cup` (Lv 50, a full party of 6 that passes this week's
rule: content `weeklyCup(at)` / `cupRefusal`, rotating Monday 00:00 UTC through Mirror Clause, Starter Bond, Origin Grounds,
Mono Pulse), `friend` (an invite; rules `standard` | `level50`), `training` (an AI; rules + difficulty `easy` | `normal` |
`hard`, team from `ARENA_TRAINING[d].pool` sized to the player's party, at the rules' level or the player's highest level).
Ranked is open to everyone.

**Teams.** One start transaction locks the players and reads the parties: the first six as healed synthetic copies
(`atLevel(c, 50 | null)`, ids `arena:<id>`), so `isPersistedId` skips every creature write — no hp or pp lost, no exp, no
honor (`noExp`). No bag items (inventory snapshot `[null, null]` → `noItem`); the Majin / Tenjin bands still come from the
inventory. Format `pvp` (training `trainer`), seed `createRng(battleId)`, terrain none (`{ id: 'arena', biome: 'capital' }`),
no weather, at (0, 0) yaw 0. The start snapshot carries `arena: <kind>`. A non-empty party may enter (copies are healed).

**End.** `ranked`: `eloDelta` / `eloDrawDelta` + `applyRating` once per player. Every other human kind: `pvpWin` / `pvpLoss`
trainer exp and the `win pvp` quest event, no rating. `training`: nothing (no exp, money, flags, quest events or dex seen).

**The daily challenge <!-- added 2026-10-20 -->.** Kind `daily` (`ARENA_KINDS`; `arenaLevel('daily') = ARENA_LEVEL`): one puzzle a UTC day, the same for everyone (`game/daily.ts`). `dailyPuzzle(dayKey)` tries seeded pairings (`daily:<dayKey>:teams:<k>`, k = 0..39) of three distinct species a side from `TOWER.pools[2]`, level 50, a seeded ability and their level-up moves, and keeps the first one that core's trainer AI wins for the player's side on the day's seed (`chooseNpcAction` on its own rng, the AI side passing null): so every daily is winnable, and that win's turn count is `par`. `POST /daily/start` opens a one-seat arena room (`ArenaLobby.daily`); `BattleCoordinator.startDaily` opens a `trainer` battle of the day's team (`daily:me:<i>`, the player's trainer id) against the AI (`daily:foe:<i>`, trainer `arena.daily`, content `ARENA_DAILY`) on `createRng('daily:<dayKey>')`, so the same choices always play out the same. Nothing about the player's creatures is read or written; like training it pays nothing (no exp, money, flags, quest events or dex seen). At the end the battle transaction re-runs the battle (`replayBattle`) for its strip (`dailyMarks`: per turn `K` a foe fainted, `L` one of the player's, `X` both, `.` neither) and writes `daily_results` (attempts + 1; a win with fewer turns becomes the best). The history row (arena `daily`) replays and shares like any other.

**Queue.** One presence hash per mode `ewa:arena:queue:<mode>` (a player in one mode at most); lease `ewa:arena:leader`;
a 1 s pass. Ranked pairs with `pairUp` and the ranked window; the other modes pair the two longest-waiting. Entries
without presence are dropped; entries older than `ARENA_QUEUE_TIMEOUT_MS` (5 min) get `idle / timeout`. A pair is
re-checked (busy = presence `battleId` / `tradeId`, or seated in an arena room in `waiting` / `fighting`); a busy side
gets `idle / busy` and the free side keeps its place and wait. Then the lobby creates the room
(`createRoom('arena', { ticket, match })`), reserves both seats and pushes `arenaStatus { matched, seat }`.

**Delivery anywhere.** The per-player topic `ewa:arena:<playerId>` carries a `ServerMessage`; the zone room and the
arena room holding the player forward it. Friend invites: `POST /arena/invite` needs an accepted friendship, the friend
online and free; the invite lives in presence for `ARENA_INVITE_TTL_MS` (45 s) and reaches the friend as `arenaInvite`;
`/arena/invite/reply` answers the inviter with `arenaInviteResult` (declined / expired / unavailable) or seats both.

**Arena room.** Static `onAuth` refuses without the server ticket (as `zone`); instance `onAuth` = JWT + ticket + ban +
one of the match's players. On join: presence `{ roomId: <arena>, zoneId: <where the player stood>, arena: true }` (no
`ewa:kick`), the topic subscribed, `arenaState` (+ `battleResync` for a returning seat). When every human is present →
`idle / started`, `arenaState fighting`, `battleStart`. `battleAction` / `battleResync` as in a zone room; a dropped
socket keeps the seat 20 s; a real leave forfeits (pvp) or abandons (training). `battleEnd` → `arenaState ended`.
Cancelled (`arenaState cancelled`, reason): `noShow` (a seat not taken within `ARENA_ARRIVAL_MS` 20 s), `left`, `party`,
`cup` (re-checked against the stored party at the start). The room disposes when empty. The zone room wrote the
player's position when the client left it; `POST /zone/enter` answers 409 `inArena` while the arena holds the player
in `waiting` / `fighting` (a reload rejoins through `POST /arena/rejoin`), and takes them back where they stood after.

**Spectator mode <!-- added 2026-10-20 -->.** A queued match between two players (standard, Level 50, ranked, cup; never a friend battle, training or the daily) goes on the live board (`game/liveBoard.ts`, the presence store, so any process lists and serves it): the room publishes it when the battle starts, after every `battleEvents` and in full when it ends. A feed is the fight as a replay: the start anonymised as a shared replay's (`anonymiseStart`), the seed, the resolved turns minus the last `LIVE_DELAY_TURNS` (1: a watcher is a turn behind the players, so watching beside one tells them nothing new), and the digest the anonymised run reaches (`replayBattle`, computed at publish). The index `ewa:live` holds one summary per match (names and ratings at the match, turn, `finals`); the feed `ewa:live:<matchId>` expires 10 min after its last write (a dead room drops off; the list also sweeps entries older than that) or 3 min after the end, when the full fight with its `outcome` is written and the index entry removed; a voided battle just leaves the index. **League Finals**: a ranked match in Finals week (content `finalsWeek`) whose two players are both in the season's top eight so far (`seasons.current`, read once at the start) is `finals` and listed first.

**Ranked seasons <!-- added 2026-10-20 -->.** Four weeks from Monday 2026-10-05 (content `seasons.ts`), the last seven days Finals week. `jobs/seasonRollover.ts` runs at boot and every 60 s (env `SEASON_ROLLOVER`, 'off' in testEnv): every ended season after the last closed one is closed (`seasons.close`; its row is the lock, so processes never close one twice): the final standings are written and every rating moves halfway back to 1000; after an outage that missed several closes only the last resets. Ratings are not otherwise touched; `peak_rating` keeps the all-time peak.

**Majin vs Tenjin seasons <!-- added 2026-10-20 -->.** A trainer takes a side for a season (`POST /factions/join`, content factions.ts); it holds until the season ends. Points go to the side of a trainer who has one, in the transaction of the deed: a ranked win 3 (the winner, in either ranked path of `persistTurn`), a rewarded raid clear 2 (each rewarded participant), a daily or weekly mission claimed 1 (`POST /quests/claim`). A season's winner is the side with more points (none on a tie); it holds the sky over Solenne all the next season (`GET /factions/sky`), and the Chronicle line of each closed season is derived from its totals (`chronicleLine`). No battle changes and nothing gates the story.

### 30.4.11 The Dreamrift — a crew in a generated dream <!-- added 2026-12-10: the Dreamrift -->

Content §3.20 builds the day; protocol `dreamrift.ts` is the wire; server: `rooms/dreamriftRun.ts` (the pure run, no
Colyseus), `rooms/DreamriftRoom.ts`, `rooms/dreamriftLobby.ts`, `game/dreamrift.ts` (the one door into content, rewards,
the journal line), `rest/routes/dreamrift.ts`; persist `dreamrift_runs`, `dreamrift_members`, `dreamrift_rewards`
(migrations `0030_dreamrift`, `0031_dreamrift_left`). Env `DREAMRIFT=on|off` (default on, on in testEnv; off = no room
type, every route 404).

**Crew and seats.** `POST /dreamrift/open` makes a `dreamrift` room (server ticket, like `arena`; the static `onAuth`
refuses Colyseus' own matchmaking) with the opener as leader and a 5-letter code (`ewa:dream:code:<code>` → roomId in
presence, TTL 120 s, refreshed every 30 s while gathering); `POST /dreamrift/join { code }` seats up to
`DREAMRIFT_CREW_MAX` 4 while gathering; `POST /dreamrift/rejoin` reseats a player the room still holds. Each answers
`{ seat, code, zoneId }` (`zoneId` the room's current floor). Unlock: one badge
(`locked`). Refusals 409 `{ code: 'notAllowed', detail }`: `locked`, `busy` (a battle or trade in presence, a live arena
or dream), `noParty`, `noCode`, `full`, `started`, `noRun`. Presence `{ roomId, zoneId: <where they stood>, dream: true }`;
`/zone/enter` answers 409 `inDream { roomId }` while a dream room holds the player in a live phase; the arena counts a
dreamer as busy. A dropped socket keeps the seat 60 s; a consented leave or an expired seat is out of the run (`left`).
<!-- amended 2026-12-10: the Dreamrift's review --> A socket that reconnects after a rejoin took its seat is closed
(`replaced`); a member counts as present from the first moment of their join (a racing `begin` is refused `notReady`),
and a join that finds its member gone after its awaits leaves (`consented`) without an avatar.

**State and movement.** The room's state is the protocol `ZoneState` (players, battles, raid; `harvestState` thinning,
timeOfDay 0.9, weather none); every member's PlayerState is in every member's view. Movement is the zone contract
(`validateInput` on the floor's heightfield, seq echo, the kick rule; the zone's drift-free 20 Hz loop, tick then patch,
§30.2.2 step 7 — amended 2026-12-10, performance round); the run goes out as `dreamState` (a full snapshot
to every member on join, on the next tick, and after every change; `result` differs per recipient). Other zone messages
are ignored without a kick; chat reaches the crew, moderated as the zone's (sanitise, censor; a block in either
direction hides it between the two).

**The run** (`DreamRun`). Gathering: members `dream { pick }` 1..3 distinct party creatures (not fallen) and `ready`; the
leader `begin`s when every present member is ready (absent members are dropped). Copies: `atLevel(c, 50)` with ids
`dream:<id>`, healed **once**; hp, pp, status and held item carry from battle to battle. Floors 0..2: three echoes
(`interact npc` within 3 m; open → fighting, locked for the crew → beaten; a lost or void fight reopens it), two caches
(`interact item`, crew-wide, not to a raid participant), tall grass (content's patches and the floor's table, at
`GRASS_RATE_PER_M` regardless of `WILD_ENCOUNTERS`, ×½ with Hush Lantern, no shiny roll, a 3 m grace after a join, a
battle or a descent; none while gathering). The last echo beaten opens the Waking Stair and offers every living member the
floor's three relics (`dream { relic, holderId }`; a held relic goes on one of their living copies). A living member
within 4 m of the stair (`interact warp` or `dream { descend }`) starts an 8 s countdown, refused while anyone fights;
no battle starts while it runs; at zero an untaken offer goes to the first relic and every member stands at the next
floor's spawn (±2 m; the client snaps on the > 4 m correction; rejections are not counted for 3 s). Run relics and
caches per content §3.20. <!-- amended 2026-12-10: the Dreamrift's balance --> **Recovery** (content `DREAMRIFT`): an
echo won gives back what that battle took (each of the winner's copies regains the hp it lost in it; one that fell
stands again, its status cured; a lost echo and the grass give nothing back); each descent brings every copy of a
living member, a fallen one too, back to at least half its max hp (Second Wind: to full). A crew-wide effect (a cache,
Kinship) that reaches a member while they fight waits and lands on top of their battle's result when it ends (a raid
participant: once they no longer fight), if they still stand. **Woken**: every copy fainted (a spectator). The run ends `cleared` (the boss fell), `woken`
(every member still in the run woken), `faded` (45 min after the begin) or `abandoned`. Depth = the deepest floor
reached, +1 for a clear (0..4).

**Battles.** `BattleCoordinator.startDream`: an echo is format `trainer` against its `TrainerDef` (bands kept), the grass
`wild` (flee allowed, `canCatch: false`); the run's copies; `noExp`; inventory `[null, null]` → `noItem`; the Majin /
Tenjin bands read from the inventory at `begin`. A dream battle writes nothing (no transaction: no history row, flags,
quests, dex, research, honor, creature rows); `battleEnd` carries empty rewards and the host hands the final party to
the run.

**The Deep.** A `RaidSession` on a synthetic hotspot (`dream:<runId>`, `DREAM_BOSS_POINT`, the day's boss at level 55,
`hpMultiplier = 1 + 1.25 × members still standing when it opens` <!-- amended 2026-12-10: the Dreamrift's balance -->,
no badge gate, no catch window: `raidCatch` → `cannotCatch`); a
member joins with their copies and no bag (`RaidRunner.joinWith`); the runner pays and writes nothing (`noRewards`); the
copies follow every round. The lobby starts early only once every standing member in the room has joined and readied
(else at the 90 s lobby timer with one ready, counted from the first join: `lobbyFromFirstJoin`, since the raid opens when the floor loads <!-- amended 2026-12-14: found in the Giant Den's live run -->), and a standing member may still join a fight already running
(`lateJoin`, ready at once). A round that fells the boss is a clear before the copies are counted, so the crew's last
copy falling in the same round does not wake the run. The boss is a `wild` side and takes its Majin form by itself below the line. A raid that ends
with the boss standing opens again after its 10 s linger, the boss as it was, while a member still stands.

**Raid rules for every raid** (found building the Deep). (1) A form change mid-turn runs core's `refreshDerived`, which
reset a multiplied boss's `maxHp` to the species' own: `keepRaidHp` restores the raid's max hp and recounts hp from the
turn's events. (2) A boss never falls before its battle form: a blow from above the line that would fell it is resolved
again (same actions, same rng) from an hp that lands it just below the line (`holdForForm`), so the boss stands there,
in its form. Raids have no client preview, so no digest is affected.

**End.** A battle still open ends first with `battleEnd { winner: 'draw' }` (nothing written), then one transaction
(tried up to 3 times, 250 / 500 ms apart): `dreamrift.record` (every member who began, the founding leader first, `left`
marking those who left before the end); for each member still
in the run, every depth 1..depth not yet paid to them today (`dreamrift_rewards`, `ON CONFLICT DO NOTHING`): 600 /
1,200 / 2,000 money, a clear 4,000, each x `dreamPayShare(badges)` = (badges + 2) tenths, all of it with the eighth badge, and for a clear
`rarecandy` + `TRAINER_EXP.eliteWin` (the Giant Den pays the same); <!-- amended 2026-12-24: pays by the badges, no Big Nugget --> the flags `dreamrift:lucid`
(a clear) and `dreamrift:deep_sleeper` (clears on 7 distinct days) → achievements `ach_lucid`, `ach_deep_sleeper`; audit
`dreamrift.end`. The final `dreamState` carries each recipient's `result` (reason, depth, time, rank, rewards); the room
closes 60 s later.

**Balance and QA** <!-- added 2026-12-10: the Dreamrift's balance -->. `game/dreamriftSim.ts` plays whole runs headless
from the real pieces (content's days, `DreamRun`, the sides `startDream` builds, core battles with the player side on
core's trainer AI, the real `RaidSession` for the Deep; 2 wild fights per member per stratum, both caches, the run relic
when offered). `pnpm --filter @ewa/server dream:sim` prints the table; `test/dreamrift-balance.test.ts` pins it loosely.
Measured (40 days × 5, AI play): a strong solo crew clears stratum I 95 %, reaches the Deep 68 %, clears 34 %; a weak
solo crew reaches the Deep 54 %; a strong crew of four clears 87 %. Env `DREAMRIFT_DEV` (never in production; `short`
and / or `key=value` pairs) shrinks every dream room for live QA.

**Board.** A run places with depth ≥ 1 and no banned member; its time is the clear's for a clear, else the moment it
reached its deepest floor (lingering or leaving there never beats a crew that got there sooner); a day's board orders
depth desc, time asc
(`GET /dreamrift/board?day=`, top 50 and the caller's best; `GET /dreamrift` top 10). `GET /leaderboard?mode=dreamrift`
ranks players by their best placed run today that they stayed in (`dreamDepth`, `dreamMs`); `bestOf` and the clear days
behind `ach_deep_sleeper` skip runs a player left. Rumours: a world `event` fact a day ("Last night
the one who's asleep dreamt of A, B and C. They say a <boss> waits at the bottom."). Journal: fact kind `dreamrift` from
the day's `dreamrift.end` audits.

### 30.4.12 The Giant Den: a crew down a den of giants <!-- added 2026-12-14: the Giant Den -->

Rules in `00-spine.md` §3.21. The room is `giantDen` (`rooms/DenRoom.ts`), one per crew; the run is the pure `DenRun`
(`rooms/denRun.ts`, no Colyseus, no I/O); the lobby is `rooms/denLobby.ts`, the routes `rest/routes/den.ts`; env
`GIANT_DEN=on|off` (default on; off answers 404 and registers no room).

- **Seats** as the Dreamrift's (§30.4.11): the lobby creates the room with the server ticket and reserves every seat
  server-side; Colyseus' own matchmaking routes are refused without the ticket. Codes are 5 letters, kept in presence
  under `ewa:den:code:<code>` (120 s, refreshed while gathering). Presence `{ roomId, zoneId: the world zone, dream:
  true, den: true }`: out of the world like a dream; the Dreamrift's lookups skip `den`. A dropped socket keeps the seat
  60 s; a reload rejoins through `POST /den/rejoin`; `POST /zone/enter` answers 409 `inDen` while the run lives.
- **State**: the protocol `ZoneState` on the chamber's floor (players, `raid`), so the client's zone code reads it;
  the run goes to each member as `denState` (its own `legendCaught` and `result`).
- **Gathering**: `den { pick }` (1..3 party ids, checked against the party read then), `ready`, `begin` (leader only,
  every present member ready; members not in the room are dropped). `begin` reads every member's party and whether they
  hold this week's legend in one transaction and makes the level-55 copies.
- **Forks**: `den { vote, tunnel }`; closed by the last vote or the 30 s tick; the crew is moved to the chamber floor's
  spawn when the floor changes (movement rejects get a 3 s grace).
- **Chambers**: a `RaidSession` on the floor's boss point with `{ catchWindow, lateJoin, seatScaledHp, catchAll, lobbyFromFirstJoin }` (the lobby timer from the first join, as the Deep's):
  `catchAll` lets every participant throw, not only those whose turn dealt damage (the giant often falls before the
  last fighter acts). `RaidRunner.joinWith(id, copies, now, { catchOrb: 'aether_orb' })` gives each member one catch
  with the den's orb; `virtualOrbs` never touches the bag; `beforeCatch` claims the legend
  (`giantDen.claimLegend`) inside the catch's own transaction and refuses a second claim; `onCaught` hands the creature
  to the run (the swap offer). A member who already holds the legend fights it without a catch. The window closes 4 s
  after the last member who may catch has thrown, else after 60 s. A raid nobody fought opens again with the giant as
  it stood; a raid fought and lost ends the run. Each round's copies flow back into the run (hp, pp, status).
- **End**: one transaction (3 tries with backoff): `den_runs` + `den_members`, each staying member's depths not yet paid
  today (`den_rewards`, the Dreamrift's money / items / trainer exp table), audit `den.end`; then the final `denState`
  carries each member's `result`. The room lingers 60 s.
- Tables (migration 0034_giant_den): `den_runs`, `den_members`, `den_rewards (player, day, depth)`,
  `den_legend_catches (player, week)` PK.
- Tests: `den-run.test.ts` (the pure run), `den.test.ts` (a crew of two clears a shrunk den live: votes, four catches
  with the den orb, a swap, the legend, rewards once, REST refusals and `inDen`).

### 30.4.7 Raids

```ts
// packages/server/src/rooms/raidSession.ts — verbatim
export const RAID_ROUND_MS = 20_000;
export const RAID_LOBBY_MS = 90_000;
export const RAID_MAX_PLAYERS = 4;           // <!-- amended 2026-12-14: giant raids --> was 8: four trainers face a giant
export const GIANT_SEAT_HP: readonly number[] = [0.45, 0.65, 0.85, 1];   // <!-- amended 2026-12-14: giant raids --> the boss bar's share by fighters at the start (seatScaledHp)
export const RAID_CATCH_WINDOW_MS = 60_000;
export const RAID_ENRAGE_HP = 0.30;          // phase 2 below this hpPct
export const RAID_ENRAGE_ATK_STAGES = 2;     // applied once when phase 2 begins
export interface RaidParticipant { readonly playerId: string; ready: boolean; side: Side; pending: Action | null; damage: number; caughtAttempted: boolean }
export class RaidSession {
  constructor(hotspot: RaidHotspot, rng: Rng, content: ContentIndex, now: number);
  join(playerId: string, party: readonly CreatureInstance[], badges: number, now: number): 'ok' | 'full' | 'started' | 'badges' | 'already';
  ready(playerId: string): void;                 // lobby starts the fight when all present are ready or RAID_LOBBY_MS elapse with >= 1 ready
  action(playerId: string, round: number, a: Action): ActionError | 'wrongRound' | null;
  tick(now: number): readonly { readonly to: readonly string[]; readonly msg: ServerMessage }[];   // outbound
  catchAttempt(playerId: string, orb: string): 'ok' | 'noWindow' | 'already' | 'notParticipant';
  leave(playerId: string): void;
  readonly boss: Side;                           // ONE Side shared by every participant's private BattleState
  toState(): RaidState;                          // hpPct, phase, roundEndsInMs, damageBoard
}
```

Mechanics:

- The boss is one `Battler` (`hp = floor(calcMaxHp(base, level) * hpMultiplier)`, `hp` tracked as a raid-side integer; `maxHp` reported to core as that scaled value so `%` chip and `hpAfter` are consistent). Each participant holds a private `BattleState` whose side 1 **is** the shared boss battler object by value copied in before each `resolveTurn` and written back after: `stateP.sides[1].party[0].creature.hp = bossHp` before, `bossHp = result.sides[1]…hp` after, processed **in ascending playerId order** within the round so the outcome is deterministic given the actions. The boss's own move each participant-turn is chosen by core (`chooseNpcAction` against that participant), so the boss acts once per participant per round — this is the shared-boss compromise the spine's §2.11(8) delegates here.
- Round: `RAID_ROUND_MS` collect window → resolve all in order → one `raidEvents { raidId, round, events, stateDigest }` per participant with **their** events, and `RaidState` (`hpPct`, `damageBoard`, `phase`) updated for everyone. A participant with no action by the deadline gets the §30.4.3 auto-action.
- **Boss PP.** The boss acts once per participant per round, so its PP would run out in a few rounds and core's NPC policy would then forfeit the participant's private battle while the boss stands (§2.11 clarifications: no Struggle). The shared boss's move PP is restored to `ppMax` on every copy-in; any client preview of a raid turn applies the same rule. <!-- amended 2026-09-25: server IMPLEMENTATION-NOTES Q15 -->
- Rounds are two-phase — `prepareRound()` (pure) → one transaction (participants locked ascending; creature rows, consumables, rewards) → `commitRound()` — so a failed transaction leaves every private state and the boss unchanged (NON-NEGOTIABLE 1 applied to raids).
- Phase 2 (`hpPct < 0.30`): boss `stages.atk += 2` once (event `statStage cause 'ability'`, `detail 'enraged'` via `abilityTrigger`); nothing else changes.
- Boss defeat → phase 3 catch window `RAID_CATCH_WINDOW_MS`: every participant whose `damage > 0` may `raidCatch` once; each attempt is core's §2.15 with `H = 1` (a defeated boss counts as 1 HP), `statusBonus` from the boss's status, the participant's orb; success inserts a copy for that player (every successful participant gets their own instance — raids are not exclusive). Orb consumed either way.
- Participant faints all six → they remain in the lobby as spectators (`damageBoard` kept, no catch window unless `damage > 0`, which it will be).
- All participants leave/faint before the boss → phase 4 `over`, no rewards. Boss defeat → `RewardsSummary` per participant with `damage > 0`.
- One raid per zone room at a time (`state.raid`), opened when the hotspot's UTC window is open (§30.9.2) and closed at phase 4 or when the window ends with nobody in the lobby.
- **Companions** <!-- added 2026-12-24: raids for everybody --> (route raids and Ewa Utopia's dens; `game/raidCompanions.ts`). When the first trainer joins the lobby the free seats fill: at most two ghosts (teams of trainers who are away, whose best is at most `COMPANION_GHOST_SPAN` 10 levels under the boss; this zone's first; never the owner's own, a blocked trainer's or one who is online; three healed copies, none above the boss's level and none below `companionLevel`, so a weak ghost never takes a stronger local's place), then the people of `raidPeople` (the trainers who live on that route; in Ewa Utopia two of the first four gym leaders) with three grown creatures a tenth under the boss's level. A trainer who joins takes the last companion's seat, and a ghost steps back for its own owner. Companions are participants with a `companion` (ids `npc:<trainer>`, `ghost:<name>`): core's `chooseNpcAction` plays them when the round resolves, each grows giant once (the first in round 2, the next a round later), nobody waits for them, and nothing of them is sent, paid or written. The fight ends when the last real trainer is down.
- The bar a fight starts with is `GIANT_SEAT_HP[trainers - 1] + COMPANION_SEAT_HP (0.13) x companions` of the whole, one at most, so company always helps. A route giant uses no healing move (it acts once against every fighter; the one that is caught still knows it).
- **Pay** <!-- amended 2026-12-24 -->: whoever took off at least `RAID_EARN_SHARE` 5 % of the bar gets `raidMoney(level, those who did)`, the exp, the quest and faction credit and the catch try, once per hotspot and UTC day (`raidDoneFlag`, written with the pay). Joining again that day is helping: no pay, no catch try. The owners of the ghosts in a raid that paid somebody get a `ghost_battles` row of kind `raid`.
- **Giant raids** <!-- amended 2026-12-14: giant raids --> (the user's Dynamax-style request). At most `RAID_MAX_PLAYERS` = 4 trainers. A route raid opens with `seatScaledHp`: when the lobby starts the fight, the boss's max hp becomes `floor(calcMaxHp × hpMultiplier × GIANT_SEAT_HP[n − 1])` for the `n` fighters who start, full (the content multipliers are tuned for four; the Dreamrift's Deep keeps its own formula). A fighter may Gigantify once (`raidAction` with `gigantify: true`, spine §2.11 step 5c, checked by core); the creature row written each round is `creatureOutsideGiant(b)` (hp by ratio to its own max), the Deep's copies too. `RaidState.seats` mirrors each participant's active creature (species, form, shiny, hpPct, giant, out) with the player's name, written only on change. After each committed round every participant gets `raidFeed { raidId, round, hits }` (`raidFeedHits`: per fighter in round order, the move used or null, the damage it took off the boss, crit, effectiveness, `grew` this turn, `giant` now), so each client plays the other trainers' turns on its own arena. Dev only: env `RAID_OPEN_NOW=<hotspotId>` opens that hotspot now and again every 10 minutes, whatever its window (ignored in production).

---

## §30.5 AUTHORITY MATRIX

Every mutable player-visible field, the only writer, and the only wire path that can change the client's copy. "Client" never appears in the writer column.

| Field / row | Writer (server module) | Trigger | Client learns via |
|---|---|---|---|
| `players.money` | `PlayerRepo.addMoney` from shop/market/trade/battle rewards/raid rewards/battle pass/quest and mission claims/daily-login streak/guild founding (5 000) | REST, battle or raid round tx, login | `inventoryDelta.money` / REST response (`inventoryDelta` body on `/guilds`, `/marketplace/*`) |
| `players.x/z/angle/zone_id` | `PlayerRepo.setPosition` from `ZoneRoom` (join fallback, leave, handover ack) | room lifecycle | schema `PlayerState` |
| `players.rating/peak_rating/ranked_matches` | `applyRating` from pvp end | battle end tx | `progressionDelta.rating` |
| `players.trainer_exp` | `addTrainerExp` (battle end, catch, quest claim, daily login, trade, zone restore) | tx | `progressionDelta.trainerExp/trainerLevel` |
| `players.title/motto/body` | REST `POST /profile` (values from the content option lists only) | REST | REST response |
| `players.banned_at/ban_reason/is_admin` | REST admin routes / boot bootstrap | REST | 403 on next request |
| `creature_instances.*` (hp, pp, status, exp, level, moves, ability, held_item, nickname, favorite, locked, species on evolve) | `CreatureRepo.update` from battle tx or the `/creature/:id/*` and `/item/use` REST handlers | tx | `inventoryDelta.creaturesUpdated` / REST |
| `creature_instances.owner_id/slot_kind/slot_index` | `transferCreature`, `moveToSlot`, `reorderParty`, `insert`, `release` | trade/market/party REST/catch tx | `inventoryDelta` / REST |
| `inventory_items.qty` | `InventoryRepo.add` | shop/use/battle/raid/quest/mission/battle pass/daily-login/ground item/`/creature/:id/setup` (equip takes one, returns the old held item) tx | `inventoryDelta.items` |
| `badges` | `ProgressRepo.awardBadge` from league win **only** | battle end tx | `progressionDelta.badges` |
| `story_flags` | `setFlags` from league win, trainer win, ground item, static, quest claim, story beat completion; the live-ops `streak:<n>` / `streak:last:<day>` bookkeeping rows (daily login, §30.9.1) | tx | `progressionDelta.flags` |
| `dex_entries` | `markSeen/markCaught` from battle tx and trade/market receipt | tx | `progressionDelta.dexSeen/dexCaught` |
| `quest_progress` | `advance/claim` from battle tx, interact handlers, REST claim | tx | `progressionDelta.questProgress` |
| `battle_pass` | REST claim / mythical choice | REST | REST response |
| `listings/bids` | `MarketRepo.*` | REST + expiry job | REST |
| `friendships/messages/guilds/guild_members` | `SocialRepo.*` | REST | REST |
| `refresh_tokens` | `AuthRepo.*` | REST auth | tokens in response |
| `SpawnState.*` | `SpawnDirector` | tick / engage | schema |
| `PlayerState.x/z/angle/moving/running/seq` | `ZoneRoom.onInput` after `validateInput` | `input` | schema |
| `PlayerState.emote` | `ZoneRoom` on `emote` (allow-list 1..6, cleared at 2 s) | `emote` | schema |
| `PlayerState.body/guildTag/name` | copied from rows at join; `body` re-read after `POST /profile` via `presence.publish('ewa:profile', …)` | REST | schema |
| `RaidState.*`, `BattleSummary.*` | `RaidSession`, `BattleCoordinator` | tick | schema |

<!-- amended 2026-09-25: the money / inventory / story_flags writer lists were incomplete against the implemented server (raid rewards, mission claims, daily-login streak, guild founding, setup equip) — a matrix that claims to name "the only writer" must name all of them -->
The `50-verification-budget.md` authority test fabricates every `CLIENT_MESSAGES` type (including well-formed `battleAction` for another player's battle, `handoverAck` without a reservation, `engageSpawn` for a spawn outside AOI) and every REST body with adversarial values, then diffs the database against a snapshot: **zero rows changed** except `audit_log`, `players.last_seen_at`, and the attacker's own rate-limit kicks.

### 30.5.1 Adversarial test list — expected server response

| # | Attack | Server response | Persisted effect |
|---|---|---|---|
| 1 | Client sends a `progressionDelta`/`inventoryDelta`-shaped message to the room | No handler for that type → the `'*'` handler counts it (`metrics.unknownMessages += 1`), no reply; 5 in 10 s → `client.leave(4003)` | none |
| 2 | `battleAction` with another player's `battleId` | `error { code: 'notFound' }` (identical to a missing id) | none |
| 3 | `battleAction` with own `battleId`, `turn` ≠ collecting turn | `error { notAllowed, 'wrongTurn' }` | none |
| 4 | `battleAction` `move` not in active moves / pp 0 / choice-locked | `error { notAllowed, <ActionError> }` from `validateAction` | none |
| 5 | Speed hack: `dtMs` honest, `dist` > cap | `speed` reject; avatar stays; `seq` echoed → client snaps | none (30 in 10 s → kick + `movement.kick` audit) |
| 6 | dt inflation: `dtMs = 100` every 33 ms | budget falls below −100 ms within 4 inputs → `dtBudget` reject on every input thereafter until budget refills at 50 ms/tick | none |
| 7 | Teleport: `x/z` far away in one input | `speed` reject (distance/dt) | none |
| 8 | Teleport via `handoverAck` to a room the player never reserved | destination `onJoin` fails `badHandover` (403); the seat was never reserved so the join itself is refused by Colyseus | none |
| 9 | Walk into water/void/prop | `unwalkable` reject | none |
| 10 | Negative or zero `qty` on `/shop/buy`, `/shop/sell`, `/item/use` | zod `min(1)` → 400 `invalidPayload` | none |
| 11 | `/shop/buy` with `qty * price > money` | `InsufficientFunds` → 409; tx rolled back | none |
| 12 | `/shop/sell` an item not owned / qty > owned | `InventoryRepo.add` would go negative → 409 | none |
| 13 | Duplicate catch: `catch` action twice in one turn, or a second `battleAction` after the first | step 4 `alreadySubmitted` → `notAllowed` | one orb deducted, one catch rolled, at most one insert (insert is inside the same tx as the roll) |
| 14 | Replayed `raidCatch` | `catchAttempt` → `'already'` → `notAllowed` | one orb, one roll |
| 15 | `interact`/`engageSpawn` on an id outside the 3×3 AOI | `notFound` | none |
| 16 | `engageSpawn` on an engaged spawn | `busy` | none |
| 17 | Replayed / reordered `input` (`seq` ≤ last) | dropped silently | none |
| 18 | `chat` > 120 chars / control chars / 5th message in 4 s | zod 400-equivalent `invalidPayload` / sanitiser strips / `rateLimited` and dropped | none (chat is never persisted) |
| 19 | Join a gated zone room directly with a valid token but no badge | `onAuth` → 401 `ServerError`; REST `/zone/enter` refuses earlier with 403 `gated` | none |
| 20 | Marketplace: bid on own listing / below minimum / after expiry / two bids racing | `SelfBid`/`BidTooLow`/`ListingClosed` → 409; the racing pair serialise on `FOR UPDATE`, exactly one wins | one bid row; loser's money untouched |
| 21 | Trade: modify offer after confirming, or `tradeConfirm` with a stale `offerHash` | phase reset to `open` (both confirmations cleared) / `notAllowed 'staleOffer'` | none until both confirm the same hash |
| 22 | Release / list / trade a `locked` creature or the last party member | repo throws `Locked`/`PartyMinimum` → 409 | none |
| 23 | Forged JWT (wrong secret / expired / `aud` mismatch) | REST 401; room `onAuth` 401 | none |
| 24 | Refresh token reuse after rotation | `rotateRefresh` returns null → 401 and `revokeAll(playerId)` (token theft response); audit `auth.refreshReuse` | all refresh tokens of that player revoked |
| 25 | Register 6th account from one IP within an hour | 429 `rateLimited` | none |
| 26 | Create or join a zone room directly through Colyseus' `POST /matchmake/*` routes (any options, any shard) | `onCreate`/`onAuth` without the join ticket → `ServerError(403, 'noTicket')` (§30.2.6) | none |
| 27 | `POST /zone/enter` for an ungated zone that is not the player's current zone (REST "fast travel") | 409 `wrongZone`, no seat | none |
| 28 | `POST /marketplace/list` of a party member during a live battle | 409 `inBattle` (§30.6.3) | none |

---

## §30.6 REST — Fastify 5

### 30.6.1 Plugins and hooks (registration order)

1. `@fastify/cors` `{ origin: env.CORS_ORIGINS.split(','), credentials: false, methods: ['GET', 'POST'] }` — exact-origin match; no wildcard in production (boot refuses `*`).
2. `@fastify/jwt` `{ secret: env.JWT_SECRET, sign: { expiresIn: env.JWT_ACCESS_TTL_S, iss: 'ewa-server', aud: 'ewa' }, verify: { allowedIss: 'ewa-server', allowedAud: 'ewa' } }`. Payload type `{ sub: playerId, usr: username, adm: boolean }`.
3. `fastify.decorate('requireAuth', async (req) => { await req.jwtVerify(); const banned = await banCache.isBanned(req.user.sub); if (banned) throw 403 })` — used as `onRequest` on every route in the §4.7 table marked `bearer`. `banCache` is refreshed from `players.banned_at` every 30 s and invalidated immediately by the admin ban route.
4. `fastify.decorate('requireAdmin', …)` — `requireAuth` + re-reads `is_admin` from the row (never trusts the token's `adm` claim for admin routes; the claim exists only so the client can show the panel).
5. Body validation: every route declares `schema: { body: zodToJsonSchema? }` — **no**: Fastify's Ajv path is bypassed. Instead each handler begins `const body = Schema.parse(req.body)` with the zod schema from `packages/protocol/src/rest.ts`; a `ZodError` is mapped by `setErrorHandler` to `400 { code: 'invalidPayload', issues }`. Responses are `Schema.parse`d in `NODE_ENV !== 'production'` (catches a handler leaking a field) and passed through in production.
6. `setErrorHandler`: `PersistError` (spine §5.5 codes) → `NotFound` 404, `Forbidden` 403, `InvalidArgument` 400, every other code (`InsufficientFunds`, `InsufficientItems`, `InventoryOverflow`, `BidTooLow`, `BidAboveBuyNow`, `ListingClosed`, `ListingHasBids`, `NoBuyNow`, `SelfBid`, `NotOwner`, `Locked`, `PartyMinimum`, `PartyFull`, `InvalidSlot`, `InvalidReorder`, `NotInEscrow`, `UsernameTaken`, `EmailTaken`, `AlreadyFriends`, `GuildFull`, `AlreadyInGuild`, `NotGuildMember`, `GuildNameTaken`, `AlreadyClaimed`) → 409 `{ code }`; `RateLimited` → 429 with `retry-after`; `ZodError` → 400 `invalidPayload`; `@fastify/jwt` errors → 401; everything else → 500 `{ code: 'internal' }` with the pino error id, never the message. <!-- reconciled 2026-09-18: the closed code list from the implemented persist -->
7. `onRequest`: `req.log` child with `{ reqId, playerId? }`; `onResponse`: `metrics.rest[route].count/ms`.
8. `trustProxy: env.TRUST_PROXY === 'false' ? false : env.TRUST_PROXY` on the Fastify constructor; `req.ip` is used for IP-keyed limits only.
9. Body limit 64 KiB; `GET` responses paginated at `pageSize ≤ 50` everywhere.

### 30.6.2 Auth

```ts
// packages/server/src/rest/auth.ts — verbatim
import { hash, verify } from '@node-rs/argon2';
import type { Algorithm, Options } from '@node-rs/argon2';
const ARGON2ID = 2 as Algorithm;   // Algorithm.Argon2id — the package's enum is an ambient `const enum`, unusable under isolatedModules (amended 2026-09-25, server IMPLEMENTATION-NOTES)
export const ARGON2: Options = { algorithm: ARGON2ID, memoryCost: 19456, timeCost: 2, parallelism: 1, outputLen: 32 };
export function hashPassword(pw: string): Promise<string>;          // hash(pw, ARGON2) — PHC string, 16-byte random salt from the library
export function verifyPassword(phc: string, pw: string): Promise<boolean>;   // verify(phc, pw); never compares strings
export const ACCESS_TTL_S = 900;
export const REFRESH_TTL_D = 30;
export interface TokenPair { readonly access: string; readonly refresh: string }   // refresh = 32 random bytes, base64url; stored as sha-256 hex
export async function issueTokens(tx: Tx, fastify: FastifyInstance, player: { id: string; username: string; isAdmin: boolean }): Promise<TokenPair>;
/** Rotating: the presented token is revoked (revoked_at = now) and a new one issued in the same tx. Reuse of a revoked token → revokeAll + null. */
export async function rotateTokens(tx: Tx, fastify: FastifyInstance, refresh: string): Promise<TokenPair | null>;
```

- `POST /auth/register`: `username` `/^[a-z0-9_]{3,20}$/` (stored as given; `username_lower` for uniqueness), `email` zod `.email()` lowercased, `password` 8..128, `starter ∈ {bramblecub, glimfin, cindercap}`. One tx: `players.create`, starter `creatures.insert` at level 5 (`moves` = species default 4, `ability` index 0, `hp = maxHp`), `inventory.add` `potion 5`, `spark_orb 10`, `markSeen/markCaught(starter)`, `issueTokens`. Duplicate username/email → 409 `{ code: 'taken', field }` (both checked by the unique index; the error is mapped, never pre-checked-then-inserted).
- `POST /auth/login`: `byUsername(lower)`; on a missing row still run `verifyPassword` against a fixed dummy PHC so timing does not reveal existence; 401 `{ code: 'badCredentials' }` for both cases; `banned_at` → 403 `{ code: 'banned', reason }`; `last_seen_at = now`; `dailyLogin` trainer exp if the UTC day changed (§30.9.1).
- `POST /auth/refresh`, `POST /auth/logout` (revokes the presented refresh token; the access token expires by itself within 15 min).
- Phase C6 email routes (spine §4.7 rows, `email_tokens` §5.1): registration issues a 48 h verification token in its transaction and mails the link after commit. `POST /auth/forgot` lowercases the address, applies the per-address cap (`forgotEmail`) silently, and for a known unbanned account issues a 30 min reset token + audit `auth.forgot`. `POST /auth/reset` hashes the new password first (so an unknown token costs the same), then in one tx: `consumeEmailToken(reset)` under `FOR UPDATE` → `setPasswordHash` → `revokeAll` refresh tokens → `markEmailVerified` → audit `auth.passwordReset`. A new token of a kind supersedes (marks used) every older unused one of that kind. Tokens are 32 random bytes base64url, stored as sha-256 hex, single use.

### 30.6.3 Route table

The §4.7 table is the route table; this section only pins behaviours the table leaves to the server:

- `GET /me` returns the spine §4.7 shape: `presence: { roomId: string | null; zoneId; shard }` (from `PresenceStore`/`presence.get`; `zoneId` falls back to the row's `zone_id` when offline) for the client to `POST /zone/enter` after a reload, plus `battlePass`, `quests` (all `QUESTS` filtered by `requires` satisfied, with progress rows; daily/weekly synthetic quests included), `flags`, `badges`, `unreadDm`, `friendRequests`, `liveOps` (§30.9 summary). <!-- reconciled 2026-09-18: OQ 3 -->
- `POST /party/*`, `/creature/:id/*`, `/item/use`, `/heal`, `/shop/*` and `/marketplace/list` are refused with 409 `{ code: 'inBattle' }` while `PresenceStore.battleOf(playerId) !== null` — REST may not mutate or escrow a creature that is being projected in a live battle (a listed-then-bought creature would otherwise receive the battle transaction's hp/exp write under its new owner). A raid participant counts as in battle from the fight's start to the catch window. <!-- amended 2026-09-25: server IMPLEMENTATION-NOTES Q6, Q14 --> The check reads presence (in-memory or Redis), which the room updates at battle start/end.
- `/heal`: player must currently be in a zone room whose `zone.healer === true` (presence lookup); heals `hp = maxHp`, `status = []`, `pp = ppMax` for every party member; free.
- `/creature/:id/evolve { into }`: `into` must equal `applyExp(...)`-style readiness: `species.evolution` resolves to `into` at the current level and ability (split branch by ability, default last); performs core `evolve`, `markSeen/markCaught(into)`, audit `creature.evolve`.
- `/creature/:id/moves { moves }`: 1..4 unique ids, each in `learnableMoves` with `level <= creature.level`; kept slots keep their `pp`, new slots get `pp = ppMax = move.pp`.
- `/item/use`: `rareCandy` applies `applyExp(c, expToLevel(level + 1) - exp)`; `repel`/`lure` set a `presence` key `ewa:repel:<playerId>` with the step count that `SpawnDirector.engage` and the client-side encounter filter consult (repel: wild spawns below the lead's level refuse engagement — `'notFound'`-equivalent `toast`); `escapeRope` teleports to the zone's arrival point (`arrivalPoint`, spine §3.1 — on a route that is its spawn) via the room (`presence.publish('ewa:teleport')`), only in a `route` zone <!-- amended 2026-10-06: town arrival point -->.
- `/shop/:zoneId` prices: `ConsumableDef.price`/`OrbDef.price` from content; `stock = zone.shop ?? SHOP_STOCK_DEFAULT` when `zone.shop !== null`, 404 when the zone has no shop. Sell = `sellPrice`. Held items (`ItemDef.price !== null`) are sold only in `solenne`.
- `/players/:username`: `toPublic(row)` + showcase (≤ 3 `favorite` party members, `ownerId` nulled). Unknown → 404. Banned players return 404 too.
- `/leaderboard`: top 100 by `rating` desc (ties by `peak_rating`, then `username_lower`), or by dex caught count, or `trainer_exp`, or (Phase D14 `towerStreak`) by `player_streaks.best` desc (then `current`, then `username_lower`; players with best > 0 only); banned excluded; `page` of 25. Every row carries `towerBest` / `towerCurrent`.
- Creature history <!-- added 2026-10-20 -->: the battle transaction adds `badge { badge }` to every persisted creature of the winning side's party when a league win awards a badge, `champion` when it sets `champion:zeon:beaten`, and `legendary { species, caught }` when a legendary static is won or caught; `POST /creature/:id/evolve` adds `evolved { from, into }`; persist adds `met` at insert and the change of hands at transfer. `GET /creature/:id/history` reads `creatureRepo.history`.
- **Verified speedruns <!-- added 2026-10-20 -->.** The server keeps the time (`game/speedrun.ts`, persist `RunRepo`): a zone room starts the play clock when it has taken a player (`runs.start`, which keeps a running clock, so a crossing never pauses it) and stops it when the player leaves the world (not on a handover); an arena room starts and stops it the same way. At boot every running clock is stale and stops without banking the gap. Splits are written in the transaction of the moment: `beat:<id>` in `completeBeatInTx`, `badge:<id>` next to the only badge write, `champion` with the Champion's flag. A run counts when it holds the first beat's split (`RUN_START_SPLIT`): an account already past it when the clock arrived stays off the board. No client time is ever read; every battle of a run is in `battle_history` and replays.
- **Challenge modes <!-- added 2026-10-20 -->.** The run is story flags (content `challenge.ts`): a mode flag (`challenge:nuzlocke` / `challenge:hardcore`, from `POST /auth/register { challenge }` or `POST /challenge` before the first badge and before anything has fallen) until a result flag (`challenge:cleared` when the run beats the Champion, `challenge:failed` when nothing is left that has not fallen). While active: the battle start transaction (`loadPlayers` with the zone for wild and static battles, and the raid join) reads the run; a zone's first wild encounter sets `challenge:met:<zone>` (sent as a progressionDelta) and only that battle has `canCatch`; a raid's catch window is closed once the zone's encounter is spent, and an attempt spends it; Hardcore's battle bag is the orbs only (`orbsOnly`, kept after every refresh; a raid refuses bag items); a creature written with hp 0 gets `FALLEN_RIBBON`. `POST /party/withdraw`, the box side of `/party/swap`, `/creature/:id/evolve` and `/item/use` (a revive included) answer 409 `fallen`; `/heal` skips the fallen; a fallen creature cannot be listed or offered in a trade, and never fights as an arena or tower copy. A failed run rewrites the fallen with `FALLEN_MEMORIAL_RIBBON` (no rule reads it), so the account plays on.
- Battle replays <!-- added 2026-10-20 -->: `POST /history/battles/:battleId/share` loads the caller's own row, replays it (`replayBattle` over `start` + `seed` + `actions`) and refuses it unless it reaches `final_digest`; it then anonymises `start` (`game/replay.ts` `anonymiseStart`), replays that to its own final digest, and stores the frozen `SharedReplay` under a fresh `randomBytes(9).toString('base64url')` token (a token taken by another share is retried), audit `battle.share`. A second share of the battle returns the first token. `GET /replay/:token` is public (no bearer) and reads only `battle_shares`, so a share outlives the history page it came from. Labels: the sharer's username for their side, the history row's `opponent` for a player or NPC opponent, null for a wild side.
- Admin: `GET /admin/players?q=` uses `ILIKE '%' || escapeLike(q) || '%' ESCAPE '\'` on `username_lower`; ban writes `banned_at/ban_reason`, revokes refresh tokens, publishes `ewa:kick` so every room drops the player within one tick, audit `admin.ban`. Admins cannot be banned (409).

### 30.6.4 Rate limits

```ts
// packages/server/src/rest/rateLimit.ts — verbatim; pure sliding window, injected clock
export interface Limit { readonly max: number; readonly windowMs: number }
export const LIMITS = {
  // the per-IP rows leave room for one address shared by many players (a school, a mobile carrier's NAT; amended 2026-12-24)
  register:  { max: 60, windowMs: 3_600_000 },   // per IP
  login:     { max: 10, windowMs: 900_000 },     // per username_lower and address (amended 2026-12-25)
  loginName: { max: 100, windowMs: 900_000 },    // per username_lower over every address (added 2026-12-25)
  loginIp:   { max: 150, windowMs: 900_000 },    // per IP (both must pass)
  refresh:   { max: 600, windowMs: 900_000 },    // per IP
  listing:   { max: 5,  windowMs: 3_600_000 },   // per player (MARKET.listMaxPerHour)
  bid:       { max: 30, windowMs: 3_600_000 },   // per player (MARKET.bidMaxPerHour)
  message:   { max: 20, windowMs: 60_000 },      // DMs per player
  friendReq: { max: 20, windowMs: 3_600_000 },
  block:     { max: 100, windowMs: 3_600_000 },  // POST /social/block (added 2026-12-25)
  report:    { max: 10, windowMs: 3_600_000 },   // POST /social/report (added 2026-12-25)
  deleteAccount: { max: 10, windowMs: 900_000 }, // POST /me/delete per player (added 2026-12-27)
  feedback:  { max: 10, windowMs: 3_600_000 },   // POST /feedback per player (added 2026-12-27)
  clientError: { max: 120, windowMs: 3_600_000 }, // POST /client-errors per IP (added 2026-12-27)
  arrival: { max: 120, windowMs: 3_600_000 }, // POST /arrivals per IP (added 2027-01-01)
  openRun:   { max: 6,  windowMs: 60_000 },      // POST /dreamrift/open, /den/open (added 2026-12-25)
  guildOp:   { max: 10, windowMs: 60_000 },
  restRead:  { max: 240, windowMs: 60_000 },     // every GET, per player
  restWrite: { max: 60,  windowMs: 60_000 },     // every other POST, per player
  forgot:    { max: 20, windowMs: 3_600_000 },   // POST /auth/forgot per IP (429)
  forgotEmail: { max: 3, windowMs: 3_600_000 },  // reset mails per address: over it 204 and nothing sent
  emailToken: { max: 100, windowMs: 900_000 },   // POST /auth/reset + /auth/verify per IP
  resend:    { max: 3,  windowMs: 3_600_000 },   // POST /auth/resend per player
  replay:    { max: 60, windowMs: 60_000 },      // GET /replay/:token per IP (public; added 2026-10-20)
  weather:   { max: 20, windowMs: 60_000 },      // GET /weather/cities per player (each one an Open-Meteo request; added 2026-10-20)
  llm:       { max: 30, windowMs: 60_000 },      // GET /npc/llm/gate per player (each one a call to the NPC model; added 2026-12-24)
  // room messages (per client), from the spine §4.3, restated so one table holds them all:
  input:     { max: 30, windowMs: 1_000 },
  emote:     { max: 1,  windowMs: 1_500 },       // spine §4.3: 1 per 1.5 s (reconciled 2026-09-18: the earlier 6 / 5 s row is gone)
  chat:      { max: 4,  windowMs: 4_000 },
  interact:  { max: 4,  windowMs: 1_000 },
  engageSpawn: { max: 2, windowMs: 1_000 },
  battleAction: { max: 4, windowMs: 1_000 },
  battleResync: { max: 4, windowMs: 1_000 },
  challenge: { max: 3,  windowMs: 5_000 },
  tradeRequest: { max: 3, windowMs: 5_000 },
  raid:      { max: 4,  windowMs: 1_000 },
} as const satisfies Record<string, Limit>;

export interface RateLimiterState { readonly windows: Map<string, number[]> }   // key -> sorted timestamps within window
export function createLimiterState(): RateLimiterState;
/** true = allowed (timestamp recorded); false = over limit (not recorded). Prunes timestamps older than windowMs. */
export function allow(s: RateLimiterState, key: keyof typeof LIMITS, now: number): boolean;
export interface RateLimiter { allow(scope: string, key: keyof typeof LIMITS, now: number): Promise<boolean> }  // scope = ip or playerId
export function localRateLimiter(clock: () => number): RateLimiter;                     // in-process Map<scope, RateLimiterState>, swept every 60 s
export function presenceRateLimiter(p: Presence, clock: () => number): RateLimiter;    // hincrbyex(`ewa:rl:${scope}:${key}:${bucket}`, …) fixed 1 s sub-buckets summed over the window
```

`localRateLimiter` ships and is used when `REDIS_URL` is absent; `presenceRateLimiter` when present (limits are then cluster-wide). Room messages use the per-client `RateLimiterState` in `userData` (one process owns a client, so no presence round trip). Over-limit room messages are dropped with **one** `error { code: 'rateLimited' }` per window (a flag in the state), never one per drop.

**One address, many players (2026-12-24).** An IPv6 address counts by its /64 (`ipScope`). Sockets are capped at 100 per address (`MAX_SOCKETS_PER_IP`), the address being the last hop of `X-Forwarded-For` (`socketIp`), never a header the client wrote. Password hashes run on two worker threads with at most 60 waiting (`rest/hashPool.ts`); past that `/auth/register`, `/auth/login` and `/auth/reset` answer 503 `serverBusy` with `retry-after: 5`. A zone room drops a client that sends more than 400 messages in a second.

**The NPC model (2026-12-24).** The client calls llama.cpp directly, so the public proxy asks the game server first (`forward_auth` on `GET /npc/llm/gate`, bearer): 204 inside the player's `llm` limit, else 401 or 429, and the client falls back to its templated line. Only `POST /npc/llm/v1/chat/completions` is public.

**Names (2026-12-24).** `POST /auth/register` and `POST /guilds` (name and tag) refuse a name that reads as the people who run the game (400 `reservedName`) or holds a blocked word (400 `blockedWord`), `chat/names.ts`; the register answer carries `field: 'username'`. A motto goes by the blocked words too.

### 30.6.5 Chat filter — the legacy approach as data

```ts
// packages/server/src/chat/blocklist.ts — the BLOCKED_WORDS list from legacy chatFilter.js, verbatim, as data
export const BLOCKED_WORDS: readonly string[];            // 19 entries, lowercase — the legacy chatFilter.js list has 19 (amended 2026-09-25, server IMPLEMENTATION-NOTES Q1)
export const LEET_MAP: Readonly<Record<string, string>> = { '3': 'e', '4': 'a', '0': 'o', '1': 'i', '@': 'a', '$': 's', '!': 'i', '+': 't' };
// packages/server/src/chat/filter.ts
export function normalizeLeet(s: string): string;                 // lowercase; LEET_MAP per char; then 'ph' -> 'f'
export function containsBlocked(s: string): boolean;              // a word of the list on a plain reading of s (amended 2026-12-25, below)
export function censor(s: string): string;                        // replaces each match in the ORIGINAL string with '*' × match.length
export function sanitizeChat(s: string): string | null;           // strip controls, every format character (\p{Cf}: zero width, direction marks) but the joiner between two pictures, letters that draw nothing; at most two marks on a letter; collapse whitespace runs to one space; trim; null when empty or > 120 (amended 2026-12-25)
```

Overworld `chat`: `sanitizeChat` → null → dropped; else `censor` (soft) → re-broadcast **only to viewers whose 3×3 contains the sender** via `client.send('chat', …)` — chat rides the AOI, not `broadcast`, so a 200-player zone does not fan out 200×. Message shape: the spine §4.4 variant `{ type: 'chat', id, name, text }`. Never persisted. <!-- reconciled 2026-09-18: OQ 2 — the variant exists; no toast fallback --> DMs (`POST /messages/:username`): `containsBlocked` → 400 `{ code: 'blockedWord' }` (hard reject, as legacy did for DMs), otherwise stored verbatim after `sanitizeChat` with the 300 cap.

**The plain reading** <!-- amended 2026-12-25: fair play -->: accents off, look-alike letters of other alphabets as ours, `LEET_MAP`, a repeated letter as one. A word counts with up to three signs between its letters, wherever it stands in a longer word; the ones that sit inside harmless words (`WHOLE_WORDS`) count alone, with a listed ending. Spelled out with spaces it counts only when every piece is one letter. `MORE_WORDS` adds a few to the legacy list (threats, Dutch). Chat, DMs, mottos, creature nicknames, camp and guild names and the guild message all go through `sanitizeChat`; everything that stays is refused with a blocked word in it, chat is starred.

The patterns are compiled once at module load from the data lists; adding a word is a data change with a unit test asserting `containsBlocked('f.u.c.k') === true` and `containsBlocked('scunthorpe') === false` (whole-word boundary).

### 30.6.6 String hygiene

Every user-supplied string that reaches SQL `LIKE`/`ILIKE` passes through `escapeLike` (persist) and the query appends `ESCAPE '\'`. There is no `$regex`/`RegExp` construction from user input anywhere in `@ewa/server`; the chat filter's regexes are built from the constant blocklist only. Usernames in URLs (`/players/:username`, `/messages/:username`) are lowercased and matched by equality on `username_lower`, never `LIKE`. `search` on `/marketplace` and `/guilds` is capped at 32 chars before escaping.

### 30.6.7 Bans

`banCache: Set<playerId>` per process, rebuilt from `players where banned_at is not null` every 30 s and on `presence.subscribe('ewa:ban')`. `beforeUpgrade` cannot know the player yet (no token parsed at upgrade), so the socket-level check is IP-count only; the player-level ban check runs in `onAuth`.

### 30.6.8 An account deleted, a word to us, faults of the game <!-- added 2026-12-27: launch basics -->

- **`POST /me/delete { password }`** → 204, for good and at once (10 tries a quarter of an hour). 403 `wrongPassword`, 409 `inBattle`. The player is banned in the cache and kicked first; the route waits up to 5 s until they are out of the world, then `AccountRepo.erase` runs in one transaction: bids on their listings and bounties on their ghost are paid back, a listing they led goes on without bids, their guild gets another leader, the camp is free, and `players` is deleted with everything that cascades. Where only their name was written (creature histories, ghost and camp fights, shared replays, companions' books, camp walls, journals, the audit log) stands "a trainer". A new column that keeps another player's name belongs in `takeNameDown`; `account.test` (persist) searches every text column for the name and the id.
- **`POST /feedback { kind: 'bug' | 'idea' | 'other', text ≤ 1000, page, build, quality }`** → 204 (10 an hour): kept with the zone and the browser ("Chrome 140, Windows").
- **`POST /client-errors { kind: 'error' | 'promise' | 'render' | 'gpu', message ≤ 300, stack ≤ 4000, page, build }`** → 204, without an account (120 an hour per address). One row per version, kind, message without its numbers and first lines of the stack, with a count. Addresses, tokens, ids and query strings are taken out; who it happened to is not stored. At most 500 different ones: the one that was quiet longest makes room.
- **Admins.** `GET /admin/feedback` → `{ notes, faults }`, `POST /admin/feedback/close { what: 'note' | 'crash', id }`; a repaired fault that happens again is back on the list.
- **How long.** The hourly purge (`jobs/tokenPurge.ts`) drops faults that were quiet for 90 days and closed notes older than a year. The privacy page (`20-client.md` §20.9.17) names both: change them together.

### 30.6.9 Who comes from where <!-- added 2027-01-01: visitors -->

- **`POST /arrivals { from }`** → 204, without an account (120 an hour per address): one more visit for the UTC day and the source (protocol `ARRIVAL_SOURCES`). Programs that fetch pages or draw a preview of a link (by their user agent) get the 204 and are not counted. Nothing else is stored: no address, no browser, no id.
- **`POST /auth/register`** takes an optional `from` (absent: `direct`), kept in `player_arrivals` to count three steps, each once, on the day of the sign-up: the first battle the player finishes (`battleSession`), there again on the next UTC day, there again on day 7 to 13 (both in `dailyLogin`, so a login and a join count alike). Accounts from before 0050 have no row and count nowhere.
- **Admins.** `GET /admin/arrivals` → `{ rows: [{ day, source, visits, signups, battled, nextDay, weekLater }] }`, ninety days, newest first.
- **How long.** The hourly purge drops `player_arrivals` 14 days after the sign-up (`ARRIVAL_KEEP_DAYS`): then nothing more is counted with it. The totals stay. The privacy page names it.

---

## §30.7 SOCIAL

### 30.7.1 Friends

`friendships` rows keyed `(requester, addressee)`. Request: target exists, not self, not banned, ≤ 100 accepted friends for both players (409 `friendLimit`, checked on request and on accept); a reverse pending request is accepted instead of refused (spine §5.2 `requestFriend`, `friendships_pair_uq`) <!-- amended 2026-09-25: "no row in either direction" contradicted the spine's requestFriend; server IMPLEMENTATION-NOTES Q4 -->. Accept: only the addressee of a `pending` row; sets `accepted`. Decline/remove: deletes the row (either party). `GET /friends` returns `FriendView { id, username, title, body, online: boolean, zoneId: ZoneId | null, inBattle: boolean, lastSeenAt }` — `online/zoneId/inBattle` come from `PresenceStore` (§30.7.4), never from the DB. Friend gifts (legacy `/friends/gift`) are **not** carried; trades exist.

### 30.7.2 DMs (persisted)

`POST /messages/:username`: <!-- amended 2026-10-28: talking to other players --> accepted friends, or any player when the recipient's `players.dms_from` is `'everyone'` (the default; `'friends'` closes it) and neither has blocked the other (`player_blocks`, migration 0026); otherwise 409 `dmsClosed`, the same code whichever the reason; `sanitizeChat` (300 cap) + `containsBlocked` reject; insert `messages`; if the recipient is online, `presence.publish(`ewa:dm:${toId}`, { id, fromId, fromName, text, sentAt })` and the recipient's room forwards it as the spine §4.4 variant `dm { id, fromId, fromName, text, sentAt }` (`sentAt` unix ms). <!-- reconciled 2026-09-18: OQ 2 --> **Blocks** (`POST /social/block` · `/unblock`, ≤ 200 each): a block ends a friendship or a pending request between the two and works both ways: DMs (`dmsClosed`), friend requests (409 `requestRefused`), and in the zone room challenges and trade requests (`error notAllowed unavailable`) and world chat (not delivered to either). The routes publish `ewa:blocks { blockerId, blockedId, on }`; every zone room keeps the block peers of its players (loaded at join). `GET /conversations` lists the caller's threads newest first, one per other player.

**30.7.2a Watching battles** <!-- added 2026-10-28 -->. `BattleSummary.field` / `trainers` / `angle` are written at the start and the field and `turn` after every committed turn (`BattleHost.onTurn`), from protocol `watchField`; after the turn's `battleEvents`, every player in the room within `SPECTATE_RANGE_M` (40 m) of the battle who is not one of its fighters gets `battleWatch { battleId, turn, events }`, the turn projected by `watchEvents`: switch-ins and form changes with the battler's look, moves, misses, hits with the target's hp as a percentage, effectiveness and crit, heals, statuses, faints, the catch, fleeing, forfeits and the end. Never exp, exact hp, bench, held items or nicknames: only what both fighters see.

`GET /messages/:username?before=&limit` pages by `sent_at desc` from `messages_pair_idx` (both directions merged in SQL). `POST /messages/read { username }` sets `read_at = now` on every unread row from that sender. Unread count is `count(*) where to_id = me and read_at is null` via `messages_to_unread_idx`, included in `GET /me`.

### 30.7.3 Guilds

```ts
export const GUILD = { createCost: 5000, maxMembers: 50, tag: /^[A-Z0-9]{3,4}$/, name: { min: 3, max: 24 }, motd: 200, roles: ['leader', 'officer', 'member'] as const } as const;
```

- Create: `socialRepo.createGuild({ leaderId: me, name, tag })` — charges `GUILD_CREATE_COST` 5000 in the same tx (409 `InsufficientFunds`), inserts `guilds` (`leader_id = me`) and the `leader` member row; `tag` `/^[A-Z0-9]{3,4}$/` (spine §4.7 — reconciled 2026-09-18, OQ 5: the spine regex is now `{3,4}`), unique (409 `GuildNameTaken` for name or tag). One guild per player (`guild_members_player_uq`, 409 `AlreadyInGuild`).
- Join: open join in v1 (no invites); refused at 50 members (409 `guildFull`) or when already in a guild.
- Leave: a leader may leave only after `promote` handed leadership to another member (409 `leaderMustPromote`); the last member leaving deletes the guild.
- Kick: `leader` may kick anyone but themselves; `officer` may kick `member`. Promote: `leader` → any member to `officer`, or an officer to `leader` (the caller becomes `officer`). Demote <!-- added 2026-12-23 -->: `leader` → an `officer` back to `member` (409 `notOfficer` for a member, 400 for yourself); the player gets a `toast` if online. All under one tx with `lock` on the guild row (`select … for update`).
- Guild message (`motd`) <!-- added 2026-12-23 -->: the leader and officers write it (403 for a member). The DM filter: `sanitizeChat` (≤ `GUILD.motd` 200, trimmed) + `containsBlocked` (400 `blockedWord`); empty clears it. A changed, non-empty message is a `toast` to every other member online, published on the per-player push topic (`arenaTopic`), which every room holding the player forwards.
- `PlayerState.guildTag` is set at room join from the member row and refreshed by `presence.publish('ewa:profile', { playerId })` on any guild change.
- Guild chat, guild bank, wars: not in v1 (cut deliberately).

### 30.7.4 Presence — keyed by playerId, pure, unit-tested

```ts
// packages/server/src/rooms/presenceStore.ts — verbatim; pure, no I/O. The process-local half.
export interface PresenceEntry { readonly roomId: string; readonly zoneId: ZoneId; readonly shard: number; battleId: string | null; tradeId: string | null; readonly since: number }
export class PresenceStore {
  /** Returns the previous room if the player was already present elsewhere (caller kicks it). Multi-tab collapses: one entry per player. */
  enter(playerId: string, e: PresenceEntry): PresenceEntry | null;
  leave(playerId: string, roomId: string): boolean;          // false when the player is in a different room now (stale leave — ignored)
  get(playerId: string): PresenceEntry | null;
  isOnline(playerId: string): boolean;
  setBattle(playerId: string, battleId: string | null): void;
  setTrade(playerId: string, tradeId: string | null): void;
  ipCount(ip: string): number; ipEnter(ip: string): void; ipLeave(ip: string): void;
  readonly size: number;
}
```

Distributed half: every `enter`/`leave`/`setBattle`/`setTrade` also writes `presence.setex(`ewa:presence:${playerId}`, JSON, 90)` (refreshed by `presenceSweep` every 30 s for present players) so REST on any process answers `online/zoneId/inBattle` with one `presence.get`. With `LocalPresence` this is the same process, and the store is the cache in front of it. Tests drive `PresenceStore` with two "tabs" and assert `size === 1`, that the older room is returned for kicking, and that a stale `leave` from the kicked room does not remove the newer entry — the legacy `onlinePresence.js` guarantee (socketId → playerId, refcounted), rebuilt without the refcount because the room kicks the older session instead of tolerating two.

### 30.7.5 Fair play <!-- added 2026-12-25 -->

- **One seat a player.** `ewa:kick { playerId, exceptRoomId?, notice? }` is heard by every room of every kind (zone, arena, dream, den): another room took the player, a ban, an admin's kick, a new password. The room closes the seat (nothing it still sends counts) and gives up a place kept for its reconnection.
- **In turn.** One client's messages that read and change the save (`interact`, `engageSpawn`, `throwOrb`, `leadStrike`, `fieldPower`, `fish`, `camp`, `tower`, `fastTravel`, `raidJoin`, `raidCatch`, `tradeOffer`, `tradeConfirm`) run one after the other.
- **Asking.** A challenge or a trade request that came to nothing (declined, taken back, expired) holds the same direction for 30 s, doubling up to 15 min; `error busy / askedJustNow`. A yes clears it. A block ends an open trade between the two.
- **Messages.** Somebody who is not a friend may leave 3 messages before the other writes back (409 `waitForAnswer`). `GET /conversations` and the unread counts leave out whoever the player blocked. `GET /friends` shows place, battle and last visit for accepted friends only.
- **Reports.** `POST /social/report { username, kind: 'chat' | 'messages' | 'name' | 'cheating' | 'other', note? ≤ 200 }` → 204; one open report per pair, a second renews it. The server stores what it knows with it: motto, guild, camp, nicknames, zone, the target's last ten lines of half an hour (kept in memory only) and the last 20 messages between the two. The target hears nothing.
- **Admins.** `GET /admin/reports`, `POST /admin/reports/close { id, all }`, `POST /admin/mute { username, minutes ≤ 43 200, reason }` (0 ends it; chat, DMs and the guild message are refused, 403 `muted`), `POST /admin/clean { username, what[] }` (motto, nicknames, camp, guildMessage). A ban also frees the camp, hands the guild to its longest serving officer (else member) and writes "a trainer" where the name was written down; an unban writes it back.
- **Trades.** `tradeUpdate.creatures` carries every offered creature as the server read it. On `tradeConfirm` and again in the completion transaction each must still look like that (species, name, level, ability, held item, moves, ribbons); if not, it is shown again, both confirmations are cleared, `error notAllowed / offerChanged`.
- **Money between trainers** changes hands from the first badge on, on both sides (content `purse.ts`). Before it a trade is a swap (`tradeUpdate.barter`): money is refused with `firstBadge`, an Ewamon that holds an item with `firstBadgeItem`, and the completion transaction asks the badges again. `POST /marketplace/list`, `/:id/bid`, `/:id/buy-now` and `POST /bounties` answer 409 `firstBadge`. Looking, taking a listing back, the shops and the market's stall ask for nothing. <!-- added 2026-12-25 -->
- **Crews** (Dreamrift and Giant Den, `rooms/crew.ts`). A depth pays whoever took part in the floor or chamber that made it: a step, a choice, a turn, a hand on anything there. `dream` / `den { action: 'sendHome', playerId }`: before the start the leader sends anybody home (the code does not let them back in); during the run only somebody who has done nothing for 3 minutes, is not fighting and has not lost the connection (`crew[].idle`), by the leader, or by anybody when it is the leader who sleeps; refused `notLeader` / `notIdle`. Whoever was sent home from a run is paid for what they did when it ends. <!-- added 2026-12-25 -->
- **Pay between trainers.** Of the battles of the same two trainers in a UTC day the first 3 pay trainer exp, and in a world challenge rating and faction points. Arena ranked always moves the rating.
- **Villagers** give one player at most 1 500 money (beyond what the player gave them) and 3 Ewamon a UTC day, and ask 12 favours.
- **Restart.** Battles between trainers end undecided; a tower run waits for the next visit; a dream or den is paid for the depths it reached.
- **Out of the air there is only down.** No fast travel and no visit during a round of the bells, a glide, an updraft or a flight (`travelBusy`), and whoever is put somewhere by anything else (`teleport`: a rope, a door, a ranked match) stands there: the flight and the round are over.
- **A place beside a friend** is ground the town reaches (`reachFromSpawn`), 1.8 to 8 m from them, or there is none (`friendBusy`); nobody comes to somebody who flies a round. A reload in the air stands where that trainer last stood on the ground.
- **Sent home, and paid:** the share of whoever the crew sent home reaches them in whatever room they are in (`arenaTopic`), with a line that says what it is.
- **A raid holds** whoever is in its lobby, on their feet in its fight, or before the fallen boss with a catch still to try. Whoever is out, has left or has tried, and everybody once it is over, is free at once: to rest, travel, trade and fight.
- **A save without an answer.** When the transaction of a battle's last turn, of a catch after a raid or of an orb thrown in Ewa Utopia fails, the server asks the save whether it was written (the history row, the audit row of the same transaction) before anything happens again. Written: it counts as it was, once, and the players hear of it. Not written: the turn or the try is given back.
- **A wandering legendary** is met by what the save says of the trail at that moment, and a fight with it belongs to the season it began in.

---

## §30.8 ECONOMY

### 30.8.1 Shop

`POST /shop/buy { item, qty }`: item ∈ stock for the player's current zone (presence); `price = content price × qty` (integer; `null` price → 409 `notForSale`); one tx: `lock(me)`, `addMoney(-price)`, `inventory.add(+qty)`, audit `shop.buy`. Sell: `sellPrice × qty` credited, `inventory.add(-qty)`; `sellOnly` items (`nugget` …) sell anywhere with a shop. `maxStack` enforced by the `0..999` CHECK and `ConsumableDef.maxStack` (409 `stackFull`).

### 30.8.2 Marketplace

Rules live in `MarketRepo` (spine §5.2) and are restated here only as the server's contract:

- `POST /marketplace/list`: `creatureId` owned, not `locked`, not the last party member; `startingBid >= MARKET.minStartingBid (100)`; `buyNowPrice === null || buyNowPrice > startingBid`; `durationHours ∈ MARKET.durationsHours`; rate `LIMITS.listing`. Tx: `creatures.moveToSlot(id, 'listing', 0)`, `market.create`, audit `listing.create`. The creature leaves the party/box immediately.
- `POST /:id/bid { amount }`: `market.placeBid` — `SELECT … FOR UPDATE` on the listing, then the bidder's player row, then the previous bidder's row (ascending uuid among the two player rows); minimum increment **50**; `amount < buyNowPrice` when set; escrow: `addMoney(bidder, -amount)`, refund the previous bidder in the same tx. Rate `LIMITS.bid`.
- `POST /:id/buy-now`: `market.buyNow` — FOR UPDATE; refund current bidder; `addMoney(buyer, -price)`; `transferCreature(creature, seller, buyer, 'marketSale')` (the creature is in `listing` slot for the seller; transfer rewrites owner + `box/nextBox`); `addMoney(seller, price - floor(price * MARKET.feePercent / 100))`; status `sold`; `tradeComplete` trainer exp to both; `markSeen/markCaught` for the buyer.
- `POST /:id/cancel`: seller, active, `currentBid === null` → creature back to seller's box, status `cancelled`.
- **Expiry job** (`jobs/marketExpiry.ts`): every **60 s**, `db.transaction(tx => market.closeExpired(tx, now, 100))` — `FOR UPDATE SKIP LOCKED` over `status = 'active' and expires_at <= now` (Drizzle `.for('update', { skipLocked: true })`), limit 100 per run; with a bid → transfer to the high bidder (money already escrowed — never re-checked) and pay the seller minus fee; without → creature back to the seller's box, `expired`. Loops until a run closes fewer than 100. Multi-process: every process runs the job; `SKIP LOCKED` makes concurrent runs partition the rows instead of colliding.
- Search: `ILIKE` on `species_id` (escaped), filters `is_alpha`, `is_shiny`, `level between` (the `variant_key` filter left on 2026-12-11), `sort ∈ { endingSoon, priceAsc, priceDesc, levelDesc, newest }`, `page`/`pageSize ≤ 50`. `bids[]` are never in list views; `GET /marketplace/:id` includes them.

### 30.8.3 Trades (room sub-state, atomic completion)

```ts
// packages/server/src/rooms/tradeSession.ts — verbatim
export const TRADE_IDLE_MS = 120_000;
export type TradePhase = 'requested' | 'open' | 'confirming' | 'complete' | 'cancelled';
export class TradeSession {
  readonly id: string; readonly a: string; readonly b: string;   // player uuids
  phase: TradePhase; offers: [TradeOffer, TradeOffer]; lastActivity: number;
  offerHash(): string;                    // protocol tradeOfferHash(offers): fnv1a32(canonicalJson of the two { playerId, creatureIds, money } sorted by playerId) as 8 hex — independent of seat order, confirmed excluded
  setOffer(playerId: string, creatureIds: readonly string[], money: number, now: number): 'ok' | 'notParty' | 'badPhase';   // clears BOTH confirmed flags
  confirm(playerId: string, hash: string, now: number): 'ok' | 'staleOffer' | 'badPhase' | 'notParty';
  bothConfirmed(): boolean;
}
```

Flow: `tradeRequest { targetId }` (same presence/AOI/12 m/not-busy checks as challenges; rate 3/5 s) → target `tradeUpdate phase 'requested'` → `tradeReply accept` → phase `open`, both get `tradeUpdate`; `tradeOffer { creatureIds ≤ 6, money ≥ 0 }` validated: every creature owned by the sender, in `party` or `box`, not `locked`, and the sender keeps ≥ 1 party member after giving; `money ≤ current money`. Every offer change resets both `confirmed` to false and re-sends `tradeUpdate` with the new `offerHash`. `tradeConfirm { tradeId, offerHash }` must match the current hash (`staleOffer` otherwise). When both confirmed: **one transaction** — `moveToSlot(..., 'trade_escrow', i)` for every offered creature (asserts current owner + not locked + not in listing), then `historyRepo.completeTrade(tx, tradeId, a, b, now)` (spine §5.2: locks both players ascending uuid, asserts escrow, `addMoney` both ways — an insufficient balance at this instant → rollback → `tradeUpdate 'cancelled'` — `transferCreature` both ways with reason `'trade'`, two `trade_history` rows, audit), then `markSeen/markCaught` for received species and `tradeComplete` trainer exp ×2. <!-- reconciled 2026-09-18: uses the implemented completeTrade --> Then `tradeUpdate 'complete'` + `inventoryDelta` to both. `tradeCancel`, `onLeave`, entering a battle, or 120 s without activity → `'cancelled'`; nothing was moved before the final tx, so cancellation writes nothing. There is no partial trade.

---

## §30.9 LIVE-OPS

All schedules are UTC. "Day" = UTC calendar day; "week" = ISO week (Monday 00:00 UTC). A `liveOpsRollover` job runs every 60 s and re-derives the active set when the day/week key changes, then `presence.publish('ewa:liveops', { dayKey, weekKey })` so every room calls `spawns.setLiveOps(...)`.

### 30.9.1 Daily / weekly rewards

```ts
// packages/content/src/liveops.ts additions (data) — the shapes the server reads
export interface DailyMission { readonly id: string; readonly title: string; readonly metric: DailyMetric; readonly target: number; readonly reward: { readonly money: number; readonly items: Readonly<Record<string, number>> } }
export type DailyMetric = 'catches' | 'wildWins' | 'trainerWins' | 'pvpBattles' | 'newSpeciesSeen' | 'zonesVisited' | 'tradesCompleted';
export const DAILY_MISSIONS: readonly DailyMission[];      // 3 per day: rotating pick by fnv1a32(dayKey) % pool, no duplicates
export const WEEKLY_GOALS: readonly DailyMission[];         // exactly 3, fixed
export const LOGIN_STREAK: readonly { readonly day: number; readonly money: number; readonly items: Readonly<Record<string, number>> }[]; // 7 rows; day 7 repeats
```

Progress lives in `quest_progress` under synthetic quest ids `daily:<dayKey>` / `weekly:<weekKey>` (objective id = mission id), advanced by the same `ProgressRepo.advance` calls that advance quests (one code path). `POST /quests/claim { questId, objectiveId? }` (spine §4.7) grants the reward once (`claimed_at`): a `QuestDef` claim requires every objective `done` and grants `rewards` (money, items, creature to party or box, flag → `progressionDelta.flags`); a daily/weekly claim names the `objectiveId` (mission id) and grants that mission's reward. <!-- reconciled 2026-09-18: the route is in the spine table --> Daily login: on the first `POST /auth/login` or room join of a UTC day, `addTrainerExp(dailyLogin)` and the streak row for `min(streak, 7)` (streak stored as `story_flags` `streak:<n>` + `streak:last:<dayKey>` — no schema change; since 2026-12-24 it counts the days a trainer came by, a day away takes nothing back, and it is told in `whileAway`). <!-- amended 2026-12-24 --> No daily job waits for somebody else to be online: a cleared raid counts as `pvpBattles`, a purchase at the market's stall as `tradesCompleted`. Rows older than 14 days are deleted by the rollover job.

### 30.9.2 Seasonal events, swarms, hotspots

- The weekday coat-variant schedule (`WEEKDAY_VARIANT`) left with the coat variants on 2026-12-11. <!-- amended 2026-12-11: coat variants retired -->
- `SEASONAL_EVENTS` with `startsAt <= now < endsAt` → for zones in `featuredZones`: `alphaBonus` added; `featuredSpecies` get `+0.01 alpha` when rolled (legacy constant, kept; the `+0.025 variant` and `variantBonus` left on 2026-12-11).
- `DAILY_SWARMS[weekday]` → `swarmSpecies` + `swarmWeightBoost` for that `zoneId` only. The 7 entries are keyed to real `ZoneId`s by `validate.ts`, so they fire.
- `RAID_HOTSPOTS`: each has a `RaidWindow` (spine §3.6). <!-- amended 2026-12-24: every shard, all through the window --> While it is open there is a raid at it in every shard's room: the lobby opens at once, its 90 s run from the first trainer who joins, and one that is over makes room for the next `RAID_AGAIN_MS` 20 s later (a raid pays a trainer once a day, so nobody gains by staying, and nobody who comes late finds an empty ring). `RaidSession` at `(x, z)`; `minBadges` gates `raidJoin`. `raidJoin` requires being within 8 m of `(x, z)`.
- Ewa Utopia's dens (`UTOPIA_DENS`, spine §3.22) <!-- added 2026-12-20: Ewa Utopia's raid dens --> are scheduled the same way: `hotspotsFor(zoneId)` reads `ALL_RAID_DENS` (the routes' eight, then Utopia's eight), so the wild zone's rooms open them like a route's. A den fights on the terrain of its region's biome (content `regionAt`), not the zone's.
- `explorationDirector.js` hotspots/roaming rares are **not** carried (their zone ids were retired).

### 30.9.3 Battle pass

`BATTLE_PASS` (content, 100 rows in the legacy shape: `level, label, rarity, money, items, creature, mythicalChoice`). `GET /battle-pass` returns `trainerExp`, `trainerLevel = trainerLevelFor(exp)`, `claimed` (rows in `battle_pass`), `mythicalChoice`, `rewards`. `POST /battle-pass/claim { level }`: `level <= trainerLevel`, no row yet; one tx: insert `battle_pass(player, level)`, `addMoney(money)`, `inventory.add(items)`, `creatures.insert(creature)` when present (box if party full), audit. Level 50: the row is inserted with `mythical_choice = null` and money granted; `POST /battle-pass/mythical-choice { species }` (`lumyth | noxmyth`) requires the level-50 row with `mythical_choice is null`, inserts the creature at level 50 with default moves, sets the column, `markSeen/markCaught`. Exactly one mythical per account, ever.

### 30.9.4 Dex research and completion rewards <!-- amended 2026-10-26: the Dex upgrade -->

Research (content `data/research.ts`, server `game/research.ts`). Every species has tasks, each reading one counter the server keeps per player and species in `dex_entries.counters` (`seen`, `caught`, `defeated`, `seenNight`, `seenWater`, `evolved`, `evolvedInto`, `alpha`, `signature`, `honorHigh`, `honorLow`, `form:<id>`): templates where the species can complete them (night / water only with such a slot, evolution tasks only on a line that evolves, alpha only when the line is wild; the `variant` counter and its task left on 2026-12-11, migration 0033 strips it) plus specials (each battle form seen, its signature move seen, High / Low Honor reached on the split lines). Each tier reached gives the task's points (templates 1, specials 2; legendaries and mythicals smaller counts at 2); `researchLevel` gives 0..5 at 1 / 4 / 8 / 12 / 16 points. A battle counts every sighting (`markSeen` +1 with the zone, night and water), a catch, a foe knockout, a battle form and a signature move seen on either side, an honor line crossed on the player's side; evolving, hatching and raids count too. Each turn's counters go in the same transaction as the turn; a level-up rides `progressionDelta.research` (`{ speciesId, level }[]`). Migration 0025 backfills existing rows (viewed, seen 1, caught 1 when caught, alpha, variants; the variant counter it wrote is removed again by 0033).

The first catches <!-- added 2026-12-24 -->: until four species are recorded (the starter is one), a wild battle's multiplier is at least 2 (`ROOKIE_CATCH_BONUS`), not against a nemesis. Perks. Research 3 and 4 give a catch multiplier of 1.25, research 5 of 1.5: the server sets the optional `BattleState.catchBonus` (species id -> multiplier) at a wild or static battle's start, core `catchValue` multiplies by it (default 1, so every existing value and both fuzz digest files are unchanged), and the client preview and a shared replay (`ReplayStartSchema.catchBonus`) read the same field. Research 5 makes that species' wild shiny odds 1/256 instead of 1/512, read from the spawn's own roll at battle start.

Rewards (content `data/dexRewards.ts`). One per zone with a wild roster (every non-alpha species there recorded), per type (every species of it recorded), for 5 / 15 / 40 / 80 / all species at research 5, and for the whole record. `POST /dex/rewards/:rewardId/claim` locks the player, re-checks the set against `dex_entries` and the research levels (409 `rewardIncomplete`), inserts `dex_rewards (player, reward)` (409 `AlreadyClaimed`), pays money and items, audits `dex.reward`, and returns the claimed ids, inventory and money. A reward's trainer title joins `POST /profile`'s accepted titles once claimed (403 `titleLocked` before). Stamp looks are client-side cosmetics read from the claimed ids.

---

## §30.10 OBSERVABILITY

### 30.10.1 Logs

pino root `{ level: env.LOG_LEVEL, base: { pid, processId: matchMaker.processId } }`; `pino-pretty` transport only when `NODE_ENV === 'development'`. Every log line from a room carries `{ roomId, zoneId, shard }`; from REST `{ reqId, route, playerId? }`. Never logged: passwords, tokens, refresh tokens, emails (username only), chat text (only `length` and `censored: boolean`). Player-facing errors log at `info`; 5xx at `error` with a stack; kicks and adversarial rejections at `warn` with `{ playerId, reason, count }`.

<!-- added 2026-12-27 --> Of a request the log keeps the method and the route (`/players/:username`): not the address it came from, not the URL (`log.ts` `requestLine`).

### 30.10.2 Metrics

```ts
export interface RoomMetrics {
  readonly roomId: string; readonly zoneId: ZoneId; readonly shard: number;
  players: number; spawns: number; battles: number; raid: boolean;
  msgsInPerSec: number; msgsOutPerSec: number;          // counted in onMessage / client.send wrappers; broadcast counts N
  patchBytesPerSec: number;                             // from SchemaSerializer's encoded byte length per patch × patches/s
  tickMsP50: number; tickMsP99: number; tickOverruns: number;   // tick > 40 ms (the tick alone)
  patchMsP50: number; patchMsP99: number; lastPatchMs: number;  // the patch the loop sends after each tick (amended 2026-12-10, N1)
  rejectedInputs: Readonly<Record<'staleSeq' | 'dtBudget' | 'speed' | 'unwalkable' | 'bounds' | 'inBattle', number>>;
  aoiAddsPerSec: number; aoiRemovesPerSec: number;
  battleFaults: number; unknownMessages: number; kicks: number;
}
export interface ProcessMetrics { rooms: RoomMetrics[]; rest: Record<string, { count: number; p50Ms: number; p99Ms: number; s4xx: number; s5xx: number }>; db: { txPerSec: number; txP99Ms: number; poolInUse: number }; presenceSize: number; heapMb: number }
```

Exposed at `GET /admin/metrics` (admin) as JSON and logged as one `info` line per room every 60 s. No Prometheus exporter in v1 (cut deliberately).

### 30.10.3 Netcode harness contract (`50-verification-budget.md` runs it; this file defines the assertion)

`tools/netcode-harness` spawns **N ∈ {50, 100, 200}** headless `@colyseus/sdk` clients into one `mire_route` room (shard 0, `ZONE_CAPACITY` raised to 200 for the run), each walking a random walk at 30 inputs/s within a 240 m square, for 60 s, and records per client: schema patch bytes/s, messages received/s, and the server's `RoomMetrics`. Assertions:

1. For every client, `neighbours_i` = the mean number of other players in its 3×3 over the run (from the client's own `state.players.size − 1`). Then `msgsOut/s ≤ N × (mean neighbours + 1) × 20 × 1.2` in aggregate, and per client `patchBytes/s ≤ (neighbours_i + spawns_i + 1) × 48 × 20 × 1.2` (48 bytes = upper bound of one `PlayerState` delta: 3 float32 + 2 bool + uint32 seq + field headers).
2. Fit `msgsOut/s` against N over the three runs: the exponent of the best-fit power law is **< 1.3** (never quadratic; the legacy relay measured `10·N·(N−1)`).
3. `tickMsP99 < 25 ms` at N = 200.
4. Zero `rejectedInputs.speed/unwalkable/bounds` (the bots move legally) and `staleSeq === 0`.
5. 200 clients joining within 5 s: every join succeeds (no `busy`), and `aoiAddsPerSec` returns below 50 within 10 s after the last join.

A run also flips 10 % of the bots to a cheating profile (dt inflation, 12 m/s) and asserts every cheating input is rejected and every honest bot's stats are unchanged (rejections are per-client; nothing degrades for others).

---

## §30.11 PRESERVED-FROM-LEGACY CHECKLIST

| Legacy behaviour | Where it lives now | Test |
|---|---|---|
| Presence keyed by playerId, multi-tab collapses to one avatar (`onlinePresence.js`) | `PresenceStore` + `ZoneRoom.onJoin` step 2 | `presenceStore.test.ts`: two enters → size 1, older room returned; stale leave ignored |
| Pure, unit-testable presence store | `PresenceStore` has no I/O; the presence-key mirror is a wrapper | same file; no Colyseus import in the module |
| Challenge handshake re-checks presence before creating the battle (`worldSocket.js` 45 s TTL store) | `ChallengeStore` + §30.4.5 step 3 | `challenge.test.ts`: accept after the challenger walked out of range → `unavailable`, no `BattleSession` created |
| `toPublic()` allow-list | `PlayerRepo.toPublic` (persist §5.3); the server never spreads a row into a response | persist test asserts exact key list; server test asserts `/players/:username` keys ⊆ that list |
| `escapeRegex` on every user string reaching a query | `escapeLike` + `ESCAPE '\'`; zero `RegExp(userInput)` in `@ewa/server` (eslint `no-restricted-syntax` on `NewExpression[callee.name='RegExp']` in `packages/server/src/rest/**`) | `market.search('%_\\')` returns only literal matches |
| Chat filter with leet normalisation and whole-word patterns | `chat/blocklist.ts` data + `chat/filter.ts` | `filter.test.ts` (the two cases in §30.6.5 plus a soft-censor length check) |
| Rate limits per socket for map/battle events (`socketRateLimit.js`) | `LIMITS` table + per-client `RateLimiterState` | `rateLimit.test.ts`: 5th chat in 4 s → false; one `rateLimited` error per window |
| Raid 20 s rounds, shared boss HP, damage board, catch window (`raidSocket.js`) | `RaidSession` constants | `raid.test.ts`: two participants, deterministic boss HP after round 1 given the seed |
| Marketplace TTL expiry job returning unsold creatures (`marketplaceExpiry.js`) | `jobs/marketExpiry.ts` at 60 s over `closeExpired` | persist concurrency test (20 tx, one winner) + job test (expired-with-bid → transfer, expired-without → box) |
| Battle history with enough data to replay | `battle_history.start + seed + actions + final_digest` written at `battleEnd` (spine §5.1, migration 0001) | replay test: `createBattle({ id, format, seed, ...start })` + recorded actions reproduces `final_digest` from the row alone |

Not preserved, on purpose: client-side badge awards laundered through `gymwin_<id>` flags (badges are §30.4.4 league-win-only, server tx), the `/map` relay fanout, `sanitizeMapPosition` fade-to-black zone changes, fat-document `VersionError` retry wrappers, `Math.random` anywhere in spawn or battle code.

---

## NON-NEGOTIABLES (this file)

1. Every persisted change caused by a battle happens in **one** transaction after `resolveTurn` and before any `battleEvents` is sent; a failed transaction leaves `session.state` unchanged.
2. `validateAction` runs on every `battleAction` before `resolveTurn`; a `resolveTurn` throw is a server fault that voids the battle with no rewards, never a client-visible crash.
3. Movement is accepted only through `validateInput`; rejection never moves the avatar and always echoes `seq`.
4. AOI is exactly the spine's `StateView` rule: 32-unit cells, 3×3, `players` and `spawns` only; chat rides the same neighbourhood; nothing per-player is ever `broadcast`.
5. The position row is written by the destination room on `handoverAck`, once per crossing; a handover option without a matching presence reservation is refused; a join without the server's ticket is refused, and `/zone/enter` seats a player only in their current zone.
6. Badges are written by `awardBadge` from a league win inside the battle transaction and nowhere else.
7. Every cross-player creature or money movement (trade, buy-now, expiry, bid escrow) is one transaction with `FOR UPDATE` in ascending uuid order; the expiry job uses `SKIP LOCKED`.
8. Passwords: argon2id `m=19456 t=2 p=1`; tokens: HS256 access 15 min with `iss/aud`, opaque rotating refresh 30 d stored hashed; refresh reuse revokes the family.
9. No user string reaches `LIKE`/`ILIKE` without `escapeLike`; no `RegExp` is built from user input.
10. Rate limits are the `LIMITS` table; one `rateLimited` error per window; over-limit messages are dropped, never queued.
11. The champion id checked anywhere in server code is the literal `'zeon'`.
12. `SpawnDirector`, `AoiGrid`, `PresenceStore`, `ChallengeStore`, `validateInput`, `RateLimiter` and the chat filter are pure modules with no Colyseus, DB or clock import, each with its own vitest file.

## CUT DELIBERATELY (this file)

- **Colyseus `defineInput`/`setFixedTimestep` input buffers and `Rewind` lag compensation.** A turn-based game with walking does not need rollback; the zod-validated `input` message plus the dt budget is the whole real-time surface.
- **Server-side interest management beyond the 3×3 grid** (distance-weighted priority, `StateView.subscribe` streaming). The harness numbers at 200 players do not require it.
- **Guild/party co-location across shards, cross-shard chat, shard migration.** Shard 0 preference is the only placement rule.
- **Friend gifts, guild bank, guild chat, guild wars, weekly cups with party rules, mastery chains, profile cosmetics grid** (legacy `liveOps.js`). Titles/motto/body remain; the rest is not v1.
- **Legacy exploration hotspots / roaming rares** — retired zone ids; the story bible supplies `LEGENDARY_STATICS` instead.
- **Blackout money penalty on loss.** The walk back is the cost.
- **PvP spectating, ranked seasons.** (League rematches landed in Phase D14, §30.4.4 — amended 2026-10-06; the ranked queue in D13, §30.4.5a; the arena queues, invites and training on 2026-10-11, §30.4.10.)
- **Prometheus/OpenTelemetry exporters.** JSON metrics at `/admin/metrics` and pino lines.
- **`@fastify/rate-limit`.** Not installed; the pure `LIMITS` module is cluster-aware through `Presence` when Redis is present.
- **Team preview hiding in PvP resync.** The full `BattleState` is sent to both seats (decided, spine §4.5).

## TICK BUDGET (per `ZoneRoom` tick, 50 ms wall, N = 200 players, 14 spawns, 20 concurrent battles)

| Step | Target | Ceiling |
|---|---|---|
| Input application (amortised over the tick: ≤ 200 × 30 / 20 = 300 inputs) | 3.0 ms | 6 ms |
| AOI pass (cell diffs + `view.add/remove`) | 1.5 ms | 4 ms |
| Spawn director | 0.1 ms | 0.5 ms |
| Battles: `resolveTurn` calls this tick (≤ 20, each ≤ 0.2 ms pure) | 2.0 ms | 4 ms |
| Battles: persistence (awaited, off the tick's critical path; ≤ 20 tx in flight) | — | p99 tx 25 ms |
| Handover / trades / challenges sweeps | 0.2 ms | 1 ms |
| Schema patch encode + send (Colyseus, in the tick's callback right after it; `patchMs`, amended 2026-12-10) | 4.0 ms | 8 ms |
| **Total on the loop thread** | **≈ 11 ms** | **25 ms (p99, asserted by the harness)** |

## OPEN QUESTIONS FOR THE RECONCILER — RESOLVED 2026-09-18

<!-- reconciled 2026-09-18: each answered in the spine or here; the list stays as the audit trail -->
1. `handover.seat` → **widened** to `SeatReservation` in spine §4.4; §30.2.7 step 4 sends the object.
2. `chat`/`dm` → **added** as spine §4.4 variants; §30.6.5 and §30.7.2 use them; the `toast` fallback is gone. A `storyBeat` variant was added for §30.4.8.
3. `GET /me.presence` **and** `POST /zone/enter` → both in spine §4.7; §30.2.6 and §30.6.3 reference them.
4. `ZoneDef.spawn` → **added** (spine §3.1), plus `warps` for the `warp` interact kind.
5. Guild tag → spine regex is now **`{3,4}`**.
6. PvP `battleResync` full party → **accepted for v1**, stated in spine §4.5.
7. Heightfield → the block **moved to spine §3.11** (with `water`); `20-client.md` §20.4.4 passes `getHeightfield(zone.id)` through as `spec.heightfield`; `10-render.md` §10.6.1 mirrors it as `HeightfieldData` and its `TerrainCollider` is asserted equal to content's samplers (`collider.test.ts`) — render solves movement against it but never defines the data.
