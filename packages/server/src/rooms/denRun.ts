/**
 * The Giant Den (spec §30.4.12): one run of a crew, pure: no Colyseus, no I/O, no clock (every call that needs the time
 * takes `now`). The room (rooms/DenRoom.ts) feeds it what happens and sends `toView(player)` as `denState`.
 *
 * - **Crew**: 1..`DEN_CREW_MAX` members in joining order, one leader. Gathering: members pick 1..3 party creatures and
 *   ready up; the leader begins once every present member is ready (a member away from the room is dropped).
 * - **Copies**: at `begin` each pick becomes a copy at exactly level 55 (core `atLevel`, healed once), synthetic id
 *   `den:<creatureId>`. hp, pp and status carry from chamber to chamber; a chamber won heals every copy (a fainted one
 *   too) by `chamberHeal` of its max hp.
 * - **Forks** 0..2: the crew votes one of two tunnels; the vote closes when every member still in the run voted, or at
 *   `voteEndsAt` (most votes; a tie: the leader's vote, else tunnel 0). The tunnel taken names the chamber's giant.
 * - **Chambers** 0..3 (3 = the week's legend, after the third chamber, with no fork): the room's raid. Won: every
 *   member who caught the giant may swap one copy for a level-55 copy of it; then the next fork (or the legend; after
 *   the legend, cleared). Lost (the raid ended with the giant standing): the run ends `lost`. Catches are kept.
 * - The run ends `faded` after `maxRunMs`, `abandoned` when every member left.
 * - **depth** = chambers beaten (0..4).
 */
import { GIANT_DEN, isFallen } from '@ewa/content';
import type { DenPlan, DenTunnel } from '@ewa/content';
import { atLevel, calcMaxHp } from '@ewa/core';
import type { ContentIndex, CreatureInstance } from '@ewa/core';
import { DEN_CHAMBERS, DEN_CREW_MAX, DEN_LEVEL, DEN_PICKS } from '@ewa/protocol';
import type { DenCatchView, DenCopyView, DenEndReason, DenMemberView, DenPhase, DenRefusal, DenResult, DenStateView } from '@ewa/protocol';
import { toInstance } from './battleSession';
import { CREW_IDLE_MS, newWork } from './crew';
import type { CrewWork } from './crew';

export const DEN_MAX_RUN_MS = GIANT_DEN.maxRunMs;
export const DEN_VOTE_MS = GIANT_DEN.voteMs;

export interface DenRunOptions {
  readonly runId: string;
  readonly code: string;
  readonly plan: DenPlan;
  readonly content: ContentIndex;
  readonly voteMs?: number;
  readonly maxRunMs?: number;
}

export interface DenMember {
  readonly playerId: string;
  /** what they did in this run, and when last (rooms/crew.ts) */
  readonly work: CrewWork;
  name: string;
  body: string;
  ready: boolean;
  present: boolean;
  left: boolean;
  inBattle: boolean;
  picks: string[];
  copies: CreatureInstance[];
  vote: 0 | 1 | null;
  caught: DenCatchView[];
  /** a level-55 copy of the giant this member just caught, on offer for one of their copies */
  swapOffer: CreatureInstance | null;
}

export type DenOk = { readonly ok: true };
export type DenErr = { readonly ok: false; readonly refusal: DenRefusal };
export type DenResultOf = DenOk | DenErr;
const OK: DenOk = { ok: true };
const no = (refusal: DenRefusal): DenErr => ({ ok: false, refusal });

export interface DenOutcome {
  readonly reason: DenEndReason;
  readonly depth: number;
  readonly cleared: boolean;
  readonly timeMs: number;
}

export function denCopyId(creatureId: string): string {
  return `den:${creatureId}`;
}

export class DenRun {
  readonly runId: string;
  readonly code: string;
  readonly plan: DenPlan;
  readonly voteMs: number;
  readonly maxRunMs: number;
  private readonly content: ContentIndex;

  phase: DenPhase = 'gathering';
  chamber = 0;
  /** the tunnel taken at each fork so far */
  readonly path: (0 | 1)[] = [];
  /** chambers beaten */
  beaten = 0;
  startedAt: number | null = null;
  endedAt: number | null = null;
  reason: DenEndReason | null = null;
  voteEndsAt: number | null = null;
  leaderId: string;
  founderId: string | null = null;
  readonly crew: DenMember[] = [];
  private readonly results = new Map<string, DenResult>();
  /** per member: the week's legend is already theirs (they cannot catch it again) */
  private readonly legendHeld = new Set<string>();

  constructor(o: DenRunOptions, leader: { readonly playerId: string; readonly name: string; readonly body: string }) {
    this.runId = o.runId;
    this.code = o.code;
    this.plan = o.plan;
    this.content = o.content;
    this.voteMs = o.voteMs ?? DEN_VOTE_MS;
    this.maxRunMs = o.maxRunMs ?? DEN_MAX_RUN_MS;
    this.leaderId = leader.playerId;
    this.addMember(leader);
  }

