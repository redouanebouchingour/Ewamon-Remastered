/**
 * The Dreamrift (`.design/dreamrift.md` §2) — one run of a crew, pure: no Colyseus, no I/O, no clock (every call that
 * needs the time takes `now`). The room (rooms/DreamriftRoom.ts) feeds it what happens (picks, battles won and lost,
 * caches, the stair, relics, the Deep's raid) and sends `toView(player)` as `dreamState` after every change.
 *
 * - **Crew**: 1..`DREAMRIFT_CREW_MAX` members in joining order, one leader (the opener; the next member when the leader
 *   leaves the gathering). Gathering: members pick 1..3 party creatures and ready up; the leader begins once every
 *   present member is ready (a member away from the room at the start is dropped from the crew).
 * - **Copies**: at `begin` each pick becomes a copy at exactly level 50 (core `atLevel`: healed once), synthetic id
 *   `dream:<creatureId>`. hp, pp and status carry from battle to battle; only caches, relics and descents restore them.
 *   A held relic replaces the copy's held item for the run.
 * - **Floors** 0..2 (strata): echoes (open → fighting by one member, locked for the others → beaten), caches (crew-wide),
 *   the Waking Stair (opens when every echo is beaten; every living member is then offered the floor's relics), the
 *   descend countdown (refused while any member fights; no battle starts while it runs). Floor 3 is the Deep: the
 *   room's raid; the boss beaten = cleared.
 * - **Woken**: every copy of a member fainted (they stay as a spectator). Everyone woken (or gone) ends the run; so does
 *   the clock (`maxRunMs`, `faded`) and the crew leaving (`abandoned`).
 * - **depth** = the deepest floor reached, +1 for a clear (0..4).
 */
import { DREAMRIFT, DREAM_RELICS, isFallen } from '@ewa/content';
import { atLevel, calcMaxHp, removeStatus } from '@ewa/core';
import type { ContentIndex, CreatureInstance } from '@ewa/core';
import { DREAMRIFT_CREW_MAX, DREAMRIFT_FLOORS, DREAMRIFT_LEVEL, DREAMRIFT_PICKS } from '@ewa/protocol';
import type { DreamCopyView, DreamEchoState, DreamEndReason, DreamMemberView, DreamPhase, DreamRefusal, DreamResult, DreamStateView } from '@ewa/protocol';
import { toInstance } from './battleSession';
import { CREW_IDLE_MS, newWork } from './crew';
import type { CrewWork } from './crew';

/** The defaults of content `DREAMRIFT` (the room passes content's values). */
export const DREAM_DESCEND_MS = 8_000;
export const DREAM_MAX_RUN_MS = 45 * 60_000;

/** The run relics (server effects); every other relic id is a held relic (an ordinary held item put on one copy). */
export const RUN_RELICS = ['dream_spring', 'dream_hush_lantern', 'dream_second_wind', 'dream_deep_breath', 'dream_kinship'] as const;
export type RunRelic = (typeof RUN_RELICS)[number];
export function isRunRelic(id: string): id is RunRelic {
  return (RUN_RELICS as readonly string[]).includes(id);
}

/** Relic effects (brief §3.5) and cache effects. */
export const SPRING_HEAL = 0.15;
export const KINSHIP_HEAL = 0.1;
export const CACHE_SPRING_HEAL = 0.3;
export const CACHE_EMBER_HP = 0.25;
/** Second Wind: the descent's floor with it (content `DREAM_RELICS` dream_second_wind, effect `descentFloor`). */
export const SECOND_WIND_FLOOR = ((): number => {
  const e = DREAM_RELICS.find((r) => r.id === 'dream_second_wind')?.effect;
  return e?.kind === 'descentFloor' ? e.fraction : 1;
})();

export type DreamCacheKind = 'spring' | 'ether' | 'ember';

/** The run's healing numbers (fractions of max hp); `DREAM_RULES` is the game's, the balance simulation varies them. */
export interface DreamRules {
  /**
   * "An echo, beaten, gives back what it took": after an echo win each of the winner's copies regains this share of the
   * hp that battle took from it (a copy that fell in it stands again, its status cured). Content `DREAMRIFT.echoGiveBack`.
   */
  readonly echoGiveBack: number;
  /**
   * "The dream shifts": on every descent every copy, a fallen one too, comes back to at least this share of its max hp
   * (status cured when it stood up again). Content `DREAMRIFT.descentFloor`; 0 = off.
   */
  readonly descentFloor: number;
  /** with Second Wind the descent's floor is this instead (when higher) */
  readonly secondWindFloor: number;
  readonly spring: number;
  readonly kinship: number;
  readonly cacheSpring: number;
  readonly cacheEmber: number;
}

