/**
 * The Giant Den (2026-12-14): a crew of one to four walks a den of giants, three forks and the week's legend at the
 * bottom (the server's `DenRoom`, spec §30.4.12). This module is the run's plan, pure from the run key and the week:
 * which giants wait behind each fork's two tunnels (each tunnel shows its giant's type), the legend of the week, the
 * levels, and the chamber floors' zone ids. The floors' ground is `denFloor.ts`, the Deep's sunken arena.
 *
 * Every draw is core's `createRng('giantden:' + key)`; the week is integer maths on epoch days (no `Date`), so client
 * and server agree on every byte.
 */
import { createRng } from '@ewa/core';
import type { SpeciesDef, TypeName } from '@ewa/core';
import type { ZoneId } from './types';
import { SPECIES } from './data/species';

// ─── rules ───────────────────────────────────────────────────────────────────

export const GIANT_DEN = Object.freeze({
  /** players in a crew */
  crewMax: 4,
  /** creatures each member brings (their own, copied at `level`) */
  picks: 3,
  /** the copies' level (core `atLevel`) */
  level: 55,
  /** forks before the legend; each fork offers two tunnels */
  forks: 3,
  /** chamber floors: one per fork and the legend's */
  chambers: 4,
  /** the giants' levels behind forks 0..2, and the legend's */
  bossLevels: [58, 60, 62] as readonly number[],
  legendLevel: 65,
  /** a fork's vote closes after this long (the leader's pick breaks a tie, else the first tunnel) */
  voteMs: 30_000,
  /** the den closes after this long */
  maxRunMs: 45 * 60_000,
  /** badges a member needs to open or join a den (never a story gate) */
  minBadges: 4,
  /**
   * A chamber giant's hp: its own max hp × `GIANT_SEAT_HP`-style shares by the crew still standing (server raid
   * `seatScaledHp`), × this: a den giant stands much softer than a route's, three of them in a row with wounds carried.
   * Tuned live 2026-12-14: at × 10 a crew of two Lv 55 trios did not get a Lv 58 giant below half; at × 4 one
   * Gigantified hit felled a solo-scaled one.
   */
  bossHpMultiplier: 6,
  legendHpMultiplier: 9,
  /** Den Orbs a member gets for each beaten chamber's catch (catch ×5, they exist only for that catch) */
  orbsPerCatch: 1,
  orbMultiplier: 5,
  /** after a chamber is won, each copy is healed by this share of its max hp (the den's breath) */
  chamberHeal: 0.5,
});

// ─── weeks ───────────────────────────────────────────────────────────────────

const DAY_MS = 86_400_000;

/** Weeks since 1970-01-05 (the first Monday, 00:00 UTC): the den's legend changes every Monday. */
export function denWeek(ms: number): number {
  const days = Math.floor(ms / DAY_MS);
  return Math.floor((days - 4) / 7);
}

/** The first instant of a den week (epoch ms). */
export function denWeekStartMs(week: number): number {
  return (week * 7 + 4) * DAY_MS;
}

// ─── who waits ───────────────────────────────────────────────────────────────

const byDex = (a: SpeciesDef, b: SpeciesDef): number => a.dexNumber - b.dexNumber;

/** The legends a den can end with (rarity 'legendary'; the mythicals stay out), one a week in dex order. */
export const DEN_LEGENDS: readonly string[] = SPECIES.filter((s) => s.legendary && s.rarity === 'legendary').sort(byDex).map((s) => s.id);

/** The giants of the forks: every fully evolved creature that is not a legend (no evolution left, not legendary). */
export const DEN_GIANTS: readonly string[] = SPECIES.filter((s) => !s.legendary && s.rarity !== 'mythical' && s.evolution === null).sort(byDex).map((s) => s.id);

/** The week's legend. */
export function denLegend(week: number): string {
  const n = DEN_LEGENDS.length;
  return DEN_LEGENDS[((week % n) + n) % n]!;
}

// ─── ids ─────────────────────────────────────────────────────────────────────

