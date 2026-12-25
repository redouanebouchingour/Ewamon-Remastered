/**
 * The Giant Den: the `giantDen` room, one crew's run down a den of giants (spec §30.4.12, content `giantDen.ts`).
 *
 * Created by the lobby (rooms/denLobby.ts) with the server ticket; seats are reserved server-side only. The run itself is
 * the pure `DenRun` (rooms/denRun.ts); this room hosts it the way the Dreamrift room hosts a dream:
 *
 * - **State** is the protocol `ZoneState` (players, raid); the zone is the chamber floor `den_<key>_<n>`, so the client's
 *   zone code (terrain, movement, the raid den, the raid battle) reads it. The run goes out as `denState` per recipient.
 * - **Movement** is the zone room's contract on the chamber's heightfield. A new chamber puts every member at its spawn.
 * - **Forks**: `den { vote }`; the vote closes when every member voted or after `GIANT_DEN.voteMs`.
 * - **Chambers**: a `RaidSession` on the chamber's boss point with the fork's giant (or the week's legend): seat-scaled
 *   hp, a catch window, the members' copies as their parties (`joinWith`, the den's own orb, never from the bag).
 *   The catch is the raid's catch: a real creature into the party or box; the legend at most once per player per week
 *   (`den_legend_catches`, claimed in the catch's transaction). A raid nobody joined opens again; a raid the crew fought
 *   and lost ends the run.
 * - **Seats**: a dropped socket keeps the seat 60 s; a reload rejoins through POST /den/rejoin; a consented leave is out
 *   of the run. Presence: `{ roomId, zoneId: the world zone they stood in, dream: true, den: true }`.
 * - **End**: one transaction writes the run, its crew, each member's rewards (once per player per day per depth, the
 *   Dreamrift's table) and the audit `den.end`; then the final `denState` carries each member's `result`.
 */
import { Room, ServerError } from '@colyseus/core';
import type { AuthContext, Client } from '@colyseus/core';
import { StateView } from '@colyseus/schema';
import { DREAM_BOSS_POINT, GIANT_DEN, denFloorBuild, denPlan, isWalkable, nearestWalkable } from '@ewa/content';
import type { DenPlan, Heightfield, RaidHotspot, ZoneDef } from '@ewa/content';
import { createRng, creatureOutsideGiant, digestBattleState } from '@ewa/core';
import type { CreatureInstance, Rng } from '@ewa/core';
import { CLIENT_MESSAGES, CLOSE_CODES, DEN_CREW_MAX, PlayerState, RaidState, ZoneState, emoteLengthMs } from '@ewa/protocol';
import type { ClientMessageType, ClientPayload, DenRefusal, DenResult, RewardsSummary, ServerMessage, ZoneId } from '@ewa/protocol';
import type { RoomDeps } from '../deps';
import { createRoomMetrics } from '../metrics';
import type { RoomMetrics } from '../metrics';
import { LIMITS, allow, createLimiterState, shouldNotify, socketIp } from '../rest/rateLimit';
import type { LimitKey, RateLimiterState } from '../rest/rateLimit';
import { persistableAfterBattle } from '../game/creatures';
import { depthsOf, dreamRewardFor } from '../game/dreamrift';
import { advanceQuests } from '../game/quests';
import { arenaTopic } from './arenaQueue';
import { TERRAIN_BY_BIOME, progressionOnly } from './battleSession';
import { DEN_CODE_REFRESH_MS, DEN_CODE_TTL_S, denCodeKey } from './denLobby';
import type { DenMeta } from './denLobby';
import { DenRun } from './denRun';
import type { DenResultOf } from './denRun';
import { refillBudget, validateInput } from './movement';
import type { RejectReason } from './movement';
import { RAID_JOIN_RANGE_M, RaidRunner, RaidSession } from './raidSession';
import { mirrorRaidView } from './raidMirror';
import { RoomLoop } from './timestep';
import { CREW_ACTS, CREW_WORDS, SENT_HOME_TEXT, shareText } from './crew';
import { HeldSeats, KICK_TOPIC } from './seat';
import type { KickPush, Reconnection } from './seat';

/** The den's own orb: a guaranteed catch (as in a Max Lair), never in a bag. */
export const DEN_ORB = 'aether_orb';

export interface DenTestOptions {
  readonly voteMs?: number;
  readonly maxRunMs?: number;
  readonly lingerMs?: number;
  /** every fork giant this species */
  readonly giantSpecies?: string;
  /** every giant at this level, the legend too */
  readonly giantLevel?: number;
  readonly legendSpecies?: string;
  /** the giants' hp multiplier (before the seat share) */
  readonly hpMultiplier?: number;
}

