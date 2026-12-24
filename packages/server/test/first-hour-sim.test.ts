/**
 * The first hour's balance, pinned loosely (`scripts/first-hour-sim.ts`; the full tables: `pnpm --filter @ewa/server
 * sim:first-hour --legs 2`). The simulated players fight the game's own battles in its own grass for its own
 * rewards; how they play is a model.
 *
 * `BANDS`: before 2026-12-24 a newcomer beat Mira within two tries in 25 % of the runs and Karn in 24 %. A change to a move, a
 * level, the exp rule or the catch formula cannot quietly bring that back. Measured over 180 to 240 runs with the exp rule 75 / 40 / 400:
 * newcomer 91 % and 78 %, careless 78 % and 46 %.
 */
import { describe, expect, it } from 'vitest';
import { NO_LEVERS, PROFILES, STARTER_IDS, simulateCell, simulateFirstHour, summarize, summarizeTwo } from '../scripts/first-hour-sim';
import type { Profile, RunResult } from '../scripts/first-hour-sim';

/** share of runs that win the badge within two tries at the leader */
const BANDS = { newcomerMira: [0.74, 0.97], newcomerKarn: [0.62, 0.95], carelessMira: [0.55, 0.92], carelessKarn: [0.29, 0.65] } as const;
const SEEDS = 24;

const play = (p: Profile['id']): RunResult[] => STARTER_IDS.flatMap((s) => simulateCell(s, PROFILES[p], SEEDS, NO_LEVERS, 2));
const within = (x: number, [lo, hi]: readonly [number, number], what: string): void => {
  expect(x, what).toBeGreaterThanOrEqual(lo);
  expect(x, what).toBeLessThanOrEqual(hi);
};

describe('the first hour (simulated)', () => {
  it('the first two gyms are won within two tries, but not by everyone at the first', () => {
    const newcomer = play('newcomer');
    const careless = play('careless');
    within(summarize(newcomer).try12, BANDS.newcomerMira, 'newcomer at Mira');
    within(summarizeTwo(newcomer).try12, BANDS.newcomerKarn, 'newcomer at Karn');
    within(summarize(careless).try12, BANDS.carelessMira, 'careless at Mira');
    within(summarizeTwo(careless).try12, BANDS.carelessKarn, 'careless at Karn');
    // too easy is dull too
    expect(summarize(newcomer).try1).toBeLessThanOrEqual(0.85);
    expect(summarizeTwo(careless).try1).toBeLessThanOrEqual(0.6);
  });

  it('is deterministic per seed', () => {
    expect(simulateFirstHour('a', 'glimfin', PROFILES.newcomer, NO_LEVERS, 2)).toEqual(simulateFirstHour('a', 'glimfin', PROFILES.newcomer, NO_LEVERS, 2));
  });
});
