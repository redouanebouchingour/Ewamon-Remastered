/**
 * §30.4.7 Raids — shared boss HP, a public damage board, 20 s rounds, enrage below 30 %, a 60 s catch window.
 *
 * `RaidSession` is pure (injected `now`, no I/O): the boss is ONE `Battler` whose HP/stages/status are copied into
 * each participant's private `BattleState` (side 1) before that participant's `resolveTurn` and written back after,
 * participants processed in ascending playerId order, so a round's outcome is a function of the seed and the
 * actions. Every number comes out of core (`resolveTurn`, `chooseNpcAction` via a null NPC action, the §2.15 catch
 * through a catch-only `resolveTurn`).
 *
 * Rounds resolve in two phases (`prepareRound` → the caller's ONE transaction → `commitRound`), the battle pipeline's
 * rule: a failed transaction leaves every private state and the boss unchanged. `RaidRunner` is that caller for a
 * room (DB + `RaidHost`, no Colyseus import).
 */
import { randomUUID } from 'node:crypto';
import { CHALLENGE_FAILED_FLAG, FALLEN_RIBBON, challengeActive, challengeMetFlag, isFallen, oldRaidFlags, raidDoneFlag, raidMoney } from '@ewa/content';
import type { ChallengeMode, RaidHotspot, ZoneDef } from '@ewa/content';
import { TRAINER_EXP, calcMaxHp, chooseNpcAction, clampStage, createBattle, creatureOutsideGiant, digestBattleState, formsOf, projectBattler, resolveTurn, validateAction } from '@ewa/core';
import type { Action, ActionError, BattleEvent, BattleState, Battler, ContentIndex, CreatureInstance, Rng, Side, Terrain } from '@ewa/core';
import { isPersistError } from '@ewa/persist';
import type { Db, Repos } from '@ewa/persist';
import type { QuestProgressEntry, RaidFeedHit, RewardsSummary, ServerMessage } from '@ewa/protocol';
import { failIfNothingLeft } from '../game/challenge';
import { savedCatch } from '../game/savedCatch';
import { heldAfterTurn, isPersistedId, newCreature, persistableAfterBattle, withSyntheticId } from '../game/creatures';
import { advanceQuests } from '../game/quests';
import { plantFlower } from '../game/traces';
import { raidedTogether } from '../game/companions';
import type { Logger } from '../log';
import { dayKey } from '../liveops/schedule';
import { autoAction, toInstance } from './battleSession';
import { FACTION_POINTS, seasonAt } from '@ewa/content';

export const RAID_ROUND_MS = 20_000;
export const RAID_LOBBY_MS = 90_000;
/** giant raids: four trainers face the boss (2026-12-14; was 8) */
export const RAID_MAX_PLAYERS = 4;
/**
 * Giant raids: the boss's hp share by the fighters present when the fight starts (1..4). The content's multipliers are
 * tuned for four; a solo or duo raid meets a smaller bar so it stays winnable (`seatScaledHp`).
 */
export const GIANT_SEAT_HP: readonly number[] = [0.45, 0.65, 0.85, 1];
/** What each companion adds to that share: less than a trainer would, so company always helps. */
export const COMPANION_SEAT_HP = 0.13;
/** The part of the bar a trainer has to take off for the pay and the catch try (route raids and Ewa Utopia): nobody is carried. */
export const RAID_EARN_SHARE = 0.05;
export const RAID_CATCH_WINDOW_MS = 60_000;
/** phase 2 below this hpPct */
export const RAID_ENRAGE_HP = 0.3;
/** applied once when phase 2 begins */
export const RAID_ENRAGE_ATK_STAGES = 2;
/** raidJoin requires being within this distance of the hotspot (§30.9.2) */
export const RAID_JOIN_RANGE_M = 8;
/** money reward per boss level (§30.4.4 `raid` row; content `raidMoney` adds what fighting together is worth) */
export { RAID_MONEY_PER_LEVEL } from '@ewa/content';
/** a finished raid stays visible (phase 4) this long before the room drops it */
export const RAID_LINGER_MS = 10_000;
/** and the next one of the same window opens this long after it */
export const RAID_AGAIN_MS = 20_000;

/** 0 lobby · 1 fight · 2 enraged (hpPct < 0.3) · 3 catch window · 4 over */
export type RaidPhase = 0 | 1 | 2 | 3 | 4;

export interface RaidParticipant {
  readonly playerId: string;
  ready: boolean;
  /** the participant's private battle (side 0 = their party, side 1 = the shared boss as of their last turn) */
  state: BattleState;
  pending: Action | null;
  damage: number;
  caughtAttempted: boolean;
  /** fainted all six (or forfeited): stays on the board, acts no more */
  spectator: boolean;
  /** the catch roll's rng (continues the private battle's stream) */
  catchRng: BattleState['rng'];
  /** a companion (content raidCompanions.ts): played by core's trainer AI, never paid, told or persisted; null = a real trainer */
  readonly companion: RaidCompanion | null;
}

/** Somebody the world lends to a raid with free seats: a ghost (`ownerId` = whose team it is) or a person of the world (null). */
export interface RaidCompanion {
  /** `ghost:<username>` or `npc:<trainer id>` (content `raidCompanionId`) */
  readonly id: string;
  readonly name: string;
  readonly ownerId: string | null;
  readonly party: readonly CreatureInstance[];
}

/** One fighter's seat as every client draws it (giant raids: the other trainers' creatures on the shared arena). */
export interface RaidSeatView {
  /** a companion's name; absent for a real trainer (the room knows theirs) */
  readonly name?: string;
  readonly species: string;
  readonly form: string;
  readonly shiny: boolean;
  readonly hpPct: number;
  readonly giant: boolean;
  readonly fainted: boolean;
}

/** The plain mirror of protocol's `RaidState` schema (the room copies it into `state.raid`). */
export interface RaidView {
  readonly id: string;
  readonly bossSpecies: string;
  readonly bossLevel: number;
  readonly hpPct: number;
  readonly phase: RaidPhase;
  readonly roundEndsInMs: number;
  readonly damageBoard: Readonly<Record<string, number>>;
  /** giant raids: each participant's active creature (player id -> seat) */
  readonly seats: Readonly<Record<string, RaidSeatView>>;
  readonly x: number;
  readonly z: number;
}

export type RaidJoinResult = 'ok' | 'full' | 'started' | 'badges' | 'already' | 'noParty';
export type RaidActionResult = ActionError | 'wrongRound' | 'notParticipant' | 'alreadySubmitted' | 'notFighting' | null;

/** One prepared (uncommitted) round. */
export interface RaidRound {
  readonly round: number;
  readonly order: readonly string[];
  readonly states: ReadonlyMap<string, BattleState>;
  readonly events: ReadonlyMap<string, readonly BattleEvent[]>;
  readonly actions: ReadonlyMap<string, Action>;
  readonly damage: ReadonlyMap<string, number>;
  readonly boss: Battler;
  readonly enraged: boolean;
  readonly bossDefeated: boolean;
  readonly spectators: ReadonlySet<string>;
}

export interface CatchRoll {
  readonly caught: boolean;
  readonly events: readonly BattleEvent[];
  readonly stateDigest: string;
  /** the creature a successful catch inserts (full HP, the boss's species/level/ability) */
  readonly creature: Omit<CreatureInstance, 'id'>;
}

const BOSS_REF = { side: 1 as const, slot: 0 };

export class RaidSession {
  readonly id: string;
  phase: RaidPhase = 0;
  round = 0;
  /** lobby: RAID_LOBBY_MS after opening; fight: the collecting round's deadline; catch window: its end */
  deadlineAt: number;
  /** the shared boss battler (hp here is the authoritative raid HP) */
  bossBattler: Battler;
  enraged = false;
  endedAt: number | null = null;
  readonly participants = new Map<string, RaidParticipant>();
  private readonly openedAt: number;
  /** `lobbyFromFirstJoin`: when the first trainer joined (the lobby timer's start), null before */
  private firstJoinAt: number | null = null;
  /** the companions' own stream (made with the first of them, so a raid without any draws what it always drew) */
  private companionRng: Rng | null = null;

