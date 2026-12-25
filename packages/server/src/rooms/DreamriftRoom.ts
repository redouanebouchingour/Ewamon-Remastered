/**
 * The Dreamrift — the `dreamrift` room: one crew's run through the day's dream (`.design/dreamrift.md` §2, §4).
 *
 * Created by the lobby (rooms/dreamriftLobby.ts) with the server ticket; seats are reserved server-side only (a new
 * member's seat carries `joinAs`, admitted only while the crew gathers). The run itself is the pure `DreamRun`
 * (rooms/dreamriftRun.ts); this room is its host:
 *
 * - **State** is the ordinary protocol `ZoneState` (players, battles, raid, timeOfDay, weather, harvestState
 *   'thinning'), so the client's zone code reads it. Every member's PlayerState is in every member's StateView (a crew
 *   is at most four). The run goes out as `dreamState` (a full snapshot, per recipient) after every change.
 * - **Movement** is the zone room's contract (`input`: seq echo, `validateInput` on the current floor's heightfield,
 *   30 rejections in 10 s kick). A floor change swaps the heightfield and sets every member's PlayerState to the new
 *   floor's spawn (spread ±2 m): the client snaps on the > 4 m correction, as after a zone room's teleport.
 * - **Grass**: walking in the floor's tall grass (content `zonePlan(dreamId).grassPatches`) rolls a wild encounter from
 *   the floor's generated table, whatever `WILD_ENCOUNTERS` says (`encounterChance`, Hush Lantern halves it); never
 *   while gathering, never during the descend countdown.
 * - **interact**: `npc` + an echo id → the echo's battle (3 m; `echoBusy` while a crewmate fights it), `item` + a cache
 *   id → the cache (3 m), `warp` + the stair id → the descend request (4 m, as `dream { descend }`), `lore` → nothing.
 * - **Battles**: `BattleCoordinator.startDream` (the run's copies; nothing written); the end hands the copies back.
 * - **The Deep**: a `RaidSession` on a synthetic hotspot at the boss point (the day's boss at level 55, hp ×
 *   `2 + 1.5 × crew`), the members' copies as their parties, no catch window, no rewards; the boss beaten = cleared.
 *   A raid every fighter lost while a member still stands opens again with the boss as it was.
 * - **Seats**: a dropped socket keeps the seat 60 s (`present: false` meanwhile); a reload rejoins through
 *   POST /dreamrift/rejoin (a fresh seat; the newer socket takes over); a consented leave (or an expired seat) is out
 *   of the run. Presence: `{ roomId, zoneId: the world zone they stood in, dream: true }`.
 * - **End**: one transaction writes the run, its crew, each member's rewards (once per player per day per depth),
 *   trainer exp and the achievements' flags of a clear, and the audit `dreamrift.end`; then the final `dreamState`
 *   carries each member's `result`; the room stays DREAM_LINGER_MS, then closes.
 */
import { Room, ServerError } from '@colyseus/core';
import type { AuthContext, Client } from '@colyseus/core';
import { StateView } from '@colyseus/schema';
import { isWalkable, nearestWalkable } from '@ewa/content';
import type { EncounterTable, Heightfield, PlanEllipse, RaidHotspot, ZoneId } from '@ewa/content';
import { createRng, creatureOutsideGiant, digestBattleState } from '@ewa/core';
import type { BandKind, BattleState, Battler, CreatureInstance, Rng } from '@ewa/core';
import { BattleSummary, CLIENT_MESSAGES, CLOSE_CODES, DREAMRIFT_CREW_MAX, NPC_TRAINER_PREFIX, PlayerState, RaidState, WatchBattlerState, ZoneState, emoteLengthMs, watchField } from '@ewa/protocol';
import type { ClientMessageType, ClientPayload, DreamRefusal, DreamResult, RewardsSummary, ServerMessage } from '@ewa/protocol';
import type { RoomDeps } from '../deps';
import { createRoomMetrics } from '../metrics';
import type { RoomMetrics } from '../metrics';
import { LIMITS, allow, createLimiterState, shouldNotify, socketIp } from '../rest/rateLimit';
import type { LimitKey, RateLimiterState } from '../rest/rateLimit';
import { newCreature, persistableAfterBattle, withSyntheticId } from '../game/creatures';
import { advanceQuests } from '../game/quests';
import {
  DREAM_DEEP_SLEEPER_DAYS,
  DREAM_DEEP_SLEEPER_FLAG,
  DREAM_LUCID_FLAG,
  depthsOf,
  dreamBossHpMultiplier,
  dreamGround,
  dreamRewardFor,
  dreamTimers,
  parseDreamDev,
} from '../game/dreamrift';
import type { DreamFloorGround, DreamTestOptions } from '../game/dreamrift';
import { censor, sanitizeChat } from '../chat/filter';
import { muteText } from '../chat/speech';
import { BLOCKS_TOPIC } from '../rest/blocksTopic';
import type { BlocksPush } from '../rest/blocksTopic';
import { arenaTopic } from './arenaQueue';
import { BattleCoordinator, TERRAIN_BY_BIOME, bandsOf, progressionOnly } from './battleSession';
import type { BattleHost, BattleSession } from './battleSession';
import { DREAM_CODE_REFRESH_MS, DREAM_CODE_TTL_S, dreamCodeKey } from './dreamriftLobby';
import type { DreamMeta } from './dreamriftLobby';
import { DreamRun } from './dreamriftRun';
import type { DreamResultOf } from './dreamriftRun';
import { ENCOUNTER_GRACE_M, GRASS_RATE_PER_M, encounterChance, inTallGrass } from './encounters';
import { INTERACT_RANGE_M } from './interactables';
import { refillBudget, validateInput } from './movement';
import type { RejectReason } from './movement';
import { RAID_JOIN_RANGE_M, RaidRunner, RaidSession } from './raidSession';
import { mirrorRaidView } from './raidMirror';
import { rollWild } from './spawnDirector';
import { RoomLoop } from './timestep';
import { CREW_ACTS, CREW_WORDS, SENT_HOME_TEXT, shareText } from './crew';
import { HeldSeats, KICK_TOPIC } from './seat';
import type { KickPush, Reconnection } from './seat';

export interface DreamCreateOptions {
  /** server-only join ticket (R2) */
  readonly ticket?: string;
  readonly runId: string;
  readonly code: string;
  readonly dayKey: string;
  readonly leader: { readonly playerId: string; readonly name: string; readonly body: string };
  /** tests only (NODE_ENV=test) */
  readonly test?: DreamTestOptions;
}

export interface DreamJoinOptions {
  readonly ticket?: string;
  /** a new member's seat (the lobby's join with a code): this player may enter the gathering crew */
  readonly joinAs?: string;
}

export interface DreamAuth {
  readonly playerId: string;
  readonly username: string;
  readonly body: string;
  readonly zoneId: string;
  readonly ip: string | null;
}

export interface DreamUserData {
  readonly playerId: string;
  readonly limiter: RateLimiterState;
  /** a newer socket of the same player took the seat: this one's leave changes nothing */
  replaced: boolean;
  /** the server closed this seat (rooms/seat.ts): nothing it still sends counts */
  closed?: true;
  lastSeq: number;
  budgetMs: number;
  lastInputAt: number;
  /** the battle (or raid) id while fighting; 'pending' while a start is in flight */
  battleId: string | null;
  rejects: number[];
  /** rejections are not counted until then (a floor change: inputs still in flight from the old floor) */
  rejectGraceUntil: number;
  encounterGraceM: number;
}

export type DreamClient = Client<{ userData: DreamUserData; auth: DreamAuth }>;

export const DREAM_TICK_MS = 50;
/** a dropped socket keeps the seat this long */
export const DREAM_RECONNECT_S = 60;
/** a finished run's room stays this long (the results card), then closes */
export const DREAM_LINGER_MS = 60_000;
/** a crew that never begins closes after this long */
export const DREAM_GATHER_MS = 30 * 60_000;
/** the end transaction: tries, and the wait before the next (× the try's number) */
export const DREAM_END_ATTEMPTS = 3;
export const DREAM_END_BACKOFF_MS = 250;
/** the stair is asked for within this many metres */
export const STAIR_RANGE_M = 4;
/** the dream's light: deep in the night (cosmetic; the generated tables have no time slots) */
export const DREAM_TIME_OF_DAY = 0.9;
const MOVE_KICK = { max: 30, windowMs: 10_000 } as const;
const IDLE_MS = 250;
const EMOTE_MS = 2_000;
/** the spawn spread: one spot per crew member, ±2 m */
const SPREAD: readonly (readonly [number, number])[] = [
  [0, 0],
  [2, 0],
  [-2, 0],
  [0, 2],
];