export interface DenCreateOptions {
  readonly ticket?: string;
  readonly runId: string;
  readonly code: string;
  readonly key: string;
  readonly week: number;
  readonly leader: { readonly playerId: string; readonly name: string; readonly body: string };
  readonly test?: DenTestOptions;
}

export interface DenJoinOptions {
  readonly ticket?: string;
  readonly joinAs?: string;
}

export interface DenAuth {
  readonly playerId: string;
  readonly username: string;
  readonly body: string;
  readonly zoneId: string;
  readonly ip: string | null;
}

export interface DenUserData {
  readonly playerId: string;
  readonly limiter: RateLimiterState;
  replaced: boolean;
  /** the server closed this seat (rooms/seat.ts): nothing it still sends counts */
  closed?: true;
  lastSeq: number;
  budgetMs: number;
  lastInputAt: number;
  /** the raid id while fighting */
  battleId: string | null;
  rejects: number[];
  rejectGraceUntil: number;
}

export type DenClient = Client<{ userData: DenUserData; auth: DenAuth }>;

export const DEN_TICK_MS = 50;
export const DEN_RECONNECT_S = 60;
export const DEN_LINGER_MS = 60_000;
export const DEN_GATHER_MS = 30 * 60_000;
export const DEN_END_ATTEMPTS = 3;
export const DEN_END_BACKOFF_MS = 250;
/** the catch window closes this long after the last member who may catch has thrown */
export const DEN_CATCH_GRACE_MS = 4_000;
/** the den's light: a cave lit from below (cosmetic) */
export const DEN_TIME_OF_DAY = 0.85;
const MOVE_KICK = { max: 30, windowMs: 10_000 } as const;
const IDLE_MS = 250;
const EMOTE_MS = 2_000;
const SPREAD: readonly (readonly [number, number])[] = [[0, 0], [2, 0], [-2, 0], [0, 2]];

const REFUSAL_TEXT: Readonly<Record<DenRefusal, string>> = {
  notLeader: 'Only the crew leader can begin.',
  notReady: 'Everyone has to pick and be ready first.',
  badPicks: 'Pick one to three creatures from your party.',
  phase: 'Not now.',
  inBattle: 'Not while you are fighting.',
  noOffer: 'Nothing to swap.',
  badCopy: 'That creature is not in your den team.',
  legendCaught: 'You already caught this week’s legend.',
  notIdle: 'They are awake. You can send somebody home when they have stood still for three minutes.',
};

function roomLimitKey(type: ClientMessageType): LimitKey {
  if (type in LIMITS) return type as LimitKey;
  if (type.startsWith('raid')) return 'raid';
  return 'roomOther';
}

interface Ground {
  readonly zone: ZoneDef;
  readonly heightfield: Heightfield;
}

export class DenRoom extends Room<{ state: ZoneState; metadata: DenMeta; client: DenClient }> {
  static roomDeps: RoomDeps | null = null;

  run!: DenRun;
  metrics!: RoomMetrics;
  raid: RaidRunner | null = null;
  private plan!: DenPlan;
  private test: DenTestOptions = {};
  private ground!: Ground;
  private worldRng!: Rng;
  private readonly owner = new Map<string, string>();
  private readonly subs = new Map<string, (m: ServerMessage) => void>();
  private readonly parties = new Map<string, CreatureInstance[]>();
  private readonly worldZone = new Map<string, string>();
  private readonly emoteSetAt = new Map<string, number>();
  private dirty = false;
  /** who stood still when the crew last heard (`idleOnes`) */
  private stillOnes = '';
  private readonly loop = new RoomLoop(this, DEN_TICK_MS, (dtMs) => this.tick(dtMs), null, undefined, (e) => this.deps.log.error({ err: e }, 'den tick failed'));
  override maxMessagesPerSecond = 400;
  private readonly held = new HeldSeats();
  private finishing = false;
  private createdAt = 0;
  private codeRefreshedAt = 0;
  private raidSeen = '';
  /** the chamber whose raid is over and handed to the run (one hand-off per chamber) */
  private raidDoneFor = -1;

  protected get deps(): RoomDeps {
    const d = (this.constructor as typeof DenRoom).roomDeps;
    if (d === null) throw new Error('DenRoom used without bindDenRoom(deps)');
    return d;
  }

  private now(): number {
    return this.deps.clock();
  }

  // ─── lifecycle ──────────────────────────────────────────────────────────────