  constructor(
    readonly hotspot: RaidHotspot,
    private readonly rng: Rng,
    private readonly content: ContentIndex,
    now: number,
    private readonly terrain: Terrain = 'none',
    id: string = randomUUID(),
    /**
     * The Dreamrift's Deep: `catchWindow: false` = the boss beaten ends the raid at once (phase 4, no catch window);
     * `lateJoin: true` = a player may still join while the fight runs (phases 1 and 2), ready at once.
     * `lobbyFromFirstJoin: true` (the Dreamrift's Deep, the Giant Den, and the routes: raids opened long before anybody walks up) = the lobby timer runs from the first join, not from the opening, so the first ready does not
     * start the fight alone and drop the crewmates still in the lobby.
     * `seatScaledHp: true` (route raids) = the boss's max hp is set when the fight starts by the fighters present
     * (`GIANT_SEAT_HP`).
     * `catchAll: true` (the Giant Den) = every participant may catch in the window, whether or not their turn dealt damage
     * (the giant often falls before the last fighter's turn).
     */
    private readonly opts: { readonly catchWindow?: boolean; readonly lateJoin?: boolean; readonly seatScaledHp?: boolean; readonly catchAll?: boolean; readonly lobbyFromFirstJoin?: boolean } = {},
  ) {
    this.id = id;
    this.openedAt = now;
    this.deadlineAt = now + RAID_LOBBY_MS;
    const sp = content.species(hotspot.boss.species);
    const creature = withSyntheticId(newCreature(content, hotspot.boss.species, hotspot.boss.level), `raid:${hotspot.id}`);
    // a giant does not rest: it acts once against every fighter, so a move that restores half its bar would undo more the more trainers come
    const fights = opts.seatScaledHp === true ? creature.moves.filter((m) => content.move(m.id).effect !== 'heal' || content.move(m.id).power > 0) : creature.moves;
    const projected = projectBattler(fights.length > 0 ? { ...creature, moves: fights } : creature, content);
    const maxHp = Math.max(1, Math.floor(calcMaxHp(sp.baseHp, hotspot.boss.level) * hotspot.boss.hpMultiplier));
    this.bossBattler = { ...projected, maxHp, creature: { ...projected.creature, hp: maxHp } };
  }

  /** ONE Side shared by every participant's private BattleState (spec `boss`). */
  get boss(): Side {
    return { kind: 'wild', party: [this.bossBattler], active: 0, trainerId: null, canFlee: false, canCatch: false, mustSwitch: false, consumedItems: [] };
  }

  get hpPct(): number {
    return this.bossBattler.creature.hp / this.bossBattler.maxHp;
  }

  get openedAtMs(): number {
    return this.openedAt;
  }

  /**
   * Side 1 := the shared boss. The boss acts once per participant per round, so its PP is restored to ppMax on
   * every copy-in (Q15): a raid boss never runs dry (core's NPC choice would otherwise end the private battle).
   */
  private withBoss(state: BattleState, boss: Battler): BattleState {
    const s1 = state.sides[1];
    const fresh: Battler = boss.creature.moves.every((m) => m.pp === m.ppMax) ? boss : { ...boss, creature: { ...boss.creature, moves: boss.creature.moves.map((m) => ({ ...m, pp: m.ppMax })) } };
    return { ...state, sides: [state.sides[0], { ...s1, party: [fresh], active: 0, mustSwitch: false }] };
  }

  /** The real trainers in the raid. */
  trainers(): RaidParticipant[] {
    return [...this.participants.values()].filter((p) => p.companion === null);
  }

  /** The companions in the raid. */
  companions(): RaidParticipant[] {
    return [...this.participants.values()].filter((p) => p.companion !== null);
  }

  private yieldSeat(playerId: string): void {
    const own = this.companions().find((p) => p.companion!.ownerId === playerId);
    if (own !== undefined) this.participants.delete(own.playerId);
    if (this.participants.size < RAID_MAX_PLAYERS) return;
    const last = this.companions().at(-1);
    if (last !== undefined) this.participants.delete(last.playerId);
  }

  /** A companion takes a free seat (lobby only, and only beside a real trainer). False when it could not. */
  addCompanion(c: RaidCompanion, now: number): boolean {
    if (this.phase !== 0 || this.trainers().length === 0 || this.participants.size >= RAID_MAX_PLAYERS) return false;
    this.companionRng ??= this.rng.fork();
    if (this.seat(c.id, c.party, Number.MAX_SAFE_INTEGER, now, c) !== 'ok') return false;
    this.participants.get(c.id)!.ready = true;
    return true;
  }

  join(playerId: string, party: readonly CreatureInstance[], badges: number, now: number): RaidJoinResult {
    return this.seat(playerId, party, badges, now, null);
  }

  private seat(playerId: string, party: readonly CreatureInstance[], badges: number, now: number, companion: RaidCompanion | null): RaidJoinResult {
    if (this.participants.has(playerId)) return 'already';
    // a real trainer always finds room: their own ghost steps back for them, else the last companion does
    if (this.phase === 0 && companion === null && badges >= this.hotspot.minBadges) this.yieldSeat(playerId);
    const late = this.opts.lateJoin === true && (this.phase === 1 || this.phase === 2);
    if (this.phase !== 0 && !late) return 'started';
    if (badges < this.hotspot.minBadges) return 'badges';
    if (this.participants.size >= RAID_MAX_PLAYERS) return 'full';
    const battlers = party.slice(0, 6).map((c) => projectBattler(toInstance(c), this.content));
    const active = battlers.findIndex((b) => b.creature.hp > 0);
    if (active === -1) return 'noParty';
    const sides: [Omit<Side, 'mustSwitch' | 'consumedItems'>, Omit<Side, 'mustSwitch' | 'consumedItems'>] = [
      { kind: 'player', party: battlers, active, trainerId: playerId, canFlee: false, canCatch: false },
      { kind: 'wild', party: [this.bossBattler], active: 0, trainerId: null, canFlee: false, canCatch: false },
    ];
    const { state } = createBattle({ id: `${this.id}:${playerId}`, format: 'raid', zoneId: this.hotspot.zoneId, terrain: this.terrain, seed: this.rng.fork().snapshot(), sides }, this.content);
    this.participants.set(playerId, { playerId, ready: late, state, pending: null, damage: 0, caughtAttempted: false, spectator: false, catchRng: state.rng, companion });
    if (this.phase === 0 && this.firstJoinAt === null && this.opts.lobbyFromFirstJoin === true) {
      this.firstJoinAt = now;
      this.deadlineAt = now + RAID_LOBBY_MS;
    }
    return 'ok';
  }

  /**
   * The party a trainer has now, for the one they had when they joined (the lobby lasts, and a potion or a swap in it
   * counts). Lobby only. False when nobody in it can fight.
   */
  reseat(playerId: string, party: readonly CreatureInstance[]): boolean {
    const p = this.participants.get(playerId);
    if (p === undefined || this.phase !== 0) return p !== undefined;
    const battlers = party.slice(0, 6).map((c) => projectBattler(toInstance(c), this.content));
    const active = battlers.findIndex((b) => b.creature.hp > 0);
    if (active === -1) return false;
    if (JSON.stringify(battlers.map((b) => b.creature)) === JSON.stringify(p.state.sides[0].party.map((b) => b.creature))) return true;
    const { state } = createBattle(
      {
        id: p.state.id, format: 'raid', zoneId: this.hotspot.zoneId, terrain: this.terrain, seed: p.state.rng,
        sides: [
          { kind: 'player', party: battlers, active, trainerId: playerId, canFlee: false, canCatch: false },
          { kind: 'wild', party: [this.bossBattler], active: 0, trainerId: null, canFlee: false, canCatch: false },
        ],
      },
      this.content,
    );
    p.state = state;
    return true;
  }

  /** The lobby starts the fight when all present are ready, or RAID_LOBBY_MS elapsed with ≥ 1 ready (tick). */
  ready(playerId: string): void {
    const p = this.participants.get(playerId);
    if (p !== undefined && this.phase === 0) p.ready = true;
  }

  /** Participants still fighting (not spectators). */
  active(): RaidParticipant[] {
    return [...this.participants.values()].filter((p) => !p.spectator).sort((a, b) => (a.playerId < b.playerId ? -1 : 1));
  }

