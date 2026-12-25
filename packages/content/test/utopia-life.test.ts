import { describe, expect, it } from 'vitest';
import { UTOPIA_RUN, UTOPIA_SOAR, regionAt, utopiaLifeProblems, utopiaOut, zonePlan } from '../src/index';

const roads = zonePlan('ewa_utopia').roads;
const along = (i: number, k: number): readonly [number, number] | null => { const p = roads[i]?.points; if (p === undefined) return null; const q = p[Math.round(k * (p.length - 1))]!; return [q[0], q[1]]; };

describe('who is seen from afar in Ewa Utopia', () => {
  it('everybody roams where they are seen, and every trail stays in its region', () => {
    expect(utopiaLifeProblems((x, z) => regionAt('ewa_utopia', x, z)?.id ?? null, along)).toEqual([]);
  });
  it('there is something in the air by day and by night, and something runs at every hour', () => {
    for (const h of [1, 9, 15, 21]) { expect(UTOPIA_SOAR.some((s) => utopiaOut(s.region, s.species, h))).toBe(true); expect(UTOPIA_RUN.filter((s) => utopiaOut(s.region, s.species, h)).length).toBeGreaterThan(2); }
  });
  it('the check finds what is wrong', () => {
    expect(utopiaLifeProblems(() => 'mesa', along).length).toBeGreaterThan(5);
  });
});