const REFUSAL_TEXT: Readonly<Record<DreamRefusal, string>> = {
  notLeader: 'Only the crew leader can begin.',
  notReady: 'Everyone has to pick and be ready first.',
  badPicks: 'Pick one to three creatures from your party.',
  phase: 'Not now.',
  woken: 'You woke up. You can walk with them, but not fight.',
  inBattle: 'Not while someone is in a battle.',
  echoBusy: 'A crewmate is already facing that echo.',
  beaten: 'That one is done already.',
  sealed: 'The Waking Stair is still sealed.',
  tooFar: 'Too far away.',
  noRelic: 'That relic is not on offer.',
  badHolder: 'Give it to one of your creatures that can still fight.',
  notIdle: 'They are awake. You can send somebody home when they have stood still for three minutes.',
};

function roomLimitKey(type: ClientMessageType): LimitKey {
  if (type in LIMITS) return type as LimitKey;
  if (type.startsWith('raid')) return 'raid';
  return 'roomOther';
}

export class DreamriftRoom extends Room<{ state: ZoneState; metadata: DreamMeta; client: DreamClient }> {
  /** Bound by `bindDreamriftRoom(deps)`. */
  static roomDeps: RoomDeps | null = null;

  run!: DreamRun;
  battles!: BattleCoordinator;
  metrics!: RoomMetrics;
  /** the Deep's raid (null elsewhere) */
  raid: RaidRunner | null = null;
  private ground!: readonly DreamFloorGround[];
  private bossOf!: { readonly species: string; readonly level: number };
  private test: DreamTestOptions = {};
  override maxMessagesPerSecond = 400;
  private readonly held = new HeldSeats();
  private heightfield!: Heightfield;
  private grass: readonly PlanEllipse[] = [];
  private table: EncounterTable | null = null;
  private wildRng!: Rng;
  private worldRng!: Rng;
  private wildCounter = 0;
  /** player uuid → the sessionId that holds the seat */
  private readonly owner = new Map<string, string>();
  /** player uuid → its arena-topic callback */
  private readonly subs = new Map<string, (m: ServerMessage) => void>();
  /** player uuid → their party as last read (the gathering's pick view, the start) */
  private readonly parties = new Map<string, CreatureInstance[]>();
  /** player uuid → the Majin / Tenjin bands they hold (read at the start) */
  private readonly bands = new Map<string, BandKind[]>();
  /** player uuid → where they stood in the world (presence zoneId) */
  private readonly worldZone = new Map<string, string>();
  private readonly emoteSetAt = new Map<string, number>();
  /** talking to other players: per member, the ids they blocked or were blocked by (crew chat between them is hidden) */
  private readonly blockPeers = new Map<string, Set<string>>();
  private readonly onBlocksCb = (m: BlocksPush): void => this.onBlocks(m);
  private dirty = false;
  /** who stood still when the crew last heard (`idleOnes`) */
  private stillOnes = '';
  /** server IMPLEMENTATION-NOTES N1 (as ZoneRoom): tick, then its patch, in one callback on a drift-free 20 Hz timeline */
  private readonly loop = new RoomLoop(this, DREAM_TICK_MS, (dtMs) => this.tick(dtMs), null, undefined, (e) => this.deps.log.error({ err: e }, 'dream tick failed'));
  private finishing = false;
  private createdAt = 0;
  private codeRefreshedAt = 0;
  private raidSeen = '';
  private raidSerial = 0;

  protected get deps(): RoomDeps {
    const d = (this.constructor as typeof DreamriftRoom).roomDeps;
    if (d === null) throw new Error('DreamriftRoom used without bindDreamriftRoom(deps)');
    return d;
  }

  private now(): number {
    return this.deps.clock();
  }

  private get floorGround(): DreamFloorGround {
    return this.ground[this.run.floor]!;
  }

  // ─── lifecycle ──────────────────────────────────────────────────────────────

  override async onCreate(options: DreamCreateOptions): Promise<void> {
    const deps = this.deps;
    if (options?.ticket !== deps.ticket || typeof options.runId !== 'string' || typeof options.code !== 'string' || options.leader === undefined) throw new ServerError(403, 'noTicket');
    // test create options (NODE_ENV=test only), else the dev shrink of env DREAMRIFT_DEV (never in production)
    const dev = deps.env.NODE_ENV !== 'production' && deps.env.DREAMRIFT_DEV !== undefined ? parseDreamDev(deps.env.DREAMRIFT_DEV, (id) => deps.content.species(id)) : {};
    this.test = deps.env.NODE_ENV === 'test' && options.test !== undefined ? options.test : dev;
    const { day, floors } = dreamGround(options.dayKey, this.test);
    this.ground = floors;
    this.bossOf = { species: this.test.bossSpecies ?? day.boss.species, level: this.test.bossLevel ?? day.boss.level };
    const timers = dreamTimers(this.test);
    this.run = new DreamRun(
      { runId: options.runId, code: options.code, dayKey: options.dayKey, floors: floors.map((f) => f.plan), content: deps.content, descendMs: timers.descendMs, maxRunMs: timers.maxRunMs },
      options.leader,
    );
    this.createdAt = this.now();
    this.codeRefreshedAt = this.createdAt;
    // each member may hold a second (rejoin) reservation while the first socket waits out its reconnection
    this.maxClients = DREAMRIFT_CREW_MAX * 2;
    this.autoDispose = true;
    this.seatReservationTimeout = 30;
    const state = new ZoneState();
    state.timeOfDay = DREAM_TIME_OF_DAY;
    state.weather = 'none';
    this.state = state;
    this.setGround();
    await this.setMetadata(this.meta());
    this.metrics = createRoomMetrics(this.roomId, this.floorGround.zone.id, 0);
    const seed = this.test.seed ?? `dreamrift:${options.runId}`;
    const root = createRng(seed);
    this.worldRng = root;
    this.wildRng = createRng(`${seed}:wild`);
    // battles form on the current floor (its id and its biome's terrain): the coordinator reads the zone each time
    const here = (): DreamFloorGround => this.floorGround;
    const zone = {
      get id(): string {
        return here().zone.id;
      },
      get biome() {
        return here().zone.biome;
      },
    };
    this.battles = new BattleCoordinator(root.fork(), {
      repos: deps.repos,
      content: deps.content,
      clock: deps.clock,
      log: deps.log.child({ roomId: this.roomId, dream: options.runId }),
      zone,
      host: this.battleHost(),
      metrics: this.metrics,
    });
    for (const type of Object.keys(CLIENT_MESSAGES) as ClientMessageType[]) this.onMessage(type, (client: DreamClient, payload: unknown) => this.dispatch(client, type, payload));
    // anything else means nothing here (no kick: a client may flush a world message on arrival)
    this.onMessage('*', () => undefined);
    await this.presence.subscribe(BLOCKS_TOPIC, this.onBlocksCb);
    await this.presence.subscribe(KICK_TOPIC, this.onKick);
    // N1: not `clock.setInterval` on Colyseus' own patch timer (a setInterval: ~19.5 Hz, the input budget drained)
    this.loop.start();
  }

  override async onAuth(_client: Client, options: DreamJoinOptions, context: AuthContext): Promise<DreamAuth> {
    const deps = this.deps;
    const token = context.token;
    if (token === undefined || token === null || token === '') throw new ServerError(401, 'noToken');
    let claims;
    try {
      claims = deps.verifyAccess(token);
    } catch (_e) {
      throw new ServerError(401, 'badToken');
    }
    if (options?.ticket !== deps.ticket) throw new ServerError(403, 'noTicket');
    const m = this.run.member(claims.sub);
    if (m === undefined) {
      if (options.joinAs !== claims.sub) throw new ServerError(403, 'notInCrew');
      if (this.run.phase !== 'gathering') throw new ServerError(409, 'started');
      if (this.run.closedTo(claims.sub)) throw new ServerError(409, 'full');
    } else if (m.left) throw new ServerError(403, 'left');
    const row = await deps.repos.db.transaction((tx) => deps.repos.players.byId(tx, claims.sub));
    if (row === null || row.bannedAt !== null || deps.bans.isBanned(claims.sub)) throw new ServerError(401, 'banned');
    return { playerId: claims.sub, username: row.username, body: row.body, zoneId: row.zoneId, ip: socketIp(context) || null };
  }