  /** Real trainers still standing: the raid is over when the last of them is down, whoever stands beside them. */
  private standing(): RaidParticipant[] {
    return this.active().filter((p) => p.companion === null);
  }

  /**
   * What a companion does this round: core's trainer AI, and once in the raid it grows giant (the first of them in round 2, the next a round
   * later), so the arena shows it.
   */
  private companionAction(p: RaidParticipant, state: BattleState): Action {
    const a = chooseNpcAction(state, 0, this.content, this.companionRng!);
    if (a.kind !== 'move' || this.round !== this.companions().indexOf(p) + 2) return a;
    const big: Action = { ...a, gigantify: true };
    return validateAction(state, 0, big, this.content) === null ? big : a;
  }

  action(playerId: string, round: number, a: Action): RaidActionResult {
    const p = this.participants.get(playerId);
    if (p === undefined) return 'notParticipant';
    if (this.phase !== 1 && this.phase !== 2) return 'notFighting';
    if (round !== this.round) return 'wrongRound';
    if (p.spectator) return 'actionNotRequired';
    if (p.pending !== null) return 'alreadySubmitted';
    const err = validateAction(this.withBoss(p.state, this.bossBattler), 0, a, this.content);
    if (err !== null) return err;
    p.pending = a;
    return null;
  }

  /** Every active trainer has acted → the round can resolve before its deadline (companions act when it does). */
  allActed(): boolean {
    const act = this.standing();
    return act.length > 0 && act.every((p) => p.pending !== null);
  }

  roundDue(now: number): boolean {
    return (this.phase === 1 || this.phase === 2) && (now >= this.deadlineAt || this.allActed());
  }

  /**
   * Resolves the collecting round WITHOUT mutating the session: each active participant (ascending playerId) acts
   * (its pending action, or the §30.4.3 auto-action) against the boss as left by the previous participant.
   */
  prepareRound(): RaidRound {
    const order: string[] = [];
    const states = new Map<string, BattleState>();
    const events = new Map<string, BattleEvent[]>();
    const actions = new Map<string, Action>();
    const damage = new Map<string, number>();
    const spectators = new Set<string>();
    let boss = this.bossBattler;
    let enraged = this.enraged;
    const enrageEvents: BattleEvent[] = [];
    for (const p of this.active()) {
      if (boss.creature.hp <= 0) break;
      const before = this.withBoss(p.state, boss);
      if (before.ended !== null) {
        // defensive: a private battle that ended while the boss stands leaves its owner spectating
        spectators.add(p.playerId);
        continue;
      }
      const a = p.pending ?? (p.companion !== null ? this.companionAction(p, before) : autoAction(before, 0, this.content));
      const resolveFor = (b: Battler): HeldTurn => {
        const r = resolveTurn(this.withBoss(p.state, b), [a, null], this.content);
        return { result: r, after: keepRaidHp(b, r.state.sides[1].party[0]!, r.events) };
      };
      let turn = resolveFor(boss);
      // a boss never falls before it took its battle form: a blow from above the line that would fell it lands just below
      if (turn.after.creature.hp <= 0) turn = holdForForm(boss, this.content, resolveFor) ?? turn;
      const { result } = turn;
      const after = turn.after;
      const dealt = Math.max(0, boss.creature.hp - after.creature.hp);
      boss = after;
      const evs: BattleEvent[] = [...result.events];
      if (!enraged && boss.creature.hp > 0 && boss.creature.hp / boss.maxHp < RAID_ENRAGE_HP) {
        enraged = true;
        const atk = clampStage(boss.stages.atk + RAID_ENRAGE_ATK_STAGES);
        const clamped = atk !== boss.stages.atk + RAID_ENRAGE_ATK_STAGES;
        boss = { ...boss, stages: { ...boss.stages, atk } };
        enrageEvents.push(
          { t: 'abilityTrigger', who: BOSS_REF, ability: boss.creature.ability, detail: 'enraged' },
          { t: 'statStage', target: BOSS_REF, stat: 'atk', delta: RAID_ENRAGE_ATK_STAGES, after: atk, clamped, source: null, cause: 'ability' },
        );
      }
      order.push(p.playerId);
      states.set(p.playerId, this.withBoss(result.state, boss));
      events.set(p.playerId, evs);
      actions.set(p.playerId, a);
      damage.set(p.playerId, dealt);
      if (result.state.ended !== null && result.state.ended.winner !== 0) spectators.add(p.playerId);
    }
    // everyone sees the enrage in their round events
    if (enrageEvents.length > 0) for (const pid of order) events.get(pid)!.push(...enrageEvents);
    return { round: this.round, order, states, events, actions, damage, boss, enraged, bossDefeated: boss.creature.hp <= 0, spectators };
  }

  /** Applies a prepared round (after the caller's transaction committed) and opens the next one. */
  commitRound(r: RaidRound, now: number): void {
    for (const pid of r.spectators) {
      const p = this.participants.get(pid);
      if (p !== undefined) p.spectator = true;
    }
    for (const pid of r.order) {
      const p = this.participants.get(pid);
      if (p === undefined) continue;
      p.state = r.states.get(pid)!;
      p.catchRng = p.state.rng;
      p.damage += r.damage.get(pid) ?? 0;
      if (r.spectators.has(pid)) p.spectator = true;
    }
    for (const p of this.participants.values()) p.pending = null;
    this.bossBattler = r.boss;
    if (r.enraged && !this.enraged) {
      this.enraged = true;
      if (this.phase === 1) this.phase = 2;
    }
    if (r.bossDefeated) {
      if (this.opts.catchWindow === false) {
        this.end(now);
        return;
      }
      this.phase = 3;
      this.deadlineAt = now + RAID_CATCH_WINDOW_MS;
      return;
    }
    if (this.standing().length === 0) {
      this.end(now);
      return;
    }
    this.round += 1;
    this.deadlineAt = now + RAID_ROUND_MS;
  }

  /** A failed round transaction: the round re-opens with a fresh deadline (pending actions dropped). */
  rejectRound(now: number): void {
    for (const p of this.participants.values()) p.pending = null;
    this.deadlineAt = now + RAID_ROUND_MS;
  }

  /** Whether `tick` would start the fight now. */
  startsNow(now: number, awaiting: readonly string[] = []): boolean {
    if (this.phase !== 0) return false;
    const present = this.trainers();
    const readyCount = present.filter((p) => p.ready).length;
    const everyone = readyCount === present.length && awaiting.every((id) => this.participants.get(id)?.ready === true);
    const lobbyFrom = this.opts.lobbyFromFirstJoin === true ? (this.firstJoinAt ?? now) : this.openedAt;
    return present.length > 0 && (everyone || (now >= lobbyFrom + RAID_LOBBY_MS && readyCount > 0));
  }

  /**
   * Lobby start / catch-window end — the timer-only transitions (no DB). Returns true when the phase changed. The early
   * start (everyone joined is ready) also waits for every id of `awaiting` to have joined and readied (the Dreamrift: the
   * crew's standing members); the lobby timer starts it anyway with one ready.
   */
  tick(now: number, awaiting: readonly string[] = []): boolean {
    if (this.phase === 0) {
      if (this.startsNow(now, awaiting)) {
        for (const p of this.trainers()) if (!p.ready) this.participants.delete(p.playerId); // not ready at the start → out
        if (this.opts.seatScaledHp === true) this.scaleBossToSeats();
        this.phase = 1;
        this.round = 1;
        this.deadlineAt = now + RAID_ROUND_MS;
        return true;
      }
      return false;
    }
    if (this.phase === 3 && now >= this.deadlineAt) {
      this.end(now);
      return true;
    }
    return false;
  }

  /** Giant raids: the boss's bar for the fighters who start (`GIANT_SEAT_HP`), full. */
  private scaleBossToSeats(): void {
    const n = Math.max(1, Math.min(GIANT_SEAT_HP.length, this.trainers().length));
    const share = Math.min(1, GIANT_SEAT_HP[n - 1]! + COMPANION_SEAT_HP * this.companions().length);
    const sp = this.content.species(this.hotspot.boss.species);
    const maxHp = Math.max(1, Math.floor(calcMaxHp(sp.baseHp, this.hotspot.boss.level) * this.hotspot.boss.hpMultiplier * share));
    this.bossBattler = { ...this.bossBattler, maxHp, creature: { ...this.bossBattler.creature, hp: maxHp } };
  }

