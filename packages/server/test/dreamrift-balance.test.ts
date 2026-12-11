/**
 * The Dreamrift's balance, pinned loosely (game/dreamriftSim.ts; the full table: `pnpm --filter @ewa/server dream:sim`).
 * The real days, run, battles and raid, the player side played by core's trainer AI, 2 wild fights per member per
 * stratum. Measured over 40 days × 5 (2026-12-10): strong solo 95 % past stratum I, 68 % to the Deep, 34 % clear; weak
 * solo 54 % to the Deep; a strong crew of four 87 % clear. The pins sit well under those so only a real shift trips them,
 * and the solo clear has a ceiling: the Deep stays a boss.
 */
import { describe, expect, it } from 'vitest';
import { createContentIndex, dreamriftDayAfter, DREAMRIFT_FIRST_DAY } from '@ewa/content';
import { simulate } from '../src/game/dreamriftSim';

const content = createContentIndex();
const days = Array.from({ length: 24 }, (_, i) => dreamriftDayAfter(DREAMRIFT_FIRST_DAY, i));

describe('dreamrift balance (simulated, AI play)', () => {
  it('a strong solo crew mostly clears stratum I, often reaches the Deep, and clears it only sometimes', () => {
    const s = simulate(days, { crew: 1, profile: 'strong', grass: 2 }, content);
    expect(s.reached[1]).toBeGreaterThanOrEqual(0.75);
    expect(s.reached[3]).toBeGreaterThanOrEqual(0.4);
    expect(s.cleared).toBeGreaterThanOrEqual(0.1);
    expect(s.cleared).toBeLessThanOrEqual(0.75);
  });

  it('a weak solo crew still reaches the Deep now and then; a strong crew of four usually clears', () => {
    expect(simulate(days, { crew: 1, profile: 'weak', grass: 2 }, content).reached[3]).toBeGreaterThanOrEqual(0.2);
    expect(simulate(days, { crew: 4, profile: 'strong', grass: 2 }, content).cleared).toBeGreaterThanOrEqual(0.6);
  });
});
