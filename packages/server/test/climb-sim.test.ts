/**
 * The whole climb's balance, pinned loosely (`scripts/climb-sim.ts`; the full tables: `pnpm --filter @ewa/server
 * sim:climb`): a simulated newcomer and a careful player walk from the opening to the Champion under the server's own exp rule
 * (`game/experience.ts`), and every leader stays a fight they can win and can lose.
 *
 * `BANDS` hold the measured rate (240 runs per player on fresh seeds, 2026-12-24) with about 17 points either way: one leg's change moves the
 * next arrivals, so look at the whole table before widening one.
 *
 * 2026-12-25, Nyx fell out of hers: 0.633. 240 runs on fresh seeds (c1000 to c1079) gave 0.746, the same without the four new species (0.738) and
 * 0.850 without her hall's dark: the rule had cost ten points. Her last creature came down a level (36 to 35): 0.796. The band stands.
 */
import { describe, expect, it } from 'vitest';
import { climbOnce, rates } from '../scripts/climb-sim';
import type { ClimbRun } from '../scripts/climb-sim';
import { STARTER_IDS } from '../scripts/first-hour-sim';

const SEEDS = 20;

/** newcomer: share that wins within two tries; careful: share that wins on the first */
const BANDS: Readonly<Record<string, { readonly newcomer: readonly [number, number]; readonly careful: readonly [number, number] }>> = {
  verdant_gym: { newcomer: [0.74, 1], careful: [0.67, 1] },
  blaze_gym: { newcomer: [0.61, 0.95], careful: [0.76, 1] },
  sable_tide: { newcomer: [0.79, 1], careful: [0.82, 1] },
  tidal_gym: { newcomer: [0.75, 1], careful: [0.72, 1] },
  volt_gym: { newcomer: [0.62, 0.97], careful: [0.8, 1] },
  sable_deepcut: { newcomer: [0.76, 1], careful: [0.8, 1] },
  stone_gym: { newcomer: [0.65, 0.99], careful: [0.74, 1] },
  phantom_gym: { newcomer: [0.54, 0.88], careful: [0.64, 0.98] },
  sable_observatory: { newcomer: [0.71, 1], careful: [0.68, 1] },
  reeve_observatory: { newcomer: [0.58, 0.92], careful: [0.66, 1] },
  hollis_siege: { newcomer: [0.67, 1], careful: [0.8, 1] },
  iron_gym: { newcomer: [0.58, 0.92], careful: [0.68, 1] },
  draco_gym: { newcomer: [0.69, 1], careful: [0.7, 1] },
  varn_spire: { newcomer: [0.66, 1], careful: [0.78, 1] },
  veil: { newcomer: [0.55, 0.9], careful: [0.73, 1] },
  aurelia: { newcomer: [0.68, 1], careful: [0.68, 1] },
  kirei: { newcomer: [0.72, 1], careful: [0.6, 0.94] },
  zeon: { newcomer: [0.43, 0.78], careful: [0.3, 0.67] },
};

const play = (profile: 'newcomer' | 'careful', seeds: number): ClimbRun[] =>
  STARTER_IDS.flatMap((starter) => Array.from({ length: seeds }, (_, i) => climbOnce({ starter, profile, seed: `t${i}` })));

describe('the climb (simulated)', () => {
  it('every leader and story fight stays in its band, and players arrive near its level', () => {
    const newcomer = play('newcomer', SEEDS);
    const careful = play('careful', SEEDS);
    for (const [id, b] of Object.entries(BANDS)) {
      const n = rates(newcomer, id);
      const c = rates(careful, id);
      expect(n.try12, `newcomer at ${id}, within two tries`).toBeGreaterThanOrEqual(b.newcomer[0]);
      expect(n.try12, `newcomer at ${id}, within two tries`).toBeLessThanOrEqual(b.newcomer[1]);
      expect(c.try1, `careful at ${id}, first try`).toBeGreaterThanOrEqual(b.careful[0]);
      expect(c.try1, `careful at ${id}, first try`).toBeLessThanOrEqual(b.careful[1]);
    }
    // the exp rule's own promise: a newcomer meets the last gym and the Champion near their level, not twenty under
    expect(rates(newcomer, 'draco_gym').lead).toBeGreaterThanOrEqual(44);
    expect(rates(newcomer, 'zeon').lead).toBeGreaterThanOrEqual(54);
    // the First Day's partner and its Rare Candy: the first evolution comes with the first badge
    const evolved = newcomer.filter((r) => r.evolvedAt !== null && r.badgeOne !== null && r.evolvedAt.fights <= r.badgeOne.fights + 5);
    expect(evolved.length / newcomer.length).toBeGreaterThanOrEqual(0.9);
  }, 120_000);

  it('the tip after two losses helps the player who never trains, and is no free win', () => {
    const next = (lesson: number): number => {
      const beaten = STARTER_IDS.flatMap((starter) => Array.from({ length: SEEDS }, (_, i) => climbOnce({ starter, profile: 'careless', seed: `t${i}` }, { lesson }, { to: 'petra' })))
        .flatMap((r) => r.steps.filter((x) => (x.id === 'volt_gym' || x.id === 'stone_gym') && (x.wonAt === null || x.wonAt > 2)));
      return beaten.filter((x) => x.wonAt !== null && x.wonAt <= 4).length / beaten.length;
    };
    const [without, told] = [next(0), next(1)];
    expect(told - without).toBeGreaterThanOrEqual(0.15);
    expect(told).toBeLessThanOrEqual(0.85);
  }, 120_000);

  it('is deterministic per seed', () => {
    const who = { starter: 'glimfin', profile: 'newcomer', seed: 'a' } as const;
    expect(climbOnce(who, {}, { to: 'maren' })).toEqual(climbOnce(who, {}, { to: 'maren' }));
  });
});