  /** Whether this much damage earns the raid's pay and its catch try. */
  earns(damage: number): boolean {
    return this.opts.seatScaledHp === true ? damage >= this.bossBattler.maxHp * RAID_EARN_SHARE : damage > 0;
  }

  /** Participants eligible for the catch window: they earned it. */
  catchAttempt(playerId: string, orb: string): 'ok' | 'noWindow' | 'already' | 'notParticipant' | 'unknownOrb' {
    const p = this.participants.get(playerId);
    if (p === undefined || (!this.earns(p.damage) && this.opts.catchAll !== true)) return 'notParticipant';
    if (this.phase !== 3) return 'noWindow';
    if (p.caughtAttempted) return 'already';
    try {
      this.content.orb(orb);
    } catch (_e) {
      return 'unknownOrb';
    }
    p.caughtAttempted = true;
    return 'ok';
  }

  /** In the catch window with a try of their own still to spend. */
  mayTry(playerId: string): boolean {
    const p = this.participants.get(playerId);
    return p !== undefined && this.phase === 3 && !p.caughtAttempted && (this.earns(p.damage) || this.opts.catchAll === true);
  }

  /** The try could not be written down: it did not happen. */
  catchFailed(playerId: string): void {
    const p = this.participants.get(playerId);
    if (p !== undefined && this.phase === 3) p.caughtAttempted = false;
  }

  /**
   * Phase C1: a participant's private battle with the shared boss copied in — the `battleResync { battleId: raidId }`
   * a participant receives when the fight starts (the client seeds its battle view from it). Null for a stranger.
   */
  viewFor(playerId: string): BattleState | null {
    const p = this.participants.get(playerId);
    return p === undefined ? null : this.withBoss(p.state, this.bossBattler);
  }

  /**
   * The catch window's battle for one participant: the §2.15 roll's pre-state (lead at full HP, the boss at 1 HP — a
   * defeated boss counts as 1 HP — nobody switching, not ended). `canCatch` is true only while the participant may
   * still `raidCatch` (damage > 0, no attempt yet). Sent as `battleResync` when the window opens (Phase C1).
   */
  catchStateFor(playerId: string, allowed = true): BattleState | null {
    const p = this.participants.get(playerId);
    if (p === undefined) return null;
    return this.catchState(p, allowed && (this.earns(p.damage) || this.opts.catchAll === true) && !p.caughtAttempted);
  }

  private catchState(p: RaidParticipant, canCatch: boolean): BattleState {
    const lead = p.state.sides[0].party.find((b) => b.creature.hp > 0) ?? p.state.sides[0].party[0]!;
    const healedLead: Battler = { ...lead, creature: { ...lead.creature, hp: lead.maxHp } };
    const boss1: Battler = { ...this.bossBattler, creature: { ...this.bossBattler.creature, hp: 1 } };
    const s0 = p.state.sides[0];
    return {
      ...p.state,
      ended: null,
      rng: p.catchRng,
      sides: [
        { ...s0, party: [healedLead], active: 0, canCatch, mustSwitch: false },
        { ...p.state.sides[1], party: [boss1], active: 0, mustSwitch: false },
      ],
    };
  }

  /**
   * The §2.15 roll for an accepted attempt: core's catch with H = 1 (a defeated boss counts as 1 HP), the boss's
   * status bonus and the participant's orb, run as a catch-only `resolveTurn` on a copy of their private battle.
   */
  rollCatch(playerId: string, orb: string): CatchRoll {
    const p = this.participants.get(playerId)!;
    const state = this.catchState(p, true);
    const result = resolveTurn(state, [{ kind: 'catch', orb }, null], this.content);
    p.catchRng = result.state.rng;
    const caught = result.events.some((e) => e.t === 'catchResult' && e.caught);
    const b = this.bossBattler.creature;
    const creature = newCreature(this.content, b.speciesId, b.level, { ability: b.ability, isAlpha: b.isAlpha });
    return { caught, events: result.events, stateDigest: digestBattleState(result.state), creature };
  }

  leave(playerId: string, now: number = this.openedAt): void {
    if (!this.participants.has(playerId)) return;
    if (this.phase === 0) {
      this.participants.delete(playerId);
      if (this.trainers().length === 0) {
        // nobody to stand beside: the companions go too, and the next trainer's lobby starts afresh
        this.participants.clear();
        this.firstJoinAt = null;
      }
      return;
    }
    const p = this.participants.get(playerId)!;
    p.spectator = true;
    p.pending = null;
    // everyone gone or fainted before the boss → over, no rewards
    if ((this.phase === 1 || this.phase === 2) && this.standing().length === 0) this.end(now);
  }

  /** phase 4 */
  end(now: number): void {
    this.phase = 4;
    this.endedAt = now;
  }

  /** The window closed before any fight started. */
  closeUnstarted(now: number): boolean {
    if (this.phase !== 0) return false;
    this.end(now);
    return true;
  }

  toState(now: number): RaidView {
    const damageBoard: Record<string, number> = {};
    for (const p of this.participants.values()) damageBoard[p.playerId] = p.damage;
    const seats: Record<string, RaidSeatView> = {};
    for (const p of this.participants.values()) {
      const s0 = p.state.sides[0];
      const b = s0.party[s0.active];
      if (b === undefined) continue;
      const out = s0.party.every((x) => x.creature.hp <= 0);
      seats[p.playerId] = {
        ...(p.companion !== null ? { name: p.companion.name } : {}),
        species: b.creature.speciesId, form: b.form ?? '', shiny: b.creature.isShiny === true,
        hpPct: b.maxHp > 0 ? Math.max(0, Math.min(1, b.creature.hp / b.maxHp)) : 0,
        giant: b.volatile.giant !== undefined, fainted: out || p.spectator,
      };
    }
    const until = this.phase === 4 ? 0 : Math.max(0, this.deadlineAt - now);
    return {
      id: this.id,
      bossSpecies: this.hotspot.boss.species,
      bossLevel: this.hotspot.boss.level,
      hpPct: Math.max(0, Math.min(1, this.hpPct)),
      phase: this.phase,
      roundEndsInMs: Math.min(0xffff, Math.round(until)),
      damageBoard,
      seats,
      x: this.hotspot.x,
      z: this.hotspot.z,
    };
  }
}

/**
 * Giant raids: one hit per fighter of a resolved round (round order): the move its battler used, what it took off the
 * boss, and whether its battler grew giant or is giant. A fighter that used no move (a switch, an item) still gets a
 * row with `move: null`, so its seat can show it acted.
 */
export function raidFeedHits(round: RaidRound): RaidFeedHit[] {
  const hits: RaidFeedHit[] = [];
  for (const pid of round.order) {
    const evs = round.events.get(pid) ?? [];
    let move: string | null = null;
    let crit = false;
    let effectiveness = 1;
    let grew = false;
    for (const e of evs) {
      if (e.t === 'moveUsed' && e.who.side === 0 && move === null) move = e.move;
      else if (e.t === 'damage' && e.target.side === 1 && e.cause === 'move') { crit = crit || e.crit; effectiveness = e.effectiveness; }
      else if (e.t === 'giantStart' && e.who.side === 0) grew = true;
    }
    const st = round.states.get(pid);
    const me = st === undefined ? undefined : st.sides[0].party[st.sides[0].active];
    hits.push({ playerId: pid, move, damage: round.damage.get(pid) ?? 0, crit, effectiveness, grew, giant: me?.volatile.giant !== undefined });
  }
  return hits;
}

/**
 * The shared boss after one participant's turn. Its whole battler carries on (hp, stages, status, a battle form and the
 * form's stats), but a battle form changing mid-turn runs core's `refreshDerived`, which sets `maxHp` back to the
 * species' own and caps hp there: the raid's multiplied hp would collapse (and read as a full bar). The raid's max hp is
 * put back and the hp recounted from the turn's events: exact up to the change (`hpAfter`), by amounts after it. A boss
 * the private battle saw fall stays fallen.
 */