  override async onCreate(options: DenCreateOptions): Promise<void> {
    const deps = this.deps;
    if (options?.ticket !== deps.ticket || typeof options.runId !== 'string' || typeof options.code !== 'string' || typeof options.key !== 'string' || options.leader === undefined) throw new ServerError(403, 'noTicket');
    this.test = deps.env.NODE_ENV === 'test' && options.test !== undefined ? options.test : {};
    const base = denPlan(options.key, options.week);
    const t = this.test;
    this.plan = {
      ...base,
      forks: base.forks.map(([a, b]) => [
        { ...a, ...(t.giantSpecies !== undefined ? { species: t.giantSpecies } : {}), ...(t.giantLevel !== undefined ? { level: t.giantLevel } : {}) },
        { ...b, ...(t.giantSpecies !== undefined ? { species: t.giantSpecies } : {}), ...(t.giantLevel !== undefined ? { level: t.giantLevel } : {}) },
      ]),
      legend: { ...base.legend, ...(t.legendSpecies !== undefined ? { species: t.legendSpecies } : {}), ...(t.giantLevel !== undefined ? { level: t.giantLevel } : {}) },
    };
    this.run = new DenRun({ runId: options.runId, code: options.code, plan: this.plan, content: deps.content, ...(t.voteMs !== undefined ? { voteMs: t.voteMs } : {}), ...(t.maxRunMs !== undefined ? { maxRunMs: t.maxRunMs } : {}) }, options.leader);
    this.createdAt = this.now();
    this.codeRefreshedAt = this.createdAt;
    this.maxClients = DEN_CREW_MAX * 2;
    this.autoDispose = true;
    await this.presence.subscribe(KICK_TOPIC, this.onKick);
    this.seatReservationTimeout = 30;
    const state = new ZoneState();
    state.timeOfDay = DEN_TIME_OF_DAY;
    state.weather = 'none';
    this.state = state;
    this.setGround();
    await this.setMetadata(this.meta());
    this.metrics = createRoomMetrics(this.roomId, this.ground.zone.id, 0);
    this.worldRng = createRng(`giantden:${options.runId}`);
    for (const type of Object.keys(CLIENT_MESSAGES) as ClientMessageType[]) this.onMessage(type, (client: DenClient, payload: unknown) => this.dispatch(client, type, payload));
    this.onMessage('*', () => undefined);
    this.loop.start();
  }

  override async onAuth(_client: Client, options: DenJoinOptions, context: AuthContext): Promise<DenAuth> {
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

  override async onJoin(client: DenClient, _options: DenJoinOptions, auth: DenAuth): Promise<void> {
    const deps = this.deps;
    const { playerId } = auth;
    if (this.run.member(playerId) === undefined) {
      const r = this.run.join({ playerId, name: auth.username, body: auth.body });
      if (r === 'full' || r === 'started') throw new ServerError(409, r);
    }
    this.run.setPresent(playerId, true);
    if (auth.ip !== null) deps.presenceStore.ipEnter(auth.ip);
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
      battleId: this.raid?.fighting(playerId) === true ? this.raid.id : null,
      rejects: [],
      rejectGraceUntil: now + 2_000,
    };
    const prev = await deps.presenceMirror.lookup(playerId);
    if (this.run.member(playerId) === undefined || this.run.member(playerId)!.left) {
      client.userData.replaced = true;
      if (this.owner.get(playerId) === client.sessionId) this.owner.delete(playerId);
      client.leave(CLOSE_CODES.consented);
      return;
    }
    const zoneId = this.worldZone.get(playerId) ?? (prev !== null && prev.dream !== true && prev.arena !== true ? prev.zoneId : auth.zoneId);
    this.worldZone.set(playerId, zoneId);
    const before = deps.presenceMirror.enter(playerId, { roomId: this.roomId, zoneId: zoneId as ZoneId, shard: 0, battleId: client.userData.battleId, tradeId: null, since: now, dream: true, den: true });
    // one seat a player: a tab left behind in the world goes (its battle too)
    if (before !== null) void this.presence.publish(KICK_TOPIC, { playerId, exceptRoomId: this.roomId } satisfies KickPush);
    this.subscribePlayer(playerId);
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
    if (!this.parties.has(playerId)) await this.loadParty(playerId).catch((e: unknown) => deps.log.warn({ err: e, playerId }, 'den party read failed'));
    this.setLead(playerId);
    await this.setMetadata(this.meta());
    this.broadcastState();
    this.resyncFor(client);
    this.dirty = true;
    await deps.repos.db.transaction((tx) => deps.repos.runs.start(tx, playerId, new Date(now))).catch((e: unknown) => deps.log.error({ err: e, playerId }, 'play clock start failed'));
  }

  override onDrop(client: DenClient, code?: number): void {
    const ud = client.userData;
    if (ud === undefined || ud.replaced || ud.closed === true || code === CLOSE_CODES.replaced || code === CLOSE_CODES.consented || code === CLOSE_CODES.kicked) return;
    if (this.run.phase === 'ended') return;
    this.run.setPresent(ud.playerId, false);
    this.dirty = true;
    const kept = this.allowReconnection(client, DEN_RECONNECT_S);
    kept.catch(() => undefined);
    this.held.keep(ud.playerId, kept as unknown as Reconnection);
  }