  // ─── crew ───────────────────────────────────────────────────────────────────

  member(playerId: string): DenMember | undefined {
    return this.crew.find((m) => m.playerId === playerId);
  }

  inRun(): DenMember[] {
    return this.crew.filter((m) => !m.left);
  }

  /** In the run with a copy standing. */
  living(m: DenMember): boolean {
    return !m.left && m.copies.some((c) => c.hp > 0);
  }

  get full(): boolean {
    return this.crew.length >= DEN_CREW_MAX;
  }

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
    this.crew.push({ work: newWork(), playerId: p.playerId, name: p.name, body: p.body, ready: false, present: false, left: false, inBattle: false, picks: [], copies: [], vote: null, caught: [], swapOffer: null });
  }

  setPresent(playerId: string, present: boolean): void {
    const m = this.member(playerId);
    if (m !== undefined) m.present = present;
  }

  /**
   * The member did something: a step, a word, a choice, a turn. `part`: it counts as taking part in the chamber the crew is on, which is
   * what a depth pays for (a word alone does not).
   */
  acted(playerId: string, now: number, part = true): void {
    const m = this.member(playerId);
    if (m === undefined || m.left) return;
    m.work.lastAct = now;
    if (part && (this.phase === 'fork' || this.phase === 'chamber')) m.work.did.add(this.chamber);
  }

  /** In the run, here, not fighting, and nothing from them for `CREW_IDLE_MS`. */
  idle(m: DenMember, now: number): boolean {
    return (this.phase === 'fork' || this.phase === 'chamber') && !m.left && m.present && !m.inBattle && now - m.work.lastAct >= CREW_IDLE_MS;
  }

  /** Who stands still, as one word: the room sends the crew a new view when it changes. */
  idleOnes(now: number): string {
    return this.crew.filter((m) => this.idle(m, now)).map((m) => m.playerId).join();
  }

  /** `by` sends `playerId` home. The room closes the seat; the leave that follows takes them out of the crew. */
  sendHome(by: string, playerId: string, now: number): DenResultOf {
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
  toBePaid(): DenMember[] {
    return this.crew.filter((m) => !m.left || m.work.sentHome);
  }

  /** Whether they took part in the chamber that made this depth (1..4). */
  tookPart(playerId: string, depth: number): boolean {
    return this.member(playerId)?.work.did.has(depth - 1) === true;
  }

  setInBattle(playerId: string, inBattle: boolean): void {
    const m = this.member(playerId);
    if (m !== undefined) m.inBattle = inBattle;
  }

  setLegendHeld(playerId: string): void {
    this.legendHeld.add(playerId);
  }

  legendHeldBy(playerId: string): boolean {
    return this.legendHeld.has(playerId);
  }

  /** A member leaves for good. Returns true when the run ended by it. */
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
    m.vote = null;
    m.swapOffer = null;
    if (this.leaderId === playerId) {
      const next = this.inRun()[0];
      if (next !== undefined) this.leaderId = next.playerId;
    }
    if (this.inRun().length === 0) {
      this.end('abandoned', now);
      return true;
    }
    if (this.phase === 'fork') this.maybeCloseVote(now);
    return false;
  }

  // ─── gathering ──────────────────────────────────────────────────────────────

  pick(playerId: string, ids: readonly string[], party: readonly CreatureInstance[]): DenResultOf {
    const m = this.member(playerId);
    if (m === undefined || this.phase !== 'gathering') return no('phase');
    const distinct = new Set(ids);
    if (ids.length < 1 || ids.length > DEN_PICKS || distinct.size !== ids.length) return no('badPicks');
    for (const id of ids) {
      const c = party.find((x) => x.id === id);
      if (c === undefined || isFallen(c)) return no('badPicks');
    }
    m.picks = [...ids];
    m.ready = false;
    return OK;
  }

  ready(playerId: string, ready: boolean): DenResultOf {
    const m = this.member(playerId);
    if (m === undefined || this.phase !== 'gathering') return no('phase');
    if (ready && m.picks.length === 0) return no('notReady');
    m.ready = ready;
    return OK;
  }

  private copyOf(c: CreatureInstance): CreatureInstance {
    return { ...atLevel(toInstance(c), DEN_LEVEL, this.content), id: denCopyId(c.id) };
  }

  begin(playerId: string, parties: ReadonlyMap<string, readonly CreatureInstance[]>, now: number): DenResultOf {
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
      m.copies = m.picks.map((id) => this.copyOf(party.find((x) => x.id === id)!));
    }
    this.startedAt = now;
    for (const m of this.crew) m.work.lastAct = now;
    this.founderId = playerId;
    this.openFork(0, now);
    return OK;
  }

  // ─── forks ──────────────────────────────────────────────────────────────────

  private openFork(fork: number, now: number): void {
    this.phase = 'fork';
    this.chamber = fork;
    this.voteEndsAt = now + this.voteMs;
    for (const m of this.crew) m.vote = null;
  }

  vote(playerId: string, tunnel: 0 | 1, now: number): DenResultOf {
    const m = this.member(playerId);
    if (m === undefined || m.left || this.phase !== 'fork') return no('phase');
    m.vote = tunnel;
    this.maybeCloseVote(now);
    return OK;
  }

  private maybeCloseVote(now: number): void {
    if (this.phase !== 'fork') return;
    const voters = this.inRun();
    if (voters.length > 0 && voters.every((m) => m.vote !== null)) this.closeVote(now);
  }

  /** The tunnel the votes choose: most votes; a tie goes to the leader's vote, else the first tunnel. */
  tally(): 0 | 1 {
    let a = 0;
    let b = 0;
    for (const m of this.inRun()) {
      if (m.vote === 0) a++;
      else if (m.vote === 1) b++;
    }
    if (a !== b) return a > b ? 0 : 1;
    return this.member(this.leaderId)?.vote ?? 0;
  }

  private closeVote(_now: number): void {
    this.path.push(this.tally());
    this.voteEndsAt = null;
    for (const m of this.crew) m.vote = null;
    this.phase = 'chamber';
  }

  // ─── chambers ───────────────────────────────────────────────────────────────

  /** The giant of the chamber the crew stands in (the fork's tunnel taken, or the legend). */
  get giant(): DenTunnel | null {
    if (this.phase !== 'chamber') return null;
    if (this.chamber === DEN_CHAMBERS - 1) return this.plan.legend;
    const t = this.path[this.chamber];
    return t === undefined ? null : this.plan.forks[this.chamber]![t];
  }

  get zoneId(): string {
    return this.plan.chambers[this.chamber]!;
  }

  get isLegendChamber(): boolean {
    return this.chamber === DEN_CHAMBERS - 1;
  }

  canFight(playerId: string): DenResultOf {
    const m = this.member(playerId);
    if (m === undefined || !this.living(m) || this.phase !== 'chamber') return no('phase');
    return OK;
  }

  partyOf(playerId: string): CreatureInstance[] {
    return [...(this.member(playerId)?.copies ?? [])];
  }

  private maxHp(c: CreatureInstance): number {
    return calcMaxHp(this.content.species(c.speciesId).baseHp, c.level);
  }

  /** Each fighter's copies as their private raid battle left them. */
  raidUpdate(parts: readonly { readonly playerId: string; readonly after: readonly CreatureInstance[] }[]): void {
    for (const p of parts) {
      const m = this.member(p.playerId);
      if (m === undefined) continue;
      m.copies = m.copies.map((c) => {
        const a = p.after.find((x) => x.id === c.id);
        if (a === undefined) return c;
        return { ...c, hp: Math.max(0, a.hp), moves: c.moves.map((mv) => ({ ...mv, pp: a.moves.find((x) => x.id === mv.id)?.pp ?? mv.pp })), status: a.status.filter((s) => s !== 'confuse') };
      });
    }
  }

  /** A member caught this chamber's giant: recorded, and a level-55 copy of it is offered for one of theirs. */
  caught(playerId: string, creature: CreatureInstance): void {
    const m = this.member(playerId);
    if (m === undefined || m.left) return;
    m.caught.push({ speciesId: creature.speciesId, level: creature.level, shiny: creature.isShiny === true, chamber: this.chamber });
    if (this.isLegendChamber) this.legendHeld.add(playerId);
    // after the legend there is nothing left to fight: no swap
    if (!this.isLegendChamber) m.swapOffer = this.copyOf(creature);
  }

  /** Take the offered copy in place of `copyId`, or keep the team (`null`). */
  swap(playerId: string, copyId: string | null): DenResultOf {
    const m = this.member(playerId);
    if (m === undefined || m.left || m.swapOffer === null) return no('noOffer');
    if (m.inBattle) return no('inBattle');
    if (copyId === null) {
      m.swapOffer = null;
      return OK;
    }
    const i = m.copies.findIndex((c) => c.id === copyId);
    if (i < 0) return no('badCopy');
    m.copies[i] = m.swapOffer;
    m.swapOffer = null;
    return OK;
  }

  /**
   * The chamber's raid is over. Won: depth +1, every copy healed by `chamberHeal` (a fainted one stands again), then
   * the next fork (chambers 0, 1), the legend's chamber (after chamber 2), or cleared (after the legend). Lost: ended.
   */
  chamberOver(won: boolean, now: number): void {
    if (this.phase !== 'chamber') return;
    if (!won) {
      this.end('lost', now);
      return;
    }
    this.beaten = Math.max(this.beaten, this.chamber + 1);
    for (const m of this.inRun()) {
      m.copies = m.copies.map((c) => {
        const max = this.maxHp(c);
        const hp = Math.min(max, Math.max(0, c.hp) + Math.max(1, Math.floor(max * GIANT_DEN.chamberHeal)));
        return { ...c, hp, ...(c.hp <= 0 ? { status: [] } : {}) };
      });
    }
    if (this.isLegendChamber) {
      this.end('cleared', now);
      return;
    }
    const next = this.chamber + 1;
    if (next < DEN_CHAMBERS - 1) this.openFork(next, now);
    else {
      this.chamber = next;
      this.phase = 'chamber';
    }
  }

  tick(now: number): { readonly voteClosed: boolean; readonly ended: boolean } {
    if (this.phase === 'gathering' || this.phase === 'ended') return { voteClosed: false, ended: false };
    if (this.startedAt !== null && now >= this.startedAt + this.maxRunMs) {
      this.end('faded', now);
      return { voteClosed: false, ended: true };
    }
    if (this.phase === 'fork' && this.voteEndsAt !== null && now >= this.voteEndsAt) {
      this.closeVote(now);
      return { voteClosed: true, ended: false };
    }
    return { voteClosed: false, ended: false };
  }

  end(reason: DenEndReason, now: number): void {
    if (this.phase === 'ended') return;
    this.phase = 'ended';
    this.reason = reason;
    this.endedAt = now;
    this.voteEndsAt = null;
    for (const m of this.crew) {
      m.inBattle = false;
      m.swapOffer = null;
      m.vote = null;
    }
  }

  get cleared(): boolean {
    return this.reason === 'cleared';
  }

  get timeMs(): number {
    if (this.startedAt === null) return 0;
    return Math.max(0, (this.endedAt ?? this.startedAt) - this.startedAt);
  }

  outcome(): DenOutcome | null {
    if (this.phase !== 'ended' || this.reason === null) return null;
    return { reason: this.reason, depth: Math.min(4, this.beaten), cleared: this.cleared, timeMs: this.timeMs };
  }

  setResult(playerId: string, r: DenResult): void {
    this.results.set(playerId, r);
  }

  // ─── the view ───────────────────────────────────────────────────────────────

  private copyView(c: CreatureInstance): DenCopyView {
    return {
      id: c.id,
      speciesId: c.speciesId,
      nickname: c.nickname,
      level: c.level,
      hp: Math.max(0, c.hp),
      maxHp: this.maxHp(c),
      status: c.status.find((s) => s !== 'confuse') ?? null,
      shiny: c.isShiny === true,
    };
  }

  private memberView(m: DenMember, parties: ReadonlyMap<string, readonly CreatureInstance[]>, now: number): DenMemberView {
    let picks: DenCopyView[];
    if (this.phase === 'gathering') {
      const party = parties.get(m.playerId) ?? [];
      picks = m.picks.flatMap((id) => {
        const c = party.find((x) => x.id === id);
        return c === undefined ? [] : [this.copyView(this.copyOf(c))];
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
      out: m.left || (this.phase !== 'gathering' && !this.living(m)),
      inBattle: m.inBattle,
      picks,
      vote: m.vote,
      caught: m.caught.slice(0, DEN_CHAMBERS),
      swapOffer: m.swapOffer === null ? null : this.copyView(m.swapOffer),
    };
  }

  toView(playerId: string, now: number, parties: ReadonlyMap<string, readonly CreatureInstance[]> = new Map()): DenStateView {
    const giant = this.giant;
    return {
      type: 'denState',
      runId: this.runId,
      code: this.code,
      week: this.plan.week,
      phase: this.phase,
      chamber: this.chamber,
      zoneId: this.zoneId,
      startedAt: this.startedAt,
      now,
      closesAt: this.startedAt === null ? null : this.startedAt + this.maxRunMs,
      forks: this.plan.forks.map((f, i) => {
        const chosen = this.path[i] ?? null;
        return {
          tunnels: [0, 1].map((t) => ({ type: f[t]!.type, level: f[t]!.level, species: chosen === t ? f[t]!.species : null })) as [DenStateView['forks'][number]['tunnels'][0], DenStateView['forks'][number]['tunnels'][1]],
          chosen,
        };
      }),
      legend: { species: this.plan.legend.species, type: this.plan.legend.type, level: this.plan.legend.level },
      voteEndsAt: this.voteEndsAt,
      giant: giant === null ? null : { species: giant.species, level: giant.level },
      crew: this.crew.map((m) => this.memberView(m, parties, now)),
      legendCaught: this.legendHeld.has(playerId),
      result: this.phase === 'ended' ? (this.results.get(playerId) ?? null) : null,
    };
  }
}