export function keepRaidHp(before: Battler, after: Battler, events: readonly BattleEvent[]): Battler {
  if (after.maxHp === before.maxHp) return after;
  let hp = before.creature.hp;
  let changed = false;
  for (const e of events) {
    if (e.t === 'formChange' && e.who.side === 1) changed = true;
    else if (e.t === 'damage' && e.target.side === 1) hp = changed ? hp - e.amount : e.hpAfter;
    else if (e.t === 'heal' && e.target.side === 1) hp = changed ? hp + e.amount : e.hpAfter;
  }
  const kept = after.creature.hp <= 0 ? 0 : Math.max(1, Math.min(before.maxHp, hp));
  return { ...after, maxHp: before.maxHp, creature: { ...after.creature, hp: kept } };
}

/** One participant's resolved turn against the shared boss (the boss as `keepRaidHp` left it). */
interface HeldTurn {
  readonly result: ReturnType<typeof resolveTurn>;
  readonly after: Battler;
}

/**
 * The line (hpBelowPct) of the battle form the boss would still take by itself (a wild side: a Majin or automatic form,
 * its held item in place), or null: none, or already taken.
 */
export function pendingFormLine(boss: Battler, content: ContentIndex): number | null {
  if (boss.form !== undefined) return null;
  const f = formsOf(content.species(boss.creature.speciesId)).find((x) => x.kind !== 'tenjin' && x.hpBelowPct !== undefined && (x.heldItem === undefined || x.heldItem === boss.creature.heldItem));
  return f?.hpBelowPct ?? null;
}

/**
 * A raid boss always shows its battle form before it falls (`.design/dreamrift.md`: the Deep is a two-phase fight). A
 * raid boss's bar is many times its own, but a blow (a crit, a lowered Defense, a 4× weakness) can still take it from
 * above its form line straight to 0, and core changes a form only in a battler still standing. When that happens the
 * same turn (same actions, same rng) is resolved again from a bar big enough to survive it (the raid's, then ×4, ×16:
 * throwaway probes that only measure the blow from their damage and heal events), and once more from the hp that lands
 * the blow just below the line (never above a full bar unless the blow alone exceeds it): the boss stands there, in its
 * form. Null (the first result stands) when the boss has
 * no form left to take, was already below the line, or the held turn still fells it (a heal of the boss's own before
 * the blow, which caps the bar).
 */
export function holdForForm(boss: Battler, content: ContentIndex, resolveFor: (b: Battler) => HeldTurn): HeldTurn | null {
  const line = pendingFormLine(boss, content);
  if (line === null || boss.creature.hp * 100 < boss.maxHp * line) return null;
  let blow: number | null = null;
  for (let hp = boss.maxHp, k = 0; k < 3 && blow === null; hp *= 4, k++) {
    const probe = resolveFor({ ...boss, creature: { ...boss.creature, hp } });
    if (probe.result.state.sides[1].party[0]!.creature.hp <= 0) continue;
    let d = 0;
    for (const e of probe.result.events) {
      if (e.t === 'damage' && e.target.side === 1) d += e.amount;
      else if (e.t === 'heal' && e.target.side === 1) d -= e.amount;
    }
    blow = Math.max(0, d);
  }
  if (blow === null) return null;
  const below = Math.max(1, Math.ceil((boss.maxHp * line) / 100) - 1);
  // from a full bar at most (an hp above it reads as more than full to core: only a blow past the whole bar needs it)
  const held = resolveFor({ ...boss, creature: { ...boss.creature, hp: blow < boss.maxHp ? Math.min(boss.maxHp, blow + below) : blow + below } });
  return held.after.creature.hp > 0 && held.after.form !== undefined ? held : null;
}

// ─── the room-side runner ─────────────────────────────────────────────────────

export interface RaidHost {
  send(playerId: string, msg: ServerMessage): void;
  /** fight start/end for a participant: userData.battleId / PlayerState.inBattle / presence battle (raidId or null) */
  setFighting(playerId: string, raidId: string | null): void;
  /** false when another battle has the trainer: the raid starts without them (absent: always free) */
  free?(playerId: string): boolean;
  /** refresh the room's per-player inventory cache */
  onInventory(playerId: string, inventory: Readonly<Record<string, number>>): void;
  /** the Giant Den: a catch inserted this creature (after its transaction committed) */
  onCaught?(playerId: string, creature: CreatureInstance): void;
  /** the trainer's name while they are in the room (whom a ghost's owner hears about) */
  nameOf?(playerId: string): string | undefined;
}

export interface RaidDeps {
  readonly repos: Repos & { readonly db: Db };
  readonly content: ContentIndex;
  readonly clock: () => number;
  readonly log: Logger;
  readonly zone: ZoneDef;
  readonly host: RaidHost;
  /**
   * The Dreamrift's Deep: the raid pays nothing and writes nothing (no money, exp, quests, faction points or audit);
   * when the boss falls every participant gets `battleEnd { battleId: raidId, winner 0 }` with empty rewards.
   */
  readonly noRewards?: boolean;
  /** The Dreamrift's Deep: the players the lobby waits for before an early start (see `RaidSession.tick`) */
  readonly awaiting?: () => readonly string[];
  /**
   * The Giant Den: the catch orb is the den's own (`joinWith` `catchOrb`), never taken from the bag; `beforeCatch` runs
   * in a successful catch's transaction before the creature is inserted and may throw to refuse it (the week's legend).
   */
  readonly virtualOrbs?: boolean;
  /**
   * The routes and Ewa Utopia: who steps up beside the trainers in the lobby (`game/raidCompanions.ts`), asked once somebody joins; and what
   * the raid pays, it pays each trainer once a UTC day (`raidDoneFlag`): after that they fight along, without pay or a catch try.
   */
  readonly companions?: (trainers: readonly string[]) => Promise<readonly RaidCompanion[]>;
  readonly beforeCatch?: (tx: Parameters<Parameters<Db['transaction']>[0]>[0], playerId: string, creature: Omit<CreatureInstance, 'id'>) => Promise<void>;
}

type RaidErr = { readonly code: 'notFound' | 'notAllowed' | 'busy' | 'internal'; readonly detail: string | null };

/** One raid of one room: joins (DB reads), rounds (one transaction each), catches, rewards. */
export class RaidRunner {
  private resolving = false;
  /** per-participant inventory snapshots (item/orb balance checks at action time), refreshed after each round */
  private readonly inventory = new Map<string, Record<string, number>>();
  /** challenge modes: each participant's active run (no entry: none) */
  private readonly challenge = new Map<string, ChallengeMode>();
  /** challenge modes: participants whose run already spent this zone's first encounter (no catch window for them) */
  private readonly catchSpent = new Set<string>();
  private closing = false;
  /** once-a-day raids: the participants this raid already paid today (when they joined) */
  private readonly paid = new Set<string>();
  /** the companions were asked for (again after the lobby emptied) */
  private asked = false;
  /** the trainers who joined with their own party and bag: both are read again when the fight starts */
  private readonly fromSave = new Set<string>();
  private starting = false;

  constructor(
    readonly session: RaidSession,
    private readonly deps: RaidDeps,
  ) {}

  get id(): string {
    return this.session.id;
  }

  isParticipant(playerId: string): boolean {
    return this.session.participants.has(playerId);
  }

  /** In the lobby, on their feet in the fight, or before the fallen boss with an orb still to throw: nothing else starts for them. */
  holds(playerId: string): boolean {
    const p = this.session.participants.get(playerId);
    if (p === undefined || p.spectator || this.session.phase === 4) return false;
    return this.session.phase !== 3 || (this.session.mayTry(playerId) && !this.catchSpent.has(playerId));
  }

  /** Where the raid stands for one trainer, for a connection that comes back: their fight, or the catch they have not tried yet. Null when it has nothing for them. */
  resyncFor(playerId: string): ServerMessage | null {
    const s = this.session;
    const state = this.fighting(playerId) ? s.viewFor(playerId) : s.mayTry(playerId) ? s.catchStateFor(playerId, !this.catchSpent.has(playerId)) : null;
    return state === null ? null : { type: 'battleResync', battleId: s.id, state, stateDigest: digestBattleState(state) };
  }