  override async onJoin(client: DreamClient, _options: DreamJoinOptions, auth: DreamAuth): Promise<void> {
    const deps = this.deps;
    const { playerId } = auth;
    if (this.run.member(playerId) === undefined) {
      const r = this.run.join({ playerId, name: auth.username, body: auth.body });
      if (r === 'full' || r === 'started') throw new ServerError(409, r);
    }
    // present at once: a `begin` racing this join waits for the newcomer (notReady) instead of dropping them
    this.run.setPresent(playerId, true);
    // counted now, so every leave (the race below included) has its enter
    if (auth.ip !== null) deps.presenceStore.ipEnter(auth.ip);
    // a second socket of the same player (a reload's rejoin) takes the seat over
    for (const other of this.clients) {
      if (other === client || other.userData?.playerId !== playerId) continue;
      other.userData.replaced = true;
      try {
        other.leave(CLOSE_CODES.replaced);
      } catch (_e) {
        // a socket waiting out its reconnection has nothing to close
      }
    }
    this.owner.set(playerId, client.sessionId);
    const now = this.now();
    client.userData = {
      playerId,
      limiter: createLimiterState(),
      replaced: false,
      lastSeq: 0,
      budgetMs: 0,
      lastInputAt: now,
      battleId: this.battles.ofPlayer(playerId)?.id ?? (this.raid?.fighting(playerId) === true ? this.raid.id : null),
      rejects: [],
      rejectGraceUntil: now + 2_000,
      encounterGraceM: ENCOUNTER_GRACE_M,
    };
    // presence: this room, `dream`, and the world zone the player stood in (where they return afterwards)
    const prev = await deps.presenceMirror.lookup(playerId);
    // dropped from the crew while this join awaited (it left, or the run began without it): no avatar, no presence
    if (this.run.member(playerId) === undefined || this.run.member(playerId)!.left) {
      client.userData.replaced = true;
      if (this.owner.get(playerId) === client.sessionId) this.owner.delete(playerId);
      client.leave(CLOSE_CODES.consented);
      return;
    }
    const zoneId = this.worldZone.get(playerId) ?? (prev !== null && prev.dream !== true && prev.arena !== true ? prev.zoneId : auth.zoneId);
    this.worldZone.set(playerId, zoneId);
    const before = deps.presenceMirror.enter(playerId, { roomId: this.roomId, zoneId: zoneId as ZoneId, shard: 0, battleId: client.userData.battleId, tradeId: null, since: now, dream: true });
    // one seat a player: a tab left behind in the world goes (its battle too)
    if (before !== null) void this.presence.publish(KICK_TOPIC, { playerId, exceptRoomId: this.roomId } satisfies KickPush);
    this.subscribePlayer(playerId);
    if (!this.blockPeers.has(playerId)) void this.loadBlockPeers(playerId);

    // the avatar: kept on a rejoin (a new client counts input seqs from 1), else at the floor's spawn
    let ps = this.state.players.get(playerId);
    if (ps === undefined) {
      ps = new PlayerState();
      ps.id = playerId;
      ps.name = auth.username;
      ps.body = auth.body;
      const at = this.spawnSpot(this.run.crew.findIndex((m) => m.playerId === playerId));
      ps.x = at.x;
      ps.z = at.z;
      ps.angle = 0;
      this.state.players.set(playerId, ps);
      for (const c of this.clients) if (c !== client && c.view !== undefined) c.view.add(ps);
    } else {
      ps.seq = 0;
    }
    client.view = new StateView();
    this.state.players.forEach((p) => client.view!.add(p));
    this.run.setPresent(playerId, true);
    if (!this.parties.has(playerId)) await this.loadParty(playerId).catch((e: unknown) => deps.log.warn({ err: e, playerId }, 'dream party read failed'));
    this.setLead(playerId);
    await this.setMetadata(this.meta());
    this.broadcastState();
    this.resyncFor(client);
    // and once more on the next tick: a message sent during the join may reach the client before it listens
    this.dirty = true;
    // verified speedruns: time in a dream is time played
    await deps.repos.db.transaction((tx) => deps.repos.runs.start(tx, playerId, new Date(now))).catch((e: unknown) => deps.log.error({ err: e, playerId }, 'play clock start failed'));
  }

  override onDrop(client: DreamClient, code?: number): void {
    const ud = client.userData;
    if (ud === undefined || ud.replaced || ud.closed === true || code === CLOSE_CODES.replaced || code === CLOSE_CODES.consented || code === CLOSE_CODES.kicked) return;
    if (this.run.phase === 'ended') return;
    this.run.setPresent(ud.playerId, false);
    this.dirty = true;
    const kept = this.allowReconnection(client, DREAM_RECONNECT_S);
    kept.catch(() => undefined);
    this.held.keep(ud.playerId, kept as unknown as Reconnection);
  }

  override onReconnect(client: DreamClient): void {
    const ud = client.userData;
    if (ud === undefined) return;
    // a rejoin took the seat while this socket was away: it may not act beside the new one
    if (ud.replaced || this.owner.get(ud.playerId) !== client.sessionId) {
      ud.replaced = true;
      client.leave(CLOSE_CODES.replaced);
      return;
    }
    // dropped from the crew while away (the run began without them): nothing to come back to
    if (this.run.member(ud.playerId) === undefined) {
      client.leave(CLOSE_CODES.consented);
      return;
    }
    this.run.setPresent(ud.playerId, true);
    // a battle or the raid may have begun, or ended, while they were away
    ud.battleId = this.battles.ofPlayer(ud.playerId)?.id ?? (this.raid?.fighting(ud.playerId) === true ? this.raid.id : null);
    this.dirty = true;
    this.resyncFor(client);
    const end = this.lastEnd.get(ud.playerId);
    if (ud.battleId === null && end !== undefined) this.sendMsg(client, end);
  }

  override async onLeave(client: DreamClient, _code?: number): Promise<void> {
    const ud = client.userData;
    if (ud === undefined) return;
    const deps = this.deps;
    if (client.auth?.ip != null) deps.presenceStore.ipLeave(client.auth.ip);
    if (ud.replaced || this.owner.get(ud.playerId) !== client.sessionId) {
      client.view?.dispose();
      return;
    }
    const playerId = ud.playerId;
    this.owner.delete(playerId);
    await this.battles.forfeitIfActive(playerId, 'disconnect').catch((e: unknown) => deps.log.error({ err: e }, 'dream forfeit failed'));
    if (this.raid?.isParticipant(playerId) === true) this.raid.leave(playerId);
    const now = this.now();
    const ended = this.run.leave(playerId, now);
    const ps = this.state.players.get(playerId);
    if (ps !== undefined) {
      for (const c of this.clients) if (c !== client) c.view?.remove(ps);
      this.state.players.delete(playerId);
    }
    client.view?.dispose();
    this.emoteSetAt.delete(playerId);
    deps.presenceMirror.leave(playerId, this.roomId);
    this.unsubscribePlayer(playerId);
    await deps.repos.db.transaction((tx) => deps.repos.runs.stop(tx, playerId, new Date(now))).catch((e: unknown) => deps.log.error({ err: e, playerId }, 'play clock stop failed'));
    this.dirty = true;
    if (this.run.phase === 'gathering') {
      void this.setMetadata(this.meta());
      if (this.run.crew.length === 0) {
        void this.dropCode().catch(() => undefined);
        this.disconnect().catch(() => undefined);
      }
      return;
    }
    void this.setMetadata(this.meta());
    // awaited: the last member's leave disposes the room after this returns, and the run must be written first
    if (ended) await this.finishRun();
  }

  /** A ban, an admin's kick, a new password, or the same player in another room (rooms/seat.ts). */
  private readonly onKick = (m: KickPush): void => {
    if (m.exceptRoomId === this.roomId) return;
    const c = this.clientOf(m.playerId);
    if (c?.userData === undefined) {
      this.held.drop(m.playerId);
      return;
    }
    c.userData.closed = true;
    this.sendMsg(c, m.notice !== undefined ? { type: 'toast', level: 'warn', text: m.notice } : { type: 'error', code: 'busy', detail: 'replaced' });
    c.leave(m.notice !== undefined ? CLOSE_CODES.kicked : CLOSE_CODES.replaced);
  };

  /** A restart ends the dream where it stands: every depth reached is paid before the doors close. */
  override onBeforeShutdown(): void {
    const live = this.run !== undefined && this.run.phase !== 'gathering' && this.run.phase !== 'ended';
    if (live) this.run.end('faded', this.now());
    void (live ? this.finishRun() : Promise.resolve()).finally(() => super.onBeforeShutdown());
  }