export const DREAM_RULES: DreamRules = Object.freeze({
  echoGiveBack: DREAMRIFT.echoGiveBack,
  descentFloor: DREAMRIFT.descentFloor,
  secondWindFloor: SECOND_WIND_FLOOR,
  spring: SPRING_HEAL,
  kinship: KINSHIP_HEAL,
  cacheSpring: CACHE_SPRING_HEAL,
  cacheEmber: CACHE_EMBER_HP,
});

/** One floor as the run needs it (built from content `dreamriftDay(dayKey).floors[i]` by the room). */
export interface DreamFloorPlan {
  readonly index: number;
  readonly zoneId: string;
  readonly deep: boolean;
  /** echo ids in content order (`<zoneId>.echo<n>`), none in the Deep */
  readonly echoes: readonly string[];
  readonly caches: readonly { readonly id: string; readonly kind: DreamCacheKind }[];
  /** the relic ids offered when the stair opens (none in the Deep) */
  readonly relics: readonly string[];
}

export interface DreamRunOptions {
  readonly runId: string;
  readonly code: string;
  readonly dayKey: string;
  readonly floors: readonly DreamFloorPlan[];
  readonly content: ContentIndex;
  readonly descendMs?: number;
  readonly maxRunMs?: number;
  /** the balance simulation's rule variants (default `DREAM_RULES`) */
  readonly rules?: Partial<DreamRules>;
}

export interface DreamMember {
  readonly playerId: string;
  /** what they did in this run, and when last (rooms/crew.ts) */
  readonly work: CrewWork;
  name: string;
  body: string;
  ready: boolean;
  present: boolean;
  /** a consented leave: out of the run (no rewards; the run keeps their name on the board) */
  left: boolean;
  inBattle: boolean;
  /** gathering: the party creatures picked (ids), in pick order */
  picks: string[];
  /** from `begin`: the copies, in pick order */
  copies: CreatureInstance[];
  /** relic ids taken, oldest first */
  relics: string[];
  /** the stair is open and this member has not chosen this floor's relic yet */
  relicPending: boolean;
}

interface EchoEntry {
  state: DreamEchoState;
  /** the member fighting it (state `fighting`) */
  fightingBy: string | null;
  /** the name shown: who fights it or who beat it */
  by: string | null;
}

export type DreamOk = { readonly ok: true };
export type DreamErr = { readonly ok: false; readonly refusal: DreamRefusal };
export type DreamResultOf<T = object> = (DreamOk & T) | DreamErr;

const OK: DreamOk = { ok: true };
const no = (refusal: DreamRefusal): DreamErr => ({ ok: false, refusal });

/** The run's end, for the end transaction. */
export interface DreamOutcome {
  readonly reason: DreamEndReason;
  readonly depth: number;
  readonly cleared: boolean;
  readonly timeMs: number;
}

/** A copy's synthetic id. */
export function dreamCopyId(creatureId: string): string {
  return `dream:${creatureId}`;
}

export class DreamRun {
  readonly runId: string;
  readonly code: string;
  readonly dayKey: string;
  readonly floors: readonly DreamFloorPlan[];
  readonly descendMs: number;
  readonly maxRunMs: number;
  readonly rules: DreamRules;
  private readonly content: ContentIndex;

  phase: DreamPhase = 'gathering';
  floor = 0;
  /** the deepest floor reached (0..3) */
  deepest = 0;
  cleared = false;
  startedAt: number | null = null;
  endedAt: number | null = null;
  reason: DreamEndReason | null = null;
  leaderId: string;
  /** the leader who began the run (the record's leader, even if the lead passed on later) */
  founderId: string | null = null;
  /** joining order; the record keeps every member who was in the crew at the start */
  readonly crew: DreamMember[] = [];
  private echoes = new Map<string, EchoEntry>();
  private caches = new Map<string, string | null>();
  stairOpen = false;
  descendAt: number | null = null;
  relicOffer: readonly string[] = [];
  /** per recipient: their result once the end transaction committed */
  private readonly results = new Map<string, DreamResult>();
  /** when each floor was first reached (floor 0: the begin); a run that did not clear is timed to its deepest floor */
  private readonly reachedAt: number[] = [];
  /**
   * Crew-wide effects (a cache, Kinship) that reached a member while they fought: their battle's result would overwrite
   * them, so they wait and land on top of it when the battle (or their raid fight) ends, if the member still stands.
   */
  private readonly queued = new Map<string, ((m: DreamMember) => void)[]>();

