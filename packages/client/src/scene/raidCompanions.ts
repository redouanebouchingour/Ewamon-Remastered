/**
 * Giant raids (server §30.4.7, render "Giant raid stage"): the other trainers' creatures on the shared raid arena.
 *
 * The battle controller shows the player's own battler at stage ref {0, 0} and the boss at {1, 0}. The other fighters
 * come from `RaidState.seats` (broadcast: each participant's active creature, giant, out) and stand at {0, 1..3}, the
 * other player ids in ascending order. `raidFeed` after each round plays what they did: a lunge, their move's type
 * effect at the boss, the impact. Nothing here touches the battle state: the other trainers' turns are presentation.
 *
 * Writes only on a change (a seat's look, giant or out flips); no allocation per patch while nothing changed.
 */
import type { RaidFeedHit, ZoneState } from '@ewa/protocol';

export interface StageRefLike { readonly side: 0 | 1; readonly slot: number }

/** One seat as the arena draws it. */
export interface CompanionLook {
  readonly playerId: string;
  readonly species: string;
  readonly form: string;
  readonly shiny: boolean;
}

export interface RaidCompanionDeps {
  /** shows `look` at `ref` (null clears it); `key` is unique per creature per raid */
  setBattler(ref: StageRefLike, look: CompanionLook | null, key: string): void;
  setGiant(ref: StageRefLike, on: boolean): void;
  setPose(ref: StageRefLike, pose: 'lunge' | 'hurt' | 'enter' | 'idle', ms: number): void;
  vfx(id: string, from: StageRefLike | null, to: StageRefLike | null, ms: number, type?: string): void;
  /** a move's type name ('Fire', …), null when unknown */
  moveType(move: string): string | null;
  /** timers (tests pass a fake) */
  setTimeout(fn: () => void, ms: number): unknown;
  clearTimeout(h: unknown): void;
}

/** Companions stand at {0, 1..3}: three at most beside the player's own. */
export const COMPANION_SLOTS = 3;
/** raidFeed playback: the first hit after the round's own timeline began, then one per this many ms. */
export const FEED_DELAY_MS = 900;
export const FEED_STEP_MS = 750;
/** a hit: the lunge, the type effect from the companion to the boss, the impact this long after */
const LUNGE_MS = 300;
const TRAVEL_MS = 700;
const IMPACT_AT_MS = 420;
const IMPACT_MS = 300;

const BOSS: StageRefLike = { side: 1, slot: 0 };

interface Seat {
  playerId: string;
  sig: string;
  giant: boolean;
}

export class RaidCompanions {
  private raidId = '';
  private readonly seats: (Seat | null)[] = [null, null, null];
  private readonly timers = new Set<unknown>();
  private active = false;

  constructor(private readonly d: RaidCompanionDeps) {}

  /** The raid battle opened (`raidId`) or closed (null): closing clears every companion and pending hit. */
  setRaid(raidId: string | null): void {
    if (raidId === null) {
      this.clear();
      this.active = false;
      this.raidId = '';
      return;
    }
    if (raidId !== this.raidId) this.clear();
    this.raidId = raidId;
    this.active = true;
  }

  /** From `state.raid.seats` (per applied patch while a raid battle is open). */
  sync(state: ZoneState, selfId: string): void {
    if (!this.active) return;
    const r = state.raid;
    if (r === null || r === undefined || r.id !== this.raidId) return;
    const others: string[] = [];
    r.seats.forEach((_seat, pid) => {
      if (pid !== selfId) others.push(pid);
    });
    others.sort();
    for (let i = 0; i < COMPANION_SLOTS; i++) {
      const pid = others[i];
      const seat = pid === undefined ? undefined : r.seats.get(pid);
      const ref: StageRefLike = { side: 0, slot: i + 1 };
      const had = this.seats[i] ?? null;
      if (pid === undefined || seat === undefined || seat.fainted || seat.species === '') {
        if (had !== null) {
          this.d.setBattler(ref, null, '');
          this.seats[i] = null;
        }
        continue;
      }
      const sig = `${pid}|${seat.species}|${seat.form}|${seat.shiny ? 1 : 0}`;
      if (had === null || had.sig !== sig) {
        this.d.setBattler(ref, { playerId: pid, species: seat.species, form: seat.form, shiny: seat.shiny }, `raid:${this.raidId}:${pid}:${seat.species}`);
        this.d.setPose(ref, 'enter', 450);
        this.seats[i] = { playerId: pid, sig, giant: false };
      }
      const now = this.seats[i]!;
      if (now.giant !== seat.giant) {
        now.giant = seat.giant;
        this.d.setGiant(ref, seat.giant);
      }
    }
  }

  /** The stage ref a fighter's creature stands at (null: the player's own, or not on the arena). */
  refOf(playerId: string): StageRefLike | null {
    const i = this.seats.findIndex((s) => s !== null && s.playerId === playerId);
    return i < 0 ? null : { side: 0, slot: i + 1 };
  }

  /** `raidFeed`: the other trainers' hits of the round, one after another. */
  feed(raidId: string, hits: readonly RaidFeedHit[], selfId: string): void {
    if (!this.active || raidId !== this.raidId) return;
    let at = FEED_DELAY_MS;
    for (const h of hits) {
      if (h.playerId === selfId || h.move === null) continue;
      const ref = this.refOf(h.playerId);
      if (ref === null) continue;
      const move = h.move;
      const damage = h.damage;
      this.later(at, () => this.hit(ref, move, damage, h.crit, h.effectiveness));
      at += FEED_STEP_MS;
    }
  }

  private hit(ref: StageRefLike, move: string, damage: number, crit: boolean, effectiveness: number): void {
    const type = this.d.moveType(move);
    this.d.setPose(ref, 'lunge', LUNGE_MS);
    if (type !== null) this.d.vfx(`type_${type.toLowerCase()}`, ref, BOSS, TRAVEL_MS, type);
    if (damage <= 0) return;
    this.later(IMPACT_AT_MS, () => {
      this.d.vfx(crit ? 'impact_crit' : effectiveness >= 2 ? 'impact_super' : 'impact_normal', ref, BOSS, IMPACT_MS, type ?? undefined);
      this.d.setPose(BOSS, 'hurt', 240);
    });
  }

  private later(ms: number, fn: () => void): void {
    const h = this.d.setTimeout(() => {
      this.timers.delete(h);
      if (this.active) fn();
    }, ms);
    this.timers.add(h);
  }

  private clear(): void {
    for (const h of this.timers) this.d.clearTimeout(h);
    this.timers.clear();
    for (let i = 0; i < COMPANION_SLOTS; i++) {
      if (this.seats[i] !== null) this.d.setBattler({ side: 0, slot: i + 1 }, null, '');
      this.seats[i] = null;
    }
  }
}
