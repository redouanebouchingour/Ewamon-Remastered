# @ewa/server — implementation notes (part 1)

Binding spec: `.design/SPEC.md` §30 (+ §3.11, §4, §5.2/§5.5, §50.4.5). The spec was not edited. Every
deviation below is either forced by the installed libraries (verified against their `.d.ts` / source under
`node_modules`) or resolves something the spec leaves open. Items are referenced from code as `R<n>` (room /
process), `S<n>` (spec gaps) or `W<n>` (spawn director).

## Verified against the installed libraries

- **Colyseus 0.18.14** (`@colyseus/core/src/Room.ts`, `RoomMessages.ts`):
  - A validator passed to `onMessage(type, schema, cb)` that rejects a payload makes Colyseus
    `client.leave(4002)` — it does not reach `onUncaughtException`. The spec's "rejection answered with
    `error { code: 'invalidPayload' }`" is therefore implemented in the handler wrapper (**R1**, below).
  - A message whose type has no handler is **not** silently dropped: outside dev mode `#noHandler` calls
    `client.leave(4002)`. See **R3**.
  - `onDrop(client, code)` (not `onLeave`) is where `allowReconnection` belongs in 0.18: `_onLeave` routes a
    non-consented close to `onDrop` and calls `onLeave` itself when the reconnection fails.
  - `RoomOptions` is `{ state, metadata, client }`; auth/userData are typed through
    `Client<{ userData; auth }>` — the spec's `Room<{ state; metadata; auth; userData }>` is the pre-0.18
    shape. `ZoneRoom extends Room<{ state: ZoneState; metadata: ZoneMeta; client: ZoneClient }>`.
  - A room created by `matchMaker.createRoom` runs the instance `onAuth` again when the seat is consumed
    (`_onJoin` → `onAuth(client, joinOptions, authContext)`), with `authContext.token` = the SDK's
    `_authToken` query param (`@colyseus/ws-transport`).
  - Close codes 4001/4002/4003 are Colyseus' SERVER_SHUTDOWN / WITH_ERROR / FAILED_TO_RECONNECT; the SDK
    auto-reconnects only on 1001/1005/1006/4010, so reusing them as replaced / handover / kicked (protocol
    `CLOSE_CODES`) is safe for the client. The server never trusts the code alone (see R4 `handoverDone`).
  - `Server.gracefullyShutdown(exit = true)` calls `process.exit`; the constructor registers signal handlers
    unless `gracefullyShutdown: false`.