  override onReconnect(client: DenClient): void {
    const ud = client.userData;
    if (ud === undefined) return;
    if (ud.replaced || this.owner.get(ud.playerId) !== client.sessionId) {
      ud.replaced = true;
      client.leave(CLOSE_CODES.replaced);
      return;
    }
    if (this.run.member(ud.playerId) === undefined) {
      client.leave(CLOSE_CODES.consented);
      return;
    }
    this.run.setPresent(ud.playerId, true);
    // the raid may have begun, or let go of them, while they were away
    ud.battleId = this.raid?.fighting(ud.playerId) === true ? this.raid.id : null;
    this.dirty = true;
    this.resyncFor(client);
  }

  override async onLeave(client: DenClient, _code?: number): Promise<void> {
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

  /** A restart ends the run where it stands: every depth reached is paid before the doors close. */
  override onBeforeShutdown(): void {
    const live = this.run !== undefined && this.run.phase !== 'gathering' && this.run.phase !== 'ended';
    if (live) this.run.end('faded', this.now());
    void (live ? this.finishRun() : Promise.resolve()).finally(() => super.onBeforeShutdown());
  }

  override onDispose(): void {
    this.loop.stop();
    void this.presence.unsubscribe(KICK_TOPIC, this.onKick);
    this.raid?.close(this.now());
    this.raid = null;
    for (const id of [...this.subs.keys()]) this.unsubscribePlayer(id);
    if (this.run !== undefined) void this.dropCode().catch(() => undefined);
  }

  // ─── helpers ────────────────────────────────────────────────────────────────

  private meta(): DenMeta {
    const leader = this.run.member(this.run.leaderId);
    return {
      runId: this.run.runId,
      code: this.run.code,
      week: this.plan.week,
      phase: this.run.phase,
      crew: this.run.crew.length,
      members: this.run.crew.filter((m) => !m.left).map((m) => m.playerId),
      leaderName: leader?.name ?? '',
      zoneId: this.run.zoneId,
    };
  }

  private setGround(): void {
    const b = denFloorBuild(this.run.zoneId as ZoneId);
    this.ground = { zone: b.zone, heightfield: b.surface.heightfield };
    this.state.harvestState = b.zone.harvestState;
  }

  private spawnSpot(i: number): { readonly x: number; readonly z: number } {
    const h = this.ground.heightfield;
    const s = this.ground.zone.spawn;
    const [dx, dz] = SPREAD[Math.max(0, i) % SPREAD.length]!;
    const x = s.x + dx;
    const z = s.z + dz;
    if (isWalkable(h, x, z)) return { x, z };
    const snapped = nearestWalkable(h, x, z, 8) ?? nearestWalkable(h, s.x, s.z, 8);
    return snapped === null ? { x: s.x, z: s.z } : { x: snapped[0], z: snapped[1] };
  }

  private async loadParty(playerId: string): Promise<CreatureInstance[]> {
    const deps = this.deps;
    const party = await deps.repos.db.transaction((tx) => deps.repos.creatures.party(tx, playerId));
    this.parties.set(playerId, party);
    return party;
  }

  private setLead(playerId: string): void {
    const ps = this.state.players.get(playerId);
    if (ps === undefined) return;
    const m = this.run.member(playerId);
    const lead = this.run.phase === 'gathering' ? (this.parties.get(playerId)?.find((c) => c.hp > 0) ?? null) : (m?.copies.find((c) => c.hp > 0) ?? null);
    const species = lead?.speciesId ?? '';
    if (ps.lead !== species) ps.lead = species;
  }

  private sendMsg(client: DenClient, msg: ServerMessage): void {
    this.metrics.msgsOut += 1;
    client.send(msg.type as never, msg as never);
  }

  private clientOf(playerId: string): DenClient | undefined {
    const sid = this.owner.get(playerId);
    if (sid === undefined) return undefined;
    const c = this.clients.getById(sid);
    return c !== undefined && c.userData !== undefined && !c.userData.replaced ? c : undefined;
  }

  private sendTo(playerId: string, msg: ServerMessage): void {
    const c = this.clientOf(playerId);
    if (c !== undefined) this.sendMsg(c, msg);
  }

  private broadcastState(): void {
    this.dirty = false;
    const now = this.now();
    for (const m of this.run.crew) this.sendTo(m.playerId, this.run.toView(m.playerId, now, this.parties));
  }

  /** A (re)joined client: the run, and its raid battle (the fight, or the catch window's). */
  private resyncFor(client: DenClient): void {
    const ud = client.userData;
    if (ud === undefined) return;
    this.sendMsg(client, this.run.toView(ud.playerId, this.now(), this.parties));
    const raid = this.raid;
    if (raid === null || !raid.isParticipant(ud.playerId)) return;
    const st = raid.session.phase === 3 ? raid.session.catchStateFor(ud.playerId) : raid.fighting(ud.playerId) ? raid.session.viewFor(ud.playerId) : null;
    if (st !== null) this.sendMsg(client, { type: 'battleResync', battleId: raid.id, state: st, stateDigest: digestBattleState(st) });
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

  private refuse(client: DenClient, refusal: DenRefusal): void {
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

  private answer(client: DenClient, r: DenResultOf): boolean {
    if (!r.ok) {
      this.refuse(client, r.refusal);
      return false;
    }
    this.dirty = true;
    return true;
  }

  private async dropCode(): Promise<void> {
    const key = denCodeKey(this.run.code);
    if ((await this.presence.get(key)) === this.roomId) await this.presence.del(key);
  }

  // ─── messages ───────────────────────────────────────────────────────────────

  private dispatch(client: DenClient, type: ClientMessageType, payload: unknown): void {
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
        case 'battleResync': {
          const m = data as ClientPayload<'battleResync'>;
          const raid = this.raid;
          if (raid !== null && m.battleId === raid.id) {
            const st = raid.session.phase === 3 ? raid.session.catchStateFor(ud.playerId) : raid.session.viewFor(ud.playerId);
            if (st !== null) return this.sendMsg(client, { type: 'battleResync', battleId: raid.id, state: st, stateDigest: digestBattleState(st) });
          }
          return this.sendMsg(client, { type: 'error', code: 'notFound', detail: null });
        }
        case 'den':
          return this.onDen(client, data);
        case 'raidJoin':
        case 'raidReady':
        case 'raidAction':
        case 'raidCatch':
        case 'raidLeave':
          return this.onRaidMessage(client, type, data);
        default:
          // the world's other messages mean nothing in a den
          return;
      }
    };
    try {
      const r = run();
      if (r instanceof Promise) {
        r.catch((e: unknown) => {
          this.deps.log.error({ err: e, type }, 'den message handler failed');
          if (client.userData !== undefined) this.sendMsg(client, { type: 'error', code: 'internal', detail: null });
        });
      }
    } catch (e) {
      this.deps.log.error({ err: e, type }, 'den message handler failed');
      this.sendMsg(client, { type: 'error', code: 'internal', detail: null });
    }
  }

  private onInput(client: DenClient, input: ClientPayload<'input'>): void {
    const ud = client.userData!;
    const ps = this.state.players.get(ud.playerId);
    if (ps === undefined) return;
    const verdict = validateInput({ x: ps.x, z: ps.z, lastSeq: ud.lastSeq, budgetMs: ud.budgetMs, inBattle: ud.battleId !== null }, input, this.ground.heightfield);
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
      return;
    }
    const reason: RejectReason = verdict.reason;
    if (reason === 'staleSeq') return;
    ps.seq = input.seq;
    ud.lastSeq = input.seq;
    ps.moving = false;
    if ((reason === 'speed' || reason === 'unwalkable' || reason === 'bounds') && now >= ud.rejectGraceUntil) {
      ud.rejects = ud.rejects.filter((t) => now - t < MOVE_KICK.windowMs);
      ud.rejects.push(now);
      if (ud.rejects.length >= MOVE_KICK.max) {
        this.deps.log.warn({ playerId: ud.playerId, reason }, 'den client kicked');
        client.leave(CLOSE_CODES.kicked);
      }
    }
  }