  constructor(o: DreamRunOptions, leader: { readonly playerId: string; readonly name: string; readonly body: string }) {
    if (o.floors.length !== DREAMRIFT_FLOORS) throw new RangeError(`a dream has ${DREAMRIFT_FLOORS} floors`);
    this.runId = o.runId;
    this.code = o.code;
    this.dayKey = o.dayKey;
    this.floors = o.floors;
    this.content = o.content;
    this.descendMs = o.descendMs ?? DREAM_DESCEND_MS;
    this.maxRunMs = o.maxRunMs ?? DREAM_MAX_RUN_MS;
    this.rules = { ...DREAM_RULES, ...(o.rules ?? {}) };
    this.leaderId = leader.playerId;
    this.addMember(leader);
    this.enterFloor(0);
  }

  // ─── crew ───────────────────────────────────────────────────────────────────

  member(playerId: string): DreamMember | undefined {
    return this.crew.find((m) => m.playerId === playerId);
  }

  /** Members still in the run (not left). */
  inRun(): DreamMember[] {
    return this.crew.filter((m) => !m.left);
  }

  /** A member who still fights: in the run, not woken. */
  living(m: DreamMember): boolean {
    return !m.left && !this.woken(m);
  }

  /** Every copy fainted (only once the run began). */
  woken(m: DreamMember): boolean {
    return this.phase !== 'gathering' && m.copies.length > 0 && m.copies.every((c) => c.hp <= 0);
  }

  get full(): boolean {
    return this.crew.length >= DREAMRIFT_CREW_MAX;
  }

  /** Gathering: a new member (refusals for the lobby: `full`, `started`). */
  /** Somebody the leader sent home does not walk back in by the code. */
  private readonly sentHome = new Set<string>();

  /** No place for this player: the crew is full, or they were sent home. */
  closedTo(playerId: string): boolean {
    return this.full || this.sentHome.has(playerId);
  }

  join(p: { readonly playerId: string; readonly name: string; readonly body: string }): 'ok' | 'full' | 'started' | 'already' {
    if (this.member(p.playerId) !== undefined) return 'already';
    if (this.phase !== 'gathering') return 'started';
    if (this.closedTo(p.playerId)) return 'full';
    this.addMember(p);
    return 'ok';
  }

  private addMember(p: { readonly playerId: string; readonly name: string; readonly body: string }): void {
    this.crew.push({ work: newWork(), playerId: p.playerId, name: p.name, body: p.body, ready: false, present: false, left: false, inBattle: false, picks: [], copies: [], relics: [], relicPending: false });
  }

  setPresent(playerId: string, present: boolean): void {
    const m = this.member(playerId);
    if (m !== undefined) m.present = present;
  }

  /**
   * The member did something: a step, a word, a choice, a turn. `part`: it counts as taking part in the floor the crew is on, which is
   * what a depth pays for (a word alone does not).
   */
  acted(playerId: string, now: number, part = true): void {
    const m = this.member(playerId);
    if (m === undefined || m.left) return;
    m.work.lastAct = now;
    if (part && (this.phase === 'floor' || this.phase === 'deep')) m.work.did.add(this.floor);
  }

  /** In the run, here, not fighting, and nothing from them for `CREW_IDLE_MS`. */
  idle(m: DreamMember, now: number): boolean {
    return (this.phase === 'floor' || this.phase === 'deep') && !m.left && m.present && !m.inBattle && now - m.work.lastAct >= CREW_IDLE_MS;
  }

  /** Who stands still, as one word: the room sends the crew a new view when it changes. */
  idleOnes(now: number): string {
    return this.crew.filter((m) => this.idle(m, now)).map((m) => m.playerId).join();
  }

  /** `by` sends `playerId` home. The room closes the seat; the leave that follows takes them out of the crew. */
  sendHome(by: string, playerId: string, now: number): DreamResultOf {
    const from = this.member(by);
    const m = this.member(playerId);
    if (from === undefined || from.left || m === undefined || m.left || m === from || this.phase === 'ended') return no('phase');
    const leads = by === this.leaderId;
    if (this.phase === 'gathering') {
      if (!leads) return no('notLeader');
      this.sentHome.add(playerId);
      return OK;
    }
    if (!leads && playerId !== this.leaderId) return no('notLeader');
    if (!this.idle(m, now)) return no('notIdle');
    m.work.sentHome = true;
    return OK;
  }