- **@colyseus/schema 5.0.32** `StateView.add` throws on a detached instance ("assign the instance to the
  state before calling view.add()"). See **R8**.
- **@fastify/jwt 10.2.2**: numeric `expiresIn` is seconds (converted to ms for fast-jwt); `jwt.verify` is
  synchronous and applies the plugin's `allowedIss/allowedAud/algorithms`.
- **@node-rs/argon2 2.2.1**: `Algorithm` is an ambient `const enum` — not usable under `isolatedModules`;
  `ARGON2.algorithm` is the literal `2` (= `Argon2id`) cast to the enum type.
- **@pm2/io** (pulled in by `@colyseus/core` Stats) calls `process.send` when it exists; the vitest forks
  pool's channel chokes on it. `test/helpers.ts` drops `axm:*` messages only.

## Deviations

- **R1 — zod validation in the wrapper.** Every `CLIENT_MESSAGES` type is registered with
  `onMessage(type, handler)` (no schema argument); the handler rate-limits, `safeParse`s with the protocol
  schema, and answers `error { code: 'invalidPayload' }` on failure. Same schemas, same "no handler runs on a
  malformed payload" guarantee, without Colyseus disconnecting the client.
- **R2 — server-only join tickets.** Colyseus' own `/matchmake/*` HTTP routes would let any authenticated
  client create shards or join rooms directly, skipping `/zone/enter`. Every seat the server reserves carries
  `ticket` (a per-process random secret) in its join options; `onCreate` and `onAuth` refuse options without
  it. Seat options never reach the client (`ISeatReservation` has none). Consequence: `/zone/enter` and the
  handover are the only ways in. `/zone/enter` additionally answers 409 `wrongZone` unless `zoneId` is the
  player's persisted zone or live presence zone — crossings are handovers; without this a client could
  "fast travel" by entering any ungated zone (the spec's onJoin step 3 would place it at the spawn).
- **R3 — unknown message types.** A `'*'` handler exists but only counts (`metrics.unknownMessages`) and kicks
  with 4003 at 5 within 10 s, sending no reply — the behaviour §4.3/§30.5.1 #1 describe. Without it Colyseus
  disconnects on the first unknown type (see above). The spec's "No '*' handler exists" is the one sentence
  not followed.
- **R4 — `ZoneUserData` additions:** `flags`, `badges`, `inventory` (caches the spec's §30.4.8 / §30.2.7
  already assume), `handover` / `arrival` / `handoverCooldownUntil`, `replaced`, `handoverDone`, `moved`,
  `rejects`, `unknown`. `ZoneAuth.ip` carries the socket IP for the per-IP socket count.
- **R5 — gym marker.** *(Superseded by Phase A interiors, 2026-10-06: league trainers are challenged at their
  `interiorLeaders` spot inside their hall; the marker below is only the fallback for a league trainer with no hall.)*
  Content has no coordinate for a gym door. The server fixes `LEAGUE_MARKER = (0, −26)`
  (the plaza ring's north side) in every town with a gym and in `solenne` (Wardens / Champion), checked at
  4 m. **Open question for the client/render agents:** place the gym door there, or add `ZoneDef.gymAt` to
  content and point `rooms/interactables.ts` at it.
- **R6 — link directions:** `n = −z`, `s = +z`, `e = +x`, `w = −x`. The render/client adapter must agree.
- **R7 — handover trigger line** is 6 m inside the **playable** edge (`playableBounds`), not the field edge:
  the 16 m margin is unwalkable, so the field edge is unreachable. Entry point = 6.5 m inside the
  destination's playable edge, same lateral coordinate, snapped. A fresh arrival has a 3 s trigger cooldown.
- **R8 — spawn insertion order:** `state.spawns.set(id, spawn)` precedes `view.add` (schema 5 refuses detached
  adds); invisible to everyone until `view.add` because `spawns` is `@view()`-tagged.
- **R9 — boot order:** the REST app is built (`ready()`, not listening) before the Colyseus server so rooms
  verify access tokens with the REST instance's `@fastify/jwt` verifier. Listening order is the spec's (WS,
  then REST). `@colyseus/redis-presence` / `@colyseus/redis-driver` are imported lazily, only when `REDIS_URL` is
  set (not the `colyseus` bundle: it installs uWebSockets.js from a GitHub tarball, which GitHub rate-limits and
  broke a deploy).
- **R10 — signals:** `gracefullyShutdown: false` on the Colyseus `Server`; `main.ts` handles SIGINT/SIGTERM
  (`stop()` = jobs → REST close → Colyseus graceful shutdown → DB close → exit).
- **R11 — join-time AOI pass:** `onJoin` registers the viewer and places the avatar in the grid immediately
  (the spec defers it to the first tick). A `chat`/`interact` arriving before the first tick would otherwise
  find no cell and no audience (observed as a flaky test).
- **S1 — reconnection:** `onDrop` calls `allowReconnection(client, 20)` except for replaced / kicked /
  handover-complete clients; the avatar is removed in `onLeave` only when the leaving session still owns it
  (a per-player owner map), so a timed-out reconnection cannot remove an avatar a newer tab took over.
- **S2 — position write on leave** is skipped when a handover moved the player (presence entry now in another
  room, or `handoverDone`), whatever close code the client used (the SDK's `leave(true)` sends 4000).
- **S3 — movement rule order:** `bounds` is checked before `unwalkable` (spec lists them 6/5). The margin is
  `walkable = 0`, so with the spec order `bounds` could never be observed; the accept set is identical.
  Rejections other than `staleSeq` also advance `userData.lastSeq` (no replay of a rejected seq).
  Water-only samples are standable with `HM Surf` in the inventory cache (§30.3) — never lava (S11, part 3).
- **S4 — battle persistence failures:** a `resolveTurn` throw voids the battle (`battleEnd { draw }`, no
  rewards). A failed transaction keeps `before`, clears `pending`, sends `error { internal, 'turnRejected' }`
  and reopens the turn; two consecutive failures void the battle (a deterministic failure must not loop).
- **S5 — item/orb balance at validate time:** core does not know inventories, so `battleAction` also checks
  the per-battle inventory snapshot (refreshed after every committed turn) and answers `notAllowed 'noItem' /
  'noOrb'`; the spend itself is `inventory.add(-1)` inside the turn transaction (a negative result throws and
  the turn is rejected — never duplicated).
- **S6 — `/creature/:id/setup` held items:** equipping takes one from the inventory and returns the
  previously held item (the spec leaves the economy of held items open).
- **S7 — PvP disconnect forfeit** is resolved through core (`forfeit` action; a replacement phase gets an
  auto-switch first). Wild/trainer/league disconnects end with no rewards; the spawn is freed only before
  turn 1 resolves (`playerLeft`), otherwise despawned.
- **S8 — `PlayerState.moving`** is cleared 250 ms after the last accepted input (tick step 3), so remote
  avatars stop their walk cycle when a client stops sending; the spec only sets it on accepted inputs.
- **S9 — `tsx` needs `tsconfig.dev.json`.** tsx applies a tsconfig only to files its `include` matches, so with
  `tsconfig.json` (`src/**` only) protocol's schema classes were compiled with TC39 decorators and crashed at
  import. `dev`/`start` pass `--tsconfig tsconfig.dev.json` (covers every workspace source, legacy decorators,
  `useDefineForClassFields: false`). vitest is unaffected (esbuild reads the nearest tsconfig per file).
- **S10 — battle replay:** `battle_history` stores `seed` + `actions` as specified, but not the initial parties,
  so a database-only replay (`createBattle(seed)` + actions, §30.11) is not possible without them. Spec gap;
  the in-process digest test (client preview vs server events over seeded battles) stands in for it.
- **W1 — spawn warm-up:** until a director first reaches `targetCount`, the respawn delay is skipped (one spawn
  per tick) so a fresh room is populated in < 1 s; afterwards the spec's 8–20 s cadence applies. The rng
  draw for the delay is consumed either way (sequence stays reproducible).
- **W2 — `SpawnDirector.tick(now, timeOfDay, players)`** takes the player positions (the ≥ 10 m clearance
  rule needs them) and additionally returns `freed` (engagements stalled past `engagedTimeoutMs`).

## Fixes in other packages (minimal, each with a test)

- `@ewa/persist` `createDb({ pgliteDir })` — PGlite persisted on disk, so `pnpm dev:server` works without
  Docker (`migrations.test.ts`).
- `@ewa/persist` `authRepo.ownerOf(tx, token)` — refresh-reuse detection needs the owner of an already-revoked
  token (§30.5.1 #24) (`players.test.ts`).
- `@ewa/persist` `progressRepo.flagSetAt(tx, id, flag)` — trainer rematch windows (§30.4.4 `rematchDays`).
- `@ewa/persist` `playerRepo.bannedIds(tx)` — the ban cache rebuild (§30.6.7); `playerRepo.setAdmin` — the
  dev-only `ADMIN_BOOTSTRAP_USERNAME` (§30.1.2).

## Part 2 seams (not implemented here, by scope)

Raids (`raid*` messages answer `error { notAllowed, 'unavailable' }`), trades (`trade*` likewise), social
(friends / DMs / guilds / presence mirror beyond the 90 s key), marketplace + expiry job, live-ops (daily /
weekly missions, login streak, swarms/seasonal → `SpawnDirector.setLiveOps`, raid hotspots), `/admin/stats`
and `/admin/players`, observability rates and the 60 s metrics line, `presenceRateLimiter` tuning, the chat
blocklist (`chat/blocklist.ts` is empty; `censor` is a pass-through), the netcode harness, `/leaderboard`
`mode=dex`, `/item/use` for repel / lure / escape rope, `POST /profile` → `ewa:profile` re-read.

## For the client / harness agents

- REST routes are mounted at the root (`/auth/register`, `/me`, …) exactly as protocol's `ROUTES` spell them.
  The Vite dev proxy `/api → :4000` must **strip** the `/api` prefix (`rewrite: (p) => p.replace(/^\/api/, '')`).
- Joining: `POST /zone/enter { zoneId }` → `{ seat }`; then `sdk.auth.token = access` and
  `sdk.consumeSeatReservation(seat, ZoneState)` against `ws://localhost:2567`. The room's `onAuth` reads the
  token from the SDK's `_authToken` query parameter. `zoneId` must be the player's current zone
  (`GET /me` → `presence.zoneId`); other zones answer 409 `wrongZone` (R2).
- Handover: on `handover { seat }` consume that seat (same token), wait for the destination state, send
  `handoverAck { roomId: dest.roomId, seat: dest.sessionId }` to the destination; the source closes you with
  4002 once the destination confirms.
- Server messages are sent as `client.send(msg.type, msg)` — the payload is the whole `ServerMessage` object
  (including `type`), so `parseServerMessage` works on it directly.
- `beforeUpgrade` refuses a 9th concurrent socket from one IP (429). The part-2 netcode harness (200 bots from
  127.0.0.1) needs `MAX_SOCKETS_PER_IP` raised or loopback exempted.

## Spec coverage (part 1)

| Section | State |
|---|---|
| §30.0 module layout | done for part-1 modules (`raidSession`, `tradeSession`, `liveops/*`, `jobs/marketExpiry` are part 2) |
| §30.1 process layout, env | done (R9/R10) |
| §30.2.1–30.2.2 ZoneRoom lifecycle | done (R1–R4, S1, S2) |
| §30.2.3–30.2.4 heightfield + movement | done (S3) |
| §30.2.5 AOI | done (R8) — real StateView/Encoder test + two-client integration |
| §30.2.6 capacity / sharding | done (R2); multi-process untested (no Redis here) |
| §30.2.7 handover | done (R6, R7) |
| §30.2.8 tick | done except step 8 (trades, part 2) and tick percentiles (part 2) |
| §30.3 spawn director | done (W1, W2); live-ops mods wiring is part 2 (`setLiveOps` exists) |
| §30.4.1–30.4.5 battles, formats, pvp handshake | done (S4, S5, S7); raid format is part 2 |
| §30.4.6 interacts | done (R5); `lore` / `healer` / `shop` are no-ops as specified |
| §30.4.7 raids | part 2 |
| §30.4.8 story beats | done |
| §30.5 authority matrix + §30.5.1 list | #1–#9, #10–#12, #13, #15–#19, #22 (repo), #23–#25 tested; #14 (raids), #20 (market), #21 (trades) are part 2 |
| §30.6.1–30.6.3 REST | auth, me, zone/enter, profile, quests/claim (QuestDef), party, creature, item/use, heal, dex, shop, battle-pass, history, players, leaderboard (rating/trainerLevel), admin ban/unban/metrics, health. Marketplace, friends, messages, guilds, admin stats/players, leaderboard dex: part 2 |
| §30.6.4 rate limits | done (room + REST); presence limiter tuning is part 2 |
| §30.6.5 chat filter | `sanitizeChat` done; blocklist part 2 |
| §30.6.6 string hygiene | usernames lowercased + equality; no user RegExp; LIKE users are part 2 routes |
| §30.6.7 bans | done (cache rebuilt every 30 s, admin route, onAuth + requireAuth checks, `ewa:kick`) |
| §30.7–§30.10 | part 2 (presence mirror key written; metrics counters kept) |
| §30.11 legacy checklist | presence, challenge re-check, toPublic, rate limits, chat sanitiser: tested; replay: S10 |

## Tests

`pnpm exec vitest run packages/server` — 9 files: `aoi` (real Encoder/StateView/Decoder), `movement`,
`spawn-director`, `stores` (challenge/presence/rate-limit/chat/env), `battle-room` (coordinator on PGlite),
`authority` (the adversarial suite, real server + SDK clients), `rest-auth` (fastify.inject), `zone-room`
(two-client integration), `world` (story beats, ground items, handover, gate push-back, pvp handshake).

---

# Part 2

Binding spec unchanged (§30.2.8 step 8, §30.4.7, §30.5.1 #14/#20/#21, §30.6.3, §30.6.5, §30.7–§30.11, §50.4.5,
§50.5 M2/M4 server boxes). Items are referenced from code as `P<n>` (client-agent fixes), `Q<n>` (other part-2
deviations). This section is written incrementally; the coverage table at the end is the summary.

## Fixes found by the client agent

- **P1 — REST side effects return an `inventoryDelta`.** New protocol schema `InventoryDeltaBodySchema` (= the §4.4
  `inventoryDelta` message minus `type`). Responses extended *additively* (every spine field is still at the top
  level): `CreatureSetupRes = CreatureInstance & { inventoryDelta }` (`POST /creature/:id/setup`: absolute counts of
  the equipped and the returned held item, the creature in `creaturesUpdated`), `GuildCreateRes = GuildView &
  { inventoryDelta }` (`POST /guilds`: `money` after the 5 000 charge), `ListingMutationRes = ListingView &
  { inventoryDelta }` for `POST /marketplace/list` (the escrowed creature in `creaturesRemoved`), `/:id/bid`
  (`money` after escrow), `/:id/buy-now` (`money` + `creaturesAdded`) and `/:id/cancel` (the creature back in
  `creaturesAdded`). Bid / buy-now / cancel were included because they move money/creatures the same way.
- **P2 — `/me` dex + guild id: not added (spec gap recorded).** The spine §4.7 `GET /me` type is `PlayerProfile &
  { party, box, inventory, badges, flags, quests, battlePass, presence, unreadDm, friendRequests, liveOps }` — no dex
  field and no guild id, and `PlayerProfile` itself has no field list in the spine. Per instructions protocol was not
  extended. The client gets dex from `GET /dex` (seen/caught/variants/alpha — exactly the four Progression dex
  fields) and its guild tag from `GET /players/:ownUsername` (`guildTag`); there is no spine route for "my guild id".
  Suggested spine change: `GET /me` gains `guild: { id, tag, role } | null` and `dexCaughtCount`.
- **P3 — reload mid-battle.** `POST /zone/enter` no longer answers 409 `inBattle` for the zone the battle lives in:
  it reserves a seat in the battle's own room (`presence.roomId`, looked up with `matchMaker.getRoomById`), and
  `ZoneRoom.onJoin` sends `battleResync { battleId, state, stateDigest }` to a joining player who holds a live
  battle seat. Any other zone is still 409 `inBattle`. The rejoin works inside the 20 s reconnection window
  (after it, `onLeave` removes the player and the battle is forfeited/voided as before). Dropped clients leave
  `room.clients` before `onDrop` (0.18 `_onLeave`), so the owner map (S1) keeps the old socket's late `onLeave`
  from removing the avatar.
- **P4 — `CLOSE_CODES.replaced` is 4101** (protocol constant; was 4001 = Colyseus `SERVER_SHUTDOWN`). 4100–4199 is
  not used by Colyseus 0.18 (`CloseCode`: 1000/1001/1005/1006, 4000–4003, 4010) and the SDK does not auto-reconnect
  on it. The spec's §30.2.2 "`client.leave(4001)`" is the one sentence not followed. `handoverComplete` 4002 and
  `kicked` 4003 are unchanged (they coincide with Colyseus WITH_ERROR / FAILED_TO_RECONNECT, which the SDK also
  does not auto-reconnect on; the server never relies on the code alone).
- **P5 — loopback is exempt from the 8-sockets-per-IP cap outside production** (`socketCapApplies(env, ip)`:
  `127.0.0.0/8`, `::1`, `::ffff:127.*`). `NODE_ENV=production` never exempts anything.
- **P6 — DB-only battle replay.** persist migration `0001_battle_replay` adds `battle_history.start jsonb`
  (`BattleStartSnapshot { zoneId, terrain, sides }` — the `createBattle` input minus the seed, deep-copied before
  the call) and `battle_history.final_digest varchar(8)` (`digestBattleState` of the final state). Both nullable
  (rows written before the migration have neither). `fixes.test.ts` plays a wild battle through the room, then
  replays `createBattle({ id, format, seed, ...start })` + `resolveTurn` over `actions` from the row alone and
  matches the last `battleEvents.stateDigest` (= `final_digest`). S10 of part 1 is resolved.

## Chat, social, marketplace

- **Q1 — blocklist.** `chat/blocklist.ts` is the legacy `backend/src/utils/chatFilter.js` list transcribed verbatim
  from the legacy repository (`../Ewamon/ewamon/backend/src/utils/`): **19** entries, not the spec's "20" (the legacy
  file has 19; none were invented). `filter.ts` compiles one `\b l[\W_]*e[\W_]*t…\b` pattern per word at module load
  and matches over `normalizeLeet` (lowercase → `LEET_MAP` per char → `ph`→`f`). `censor` maps every normalised
  code unit back to its original span, so leet and `ph` forms are starred in the ORIGINAL string at their original
  length (legacy `censorText` replaced on the original text with the un-normalised pattern and missed them).
- **Q2 — presence mirror.** `rooms/presenceMirror.ts` wraps `PresenceStore` + Colyseus `Presence`: every
  enter/leave/setBattle/setTrade writes `ewa:presence:<id>` `{ roomId, zoneId, shard, battleId, tradeId }` (90 s,
  swept every 30 s). `GET /friends` and the DM push decision read it with `lookup()` (local first, then the key), so
  they are process-agnostic. `refuseInBattle` / `/zone/enter` still read the local store (single process; with
  Redis a room on another process would need `lookup` there too — noted, not needed for the harness or tests).
- **Q3 — DM push.** `POST /messages/:username` publishes `ewa:dm:<toId>` when `lookup(toId)` finds the recipient;
  the room holding the player subscribed that channel at join (unsubscribed on removal / dispose) and forwards the
  spine `dm` variant. `fromName` is the sender's `usr` claim (usernames never change). A user literally named `read`
  cannot be DM'd: `POST /messages/read` is the protocol's mark-read route (spec/protocol path collision, recorded).
- **Q4 — friends.** A reverse request accepts the pending row (persist decision, kept) instead of refusing "row in
  either direction". The 100-friend cap is checked for both players on request and on accept (409 `friendLimit`).
  Self → 409 `self`; unknown or banned target → 404.
- **Q5 — guilds.** Leave by a leader with members → 409 `leaderMustPromote` (pre-checked; persist's `Forbidden`
  would be 403). Promote: member → officer, officer → leader (caller becomes officer); promoting the leader → 409
  `alreadyLeader`. The last member's leave returns the deleted guild's view with `memberCount: 0`. Any guild change
  publishes `ewa:profile { playerId }`; the room re-reads `body` + guild tag into `PlayerState` (also on
  `POST /profile`, the part-1 seam). Kick/promote permission failures are persist `Forbidden` → 403.
- **Q6 — marketplace.** `POST /marketplace/list` is refused with 409 `inBattle` during a live battle (the party is
  projected there). Buy-now and job sales mark the buyer's dex (seen + caught with the variant/alpha) and grant
  `tradeComplete` trainer exp to buyer and seller, in the sale transaction. persist gained
  `marketRepo.closeExpiredDetailed` (what each closed listing became) — `closeExpired` is now a wrapper returning
  its length, so persist's own tests are unchanged. Every listing attempt counts against `LIMITS.listing` (the
  limiter runs before validation), rejected or not.
- **Q7 — market-concurrency.test.ts** runs on PGlite by default (single connection: the 20 transactions are
  serialised, asserting the serial outcome) and on real Postgres when `DATABASE_URL` is set (pool of 32, genuine
  `FOR UPDATE` contention / `SKIP LOCKED`). It never truncates: its expiry listings are created with a 2001 clock so
  nothing else is due at the job's `now`.

## Trades (§30.8.3, tick step 8)

- **Q8 — `rooms/tradeSession.ts`** = pure `TradeSession` (spec shape + `open`, `has`, `other`, `idle`, `toMessage`) and
  `TradeCoordinator` (the room's sessions; `TradeHost` interface, no Colyseus). The offer hash is protocol's
  `tradeOfferHash` (canonical `{ playerId, creatureIds, money }` pair **sorted by playerId**, `confirmed` excluded),
  not the spec's literal "[offers[0], offers[1]]" order: it is the one function the client already calls, and it
  makes the hash independent of seat order. Confirming never changes the hash.
- **Q9 — busy rules.** The requester is marked trading (`userData.tradeId`, presence `tradeId`) from its request;
  the target only from its accept (a pending request does not freeze the target — it can walk, battle, hand over).
  Accept re-checks every request condition (presence, AOI + 12 m, not in battle, target not in another trade) and
  voids the target's other pending requests. Entering a battle (`onBattleStart`), leaving (`removePlayer`),
  `tradeCancel`, `tradeReply { accept: false }` and 120 s without activity (tick step 8) → `cancelled`.
- **Q10 — completion transaction** (lock order §5.5): `players.lockMany([a, b])` first, then every offered creature in
  ascending uuid: owner / not locked / party-or-box re-asserted, `moveToSlot(…, 'trade_escrow', 'nextBox')`; then
  persist `completeTrade` (money both ways, `transferCreature` both ways into the receiver's box, two
  `trade_history` rows, audit); dex marks for received species; `tradeComplete` exp to both. Any failure (e.g. money
  spent between offer and confirm → `InsufficientFunds`) rolls back and both get `tradeUpdate cancelled`. After
  commit: `tradeUpdate complete`, then per player `inventoryDelta` (absolute money, `creaturesRemoved` = given,
  `creaturesAdded` = received rows) and `progressionDelta` (trainerExp/Level, dexSeen/dexCaught). An empty trade
  (both offers empty) cannot be confirmed (`notAllowed 'emptyTrade'`).
- Errors: unknown / foreign trade id → `notFound`; wrong phase → `notAllowed 'badPhase'`; offer validation →
  `notAllowed` with `notOwner | notTradable | locked | partyMinimum | insufficientFunds | duplicate | tooMany`;
  `tradeConfirm` with an old hash → `notAllowed 'staleOffer'`; a message during the completion tx → `busy`.

## Live-ops (§30.9)

- **Q11 — mission data lives in the server.** `DAILY_MISSIONS` (8-entry rotating pool, 3 picked per UTC day by
  fnv1a32(dayKey) with a coprime stride), `WEEKLY_GOALS` (3, fixed) and `LOGIN_STREAK` (7 rows) are spec'd as
  `packages/content/src/liveops.ts` additions, but content does not ship them and is not this agent's package; they
  are `packages/server/src/liveops/missions.ts` with the spec's shapes, adapted from legacy liveOps.js onto the
  spec's `DailyMetric` set (legacy rewards were items only; money was added). Move them to content verbatim later.
- **Progress** uses synthetic quest ids `daily:<dayKey>` / `weekly:<weekKey>` (objective = mission id) through the
  same `advanceQuests` call as QuestDefs ("one code path"). New `QuestEvent`s: `battle { format }` (every ended
  battle → `pvpBattles` for pvp), `seen { species }` (persist `markSeen` now returns whether the species was new →
  `newSpeciesSeen`; battle start lead, battle switch-ins, trade receipts), `trade` (→ `tradesCompleted`). `wildWins`
  = wild wins; `trainerWins` = trainer + league wins; `zonesVisited` = handover arrivals (counts arrivals, not
  distinct zones — no per-day visited list is stored). The handover ack now sends the touched quest progress.
- **Claims** `POST /quests/claim { questId: 'daily:<key>' | 'weekly:<key>', objectiveId }`: the mission must be in
  that key's set (404 otherwise, also when `objectiveId` is missing), done (409 `questIncomplete`) and unclaimed
  (409 `AlreadyClaimed`, persist `claimObjective` — a per-objective claim was added); grants money + items. Any key
  whose rows still exist may be claimed (a mission finished at 23:59 is claimable after midnight until pruned).
- **`GET /me`** lists today's `daily:` and this week's `weekly:` quest (progress for every mission, count 0 when
  untouched) with a loose `missions: [{ id, title, metric, target, reward, claimed }]`; `liveOps` (loose
  LiveOpsSummary) = `{ dayKey, weekKey, weekdayVariant, loginStreak, dailyMissions, weeklyGoals, swarm, events,
  raids }` (`raids[]` carries each hotspot's window and `open`).
- **Q13 — login streak.** `liveops/login.ts dailyLogin(tx, …)` locks the player, and when `streak:last:<today>` is
  absent: continues (`streak:last:<yesterday>` present) or resets the streak, rewrites the `streak:<n>` /
  `streak:last:<day>` story flags (spec: no schema change), grants `LOGIN_STREAK[min(n,7)]` + `dailyLogin` exp,
  audit `liveops.login`. Called from `POST /auth/login`, from the room join (only when the cached flags lack today's
  marker; the grant is pushed as `inventoryDelta` + `progressionDelta` + a toast) **and from `POST /auth/register`**
  (registration is the account's first login — day 1; otherwise every fresh account's first join would write
  asynchronously right after the join). A fresh account therefore starts with 3 100 money and 30 trainer exp;
  tests use `START_MONEY` / `START_EXP`. `/me.flags` includes the `streak:*` flags.
- **Q12 — seasonal featured species.** `liveOpsModsFor(zoneId, now)` (pure, `liveops/schedule.ts`): weekday
  variant pool, active `SEASONAL_EVENTS` for featured zones (bonuses summed), `DAILY_SWARMS[weekday]` for its zone.
  The legacy per-species `+0.025 variant / +0.01 alpha` needs the director to know the species at roll time, so
  `LiveOpsMods` gained an optional `featuredSpecies` (the spec's interface is otherwise verbatim); the roll adds
  the bonus to the same draws (draw count unchanged → seeded sequences unchanged).
- **Rollover** `liveops/rollover.ts` (60 s job started by boot): on a day/week key change → `ewa:liveops`, and
  synthetic rows older than 14 days are deleted (persist `pruneSyntheticQuests`). Rooms apply
  `liveOpsModsFor(zone, now)` at create and on every `ewa:liveops`.

## Raids (§30.4.7, §30.9.2 hotspots)

- **Q14 — `rooms/raidSession.ts`** = pure `RaidSession` (spec constants verbatim; `join/ready/action/tick/catchAttempt/
  leave/boss/toState`) + `RaidRunner` (the room's DB side, `RaidHost` interface, no Colyseus). Each participant holds a
  private `BattleState` (format `raid`, seed forked from the room rng at join); per round the boss battler (HP,
  stages, status) is copied in before each participant's `resolveTurn([action, null])` and read back after, in
  ascending playerId order. Rounds are two-phase — `prepareRound()` (pure, nothing mutated) → ONE transaction
  (participants locked ascending; changed creature rows, consumables, rewards) → `commitRound()` — so a failed
  transaction leaves every private state and the boss unchanged (`rejectRound` re-opens the round, `error internal
  'turnRejected'`), the battle pipeline's NON-NEGOTIABLE 1 applied to raids. Spec signature deviations:
  `action(...)` also returns `'notParticipant' | 'alreadySubmitted' | 'notFighting'`; `tick(now)` returns whether
  a timer transition happened (outbound messages are the runner's job); `catchAttempt` adds `'unknownOrb'`.
- **Q15 — boss PP.** The boss acts once per participant per round, so it would run out of PP (core's NPC choice then
  ends the private battle while the boss stands). The shared boss's PP is restored to ppMax on every copy-in.
  A client preview of a raid turn must apply the same rule. A private battle that ended while the boss stands makes
  its owner a spectator (defensive).
- **Enrage** (phase 2) is applied by the server after the participant turn that crosses `hpPct < 0.30`:
  `stages.atk += 2` once (clamped), events `abilityTrigger { detail: 'enraged' }` + `statStage { cause: 'ability' }`
  appended to every participant's round events. Phase numbering is `RaidState.phase` (0 lobby, 1 fight,
  2 enraged, 3 catch window, 4 over).
- **Lobby:** the fight starts when every present participant is ready, or after `RAID_LOBBY_MS` with ≥ 1 ready
  (unready participants are dropped at the start). A participant is frozen like a battle while fighting
  (`userData.battleId = raidId`, `PlayerState.inBattle`, presence battle → REST party mutations 409), and released
  at the catch window / when fainted out / on leave. `raidJoin` requires ≤ 8 m from the hotspot, no battle/trade,
  `minBadges`, ≤ 8 players, a standing party member.
- **Rewards / catch:** on the defeating round, every participant with damage > 0 gets `50 × bossLevel` money +
  `raidClear` trainer exp in that round's transaction; the client learns it through `inventoryDelta`,
  `progressionDelta` and **`battleEnd { battleId: raidId, outcome: { winner: 0 }, rewards }`** (the spine has no
  raid-end variant — the client must route a `battleEnd` whose battleId is the open raid's id to the raid UI).
  `raidCatch` (one per participant with damage > 0, #14 → `notAllowed 'already'`, no second orb): core's §2.15 via a
  catch-only `resolveTurn` on a copy of the private battle with the boss at H = 1 (its status kept); the orb is
  spent either way; a success inserts that participant's own full-HP copy (party or box), dex, catch exp, quests.
  The roll's events come back as a `raidEvents` message with the roll state's digest.
- **RaidState broadcast.** `state.raid` mirrors `toState()` once per tick, writing only changed fields;
  `roundEndsInMs` is rounded up to whole seconds so the countdown patches ≤ 1/s. Total raid patches are bounded by
  the 20 Hz patch rate regardless of N (asserted in `aoi-fanout.test.ts`).
- **Scheduling:** the shard-0 room checks its zone's `RAID_HOTSPOTS` once a second; when a window is open and not yet
  handled it runs the election (`presence.get('ewa:raid:<id>:<dayKey>')`, miss → `setex(roomId, 3600)` → re-read,
  yield when another room holds it) and opens the raid at `(x, z)`. A lobby still unstarted when the window ends
  closes (phase 4); a finished raid lingers 10 s, then `state.raid = null`. Raid ids other than the open raid's →
  `notFound` (like a foreign battle id).

## Observability (§30.10) and the netcode harness contract (§30.10.3)

- **Q16 — metrics.** `metrics.ts`: rooms keep raw counters; `rollRoomMetrics` turns them into per-second rates once
  a second and recomputes `tickMsP50/P99` over a 1 200-tick (60 s) ring; one `info` line per room every 60 s
  (`roomLogLine`: numbers only). Patch bytes are measured on the wire: `ZoneRoom.meterClient` wraps each client's
  `raw` send and counts frames whose protocol code (`byte0 & 0x1f`, modifier bits masked) is
  `Protocol.ROOM_STATE_PATCH` (15) — `patchBytesPerSec`, plus additions `patchFramesPerSec` and `framesOutPerSec`
  (patch frames + message frames); `room.traffic` keeps the same per client. REST: an `onResponse` hook records
  `METHOD /route` count / p50 / p99 / 4xx / 5xx (bounded 1 000-sample ring). DB: the runtime's `repos.db` is
  `timedDb(...)` (every server transaction timed; `poolInUse` from the pg pool, 0 on PGlite). `GET /admin/metrics`
  = `MetricsRegistry.snapshot()` (the spec's `ProcessMetrics`).
- **Q17 — netcode harness.** `netcode/harness.ts` is the pure §30.10.3 contract (`checkRun`, `checkScaling`,
  `powerLawExponent`, `quadraticModel`, exported from `@ewa/server`) for `tools/netcode-harness` (not in this
  package; not written here) and `aoi-fanout.test.ts`. "msgsOut/s" is read as **websocket frames the server sends**:
  with per-client StateViews a client gets one patch frame per tick however many neighbours changed, which is what
  is linear in N. The entity-level count (PlayerState updates) at a fixed field size grows with density, so its
  exponent is ≈ 1.8 by construction; it is bounded instead per client (≤ its view population × ticks + 10 %) and in
  total (≤ 0.3 × the quadratic model), both as §50.4.5 states.
- **aoi-fanout.test.ts deviations:** bots move 0.30 m per 45 ms running input (6.7 m/s) instead of the matrix's
  "1 unit per tick" (20 m/s is a `speed` reject under §30.2.4's 8.05 m/s cap); they bounce off unwalkable samples
  and a 14 m margin (no handover triggers). The 200-join assertion is < 15 s in-process (measured 4.7–5.4 s): the
  test server runs on single-connection PGlite with all 200 SDK clients in the same event loop; §30.10.3 #5's 5 s
  belongs to the harness against a Postgres-backed server. Bots are created in the DB with today's login already
  granted (so a join is not also a reward write). The raid broadcast is measured on a 20 s round clock (the lobby's
  90 s countdown sits at `RaidState.roundEndsInMs`'s uint16 clamp and would not change). The cheating-profile run
  of §30.10.3 is the harness tool's; the per-client movement authority (speed / dt budget / kick) stays covered by
  `movement.test.ts` + `authority.test.ts`.
- **Measured (10 s windows, this machine):**

  | N | PlayerState patches/s | quadratic 20·N·(N−1) | ratio | server frames/s | mean neighbours | patch B/s/client | tick p99 |
  |---|---|---|---|---|---|---|---|
  | 50 | 10 900 | 49 000 | 0.222 | 795 | 12.7 | 2 937 | 2.27 ms |
  | 100 | 41 703 | 198 000 | 0.211 | 1 586 | 25.4 | 5 532 | 2.76 ms |
  | 200 (+ live raid) | 126 244 | 796 000 | 0.159 | 3 189 | 49.0 | 8 691 | 6.25 ms |

  frames/s power-law exponent **1.002** (< 1.3); raid patches ≤ 1.0 /s per client at N = 200 (≤ 20 asserted);
  zero honest-bot rejections.

## Remaining §30.6.3 rows

- **Admin:** `GET /admin/stats` (loose `AdminStatsRes`: `total, banned, online` + `admins, rooms, battles, raids`),
  `GET /admin/players?q=&page=` (persist `players.search`: `username_lower ILIKE '%'||escapeLike(q)||'%' ESCAPE '\'`,
  q capped at 32 chars, page of 25, newest first). `/leaderboard?mode=dex` ranks by dex caught count; banned
  players are now excluded in SQL for every mode (pages stay full; part 1 filtered after paging).
- **Q18 — field items** (`/item/use`, part-1 seam): `repel` / `lure` (qty 1) spend one and publish
  `ewa:repel { playerId, kind, steps }`; the room holding the player keeps `userData.repel` (metres left, decremented
  by accepted movement, a toast when it wears off); a repel makes `engageSpawn` on a spawn below the party lead's
  level answer a toast + `error { notFound, 'repelled' }`. Lure is recorded only (the spec gives it no server
  effect; the client-side encounter filter reads its own state). This replaces the spec's presence key
  `ewa:repel:<playerId>` with a publish to the owning room (same reach, multi-process safe). `escape_rope` (qty 1,
  route zones only, 409 `notUsableHere` elsewhere or when not in a room — nothing spent) publishes `ewa:teleport`;
  the room snaps the avatar to `zone.spawn` (not during a battle) with a handover cooldown.

## Protocol / persist changes (part 2)

- **protocol** (additive, wire shapes widened only where a response had to carry state): `CLOSE_CODES.replaced`
  4001 → **4101** (P4); `InventoryDeltaBodySchema` / `InventoryDeltaBody`; `CreatureSetupRes`,
  `GuildCreateRes`, `ListingMutationRes` (P1) wired into `ROUTES.creatureSetup`, `guildCreate`, `marketplaceList`,
  `marketplaceBid`, `marketplaceBuyNow`, `marketplaceCancel`. Nothing else changed; protocol's own tests unchanged.
- **persist**: migration `0001_battle_replay` (`battle_history.start jsonb`, `battle_history.final_digest
  varchar(8)`, type `BattleStartSnapshot`); `playerRepo.byIds / search / counts`, `leaderboard(mode: 'rating' |
  'trainerLevel' | 'dex')` (banned excluded in SQL, rating ties by peak then username);
  `progressRepo.markSeen` returns `boolean` (was `void`), `claimObjective`, `pruneSyntheticQuests`;
  `marketRepo.closeExpiredDetailed` (+ `ClosedListing`), `closeExpired` delegates to it; `historyRepo.recordBattle`
  accepts optional `start` / `finalDigest`. `migrations.test.ts` counts journal entries instead of "1";
  `test/admin-replay.test.ts` covers the additions. `pnpm db:generate` → no schema changes.

## For the client (exact names)

- Close code **4101** = replaced by another tab/device (`CLOSE_CODES.replaced`); **4001** is now only Colyseus'
  `SERVER_SHUTDOWN` — `ConnectionOverlay` can drop the "…or the server restarted" dual copy for 4101 and treat
  4001 as a restart/reconnect case.
- `POST /creature/:id/setup` → `CreatureSetupRes` (the creature + `inventoryDelta`); `POST /guilds` →
  `GuildCreateRes` (+ `inventoryDelta.money`); `POST /marketplace/list | /:id/bid | /:id/buy-now | /:id/cancel` →
  `ListingMutationRes` (+ `inventoryDelta`: list → `creaturesRemoved: [creatureId]`, bid → `money`, buy-now →
  `money` + `creaturesAdded`, cancel → `creaturesAdded`). Apply `res.inventoryDelta` through the one
  `applyInventoryDelta` writer (shape = the `inventoryDelta` message minus `type`).
- Reload mid-battle: `POST /zone/enter` for the battle's zone now returns a seat in the battle's room; after
  joining, a `battleResync` arrives unprompted — rebuild the battle UI from it. Other zones stay 409 `inBattle`.
- `GET /me` still has no dex fields / guild id (P2 spec gap): use `GET /dex` and `GET /players/:ownUsername`
  (`guildTag`). `me.quests` now includes `daily:<dayKey>` and `weekly:<weekKey>` entries with a `missions[]` list;
  claim with `POST /quests/claim { questId, objectiveId: missionId }`. `me.liveOps` gained `dailyMissions`,
  `weeklyGoals`, `swarm`, `events`, `raids[]` (loose schema). `me.flags` contains `streak:<n>` /
  `streak:last:<day>` bookkeeping flags — ignore `streak:*` in story logic.
- Raids: `state.raid` (`RaidState`, phase 0–4, `hpPct` only); messages `raidJoin/raidReady/raidAction/raidCatch/
  raidLeave` with `raidId = state.raid.id`; `raidEvents` per round (and one for a catch roll); rewards arrive as
  **`battleEnd` with `battleId === state.raid.id`**. While fighting, `PlayerState.inBattle` is true and inputs are
  refused like a battle.
- Trades: `tradeUpdate` per change; send `tradeConfirm { tradeId, offerHash }` with the hash from the latest
  `tradeUpdate` (or `tradeOfferHash(offers)`); on completion both get `inventoryDelta` + `progressionDelta`.
- DMs arrive live as `dm`; `POST /messages/:username` refuses blocked words with 400 `blockedWord`, strangers
  409 `notFriends`. A fresh account starts at 3 100 money / 30 trainer exp (registration = login day 1).

## Spec coverage (part 2)

| Section | State |
|---|---|
| §30.2.8 tick | done — step 8 trades, step 7 raid half, step 10 percentiles + 60 s line |
| §30.4.7 raids | done (Q14, Q15); RaidState ≤ 1 patch/s measured |
| §30.5.1 #14 / #20 / #21 | done (`raid.test.ts`, `market-routes.test.ts` + `market-concurrency.test.ts`, `challenge-trade.test.ts`) |
| §30.6.3 routes | done: friends, messages, guilds, marketplace (+ expiry job), admin stats/players, leaderboard dex, field items (Q18) |
| §30.6.5 chat filter | done (legacy list, Q1) — DM hard reject, overworld soft censor |
| §30.7 social | done (Q2–Q5); presence distributed half = `PresenceMirror`; `refuseInBattle` still local-only (Q2) |
| §30.8.2 marketplace | done (Q6, Q7) |
| §30.8.3 trades | done (Q8–Q10) |
| §30.9 live-ops | done with data in the server (Q11–Q13); battle pass claim / mythical choice were part 1 (unchanged) |
| §30.10.1 logs | partly: per-room/REST child loggers existed; 60 s room line added; no new redaction work |
| §30.10.2 metrics | done (Q16) |
| §30.10.3 harness | contract done (Q17, `netcode/harness.ts`); `tools/netcode-harness` itself not written (outside this package) |
| §30.11 checklist | chat filter, raid, market expiry, DB-only replay now tested; presence/challenge/toPublic/rate limits from part 1 |
| §50.4.5 matrix | `aoi-fanout`, `challenge-trade`, `raid` added; `handover.test.ts` / `story-beats.test.ts` remain folded into `world.test.ts` (part 1) |
| §50.5 M2/M4 server boxes | aoi-fanout 50/100/200 ✓, challenge-trade ✓, raid ✓, guild routes in rest-auth ✓, market-concurrency ✓ on PGlite (Postgres run needs `DATABASE_URL`; not run here — Docker was not running) |

---

# Part 3 — authority follow-ups (SPEC amendments of 2026-09-25)

§30.4.8 rule 6, §30.5.1 #26–#28 and §50.4.5 A21–A24 (`.design/audits/spec-verification.md` L2-02/03/07/08/25).

- **R2, amended — `/matchmake/*` refused before any reservation (#26, A21).** `onCreate`/instance `onAuth` already
  refused options without the ticket, but Colyseus' `POST /matchmake/joinOrCreate|join|joinById` on a *live* room
  answered 200 with a seat: the refusal came only when the seat was consumed, and the dangling reservation counted
  against `maxClients` for its lifetime (a token holder could fill every shard and make the server open new ones).
  `refuseDirectMatchmaking(klass, ticket)` installs a **static** `onAuth` (the hook `callOnAuth` runs for every HTTP
  matchmaking call, before `createRoom`/`reserveSeatFor`) that throws `ServerError(403, 'noTicket')` without the
  ticket and otherwise returns `true` — which gives Colyseus no auth data, so the instance `onAuth` still runs on
  every seat consumption. Server-side reservations pass no auth context and never call it; `/matchmake/reconnect`
  does not call `onAuth`. It is installed right after `matchMaker.defineRoomType`, because registration logs
  "instance-level onAuth will be ignored" for a class that defines both hooks — false for this static.
- **#27 (A22)** `wrongZone` was already enforced (R2); **#28 (A23)** `inBattle` on `/marketplace/list` was already
  enforced (Q6). Both are now in `authority.test.ts`.
- **S12 — story trainers are fired by their beat only (§30.4.8 rule 6, A24).** `storyBeats.ts STORY_BATTLE_IDS`
  (every `StoryBeat.battle.trainerId`). An `interact` on such a TrainerDef: when the zone's next eligible beat's
  battle names it, that beat runs (`storyBeat start` + its battle, exactly as facing the speaker — the trainer stands
  beside the speaking NPC); otherwise it is a plain NPC: nothing over the wire (no battle, reward or
  `trainer:<id>:beaten`; before, it fell through to the plain trainer row and paid twice). The first half is this
  package's reading of rule 6's "when no eligible beat names it" — the spec does not say what happens when one does.
- **S11 — lava (L2-25).** Content's heightfield has one `water` mask (pond, sea, bog **and** lava; the client renders
  the cinder biome's water as lava). Open water is `walkable = 0` in content, so nobody *walks* on lava; but
  `standable()` let an HM Surf holder stand on any water-only sample, lava included (cinderhold 97 samples,
  ash_route 350). `movement.ts LAVA_BIOMES = {cinder}` / `isLava(h, x, z)` (per zone — the field has no per-sample
  water kind): a surfer is refused lava with `unwalkable`; the boardwalk strip over a lava pond stays walkable
  (content marks it walkable and render draws a pier there, so prediction and truth agree). `SpawnDirector` refuses
  lava for `medium: 'water'` spawns (no draw added: seeded sequences unchanged; no cinder table has water slots
  today). No content change, no heightfield digest change. The SPEC's R10 (a per-sample lava mask in content) would
  replace the per-zone rule.

Tests: `authority.test.ts` A21 (7 direct matchmaking calls, incl. a forged ticket and `joinById` on the live room →
403 `noTicket`; room list, client count and state unchanged; the same player still enters via REST), A22 (offline and
while connected), A23 (second party member, so only the battle can refuse it), A24 (+ the positive control: with
`met_wynn` the same interact fires `mire_rival`); `movement.test.ts` lava in cinderhold / ash_route;
`spawn-director.test.ts` a water-only table in ash_route places nothing. Each was checked against a mutant (fix
removed → the test fails).

---

# Part 4 — the Act I slice loop (SPEC §50.5 M2: "Act I opening plays from STORY", "one clears Grove-Keeper Mira")

- **S13 — the gym's story gate (story-bible §6.1 / §5.4 / §11.1).** The bible says content gates the `verdant_gym`
  interaction on `saw_thinning` (set by `grove_stone`, the gym's own pre-fight beat) so Mira's stone scene precedes
  the fight; neither content nor `leagueRefusal` carried it, so a fresh account could fight (and badge) Mira before
  meeting Wynn or Sable. Content now exports `LEAGUE_STORY_GATES` (`{ verdant_gym: 'saw_thinning' }`, only the gate
  the bible names; `validate.ts` checks each flag is set by a beat that league id speaks in its town) and
  `leagueStoryGate(id)`; `ZoneRoom.leagueRefusal` refuses with the toast "Mira Thornwell is not taking challengers
  yet." + `error { notAllowed, 'leagueLocked' }`. Beats still run first (§30.4.8 step 1), so the chain is
  wynn → sable (beat battle) → the gym door plays `grove_stone` → the next interact is the league battle →
  `bloom_after` after the badge. "You already hold this badge." is checked before the gate (a badge holder is never
  told the gym is closed).
- **S14 — a failed pvp start tells both players, naming the side (client part 2 finding 1).** `startPvp` failures
  carry the `playerId` whose party / battle stopped them; `onChallengeReply` sends
  `challengeResult { result: 'unavailable', reason: { code: 'noUsableParty' | 'inBattle', playerId } }` to the
  accepter **and** the challenger. The step-3 re-check (§30.4.5: accepter only, spec kept) now also carries a
  reason (`expired`, `left`, `inBattle`, `trading`, `tooFar` — `tooFar` names the challenger). `reason` is an
  optional protocol field (older clients ignore it).
- **S15 — `inventoryDelta.placement` (client part 2 finding 2).** Optional, additive
  `placement: Record<creatureId, 'party' | 'box'>` on the wire message (and so on `InventoryDeltaBody`): a battle
  catch and a raid catch report the slot they were inserted in, a trade and marketplace buy-now / cancel report
  `box` (persist moves those into the box). A delta without it is placed by the client's old catch rule.

Tests: `story-beats.test.ts` (new, §50.4.5 M2 row): the chain end to end through the room (wynn → gym refused
before its beat, nothing written → `sable_mire` via the story trainer, its content team, won: flags + 300 money,
then a plain NPC → `grove_stone` at the door → the league battle with Mira's `LEAGUE` team verbatim, won: badge via
`progressionDelta`, `badges` row, reward, gymWin → `bloom_after` → "already hold this badge", nothing written);
forged gym interacts (out of range / another town's gym / unknown id) write nothing; the loss path (no badge, no
money, flags unchanged, the fight offered again after `POST /heal`). `challenge-trade.test.ts`: a pvp start refused
for a fainted party reaches both players with `reason.playerId` = the fainted side (accepter and challenger cases),
nothing persisted; the expired accept carries `reason.code 'expired'`; the trade delta's `placement` is `box`.
`battle-room.test.ts` (catch → `placement party`), `market-routes.test.ts` (buy-now → `placement box`).

# Part 5 — footprints are in the heightfield (audit R1, 2026-09-30)

Content's `getHeightfield` now stamps the zone plan's footprints (buildings, solid set-piece cores, props incl. fence
runs, lamp posts, tree trunks, big rocks) into `walkable` (packages/content IMPLEMENTATION-NOTES, R1). No server code
changed: `validateInput` and the `SpawnDirector` already sample only the heightfield. `test/footprints.test.ts` pins
it: a step from every town building's door step through its door is `unwalkable`; no sample inside any building wall
is walkable; no footprint covers a water sample (a surfer cannot stand in one either); 15 zones × about 1 000–4 000
spawn rolls each never place a spawn whose sample is inside a footprint or inside a house; every npc / trainer / item
/ lore / warp end is walkable. One authored point moved: solenne's spawn (−50, 0) sits in a lamp post's footprint and
the room's existing `nearestWalkable` snap places players 0.5 m away at (−50, 0.5). `movement.test.ts`'s thin-wall
case, vacuous before (mire_route had no thin wall), now runs against a fence / post and got a `dtMs` inside the speed
cap.

# Phase A interiors (2026-10-06)

Every town building opens into a pocket hall in the zone's own outer band (content `interiors.ts` /
`interiorIndex.ts`). Walls and screens are stamped `walkable = 0`, so movement validation refuses them unchanged.

- **Interact targets** (`rooms/interactables.ts`): `warp` = `zone.warps ∪ interiorWarps`; `npc` also resolves hall
  trainers (`interiorTrainers`, plain `TrainerDef`s → `kind: 'trainer'`, flag `trainer:<id>:beaten`, no rematch);
  `item` also resolves `interiorItems` (same `item:<zone>:<id>` flag); `gym` is checked at the leader's own
  `interiorLeaders` x/z (4 m) — `LEAGUE_MARKER` is only the fallback for a league trainer without a hall (supersedes
  R5); new `switch` kind from `interiorSwitches`. Interior NPCs (shopkeepers, residents) are client-local and never
  resolve.
- **Battle position** (`ZoneRoom.battleAt`): `interiorArenaFor(zone, x, z) ?? player position`, used for every
  `startNpc` / `startStatic` (story-beat battles included) and for pvp (the midpoint). Wild battles keep the player
  position (spawns never stand in a pocket). `BattleSession.yaw` (new, `null` outside a hall) and `battleStart` now
  carry `x`, `z`, `yaw` for every sender (npc, static, wild, pvp all go through `open`).
- **Switches** (`case 'switch'`): every `requires` flag held, else toast + `error notAllowed 'switchLocked'`; a
  non-null `sets` not yet held is written in one transaction (`progress.setFlags`), applied, and sent as
  `progressionOnly({ flags })`; a `warpTo` teleports through the same snap as warps (`ZoneRoom.teleport`) — also when
  the flag is already held.
- **Per-player gates**: `ZoneUserData.closedGates` (the `.solid`s of `gatesClosedFor(zone, flags)`; the shared empty
  `NO_GATES` in zones without gates) is passed to `validateInput` as `MovePrev.closedGates`; `standable` /
  `segmentStandable` refuse a sample inside one. It is computed on join (handover arrivals join through the same path)
  and recomputed by `applyFlags` only when a flag is new and some gate is still shut. `applyFlags` is now the only
  writer of `ud.flags` after join: the battle-end badge path (`onProgress` → `badge:<id>`) was writing the set
  directly and now goes through it; battle-end flags (`trainer:<id>:beaten`, `elite:*:beaten`) already did.
- **Spawn director**: a roll inside a pocket footprint (`interiorFootprintAt`) is skipped like an unwalkable one (no
  extra draw, seeded sequences outside pockets unchanged).
- **League order** is unchanged (`leagueRefusal`); the Wardens are now fought at their chambers of `solenne.league`,
  each chamber gate opening on the previous Warden's `elite:*:beaten`.
- **Tests**: `test/interiors.test.ts` (10 tests: pure gate validation; spawn rolls never in a pocket; door warps both
  ways + a hall wall refused; a gate refused → opened by a trainer win → for that player only → open on join from a
  stored flag; Mira at the hall arena with `battleStart` x/z/yaw and nothing at the old door marker; an open-world
  battle keeps the position and `yaw: null`; switch `requires` / `sets` once / `warpTo` incl. with the flag held;
  Solenne Wardens in order with the c1 gate opened by the Veil win; a full Mirevale walk with real inputs → badge).
  `story-beats.test.ts` now challenges Mira 2.5 m in front of her in the hall (was the (0, −23.5) door marker); the
  forged-interact "too far" cases (story-beats, authority A6) stand 26 m away inside the hall (the old spot is outside the AOI now → notFound).
  `footprints.test.ts`'s spawn check uses the STAMPED solids (content drops scatter solids overlapping a pocket from
  the stamp, `interiorPlan.droppedSolids`) and also asserts no spawn in a pocket.
- **Open (content/render)**: a dropped scatter solid is dropped when its circle merely OVERLAPS a pocket footprint,
  so a tree/rock whose centre is outside the footprint (e.g. skyrend `tree@41.82,53.71` between house2 and house3)
  loses its walk block while — unless render also filters `droppedSolids` — it may still be drawn.

## Phase B1–B3 (quest objectives)

- **`restoreZone`**: `completeBeatInTx` adds a `{ kind: 'restoreZone', zoneId }` quest event beside the `flags` event
  when `beat.harvest?.to === 'intact'` (both the plain-beat path in ZoneRoom and the battle-beat path in
  battleSession go through it). Today that is `restore_the_grove` (mire_route) → q10 `restore`, and `solenne`'s restore beat.
- **`deliverItem`**: `ZoneRoom.onInteract` `case 'npc'` runs one transaction: `deliveriesFor(npcId)` lists the open
  `deliverItem` objectives of active quests naming that npc; for each, the bag is read from the DB (`inventory.qty`,
  not the cached `ud.inventory`, which REST purchases do not update); with `qty` or more the items are spent
  (`inventory.add(-qty)`) and a `{ kind: 'deliver', npcId, item, qty }` event joins the `talkTo` event in the same
  `advanceQuests` call. Then `inventoryDelta` (new quantities) + `progressionDelta.questProgress`. Short of items:
  nothing is spent and the player gets an info toast `Bring <qty> × <item name> to deliver.` (deviation: the spec named
  no feedback). A story beat whose speaker is the npc still runs first (no delivery that interact).
- No route change: `POST /quests/claim` (all objectives done, grants money / items / creature / flag once, 409
  `questIncomplete` / `AlreadyClaimed`) already existed in `rest/routes/me.ts`.
- **Tests**: new `test/quests.test.ts` (5: restoreZone only for its zone and only while q10 is active; `deliveriesFor`
  only while q08 is active; short → toast + nothing spent; enough → spent in the same tx with `inventoryDelta` +
  `questProgress`, once; no q08 → items kept; claim 409 until all done, then once). `story-beats.test.ts` + 1
  (`restore_the_grove` advances q10 `restore`, a beat without harvest does not).

# Phase B progression walker (B5 + B6, 2026-10-06)

The §50.5 M3 walk — one headless account plays Acts I–III through the real server — restored from the WIP commit
`a6606df` (`test/walker.ts`, `test/pathing.ts`, `test/progression.ts`, `test/progression-act{1,2,3a,3b,3c}.test.ts`)
and taught the Phase A interiors.

- **Own vitest project.** `vitest.progression.config.ts` (root) runs `packages/server/test/progression-*.test.ts`
  one file at a time in file-name order (a `BaseSequencer` subclass), with the default config's aliases; root script
  `pnpm test:progression [leg]`. The default `vitest.config.ts` excludes those files, so `pnpm test` stays fast.
  `EWA_PROGRESSION_WRITE=1` rewrites a leg's end fixture (`test/fixtures/progression/<leg>.json`); without it the leg
  compares its end signature (zone, badges, story flags) with the committed one. Each leg starts from the previous
  leg's fixture. `EWA_WALK_LOG=<file>` streams a live trace.
- **Halls.** `Walker.walk()` leaves the hall it stands in when the goal lies elsewhere (through `<id>.out`, taking a
  warp tile first when the exit is beyond a sealed wall) and enters a goal's hall through its door warp (`<id>.in`).
  `Walker.reachLeader(id)` (used by `goTo('gym', …)`, so `winLeague`, `expectLocked` and league-speaker beats) walks
  to where the trainer stands for this player (`leaderSpot`: Kirei greets in the foyer until `wardens_met`), clearing
  the hall on the way: each step is re-planned from the player's real flags (GET /me ∪ `badge:*`) and position — the
  reachable unbeaten gym trainers and usable unset switches, ranked by content's own `walkInterior` order; when none
  is reachable, `hop()` takes a warp tile whose landing reaches a goal (Vesperveil's cells; its decoys never qualify).
  Gym trainers are fought healed (POST /heal works anywhere in a healer town — the halls' nurse counters are client
  dialogue) with the best lead; a loss heals and retries (twice). `winLeague` now heals **after** reaching the leader
  (the gym trainers on the way wear the party).
- **Pathing** (`test/pathing.ts`): `findPath` / `steps` take the player's closed gate solids
  (`gatesClosedFor(zone, flags)`) and pass them to `standable` / `segmentStandable` — the exact predicate the room
  uses — so no path crosses a gate the room would refuse. Hall walls are in the heightfield already.
- **Leg changes.** act1: Mira's pre-beat refusal (`expectLocked(verdant_gym)`) is dropped — she stands behind two gym
  trainers (L8–10) a fresh L5 starter cannot pass, and her gate flag is set by her own beat `grove_stone`, which plays
  the moment she is in reach; Karn's and Maren's refusals are still walked (their halls are cleared on the first
  visit, the refusal is asked at the leader).
- **Smoke.** `test/progression-halls.test.ts` (same project, ~4 min): every gym hall and the league hall walked with
  real inputs by a set-up account (five L100 creatures, previous badges and the leader's beats granted through the
  repos — setup only). It pins the planner on all eight gym designs and on the league hall (Kirei's foyer charge, the
  four chambers in order).
- **B6 — `scripts/seed-progression.ts`** (`pnpm --filter @ewa/server seed:progression <leg> <username>
  [--password <pw>]`; `DATA_DIR` resolved from `packages/server` like the server's `./.data`, or `DATABASE_URL`):
  loads a leg fixture into a dev account. An existing account keeps its login, look, admin bit and history; its
  progression rows (creatures, bag, badges, flags, dex, quests, battle pass) and `money / zone / position / title /
  trainer_exp` are replaced. A missing account is created (`<username>@dev.ewa`, password `correct horse battery`
  unless `--password`). Creature ids are regenerated; fixture columns the live schema lacks are dropped. Stop a
  PGlite dev server first (one writer per directory).

## Phase C1 raids (server half)

- **`battleResync { battleId: raidId }`** now goes to every participant twice (`RaidRunner.resyncAll`): at the fight
  start (lobby → phase 1, right after `setFighting`) with `RaidSession.viewFor(playerId)` — the private battle with the
  shared boss copied in, `turn 0`, `canCatch false` — and when the catch window opens (the round that fells the boss,
  after its `raidEvents` and **before** its `inventoryDelta` / `progressionDelta` / `battleEnd`) with
  `RaidSession.catchStateFor(playerId)`: the §2.15 roll's pre-state (lead at full HP, boss at 1 HP, nobody switching,
  `ended null`), `canCatch` true only while the participant may still `raidCatch` (damage > 0, no attempt yet).
  `rollCatch` builds its state from the same private `catchState(p, true)`, so the resync is exactly what the roll
  starts from. `stateDigest = digestBattleState(state)`. Before this, the client had no `BattleState` to seed a raid
  battle from (only `raidEvents` + `battleEnd`).
- No ZoneRoom change: a client-sent `battleResync { battleId: raidId }` still answers `notFound` (the client never
  sends one for a raid: a raid has no preview / digest check, like pvp).
- Tests: `raid.test.ts` — the room test asserts both resyncs per participant (fight start: format `raid`, turn 0, own
  trainerId, full boss HP, digest = `viewFor`; catch window: not ended, boss 1 HP, `canCatch` = damage > 0, ahead of
  the round's `battleEnd`; none to a non-participant); the pure phases test asserts `catchStateFor` (null for a
  stranger, `canCatch` false once the attempt is spent).

## Phase C3 — visited flags and fast travel (2026-10-06)

- **Visited.** `onJoin` (fresh join and handover arrival alike) fires `markVisited` when the cached flags lack
  `visited:<zone>`: one `progress.setFlags` transaction, then `applyFlags` and a `progressionDelta { flags: [flag] }`
  (asynchronous, like the daily-login grant, so the join never waits on it). Registration writes `visited:` for the
  starting zone inside the register transaction, so a new account's first join sends nothing and the authority
  snapshots (A1 / A21 / A22) stay byte-identical.
- **`fastTravel { zoneId }`** (`ZoneRoom.onFastTravel`) checks, in order: `notTown` (destination kind is not town),
  `notVisited` (flag cache), `travelGated` (badge gate, belt and braces), `travelBusy` (battle — raids included, they
  set `battleId` — trade, raid participant, or a crossing in progress), `travelCooldown` (`fastTravelReadyAt`: 3 s
  after an accepted trip and after any handover arrival). Each refusal is a warn toast + `error notAllowed <reason>`.
  Accepted: the cooldown starts and `seatHandover(client, dest, dest.spawn)` runs — steps 2–5 of the edge crossing,
  extracted from `beginHandover` unchanged (reserve on the destination, presence reservation, `handover`,
  `ud.handover = pending`); the destination validates and acks it exactly like an edge crossing (one position write,
  `reachZone` quest events). A trip to the zone you stand in teleports to its spawn (`travelBlocked` if nothing
  walkable is near).
- `LIMITS.fastTravel` 4 / 1 s (it would otherwise fall to `roomOther`).
- **Tests.** `test/fast-travel.test.ts` (5): registration marks the start zone; a first join of another zone writes the
  flag once (row + one delta), a rejoin nothing; an accepted trip from Mire Route = `handover` to Mirevale's spawn, the
  destination takes the player, the ack writes the row, the arrival starts the cooldown; refusals notVisited / notTown /
  travelGated, a same-zone hop then travelCooldown, accepted again after 3.1 s; travelBusy in a pvp battle.
  `test/helpers.ts` `storyOnly` now also drops `visited:`, so story-flag comparisons (world, story-beats, interiors, the
  progression walk) ignore the new bookkeeping flags.
- **Found, not fixed (pre-existing):** a page reload within the 20 s reconnect window takes the old avatar over
  (`existing` in `onJoin`) and keeps `lastSeq: existing.seq`; the new client counts from 1, so every input is
  `staleSeq` until its seq passes the old one (seen live: ~15 s of rejected movement after a reload).

## Reconnect input seq (2026-10-06, fixes the "found, not fixed" above)

- `ZoneRoom.onJoin` on a takeover (an existing `PlayerState`) now resets `ps.seq = 0` and starts `userData.lastSeq` at
  0 (spec §30.2.2 step 5 always said `lastSeq: 0`; step 4 now says the takeover resets `ps.seq`). A takeover is always
  a new client — a reload or a second tab; a Colyseus reconnection (the SDK's own, same client object) goes through
  `onReconnect`, never `onJoin` — and a new client counts from 1. Resetting only `lastSeq` would not have been enough:
  the client's reconciler ignores an ack below its last one (`LocalPlayerController.reconcile`), and the join state
  would have carried the old seq, so the echoed seq restarts with the baseline.
- Test: `test/authority.test.ts` A14b — seq 400 on the old socket, an abnormal close (the avatar is held for the
  reconnection window), a fresh `/zone/enter` seat from the same room, then `seq: 1` moves the avatar at once with no
  `staleSeq` counted. It fails before the fix (the echoed seq stays 400).

## Phase C6 — password reset + email verification (2026-10-06)

- **Routes** (`rest/routes/auth.ts`, protocol `ROUTES.authForgot/authReset/authVerify/authResend`):
  `POST /auth/forgot { email }` → always 204 (unknown address included); a known, unbanned account gets a 30 min reset
  token + audit `auth.forgot`. `POST /auth/reset { token, password }` → hashes first (an unknown token costs the same
  argon2id), then one tx: `consumeEmailToken('reset')` (FOR UPDATE) → `setPasswordHash` → `revokeAll` refresh tokens →
  `markEmailVerified` (the link proved the address) → audit `auth.passwordReset { revoked }`. `POST /auth/verify
  { token }` → stamps `email_verified_at` (first stamp kept), audit `auth.emailVerified`. `POST /auth/resend` (bearer) →
  a fresh 48 h verification link; 409 `alreadyVerified`. Bad tokens → 400 `{ code: 'badToken', reason: 'unknown' |
  'expired' | 'used' }` (the reason is safe to show: a token is 256 random bits, the reason reveals nothing about
  accounts). Registration issues a verification token in its transaction and mails it after commit.
- **Rate limits** (`LIMITS`): `forgot` 5/h per IP (429); `forgotEmail` 3/h per address — over it the 204 is answered and
  nothing is sent (a 429 there would reveal nothing either, but silence keeps the response uniform); `emailToken` 20 /
  15 min per IP on reset + verify; `resend` 3/h per player.
- **Tokens**: 32 random bytes base64url, sha-256 hex in `email_tokens` (persist migration `0002_email_tokens`), single
  use, and a new token of a kind supersedes every older unused one of that kind (only the newest link works).
- **Mailer** (`src/mail/mailer.ts`, `ServerDeps.mailer?` → `Runtime.mailer`): SMTP via nodemailer when `SMTP_URL` or
  `SMTP_HOST` is set; otherwise `fileMailer` writes `DATA_DIR/mail/<iso>-<n>-<reset|verify>.eml` (nodemailer's stream
  transport composes the MIME, so the file opens in any mail client; the link is in the text part); `NODE_ENV=test`
  without SMTP → `memoryMailer` (tests read `runtime.mailer.sent`). `deliver()` is fire-and-forget after the response
  (no SMTP latency in the request, no timing difference between known and unknown addresses beyond the DB lookup);
  failures are logged with the tag only.
- **Env** (`env.ts`): `SMTP_URL`, `SMTP_HOST`, `SMTP_PORT` (587), `SMTP_USER`, `SMTP_PASS`, `SMTP_SECURE`, `MAIL_FROM`,
  `PUBLIC_WEB_URL` (default `http://localhost:5173`; links are `${PUBLIC_WEB_URL}/reset?token=…`, `/verify?token=…`).
  Decision: production without SMTP **warns** at boot (`envWarnings`: no SMTP, `@localhost` sender, localhost web URL),
  never refuses — mail is optional so a deployment stays possible without a mail provider.
- **Profile**: `PlayerProfile.emailVerified` (optional on the wire, always sent by this server) from
  `players.email_verified_at`.
- **Purge** (2026-12-10): `jobs/tokenPurge.ts` runs at boot and hourly; see "Token housekeeping" below. A reset does
  not kick live room sessions; their access tokens lapse within 15 min and the next refresh fails.
- **Tests**: `test/rest-auth.test.ts` "Phase C6" (6), `test/mailer.test.ts` (4).

## Phase D1–D3 — story grants, TMs + tutor, stone and trade evolutions (2026-10-06)

- **Grants.** `completeBeatInTx` now takes `repos.inventory` and adds `beat.grant` in the beat's transaction (the done flag
  keeps it once per player); it returns `items` (absolute counts). `ZoneRoom.onInteract` (non-battle beats) updates
  `ud.inventory` and sends an `inventoryDelta` before the `progressionDelta`; `battleSession` merges them into the battle
  delta's `items` (the room cache refreshes from `inventoryAll` as before).
- **`POST /creature/:id/moves`.** Accepts, per id: a move the creature already knows (so a TM/tutor move survives a
  reorder), a level-learnset move at or below its level, or a `TM_MOVES` move whose `tm:<move>` the player owns and the
  species can be taught (`canLearnMachineMove`). TMs are never spent.
- **`POST /creature/:id/tutor { move, forget }`.** Presence zone must hold an NPC whose `tutor` lists `move`
  (`noTutorHere`) — zone-level like the shop, no distance check (presence has no position); learnable (`notLearnable`);
  not known (`alreadyKnown`); four moves need `forget` (`movesFull`, `notKnown`). Player row locked; money −
  `MOVE_TUTOR_PRICE` (`InsufficientFunds` from the repo); audit `creature.tutor`.
- **Shop.** A key item (TM) buys with `qty: 1` only (`oneAtATime`) and not when already owned (`alreadyOwned`); key
  items stay unsellable (`priceOf` gives held/key items no sell price).
- **`POST /item/use` with a stone.** Needs a target and qty 1, checks ownership and that the target reacts
  (`itemEvolutionTarget`, else `noEffect`), spends nothing and answers `creaturesUpdated: [creature]`, `events:
  [{ t: 'evolveReady', into, item }]`. Evolution stays an explicit second step.
- **`POST /creature/:id/evolve`.** Player row locked. In order: core's level `evolveReady`; else a stone evolution while
  the stone is owned (one spent, response `inventoryDelta.items`); else a trade evolution while the creature carries
  `TRADE_EVOLVE_RIBBON` (removed by the evolution); else `notReady`. Audit detail gains `via`.
- **Trades.** `tradeSession.complete` marks each received creature whose species evolves by trade with
  `TRADE_EVOLVE_RIBBON` (row updated in the same transaction) and lists it in that player's `creaturesUpdated` as well as
  `creaturesAdded`. The ribbon is the persisted licence, so the evolve prompt can be answered later ("Not now"), not only
  in the session of the trade. No migration: `ribbons` is an existing jsonb column nothing else used.
- **Not done**: a quest reward that names a TM the player already owns stacks a second copy (harmless, never used up);
  no per-NPC distance check for the tutor (zone presence only).
- Tests: `test/tms-evolution.test.ts` (8). Named so it is NOT matched by the `progression-*.test.ts` exclusion.

## Phase D4/D5/D7 (2026-10-06)

- **D4 shinies.** `shinyFromDraw(u)`: `(u · 2^32) mod 512 === 0` on the ALPHA draw — no extra draw, so every seeded spawn
  sequence is byte-identical to pre-D4 (`test/shiny.test.ts` pins the digest `8880f1e7` captured by running the HEAD
  director on the same seed). P = 1/512 exactly; independence from the alpha threshold to 2^-23. `SpawnRecord.isShiny?`
  (optional so existing literals compile), `SpawnState.isShiny`, `newCreature(…, { isShiny })`, `toInstance` carries it,
  the catch inserts it and `markCaught(…, isShiny)` marks the dex. Trade / market buy / market expiry / evolve pass the
  creature's flag to `markCaught`. `GET /marketplace?isShiny=`; `listingView` adds `isShiny` only when true.
  Statics, trainers, raid bosses: never shiny. No live-ops shiny bonus.
- **D5 achievements.** `game/quests.ts`: `target` covers the new kinds; `absoluteValue` (`dexCaught` ← `dex.caught`,
  `loginStreak` ← `streak.days`) max-merges and skips the write when nothing grew; `matches` adds `catchTier`,
  `completeTrades` (`trade`), `clearRaids` (`raidClear`). Emitters: battle catch (`catch` + isAlpha/isShiny, `dex`),
  raid catch (`catch` + isAlpha, `dex`), raid rewarded clear (`raidClear`), trade completion (`dex` when creatures were
  received; `trade` existed), `dailyLogin` (`streak`; `DailyLoginGrant.questProgress`, sent with the join's
  progressionDelta; the REST login path ignores it — the client reads `/me`). **Not wired**: market purchases and
  evolutions do not emit `dex` (the next catch / trade catches the absolute count up).
- **D7 weather.** `game/weather.ts`: `WEATHER_BUCKET_MS = 6 min`, `WEATHER_SCHEDULE` per biome, one draw per
  (seed, zone, bucket). ZoneRoom writes `state.weather` at create and in tick step 1b when the bucket changes (only when it
  differs). `BattleDeps.weather(format, at)` → `open()` passes it to `createBattle` and records it in
  `start.weather`: wild/static/trainer/league outside `interiorAt` pockets, never pvp/raid. `env.WORLD_WEATHER`
  ('on' | 'off', default 'on'); **`testEnv` defaults to 'off'** so every pre-existing room test (and the progression walk)
  stays independent of the wall clock — `test/weather.test.ts` turns it on.
- Tests: `test/shiny.test.ts` (4), `test/achievements.test.ts` (6), `test/weather.test.ts` (6); Phase D5 assertions added to
  `challenge-trade.test.ts` (trade source) and `raid.test.ts` (raid source). Full `npx vitest run packages/server`: 29 files,
  218 tests green.

## Phase D6 — doubles (2026-10-06)

- **Start.** `startNpc` opens `slots: 2` when the trainer / league row is `doubles: true` with a team of 2+ AND the
  player has two usable creatures; otherwise singles (the documented fallback — never a refusal). `open(…, doubles)`
  writes `slots: 2` into `battle_history.start` so the row replays alone. Wild / static / pvp / raid stay singles.
- **Actions.** `BattleCoordinator.action(…, pos?)` (ZoneRoom passes `m.pos`). Doubles goes through `actionAt`: `pos`
  absent → the lowest required position still empty; `actionNotRequired` / `alreadySubmitted` / `validateAction(…, pos)`
  / `switchToActive` (both positions to one creature) / `noItem` (two uses of one item need two). `pending` holds one
  `[pos0, pos1]` pair per PLAYER side (NPC sides stay `null`, so `battle_history.actions[i][1] === null` still holds for
  NPC battles); the turn resolves when every required position of every player seat is in (`sideReady`).
- **Rate limit.** A doubles turn's two `battleAction`s arrive in one burst; with the shared 4 / 1 s window the second
  pick was dropped (`rateLimited`) after two quick turns — found by the walker in act3a, a real client bug. `ZoneRoom.dispatch`
  now counts a `pos: 1` battleAction from a player in a doubles battle in its own window (`LIMITS.battleActionPos1`, 4 / 1 s);
  singles traffic, and `pos: 1` in a singles battle, stay on the one `battleAction` window. Clients should send `pos`.
- **Deadline / leave.** `autoPair` fills only missing positions (replacement → the lowest unchosen bench creature;
  otherwise the first move valid for the position, else forfeit). `forfeitIfActive` has a doubles branch (unreachable in
  v1: pvp is singles).
- **Walker** (`test/walker.ts`): `fight()` previews `resolveTurn(state, [pair, null])` and sends one
  `battleAction { pos }` per required position (each after a limiter advance); `chooseDoubles` = core's
  `chooseNpcDoubles`, or per required position the best-matchup bench creature in a replacement. Singles path unchanged.
- **Tests.** `test/doubles.test.ts` (5): doubles start + per-position play + reward/flag + DB replay; singles fallback
  with one usable creature; draco_gym doubles / a plain trainer singles; per-position rules + deadline fill; and the real
  room (interact with Rocker Jinx, two `battleAction { pos }` per turn, every digest = the client preview, win).
  `battle-room.test.ts`'s 12-league suite plays draco_gym and aurelia as doubles (desync 0, replay from the row).

## Phase D8–D11 — world systems (2026-10-06)

- **Movement.** `BIKE_SPEED` / `MAX_BIKE_STEP`; `MovePrev.clearedObstacles?` and `canBike?`; `standable` /
  `segmentStandable` gain a trailing `cleared` set (default empty — the walker's `pathing.ts` calls are unchanged); a
  sample stamped by a cleared obstacle (`obstacleAt`) is standable; `bike = input.bike && prev.canBike` picks the bike cap
  and turns `canSurf` off for that segment; the verdict carries `bike`. `onOpenWater(h, x, z)`.
- **Room.** `canBike` = owns `bike` && `interiorAt(zone, ps) === null`; `ps.surfing` / `ps.biking` written only on
  change. `ud.clearedObstacles` from the flags at join, recomputed by `applyFlags` on an `obstacle:` flag.
- **Fishing.** `onFish`: busy → `busy`; no `old_rod` → `noRod`; in a hall or no open (non-lava) water within 2.5 m along
  the cast heading of the ACCEPTED pose → `noWater` (a boardwalk counts); `rollFishing` (spawnDirector.ts, the spawn draws
  over the eligible water slots) from `fishRng` = `createRng(seed:zone:shard:boot:fish)` — its own stream so the root's
  forks (spawns, battles, raids) are unchanged; none → `nothingBites`; else `startWild` at the player. Bites never join
  a director (`<zone>:fish:<n>`; `release` of an unknown id is a no-op).
- **Obstacles.** `findTarget` resolves `obstacle`; `rangeFor` 3 m; `clearObstacle`: `alreadyCleared` / `needHm` /
  `needType` (party loaded from the repo; fainted members count), flag + hidden item in one transaction, then
  `inventoryDelta`, `progressionDelta`, success toast.
- `LIMITS.fish` 1 / 1.5 s.
- **Test change.** `spawn-director.test.ts`'s 100 000-roll weight test now samples the land slots only: a water slot's
  roll survives only when one of its 8 position draws lands on water (≈ 0.5 % of mire_route), which it under-represents by
  design (this was already true of every table with water slots; mire_route simply gained some). `shiny.test.ts`'s pinned
  pre-D4 spawn-stream digest is now computed over the director's pre-D8 inputs (mire_route's land slots and its field with
  the obstacle cells un-stamped): the digest is unchanged (`8880f1e7`), so the director code itself did not move.
- Tests: `test/world-systems.test.ts` (10: pure bike / ridden water / cleared obstacles / rollFishing ×2; live surf,
  fishing ×2, Cut, bike).

## Phase D12–D13 — ranked queue (2026-10-06)

- **`rooms/matchQueue.ts`.** `MatchQueue` over a structural `RankedKV` (Colyseus `Presence`): entries in the hash
  `ewa:ranked:queue` (field = playerId), so the queue spans zones / shards / processes and a crossing keeps the place.
  `tick()` runs on every process each `RANKED_TICK_MS` (1 s, `server.ts` timer; tests also call
  `runtime.matchQueue.tick()`), never re-entered; only the `ewa:ranked:leader` lease holder (5 s TTL, check-set-check like
  the raid hotspot owner) pairs. Stale entries (no presence key → the process died) are dropped. Pure `pairUp` (oldest
  first, smallest gap within BOTH players' `rankedWindow`) and `RankedArena` (the arena room's pending matches).
- **Arena = Mirevale (deviation from the brief's "Solenne").** Solenne is gated by `ascend` and `onAuth` refuses a
  seat in a gated zone, so most players could not be handed over there. `RANKED_ARENA` = mirevale (22, 16), spots ±3 m
  in x (snapped walkable; the east green: no NPC, interior or link edge).
- **Flow.** Match → arena room picked once (`pickZoneRoom`) → `ewa:ranked:arena:<roomId>` (the arena room records it,
  20 s expiry) → `ewa:ranked:match` broadcast; each room hosting a player (skipping the destination side of a crossing,
  `arrival` set) sends `rankedStatus matched` and teleports (same room) or runs `seatHandover(client, zone, spot, roomId)`
  (new optional `roomId`: `zoneRoomById` instead of `pickZoneRoom`). Busy at match time → `idle busy` + `ewa:ranked:cancel`;
  other rooms tell the other player `cancelled`; the arena room tells late arrivals in `rankedPass` (tick step 9b).
  `rankedPass` starts the battle once both are present with `arrival` / `handover` null and no battle: plain
  `battles.startPvp` (format `pvp`, Elo through the existing §30.4.4 path — once per player; no `ranked` flag on the
  session: every pvp battle was already rated). Then `idle started` to both.
- **Queue drops.** A real leave (`removePlayer` when not `movedAway`) leaves the queue and cancels an arena match the
  player belongs to; `onBattleStart` drops every seat holder from the queue (`idle busy` if they were queued).
- `LIMITS.rankedQueue` 4 / 5 s. `Runtime.matchQueue` (deps.ts), built in `boot` with the presence driver.
- Not done: a rejoin of a reconnecting player inside the 20 s window keeps the entry (allowReconnection does not run
  `removePlayer`), which is intended; a Redis multi-process run was not exercised (LocalPresence only in tests).
- Tests: `test/ranked.test.ts` (10: 5 pure, 5 live incl. cross-zone handover + Elo once, arrival expiry, widening and cap).

## Phase D14 — post-game (2026-10-06)

- **League rematch.** `ZoneRoom.leagueBeaten(ud, id)`: the champion flag held and the trainer beaten (gym: badge; Warden /
  Champion: `setsFlags`, plus the champion flag for Zeon). `leagueRefusal` returns null for it (before the Champion every
  refusal is unchanged — the progression walker's league legs see no difference). The `gym` interact then reads
  `flagSetAt(league:<id>:rematchAt)`: inside `LEAGUE_REMATCH_COOLDOWN_DAYS` → toast + `error leagueLocked`; otherwise
  `startNpc({ kind: 'league', league, rematch: leagueRematch(id) })` — team and reward from the rematch row, `rematch: true`
  on the session. The end transaction's rematch branch pays `npc.reward` and the stage exp, writes no badge and no
  `setsFlags`, and clears + re-sets the cooldown flag (`setFlags` is insert-or-ignore, so the set time would otherwise stay
  at the first win). Quest `defeatTrainer` / `win league` still advance.
- **Battle tower.** `rooms/towerSession.ts` (`TowerSessions`, constructed by every room, only Solenne holds the
  attendant): `start` / `next` / `quit` / `onLeave` / `onBattleEnd`; `towerTeam(seed, wins)` and `towerPosition(wins)` are
  pure. `BattleCoordinator.startTower(seat, picks, foes, trainerId, at)` — format `trainer`, `tower: true`, `noExp`, no
  inventory snapshot (items refused `noItem`), synthetic `tower:` ids (no creature row is written). The end transaction's
  tower branch: `streaks.recordWin` / `endRun`, the set reward (money + items, audit `tower.reward`) every 7th win, carried in
  `RewardsSummary.items` (the first non-empty use of that field); the result rides `session.towerResult` to the room's
  `onEnd` → `TowerSessions.onBattleEnd`. A draw ends the run like a loss.
- **Not done / honest limits:** the run lives in room memory — a server restart mid-run leaves `current` at its last value
  until the next `start` resets it (the leaderboard's `best` is unaffected). The tower fight forms where the player stands
  in the foyer (no arena room there). No live browser verification this phase.
- `GET /leaderboard?mode=towerStreak` (`streaks.leaderboard`); every mode's rows gain `towerBest` / `towerCurrent`.
- Tests: `test/postgame.test.ts` (10: rematch content, two coordinator rematches, pure tower rules, four coordinator tower
  runs incl. 7 wins + reward + retire, a loss, items refused; two live cases through the room — gym rematch refusal /
  cooldown / rematch team, tower start + leaderboard).

## Phase E5 — mythical choice gate (2026-10-06)

- **Defect fixed.** `POST /battle-pass/mythical-choice` did not check the trainer level, and persist's
  `setMythicalChoice` created the missing level-50 row. Any account could take a level-50 lumyth / noxmyth at trainer
  level 1. The client offers the choice in place of a Claim button on the level-50 tile, so the route now does both,
  in one transaction:
  1. `trainerLevelFor(exp) < 50` → 409 `levelLocked`, nothing written.
  2. If level 50 is not claimed yet, it claims it: the row, its 5 000 money and items, and the `battlePass.claim`
     audit.
  3. Then the one-time choice. A second choice → 409 `AlreadyClaimed`.
  Persist's `setMythicalChoice` now requires the row (`Forbidden` without it), per spine §5.2.
- Test: `authority.test.ts` A10b (the §50.5 M4 "battle-pass claim/mythical-choice … A10 plus a positive control at
  level 50").
- **Leg boundary clock** (`progression.ts startLeg`): each leg boots a fresh server whose injected clock starts at
  wall time, while the previous leg's clock had run hours ahead (the walker advances it for the rate-limit
  windows). act3c caught it: `circuit` (act2) carried an earlier `earned_at` than `current` (act1), so GET /me's
  badges (ordered by `earned_at`) came out of story order. `startLeg` now advances the new clock past the snapshot's
  latest timestamp (`latestTimestamp`); the seed script shifts all of a fixture's timestamps so the latest is now
  (order kept). A harness defect, not a game one.
- **Results on main after 9dc5b30 + the D/E phases** (one `pnpm test:progression progression-act` run, fixtures
  re-recorded with `EWA_PROGRESSION_WRITE=1`): act1 695 s, act2 810 s, act3a 331 s, act3b 393 s, act3c 229 s
  (≈ 41 min), desyncs 0 throughout; act3c ends with GET /me showing the 8 badges in story order, the three
  `elite:*:beaten` flags, `champion:zeon:beaten`, all 33 beats and all 8 statics. `progression-halls` 9/9 (254 s).
  The content/server defects suspected before Phase A (`umbral_observatory.stair`, the `hollis_siege` /
  `reeve_observatory` story trainers, galaxion's `flag:ledger_read` gate) did not reproduce: those beats, the warp and
  the static all pass through the room. A static reachability sweep (every npc, trainer, warp and static of all 21
  zones from every linked edge with the walker's own A*) found nothing unreachable.
- **Observed, not changed**: interact range is distance-only, so a warp tile can be pressed through a hall wall
  within 3 m — in Vesperveil the walker leaves the leader chamber via `decoy_1` (W cell, z 5.2) from the south side of
  the z = 4 wall instead of the `return` tile. Content's own `walkInterior` (`reachNear`, 3 m) has the same
  semantics, so this is consistent; a line-of-sight rule would be a design change.

## Town arrival point (2026-10-06)

- Fast travel (`onFastTravel`: the handover's entry point and the same-zone hop), the escape rope (`onTeleport`) and
  a fallback join (`onJoin` step 3 when the row is for another zone, and the last resort of its unwalkable snap) use
  content `arrivalPoint(zone.id)` instead of `zone.spawn`: the plaza in the eight towns whose spawn is on the west
  road, Mirevale's spawn `(0, 6)`, every other zone's spawn (so the rope, route-only, is unchanged).
- Facing: the avatar takes `arrivalPoint.angle` (toward the plaza centre) on a fallback join, a rope or a same-zone
  hop, and on a handover arrival whose `(x, z)` equals the arrival point (= a fast-travel arrival; an edge entry stands
  6.5 m inside an edge and never matches). The handover reservation carries no angle, so this keeps the protocol as is.
- Unchanged on purpose: `entryPoint` (edge handovers, including its `dest.spawn` last resort), `rankedArenaSpots`
  (Mirevale), and so every path the progression walker takes (it enters through its persisted row and crosses edges;
  `progression-halls.test.ts` re-run green).
- Tests: `test/fast-travel.test.ts` (cinderhold: handover to the arrival point, landing + facing, same-zone hop; a
  fallback join lands there), `test/fixes.test.ts` (the rope on a route = its spawn).

## Majin / Tenjin bands (2026-10-11)

- `rooms/battleSession.ts`: `bandsOf(inventory)` (exported) reads `majin_band` / `tenjin_band` from the start
  transaction's inventory snapshot; `playerSide(…, inventory)` adds `bands` only when the player holds one (wild, static,
  trainer / league and pvp starts; the tower passes none — bands are not used there). `startNpc` copies the trainer's /
  league trainer's content `bands` onto the NPC side. The start snapshot (battle_history.start) carries them, so a
  history replay transforms the same way. Action messages pass `transform` through to core's `validateAction`
  (`notAllowed` / `cannotTransform` when refused).
- Protocol: the `move` action accepts `transform: z.literal(true).optional()`.
- Tests: `test/bands.test.ts` (3: bandsOf; a Tenjin transformation end to end with digest = client preview and the second
  transform refused; no band → `cannotTransform`). `npx vitest run packages/server`: 35 files / 261 tests (the 12 seeded
  league battles, three of them with bands now, still desync 0).

## Arena PvP — battles outside the world (2026-10-11)

Protocol contract: `packages/protocol/src/arena.ts` (+ `ArenaState`). The in-world PvP (walk-up challenge §30.4.5, the
Mirevale ranked queue §30.4.5a) is unchanged.

- **Files.** `rooms/arenaQueue.ts` (pure `pairArena` + `ArenaQueue`, presence-keyed like `MatchQueue`),
  `rooms/arenaLobby.ts` (`ArenaLobby`: the queue's match step, invites, training, rejoin, busy rules, pushes;
  `Runtime.arena`), `rooms/ArenaRoom.ts` (room type `arena`, one per match), `rest/routes/arena.ts` (the 7 routes),
  `matchmaking.ts` (`ArenaMatch`, `openArenaRoom`, `reserveArenaSeat`). `server.ts` defines `arena` with the same
  ticket-only static `onAuth` as `zone` (`refuseDirectArenaMatchmaking`) and ticks the lobby every `ARENA_TICK_MS` (1 s).
- **Queue.** One hash per mode `ewa:arena:queue:<mode>`; a player is in one mode at most (another mode moves them, the
  same mode keeps the wait); lease `ewa:arena:leader`. Ranked pairs with `pairUp` (ranked window), the others pair the
  two longest-waiting. Each pass drops entries without presence (silently) and entries older than
  `ARENA_QUEUE_TIMEOUT_MS` (`arenaStatus idle/timeout`). The match step re-checks both (`availability`): offline →
  dropped, busy → `idle/busy` to them and the free side goes back into the queue with its wait. A real leave of the
  world (ZoneRoom `removePlayer`, not a crossing and not into an arena) drops the entry; the arena battle start drops
  both players from the arena queue and the in-world ranked queue.
- **Busy** = presence `battleId` or `tradeId` set (in-world battle, raid fight, trade) or seated in an arena room whose
  listing metadata `phase` is `waiting` / `fighting`. Not detected: a tower run between fights, a crossing in progress
  (both cheap only inside the zone room; the arena start's own transaction is the last guard).
- **Delivery anywhere.** Topic `ewa:arena:<playerId>` carries a ServerMessage; `ZoneRoom.subscribePlayer` and the arena
  room forward it to that player. `PresenceEntry` / `RemotePresence` got an optional `arena: true` (mirrored).
- **Arena room.** `createRoom('arena', { ticket, match })`; seats via `reserveSeatFor(room, { ticket }, null)`;
  instance `onAuth` = JWT + ticket + ban + "one of `match.players`". `maxClients` = 2 × players (a rejoin reservation
  while the old socket waits out its reconnection), `seatReservationTimeout` = 25 s (outlives ARENA_ARRIVAL_MS). onJoin:
  presence `{ roomId: arena, zoneId: where they stood, arena: true }` (no `ewa:kick`), topic subscribed, `arenaState`
  (+ `battleResync` for a returning seat; a second socket of the same player replaces the first). All humans present →
  `startArena`. Phases are mirrored to `state.phase` and the listing metadata. A 250 ms room interval drives
  `battles.tick` (deadlines) and the no-show check against the injected clock (`createdAt + ARENA_ARRIVAL_MS`). Cancel
  reasons: `noShow`, `left`, `party`, `cup` (`arenaState cancelled`; a player who never arrived gets
  `arenaStatus idle/cancelled` in the world). Battle start → `idle/started` push; end → `ended`; then the room locks.
  onDrop → allowReconnection 20 s (waiting / fighting only); a real leave forfeits (pvp) or abandons (training).
- **`BattleCoordinator.startArena`.** One transaction (loadPlayers) per start; copies = `arenaCopies` (first six,
  `atLevel(toInstance(c), level)`, `arena:<id>`); sides `player` (bands from the inventory kept), training side 1 =
  `npc` with `arenaTrainingTeam(<matchId>:foe, difficulty, party size, level ?? highest party level)`; format `pvp`
  (training `trainer`), seed `createRng(battleId)`, `noExp` (no exp, no honor), inventory `[null, null]` (bag items →
  `noItem`), x/z 0, yaw 0, no weather, terrain none (`BattleDeps.zone` widened to `{ id, biome }`; the arena passes
  `{ id: 'arena', biome: 'capital' }`; `BattleSession.zoneId` is now `string`). Session field
  `arena: { kind, ranked }`; the start snapshot carries `arena: kind` (persist `BattleStartSnapshot.arena`, optional),
  and `GET /history/battles` fills the row's `arena` from it.
- **End transaction.** Arena PvP: Elo + `applyRating` (rankedMatches + 1) only when `ranked`; every arena PvP kind pays
  `pvpWin` / `pvpLoss` trainer exp and the `win pvp` quest event (+ the `battle` event). Training: nothing — no exp, no
  money, no flags (the `trainer:<id>:beaten` branch never runs), no quest events, no dex `seen`. History rows for every
  human (opponent = the other player's id; training = the trainer id). Synthetic ids → `isPersistedId` skips every
  creature write (tested byte-for-byte); the item snapshot is never refreshed for an arena session.
- **Deviations / decisions.** (1) "Usable party" for the arena = a non-empty party: copies are healed, so a fainted
  party still fights (`party` only for an empty one). (2) `POST /zone/enter` answers 409 `inArena` (+ `roomId`) while an
  arena room holds the player in `waiting` or `fighting` (not only mid-battle), so a reload during the arrival window
  also goes through `/arena/rejoin`; after `ended` / `cancelled` the world takes them back as usual. (3) Every arena
  route needs presence (409 `offline`). Queue refusals answer 200 with `idle` + reason; training / invite refusals are
  409 `busy` / `party` / `cup` (+ `detail`) / `notFriends` / `self` / `friendOffline` / `friendBusy`; a reply to a
  missing / foreign invite is 404 `NotFound`, to an expired one 404 `expired` (the inviter is told `expired`). (4) The
  invite expiry push is a real-time timer (TTL) plus the lazy check on reply.
- Not done: a Redis multi-process run (LocalPresence in tests); the cup rule is checked against the week the match was
  made (a rotation between match and start keeps that week's cup).
- Tests: `test/arena.test.ts` (11: 4 pure, 7 live — Level 50 end to end with untouched creatures / no rating / pvp exp /
  history, Ranked Elo once, training, friend invite decline + accept + leave-forfeit, the cup refusal + queue moves,
  /zone/enter 409 + /arena/rejoin, no-show cancel).

## Old-game encounters: tall grass and trainer sight (2026-10-20)

The user asked for wild creatures only in tall grass (no longer standing in the overworld) and for trainer battles that
cannot be skipped: a trainer who sees the player starts the sequence, "!" over their head. SPEC §30.3 (amended).

- **`WILD_ENCOUNTERS`** (`grass` default, `overworld` = the §30.3 director as before). With `grass`, `spawnPass` returns at
  once and `state.spawns` stays empty; the director is still built because its live-ops mods feed the roll. Each accepted
  move of a free player outside a hall rolls on `wildRng` (its own seed, like `fishRng`) when the new position is in a
  `zonePlan(zone).grassPatches` ellipse (land slots, 0.07 per metre) or the player is surfing (water slots, 0.035 per
  metre): `1 - (1 - rate)^d`, doubled by a lure. 3 m of grace after joining and after any battle, 12 m after a refused
  start. The creature is `rollWild(table, medium, ...)`: `rollFishing` is now `rollWild(..., 'water', ...)` with the same
  draws in the same order, so every fishing result is unchanged. The battle holds the record alone (`<zone>:wild:<n>`).
  No usable creature: no battle and no message. Repel: the roll is spent, no battle below the lead's level.
- **`TRAINER_SIGHT`** (`on` default). After each accepted move (before the grass roll) `spotter` picks the nearest trainer
  of the zone or its halls within 6 m that the player has not beaten (a story trainer only while rule 6 names it), in the
  same hall (or both outdoors), with a clear line (0.5 m samples walkable or water, outside the player's shut gates).
  `ud.spotted` holds movement (the `inBattle` reject) while a party read runs; with a usable creature the client gets
  `trainerSpotted`, otherwise sight is quiet for 10 s. While held, only the spotter's `interact` is accepted (else `busy`
  `spotted`), from any distance; `startSpotted` runs the beat battle or the plain fight. 45 s without it: the tick starts
  the fight itself. A failed start drops the hold and quiets sight for 10 s.
- **Deviations / decisions.** (1) Sight is a range plus a line, not a facing cone: overworld `TrainerDef`s carry no facing
  (the client faces them to the zone origin) and the user wanted fights you cannot slip past. (2) A rematch stays a
  conversation (a beaten trainer never sees you). (3) `testEnv` keeps `overworld` + `off`, so every existing suite and
  the progression walker (which engages visible spawns and walks up to hall trainers) run as before; the walker does not
  exercise the new defaults.
- Tests: `test/encounters.test.ts` (8: 4 pure, 4 live on mire_route).

## Battle replays (2026-10-20)

- `game/replay.ts`: `replayOpts` (the createBattle input of a stored row, as `open()` passed it; the arena kind is not
  an input), `anonymiseStart` (player trainers `r:<side>`, every creature `r:<side>:<i>`, owners null), `seatOf`,
  `shareableReplay` (refuses `notReplayable` without start / digest, `stale` when the row no longer reaches its own
  digest, which is how a content change after the battle shows).
- `rest/routes/replay.ts`: the share route freezes the replay into `battle_shares` (audit `battle.share`); the public
  route reads only that table. Rate limit `replay` (60 / min per IP). The history row's `opponent` label is the
  opponent's name in the replay (a username in pvp, the trainer label otherwise; wild null).

## Creature history (2026-10-20)

- `battleSession` (the battle transaction, after the rewards): every persisted creature of the side's party gets
  `badge` when a league win awards one, `champion` when the win sets `champion:zeon:beaten`, `legendary { species,
  caught }` when a legendary static is won or caught. "In the party" is the claim, not "fought": core keeps no
  participation record and the history must not guess.
- `POST /creature/:id/evolve` adds `evolved { from, into }` (every evolution path goes through it). `GET
  /creature/:id/history` lets any signed-in player read any creature's history: a listed creature's past is part of
  what is offered, and the names in it are public usernames.

## The daily challenge (2026-10-20)

- `game/daily.ts`: `dailyPuzzle(dayKey)` keeps the first of 40 seeded pairings (tower pool 2, level 50) that core's
  trainer AI wins for the player's side on the day's seed, so every day is winnable and `par` is a real line (the
  test checks a quarter of days). The first version drew one pairing per day and a simple strategy lost most days.
  The result is cached per day (a handful of entries).
- `ArenaLobby.daily` → an arena room of kind `daily` (`ArenaMatch.daily.dayKey`); `ArenaRoom.start` calls
  `BattleCoordinator.startDaily`: the day's teams on `createRng('daily:<dayKey>')`, format `trainer`, trainer
  `arena.daily` (content `ARENA_DAILY`). In `persistTurn` a daily counts as training (nothing paid or written about the
  player) and, at the end, re-runs `replayBattle` over the actions log for the strip and writes `daily_results`.
- `GET /leaderboard?mode=daily` reads today's (UTC, `liveops/schedule.ts` `dayKey`) winners.

## Challenge modes (2026-10-20)

- `BattleCoordinator.loadPlayers` reads the run with the start transaction and, for a wild or static battle, spends
  the zone's first encounter (`challenge:met:<zone>`, sent to the client and the room cache): that battle alone has
  `canCatch`. `BattleSession.challenge` keeps each side's run: Hardcore's bag snapshot is `orbsOnly` (also after each
  refresh), and `persistTurn` adds `FALLEN_RIBBON` to a creature written with hp 0. At the end the Champion's flag
  adds `challenge:cleared`; `failIfNothingLeft` (game/challenge.ts, also run by raids) fails the run when every party
  and box creature has fallen and swaps their ribbon for the memorial one.
- Raids keep the run per participant: a spent zone encounter closes the catch window, an attempt spends it, Hardcore
  refuses bag items, the fallen and the failure are written as in battles.
- REST: `refuseFallen` (409 `fallen`) in withdraw, the box side of swap, evolve (both paths) and item use; `/heal`
  skips the fallen; the market list route and `TradeCoordinator.offer` refuse them; arena copies and tower picks leave
  them out. `POST /challenge` (me.ts) clears every `challenge:` flag before setting the new mode.

## Verified speedruns (2026-10-20)

- The play clock: `ZoneRoom.onJoin` (at its end) starts it, `removePlayer` stops it unless the player moved away (a
  handover: the next room keeps it running); `ArenaRoom` starts it on join and stops it on a real leave; `main.ts`
  stops stale clocks at boot. A reconnection window (20 s) still counts.
- Splits (`game/speedrun.ts`): `beat:<id>` in `completeBeatInTx` (every beat path), `badge:<id>` beside the only
  badge write, `champion` with the Champion's flag. `RUN_START_SPLIT` is the first story beat's split: the board and
  `counted` need it. Overworld input is not recorded; the time is the server's and the battles are replayable.

## Weather from real life (2026-10-20)

- `game/realWeather.ts`: `RealWeather` (on the runtime) asks Open-Meteo with coordinates rounded to 0.1° and caches
  per place for 30 min; a failure keeps the last answer and is not retried for 5 min; concurrent askers share one
  request. `ServerDeps.fetch` is injectable: the test server's default is an offline fetch that always fails, so no
  test reaches the network (`real-weather.test.ts` passes a fake Open-Meteo).
- `ZoneUserData.weatherCity` / `realWeather`: looked up on join, re-read from the cache once a minute in the tick (a
  stale place refreshes in the background, the next check sends it), reset by `ewa:weather:<id>` (published by
  `POST /weather/city`, subscribed beside the DM and arena topics). `realWeather` goes to the player on change.
- `BattleDeps.weather` takes the human seats: one human with real weather fights in it; two humans (PvP never has
  weather anyway, but a future PvE pair) keep the zone's, so nobody's own sky decides a shared fight.
- `rollWild` / `rollFishing` take the weather last (default null): no extra rng draw, only the weights change, so a
  player without a city rolls exactly as before.

## Ranked seasons and spectator mode (2026-10-20)

- `jobs/seasonRollover.ts` runs at boot and every minute (env `SEASON_ROLLOVER`, off in testEnv so a test clock that
  crosses a season never resets ratings mid-test); after an outage it closes every missed season but resets once.
- `game/liveBoard.ts` keeps the live matches in the Colyseus presence (hash `ewa:live` + one `setex` key per feed), so a
  REST process that does not host the room serves the feed. The arena room publishes from its battle host: `send`
  of a `battleEvents` (once per turn: the second player's copy finds nothing new), `onStart`, `onEnd` (an outcome:
  the whole fight; void / playerLeft: dropped). The digest is recomputed on the anonymised start at every publish
  (`replayBattle`, a few dozen turns at most), because the server's own state digest covers the real ids.
- League Finals are decided once, at the battle's start, from the standings so far; nothing is published before that
  read finishes (a turn played meanwhile is in the first publish), so the mark is there from the first listing.
- Not done: a knockout bracket (it would need eight players online together); watching an in-world PvP challenge or a
  friend battle (private by design).

## Honor shapes the world (2026-10-20)

- The tally is written at the end of `persistTurn`'s transaction for world formats only (no arena, tower or raid):
  `deedsOf` over the turn's events with the human seats, the wild side for a wild battle, and the winner of a
  trainer / league / PvP battle. It costs one upsert per turn with deeds, none otherwise.
- The zone room reads its tally once a minute (one row by primary key) on its own clock; a read in flight is never
  doubled. `rollWild` / `rollFishing` take the level last (default 0: the old weights).

## Majin vs Tenjin seasons (2026-10-20)

- Points are added where the deed is already written: both ranked branches of `persistTurn` (the winner), the raid's
  rewarded clear, and the mission claim. `award` is a no-op without a side, so nothing changes for players who never
  chose.
- The Chronicle is derived on read from each closed season's totals (at most six seasons, two grouped reads each);
  nothing is written at the season's close, so the season rollover job is untouched.

## One roaming legendary per season (2026-10-20)

- `ZoneRoom.roamerEncounter` runs before the wild roll, on its own `roam` stream, and only on the roamer's route while
  the room's minute read (shared with the shadow read) found no catch this season. Its spawn id carries `:roamer:`;
  `persistTurn` claims the season's first catch for a caught roamer encounter and toasts the catcher after commit.
  Between a catch elsewhere and a room's next read the roamer can still be met there for up to a minute; a catch
  then is a catch, only not the first.

## Ghost trainers (2026-10-20)

- The snapshot is taken on a real leave only (`removePlayer` with no handover, not into an arena). The encounter runs
  before the roamer and the wild roll, on its own `ghost` stream; the owner-offline and level checks are async, so
  the encounter is decided in `startGhostEncounter`, which falls back to the normal wild roll.
- `startGhost` reuses `arenaCopies` (healed, synthetic ids) at the ghost's own levels; the NPC side is driven by the
  core AI like any trainer. `persistTurn` has its own branch for ghost fights (no `trainer:<id>:beaten` flag) and
  records the fight for the owner at the end.
- Env `ROAMING_ENCOUNTERS` (default 'on', testEnv 'off') gates both the ghost and the roamer encounters in
  `wildStep`, so the grass tests keep meeting only the zone's table (the roamer had no such gate in its own commit).

## Breeding (2026-10-21)

- `rest/routes/daycare.ts`: leave / take back / collect need the player's presence in Mirevale (like the healer's
  zone check); `GET /daycare` and moving an egg work anywhere. One egg waits at a time: `daycare.egg_at` is reset on
  collect, cleared when the pair breaks.
- `rooms/eggWalk.ts`: the room counts accepted movement (metres) for carried eggs in memory, writes it every 20 m and
  on leaving the room, and hatches in its own transaction. Up to 20 m can be lost on a crash. No env flag: players
  without eggs see nothing change (one map lookup per move), and nothing in encounters or battles changes.
- Challenge runs: no deposit, no egg, no steps while a run is active; `failIfNothingLeft` counts Daycare creatures as
  still the player's.

## Nemeses (2026-10-21)

- `game/nemesis.ts` (pure) and `BattleCoordinator.settleNemesis` (inside the side-0 end transaction). The track of what
  the wild side did is folded per resolved turn and kept on the session only after the commit, so a rejected turn
  never counts. Promotion draws from `createRng(nemesis:<battleId>:<turn>)`, never from the coordinator's stream: the
  battle seeds stay what they were.
- `ZoneRoom`: its own `nemesis` stream for the ambush roll (the grass, roamer and ghost streams stay as they were); the
  roll comes after the ghost and roamer checks and reads the player's nemeses only on a hit, falling back to the
  zone's table when none can come (born here, or a land species while surfing).
- Env `NEMESES` 'on' | 'off' | 'always' (testEnv 'off'): off reads, draws and writes nothing, so every suite and the
  progression walker see today's wild battles. 'always' is the dev helper for live checks (every qualifying escape
  rises, every encounter that can be an ambush is one).
- The trophy goes to the player's creature that dealt the last damage before the faint (else the active one); a
  disconnect mid-battle settles nothing (no end transaction runs).

## A living ecosystem (2026-10-21)

- `game/ecosystem.ts`: `countsForEcosystem` (a plain wild spawn id: not the roamer's, not an ambush's; statics have
  none), `takeOf` (a turn's catch or wild faint) and `readEcosystem` (this week's and last week's rows plus the honor
  tally, into content's `ecosystemOf`). The coordinator writes the take in the turn's own transaction, next to the
  honor deeds.
- `ZoneRoom.readEcosystem` runs with the shadow read (once a minute); `wildTable()` replaces `encounterTableFor` in the
  grass, surf, ghost fallback, ambush fallback and fishing rolls. The rolls draw exactly as before: only the weights
  change, so the wild, fish and spawn streams keep their sequence. `SpawnDirector.setTable` hands the same table to the
  overworld director (it never read the shadow and still does not: Dark weighting there is unchanged).
- Env `ECOSYSTEM` 'on' | 'off' (testEnv 'off'): off writes nothing and reads nothing, so the progression walker, the
  spawn and encounter tests and the shiny spawn-hash pin see today's tables.
- Dev helper `pnpm --filter @ewa/server eco take|roll` (scripts/eco.ts): force catches or knockouts into a zone's week,
  and print the room's roll on the authored table against this week's on the same draws. One writer: stop the server.

## The bounty board (2026-10-21)

- `game/bounties.ts`: upkeep (expired posts refunded with an audit row, the game's postings once a period; memoised per
  repos object, at most once a minute per process, idempotent across processes), the ghost and nemesis claims and what
  a claim does to the lead. `rest/routes/bounties.ts`: GET / POST /bounties. The post's escrow and its audit row are in
  one transaction under the poster's row lock; `InsufficientFunds` rolls it back.
- Claims happen in the battle's end transaction: a won ghost fight (`claimGhostBounties` in the ghost branch, the payout
  added to the battle's money so the rewards show it) and a nemesis that `settleNemesis` just ended (`claimNemesisBounty`
  right after it, its own `addMoney`). The lead's honor and history are written after the turn's creature rows, and the
  lead replaces its entry in the turn's `creaturesUpdated`. The toast is sent after `battleEnd` (PlayerDelta `bounty`).
- Env `BOUNTIES` 'on' | 'off' | 'always' (testEnv 'off'): off, GET /bounties answers `enabled: false`, posting is 409
  `bountiesOff`, nothing is claimed and the grass rolls draw exactly as before. 'always' makes a wanted ghost step out
  of every grass encounter it can (live checks; ghosts still need ROAMING_ENCOUNTERS on).
- "At a board" is checked as "in a town" (presence zone): the board screen is opened from the Marshal, and every town
  has one; there is no per-hall position check (the Daycare's REST does the same with its zone).
- Dev helper `pnpm --filter @ewa/server bounty wins|post|list` (scripts/bounty.ts). One writer: stop the server.

## NPC tools (NPC talk, 2026-10-22)

- `POST /npc/act { npcId, action, amount? }` (`rest/routes/npc.ts`): the save-touching tools the local model picks after
  an NPC's reply (client `src/talk`; slap / kick stay client-side). The NPC must stand in the caller's presence zone
  (a ZoneDef npc or an interior resident). Audit `npc.<action>`.
  - `giveMoney` / `takeMoney`: up to `NPC_MONEY_MAX` (1 000). Each NPC keeps a wallet per player, seeded 300–2 000 from
    the world seed and its id; giving draws from it (409 `npcPurseEmpty`), taking adds to it and is capped by the
    player's money (409 `playerBroke` at 0).
  - `giveCreature`: a species from the zone's land encounter slots (every table's common land slots for a zone without
    one), a level inside its slot, party or box; once per NPC per 10 min (409 `npcNoCreature`).
  - `takeCreature`: releases the lowest-level unlocked party creature for good, through `creatures.release` (so never
    the last party member, never a locked one: 409 `npcCannotTake`). Locking is the player's protection.
  - Wallets and cooldowns are in memory (a restart refills them); in-memory state moves only after the transaction.
  - `battle` (2026-10-23): the route publishes `ewa:npcBattle { playerId, npcId }` (`NPC_BATTLE_TOPIC`) and answers
    with nothing moved; the zone room holding the player opens it (`ZoneRoom.onNpcBattle` → `startVillager`), where
    the player stands (a hall's arena inside one). Format 'trainer', trainerId `villager:<npc id>`
    (`villagerTrainerId`), the team `game/villagers.ts villagerTeam`: 1–3 of the zone's land species (seeded by the
    world seed and the npc id, so the same every time), each 0–3 levels under the player's strongest creature (a
    town's fallback slots span the whole game, so slot levels are not used). A win pays trainer exp and the `win
    trainer` quest event only: no money, no `trainer:<id>:beaten` flag, no `defeatTrainer` (it fights again whenever
    asked). A refusal in the room (no usable party) goes to the client as an `error`. Not in the SPEC.
- Env `NPC_TOOLS` 'on' | 'off'; unset = on, except in production (the route can be called without the model).

## Breakdance emote (2026-10-22)

- The emote timer clears emote 7 (`EMOTE_BREAKDANCE`) after `BREAKDANCE_MS` (6 s) instead of `EMOTE_MS`.
- Emote wheel (2026-10-27): the timer clears every emote after protocol `emoteLengthMs(emote)` (8..14 run 2.6–5.2 s).

## NPC memory and town reputation (2026-10-24, not in the SPEC)

- `GET /npc/memory/:npcId` and `POST /npc/memory` (`rest/routes/npc.ts`), behind the same `NPC_TOOLS` gate and the
  same zone check as `/npc/act` (a ZoneDef npc or an interior resident of the caller's zone, `npcInZone`), but not
  refused in a battle (a conversation that started one is saved as the battle opens).
- The read answers the NPC's summary, its standing and how it feels (`feeling`: its own standing banded, else half the
  town's for a stranger), the zone's reputation (`townScore`: the clamped sum of the standings of the zone's NPCs that
  remember the player) and up to three pieces of gossip (deeds done to the zone's other NPCs, newest first, one per
  NPC and deed; kind words are not news and stay out).
- The write takes a summary (trimmed by `trimNote`: control characters out, em-dashes to commas, cut to
  `NPC_MEMORY_NOTE_MAX` at a sentence) and the talk deeds only (`NPC_TALK_DEEDS`; a server deed from the client is a
  400). Deltas are `NPC_DEED_DELTA`, the write's sum capped to -6..+1 (`writeDelta`); a deed already recorded for that
  NPC within `NPC_DEED_COOLDOWN_MS` is not recorded again and a positive one then adds nothing (`applyDeeds`), so kind
  words and one-coin gifts cannot farm a town. Rate limit `npcMemory` (12 / min per player). Audit row `npc.memory`
  with the deeds, the delta and the standing after.
- Deeds the server sees are recorded server-side: `/npc/act` giveMoney / giveCreature = `giftReceived` (0),
  takeMoney / takeCreature = `giftGiven` (+1), in the same transaction as the audit row; a villager battle's end
  (`battleSession` villager branch) = `battleWon` / `battleLost` (+1 each, a fair fight earns respect).
- `game/npcMemory.ts` exports the helpers later features read: `standingWithNpc`, `townStandingOf`, `recordNpcDeed`,
  `npcMemoryView`, `npcInZone`.

## Followers with field powers (2026-10-21)

- `game/fieldPowers.ts` (the lead, refusal copy, the sense list, `hauntingNear`), `rest/partyTopic.ts` (`ewa:party` and
  the routes that can change the party), the movement rule in `rooms/movement.ts` and the room's `onFieldPower`.
- The lead is cached per player (`ud.lead`) for movement validation (no DB read per input) and re-read on every
  `inventoryDelta` the room sends with creature changes (a hook in `sendMsg`: battles, trades, raids, hatches) and on
  `ewa:party`, published by the REST app's `onResponse` hook after a 2xx POST to a party-changing route. A power re-reads
  the party itself before it acts, so a stale cache can never grant one.
- The glide: `validateInput` re-plans from the client's take-off with this player's own `standable` (gates, brambles,
  cleared obstacles, surf) and keeps the plan in `ud.glide` until the landing. A take-off point farther than the
  message's reach is the last window of a glide that already landed and is ignored (the client may still name it). No
  trainer sight or grass roll mid-glide; `fieldPower` is busy mid-glide.
- Brambles are added to `closedGates` (so they also block trainer sight lines, like a gate would); `applyFlags` already
  recomputes the list on any new flag while it is not empty.
- Digs and dives re-arm per UTC day with the flag's set time (clear + set in the same transaction); no migration (the
  `story_flags` table holds them). The loot draw is seeded by player, zone, spot and day, so a retry after a dropped
  answer finds the same thing.
- The sense reads the room's ghost list (read with the shadow once a minute), so a ghost saved a moment ago shows within
  a minute; the wanted flag comes from the same read.
- Env `FIELD_POWERS` 'on' | 'off' (testEnv 'off'): off, movement is today's (no `canGlide`, no bramble gates) and every
  power is refused with a toast. The lead fields are written either way (the follower is visual).

## Camp bases (2026-10-22)

- Env `CAMPS` 'on' | 'off' (testEnv 'off'). Claims and raids are the zone room's `camp` message (the fire's range is
  checked on the accepted position); edits and abandoning are REST and publish `ewa:camp`, which every shard of the zone
  hears to redraw the camp; a takeover inside a battle's end publishes it after the commit (`BattleDeps.campChanged`).
- A raid is `startCampRaid`: the ghosts' path (an NPC side of `arenaCopies` of the snapshot) with `noExp`, because a
  trainer win's `duelWon` would otherwise raise the raider's honor by 2 for robbing a camp; the raid's own toll (lead
  -1 honor) is written at the end. The world honor tally gets no `duelWon` light for a raid and +3 shadow for a won one.
- Faction fit: points are deeds written in the deed's transaction, so "camps held" is "a guard that held": +1 to the
  owner's side, at most 3 a day (`heldSince`). A daily tick over all camps would need a scheduler the server does not
  have.
- The guard snapshot is refreshed when the owner leaves the world (next to the ghost save), not on every party change.

## NPC side quests (2026-10-24, not in the SPEC)

- `game/npcQuests.ts` draws a villager's favour deterministically (`planNpcQuest`: `createRng` over the world seed,
  the player, the NPC and `seq`, how many favours that NPC asked the player before) among what the player can do now:
  the NPC's zone and the linked zones the player's badges open (`reachableZones`). Catch a species of a common or
  uncommon land slot that is out day and night (`questSlots`), beat 2..4 wild creatures in such a zone, show a party
  creature of that slot's species' first type at the slot's top level, bring 1..3 of a cheap item a shop there sells
  (`NPC_QUEST_DELIVER_ITEMS`), or go to a linked zone. Money scales with the level asked about (a delivery: the items'
  price plus 80), rounded to tens, 50..`NPC_QUEST_MONEY_MAX`; half the favours (never a delivery) add one or two of an
  item from `NPC_QUEST_REWARD_ITEMS`. Never a flag, a story item or a gate; the progression fixtures are untouched.
- Routes in `rest/routes/npcQuests.ts`, registered by `registerNpcRoutes` under the same `NPC_TOOLS` gate and zone
  check (`npcInZone`); dropping a favour (`answer: abandon`) works anywhere, the hand-in is refused in a battle. At most
  `NPC_QUEST_OPEN_MAX` open favours (offered and active), one per NPC (also a unique index); a hand-in starts a 20 min
  cooldown for that NPC, a refusal, a dropped favour or a lapsed offer (30 min unanswered) 10 min; an NPC whose own
  standing with the player is below -1 asks nothing (`whyNoQuest`). The offer route draws the favour again and stores
  it (an open one is answered instead), so the server never trusts the client's copy of `next`.
- Progress from real events: `advanceQuests` also runs `advanceNpcQuests` (when the repos carry `npcQuests`): a
  `catch` of the species, a wild `win` in the zone (the battle's `win` event now carries `zoneId`), a `reachZone`
  crossing; the entries ride along as `npc:<id>` / `main`, so the client hears of a finished favour like any quest. A
  creature to show and items to bring are checked at the hand-in (`isReady`; the items are taken there).
- The hand-in pays the money and the item, records `helped` with the NPC (`recordNpcDeed`, +2, so the town gossips
  about it too) and answers the standing after. Audit rows `npc.quest.offer` / `accept` / `decline` / `abandon` /
  `claim`.

## Shop haggling (2026-10-24, not in the SPEC)

- `POST /shop/haggle` (`rest/routes/haggle.ts`, registered by `registerNpcRoutes` under the same `NPC_TOOLS` gate):
  the client's tool pass heard the keeper grant a discount or raise its prices and sends the kind and the percent its
  words stated. The keeper must be the shopkeeper of the caller's zone (`zoneKeeper`: the interior NPC with role
  'shopkeeper', resolved through content like `/npc/act`; 409 `npcNotHere` for any other NPC, another zone, or a zone
  without a keeper: Saltmourn and Skyrend sell from a stall with nobody to haggle with). Refused in a battle.
- The rules (`game/haggle.ts`, pure `decideHaggle`): a discount is capped at `HAGGLE_DISCOUNT_CAP[feeling]` (how the
  keeper feels: its own standing, else half the town's, via the new `feelingOf` in game/npcMemory.ts) times
  `haggleFactor(discounts won at that shop in the last hour)`; a second discount haggle within 2 min is refused (409
  `haggleCooldown` with `readyAt`); a granted discount keeps the better of the deal in force and the new one, with a
  fresh 10 min; a granted 0 changes nothing. A markup (capped at 25) always lands, cooldown or not, and replaces the
  deal. Deeds: a discount given is `giftReceived`, a markup `haggledRudely` (-1). Audit row `shop.haggle` with the
  asked and granted percent, the cap, the feeling and the deal.
- `GET /shop/:zoneId` adds the caller's `deal` there and the `keeper` (its name, the cap now, its feeling, `readyAt`);
  `/shop/buy` charges `dealBuyPrice(base, deal)` and `/shop/sell` pays `dealSellPrice`, both for the deal of the zone's
  keeper; the audit rows carry the base price and the deal. Without a deal (or with `NPC_TOOLS` off) every price is
  the content price, so the progression walker and the other shop tests are unchanged.
- Deviation, the store: the book of deals lives in memory (`HaggleBook`, one per app through a WeakMap keyed by the
  deps), like the NPC wallets. A deal lasts 10 minutes and the diminishing returns look back one hour, so a restart
  costs a player at most one short discount (or forgives a markup); the audit rows keep the record. A table would add
  a migration and a write per haggle for state that is stale within the hour.
- `npcInZone` names a keeper by `shopkeeperName` ("Hessa, shopkeeper") instead of "Shopkeeper, shopkeeper", so the
  gossip, the favour journal and the haggle agree.
- Tests: `test/shop-haggle.test.ts` (the pure rules, the price helpers, the neutral cap with the deal on the shop, buy
  and sell at it and its expiry, the caps by standing with the cooldown and the shrinking repeats, a hostile player,
  a markup with its deed, another zone's keeper and a villager refused, `NPC_TOOLS=off`).

## A recurring rival (2026-10-24, LLM feature 7, not in the SPEC)

- Env `RIVAL=on|off|always` (default `on`; `off` in `testEnv`, so the progression walker and every other suite see
  today's world; `always` for live checks: every route entry, after 4 m, no cooldown). It gates the world behaviour and
  the two routes; it does not ride `NPC_TOOLS`, since the rival walks up to players who never talk to an NPC.
- The trigger (`game/rival.ts`, pure, and `ZoneRoom.armRival` / `rivalStep`): on joining a zone (a fresh join or a
  crossing), `rivalRefusal` checks the gates (a route, never a town or a story zone; at least one badge; no story beat
  waiting in the zone, `nextStoryBeat`; not in a battle; the cooldown since the last meeting over), then `rivalRoll`
  (seeded by the world seed, the player, the meetings so far, the zone and the hour: a reload in the same hour rolls
  the same) brings the rival with `RIVAL_CHANCE` and a walk of 18 to 40 m. The first time, the row is created with
  `newRivalIdentity` (seeded by the world seed and the player; its signature line is the starter strong against the
  player's own, `playerStarter`: the gift starter line in the save, else the first starter line). The team is drawn
  (`rivalTeam`); `rival near` goes out with the player's first accepted move there (sent during the join it was lost
  in the live check: the client's room is not active until the join resolves). After the walk, outside a building and not surfing, the rival steps out
  where it sees the player (`rivalSpawnPoint`: 9 m ahead or round the sides, walkable, a clear line) and holds the
  player through the same `spotted` slot as trainer sight (`rival approach`; no grass roll meanwhile; the sight timeout
  starts the fight if the client never sends the interact). The interact for `rival:<name>` starts it
  (`startRivalSpotted`); once a visit, whatever happens.
- The team (`rivalTeam`, deterministic per rival, meeting count, zone and badge count): the signature line at the
  player's badges first, at the player's strongest level plus the record lead (`rivalLevelLead`: +2 when the rival
  leads, +1 level, +0 behind), then distinct species from the zone's land slots (never alpha slots or the signature's
  own line) 1 to 3 levels below it, `rivalTeamSize(badges)` in all.
- The battle (`BattleCoordinator.startRival`): format 'trainer', trainerId `rival:<name>`, synthetic creatures
  (`npc:rival:<i>`) at their level's moves, no flee or catch, reward `rivalReward(signature level)`. The end
  transaction (a branch before the plain trainer one, so no `trainer:<id>:beaten` flag is set and the rival comes back):
  a win pays the reward and the route trainer's exp and quest event; every meeting is recorded (`rivals.recordMeeting`:
  the record from both sides, the zone, the team, the cooldown) with an audit row `rival.battle` (result, zone, record).
  A loss costs what any trainer loss costs (nothing written but the fainted party). A disconnect mid battle voids it
  like any NPC battle (nothing recorded, no cooldown).
- `GET /rival` (the view: identity, arc, record, last meeting with its words, the team it brought) and
  `POST /rival/words` (`rest/routes/rival.ts`): the parting line the player saw, taken once per meeting within 15 min
  of it (409 `rivalNoMeeting`), cleaned (`cleanWords`: one line, no em-dash, no control characters), audit row
  `rival.words`; 409 `rivalOff` with the flag off.
- Deviation: the rival appears on entering a route (and then after a walk), not on a timer while the player stands in
  one: the zone join is the one moment the room reads the player's save anyway, and a crossing is the natural "now and
  then". The cooldown is real time (90 min), so a player who crosses a lot does not meet the rival more often.
- Tests: `test/rival.test.ts` (the gates, the roll, the identity and the team, the spawn point, `RIVAL=always`: it arms
  on a route, steps out after a walk, holds the player and its interact starts the fight with the team it announced;
  never before the first badge or in a town; the end records a win (paid) and a loss (not), GET /rival and the words;
  `RIVAL=off` arms nothing and the routes say so).

## The rumour board (2026-10-24, LLM feature 8, not in the SPEC)

- `GET /world/rumours/:zoneId` (`rest/routes/rumours.ts`, registered with the NPC routes behind `NPC_TOOLS`: the board's
  words are the model's and its gossip is NPC memory; 409 `npcToolsOff`, 404 off a town): a town's facts of the UTC
  day. Read-only, so no audit row.
- `game/rumours.ts`: `buildRumours(town, dayStart, worldSeed, world)` is pure and deterministic: yesterday's news (the
  UTC day before the board's, so a board is the same however late it is first read: badges by public name, the deepest
  one as the news; the Champion beaten; bounties brought in; camps that changed hands), the standing world (open
  bounties, nemeses from rank 2 near the town, each nearby zone's ecosystem this week: scarce from overhunting,
  surging, a migrant), today's schedule (the swarm, the raid hotspots near the town with their UTC windows, a seasonal
  event, the week's cup, the sky the nearby routes lean to from the biome's weather schedule) and the market (a
  species whose average sale moved by a quarter or more, week against week, two sales each). Kinds are grouped, local
  ones first (the town and the zones one link away), taken round-robin in an order seeded by the world seed, the day
  and the town, at most 2 a kind and 8 in all. Every fact is one sentence (no em-dash, no control character, at most
  240) whose names and numbers are real: the client's fallback and the model's only source.
- `gossipRumours(town, username, memories)`: the town's villagers' notable deeds about the caller (feature 1's
  `gossipFrom`, phrased from the town's side: "red robbed Hessa Dunmore.") and how the town stands with them, at most 3,
  read per call and never cached.
- `RumourBoard`: the world part per day and town in memory (a read in flight is shared, a failed build is not kept,
  yesterday's boards go on the new day's first build). `gatherWorld` is a handful of indexed reads plus the
  ecosystem of the nearby zones (skipped with `ECOSYSTEM=off`).
- Deviation: "weather by zone" is the zone's climate (its biome's most common weather and how often), not today's sky:
  the sky changes every 6 minutes and a daily board would be wrong most of the day.
- Live check: the alt2 data dir had migrations 0021 to 0023 but not 0020 (camps; drizzle skips a migration older than
  the last one applied), so `camp_raids` was missing and the board answered 500; a fresh data dir worked. A database
  migrated on this branch before main's 0020 came in has the same gap (not this feature's to fix).
- Tests: `test/rumours.test.ts` (determinism, a different town or day, the sentences, local first, the swarm and the
  cup, the market swings, the gossip, the cache; the route: yesterday's badge by name, the raid next door, the caller's
  deed and standing, the same world facts for another player and all day, the next day's board, 404, 401, 409).

## The adventure journal (2026-10-24, LLM feature 9, not in the SPEC)

- A play day is the UTC day (the day key the server uses everywhere: dailies, the rumour board), not the player's local
  day: the server keeps no time zone for a player, and one key per day keeps an entry's day the same on every device.
  "Day N" counts from the UTC day the account was made (1).
- `game/journal.ts`: `buildDigest(rows, dayStart)` is pure: short first-person facts in a fixed order (badge, the
  Champion, legendary, shiny, catches grouped by species with the zone when they were all in one, eggs hatched,
  evolutions, gifts, the rival and villagers by name with the result, league leaders, route trainers and wild battles
  counted, the arena, raids, bounties, nemeses, favours, haggles, deeds done to villagers, the zones the day touched),
  at most 16. A shiny is only its own fact (counted again with the plain catches, the model wrote "I caught another"),
  the league win behind a badge or the Champion is not said twice, a discount won by haggling is not also a gift. The
  game keeps no visit log, so "zones visited" are the zones where the day's battles, catches, deeds and favours
  happened. `gatherDay` reads the rows (persist `journalRepo`); `cleanEntry` cleans a stored entry (control
  characters, em-dashes, whitespace, cut at a sentence to 600); `dayNumberOf`, `dayStartOfKey`.
- Routes (`rest/routes/journal.ts`, registered with the NPC routes behind `NPC_TOOLS`, 409 `npcToolsOff`):
  `GET /journal` (today's digest and entry, the up to 3 days before today with facts and no entry, the entries),
  `GET /journal/day/:day` (404 before the account's first day or after today, 400 for a malformed day) and
  `POST /journal/day/:day` { text }: stored with the digest it was written from. Today's page may be rewritten; an
  earlier day's once (409 `journalWritten`) and only within 3 days (409 `journalClosed`); a day with no facts has no
  page (409 `journalEmpty`). Its own rate limit (`journal`, 12 a minute). Text only: no audit row (the brief's call),
  and nothing reads it but the Journal screen.
- Tests: `test/journal.test.ts` (the digest's facts and order, determinism, the cap, a species caught in two places,
  the Champion; day numbers and keys; the cleaning; the routes from real rows: the starter on day 1, write and rewrite
  today, the unwritten day before, written once, the window, an empty day, 404 / 400, `NPC_TOOLS=off`).

## Relic shrines: flag-gated hall trainers and items (2026-10-25)

- A hall trainer or item with `requires` (content `InteriorTrainer.requires` / `InteriorItem.requires`, the relic
  shrines) is refused until the player holds every flag: a toast plus `notAllowed` `trainerLocked` / `itemLocked`, and
  nothing written. Sight (`sightEligible`) skips such a trainer too. The interact range (3 m) reaches past a closed
  gate, so the gates alone could not hold them.
- A shrine's fight forms at the shrine's door approach (content `fightsAtDoor` through `interiorArenaFor`).
- Tests: `test/interiors.test.ts` "relic shrines" (refusals, the battle at the door, the relic after the guardian).

## Relic forms outside a battle (2026-10-25)

- `fieldLeadOf` takes the species (not its types) and reads content `leadLook`: a lead holding a relic walks in that
  form, the form's slot rides in `leadFlags` bits 5..7 and its types give the field powers. The setup route already
  publishes `ewa:party`, so giving or taking a relic moves `PlayerState.leadFlags` at once
  (`test/fieldPowers.test.ts`). Battles are unchanged: the relic form still opens as the battler lands.

## Dex research (2026-10-26, not in the SPEC yet)

- `game/research.ts` (pure apart from `withResearch`): research levels from counters, `battleResearchBumps` (a foe
  knocked out: `defeated`; a battle form on either side: `form:<id>`; a signature move on either side: `signature`;
  the player's own honor-split creature crossing +5 / -5: `honorHigh` / `honorLow`), `researchLevelUps`, the perks
  (`catchBonusFor`: 1.25 at levels 3 and 4, 1.5 at 5; `SHINY_RESEARCH_LEVEL` 5).
- Writes, next to the dex writes that existed: the battle start's sighting (`loadPlayers`: night from the new
  `BattleDeps.night`, which ZoneRoom fills from its clock; water from the spawn's medium; the zone, never 'arena'), a
  foe's switchIn sighting, the catch, and the bumps above, all in the turn's transaction; arena training and the daily
  challenge write none of it, like the seen marks. Evolution (`POST /creature/:id/evolve`, every path): `evolved` on the
  species it left, `evolvedInto` on the one it became. Egg hatches, raid catches, trades and market buys count through
  `markCaught` / `markSeen`. A camp raid's honor toll can count `honorLow`.
- Level-ups ride `progressionDelta.research` from battles (the start's sighting and every turn). REST paths (evolve,
  hatch, raid) send none: the client reads `GET /dex` again.
- Perks. Catch: a wild or static battle's state carries `catchBonus` for the species when the player is at level 3+,
  and the start snapshot keeps it, so `replayOpts` replays it (the client's own replay builder still needs the same
  line). Shiny: deviation from the brief, which put the 1/256 roll in the spawn director. A spawn record now keeps its
  alpha draw's low 9 bits (`shinyRoll`, no extra draw, so every seeded sequence is unchanged), and `startWild` reads it
  at the engaging player's odds (`shinyFor`: 1/512, or 1/256 at research level 5 for the species). That covers tall
  grass, surfing, fishing and the overworld director alike, and a 1/512 shiny stays shiny at the better odds. A
  nemesis, a roamer or a static keeps its own roll.
- `GET /dex` adds `entries`, `research` and `rewards`; `POST /dex/viewed/:speciesId` sets `viewed_at`.
- Tests: `test/research.test.ts` (9).

## PGlite removed (2026-10-27)

- The server always runs on PostgreSQL. `DATABASE_URL` unset in development → `@ewa/persist` `DEV_DATABASE_URL` (the
  docker-compose `postgres` service on localhost:5432), and `main.ts` creates the database when it is missing
  (`ensureDatabase`, development only); production still requires `DATABASE_URL`. `DATA_DIR` now only holds mail
  files (`DATA_DIR/mail`).
- `scripts/dev-alt.mjs`: the alt pairs use the databases `ewa_alt` / `ewa_alt2` on the same server. The dev scripts
  (`seed:progression`, `grant:*`, `eco`, `bounty`, `camp`) take `DATABASE_URL`, default the dev database; the
  one-writer rule of PGlite is gone, so the server may keep running (keep the account logged out while seeding).
- Tests: `openRepos()` / `startServer()` open a scratch database each (`openScratchDb`, pool of 32), so
  `market-concurrency.test.ts` always runs with genuine `FOR UPDATE` contention (Q7's PGlite / `DATABASE_URL` split
  is gone) and `rawQuery` reads through the pool. `timedDb` no longer forwards `kind`. The aoi-fanout 200-join bound
  stays at < 15 s in-process (Q17): the bots, the server and the other test files share the machine.
- Earlier notes that mention PGlite describe the state of their date.


## Trainer banners (2026-10-28)

- `PlayerState.flair` is the rarity of the *saved* frame, read on join and on `ewa:profile`. It is not re-checked against
  today's unlocks (that needs the full count read on every join); the public view (`game/banner.ts`, content
  `bannerShown`) is, so a frame lost since (Prismatic after trading shinies away) falls back on the card while the
  nameplate keeps its colour until the next save.

## Talking to other players, watching battles (2026-10-28)

- DMs reach a non-friend unless the recipient chose friends only (`players.dms_from`, migration 0026; the client's
  "Direct messages from" setting existed before but nothing enforced it; the column default `'everyone'` matches the
  client's default). A refusal is `409 dmsClosed` whether the cause is the preference or a block, and a blocked friend
  request is `409 requestRefused`, so nobody learns they were blocked. `GET /social/relation` shows the blocked side
  only `canMessage: false`.
- Blocks live in the zone room as a per-player set of peers (loaded at join after the DM subscription, kept by
  `ewa:blocks`). A challenge or trade request across a block is `error notAllowed unavailable`, the same as an
  unavailable target; world chat between them is simply not delivered. A block also takes back a pending challenge.
- `GET /conversations` scans the newest 2000 messages of the player and keeps one per other player: `DISTINCT ON`
  with the player id would need the same bind parameter twice, which Postgres does not accept as the same expression.
- Watching: `BattleHost.onTurn` runs in `sendAfterCommit` (after the commit, before the `battleEvents` go out), so a
  spectator's summary never runs ahead of the truth. The feed goes to every player in the room within 40 m of the
  battle point except its fighters, judged by `PlayerState` position, not the AOI cells. Arena rooms do not implement
  `onTurn`: arena watching stays the live-board replay feed.

## Banner partner in its Majin / Tenjin form (2026-10-28)

- `BannerChoice.featuredForm` (migration 0028) is checked in two places: content `bannerRefusal` refuses a form without
  an explicit partner (`formNeedsPartner`); the route checks the form against the partner's species and the band in the
  bag (`bannerFormRefusal`: `unknownForm`, `formLocked`), since only the server knows the creature. `bannerViewOf`
  re-checks both on every read, so a band sold or a partner traded away shows the creature's own look.
- Only forms with `kind` majin / tenjin are offered (ravatar's relic forms and the automatic forms are not), and a
  bandborn creature is treated like any other: the band of the form's kind is needed.

## Team Ewamon HQ (2026-10-30, not in the SPEC)

- `findTarget` `'npc'` resolves the four of Mirevale's house 5 (content `DEV_TEAM_NPC_IDS`) beside the zone's NPCs,
  so the client's `interact npc` on them runs the plain-conversation path: `talkTo` quest progress (achievement
  `ach_original_party`), nothing else. Every other interior NPC still never resolves (client-local dialogue).
  Test: `interiors.test.ts` "Team Ewamon HQ".

## The legendary trio in the progression walk (2026-12-10)

- Galaxion, Voltaura and Glacinid are retired (content notes). Leg act2 no longer fights a static at the great lens
  (two statics now); act3a plays the new beat 29 `three_holds` right after `spire_withdrawal` (Wynn, no battle), which
  sets `holds_loosed`; act3b fights Titanox in the ascent cirque (glacinid's old slot) and detours north from Vesperveil
  to fight Necrion at the great lens; act3c fights Vespera on galvan_route. The final check sees all 34 beats and all
  10 statics' flags.
- act2 to act3c re-recorded with `EWA_PROGRESSION_WRITE=1`, one after another: 819 s, 293 s, 537 s, 245 s, 0 desyncs.
  The walker's team (Lv 63 to 66 by then) beat all three Lv 60 trio members (580 base stat total) without extra
  training. act1 is unchanged and was not re-run.
- `breeding.test` grants titanox for the "a legendary is refused at the daycare" case (glacinid before).

## Trainer pairs (2026-12-10, HANDOFF item 6, not in the SPEC)

- Content `TRAINER_PAIRS` (`data/trainerPairs.ts`) is a layer beside the ZoneDef, like the foosball club, so no zone
  layout or heightfield moves. The first pair is the foosball club's team A forwards, Klaas Faak and Mr Mogu Mogu
  (they already stand side by side and play as team-mates). `validate` refuses a story trainer, a trainer behind
  `requires`, a trainer in two pairs and more than 6 creatures between them, so a pair is never a gate.
- `startNpc { kind: 'trainer', partner }` puts both teams on side 1 (the faced trainer's first, synthetic ids
  `npc:<trainer id>:<i>` each) with `actives: [0, <faced team length>]`, so core's doubles path needs nothing new and
  both fuzz digest files are untouched. The NPC side shares one bench: a fainted position takes the lowest standing
  bench creature (core `chooseNpcDoubles`), whichever trainer brought it.
- `npc.partnerId` marks the pair; `npc.reward` is the sum (each halved on a rematch). A win sets both
  `trainer:<id>:beaten` flags and sends a `defeatTrainer` quest event for each; a loss sets nothing.
- ZoneRoom `pairPartnerFor` decides who joins: a first fight only while the mate is unbeaten (and past its `requires`),
  a rematch only while the mate is beaten and its own `rematchDays` cooldown has passed; otherwise the faced trainer
  fights alone. With one usable creature the faced trainer fights alone in singles (never a refusal). Trainer sight
  pairs the same way (a story beat's fight never does).
- The client shows side 1 by `trainerId` (the faced trainer); drawing the partner beside it is client work.
  Test: `trainer-pairs.test.ts`.

## Hall warps and switches: pressed from their own side (2026-12-10, HANDOFF item 6, not in the SPEC)

- A `warp` or `switch` interact whose target stands inside a hall (`interiorAt`) also needs a clear reach: movement
  `clearReach` walks the straight line player -> target every 0.25 m with the player's own `standable` (closed gates and
  cleared obstacles included). The line may end inside the target's own blocked footprint (a tile set in a wall) but
  never comes back out onto standable ground after a blocked stretch; otherwise `error notAllowed notReachable`.
- The case that was open: Vesperveil's ghost gym seals its cells with walls, and rune tile_3 (east cell) was 1.9 m from
  the foyer through the z = 10 wall, inside the 3 m interact range. Zone door warps (`<hall>.in`, outdoors) keep the
  range check alone. Test: `interiors.test.ts` "a warp tile behind a wall".

## Token housekeeping (2026-12-10, HANDOFF item 6, not in the SPEC)

- `jobs/tokenPurge.ts` (started by `boot`, once at boot and then hourly, `unref`'d) deletes email tokens used or
  expired more than a day ago (`EMAIL_TOKEN_GRACE_MS`) and refresh tokens expired or revoked more than 30 days ago
  (`REFRESH_TOKEN_GRACE_MS`), through the existing `authRepo.purgeEmailTokens` / `authRepo.purge`. The day of grace
  keeps a spent reset or verify link answering `used` / `expired` instead of `unknown`. Plain DELETEs: two processes
  running it at once is harmless. Decision: a timer, not a purge at issue time (issue stays one insert).
  Test: `token-purge.test.ts`.

## Battle tower runs survive a restart (2026-12-10, HANDOFF item 6, not in the SPEC)

- `TowerSessions` keeps the run in `tower_runs` (persist 0030): `start` resets the streak and opens the row in one
  transaction (a fresh row of another process answers `running`); each win touches it; every end deletes it.
- Leaving the room: mid-fight (the fight is forfeited) or by a handover / fast travel the run ends as before; any other
  leave (a dropped socket past the reconnection window, a closed tab) and a room disposal (restart, shutdown) keep the
  row. Joining the tower's zone calls `resume`: a row touched within `TOWER_RUN_IDLE_MS` (24 h since 2026-12-25, was 30 min) with at
  least one win comes back between fights as `towerState` 'won' (the last cleared fight, reward null), so the client's
  modal offers Next fight / Retire. An idle row, one with no win yet (a restart during fight 1: nothing to keep) or one
  of another zone is ended there, without a message. A fight cut by a restart is fought again from the same seed
  (`<run id>:<wins>`); its result was never written.
- Test: `postgame.test.ts` "battle tower runs are stored" (4).

## Arena across processes, busy, cup milestones (2026-12-10, HANDOFF item 7, not in the SPEC)

- Busy: presence entries carry two more flags, mirrored into `ewa:presence:<id>` like the rest: `tower` (a battle
  tower run is held in a zone room, between fights too: `TowerSessions` `onHeld`) and `crossing` (a handover is
  reserving or waiting for the destination: set in `seatHandover`, cleared when it fails or times out; the
  destination's fresh presence entry has no flag). `ArenaLobby.availability` answers `busy` for either, so a queued
  pair is broken up before the arena room exists, not only by the arena start's transaction.
- Redis: `docker compose up -d redis` (profile `redis`, opt-in) and a `redis` service in CI with
  `EWA_TEST_REDIS_URL`. `arena-redis.test.ts` runs two "processes" in one test process (own PresenceStore,
  PresenceMirror, ArenaLobby and RedisPresence connection each): presence lookups, the busy flags, the per-player push
  topic and the queue (one leader, a busy side told, one match) all cross over. Skipped without the variable. Not
  covered: two full server processes with the Redis matchmaker driver (`openArenaRoom` / seat reservations are stubbed
  in that test).
- Spectating (`game/liveBoard.ts`, `/arena/live`) and ranked seasons (content `seasons.ts`, `jobs/seasonRollover.ts`,
  `/seasons`) were already built (2026-10-20); HANDOFF item 7 had them as open by mistake.
- Weekly Cup milestones (`liveops/cup.ts`, data `CUP_MILESTONES` in `liveops/missions.ts`): the legacy liveOps.js
  milestones, 3 / 7 / 12 cup wins in one cup week = 2 crest orbs / 2 prism orbs / 1 rare candy. Decisions: granted
  automatically in the win's end transaction (as the old game did; no claim step), in the battle's `rewards.items`, the
  `inventoryDelta` and a toast; the legacy profile badge ("Cup Scout"), flair and frame have no counterpart and are
  left out. Counted per ISO week (`cup:<weekKey>` synthetic quest rows, claimed when granted; a cup runs Monday to
  Monday UTC, the same week), at the time the battle ends; pruned with the daily / weekly rows after 14 days. The PvP
  screen reads them as GET /arena `cupProgress` (2026-12-23). Not in
  GET /me yet (the client's mission list reads every synthetic quest with `missions` and would show them as dailies).
  Test: `cup-milestones.test.ts`.

## 2026-12-10 The Dreamrift

Brief: `.design/dreamrift.md` §2 and §4; wire contract: protocol `dreamrift.ts`.

- **Files**: `rooms/dreamriftRun.ts` (the pure run: crew, picks, copies, echoes, caches, the stair, relics, the descend
  countdown, floors, the clock, the end; `toView(player)` is the `dreamState` payload), `rooms/DreamriftRoom.ts` (the
  `dreamrift` room), `rooms/dreamriftLobby.ts` (open / join by code / rejoin, `liveRoom`, `gathering`),
  `game/dreamrift.ts` (the one door into content: `dreamGround(dayKey)` = content `dreamriftDay` + each floor's
  `zone` / `getHeightfield` / `zonePlan`; rewards; the journal line), `rest/routes/dreamrift.ts`.
- **Room**: state is the protocol `ZoneState` (harvestState from the floor's ZoneDef, `thinning`; timeOfDay fixed at
  0.9; weather none). Every member's PlayerState is added to every member's StateView. Movement is ZoneRoom's contract
  (validateInput on the floor's heightfield, seq echo, 30 rejections / 10 s kick); after a descent rejections are not
  counted for 3 s (inputs still in flight from the old floor). A floor change sets every PlayerState to the new spawn
  (crew index spread: (0,0), (+2,0), (−2,0), (0,+2), snapped walkable). The ZoneRoom's other systems (spawns, AOI,
  handovers, trades, challenges, fishing, fast travel, camps, rivals, eggs, weather, nemeses, ecosystem, bounties) do
  not exist here; their messages are ignored without a kick (unknown types too). Chat goes to the whole crew.
- **Seats**: per-process ticket in the create / seat options (R2), `refuseDirectDreamMatchmaking`. A new member's seat
  carries `joinAs` (server-side option) and is admitted only while gathering with room. A dropped socket keeps the seat
  60 s (`present: false`); POST /dreamrift/rejoin reserves a fresh seat and the newer socket takes over (ArenaRoom's
  `replaced` rule). A consented leave or an expired seat = out of the run (`left`; shown `woken`, `present: false`).
  A member away from the room when the leader begins is dropped from the crew (a later reconnection is closed).
  maxClients = 8 (a rejoin reservation beside a socket waiting out its reconnection).
- **Codes**: `ewa:dream:code:<code>` → roomId in presence, TTL 120 s, refreshed every 30 s while gathering. Deviation:
  the key is not deleted at `begin` (it simply stops being refreshed), so a late joiner hears `started` for up to two
  minutes, then `noCode`; it is deleted when the crew empties or the room closes, if it still names this room.
- **Battles**: `BattleCoordinator.startDream` (echo = format `trainer` with the echo's TrainerDef and bands; grass =
  `wild`, flee allowed, `canCatch: false`; the run's copies; `noExp`; inventory snapshot `[null, null]` → `noItem`;
  Majin / Tenjin bands read from the inventory once at `begin`). `BattleSession.dream = { runId, echoId }`.
  **History: skipped.** `persistTurn` returns empty deltas for a dream battle without opening a transaction (nothing is
  written: no history row, no `battle.end` audit, no flags, quests, dex marks, research, honor, ecosystem, nemeses,
  creature rows); `battleEnd` carries empty rewards. The journal reads the run from the `dreamrift.end` audit instead.
  The host's `onEnd` hands `state.sides[seat].party` (via `persistableAfterBattle`: confusion dropped) to the run; a
  `void` / `playerLeft` end counts as not won (the echo reopens).
- **Grass**: `inTallGrass(zonePlan(floor).grassPatches)` and `rollWild` on the floor's generated table (content
  `DreamFloor.encounterTable`), independent of `WILD_ENCOUNTERS`; `GRASS_RATE_PER_M` (×0.5 with Hush Lantern); the
  3 m grace after joining, after a battle and after a descent. No shiny roll in a dream.
- **Relics**: run relic ids are the brief's five (`RUN_RELICS` in dreamriftRun.ts); every other offered id is a held
  relic put on the chosen copy's `heldItem` (replacing its item for the run; a Waking Fruit eaten stays eaten). An offer
  not taken when the crew is pulled down is taken for the member: the floor's first relic (a held one on their first
  standing copy). Heals never revive; Kinship / Spring heal standing copies only.
- **Descend**: refused while any member fights; while the countdown runs no battle starts (echo `phase`, no grass).
  The `dream { descend }` message needs the sender within 4 m of the stair, like `interact warp`.
- **The Deep**: a `RaidSession` on a synthetic hotspot (`dream:<runId>`, content `DREAM_BOSS_POINT` (0, 12), the
  day's boss species / level, hpMultiplier `2 + 1.5 × crew still in the run`, minBadges 0); `RaidRunner.joinWith`
  (the member's copies, an empty bag, no DB read); `RaidRunner` `noRewards` (nothing written; on the boss's fall every
  participant gets `battleEnd { battleId: raidId, winner 0 }` with empty rewards); `RaidSession` `catchWindow: false`
  (the boss beaten → phase 4 at once). `raidCatch` is refused `cannotCatch`. Copies are synced from the private
  battles after every round; caches are refused (`inBattle`) to a raid participant. A raid that ends with the boss
  standing (every fighter fainted or left) opens again after its 10 s linger with the boss's battler carried over, while
  a member still stands. No bands in the raid (RaidSession sides carry none, as in zone raids).
- **Raid fix (all raids)**: a boss that changes battle form mid-turn went through core's `refreshDerived`, which set
  `maxHp` back to the species' own and capped hp there: a multiplied raid boss lost most of its hp and showed a full
  bar. `keepRaidHp` (raidSession.ts) restores the raid max hp and recounts hp from the turn's events (exact `hpAfter`
  up to the change, amounts after it). Form, stages and the form's stats were already carried (the whole battler is
  copied in and out). Tests: `dreamrift-run.test.ts` (fails without the fix: max hp 432 → 108).
- **A raid boss never falls before its battle form (all raids)**: core changes a form only in a standing battler, so a
  blow from above the line straight to 0 (a crit, a Chainbreaker-lowered Defense, a 4× weakness) skipped the Majin
  phase: in a simulation of solo Deep runs (×3.5, level 55) up to a third of the fallen bosses never changed.
  `holdForForm` resolves such a turn again (same actions, same rng): probes from a full bar (×4, ×16 if needed) measure
  the blow from their damage / heal events, then the turn is resolved from the hp that lands the blow just below the
  line (from a full bar at most, unless the blow alone exceeds it): the boss stands there, in its form. The probes are
  thrown away; the events sent are the held turn's. Tested in `dreamrift-run.test.ts` (fails without it).
- Test option `seed` (DreamTestOptions) seeds the room's battles, raid and grass instead of `dreamrift:<runId>`.
- **End**: one transaction: `dreamrift.record` (every member who began, the founding leader first), then for each
  member still in the run: the depths 1..depth not yet paid today (`markRewarded`, `ON CONFLICT DO NOTHING`): 600 /
  1,200 / 2,000 money, a clear 4,000 + `rarecandy` + `big_nugget` + trainer exp `TRAINER_EXP.eliteWin` (400; core owns
  TRAINER_EXP, so no new key), the flags `dreamrift:lucid` (a clear) and `dreamrift:deep_sleeper` (clears on 7 distinct
  days) with their quest progress (achievements `ach_lucid`, `ach_deep_sleeper`), the audit `dreamrift.end`; the run's
  rank. Members who left get nothing (they are still on the board's crew). Rewards are cumulative per depth: a first
  clear pays all four tiers. The final `dreamState` carries each recipient's `result`; the room closes 60 s later.
- **Board / leaderboard**: a run places with depth ≥ 1 and no banned member; `GET /leaderboard?mode=dreamrift` ranks
  players by their best placed run today (dreamDepth / dreamMs).
- **REST refusals** answer 409 `{ code: 'notAllowed', detail }` (the server's error body; protocol's comment said
  `{ error: { … } }` and was amended). `busy` = a battle or trade in presence, a live arena, or another live dream.
  POST /dreamrift/open takes no test options: tests open crews through `runtime.dreamrift.open({ …, test })`, honoured
  only under NODE_ENV=test (`DreamTestOptions`: echoesPerFloor, echoLevel, boss species / level / hpMultiplier,
  encounterRate, descendMs, maxRunMs, lingerMs, seed).
- **Busy elsewhere**: `ArenaLobby.availability` is `busy` for a player in a live dream (arena queue, invites);
  `/zone/enter` answers 409 `inDream { roomId }` while a dream room holds the player live; ZoneRoom's leave treats a
  dream like the arena (no ghost save, the arena queue kept).
- **Rumours / journal**: a world `event` fact per day from the first dream on ("Last night the one who's asleep dreamt
  of A, B and C. They say a <boss> waits at the bottom."), local when one of the places is near the town. Journal kind
  `dreamrift` (protocol `JOURNAL_FACT_KINDS`, the client adds its icon): the day's deepest run from the
  `dreamrift.end` audits ("I went 2 strata down into the Dreamrift." / "I cleared the Dreamrift in 12:04.").
- Env `DREAMRIFT=on|off` (default on, on in testEnv): off = the room type is not defined and every /dreamrift route
  answers 404.

## 2026-12-10 The Dreamrift: balance, dev shrink, review fixes

**Balance.** A headless simulation, `game/dreamriftSim.ts` (CLI `pnpm --filter @ewa/server dream:sim [--days 40]
[--reps 5] [--grass 2] [--geometry]`; pinned loosely by `test/dreamrift-balance.test.ts`), plays whole runs from the real
pieces: content `dreamriftDay` (the floor plan from the day alone: no heightfield), `DreamRun`, the sides `startDream`
builds (now the pure `dreamSides` in battleSession.ts, used by both), core battles with the player side on
`chooseNpcAction` (its own rng, as the daily's reference player), the foe by core, and the real `RaidSession` for the Deep.
Documented route per member per stratum: half the wild fights, the echoes (the healthiest standing member first; a lost
echo is open for the next), the first cache after the first echo won and the second after the second, the other half of
the wild fights, the relic offer answered with its run relic if any (else the first; a held one on the first standing
copy). Wild fights: 2 per member per stratum (`--geometry`: the strata's grass lies beside the roads: walking them meets
0.24 at ±2 m of the centreline, 2.24 at ±4 m). Before → after (40 days × 5, AI play):

| profile × crew | stratum I | stratum II | the Deep | cleared |
|---|---|---|---|---|
| strong × 1 | 9 → 95 % | 0 → 86 % | 0 → 68 % | 0 → 34 % |
| weak × 1 | 8 → 94 % | 1 → 77 % | 1 → 54 % | 1 → 27 % |
| strong × 2 | 43 → 100 % | 1 → 97 % | 0 → 89 % | 0 → 57 % |
| strong × 4 | 87 → 100 % | 14 → 100 % | 2 → 99 % | 0 → 87 % |

Rules (`DreamRules`, defaults from content `DREAMRIFT` and the Second Wind relic): `echoGiveBack` 1 (after an echo win
each of the winner's copies regains the hp that battle took; one that fell stands again, its status cured),
`descentFloor` 0.5 (each descent brings every copy of a living member, a fallen one too, to ≥ half its max hp; Second
Wind's floor is 1), content's echo teams 1 / 2 / 2 and bands [40, 42] / [42, 44] / [44, 46], the Deep's boss hp ×
(1 + 1.25 × members still standing when it opens: a woken member no longer counts). Tried and dropped: healing a share of
the standing copies after an echo win or a descent (stratum I solo 10 → 22 %: an even fight costs a copy and fallen
copies stayed down). `DreamRunOptions.rules` lets the simulation vary every number.

**Dev shrink.** Env `DREAMRIFT_DEV` (ignored when NODE_ENV=production, unset by default) shrinks every dream room for live
QA: `short` (one level-5 echo a stratum, a level-20 boss at ×2 hp, a 1 s descent) and / or `key=value` pairs,
comma-separated, over `DreamTestOptions` (echoesPerFloor, echoLevel, bossLevel, bossHpMultiplier, bossSpecies, descendMs,
encounterRate, maxRunMs, lingerMs), e.g. `DREAMRIFT_DEV=short,encounterRate=0.3 node scripts/dev-alt.mjs server`. A typo
fails the boot (`parseDreamDev`); the boot logs the options in force. Test create options still win under NODE_ENV=test.

**Review fixes** (an independent read of the committed code):
1. The Deep's round that fells the boss is a clear even if the crew's last copy fell in it: `DreamRun.raidUpdate` counts
   the fall (`clear`) before the copies.
2. Members who left are recorded `left` (persist migration 0031); persist filters them from bestOf, clearDays and the
   leaderboard. The board row still lists their name (they were in the crew).
3. A battle still open when the run ends (a fade, the crew leaving) ends first with `battleEnd { winner: 'draw' }`
   (`BattleCoordinator.voidFor`), then the final `dreamState`.
4. The Deep's lobby waits for every standing member in the room before an early start (`RaidRunner` `awaiting`,
   `RaidSession.tick(now, awaiting)`; the 90 s timer still starts it with one ready); `RaidSession` `lateJoin` lets a
   standing member join a running fight (ready at once; `joinWith` sets them fighting and sends their battle).
5. Crew chat goes through `sanitizeChat` / `censor`; block peers load at join and follow `BLOCKS_TOPIC`.
6. A crew-wide effect (a cache, Kinship) reaching a member who fights is queued and lands on top of the battle's result
   (`endBattle`; a raid participant at the first `updateCopies` after they stop fighting), if they still stand.
7. A socket that reconnects after a rejoin took its seat is closed (`replaced`). No automated test: it needs an SDK
   reconnection racing a rejoin.
8. A run that did not clear is timed to the moment it reached its deepest floor (`DreamRun` keeps each floor's reach
   time); a clear keeps the clear's time; depth 0 keeps its end (it never places).
9. The end transaction is tried up to 3 times (250 / 500 ms apart); rewards stay once each through their PK.
10. A member counts as present from the first moment of their join (a racing `begin` is refused `notReady`), and a join
    that finds its member gone after its awaits leaves (`consented`) without an avatar or presence. No automated test
    (a race between two awaits).
11. Open / join / rejoin answer `zoneId` (the room's current floor, from its metadata); the client's 4 s fallback and its
    entry cover use it instead of today's first floor (client `setDreamSeatZone` / `dreamSeatZone`).

## 2026-12-10 The room loop: drift-free 20 Hz, the patch rides the tick (N1)

Measured with real `@colyseus/sdk` bots in separate processes (N = 50 / 100 / 200 in `mire_route`, 20 inputs/s each
with `dtMs` 50 like the client's `MOVEMENT.sendHz`, plus the client's own `RemoteInterpolator` drawing remotes at
60 fps) against the previous loop: `setTimestep(tick, 50)` and `patchRate = 50`.

- **Two independent `setInterval`s.** Node re-arms an interval from the moment its callback starts, so each period is
  50 ms plus that timer's lateness: the tick ran at 19.3–19.7 Hz on a loaded machine (19.9–20.0 when quiet), and the
  patch timer drifted against it (the patch left 0.1–51 ms after the tick it carried, wandering within one run).
- **The movement budget drained.** The tick refilled a fixed 50 ms per run while a client spends 1000 ms of `dtMs` per
  real second, so continuous walking lost 25 ms of budget a second at 19.5 Hz and hit `BUDGET_MIN_MS` after ~14 s:
  then one input in ~2 s was refused `dtBudget` and the client snapped back. Measured 20–40 snaps per walking player
  per minute under load (0 with this change).
- **Stamps.** `tick × 50` ran slow against real time by the same 0.5–3 %, so the client's 32-sample median offset
  lagged behind it.

Now (`rooms/timestep.ts`, used by `ZoneRoom` and `DreamriftRoom`):
- `RoomLoop` drives the room through Colyseus' own `setTimestep`, re-armed every period against an ideal timeline
  (`FixedRate`: period k at `t0 + k × 50`), then sets `patchRate = null` (after the timestep exists, so Colyseus starts
  neither its patch timer nor its 60 Hz clock timer). Each run ticks and then calls `broadcastPatch()`: every patch
  carries exactly one tick's state, sent right after it (measured phase 0.1–1 ms; real rate 20.00 Hz).
- **A stall is not replayed.** A run that fires late counts every 50 ms period that passed (rounded to the nearest, so a
  run 20 ms late counts one) and calls `tick(periods × 50)` once: `state.tick += periods` (spec §30.2.8 step 1 says
  `+= 1`) and the budget refill is `periods × 50` (step 2: `TICK_MS`). `tick × 50` stays a true server clock for the
  client's interpolation, and missed ticks never go out as a burst of patches with identical positions.
- `ZoneRoom.tick(dtMs)` keeps its signature (default 50); the tick's own ms stay `tickMsP50/P99` (step 10, overruns as
  before). Additions to `RoomMetrics` (Q16): `patchMsP50`, `patchMsP99`, `lastPatchMs` = encode + send of the patch,
  timed by the loop; the room log line carries them. The percentiles sort a shared `Float64Array` (no per-second
  array allocation).
- `DreamriftRoom` ticked from `clock.setInterval(tick, 50)`, which Colyseus' default patch timer drove (the same
  ~19.5 Hz and the same budget drain); it uses `RoomLoop` too. `ArenaRoom` (battles only, a 250 ms clock interval, no
  movement) is unchanged.

Costs, same bench (wall ms; the machine also ran other agents' headless Chrome, so the outliers are its stalls):
the ZoneRoom tick is p50 0.12 / 0.31 / 0.6–0.75 ms and p99 0.6 / 1.2–1.4 / 1.4–3 ms at N = 50 / 100 / 200, and the
patch p50 0.6 / 1.5 / 4.6–8.5 ms, p99 1.7–4 / 4–9 / 10–37 ms. A CPU profile at N = 200: the tick is ~1 % of the
process (AOI pass ~0.3 ms a tick, nothing quadratic), `broadcastPatch` ~9 % (Colyseus' per-view encode ~2/3, one
socket `writev` per client ~1/3), message handling ~4 % (~15 µs an input). Nothing in the tick is worth optimising;
the patch is Colyseus' per-client view encode.

Found, not fixed:
- **Input sampling phase.** A remote's sample at tick k holds the last input that arrived before it. With the server at
  exactly 20 Hz and a client sending at exactly 20 Hz, each sender keeps one arrival phase; a sender whose inputs land
  within the send + network jitter of the tick boundary stays there, and its samples alternate 0 / 2 inputs a tick
  (measured: with ±5 ms jitter, 11–18 % of senders above 30 % irregular samples; the median sender ~1 %). The slow
  19.5 Hz loop spread the same irregularity over every sender instead (each ~6–13 %, with a forced double step every
  ~2 s), and the mean share is about the same either way: the client's interpolator drew 5–14 % of remote frames more
  than 25 % off the true speed with either loop. The fix is a jitter buffer on the client: stamp a moving remote's
  samples on the sender's own input timeline (`PlayerState.seq` advances one per 50 ms input: stamp `seq` + the
  median of the last 16 `tick − seq`, skip samples whose `seq` did not advance). Simulated in the bench with the
  client's own `RemoteInterpolator`: 1–1.8 % of frames off with this loop (±5 ms send jitter), 3.3–3.7 % with the old
  one. (Only skipping the stale samples halves the large errors but leaves 5–12 %.) Server-side alternatives: a sender
  clock field in `PlayerState` (protocol), or a per-client input queue applying one input per tick (the input buffer
  the spec cut; it adds up to 50 ms for the senders that need it).
- **`seq` goes to every viewer.** Only the owner needs it (reconciliation); it changes with every input, so it is one
  of the 3–4 fields of every remote update in every client's patch (not measured on its own). A view-tagged field
  (protocol change) would drop it for remotes.
- **Stalls over ~300 ms** still refuse inputs: the inputs that queued behind the stall can be processed before the late
  run refills the budget (and the refill caps at 250 ms). A refill at input time from the elapsed clock would remove it.

## The coat variants retired, shiny stays (2026-12-11)

The spawn director rolls no coat variant, but `retiredCoatDraw(rng)` still takes its draws (one, plus one on a hit
under `RETIRED_COAT_DRAW_CHANCE`) and throws them away, so the seeded streams match. Checked before the re-pin: the
director at HEAD and the new one, side by side, gave identical streams for mire_route, ash_route and tide_route and with
the old Monday pool. `shiny.test`'s pinned hash changed only because its line format lost the variant column (re-pinned to
`a4a5308`). The event and featured-species variant bonuses are gone, so an event day's stream differs from before (no
fixture pins one). `LiveOpsMods` is `{ alphaBonus, swarmSpecies, swarmWeightBoost, featuredSpecies? }`; the live-ops
summary has no `weekdayVariant`. Creatures, eggs and nemeses are always plain; every `markCaught` caller lost the variant
argument; the market and dex routes lost the variant filter and map.

## The Giant Den (2026-12-14)

Spec §30.4.12. Deviations from the plan and why:

- **No crew-lobby extraction.** The plan said to pull a shared `crewLobby.ts` out of the Dreamrift lobby. `denLobby.ts`
  is a copy instead, with its own presence key (`ewa:den:code:`), so the Dreamrift's tested code did not move. The
  presence entry gets `den: true` beside `dream: true` (out of the world like a dream); `DreamriftLobby.liveRoom` skips
  `den` entries.
- **No walked maze.** Forks are a vote in the `denState` overlay and each chamber is its own generated floor (the
  Dreamrift Deep's sunken arena); the crew walks to the giant at `DREAM_BOSS_POINT` and joins its raid with E. The plan's
  one cave with tunnels and sealed gates would have needed a new floor generator for no change in play.
- **A sure catch, no Den Orb item.** Every member throws once with `aether_orb` (catch rate 999), as in a Max Lair,
  through `RaidRunner.joinWith(..., { catchOrb })` + `virtualOrbs` (the bag is never read or written).
  `GIANT_DEN.orbsPerCatch` / `orbMultiplier` are unused for now. `catchAll` lets every fighter throw: in a crew the giant
  usually falls during the first fighter's turn, so "damage > 0" would leave the others out.
- **The legend once a week** is claimed by `beforeCatch` in the catch's own transaction (`claimLegend` returns false on
  a second claim and the hook throws, which rolls the catch back). A member who already holds it fights without a catch.
- **The catch window** closes 4 s after the last member who may catch has thrown (`DEN_CATCH_GRACE_MS`), not after the
  full minute.
- **A raid nobody fought** (the lobby timed out empty) opens again with the giant as it stood; a fought raid that ends
  with the giant standing ends the run as `lost`.
- **Test create options** (`DenTestOptions`, NODE_ENV=test only): `giantSpecies`, `giantLevel` (the legend too),
  `legendSpecies`, `hpMultiplier`, `voteMs`, `maxRunMs`, `lingerMs`.
- `raidMirror.ts` (`mirrorRaidView`) is the one copy of the `RaidState` mirror for the world, the Dreamrift Deep (which
  now mirrors seats too) and the den.

- Found in the live run (2026-12-14, two trainers over CDP on the isolated pair): a den or Deep raid opens when the floor
  loads, so its 90 s lobby timer had long run out by the time the crew walked up, and the first ready started the fight
  alone and dropped the crewmate still in the lobby. RaidSession option `lobbyFromFirstJoin` (the den and the Deep)
  counts the timer from the first join. Route raids keep the old timer.
- Den giants are `bossHpMultiplier` 6 and `legendHpMultiplier` 9 (content), tuned from two live runs: at 10 a duo of
  Lv 55 trios lost the first giant with it still above half; at 4 one Gigantified hit felled a solo-scaled one. A won
  chamber heals half (was a quarter).


## The admin page's tools (2026-12-19, SPEC §4.7, §20.9.12)

- Seven routes in `rest/routes/admin.ts`: `GET /admin/players/:id` (inspector), `POST /admin/grant/creature`,
  `POST /admin/grant/item`, `POST /admin/story`, `POST /admin/kick`, `POST /admin/announce`, `GET /admin/audit`. Same
  guard as ban/unban (`requireAdmin`: `is_admin` re-read from the row). They work on every server; each write is one
  transaction with an `admin.*` audit row (actor = the admin, subject = the player id).
- One copy of the rules: `game/adminGrants.ts` (party slot, dex mark, the 999 cap) and `game/storyJump.ts` (fixture
  load, time shift) with persist `seedRepo` (the table replace) serve the routes and the `grant:creature`,
  `grant:item` and `seed:progression` scripts alike. The scripts keep their CLI and their `dev.*` audit actions.
- Grants reach an online player at once over the bus: `ewa:adminGrant` (`rest/adminTopics.ts`) makes the zone room
  holding them update its bag copy and send one `inventoryDelta` (with `placement`) and a toast; a party grant also
  publishes `ewa:party` so the follower can change. A player in a battle gets the creature in the box. Offline players
  see it on their next login.
- The story jump refuses an online player (409 `playerOnline`), since a live session saves over the replaced rows on
  leave; the admin kicks first. Fixtures are read from `test/fixtures/progression/<leg>.json` where the walk writes
  them; a server without them answers 503 `noFixture`.
- Kick reuses `ewa:kick` with a `notice`: the room sends the toast, then closes with `kicked` (no reconnection
  window; the client shows "Disconnected by the server"). Ban still closes with `replaced`. Another admin is not
  kickable (409).
- Announce publishes `ewa:announce`; only zone rooms listen, so players in an arena, Dreamrift or Giant Den room miss it.
- `audit.recent` gained `playerId` (actor or subject), `beforeId` and `byId`; the audit route pages by id (100 a page)
  so the cursor and the order agree even when a clock was advanced.

## 2026-12-19 Inputs credit the dt budget from elapsed time (performance round, NEXT.md item 5; amends §30.2.4)

Inputs queued behind an event-loop stall (over ~300 ms) were applied before the late tick refilled the budget, so a
walking player saw `dtBudget` rejections (snap-backs) after every long stall. Now an input first credits the time since
the last tick that no input has credited yet (`movement.ts` `creditOnInput`), and the tick pays only the rest of its
period (`creditOnTick`): over a tick period the refill is the same, never paid twice, capped at `BUDGET_MAX_MS` as
before. `ZoneRoom` only (the den and Dreamrift rooms keep the tick refill). Tests: `movement.test.ts` "budget credit"
(a 400 ms stall: 7 inputs of 50 ms accepted where 2 were).

## 2026-12-19 Ewa Utopia: roaming creatures (SPEC §30.3.9)

- `rooms/wildDirector.ts` replaces the spawn director in a `wild` zone (its own seed, so the root's forks stay put); the
  room never rolls the grass there. `ZoneRoom.wildPass` feeds it the trainers each tick and patches moved roamers;
  `engageWild` starts a battle on a touch or a charge, at the level the trainer's badges give the roamer's tier.
- Lava in a `wild` zone is the region's (`isLava`), battle weather the region's (`regionWeatherAt`).
- Tuned live: the spawn ring is 16..60 m (it was 35..85 m and the diorama camera never showed anyone) and wandering
  reaches 22 m from home.
- Not done yet (later milestones): sneaking (the `sneaking` flag exists, nothing sets it), the orb throw, the zone-wide
  `weather` field still follows the zone's biome (the client does not draw region weather yet).

## 2026-12-19 Ewa Utopia: sneaking and the thrown orb (SPEC §30.3.10)

`rooms/throwCatch.ts` (awareness, bonus, sight line) and `ZoneRoom.onThrowOrb` (the raid catch's transaction shape:
orb, seen, creature, caught, exp, quests, audit). The roamer is held by `engage` for the transaction so no touch races
it; a miss calls `WildDirector.startle`. The roll goes through core's battle engine (`rollThrow`: a one-turn wild battle
whose only act is the throw, `catchBonus` = the awareness bonus), because core keeps one catch resolution and exports
no catch formula (core `repairs.test`).
- 2026-12-19 M5 + M7 (SPEC §30.3.11): `ZoneRoom.discoveryPass` (1 Hz, one write in flight per trainer), the grove seal
  (`WildViewer.groveOpen`), `ZoneState.regionWeather` per weather bucket.

## 2026-12-20 Ewa Utopia: the aimed throw, lead strikes, free flight (SPEC §30.3.10, §3.22)

- `throwOrb` carries `{ orb, yaw, pitch }` instead of a spawn id: the room judges the arc itself (`judgeThrow` over
  protocol `orbHit`) from the trainer's accepted position, so a client cannot claim a hit it did not aim. The 15 m range
  and `throwLineClear` are gone (the arc's own reach and its ground test replace them). A struck roamer is held with
  `engagedBy = 'throw:<player>'` until `catchSequenceMs` has passed (`throwHolds`, read in the wild pass), so the
  catch every client draws ends as the server lets go. A miss now spends the orb.
- `leadStrike` reads the party fresh in its transaction (the lead is the first standing creature, as `fieldLead`),
  resolves one core turn with both sides' moves from `chooseNpcAction` (plain moves: no transform, no gimmick) and saves
  only the lead's hp. The roamer's hp is a share on its `WildRecord.hpFrac`, synced to `SpawnState.hp` in the wild pass
  only on a change; `SpawnRecord.hpFrac` (optional) carries it into `startWild`.
- Free flight is its own branch of `validateInput` (`validateFlight`) before the walk checks: a flown input never meets
  walkability, only the caps, the ceiling and `flyLimit`; a take-off may start 1 m off the ground (the client lifts off
  before its first message); the first input without `fly` is a landing. `ZoneUserData.groundX/Z` is saved on a leave
  mid-flight. A high flier counts as busy for the roamers (no notice, no spawn round them); `engageWild` refuses above
  2 m.

## 2026-12-23 Cutscenes: the opening, the seen flags, a protected player (SPEC §30.3.12)

- `game/starter.ts` `grantStarter` is the one starter kit; registration (with a starter) and `POST /start` both call it.
  An account registered without one has an empty party until then: `GET /me` answers it, a room join stays 409 `noParty`.
- `POST /start` completes the first beat outside any room, so the speedrun split is written at play clock 0: the clock
  starts with the first room join. Everything else equals Wynn's beat in the world (`scenes.test.ts` compares the rows).
- `rooms/sceneGuard.ts` keeps the protection per player, not per socket: a reload ends the scene but not the ledger, so
  reconnecting buys no more time. Besides 180 s and one renewal there is a budget of 10 minutes in any 30, because a
  client can send any id. A film past it still plays, the world just no longer waits.
- A scene is an avatar state, not a lock on the player's own messages: an interact, a touched spawn, a cast and a villager's
  battle work and end it. Throwing, striking, updrafts, fast travel and joining a raid are refused, since the roamers and
  the world may not answer meanwhile.
- Both matchers skip a held player (`isHeld`, from the presence flag `scene`), who keeps the place and the wait. A scene
  that begins in the instant between a ranked pairing and its broadcast still cancels that match (`busy`).

## The first hour (2026-12-24, SPEC §30.4.3b)

- `catchUpQuests` writes only finished objectives: a half-full team is not worth a row, and `POST /start` keeps leaving the same rows
  as an account that met Wynn in the square (`scenes.test.ts`).
- "Witness N species" still counts catches from the moment its quest opens. Only things that can happen once are read back from the save.

## Exp for the whole team, and the simulated climb (2026-12-24, SPEC §2.16)

- `game/experience.ts` holds the numbers (`TEAM_EXP` 75 / 40 / 400) and who gets them (`teamExpFor`: wild, trainer, league; never PvP, copies or
  raids). They go into the start snapshot, so a stored battle replays with the rule it was fought under. A test that rebuilds a battle
  from its row uses `replayOpts`; opts written out by hand miss the rule and end on another digest.
- `scripts/climb-sim.ts` (`pnpm --filter @ewa/server sim:climb`) continues `first-hour-sim.ts` to the Champion. `--levers <file.json>` tries other
  teams without touching content; `--save` / `--load` / `--from` start at a later leg, so a team can be tried in seconds.
- One leg's change moves every arrival after it. Read the whole table, on seeds that were not tuned on (`--seed-from`); 240 runs still
  move a cell by up to 10 points.

## The first battles are kind (2026-12-24, SPEC §30.3)

`game/kindEncounter.ts` swaps the rolled creature after the roll and draws from its own stream (`kindRng`), so `wildRng` gives everybody else what it
gave before. `ud.wins` is read once at the join (`history.winsUpTo`, any won battle or catch, capped at three) and counted up in
`onBattleEnd`. Ghosts, the roamer and nemesis ambushes wait for the same three. Water encounters and fishing are not touched.

## A crowd arrives (2026-12-24, SPEC §30.2.6, §30.6.4)

`pnpm --filter @ewa/server crowd --bots 200` starts a production server on spare ports with a database of its own and sends bots through
sign-up, `/me`, `/zone/enter` and Mirevale, where they run at 20 inputs a second, chat, emote and fight villagers. Measured in a Linux
container (Node 22, as on the server) on a laptop with other work on it; arrivals spread over 40 s, then 40 s of play. `busy` is the share
of the one JavaScript thread in use, the tick is one room's whole 50 ms period in ms, p50 / p95 / p99.

| players | busy before | busy after | tick before | tick after | input to answer p95 before / after |
|---|---|---|---|---|---|
| 50, one room | 9 % | 9 % | 1.0 / 1.7 / 2.4 | 1.1 / 2.0 / 2.6 | 48 / 49 ms |
| 100, one room | 28 % | 16 % | 3.9 / 8.6 / 15 | 1.8 / 3.6 / 4.8 | 52 / 50 ms |
| 200, one room | 66 % | 40 % | 16 / 41 / 60 | 5.7 / 12 / 19 | 72 / 54 ms |
| 200, rooms of 100 | - | 40 % | - | 2.4 / 5.2 / 9.2 | - / 51 ms |
| 351 of 400, rooms of 100 | - | 73 % | - | 2.3 / 6.7 / 12 | - / 54 ms |

The rush: 200 sign-ups in 20 s left nobody in the world when it ended (once they all got in half a minute later, once 170 timed out);
now 178 to 200 are in. 400 in 20 s: 234 in after 50 s before, 351 now, and 49 were told to try again. (A second run with 400 got everybody in and then stalled for 1 to 2 s at a time, on a laptop at its limit:
400 is past what one process should be asked.) Traffic is 24 to 31 KB/s to each of
200 in one room (40 to 50 Mbit/s in all), 14 KB/s in rooms of 100. Encoding alone, 200 views of 200 moving rows: 10.6 ms before, 1.7 ms now.

A core of the live server is taken as 2 to 2.5 times slower than this laptop's (an estimate: nothing was measured there), so about 100
players are easy, 150 to 200 are the end of one process, and more needs a second one (`REDIS_URL`).

- **What broke first was the sign-up.** `hash-wasm` computes in the calling thread: about 15 passwords a second and nothing else, no
  tick, no answer. Hence `rest/hashPool.ts`: two workers, 60 waiting, then 503.
- **Then the full town.** `rooms/viewPatches.ts` replaces the encoder's walk per view for rows that look the same to everyone. It hangs on
  two methods of `@colyseus/schema`'s `Encoder` (`encode`, `discardChanges`) and on `_serializer` of the room: after an update of either
  package `view-patches.test` says whether it still writes the library's bytes. A field of `PlayerState` or `SpawnState` with a `@view`
  tag of its own switches it off for the ticks that change it (safe, slow).
- What is left per player is one socket write a tick and 20 inputs a second; it grows with the players, not with their square.
- **Zones are built before the server listens** (`main.ts`, production only): the first player into a town used to stop every room for 0.1 to
  2 s, Ewa Utopia longest. It adds 5 to 15 s to a start.
- `pickZoneRoom` / `takeZoneSeat` stand in line per zone: two players at an empty zone both saw no room and each opened shard 0.
- Limits per address assume a school or a mobile carrier behind it. What stops a script is the account: ten passwords a quarter of an hour,
  the hash queue, and a socket needs a player.
- `docker stop` never reached the server under `pnpm start` (killed with every place unsaved). `infra/server/Dockerfile` runs node itself.

## The door (2026-12-24, SPEC §30.2.6)

- `rooms/door.ts` is pure and knows five sets: in, on the way in (a seat was given), just left, in line, and the places that came free. The
  presence store tells it who came and went (`listener`): one place for zones, arenas, dreams and dens, and a move between rooms is
  neither.
- It answers before `/zone/enter` reads the database, so 500 people in line cost about 30 small answers a second. The route logs warnings only.
- **Coming back beats the cap on purpose.** A place is held for 40 s and the right to come back lasts 5 minutes, so the world can run a
  few over. After a restart the places are held for 2 minutes and handed out at 3 a second: `door.json` is what makes that possible, and
  without it (another disk, a file older than 15 minutes) everybody stands in line once.
- **The estimate** counts places that came free for good (a hold that ran out), never how fast the world filled, and the sudden departures
  of a restart are left out. No number before three of them: early on, "nobody can say yet" is the truth.
- **The guard** looks at the share of the thread in use and the longest pause of each second, both smoothed. A deploy that starves the
  machine of memory shows up as pauses first.
- Played with `crowd --bots 150 --max 100 --stay 240 --restart` (a busy laptop, Linux container): 92 in and 8 places held, 50 in line, never
  more; an answer to somebody in line took 4 ms (p50). After a restart 72 were let in, the last 5.6 s after their first answer, at
  most 5 in one second, and nobody was left waiting. With 200 bots on a machine at its limit the cap held too, but the pauses of
  the machine let up to 21 arrive in one second: seats are handed out evenly, a stalled thread delivers them together.
- An account that stays in without playing keeps its place. Nobody is sent out for standing still.
- `ZoneRoom.leaving`: a stop waits for the players who left a moment before it, whose last writes used to meet a closed database.

## Companions (2026-12-24, SPEC §3.27, §30.4)

- **First win, honestly.** A creature that was there before migration 0036 has no first win on record, and the first one we see would be a lie. `companions.whole`
  is true only when the story was opened at the creature's insert, or at a transfer to somebody who never had it before.
- **The history is cut at the last change of hands** (`sinceMine`): what it did with somebody else is not in this trainer's book. Which hands an earlier
  owner's name belongs to is not guessed (names change).
- **The road** is written like the eggs' steps (`eggWalk.ts`), but every 100 m: up to 100 m are lost when a process dies.
- **Every won fight counts** but arena training and the Dreamrift, which write nothing at all. A catch is a won fight. Raids have a session of their own and do not count yet.
- `healed()` stays pure; `worn` is asked before it, in the same transaction.

## A rematch that has learned (2026-12-25, SPEC §30.4.4)

- `game/rematch.ts` reads the last won battle against that trainer from `battle_history`, replays it with core and counts the damage per creature. The
  row already held everything (start, seed, choices); no new table. A row whose final digest no longer comes out (the rules moved on) still names its party.
- The studied team always starts from the authored one. Changes on top of changes would drift away from the ladder of `LEAGUE_REMATCH`.
- The rule: a leader who studied you should be felt, a rematch is optional, so each of the twelve may cost a careful Champion at most 15 fights in a
  hundred more than the authored team, and none is ever easier. `rematch.test` holds the three widest and Karn to it, with 180
  Champions and 3 points of noise either way; the sim below is for all twelve (too long for a test: run it when a team or `game/rematch.ts` changes).
- `scripts/rematch-sim.ts --seeds 300 --under 3 --who <all twelve>`, up to 900 Champions each, authored then studied: Mira 89 to 84 %, Karn 95 to 90,
  Maren 87 to 74, Zia 85 to 81, Petra 88 to 83, Nyx 78 to 72, Rell 84 to 81, Sylvane 52 to 49, Veil 51 to 46, Aurelia 79 to 66, Kirei 77 to 66, Zeon 26
  to 26. Fewer than 60 seeds say little: with 40 Aurelia looks like 17 points, with 300 it is 13.
- Two things keep it there. `STRENGTH` is lopsided on purpose (60 under, 10 over). `KEEPS`: Karn never takes off his Caldermole and Magmolith, both
  doubly weak to the Water nearly everybody beats him with. Without it one Abysspark cost the player 23 fights in a hundred.
- `RematchMark` rides `battleStart`, `battleResync` and the start snapshot, not `BattleState`: core knows nothing of it and no digest moved.
- The Champion's hall is keyed by species (`phases`), so `hallFor` hands the rule of the one who went to the one who came.

## The bells of Skyrend (2026-12-24)

- `game/windRound.ts` is pure and holds the whole judgement; the room only hands it positions it accepted. `wind-round.test.ts` flies it with a pilot over 42 routes: that is how the cosine of 0.3 came
  about. A flier who turns downwind gains speed before the turn is through, and the client's own 0.5 refused one such step, after which the flier stood in the air for good.
- That standstill was older than the bells: `validateFlight` measures a climb from the last accepted height, and the client went on climbing from its own. The client now takes the height back with the
  position (`reconcile(..., alt)`), in Ewa Utopia too.
- The wind's grace (700 ms) counts from accepted steps only, so a refused one buys nothing. Boosting all the time costs a cheat more in corrections than it wins, over all 42 and on the fastest. With 900 ms and a cosine of 0.2 it did win
  up to 1.4 s: measure both ways before widening either.
- `flightUntil` (the updraft's hold) is reused for the three seconds on the perch.

## A herd hears its own (2026-12-24, SPEC §30.3.9)

- `WildDirector.react` tells the rest of a shy or docile herd (`warn`, within `WILD.herdHearR`) when one of it takes fright: they look up at the
  same trainer and run `herdEchoMs` after each other. Before, each creature noticed for itself, and half a herd grazed on beside a trainer the
  other half ran from. No draw of the rng: every seeded stream is what it was.
- `POST /sights/:id` (`rest/routes/scenes.ts`) keeps `seen:sight:<id>`. The client says it saw one; the server only checks that there is such a
  sight and that its flag is held (the serpent waits for the title). Nothing is paid for it, so there is nothing to gain by lying.
## Fair play (2026-12-25, SPEC §30.7.5)

What holds, and where it is kept. Tests: `fair-play.test.ts` (REST), `fair-play-rooms.test.ts` (rooms, battles, seats),
`fair-play-people.test.ts` (between players), `reports.test.ts` (what an admin can do).

- **One thing at a time.** Messages that read the save, wait and then change it (`IN_TURN` in `ZoneRoom.ts`) are worked through one after the other
  per client. Across clients and routes the player's row lock decides: whoever writes a creature reads it through persist `lockOwned`, whoever
  sets a flag and gives something for it takes `players.lock` first. A creature on the market, at the Daycare or in a trade is not edited.
- **A battle fights with a copy.** The save is closed to REST from before the party is read (`BattleHost.onLoad`, presence `pending`) until the battle
  is over; `edit` in `routes/party.ts` asks again under the lock. After a turn only what the battle changed is written; `heldAfterTurn` lays a changed
  held item over what the save says. A raid reads its trainers' parties and bags when the fight starts, not when they joined, and its lobby holds them.
- **One seat a player** (`rooms/seat.ts`). Every room of every kind hears `ewa:kick`: another room, a ban, an admin, a new password. A closed seat is
  deaf at once and its reconnection is given up. A reload in another shard ends the first at once.
- **A full stack never stops anything that was won** (persist `inventory.grant`): logins, tower, cup, dream and den pay as much as fits. What a player
  claims with a button is refused instead (`InventoryOverflow`), so they can make room and claim it.
- **The market** settles each expired listing in a savepoint of its own; one that cannot be settled is cancelled and its bid paid back (`listing.void`).
- **A restart** ends battles between trainers undecided, leaves a tower run for the next visit, and pays a dream or a den as far as it came
  (`onBeforeShutdown`). A tick that throws is logged once a minute and the room goes on; a broken idle database connection is replaced.
- **A trainer whose connection is away** (`RECONNECT_S`) is still in the room: `udOf(id)` gives their `userData`, `clientOf(id)` nothing. State goes through
  `udOf`, messages through `sendTo`. A message whose loss would leave a client stuck belongs in `lastWord` too. Test: `short-drop.test.ts`, which cuts real
  sockets.
- **A save without an answer** (test: `crash.test.ts`, which cuts a transaction off before or after its commit). A battle's last turn that failed leaves
  `session.unsure`; `closeSaved` looks for the history row, which is written in the same transaction, and either ends the battle as saved or plays the turn
  again. Catches outside a battle do the same through `game/savedCatch.ts` and their audit row. A new way to win something outside a battle needs such a row
  too. The roamer's trail is read under the player's lock when it is met (`onTrail`), never from what the room remembers.
- **What villagers give** ends for the day (`NPC_GIFT_MONEY_PER_DAY` beyond what the player gave, `NPC_GIFT_CREATURES_PER_DAY`,
  `NPC_QUESTS_PER_DAY`), counted from the audit rows, so a restart changes nothing.
- **A crew** (`rooms/crew.ts`, both runs): `acted` is called for every message that is taking part, and a depth pays who `tookPart` in it. A new message
  of a run belongs in `CREW_ACTS`. The crew may send home who has been still for `CREW_IDLE_MS`; the leader anybody before the start. Test: `crew.test.ts`.
- **Money between trainers** starts with the first badge, on both sides (content `purse.ts`, one number): trades, the market, bounties. A way for money
  or an item to reach another player that is added later asks `purseOpen` too. Test: `first-badge.test.ts`.
- **Two trainers who pick each other** are paid for `PVP_PAID_PER_PAIR` battles a day (exp, rating, faction points); ranked matches always move the rating.
- **A trade shows what is given** (`tradeUpdate.creatures`), and what changes hands is what was shown: a creature changed since is shown again and both
  decide again (`offerChanged`).
- **A "no"** (`rooms/asked.ts`) holds for 30 s, doubling to 15 minutes, per direction. Somebody who is no friend leaves `STRANGER_DMS` messages and waits for
  an answer. Where somebody is, is for friends: a pending request shows neither place nor time.
- **Texts** (`chat/filter.ts`): one rule for everything another player reads. The word list is matched on a plain reading (accents, look-alikes, `1` as i,
  long letters); a word spelled with spaces counts only when every piece is one letter. `WHOLE_WORDS` sit inside harmless words and count alone. Add a
  word there with a test both ways.
- **Reports and mutes** (`chat/speech.ts`, persist `moderation`): world chat is still never stored; the last ten lines of half an hour are in memory and go into
  a report. A ban frees the camp, hands the guild on and writes "a trainer" where the name was written down; unban writes it back.
- **Money** (`pnpm --filter @ewa/server sim:money`): a week for three trainers with the game's own amounts. Run it before changing what anything pays.

## The ring anvil and the night line (2026-12-25)

- `rooms/ringForge.ts` and `rooms/nightLine.ts` hold their state in the room's memory only. A trainer who reconnects starts again; nothing they had made is lost, because only finished things are written.
- A room message without a row in `LIMITS` falls under `roomOther`, four a second. The anvil needs ten: a quick hand lost blows without a word, and only the room test showed it.

## The walk home in Vesperveil (2026-12-25)

`rooms/homeward.ts` (SPEC §30.3.17). The lantern is walked in the room's tick with the period that tick stands for, so a stall does not let somebody look round for free.

- **By `ps.angle`**, the heading the movement code keeps. In first person that is where the feet go, not where the mouse looks.
- What was heard tonight and whether the walk is still a clean one lives in `tonight`, per trainer, in memory: another shard or a restart forgets it, the walk itself is in the database.
- The test drives the keeper with a clock of its own; only the last case waits for real seconds.

## Bring the colour back (2026-12-27, SPEC §30.3.18)

No message of its own: `interact` with a `colour:` id. `judgeColour` runs on the flags and the Dex read inside the transaction, after the player's row lock, not on the room's copy, so two tabs cannot both take the Ewamon that stayed.