  override onDispose(): void {
    this.loop.stop();
    void this.presence.unsubscribe(KICK_TOPIC, this.onKick);
    this.battles?.dispose();
    this.raid?.close(this.now());
    this.raid = null;
    for (const id of [...this.subs.keys()]) this.unsubscribePlayer(id);
    this.presence.unsubscribe(BLOCKS_TOPIC, this.onBlocksCb);
    if (this.run !== undefined) void this.dropCode().catch(() => undefined);
  }

  // ─── helpers ────────────────────────────────────────────────────────────────

  private meta(): DreamMeta {
    const leader = this.run.member(this.run.leaderId);
    return {
      runId: this.run.runId,
      code: this.run.code,
      dayKey: this.run.dayKey,
      phase: this.run.phase,
      crew: this.run.crew.length,
      members: this.run.crew.filter((m) => !m.left).map((m) => m.playerId),
      leaderName: leader?.name ?? '',
      zoneId: this.run.plan.zoneId,
    };
  }

  /** The current floor's ground: heightfield, grass, table, harvest state. */
  private setGround(): void {
    const g = this.floorGround;
    this.heightfield = g.heightfield;
    this.grass = g.grass;
    this.table = g.table;
    this.state.harvestState = g.zone.harvestState;
  }

  /** Crew member `i`'s spot at the floor's spawn (±2 m, snapped to walkable ground). */
  private spawnSpot(i: number): { readonly x: number; readonly z: number } {
    const s = this.floorGround.zone.spawn;
    const [dx, dz] = SPREAD[Math.max(0, i) % SPREAD.length]!;
    const x = s.x + dx;
    const z = s.z + dz;
    if (isWalkable(this.heightfield, x, z)) return { x, z };
    const snapped = nearestWalkable(this.heightfield, x, z, 8) ?? nearestWalkable(this.heightfield, s.x, s.z, 8);
    return snapped === null ? { x: s.x, z: s.z } : { x: snapped[0], z: snapped[1] };
  }

  private async loadParty(playerId: string): Promise<CreatureInstance[]> {
    const deps = this.deps;
    const party = await deps.repos.db.transaction((tx) => deps.repos.creatures.party(tx, playerId));
    this.parties.set(playerId, party);
    return party;
  }

  /** Followers: the first standing copy (after the start) or the party lead walks behind the player. */
  private setLead(playerId: string): void {
    const ps = this.state.players.get(playerId);
    if (ps === undefined) return;
    const m = this.run.member(playerId);
    const lead = this.run.phase === 'gathering' ? (this.parties.get(playerId)?.find((c) => c.hp > 0) ?? null) : (m?.copies.find((c) => c.hp > 0) ?? null);
    const species = lead?.speciesId ?? '';
    if (ps.lead !== species) ps.lead = species;
  }

  private sendMsg(client: DreamClient, msg: ServerMessage): void {
    this.metrics.msgsOut += 1;
    client.send(msg.type as never, msg as never);
  }

  private clientOf(playerId: string): DreamClient | undefined {
    const sid = this.owner.get(playerId);
    if (sid === undefined) return undefined;
    const c = this.clients.getById(sid);
    return c !== undefined && c.userData !== undefined && !c.userData.replaced ? c : undefined;
  }

  /** The end of each member's last battle here, for whoever was away when it came (a client that heard it lets it pass). */
  private readonly lastEnd = new Map<string, ServerMessage>();

  private sendTo(playerId: string, msg: ServerMessage): void {
    if (msg.type === 'battleEnd' && msg.battleId !== this.raid?.id) this.lastEnd.set(playerId, msg);
    const c = this.clientOf(playerId);
    if (c !== undefined) this.sendMsg(c, msg);
  }

  /** `dreamState` to every member here (their own `result`). */
  private broadcastState(): void {
    this.dirty = false;
    const now = this.now();
    for (const m of this.run.crew) this.sendTo(m.playerId, this.run.toView(m.playerId, now, this.parties));
  }

  /** A (re)joined client: its live battle, or its raid battle. */
  private resyncFor(client: DreamClient): void {
    const ud = client.userData;
    if (ud === undefined) return;
    this.sendMsg(client, this.run.toView(ud.playerId, this.now(), this.parties));
    const live = this.battles.ofPlayer(ud.playerId);
    if (live !== null) {
      const r = this.battles.resync(ud.playerId, live.id);
      if (r !== null) this.sendMsg(client, r);
      return;
    }
    if (this.raid !== null && this.raid.fighting(ud.playerId)) {
      const st = this.raid.session.viewFor(ud.playerId);
      if (st !== null) this.sendMsg(client, { type: 'battleResync', battleId: this.raid.id, state: st, stateDigest: digestOf(st) });
    }
  }

  private subscribePlayer(playerId: string): void {
    if (this.subs.has(playerId)) return;
    const cb = (m: ServerMessage): void => this.sendTo(playerId, m);
    this.subs.set(playerId, cb);
    void this.presence.subscribe(arenaTopic(playerId), cb);
  }

  private unsubscribePlayer(playerId: string): void {
    const cb = this.subs.get(playerId);
    if (cb === undefined) return;
    this.subs.delete(playerId);
    this.presence.unsubscribe(arenaTopic(playerId), cb);
  }

  /** A refusal: a toast and `error { notAllowed, detail }`. */
  private refuse(client: DreamClient, refusal: DreamRefusal): void {
    this.sendMsg(client, { type: 'toast', level: 'warn', text: REFUSAL_TEXT[refusal] });
    this.sendMsg(client, { type: 'error', code: 'notAllowed', detail: refusal });
  }

  /** The crew sent somebody home: the seat is deaf at once, and they wake where they stood in the world. */
  private closeSeat(playerId: string, text: string): void {
    const c = this.clientOf(playerId);
    if (c?.userData === undefined) {
      this.held.drop(playerId);
      return;
    }
    c.userData.closed = true;
    this.sendMsg(c, { type: 'toast', level: 'info', text });
    c.leave(CLOSE_CODES.consented);
  }

  private answer(client: DreamClient, r: DreamResultOf): boolean {
    if (!r.ok) {
      this.refuse(client, r.refusal);
      return false;
    }
    this.dirty = true;
    return true;
  }

  // ─── messages ───────────────────────────────────────────────────────────────

  private dispatch(client: DreamClient, type: ClientMessageType, payload: unknown): void {
    const ud = client.userData;
    if (ud === undefined || ud.replaced || ud.closed === true) return;
    this.metrics.msgsIn += 1;
    const now = this.now();
    const key = roomLimitKey(type);
    if (!allow(ud.limiter, key, now)) {
      if (shouldNotify(ud.limiter, key, now)) this.sendMsg(client, { type: 'error', code: 'rateLimited', detail: type });
      return;
    }
    const parsed = CLIENT_MESSAGES[type].safeParse(payload);
    if (!parsed.success) {
      this.sendMsg(client, { type: 'error', code: 'invalidPayload', detail: type });
      return;
    }
    const data = parsed.data as never;
    if (CREW_ACTS.has(type)) this.run.acted(ud.playerId, now);
    else if (CREW_WORDS.has(type)) this.run.acted(ud.playerId, now, false);
    const run = (): void | Promise<void> => {
      switch (type) {
        case 'input':
          return this.onInput(client, data);
        case 'emote':
          return this.onEmote(client, data);
        case 'chat':
          return this.onChat(client, data);
        case 'interact':
          return this.onInteract(client, data);
        case 'battleAction': {
          const m = data as ClientPayload<'battleAction'>;
          const err = this.battles.action(ud.playerId, m.battleId, m.turn, m.action, m.pos);
          if (err !== null) this.sendMsg(client, { type: 'error', code: err.code, detail: err.detail });
          return;
        }
        case 'battleResync': {
          const m = data as ClientPayload<'battleResync'>;
          const msg = this.battles.resync(ud.playerId, m.battleId);
          if (msg !== null) return this.sendMsg(client, msg);
          if (this.raid !== null && m.battleId === this.raid.id) {
            const st = this.raid.session.viewFor(ud.playerId);
            if (st !== null) return this.sendMsg(client, { type: 'battleResync', battleId: this.raid.id, state: st, stateDigest: digestOf(st) });
          }
          return this.sendMsg(client, { type: 'error', code: 'notFound', detail: null });
        }
        case 'dream':
          return this.onDream(client, data);
        case 'raidJoin':
        case 'raidReady':
        case 'raidAction':
        case 'raidCatch':
        case 'raidLeave':
          return this.onRaidMessage(client, type, data);
        default:
          // the world's other messages (trades, challenges, fishing, fast travel, handovers…) mean nothing in a dream
          return;
      }
    };
    try {
      const r = run();
      if (r instanceof Promise) {
        r.catch((e: unknown) => {
          this.deps.log.error({ err: e, type }, 'dream message handler failed');
          if (client.userData !== undefined) this.sendMsg(client, { type: 'error', code: 'internal', detail: null });
        });
      }
    } catch (e) {
      this.deps.log.error({ err: e, type }, 'dream message handler failed');
      this.sendMsg(client, { type: 'error', code: 'internal', detail: null });
    }
  }