  /** Whom the end pays: everybody still in the run, and whoever was sent home from it (for what they did). */
  toBePaid(): DreamMember[] {
    return this.crew.filter((m) => !m.left || m.work.sentHome);
  }

  /** Whether they took part in the floor that made this depth (1..4). */
  tookPart(playerId: string, depth: number): boolean {
    return this.member(playerId)?.work.did.has(depth - 1) === true;
  }

  setInBattle(playerId: string, inBattle: boolean): void {
    const m = this.member(playerId);
    if (m !== undefined) m.inBattle = inBattle;
  }

  /**
   * A member leaves for good (a consented leave, or a seat that expired). Gathering: they are out of the crew (the
   * leader passes to the next member). In a run: they are out of it (`left`). Returns true when the run ended by it.
   */
  leave(playerId: string, now: number): boolean {
    const m = this.member(playerId);
    if (m === undefined) return false;
    if (this.phase === 'gathering') {
      this.crew.splice(this.crew.indexOf(m), 1);
      if (this.leaderId === playerId && this.crew.length > 0) this.leaderId = this.crew[0]!.playerId;
      return false;
    }
    if (this.phase === 'ended') return false;
    m.left = true;
    m.ready = false;
    m.relicPending = false;
    if (this.leaderId === playerId) {
      const next = this.inRun()[0];
      if (next !== undefined) this.leaderId = next.playerId;
    }
    return this.checkEnd(now);
  }

  // ─── gathering ──────────────────────────────────────────────────────────────

  /** The creatures `playerId` brings: 1..3 distinct ids of their party (a fallen creature never fights). */
  pick(playerId: string, ids: readonly string[], party: readonly CreatureInstance[]): DreamResultOf {
    const m = this.member(playerId);
    if (m === undefined) return no('phase');
    if (this.phase !== 'gathering') return no('phase');
    const distinct = new Set(ids);
    if (ids.length < 1 || ids.length > DREAMRIFT_PICKS || distinct.size !== ids.length) return no('badPicks');
    for (const id of ids) {
      const c = party.find((x) => x.id === id);
      if (c === undefined || isFallen(c)) return no('badPicks');
    }
    m.picks = [...ids];
    m.ready = false;
    return OK;
  }

  ready(playerId: string, ready: boolean): DreamResultOf {
    const m = this.member(playerId);
    if (m === undefined || this.phase !== 'gathering') return no('phase');
    if (ready && m.picks.length === 0) return no('notReady');
    m.ready = ready;
    return OK;
  }

  /**
   * The leader starts the run: every present member picked and ready (`notReady`); members away from the room are
   * dropped. `parties` maps each staying member to their party now (the picks are re-checked against it: a creature
   * deposited or released since the pick is `badPicks`). The copies are made here, healed once.
   */
  begin(playerId: string, parties: ReadonlyMap<string, readonly CreatureInstance[]>, now: number): DreamResultOf {
    if (this.phase !== 'gathering') return no('phase');
    if (playerId !== this.leaderId) return no('notLeader');
    const present = this.crew.filter((m) => m.present);
    if (present.length === 0 || !present.some((m) => m.playerId === playerId)) return no('notReady');
    if (present.some((m) => !m.ready || m.picks.length === 0)) return no('notReady');
    for (const m of present) {
      const party = parties.get(m.playerId) ?? [];
      for (const id of m.picks) {
        const c = party.find((x) => x.id === id);
        if (c === undefined || isFallen(c)) return no('badPicks');
      }
    }
    for (const m of [...this.crew]) if (!m.present) this.crew.splice(this.crew.indexOf(m), 1);
    for (const m of this.crew) {
      const party = parties.get(m.playerId)!;
      m.copies = m.picks.map((id) => {
        const c = party.find((x) => x.id === id)!;
        return { ...atLevel(toInstance(c), DREAMRIFT_LEVEL, this.content), id: dreamCopyId(c.id) };
      });
    }
    this.phase = 'floor';
    this.startedAt = now;
    for (const m of this.crew) m.work.lastAct = now;
    this.reachedAt[0] = now;
    this.founderId = playerId;
    return OK;
  }

  // ─── floors ─────────────────────────────────────────────────────────────────

  get plan(): DreamFloorPlan {
    return this.floors[this.floor]!;
  }