  fighting(playerId: string): boolean {
    const p = this.session.participants.get(playerId);
    return p !== undefined && (this.session.phase === 1 || this.session.phase === 2) && !p.spectator;
  }

  async join(playerId: string, now: number): Promise<RaidErr | null> {
    const { repos } = this.deps;
    const loaded = await repos.db.transaction(async (tx) => ({
      party: await repos.creatures.party(tx, playerId),
      badges: await repos.progress.badges(tx, playerId),
      inventory: await repos.inventory.all(tx, playerId),
      flags: await repos.progress.flags(tx, playerId),
    }));
    const r = this.session.join(playerId, loaded.party, loaded.badges.length, now);
    if (r !== 'ok') return { code: r === 'already' ? 'busy' : 'notAllowed', detail: r };
    this.inventory.set(playerId, loaded.inventory);
    this.fromSave.add(playerId);
    // challenge modes: the run's rules follow the participant into the raid (the catch counts as the zone's encounter)
    const run = challengeActive(loaded.flags);
    this.challenge.delete(playerId);
    this.catchSpent.delete(playerId);
    if (run !== null) {
      this.challenge.set(playerId, run);
      if (loaded.flags.includes(challengeMetFlag(this.deps.zone.id))) this.catchSpent.add(playerId);
    }
    this.paid.delete(playerId);
    if (this.oncePerDay && loaded.flags.includes(raidDoneFlag(this.session.hotspot.id, dayKey(now)))) {
      this.paid.add(playerId);
      this.catchSpent.add(playerId);
    }
    await this.fillSeats(now);
    return null;
  }

  private get oncePerDay(): boolean {
    return this.deps.companions !== undefined;
  }

  /** This raid paid the participant earlier today: they help, for nothing. */
  helpsOnly(playerId: string): boolean {
    return this.paid.has(playerId);
  }

  private async fillSeats(now: number): Promise<void> {
    if (this.deps.companions === undefined || this.asked) return;
    this.asked = true;
    try {
      for (const c of await this.deps.companions(this.session.trainers().map((p) => p.playerId))) this.session.addCompanion(c, now);
    } catch (e) {
      this.deps.log.error({ err: e, raidId: this.session.id }, 'raid companions failed');
    }
  }

  /**
   * The Dreamrift: a join with a ready-made party (the member's run copies) and no bag (items are refused `noItem`);
   * nothing is read from the database and no badge gate applies.
   */
  joinWith(playerId: string, party: readonly CreatureInstance[], now: number, opts: { readonly catchOrb?: string } = {}): RaidErr | null {
    const r = this.session.join(playerId, party, Number.MAX_SAFE_INTEGER, now);
    if (r !== 'ok') return { code: r === 'already' ? 'busy' : 'notAllowed', detail: r };
    // the Giant Den: one catch with the den's orb (the Dreamrift: nothing to catch)
    this.inventory.set(playerId, opts.catchOrb !== undefined ? { [opts.catchOrb]: 1 } : {});
    this.fromSave.delete(playerId);
    this.challenge.delete(playerId);
    if (opts.catchOrb !== undefined) this.catchSpent.delete(playerId);
    else this.catchSpent.add(playerId);
    // a late joiner (the fight already runs): fighting at once, with its private battle to seed the view from
    const s = this.session;
    if (s.phase === 1 || s.phase === 2) {
      this.deps.host.setFighting(playerId, s.id);
      const state = s.viewFor(playerId);
      if (state !== null) this.deps.host.send(playerId, { type: 'battleResync', battleId: s.id, state, stateDigest: digestBattleState(state) });
    }
    return null;
  }

  ready(playerId: string): RaidErr | null {
    if (!this.session.participants.has(playerId)) return { code: 'notFound', detail: null };
    this.session.ready(playerId);
    return null;
  }

  action(playerId: string, round: number, a: Action): RaidErr | null {
    const inv = this.inventory.get(playerId);
    if (a.kind === 'item' && (inv?.[a.item] ?? 0) < 1) return { code: 'notAllowed', detail: 'noItem' };
    // Hardcore: no bag items in battle
    if (a.kind === 'item' && this.challenge.get(playerId) === 'hardcore') return { code: 'notAllowed', detail: 'noItem' };
    const r = this.session.action(playerId, round, a);
    if (r === null) return null;
    return { code: r === 'notParticipant' ? 'notFound' : 'notAllowed', detail: r };
  }

  leave(playerId: string): void {
    const wasFighting = this.fighting(playerId);
    this.session.leave(playerId, this.deps.clock());
    if (this.session.phase === 0 && this.session.participants.size === 0) this.asked = false;
    if (wasFighting) this.deps.host.setFighting(playerId, null);
    if (this.session.phase === 4) this.releaseFighters();
  }

  private releaseFighters(): void {
    for (const p of this.session.trainers()) this.deps.host.setFighting(p.playerId, null);
  }

  private trainerIds(): string[] {
    return this.session.trainers().map((p) => p.playerId).sort();
  }

  /** `battleResync { battleId: raidId, state, stateDigest }` to every trainer (fight start, catch window). */
  private resyncAll(stateOf: (playerId: string) => BattleState | null): void {
    const s = this.session;
    for (const pid of this.trainerIds()) {
      const state = stateOf(pid);
      if (state !== null) this.deps.host.send(pid, { type: 'battleResync', battleId: s.id, state, stateDigest: digestBattleState(state) });
    }
  }

  /** Room tick step 7: lobby start, deadlines (one transaction per round), catch window end. Never overlaps itself. */
  async tick(now: number): Promise<void> {
    const s = this.session;
    if (this.starting) return;
    const before = s.phase;
    if (before === 0 && this.fromSave.size > 0 && s.startsNow(now, this.deps.awaiting?.() ?? [])) {
      this.starting = true;
      try {
        await this.freshParties();
      } finally {
        this.starting = false;
      }
      // whoever changed their mind meanwhile: the lobby goes on, and nobody is held for a fight that did not start
      if (!s.startsNow(now, this.deps.awaiting?.() ?? [])) return this.releaseFighters();
    }
    if (s.tick(now, this.deps.awaiting?.() ?? [])) {
      if (before === 0 && s.phase === 1) {
        for (const p of s.trainers()) this.deps.host.setFighting(p.playerId, s.id);
        // Phase C1: each fighter's private battle, so the client has a BattleState to seed its battle view from
        this.resyncAll((pid) => s.viewFor(pid));
      }
      if (s.phase === 4) this.releaseFighters();
      return;
    }
    if (this.resolving || !s.roundDue(now)) return;
    this.resolving = true;
    try {
      await this.resolveRound(now);
    } finally {
      this.resolving = false;
    }
  }

  /**
   * The fight is about to start: from here the save is not edited over REST (`setFighting`), and each trainer fights with
   * the party and bag they have now. Who has another battle, or nobody left who can fight, stays out.
   */
  private async freshParties(): Promise<void> {
    const s = this.session;
    const { repos, host, log } = this.deps;
    const going = s.trainers().filter((p) => p.ready && this.fromSave.has(p.playerId)).map((p) => p.playerId).sort();
    const free = going.filter((pid) => host.free?.(pid) !== false);
    for (const pid of free) host.setFighting(pid, s.id);
    let read: Map<string, { party: CreatureInstance[]; inventory: Record<string, number> }>;
    try {
      read = await repos.db.transaction(async (tx) => {
        await repos.players.lockMany(tx, free);
        const out = new Map<string, { party: CreatureInstance[]; inventory: Record<string, number> }>();
        for (const pid of free) out.set(pid, { party: await repos.creatures.party(tx, pid), inventory: await repos.inventory.all(tx, pid) });
        return out;
      });
    } catch (e) {
      log.error({ err: e, raidId: s.id }, 'raid: the parties could not be read again');
      read = new Map();
    }
    for (const pid of going) {
      const now = read.get(pid);
      if (now !== undefined) this.inventory.set(pid, now.inventory);
      if (now !== undefined && s.reseat(pid, now.party)) continue;
      this.leave(pid);
      host.setFighting(pid, null);
      host.send(pid, { type: 'error', code: 'notAllowed', detail: now === undefined ? 'inBattle' : 'noParty' });
    }
  }