  /** The zone room's movement contract on the current floor's heightfield. */
  private onInput(client: DreamClient, input: ClientPayload<'input'>): void {
    const ud = client.userData!;
    const ps = this.state.players.get(ud.playerId);
    if (ps === undefined) return;
    const verdict = validateInput({ x: ps.x, z: ps.z, lastSeq: ud.lastSeq, budgetMs: ud.budgetMs, inBattle: ud.battleId !== null }, input, this.heightfield);
    ud.budgetMs = verdict.budgetMs;
    const now = this.now();
    if (verdict.ok) {
      const dist = Math.hypot(verdict.x - ps.x, verdict.z - ps.z);
      ps.x = verdict.x;
      ps.z = verdict.z;
      ps.angle = verdict.angle;
      ps.running = verdict.running;
      if (ps.biking !== verdict.bike) ps.biking = verdict.bike;
      ps.moving = dist > 0.001;
      ps.seq = input.seq;
      ud.lastSeq = input.seq;
      ud.lastInputAt = now;
      if (dist > 0.01) this.run.acted(ud.playerId, now);
      this.grassStep(client, ud, ps, dist);
      return;
    }
    const reason: RejectReason = verdict.reason;
    if (reason === 'staleSeq') return;
    // the "ack with authoritative pose": seq echoed against the unchanged x/z
    ps.seq = input.seq;
    ud.lastSeq = input.seq;
    ps.moving = false;
    if ((reason === 'speed' || reason === 'unwalkable' || reason === 'bounds') && now >= ud.rejectGraceUntil) {
      ud.rejects = ud.rejects.filter((t) => now - t < MOVE_KICK.windowMs);
      ud.rejects.push(now);
      if (ud.rejects.length >= MOVE_KICK.max) {
        this.deps.log.warn({ playerId: ud.playerId, reason }, 'dream client kicked');
        client.leave(CLOSE_CODES.kicked);
      }
    }
  }

  private onEmote(client: DreamClient, m: ClientPayload<'emote'>): void {
    const ps = this.state.players.get(client.userData!.playerId);
    if (ps === undefined) return;
    ps.emote = m.emote;
    this.emoteSetAt.set(ps.id, this.now());
  }

  /** Crew chat, moderated as the zone's (sanitise → censor); a block in either direction hides it between the two. */
  private onChat(client: DreamClient, m: ClientPayload<'chat'>): void {
    const ps = this.state.players.get(client.userData!.playerId);
    if (ps === undefined) return;
    const clean = sanitizeChat(m.text);
    if (clean === null) return;
    const muted = this.deps.mutes.mutedUntil(ps.id);
    if (muted !== null) return this.sendMsg(client, { type: 'toast', level: 'warn', text: muteText(muted, this.now()) });
    this.deps.recentChat.said(ps.id, clean);
    const msg: ServerMessage = { type: 'chat', id: ps.id, name: ps.name, text: censor(clean) };
    for (const mem of this.run.crew) if (!this.blockedBetween(ps.id, mem.playerId)) this.sendTo(mem.playerId, msg);
  }

  private async loadBlockPeers(playerId: string): Promise<void> {
    try {
      const ids = await this.deps.repos.db.transaction((tx) => this.deps.repos.social.blockPeers(tx, playerId));
      this.blockPeers.set(playerId, new Set(ids));
    } catch (e) {
      this.deps.log.warn({ err: e, playerId }, 'block list load failed');
    }
  }

  private onBlocks(m: BlocksPush): void {
    for (const [a, b] of [[m.blockerId, m.blockedId], [m.blockedId, m.blockerId]] as const) {
      const set = this.blockPeers.get(a);
      if (set === undefined) continue;
      if (m.on) set.add(b);
      else set.delete(b);
    }
  }

  private blockedBetween(a: string, b: string): boolean {
    return this.blockPeers.get(a)?.has(b) === true || this.blockPeers.get(b)?.has(a) === true;
  }

  /** Walking in the floor's tall grass rolls a wild encounter (Hush Lantern halves the rate). */
  private grassStep(client: DreamClient, ud: DreamUserData, ps: PlayerState, dist: number): void {
    if (dist <= 0 || this.table === null || this.run.phase !== 'floor' || ud.battleId !== null) return;
    if (!this.run.canFight(ud.playerId).ok) return;
    if (!inTallGrass(this.grass, ps.x, ps.z)) return;
    if (ud.encounterGraceM > 0) {
      ud.encounterGraceM -= dist;
      return;
    }
    const rate = (this.test.encounterRate ?? GRASS_RATE_PER_M) * (this.run.hasRelic(ud.playerId, 'dream_hush_lantern') ? 0.5 : 1);
    if (this.wildRng.next() >= encounterChance(dist, rate)) return;
    this.wildCounter += 1;
    const id = `${this.floorGround.zone.id}:wild:${this.wildCounter}`;
    const rec = rollWild(this.table, 'land', this.wildRng, this.deps.content, this.state.timeOfDay, { x: ps.x, z: ps.z }, id, this.now());
    if (rec === null) return;
    ud.encounterGraceM = ENCOUNTER_GRACE_M;
    const creature = withSyntheticId(newCreature(this.deps.content, rec.speciesId, rec.level, { ability: rec.ability, isAlpha: rec.isAlpha }), `wild:${id}`);
    this.startBattle(client, { kind: 'grass', creature });
  }

  private startBattle(client: DreamClient, foe: Parameters<BattleCoordinator['startDream']>[2]): boolean {
    const ud = client.userData!;
    const ps = this.state.players.get(ud.playerId);
    if (ps === undefined) return false;
    const res = this.battles.startDream({ playerId: ud.playerId, sessionId: client.sessionId }, this.run.partyOf(ud.playerId), foe, {
      runId: this.run.runId,
      bands: this.bands.get(ud.playerId) ?? [],
      at: { x: ps.x, z: ps.z },
    });
    if (!res.ok) {
      this.sendMsg(client, { type: 'error', code: res.code, detail: res.detail });
      return false;
    }
    return true;
  }

  private near(ps: PlayerState, x: number, z: number, range: number): boolean {
    return Math.hypot(ps.x - x, ps.z - z) <= range;
  }

  private onInteract(client: DreamClient, m: ClientPayload<'interact'>): void {
    const ud = client.userData!;
    const ps = this.state.players.get(ud.playerId);
    if (ps === undefined) return;
    const g = this.floorGround;
    if (m.kind === 'lore') return;
    if (m.kind === 'npc') {
      const echo = g.echoes.find((t) => t.id === m.targetId);
      if (echo === undefined) return this.sendMsg(client, { type: 'error', code: 'notFound', detail: null });
      if (!this.near(ps, echo.x, echo.z, INTERACT_RANGE_M)) return this.refuse(client, 'tooFar');
      if (ud.battleId !== null) return this.refuse(client, 'inBattle');
      if (!this.answer(client, this.run.claimEcho(ud.playerId, echo.id))) return;
      if (!this.startBattle(client, { kind: 'echo', echoId: echo.id, trainer: echo })) {
        this.run.releaseEcho(echo.id);
        this.dirty = true;
      }
      return;
    }
    if (m.kind === 'item') {
      const item = g.zone.items.find((i) => i.id === m.targetId);
      if (item === undefined || !this.run.isCache(item.id)) return this.sendMsg(client, { type: 'error', code: 'notFound', detail: null });
      if (!this.near(ps, item.x, item.z, INTERACT_RANGE_M)) return this.refuse(client, 'tooFar');
      // a raid participant's copies are in the raid: no cache for them until it is over
      if (ud.battleId !== null || this.raid?.isParticipant(ud.playerId) === true) return this.refuse(client, 'inBattle');
      if (this.answer(client, this.run.takeCache(ud.playerId, item.id))) {
        for (const mem of this.run.crew) this.setLead(mem.playerId);
      }
      return;
    }
    if (m.kind === 'warp') {
      if (g.stair === null || m.targetId !== g.stair.id) return this.sendMsg(client, { type: 'error', code: 'notFound', detail: null });
      return this.requestDescend(client);
    }
    this.sendMsg(client, { type: 'error', code: 'notFound', detail: null });
  }