  private enterFloor(index: number): void {
    this.floor = index;
    this.deepest = Math.max(this.deepest, index);
    const f = this.plan;
    this.echoes = new Map(f.echoes.map((id) => [id, { state: 'open', fightingBy: null, by: null }]));
    this.caches = new Map(f.caches.map((c) => [c.id, null]));
    this.stairOpen = false;
    this.descendAt = null;
    this.relicOffer = [];
    for (const m of this.crew) m.relicPending = false;
    if (this.phase !== 'gathering' && this.phase !== 'ended') this.phase = f.deep ? 'deep' : 'floor';
  }

  echoState(id: string): DreamEchoState | null {
    return this.echoes.get(id)?.state ?? null;
  }

  isCache(id: string): boolean {
    return this.caches.has(id);
  }

  cacheTaken(id: string): boolean {
    return (this.caches.get(id) ?? null) !== null;
  }

  /** May this member start a battle now (an echo, the grass)? */
  canFight(playerId: string): DreamResultOf {
    const m = this.member(playerId);
    if (m === undefined || (this.phase !== 'floor' && this.phase !== 'deep')) return no('phase');
    if (this.woken(m) || m.left) return no('woken');
    if (m.inBattle) return no('inBattle');
    if (this.descendAt !== null) return no('phase');
    return OK;
  }

  /** The member's copies as they fight (the living ones first keep their order: core leads with the first standing one). */
  partyOf(playerId: string): CreatureInstance[] {
    return (this.member(playerId)?.copies ?? []).map((c) => ({ ...c, moves: c.moves.map((mv) => ({ ...mv })), status: [...c.status] }));
  }

  /** Claims an open echo of this floor for `playerId`'s battle (locked for the crew until `endBattle`). */
  claimEcho(playerId: string, echoId: string): DreamResultOf {
    const can = this.canFight(playerId);
    if (!can.ok) return can;
    if (this.phase !== 'floor') return no('phase');
    const e = this.echoes.get(echoId);
    if (e === undefined) return no('phase');
    if (e.state === 'beaten') return no('beaten');
    if (e.state === 'fighting') return no('echoBusy');
    e.state = 'fighting';
    e.fightingBy = playerId;
    e.by = this.member(playerId)!.name;
    return OK;
  }

  /** The battle for a claimed echo could not start: the echo is open again. */
  releaseEcho(echoId: string): void {
    const e = this.echoes.get(echoId);
    if (e === undefined || e.state !== 'fighting') return;
    e.state = 'open';
    e.fightingBy = null;
    e.by = null;
  }

  /**
   * A battle of `playerId` ended: their copies take the battle's final hp / pp / status / held item (`after`, matched by
   * id). A won echo is beaten (Kinship heals the crewmates holding it; the last echo opens the stair); a won battle
   * heals the winner holding Dream Spring. Returns true when the run ended by it (everyone woken).
   */
  endBattle(playerId: string, after: readonly CreatureInstance[], won: boolean, echoId: string | null, now: number): boolean {
    const m = this.member(playerId);
    if (m === undefined) return false;
    m.inBattle = false;
    const before = m.copies;
    this.applyAfter(m, after);
    if (echoId !== null && won && this.rules.echoGiveBack > 0 && this.echoes.get(echoId)?.fightingBy === playerId) this.giveBack(m, before, this.rules.echoGiveBack);
    this.flushQueued(m);
    if (echoId !== null) {
      const e = this.echoes.get(echoId);
      if (e !== undefined && e.state === 'fighting' && e.fightingBy === playerId) {
        if (won) {
          e.state = 'beaten';
          e.fightingBy = null;
          e.by = m.name;
          for (const other of this.crew) if (other !== m && this.living(other) && other.relics.includes('dream_kinship')) this.crewEffect(other, (x) => this.healLiving(x, this.rules.kinship));
        } else {
          e.state = 'open';
          e.fightingBy = null;
          e.by = null;
        }
      }
    }
    if (won && this.living(m) && m.relics.includes('dream_spring')) this.healLiving(m, this.rules.spring);
    if (echoId !== null && won) this.maybeOpenStair();
    return this.checkEnd(now);
  }

  /**
   * The Deep's raid: a participant's copies after a round (or when it ended); effects queued while they fought land
   * once they no longer fight. Returns true when the run ended by it.
   */
  updateCopies(playerId: string, after: readonly CreatureInstance[], now: number): boolean {
    const m = this.member(playerId);
    if (m === undefined) return false;
    this.applyAfter(m, after);
    if (!m.inBattle) this.flushQueued(m);
    return this.checkEnd(now);
  }