  /** §30.4.3 applied to a raid round: resolve (pure) → persist in ONE transaction → commit → send. */
  private async resolveRound(now: number): Promise<void> {
    const s = this.session;
    const { repos, log } = this.deps;
    let round: RaidRound;
    try {
      round = s.prepareRound();
    } catch (e) {
      log.error({ err: e, raidId: s.id }, 'raid round threw — raid over');
      s.end(now);
      this.releaseFighters();
      return;
    }
    const rewardsFor = round.bossDefeated && this.deps.noRewards !== true ? s.trainers().filter((p) => s.earns(p.damage + (round.damage.get(p.playerId) ?? 0))).map((p) => p.playerId) : [];
    const trainer = new Set(this.trainerIds());
    type Out = { inventory: Record<string, number>; money: number | null; updated: CreatureInstance[]; trainerExp: number | null; trainerLevel: number | null; rewards: RewardsSummary | null; quest: QuestProgressEntry[]; failed?: boolean; flags: string[] };
    let outs: Map<string, Out>;
    try {
      outs = await repos.db.transaction(async (tx) => {
        const res = new Map<string, Out>();
        const touched = [...new Set([...round.order.filter((pid) => trainer.has(pid)), ...rewardsFor])].sort();
        let paidOne: string | null = null;
        await repos.players.lockMany(tx, touched);
        for (const pid of touched) {
          const o: Out = { inventory: {}, money: null, updated: [], trainerExp: null, trainerLevel: null, rewards: null, quest: [], flags: [] };
          const st = round.states.get(pid);
          const prev = s.participants.get(pid)?.state;
          if (st !== undefined && prev !== undefined) {
            // creature rows: only the fields battle may change (the row is the truth between rounds)
            for (let i = 0; i < st.sides[0].party.length; i++) {
              // Gigantify: a giant battler's row gets its hp outside the giant form (by ratio to its own max hp)
              const a = creatureOutsideGiant(st.sides[0].party[i]!);
              const b = prev.sides[0].party[i] === undefined ? undefined : creatureOutsideGiant(prev.sides[0].party[i]!);
              if (!isPersistedId(a.id) || (b !== undefined && JSON.stringify(a) === JSON.stringify(b))) continue;
              const row = await repos.creatures.recordById(tx, a.id);
              if (row === null || row.ownerId !== pid) continue;
              const after = persistableAfterBattle(a);
              const cur = toInstance(row);
              // challenge modes: a creature that faints in an active run has fallen for good
              const falls = this.challenge.has(pid) && after.hp === 0 && !isFallen(cur);
              const merged: CreatureInstance = {
                ...cur,
                hp: after.hp,
                moves: after.moves,
                status: after.status,
                exp: after.exp,
                level: after.level,
                heldItem: heldAfterTurn(cur.heldItem, b === undefined ? after.heldItem : b.heldItem, after.heldItem),
                ...(after.honor !== undefined ? { honor: after.honor } : {}),
                ...(falls ? { ribbons: [...cur.ribbons, FALLEN_RIBBON] } : {}),
              };
              await repos.creatures.update(tx, merged);
              if (falls) await plantFlower(tx, repos, pid, s.hotspot, merged, new Date(now));
              o.updated.push(merged);
            }
            // challenge modes: nothing left that has not fallen ends the run
            if (this.challenge.has(pid)) {
              const mourned = await failIfNothingLeft(tx, repos, pid);
              if (mourned !== null) {
                await repos.progress.setFlags(tx, pid, [CHALLENGE_FAILED_FLAG], new Date(this.deps.clock()));
                o.updated.push(...mourned);
                o.failed = true;
                this.challenge.delete(pid);
              }
            }
            // consumables used this round
            for (const ev of round.events.get(pid) ?? []) {
              if (ev.t !== 'itemUsed' || ev.who.side !== 0 || ev.consumedHeld) continue;
              // one trainer's bag never stops everybody's round
              o.inventory[ev.item] = await repos.inventory.add(tx, pid, ev.item, -1).catch((e: unknown) => {
                if (isPersistError(e, 'InsufficientItems')) return 0;
                throw e;
              });
            }
          }
          // companions: whoever fought it was there when it fell, paid today or not
          if (rewardsFor.includes(pid)) {
            const fought = (st ?? prev)?.sides[0].party.filter((b) => b.participated && isPersistedId(b.creature.id)).map((b) => b.creature.id) ?? [];
            await raidedTogether(tx, repos, pid, fought, s.hotspot.boss.species, s.hotspot.zoneId, new Date(now));
          }
          const today = dayKey(now);
          const held = rewardsFor.includes(pid) && this.oncePerDay ? await repos.progress.flags(tx, pid) : [];
          if (held.includes(raidDoneFlag(s.hotspot.id, today))) o.rewards = { money: 0, items: {}, trainerExp: 0, ratingDelta: null, badge: null };
          else if (rewardsFor.includes(pid)) {
            paidOne ??= pid;
            if (this.oncePerDay) {
              o.flags.push(raidDoneFlag(s.hotspot.id, today));
              await repos.progress.clearFlags(tx, pid, oldRaidFlags(s.hotspot.id, today, held));
              await repos.progress.setFlags(tx, pid, o.flags, new Date(now));
            }
            const money = raidMoney(s.hotspot.boss.level, rewardsFor.length);
            o.money = await repos.players.addMoney(tx, pid, money);
            const exp = await repos.players.addTrainerExp(tx, pid, TRAINER_EXP.raidClear);
            o.trainerExp = exp.trainerExp;
            o.trainerLevel = exp.trainerLevel;
            o.rewards = { money, items: {}, trainerExp: TRAINER_EXP.raidClear, ratingDelta: null, badge: null };
            o.quest = await advanceQuests(tx, repos, pid, [{ kind: 'battle', format: 'raid' }, { kind: 'raidClear' }], now);
            // Majin vs Tenjin seasons: a raid cleared earns the trainer's side its points
            await repos.factions.award(tx, seasonAt(now).number, pid, FACTION_POINTS.raidClear);
            await repos.audit.write(tx, { actorId: pid, action: 'raid.clear', subject: s.id, detail: { hotspot: s.hotspot.id, damage: (s.participants.get(pid)?.damage ?? 0) + (round.damage.get(pid) ?? 0) } }, new Date(now));
          }
          if (Object.keys(o.inventory).length > 0) this.inventory.set(pid, await repos.inventory.all(tx, pid));
          res.set(pid, o);
        }
        // the owners of the ghosts that stood here hear of it when they come back
        const beside = paidOne === null ? undefined : this.deps.host.nameOf?.(paidOne);
        if (beside !== undefined) for (const p of s.companions()) if (p.companion!.ownerId !== null) await repos.ghosts.record(tx, p.companion!.ownerId, beside, s.hotspot.zoneId, true, new Date(now), 'raid');
        return res;
      });
    } catch (e) {
      log.error({ err: e, raidId: s.id }, 'raid round transaction failed');
      s.rejectRound(now);
      for (const pid of round.order) if (trainer.has(pid)) this.deps.host.send(pid, { type: 'error', code: 'internal', detail: 'turnRejected' });
      return;
    }
    // commit succeeded: only now does the raid advance
    s.commitRound(round, now);
    // giant raids: what every fighter did this round, so each client plays the OTHER trainers' turns on its arena
    const hits = raidFeedHits(round);
    for (const pid of round.order) {
      if (!trainer.has(pid)) continue;
      const st = round.states.get(pid)!;
      this.deps.host.send(pid, { type: 'raidEvents', raidId: s.id, round: round.round, events: round.events.get(pid) ?? [], stateDigest: digestBattleState(st) });
      if (round.spectators.has(pid)) this.deps.host.setFighting(pid, null);
    }
    if (hits.length > 0) for (const pid of this.trainerIds()) this.deps.host.send(pid, { type: 'raidFeed', raidId: s.id, round: round.round, hits });
    // Phase C1: the catch window opened — every participant gets its catch battle (canCatch = may still raidCatch)
    if (s.phase === 3) this.resyncAll((pid) => s.catchStateFor(pid, !this.catchSpent.has(pid)));
    // the Dreamrift's Deep: the boss fell; the summary card closes on an empty battleEnd (the run pays its own rewards)
    if (round.bossDefeated && this.deps.noRewards === true) {
      for (const pid of this.trainerIds()) this.deps.host.send(pid, { type: 'battleEnd', battleId: s.id, outcome: { winner: 0 }, rewards: { money: 0, items: {}, trainerExp: 0, ratingDelta: null, badge: null } });
    }
    for (const [pid, o] of outs) {
      // challenge modes: the run failed in this round
      if (o.failed === true) this.deps.host.send(pid, { type: 'progressionDelta', badges: null, trainerExp: null, trainerLevel: null, rating: null, dexSeen: null, dexCaught: null, flags: [CHALLENGE_FAILED_FLAG], questProgress: null });
      if (Object.keys(o.inventory).length > 0 || o.money !== null || o.updated.length > 0) {
        this.deps.host.send(pid, { type: 'inventoryDelta', items: o.inventory, money: o.money, creaturesAdded: [], creaturesRemoved: [], creaturesUpdated: o.updated });
      }
      if (Object.keys(o.inventory).length > 0) this.deps.host.onInventory(pid, this.inventory.get(pid) ?? {});
      if (o.trainerExp !== null || o.quest.length > 0 || o.flags.length > 0) {
        this.deps.host.send(pid, {
          type: 'progressionDelta',
          badges: null,
          trainerExp: o.trainerExp,
          trainerLevel: o.trainerLevel,
          rating: null,
          dexSeen: null,
          dexCaught: null,
          flags: o.flags.length > 0 ? o.flags : null,
          questProgress: o.quest.length > 0 ? o.quest : null,
        });
      }
      // raid rewards ride battleEnd with battleId = raidId (the spine has no raid-end variant)
      if (o.rewards !== null) this.deps.host.send(pid, { type: 'battleEnd', battleId: s.id, outcome: { winner: 0 }, rewards: o.rewards });
    }
    if (s.phase === 3 || s.phase === 4) this.releaseFighters();
  }