/**
 * A den chamber's zone id, `den_<key>_<chamber>` (key: 8 lowercase hex, chamber 0..3; 3 = the legend's). Like a dream
 * floor's, it is made a `ZoneId` by the one deliberate cast and branded.
 */
export type DenZoneId = ZoneId & { readonly __denZone: true };

const DEN_ID = /^den_([0-9a-f]{8})_([0-3])$/;
const DEN_KEY = /^[0-9a-f]{8}$/;

export function isDenKey(key: string): boolean {
  return DEN_KEY.test(key);
}

export function denZoneId(key: string, chamber: number): DenZoneId {
  if (!isDenKey(key)) throw new RangeError(`bad den key '${key}' (want 8 lowercase hex)`);
  if (!Number.isInteger(chamber) || chamber < 0 || chamber > 3) throw new RangeError(`bad den chamber ${chamber}`);
  return `den_${key}_${chamber}` as unknown as DenZoneId;
}

export function isDenZoneId(id: string): id is DenZoneId {
  return DEN_ID.test(id);
}

export function parseDenZoneId(id: string): { readonly key: string; readonly chamber: 0 | 1 | 2 | 3 } | null {
  const m = DEN_ID.exec(id);
  return m === null ? null : { key: m[1]!, chamber: Number(m[2]) as 0 | 1 | 2 | 3 };
}

export function mustParseDenZoneId(id: string): { readonly key: string; readonly chamber: 0 | 1 | 2 | 3 } {
  const p = parseDenZoneId(id);
  if (p === null) throw new RangeError(`unknown zone '${id}'`);
  return p;
}

// ─── the run's plan ──────────────────────────────────────────────────────────

/** One tunnel of a fork: the giant behind it (its first type is what the tunnel shows). */
export interface DenTunnel {
  readonly species: string;
  readonly type: TypeName;
  readonly level: number;
}

export interface DenPlan {
  readonly key: string;
  readonly week: number;
  /** `forks` forks of two tunnels each */
  readonly forks: readonly (readonly [DenTunnel, DenTunnel])[];
  readonly legend: DenTunnel;
  /** the chamber floors' zone ids, 0..3 */
  readonly chambers: readonly DenZoneId[];
}

const SPECIES_BY_ID: ReadonlyMap<string, SpeciesDef> = new Map(SPECIES.map((s) => [s.id, s]));

function tunnel(species: string, level: number): DenTunnel {
  const s = SPECIES_BY_ID.get(species)!;
  return { species, type: s.types[0], level };
}

/**
 * The run's den, pure from its key and week: each fork's two giants are distinct species of two different first
 * types, and no giant comes twice in a run.
 */
export function denPlan(key: string, week: number): DenPlan {
  if (!isDenKey(key)) throw new RangeError(`bad den key '${key}' (want 8 lowercase hex)`);
  const rng = createRng(`giantden:${key}`);
  const used = new Set<string>();
  const forks: [DenTunnel, DenTunnel][] = [];
  for (let f = 0; f < GIANT_DEN.forks; f++) {
    const level = GIANT_DEN.bossLevels[f]!;
    const order = rng.shuffle([...DEN_GIANTS]);
    const a = order.find((id) => !used.has(id))!;
    used.add(a);
    const ta = tunnel(a, level);
    const b = order.find((id) => !used.has(id) && SPECIES_BY_ID.get(id)!.types[0] !== ta.type) ?? order.find((id) => !used.has(id))!;
    used.add(b);
    forks.push([ta, tunnel(b, level)]);
  }
  return {
    key,
    week,
    forks,
    legend: tunnel(denLegend(week), GIANT_DEN.legendLevel),
    chambers: [0, 1, 2, 3].map((c) => denZoneId(key, c)),
  };
}

/** A den key from a 32-bit seed (the room's run id hashed): 8 lowercase hex. */
export function denKeyOf(seed: number): string {
  return (seed >>> 0).toString(16).padStart(8, '0');
}