  /**
   * The Deep's raid moved: the boss's fall first (a clear, even when the crew's last copy fell in the same round),
   * then every participant's copies. Returns true when the run is over.
   */
  raidUpdate(parts: readonly { readonly playerId: string; readonly after: readonly CreatureInstance[] }[], bossFell: boolean, now: number): boolean {
    if (bossFell) this.clear(now);
    for (const p of parts) this.updateCopies(p.playerId, p.after, now);
    return this.phase === 'ended';
  }

  /** A crew-wide effect on `m`: now, or when their battle ends if they fight. */
  private crewEffect(m: DreamMember, f: (x: DreamMember) => void): void {
    if (m.inBattle) this.queued.set(m.playerId, [...(this.queued.get(m.playerId) ?? []), f]);
    else f(m);
  }

  private flushQueued(m: DreamMember): void {
    const q = this.queued.get(m.playerId);
    if (q === undefined) return;
    this.queued.delete(m.playerId);
    if (this.living(m)) for (const f of q) f(m);
  }

  private applyAfter(m: DreamMember, after: readonly CreatureInstance[]): void {
    m.copies = m.copies.map((c) => {
      const a = after.find((x) => x.id === c.id);
      if (a === undefined) return c;
      return { ...c, hp: Math.max(0, a.hp), moves: c.moves.map((mv) => ({ ...mv, pp: a.moves.find((x) => x.id === mv.id)?.pp ?? mv.pp })), status: [...removeStatus(a.status, 'confuse')], heldItem: a.heldItem };
    });
  }

  /** Every copy (a fallen one too, its status cured) comes back to at least `frac` of its max hp. */
  private raiseTo(m: DreamMember, frac: number): void {
    m.copies = m.copies.map((c) => {
      const to = Math.max(1, Math.floor(this.maxHp(c) * frac));
      return c.hp >= to ? c : { ...c, hp: to, ...(c.hp <= 0 ? { status: [] } : {}) };
    });
  }

  /** Each copy regains `frac` of the hp it lost since `before` (a copy that fell stands again, its status cured). */
  private giveBack(m: DreamMember, before: readonly CreatureInstance[], frac: number): void {
    m.copies = m.copies.map((c) => {
      const b = before.find((x) => x.id === c.id);
      if (b === undefined || c.hp >= b.hp) return c;
      const hp = c.hp + Math.floor((b.hp - c.hp) * frac);
      if (hp <= 0) return c;
      return { ...c, hp, ...(c.hp <= 0 ? { status: [] } : {}) };
    });
  }

  private maxHp(c: CreatureInstance): number {
    return calcMaxHp(this.content.species(c.speciesId).baseHp, c.level);
  }

  /** Every standing copy of `m` heals `frac` of its max hp (a fainted one stays down). */
  private healLiving(m: DreamMember, frac: number): void {
    m.copies = m.copies.map((c) => (c.hp <= 0 ? c : { ...c, hp: Math.min(this.maxHp(c), c.hp + Math.max(1, Math.floor(this.maxHp(c) * frac))) }));
  }

  /** The first fainted copy of `m` wakes at `frac` of its max hp (status cured). */
  private wakeOne(m: DreamMember, frac: number): void {
    const i = m.copies.findIndex((c) => c.hp <= 0);
    if (i < 0) return;
    const c = m.copies[i]!;
    m.copies[i] = { ...c, hp: Math.max(1, Math.floor(this.maxHp(c) * frac)), status: [] };
  }

  private restorePp(m: DreamMember): void {
    m.copies = m.copies.map((c) => ({ ...c, status: c.hp > 0 ? [] : c.status, moves: c.moves.map((mv) => ({ ...mv, pp: mv.ppMax })) }));
  }

  private maybeOpenStair(): void {
    if (this.stairOpen || this.plan.deep) return;
    if (![...this.echoes.values()].every((e) => e.state === 'beaten')) return;
    this.stairOpen = true;
    this.relicOffer = [...this.plan.relics];
    for (const m of this.crew) m.relicPending = this.relicOffer.length > 0 && this.living(m);
  }

  /** Test / dev hook: every echo of this floor counts as beaten (the stair opens). */
  beatAllEchoes(): void {
    for (const e of this.echoes.values()) {
      e.state = 'beaten';
      e.fightingBy = null;
    }
    this.maybeOpenStair();
  }