  private requestDescend(client: DreamClient): void {
    const ud = client.userData!;
    const ps = this.state.players.get(ud.playerId);
    const stair = this.floorGround.stair;
    if (ps === undefined) return;
    if (stair === null) return this.refuse(client, 'phase');
    if (!this.near(ps, stair.x, stair.z, STAIR_RANGE_M)) return this.refuse(client, 'tooFar');
    this.answer(client, this.run.requestDescend(ud.playerId, this.now()));
  }

  private async onDream(client: DreamClient, m: ClientPayload<'dream'>): Promise<void> {
    const ud = client.userData!;
    const playerId = ud.playerId;
    switch (m.action) {
      case 'pick': {
        if (this.run.phase !== 'gathering') return this.refuse(client, 'phase');
        const party = await this.loadParty(playerId);
        if (this.answer(client, this.run.pick(playerId, m.picks, party))) this.setLead(playerId);
        return;
      }
      case 'ready':
        this.answer(client, this.run.ready(playerId, m.ready));
        return;
      case 'begin':
        return this.begin(client);
      case 'sendHome': {
        const gathering = this.run.phase === 'gathering';
        if (this.answer(client, this.run.sendHome(playerId, m.playerId, this.now()))) this.closeSeat(m.playerId, SENT_HOME_TEXT[gathering ? 'gathering' : 'run']);
        return;
      }
      case 'relic':
        this.answer(client, this.run.chooseRelic(playerId, m.relicId, m.holderId));
        return;
      case 'descend':
        return this.requestDescend(client);
    }
  }

  /** The leader begins: every present member's party and bands are read once; the copies are made. */
  private async begin(client: DreamClient): Promise<void> {
    const deps = this.deps;
    const playerId = client.userData!.playerId;
    if (this.run.phase !== 'gathering') return this.refuse(client, 'phase');
    if (playerId !== this.run.leaderId) return this.refuse(client, 'notLeader');
    const ids = this.run.crew.filter((m) => m.present).map((m) => m.playerId);
    const read = await deps.repos.db.transaction(async (tx) => {
      const out = new Map<string, { party: CreatureInstance[]; inventory: Record<string, number> }>();
      for (const id of [...ids].sort()) out.set(id, { party: await deps.repos.creatures.party(tx, id), inventory: await deps.repos.inventory.all(tx, id) });
      return out;
    });
    if (this.run.phase !== 'gathering') return this.refuse(client, 'phase');
    const parties = new Map([...read].map(([id, r]) => [id, r.party]));
    if (!this.answer(client, this.run.begin(playerId, parties, this.now()))) return;
    for (const [id, r] of read) {
      this.parties.set(id, r.party);
      this.bands.set(id, bandsOf(r.inventory));
    }
    // members dropped from the crew at the start (away from the room) lose their avatar here
    this.state.players.forEach((ps, id) => {
      if (this.run.member(id) !== undefined) return;
      for (const c of this.clients) c.view?.remove(ps);
      this.state.players.delete(id);
    });
    for (const m of this.run.crew) this.setLead(m.playerId);
    // the code keeps resolving until its TTL runs out (no refresh now): a late joiner hears `started`, then `noCode`
    await this.setMetadata(this.meta());
    this.broadcastState();
  }

  /** Drops the crew code when it still names this room (a later crew may have taken the letters after it expired). */
  private async dropCode(): Promise<void> {
    const key = dreamCodeKey(this.run.code);
    if ((await this.presence.get(key)) === this.roomId) await this.presence.del(key);
  }

  // ─── battles ────────────────────────────────────────────────────────────────

  private battleHost(): BattleHost {
    return {
      send: (playerId, msg) => this.sendTo(playerId, msg),
      onStart: (session) => this.onBattleStart(session),
      onEnd: (session, outcome) => this.onBattleEnd(session, outcome),
      onProgress: () => undefined,
    };
  }

  private onBattleStart(session: BattleSession): void {
    const summary = new BattleSummary();
    summary.id = session.id;
    summary.format = session.format;
    summary.turn = session.state.turn;
    summary.x = session.x;
    summary.z = session.z;
    for (const seat of session.seats) {
      if (seat.playerId === null) continue;
      summary.participants.push(seat.playerId);
      const ps = this.state.players.get(seat.playerId);
      if (ps !== undefined) {
        ps.inBattle = true;
        ps.moving = false;
      }
      const c = this.clientOf(seat.playerId);
      if (c?.userData !== undefined) c.userData.battleId = session.id;
      this.deps.presenceMirror.setBattle(seat.playerId, session.id);
      this.run.setInBattle(seat.playerId, true);
    }
    for (const side of [0, 1] as const) {
      const core = session.state.sides[side];
      const seat = session.seats[side];
      summary.trainers.push(seat.playerId !== null ? (this.state.players.get(seat.playerId)?.name ?? '') : core.kind === 'npc' && core.trainerId !== null ? `${NPC_TRAINER_PREFIX}${core.trainerId}` : '');
    }
    const lead = session.seats[0].playerId === null ? undefined : this.state.players.get(session.seats[0].playerId);
    summary.angle = lead?.angle ?? 0;
    writeWatchField(summary, session.state, this.deps.content);
    this.state.battles.set(session.id, summary);
    this.dirty = true;
  }

  private onBattleEnd(session: BattleSession, outcome: Parameters<BattleHost['onEnd']>[1]): void {
    this.state.battles.delete(session.id);
    const now = this.now();
    for (const seat of session.seats) {
      if (seat.playerId === null) continue;
      const pid = seat.playerId;
      const ps = this.state.players.get(pid);
      if (ps !== undefined) ps.inBattle = false;
      const c = this.clientOf(pid);
      if (c?.userData !== undefined) {
        if (c.userData.battleId === session.id || c.userData.battleId === 'pending') c.userData.battleId = null;
        c.userData.encounterGraceM = Math.max(c.userData.encounterGraceM, ENCOUNTER_GRACE_M);
      }
      if (this.deps.presenceStore.battleOf(pid) === session.id) this.deps.presenceMirror.setBattle(pid, null);
      // the copies as the battle left them; a fault or a leave counts as not won (the echo is open again)
      const after = session.state.sides[seat.side].party.map((b) => persistableAfterBattle(b.creature));
      const won = outcome !== 'void' && outcome !== 'playerLeft' && outcome.winner === seat.side;
      const ended = this.run.endBattle(pid, after, won, session.dream?.echoId ?? null, now);
      this.setLead(pid);
      if (ended) void this.finishRun();
    }
    for (const m of this.run.crew) this.setLead(m.playerId);
    this.dirty = true;
  }

  // ─── the Deep's raid ────────────────────────────────────────────────────────

  /** Opens the Deep's raid (again, with the boss as a lost raid left it, when `carry` is given). */
  private openRaid(now: number, carry: Battler | null): void {
    const g = this.floorGround;
    // the boss grows with the members who can still fight it (a woken member only watches)
    const crew = this.run.crew.filter((m) => this.run.living(m)).length;
    const hotspot: RaidHotspot = {
      id: `dream:${this.run.runId}`,
      zoneId: g.zone.id,
      x: g.bossPoint.x,
      z: g.bossPoint.z,
      boss: { species: this.bossOf.species, level: this.bossOf.level, hpMultiplier: this.test.bossHpMultiplier ?? dreamBossHpMultiplier(crew) },
      minBadges: 0,
      window: { utcHour: 0, minutes: 0 },
    };
    this.raidSerial += 1;
    const session = new RaidSession(hotspot, this.worldRng.fork(), this.deps.content, now, TERRAIN_BY_BIOME[g.zone.biome], undefined, { catchWindow: false, lateJoin: true, lobbyFromFirstJoin: true });
    if (carry !== null) session.bossBattler = carry;
    this.raid = new RaidRunner(session, {
      repos: this.deps.repos,
      content: this.deps.content,
      clock: this.deps.clock,
      log: this.deps.log.child({ roomId: this.roomId, dream: this.run.runId, raidId: session.id }),
      zone: g.zone,
      noRewards: true,
      // the fight waits for the crew: every standing member here joins and readies (or the lobby timer runs out)
      awaiting: () => this.run.crew.filter((m) => m.present && this.run.living(m)).map((m) => m.playerId),
      host: {
        send: (playerId, msg) => this.sendTo(playerId, msg),
        setFighting: (playerId, raidId) => this.setRaidFighting(playerId, raidId),
        onInventory: () => undefined,
      },
    });
    this.state.raid = new RaidState();
    this.raidSeen = '';
    this.mirrorRaid(now);
  }