  private onEmote(client: DenClient, m: ClientPayload<'emote'>): void {
    const ps = this.state.players.get(client.userData!.playerId);
    if (ps === undefined) return;
    ps.emote = m.emote;
    this.emoteSetAt.set(ps.id, this.now());
  }

  private async onDen(client: DenClient, m: ClientPayload<'den'>): Promise<void> {
    const playerId = client.userData!.playerId;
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
      case 'vote': {
        const before = this.run.phase;
        if (this.answer(client, this.run.vote(playerId, m.tunnel, this.now())) && before === 'fork' && this.run.phase === 'chamber') this.enterChamber(this.now());
        return;
      }
      case 'swap':
        if (this.answer(client, this.run.swap(playerId, m.copyId))) this.setLead(playerId);
        return;
    }
  }

  /** The leader begins: every present member's party is read once, the copies made, last week's legend catches read. */
  private async begin(client: DenClient): Promise<void> {
    const deps = this.deps;
    const playerId = client.userData!.playerId;
    if (this.run.phase !== 'gathering') return this.refuse(client, 'phase');
    if (playerId !== this.run.leaderId) return this.refuse(client, 'notLeader');
    const ids = this.run.crew.filter((m) => m.present).map((m) => m.playerId);
    const read = await deps.repos.db.transaction(async (tx) => {
      const out = new Map<string, { party: CreatureInstance[]; legend: string | null }>();
      for (const id of [...ids].sort()) out.set(id, { party: await deps.repos.creatures.party(tx, id), legend: await deps.repos.giantDen.legendCaught(tx, id, this.plan.week) });
      return out;
    });
    if (this.run.phase !== 'gathering') return this.refuse(client, 'phase');
    const parties = new Map([...read].map(([id, r]) => [id, r.party]));
    if (!this.answer(client, this.run.begin(playerId, parties, this.now()))) return;
    for (const [id, r] of read) {
      this.parties.set(id, r.party);
      if (r.legend !== null) this.run.setLegendHeld(id);
    }
    this.state.players.forEach((ps, id) => {
      if (this.run.member(id) !== undefined) return;
      for (const c of this.clients) c.view?.remove(ps);
      this.state.players.delete(id);
    });
    for (const m of this.run.crew) this.setLead(m.playerId);
    await this.setMetadata(this.meta());
    this.broadcastState();
  }

  // ─── chambers ───────────────────────────────────────────────────────────────

  /** The crew stands in the run's chamber: its floor (everyone at the spawn when it changed) and its giant's raid. */
  private enterChamber(now: number): void {
    if (this.ground.zone.id !== this.run.zoneId) {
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
        }
      });
    }
    for (const m of this.run.crew) this.setLead(m.playerId);
    this.openRaid(now, null);
    void this.setMetadata(this.meta());
    this.dirty = true;
  }

  private openRaid(now: number, carry: RaidSession['bossBattler'] | null): void {
    const giant = this.run.giant;
    if (giant === null) return;
    const zone = this.ground.zone;
    const legend = this.run.isLegendChamber;
    const hotspot: RaidHotspot = {
      id: `den:${this.run.runId}:${this.run.chamber}`,
      zoneId: zone.id,
      x: DREAM_BOSS_POINT.x,
      z: DREAM_BOSS_POINT.z,
      boss: { species: giant.species, level: giant.level, hpMultiplier: this.test.hpMultiplier ?? (legend ? GIANT_DEN.legendHpMultiplier : GIANT_DEN.bossHpMultiplier) },
      minBadges: 0,
      window: { utcHour: 0, minutes: 0 },
    };
    const session = new RaidSession(hotspot, this.worldRng.fork(), this.deps.content, now, TERRAIN_BY_BIOME[zone.biome], undefined, { catchWindow: true, lateJoin: true, seatScaledHp: carry === null, catchAll: true, lobbyFromFirstJoin: true });
    if (carry !== null) session.bossBattler = carry;
    const deps = this.deps;
    const week = this.plan.week;
    const runId = this.run.runId;
    this.raid = new RaidRunner(session, {
      repos: deps.repos,
      content: deps.content,
      clock: deps.clock,
      log: deps.log.child({ roomId: this.roomId, den: runId, raidId: session.id }),
      zone,
      noRewards: true,
      virtualOrbs: true,
      // the legend once per player per week: claimed in the catch's own transaction, first claim wins
      beforeCatch: legend
        ? async (tx, playerId, creature) => {
            const first = await deps.repos.giantDen.claimLegend(tx, playerId, week, creature.speciesId, runId, new Date(deps.clock()));
            if (!first) throw new Error('legendCaught');
          }
        : undefined,
      awaiting: () => this.run.crew.filter((m) => m.present && this.run.living(m)).map((m) => m.playerId),
      host: {
        send: (playerId, msg) => this.sendTo(playerId, msg),
        setFighting: (playerId, raidId) => this.setRaidFighting(playerId, raidId),
        onInventory: () => undefined,
        onCaught: (playerId, creature) => {
          this.run.caught(playerId, creature);
          this.dirty = true;
        },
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
      if (ps !== undefined) ps.inBattle = false;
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

  private async onRaidMessage(client: DenClient, type: ClientMessageType, data: unknown): Promise<void> {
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
        if (!this.run.canFight(ud.playerId).ok) return reply({ code: 'notAllowed', detail: 'out' });
        const h = raid.session.hotspot;
        if (Math.hypot(ps.x - h.x, ps.z - h.z) > RAID_JOIN_RANGE_M) return reply({ code: 'notAllowed', detail: 'tooFar' });
        // a pending swap is settled first (the team that fights is the one the member has now)
        const member = this.run.member(ud.playerId);
        if (member !== undefined) member.swapOffer = null;
        // a member who already holds the week's legend fights it without a catch
        const canCatch = !(this.run.isLegendChamber && this.run.legendHeldBy(ud.playerId));
        const err = raid.joinWith(ud.playerId, this.run.partyOf(ud.playerId), this.now(), canCatch ? { catchOrb: DEN_ORB } : {});
        if (err === null) {
          this.sendMsg(client, { type: 'toast', level: 'success', text: 'You joined the fight against the giant' });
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
      case 'raidCatch': {
        if (this.run.isLegendChamber && this.run.legendHeldBy(ud.playerId)) return this.refuse(client, 'legendCaught');
        // the den's orb, whatever the client named
        const err = await raid.catchAttempt(ud.playerId, DEN_ORB);
        if (err !== null && err.detail === 'legendCaught') return this.refuse(client, 'legendCaught');
        return reply(err);
      }
      case 'raidLeave':
        if (!raid.isParticipant(ud.playerId)) return reply({ code: 'notFound', detail: null });
        raid.leave(ud.playerId);
        this.syncRaidCopies();
        return;
      default:
        return reply({ code: 'notAllowed', detail: 'unavailable' });
    }
  }

  private syncRaidCopies(): void {
    const raid = this.raid;
    if (raid === null || raid.session.phase === 0) return;
    const parts = [...raid.session.participants.values()].map((p) => ({ playerId: p.playerId, after: p.state.sides[0].party.map((b) => persistableAfterBattle(creatureOutsideGiant(b))) }));
    this.run.raidUpdate(parts);
    for (const p of parts) this.setLead(p.playerId);
    this.dirty = true;
  }

  private raidPass(now: number): void {
    const raid = this.raid;
    if (raid === null) return;
    const s = raid.session;
    const seen = `${s.phase}:${s.round}`;
    if (seen !== this.raidSeen) {
      this.raidSeen = seen;
      this.syncRaidCopies();
    }
    if (s.phase === 4 && this.raidDoneFor !== this.run.chamber) {
      const won = s.bossBattler.creature.hp <= 0;
      const fought = [...s.participants.values()].some((p) => p.damage > 0 || p.state.turn > 0);
      if (!won && !fought) {
        // nobody came to the giant: it waits again as it was
        this.openRaid(now, s.bossBattler);
        return;
      }
      this.raidDoneFor = this.run.chamber;
      raid.close(now);
      this.mirrorRaid(now);
      this.raid = null;
      this.state.raid = null;
      this.run.chamberOver(won, now);
      if (this.run.phase === 'ended') {
        void this.finishRun();
        return;
      }
      // the legend's chamber has no fork: the crew goes straight down
      if (this.run.phase === 'chamber') this.enterChamber(now);
      void this.setMetadata(this.meta());
      this.dirty = true;
      return;
    }
    // every member who may catch has thrown: the window closes after a short beat instead of its full minute
    if (s.phase === 3) {
      const open = [...s.participants.values()].filter((p) => !p.caughtAttempted && !(this.run.isLegendChamber && this.run.legendHeldBy(p.playerId)));
      if (open.length === 0) s.deadlineAt = Math.min(s.deadlineAt, now + DEN_CATCH_GRACE_MS);
    }
    raid.tick(now).catch((e: unknown) => this.deps.log.error({ err: e }, 'den raid tick failed'));
    this.mirrorRaid(now);
  }

  // ─── the tick ───────────────────────────────────────────────────────────────

  private tick(dtMs: number): void {
    const now = this.now();
    const state = this.state;
    state.tick += Math.max(1, Math.round(dtMs / DEN_TICK_MS));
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
      if (now - this.codeRefreshedAt >= DEN_CODE_REFRESH_MS) {
        this.codeRefreshedAt = now;
        void this.presence.setex(denCodeKey(this.run.code), this.roomId, DEN_CODE_TTL_S);
      }
      if (now - this.createdAt >= DEN_GATHER_MS) {
        void this.dropCode().catch(() => undefined);
        this.disconnect().catch(() => undefined);
      }
    } else if (this.run.phase !== 'ended') {
      const t = this.run.tick(now);
      if (t.ended) void this.finishRun();
      else {
        if (t.voteClosed) this.enterChamber(now);
        this.raidPass(now);
      }
    }
    const still = this.run.idleOnes(now);
    if (still !== this.stillOnes) {
      this.stillOnes = still;
      this.dirty = true;
    }
    if (this.dirty) this.broadcastState();
  }

  // ─── the end ────────────────────────────────────────────────────────────────

  private async finishRun(): Promise<void> {
    if (this.finishing) return;
    this.finishing = true;
    try {
      await this.writeRun();
    } catch (e) {
      this.deps.log.error({ err: e, runId: this.run.runId }, 'den finish failed');
    }
  }

  private async writeRun(): Promise<void> {
    const deps = this.deps;
    const now = this.now();
    if (this.raid !== null) {
      this.raid.close(now);
      this.mirrorRaid(now);
    }
    await this.setMetadata(this.meta()).catch(() => undefined);
    const outcome = this.run.outcome();
    if (outcome !== null) {
      let results: Awaited<ReturnType<DenRoom['writeEnd']>> | null = null;
      for (let attempt = 0; attempt < DEN_END_ATTEMPTS && results === null; attempt++) {
        try {
          results = await this.writeEnd(outcome, now);
        } catch (e) {
          deps.log.error({ err: e, runId: this.run.runId, attempt }, 'den end transaction failed');
          if (attempt + 1 < DEN_END_ATTEMPTS) await new Promise((r) => setTimeout(r, DEN_END_BACKOFF_MS * (attempt + 1)));
        }
      }
      for (const m of this.run.crew) {
        const r = results?.get(m.playerId);
        if (r !== undefined) {
          this.run.setResult(m.playerId, r.result);
          for (const msg of r.messages) this.sendTo(m.playerId, msg);
          if (m.work.sentHome) this.tellAtHome(m.playerId, r);
        } else this.run.setResult(m.playerId, { reason: outcome.reason, depth: outcome.depth, cleared: outcome.cleared, timeMs: outcome.timeMs, caught: [...m.caught], rewards: null });
      }
    }
    this.broadcastState();
    this.clock.setTimeout(() => void this.disconnect().catch(() => undefined), this.test.lingerMs ?? DEN_LINGER_MS);
  }

  /** Whoever the crew sent home is in the world by now, or anywhere: their share finds them there, with a word on what it is. */
  private tellAtHome(playerId: string, r: { readonly result: { readonly rewards: RewardsSummary | null }; readonly messages: readonly ServerMessage[] }): void {
    if (r.result.rewards === null || this.clientOf(playerId) !== undefined) return;
    void this.presence.publish(arenaTopic(playerId), { type: 'toast', level: 'success', text: shareText('den', r.result.rewards) } satisfies ServerMessage);
    for (const m of r.messages) void this.presence.publish(arenaTopic(playerId), m);
  }

  /** The end transaction: the run and its crew; for each member still in it, the depths not yet paid today. */
  private async writeEnd(outcome: NonNullable<ReturnType<DenRun['outcome']>>, nowMs: number): Promise<Map<string, { result: DenResult; messages: ServerMessage[] }>> {
    const { repos } = this.deps;
    const run = this.run;
    const now = new Date(nowMs);
    const day = new Date(nowMs).toISOString().slice(0, 10);
    const staying = run.toBePaid().map((m) => m.playerId).sort();
    const founder = run.founderId ?? run.leaderId;
    return repos.db.transaction(async (tx) => {
      await repos.players.lockMany(tx, run.crew.map((m) => m.playerId));
      await repos.giantDen.record(
        tx,
        {
          id: run.runId,
          week: this.plan.week,
          leaderId: founder,
          depth: outcome.depth,
          cleared: outcome.cleared,
          timeMs: outcome.timeMs,
          reason: outcome.reason,
          members: [...run.crew].sort((a, b) => Number(b.playerId === founder) - Number(a.playerId === founder)).map((m) => ({ playerId: m.playerId, name: m.name, left: m.left })),
        },
        now,
      );
      const out = new Map<string, { result: DenResult; messages: ServerMessage[] }>();
      for (const pid of staying) {
        const messages: ServerMessage[] = [];
        const fresh = await repos.giantDen.markRewarded(tx, pid, day, depthsOf(outcome.depth).filter((d) => run.tookPart(pid, d)), run.runId, now);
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
        const m = run.member(pid)!;
        await repos.audit.write(tx, { actorId: pid, action: 'den.end', subject: run.runId, detail: { week: this.plan.week, depth: outcome.depth, cleared: outcome.cleared, timeMs: outcome.timeMs, reason: outcome.reason, crew: run.crew.length, caught: m.caught.map((c) => c.speciesId) } }, now);
        out.set(pid, { result: { reason: outcome.reason, depth: outcome.depth, cleared: outcome.cleared, timeMs: outcome.timeMs, caught: [...m.caught], rewards }, messages });
      }
      return out;
    });
  }
}

/** A DenRoom class bound to one process's dependencies. */
export function bindDenRoom(deps: RoomDeps): typeof DenRoom {
  class BoundDenRoom extends DenRoom {}
  BoundDenRoom.roomDeps = deps;
  return BoundDenRoom;
}

/** R2 for the den: Colyseus' own `/matchmake/*` routes are refused without the server's join ticket. */
export function refuseDirectDenMatchmaking(klass: typeof DenRoom, ticket: string): void {
  klass.onAuth = async (_token: string, options: DenJoinOptions | undefined): Promise<true> => {
    if (options?.ticket !== ticket) throw new ServerError(403, 'noTicket');
    return true;
  };
}
