/**
 * The market's own stall (SPEC §3.8, 2026-12-24): three creatures a day that the market itself sells, so the market has something on it on a
 * day when no other trainer lists anything. The same three for everybody with the same number of badges, a new three at 00:00 UTC; each can
 * be bought once a day, at a price that makes catching one the better deal: it is for what will not show itself (a night species, a rare one).
 * It sells and never buys, so it only ever takes money out of the world.
 */
import type { EncounterTable, ZoneId } from '../types';

export const STALL = Object.freeze({
  offers: 3,
  /** price = (base + perLevel × level) × the tier's factor, on fifties */
  base: 500, perLevel: 60,
  tier: Object.freeze({ common: 1, uncommon: 1.5, rare: 3 }) as Readonly<Record<string, number>>,
});

const FLAG = 'stall:';
export const stallFlag = (dayKey: string, slot: number): string => `${FLAG}${dayKey}:${slot}`;
export const oldStallFlags = (dayKey: string, flags: Iterable<string>): string[] => [...flags].filter((f) => f.startsWith(FLAG) && !f.startsWith(`${FLAG}${dayKey}:`));

export interface StallOffer {
  readonly slot: number;
  readonly speciesId: string;
  readonly level: number;
  readonly price: number;
}

/** Deterministic 32-bit steps from a string (fnv1a, then xorshift): content has no rng of its own to borrow here. */
function stream(seed: string): () => number {
  let h = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 0x01000193) >>> 0;
  h ||= 1;
  return () => {
    h ^= h << 13; h >>>= 0;
    h ^= h >>> 17;
    h ^= h << 5; h >>>= 0;
    return h / 0x1_0000_0000;
  };
}

export function stallPrice(level: number, tier: string): number {
  return Math.round(((STALL.base + STALL.perLevel * level) * (STALL.tier[tier] ?? 1)) / 50) * 50;
}

/**
 * The day's offers for a trainer with this many badges, from the grass and the water they can have reached: `tables` in the order the road
 * meets them. The last offer is always a rare one.
 */
export function stallFor(dayKey: string, badges: number, tables: readonly EncounterTable[], legendary: (speciesId: string) => boolean): readonly StallOffer[] {
  const open = tables.slice(0, Math.max(1, badges + 1));
  const next = stream(`stall:${dayKey}:${badges}`);
  const slots = open.flatMap((t) => t.slots).filter((s) => !legendary(s.species));
  const out: StallOffer[] = [];
  for (let slot = 0; slot < STALL.offers; slot++) {
    const wanted = slot === STALL.offers - 1 ? slots.filter((s) => s.tier === 'rare') : slots;
    const pool = (wanted.length > 0 ? wanted : slots).filter((s) => !out.some((o) => o.speciesId === s.species));
    const s = pool[Math.floor(next() * pool.length)];
    if (s === undefined) break;
    const [lo, hi] = [s.levelMin, s.levelMax];
    const level = lo + Math.floor(next() * (hi - lo + 1));
    out.push({ slot, speciesId: s.species, level, price: stallPrice(level, s.tier) });
  }
  return out;
}

/** The zones whose tables the stall draws on, in the order a trainer reaches them. */
export const STALL_ZONES: readonly ZoneId[] = ['mire_route', 'ash_route', 'tide_route', 'galvan_route', 'deepcut_route', 'hollow_route', 'siege_route', 'ascent_route'];