  private setRaidFighting(playerId: string, raidId: string | null): void {
    const c = this.clientOf(playerId);
    const ps = this.state.players.get(playerId);
    if (raidId !== null) {
      if (c?.userData !== undefined && c.userData.battleId === null) c.userData.battleId = raidId;
      if (ps !== undefined) {
        ps.inBattle = true;
        ps.moving = false;
      }
      this.deps.presenceMirror.setBattle(playerId, raidId);
      this.run.setInBattle(playerId, true);
    } else {
      const current = this.raid?.id;
      if (c?.userData !== undefined && c.userData.battleId === current) c.userData.battleId = null;
      if (ps !== undefined && this.battles.ofPlayer(playerId) === null) ps.inBattle = false;
      if (this.deps.presenceStore.battleOf(playerId) === current) this.deps.presenceMirror.setBattle(playerId, null);
      this.run.setInBattle(playerId, false);
    }
    this.dirty = true;
  }

  private mirrorRaid(now: number): void {
    const raid = this.raid;
    const rs = this.state.raid;
    if (raid === null || rs === null) return;
    mirrorRaidView(rs, raid.session.toState(now), (pid) => this.state.players.get(pid)?.name);
  }

  private async onRaidMessage(client: DreamClient, type: ClientMessageType, data: unknown): Promise<void> {
    const ud = client.userData!;
    const raid = this.raid;
    const m = data as { raidId: string };
    const reply = (e: { readonly code: 'notFound' | 'notAllowed' | 'busy' | 'internal'; readonly detail: string | null } | null): void => {
      if (e !== null) this.sendMsg(client, { type: 'error', code: e.code, detail: e.detail });
    };
    if (raid === null || m.raidId !== raid.id) return reply({ code: 'notFound', detail: null });
    switch (type) {
      case 'raidJoin': {
        const ps = this.state.players.get(ud.playerId);
        if (ps === undefined) return;
        if (ud.battleId !== null) return reply({ code: 'busy', detail: 'inBattle' });
        const member = this.run.member(ud.playerId);
        if (member === undefined || !this.run.living(member) || this.run.phase !== 'deep') return reply({ code: 'notAllowed', detail: 'woken' });
        const h = raid.session.hotspot;
        if (Math.hypot(ps.x - h.x, ps.z - h.z) > RAID_JOIN_RANGE_M) return reply({ code: 'notAllowed', detail: 'tooFar' });
        const err = raid.joinWith(ud.playerId, this.run.partyOf(ud.playerId), this.now());
        if (err === null) {
          this.sendMsg(client, { type: 'toast', level: 'success', text: 'You joined the fight against the dream' });
          this.dirty = true;
        }
        return reply(err);
      }
      case 'raidReady':
        return reply(raid.ready(ud.playerId));
      case 'raidAction': {
        const a = data as ClientPayload<'raidAction'>;
        return reply(raid.action(ud.playerId, a.round, a.action));
      }
      case 'raidCatch':
        // nothing in a dream can be caught
        return reply({ code: 'notAllowed', detail: 'cannotCatch' });
      case 'raidLeave':
        if (!raid.isParticipant(ud.playerId)) return reply({ code: 'notFound', detail: null });
        raid.leave(ud.playerId);
        this.syncRaidCopies(this.now());
        return;
      default:
        return reply({ code: 'notAllowed', detail: 'unavailable' });
    }
  }

  /** Every participant's copies as their private raid battle left them (after each round and at the end). */
  private syncRaidCopies(now: number, bossFell = false): void {
    const raid = this.raid;
    if (raid === null || raid.session.phase === 0) return;
    const parts = [...raid.session.participants.values()].map((p) => ({ playerId: p.playerId, after: p.state.sides[0].party.map((b) => persistableAfterBattle(creatureOutsideGiant(b))) }));
    // the boss's fall first: a crew whose last copy fell in the round that felled it has still cleared the dream
    const ended = this.run.raidUpdate(parts, bossFell && this.run.phase === 'deep', now);
    for (const p of parts) this.setLead(p.playerId);
    this.dirty = true;
    if (ended) void this.finishRun();
  }

  private raidPass(now: number): void {
    const raid = this.raid;
    if (raid === null) return;
    const s = raid.session;
    const seen = `${s.phase}:${s.round}`;
    if (seen !== this.raidSeen) {
      this.raidSeen = seen;
      this.syncRaidCopies(now, s.phase === 4 && s.bossBattler.creature.hp <= 0);
      if (this.run.phase === 'ended') return;
    }
    // a raid every fighter lost: while a member still stands, the boss waits for them as it was
    if (raid.finished(now) && this.run.phase === 'deep' && s.bossBattler.creature.hp > 0) {
      const carry = s.bossBattler;
      this.openRaid(now, carry);
      return;
    }
    raid.tick(now).catch((e: unknown) => this.deps.log.error({ err: e }, 'dream raid tick failed'));
    this.mirrorRaid(now);
  }

  // ─── the tick ───────────────────────────────────────────────────────────────

  /** `dtMs`: the 50 ms periods this run stands for (N1: normally one; after a stall, every period that passed). */
  private tick(dtMs: number): void {
    const now = this.now();
    const state = this.state;
    state.tick += Math.max(1, Math.round(dtMs / DREAM_TICK_MS));
    for (const c of this.clients) if (c.userData !== undefined) c.userData.budgetMs = refillBudget(c.userData.budgetMs, dtMs);
    for (const [pid, at] of this.emoteSetAt) {
      const ps = state.players.get(pid);
      if (at + (ps !== undefined ? emoteLengthMs(ps.emote) : EMOTE_MS) > now) continue;
      if (ps !== undefined) ps.emote = 0;
      this.emoteSetAt.delete(pid);
    }
    for (const c of this.clients) {
      const ud = c.userData;
      if (ud === undefined || now - ud.lastInputAt < IDLE_MS) continue;
      const ps = state.players.get(ud.playerId);
      if (ps !== undefined && ps.moving) ps.moving = false;
    }
    if (this.run.phase === 'gathering') {
      if (now - this.codeRefreshedAt >= DREAM_CODE_REFRESH_MS) {
        this.codeRefreshedAt = now;
        void this.presence.setex(dreamCodeKey(this.run.code), this.roomId, DREAM_CODE_TTL_S);
      }
      if (now - this.createdAt >= DREAM_GATHER_MS) {
        void this.dropCode().catch(() => undefined);
        this.disconnect().catch(() => undefined);
      }
    } else if (this.run.phase !== 'ended') {
      this.battles.tick(now).catch((e: unknown) => this.deps.log.error({ err: e }, 'dream battles.tick failed'));
      const t = this.run.tick(now);
      if (t.descended) this.onDescended(now);
      if (t.ended) void this.finishRun();
      else this.raidPass(now);
    }
    const still = this.run.idleOnes(now);
    if (still !== this.stillOnes) {
      this.stillOnes = still;
      this.dirty = true;
    }
    if (this.dirty) this.broadcastState();
  }

  /** The crew was pulled down: the new floor's ground, everyone at its spawn, the Deep's raid. */
  private onDescended(now: number): void {
    this.setGround();
    this.run.crew.forEach((m, i) => {
      const ps = this.state.players.get(m.playerId);
      if (ps === undefined) return;
      const at = this.spawnSpot(i);
      ps.x = at.x;
      ps.z = at.z;
      ps.angle = 0;
      ps.moving = false;
      const ud = this.clientOf(m.playerId)?.userData;
      if (ud !== undefined) {
        ud.rejects = [];
        ud.rejectGraceUntil = now + 3_000;
        ud.encounterGraceM = ENCOUNTER_GRACE_M;
      }
      this.setLead(m.playerId);
    });
    if (this.floorGround.plan.deep) this.openRaid(now, null);
    void this.setMetadata(this.meta());
    this.dirty = true;
  }

  // ─── the end ────────────────────────────────────────────────────────────────

  /** The run ended: fights stop, one transaction writes it all, each member gets their result; the room lingers. */
  private async finishRun(): Promise<void> {
    if (this.finishing) return;
    this.finishing = true;
    try {
      await this.writeRun();
    } catch (e) {
      this.deps.log.error({ err: e, runId: this.run.runId }, 'dream finish failed');
    }
  }