  /** A cache of this floor, taken by a living member: its effect on every living member. */
  takeCache(playerId: string, cacheId: string): DreamResultOf {
    const m = this.member(playerId);
    if (m === undefined || (this.phase !== 'floor' && this.phase !== 'deep')) return no('phase');
    if (!this.living(m)) return no('woken');
    if (m.inBattle) return no('inBattle');
    if (!this.caches.has(cacheId)) return no('phase');
    if (this.caches.get(cacheId) !== null) return no('beaten');
    const kind = this.plan.caches.find((c) => c.id === cacheId)!.kind;
    this.caches.set(cacheId, m.name);
    for (const x of this.crew) {
      if (!this.living(x)) continue;
      if (kind === 'spring') this.crewEffect(x, (y) => this.healLiving(y, this.rules.cacheSpring));
      else if (kind === 'ether') this.crewEffect(x, (y) => this.restorePp(y));
      else this.crewEffect(x, (y) => this.wakeOne(y, this.rules.cacheEmber));
    }
    return OK;
  }

  /** A living member takes one of the floor's offered relics; a held relic goes on one of their living copies. */
  chooseRelic(playerId: string, relicId: string, holderId: string | null): DreamResultOf {
    const m = this.member(playerId);
    if (m === undefined || (this.phase !== 'floor' && this.phase !== 'deep')) return no('phase');
    if (!this.living(m)) return no('woken');
    if (!m.relicPending || !this.relicOffer.includes(relicId)) return no('noRelic');
    if (!isRunRelic(relicId)) {
      const i = m.copies.findIndex((c) => c.id === holderId && c.hp > 0);
      if (i < 0) return no('badHolder');
      m.copies[i] = { ...m.copies[i]!, heldItem: relicId };
    }
    m.relics.push(relicId);
    m.relicPending = false;
    return OK;
  }

  /** A living member at the open stair: the countdown (idempotent while it runs). Refused while anyone fights. */
  requestDescend(playerId: string, now: number): DreamResultOf {
    const m = this.member(playerId);
    if (m === undefined || this.phase !== 'floor') return no('phase');
    if (!this.living(m)) return no('woken');
    if (!this.stairOpen) return no('sealed');
    if (this.crew.some((x) => !x.left && x.inBattle)) return no('inBattle');
    if (this.descendAt === null) this.descendAt = now + this.descendMs;
    return OK;
  }

  /**
   * The timers: the dream fades at `maxRunMs`; a countdown that ran out pulls the crew down (an offer not taken goes to
   * the first relic: a run relic, or a held one on the first standing copy). Returns what changed.
   */
  tick(now: number): { readonly descended: boolean; readonly ended: boolean } {
    if (this.phase === 'gathering' || this.phase === 'ended') return { descended: false, ended: false };
    if (this.startedAt !== null && now >= this.startedAt + this.maxRunMs) {
      this.end('faded', now);
      return { descended: false, ended: true };
    }
    if (this.descendAt !== null && now >= this.descendAt && this.phase === 'floor') {
      if (this.crew.some((x) => !x.left && x.inBattle)) return { descended: false, ended: false };
      this.descend(now);
      return { descended: true, ended: false };
    }
    return { descended: false, ended: false };
  }

  private descend(now: number): void {
    for (const m of this.crew) {
      if (!m.relicPending) continue;
      const first = this.relicOffer[0];
      const holder = m.copies.find((c) => c.hp > 0)?.id ?? null;
      if (first !== undefined) this.chooseRelic(m.playerId, first, holder);
      m.relicPending = false;
    }
    this.enterFloor(this.floor + 1);
    if (this.reachedAt[this.floor] === undefined) this.reachedAt[this.floor] = now;
    for (const m of this.crew) {
      if (!this.living(m)) continue;
      // the dream shifts: every copy, a fallen one too, comes back to the descent's floor (Second Wind: a higher one)
      const floor = Math.max(this.rules.descentFloor, m.relics.includes('dream_second_wind') ? this.rules.secondWindFloor : 0);
      if (floor > 0) this.raiseTo(m, floor);
      if (m.relics.includes('dream_deep_breath')) this.restorePp(m);
    }
  }

  /** The Deep's boss fell: the dream is cleared. */
  clear(now: number): void {
    if (this.phase !== 'deep') return;
    this.cleared = true;
    this.end('cleared', now);
  }

  private checkEnd(now: number): boolean {
    if (this.phase === 'gathering' || this.phase === 'ended') return false;
    const staying = this.inRun();
    if (staying.length === 0) {
      this.end('abandoned', now);
      return true;
    }
    if (staying.every((m) => this.woken(m))) {
      this.end('woken', now);
      return true;
    }
    return false;
  }