  /** `raidCatch { orb }`: one attempt per participant with damage > 0 during the window; orb consumed either way. */
  async catchAttempt(playerId: string, orb: string): Promise<RaidErr | null> {
    const s = this.session;
    const inv = this.inventory.get(playerId);
    // challenge modes: this zone's first encounter was already spent in the run
    if (this.catchSpent.has(playerId)) return { code: 'notAllowed', detail: 'cannotCatch' };
    if (s.participants.has(playerId) && s.phase === 3 && (inv?.[orb] ?? 0) < 1 && !(s.participants.get(playerId)?.caughtAttempted ?? false)) return { code: 'notAllowed', detail: 'noOrb' };
    const r = s.catchAttempt(playerId, orb);
    if (r !== 'ok') return { code: r === 'notParticipant' ? 'notFound' : 'notAllowed', detail: r };
    const roll = s.rollCatch(playerId, orb);
    const { repos, clock, zone } = this.deps;
    const nowMs = clock();
    const now = new Date(nowMs);
    let outcome: { inventory: Record<string, number>; added: CreatureInstance[]; placement: Record<string, 'party' | 'box'>; newDex: boolean; quest: QuestProgressEntry[] };
    try {
      outcome = await repos.db.transaction(async (tx) => {
        await repos.players.lock(tx, playerId);
        // challenge modes: the attempt spends the zone's first encounter of the run
        if (this.challenge.has(playerId)) await repos.progress.setFlags(tx, playerId, [challengeMetFlag(zone.id)], now);
        const left = this.deps.virtualOrbs === true ? 0 : await repos.inventory.add(tx, playerId, orb, -1);
        const added: CreatureInstance[] = [];
        const placement: Record<string, 'party' | 'box'> = {};
        let newDex = false;
        let quest: QuestProgressEntry[] = [];
        if (roll.caught) {
          if (this.deps.beforeCatch !== undefined) await this.deps.beforeCatch(tx, playerId, roll.creature);
          const records = await repos.creatures.byOwner(tx, playerId);
          const used = new Set(records.filter((c) => c.slotKind === 'party').map((c) => c.slotIndex));
          let idx = -1;
          for (let i = 0; i < 6; i++) {
            if (!used.has(i)) {
              idx = i;
              break;
            }
          }
          const inserted = await repos.creatures.insert(tx, { ...roll.creature, ownerId: playerId, caughtAt: { zoneId: zone.id, at: nowMs } }, idx === -1 ? { kind: 'box', index: 'nextBox' } : { kind: 'party', index: idx });
          added.push(toInstance(inserted));
          placement[inserted.id] = idx === -1 ? 'box' : 'party';
          await repos.progress.markSeen(tx, playerId, roll.creature.speciesId, now, { zone: zone.id });
          newDex = (await repos.progress.markCaught(tx, playerId, roll.creature.speciesId, roll.creature.isAlpha, now)).newSpecies;
          const exp = TRAINER_EXP.catch + (newDex ? TRAINER_EXP.catchNewSpecies : 0);
          await repos.players.addTrainerExp(tx, playerId, exp);
          quest = await advanceQuests(tx, repos, playerId, [{ kind: 'catch', species: roll.creature.speciesId, isAlpha: roll.creature.isAlpha }, { kind: 'dex', caught: await repos.progress.caughtCount(tx, playerId) }, { kind: 'party', size: (await repos.creatures.party(tx, playerId)).length }], nowMs);
        }
        await repos.audit.write(tx, { actorId: playerId, action: 'raid.catch', subject: s.id, detail: { orb, caught: roll.caught } }, now);
        return { inventory: this.deps.virtualOrbs === true ? {} : { [orb]: left }, added, placement, newDex, quest };
      });
    } catch (e) {
      this.deps.log.info({ err: e, raidId: s.id }, 'raid catch transaction failed');
      if (isPersistError(e, 'InsufficientItems')) return { code: 'notAllowed', detail: 'noOrb' };
      if (e instanceof Error && e.message === 'legendCaught') return { code: 'notAllowed', detail: 'legendCaught' };
      const saved = await savedCatch(repos, playerId, 'raid.catch', s.id, now, orb);
      if (saved === null) {
        // nothing was written and no orb spent: the try is still theirs
        s.catchFailed(playerId);
        return { code: 'internal', detail: null };
      }
      outcome = { inventory: this.deps.virtualOrbs === true ? {} : { [orb]: saved.left }, added: saved.added, placement: saved.placement, newDex: false, quest: [] };
    }
    const inv2 = this.deps.virtualOrbs === true ? { ...(this.inventory.get(playerId) ?? {}), [orb]: 0 } : { ...(this.inventory.get(playerId) ?? {}), ...outcome.inventory };
    this.inventory.set(playerId, inv2);
    this.deps.host.onInventory(playerId, inv2);
    this.deps.host.send(playerId, { type: 'raidEvents', raidId: s.id, round: Math.max(1, s.round), events: roll.events, stateDigest: roll.stateDigest });
    this.deps.host.send(playerId, { type: 'inventoryDelta', items: outcome.inventory, money: null, creaturesAdded: outcome.added, creaturesRemoved: [], creaturesUpdated: [], placement: outcome.placement });
    if (roll.caught) {
      this.deps.host.send(playerId, {
        type: 'progressionDelta',
        badges: null,
        trainerExp: null,
        trainerLevel: null,
        rating: null,
        dexSeen: [roll.creature.speciesId],
        dexCaught: [roll.creature.speciesId],
        flags: null,
        questProgress: outcome.quest.length > 0 ? outcome.quest : null,
      });
      const caught = outcome.added[0];
      if (caught !== undefined) this.deps.host.onCaught?.(playerId, caught);
    }
    return null;
  }

  /** The room drops a finished raid after it lingered (phase 4 + RAID_LINGER_MS), or an unstarted one at window end. */
  finished(now: number): boolean {
    const s = this.session;
    return s.phase === 4 && s.endedAt !== null && now - s.endedAt >= RAID_LINGER_MS;
  }

  close(now: number): void {
    if (this.closing) return;
    this.closing = true;
    if (this.session.phase !== 4) this.session.end(now);
    this.releaseFighters();
  }
}