  private async writeRun(): Promise<void> {
    const deps = this.deps;
    const now = this.now();
    // a battle still open (the dream faded, the crew left) ends as a draw with a battleEnd, so the client closes it
    for (const m of this.run.crew) this.battles.voidFor(m.playerId);
    if (this.raid !== null) {
      this.raid.close(now);
      this.mirrorRaid(now);
    }
    await this.setMetadata(this.meta()).catch(() => undefined);
    const outcome = this.run.outcome();
    if (outcome !== null) {
      // the end transaction, tried again on a fault (the run row is new each try; rewards are keyed per player/day/depth)
      let results: Awaited<ReturnType<DreamriftRoom['writeEnd']>> | null = null;
      for (let attempt = 0; attempt < DREAM_END_ATTEMPTS && results === null; attempt++) {
        try {
          results = await this.writeEnd(outcome, now);
        } catch (e) {
          deps.log.error({ err: e, runId: this.run.runId, attempt }, 'dream end transaction failed');
          if (attempt + 1 < DREAM_END_ATTEMPTS) await new Promise((r) => setTimeout(r, DREAM_END_BACKOFF_MS * (attempt + 1)));
        }
      }
      if (results !== null) {
        for (const [pid, r] of results) {
          this.run.setResult(pid, r.result);
          for (const m of r.messages) this.sendTo(pid, m);
          if (this.run.member(pid)?.work.sentHome === true) this.tellAtHome(pid, r);
        }
      } else {
        for (const m of this.run.crew) this.run.setResult(m.playerId, { reason: outcome.reason, depth: outcome.depth, cleared: outcome.cleared, timeMs: outcome.timeMs, rank: null, rewards: null });
      }
    }
    this.broadcastState();
    this.clock.setTimeout(() => void this.disconnect().catch(() => undefined), this.test.lingerMs ?? DREAM_LINGER_MS);
  }

  /** Whoever the crew sent home is in the world by now, or anywhere: their share finds them there, with a word on what it is. */
  private tellAtHome(playerId: string, r: { readonly result: { readonly rewards: RewardsSummary | null }; readonly messages: readonly ServerMessage[] }): void {
    if (r.result.rewards === null || this.clientOf(playerId) !== undefined) return;
    void this.presence.publish(arenaTopic(playerId), { type: 'toast', level: 'success', text: shareText('dream', r.result.rewards) } satisfies ServerMessage);
    for (const m of r.messages) void this.presence.publish(arenaTopic(playerId), m);
  }

  /**
   * The end transaction: the run and its crew; for each member still in it, the depths not yet paid today (money, a
   * clear's items and trainer exp), the achievements' flags of a clear, and the audit `dreamrift.end`; the run's place.
   */
  private async writeEnd(outcome: NonNullable<ReturnType<DreamRun['outcome']>>, nowMs: number): Promise<Map<string, { result: DreamResult; messages: ServerMessage[] }>> {
    const deps = this.deps;
    const { repos } = deps;
    const run = this.run;
    const now = new Date(nowMs);
    const staying = run.toBePaid().map((m) => m.playerId).sort();
    return repos.db.transaction(async (tx) => {
      await repos.players.lockMany(tx, run.crew.map((m) => m.playerId));
      await repos.dreamrift.record(
        tx,
        {
          id: run.runId,
          dayKey: run.dayKey,
          leaderId: run.founderId ?? run.leaderId,
          depth: outcome.depth,
          cleared: outcome.cleared,
          timeMs: outcome.timeMs,
          reason: outcome.reason,
          members: [...run.crew].sort((a, b) => Number(b.playerId === (run.founderId ?? run.leaderId)) - Number(a.playerId === (run.founderId ?? run.leaderId))).map((m) => ({ playerId: m.playerId, name: m.name, left: m.left })),
        },
        now,
      );
      const out = new Map<string, { result: DreamResult; messages: ServerMessage[] }>();
      for (const pid of staying) {
        const messages: ServerMessage[] = [];
        const fresh = await repos.dreamrift.markRewarded(tx, pid, run.dayKey, depthsOf(outcome.depth).filter((d) => run.tookPart(pid, d)), run.runId, now);
        const pay = dreamRewardFor(fresh, (await repos.progress.badges(tx, pid)).length);
        let rewards: RewardsSummary | null = null;
        if (fresh.length > 0) {
          const items: Record<string, number> = {};
          let money: number | null = null;
          if (pay.money > 0) money = await repos.players.addMoney(tx, pid, pay.money);
          for (const [item, qty] of Object.entries(pay.items)) items[item] = await repos.inventory.grant(tx, pid, item, qty);
          if (money !== null || Object.keys(items).length > 0) messages.push({ type: 'inventoryDelta', items, money, creaturesAdded: [], creaturesRemoved: [], creaturesUpdated: [] });
          rewards = { money: pay.money, items: { ...pay.items }, trainerExp: pay.trainerExp, ratingDelta: null, badge: null };
          const work = await advanceQuests(tx, repos, pid, fresh.map(() => ({ kind: 'dream' as const })), nowMs);
          if (work.length > 0) messages.push(progressionOnly({ questProgress: work }));
          if (pay.trainerExp > 0) {
            const exp = await repos.players.addTrainerExp(tx, pid, pay.trainerExp);
            messages.push(progressionOnly({ trainerExp: exp.trainerExp, trainerLevel: exp.trainerLevel }));
          }
        }
        if (outcome.cleared && run.tookPart(pid, outcome.depth)) {
          const flags = [DREAM_LUCID_FLAG];
          if ((await repos.dreamrift.clearDays(tx, pid)) >= DREAM_DEEP_SLEEPER_DAYS) flags.push(DREAM_DEEP_SLEEPER_FLAG);
          const have = await repos.progress.flags(tx, pid);
          const fresh2 = flags.filter((f) => !have.includes(f));
          if (fresh2.length > 0) {
            await repos.progress.setFlags(tx, pid, fresh2, now);
            const quest = await advanceQuests(tx, repos, pid, [{ kind: 'flags', flags: fresh2 }], nowMs);
            messages.push(progressionOnly({ flags: fresh2, ...(quest.length > 0 ? { questProgress: quest } : {}) }));
          }
        }
        await repos.audit.write(tx, { actorId: pid, action: 'dreamrift.end', subject: run.runId, detail: { day: run.dayKey, depth: outcome.depth, cleared: outcome.cleared, timeMs: outcome.timeMs, reason: outcome.reason, crew: run.crew.length } }, now);
        out.set(pid, { result: { reason: outcome.reason, depth: outcome.depth, cleared: outcome.cleared, timeMs: outcome.timeMs, rank: null, rewards }, messages });
      }
      const rank = await repos.dreamrift.rankOf(tx, run.dayKey, run.runId);
      for (const r of out.values()) r.result = { ...r.result, rank };
      // members who left still see the run's place if they come back to the screen (no result here: they are gone)
      return out;
    });
  }
}

/** The watch fields of a battle summary (what spectators of the ring see). */
function writeWatchField(summary: BattleSummary, state: BattleState, content: RoomDeps['content']): void {
  const next = watchField(state, content);
  const cur = summary.field;
  while (cur.length > next.length) cur.pop();
  next.forEach((b, i) => {
    let row = cur.at(i);
    if (row === undefined) {
      row = new WatchBattlerState();
      cur.push(row);
    }
    row.side = b.side;
    row.pos = b.pos;
    row.species = b.species;
    row.flags = b.flags;
    row.level = b.level;
    row.hpPct = b.hpPct;
    row.status = b.status;
  });
}

function digestOf(state: BattleState): string {
  return digestBattleState(state);
}

/** A DreamriftRoom class bound to one process's dependencies. */
export function bindDreamriftRoom(deps: RoomDeps): typeof DreamriftRoom {
  class BoundDreamriftRoom extends DreamriftRoom {}
  BoundDreamriftRoom.roomDeps = deps;
  return BoundDreamriftRoom;
}

/** R2 for the Dreamrift: Colyseus' own `/matchmake/*` routes are refused without the server's join ticket. */
export function refuseDirectDreamMatchmaking(klass: typeof DreamriftRoom, ticket: string): void {
  klass.onAuth = async (_token: string, options: DreamJoinOptions | undefined): Promise<true> => {
    if (options?.ticket !== ticket) throw new ServerError(403, 'noTicket');
    return true;
  };
}