  /** Ends the run (once). */
  end(reason: DreamEndReason, now: number): void {
    if (this.phase === 'ended') return;
    this.phase = 'ended';
    this.reason = reason;
    this.endedAt = now;
    this.descendAt = null;
    for (const m of this.crew) {
      m.relicPending = false;
      m.inBattle = false;
    }
    for (const e of this.echoes.values()) if (e.state === 'fighting') this.releaseEchoEntry(e);
  }

  private releaseEchoEntry(e: EchoEntry): void {
    e.state = 'open';
    e.fightingBy = null;
    e.by = null;
  }

  /** 0..4: the deepest floor reached, +1 for a clear. */
  get depth(): number {
    return Math.min(4, this.deepest + (this.cleared ? 1 : 0));
  }

  /**
   * The run's time on the board: a clear is timed to the clear; a run that did not clear to the moment it reached its
   * deepest floor (lingering there after, or leaving, never beats a crew that got there sooner); depth 0 to its end.
   */
  get timeMs(): number {
    if (this.startedAt === null) return 0;
    const reached = this.reachedAt[this.deepest];
    const until = this.cleared || this.deepest === 0 || reached === undefined ? (this.endedAt ?? this.startedAt) : reached;
    return Math.max(0, until - this.startedAt);
  }

  outcome(): DreamOutcome | null {
    if (this.phase !== 'ended' || this.reason === null) return null;
    return { reason: this.reason, depth: this.depth, cleared: this.cleared, timeMs: this.timeMs };
  }

  /** The end transaction committed: each recipient's result (rank, rewards). */
  setResult(playerId: string, r: DreamResult): void {
    this.results.set(playerId, r);
  }

  hasRelic(playerId: string, relic: RunRelic): boolean {
    return this.member(playerId)?.relics.includes(relic) === true;
  }

  // ─── the view ───────────────────────────────────────────────────────────────

  private copyView(c: CreatureInstance): DreamCopyView {
    return {
      id: c.id,
      speciesId: c.speciesId,
      nickname: c.nickname,
      level: c.level,
      hp: Math.max(0, c.hp),
      maxHp: this.maxHp(c),
      status: c.status.find((s) => s !== 'confuse') ?? null,
      relic: c.heldItem !== null && !isRunRelic(c.heldItem) && c.heldItem.startsWith('dream_') ? c.heldItem : null,
    };
  }

  private memberView(m: DreamMember, parties: ReadonlyMap<string, readonly CreatureInstance[]>, now: number): DreamMemberView {
    let picks: DreamCopyView[];
    if (this.phase === 'gathering') {
      // before the start: what each pick will be (a level-50 healed copy), from the member's party as last read
      const party = parties.get(m.playerId) ?? [];
      picks = m.picks.flatMap((id) => {
        const c = party.find((x) => x.id === id);
        return c === undefined ? [] : [this.copyView({ ...atLevel(toInstance(c), DREAMRIFT_LEVEL, this.content), id: dreamCopyId(c.id) })];
      });
    } else picks = m.copies.map((c) => this.copyView(c));
    return {
      playerId: m.playerId,
      name: m.name,
      body: m.body,
      leader: m.playerId === this.leaderId,
      ready: m.ready,
      present: m.present && !m.left,
      ...(this.idle(m, now) ? { idle: true as const } : {}),
      woken: this.woken(m) || m.left,
      inBattle: m.inBattle,
      picks,
      relics: m.relics.slice(0, 8),
      relicPending: m.relicPending,
    };
  }

  /** The `dreamState` snapshot for `playerId` (only `result` differs between recipients). */
  toView(playerId: string, now: number, parties: ReadonlyMap<string, readonly CreatureInstance[]> = new Map()): DreamStateView {
    return {
      type: 'dreamState',
      runId: this.runId,
      dayKey: this.dayKey,
      code: this.code,
      phase: this.phase,
      floor: this.floor,
      zoneId: this.plan.zoneId,
      startedAt: this.startedAt,
      now,
      fadesAt: this.startedAt === null ? null : this.startedAt + this.maxRunMs,
      crew: this.crew.map((m) => this.memberView(m, parties, now)),
      echoes: [...this.echoes.entries()].map(([id, e]) => ({ id, state: e.state, by: e.by })),
      caches: [...this.caches.entries()].map(([id, takenBy]) => ({ id, takenBy })),
      stairOpen: this.stairOpen,
      descendAt: this.descendAt,
      relicOffer: [...this.relicOffer],
      result: this.phase === 'ended' ? (this.results.get(playerId) ?? null) : null,
    };
  }
}
