/**
 * The battle tower's balance, pinned loosely (`scripts/tower-sim.ts`: the game's own fights, a sensible player with five ordinary teams):
 * most climbs get past the first floor, few past the fifth, and some do. Deterministic; tuned by the floors' bands, never by levels.
 *
 * Measured 2026-12-25 over 650 climbs in 26 weeks, the share that beat the keeper of floor 1 to 5: 73, 37, 19, 8 and 2 %.
 */
import { towerWeek } from '@ewa/content';
import { expect, it } from 'vitest';
import { climbRates } from '../scripts/tower-sim';

it('floor 1 most of the time, floor 5 rarely but not never', () => {
  const first = towerWeek(Date.UTC(2026, 11, 28));
  const rates = climbRates(25, Array.from({ length: 16 }, (_, i) => first + i));
  expect(rates[0]).toBeGreaterThan(0.6);
  expect(rates[0]).toBeLessThan(0.86);
  for (let i = 1; i < rates.length; i++) expect(rates[i]).toBeLessThan(rates[i - 1]!);
  expect(rates[2]).toBeGreaterThan(0.08);
  expect(rates[4]).toBeGreaterThan(0);
  expect(rates[4]).toBeLessThan(0.1);
}, 120_000);
