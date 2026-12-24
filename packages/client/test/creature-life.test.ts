/** Ewamon that stand about (scene/creatureLife.ts): they keep near their place, sleep at night, look up, and the small ones run and return. */
import { describe, expect, it } from 'vitest';
import { CreatureLife, LIFE } from '../src/scene/creatureLife';
import type { LifeEnv } from '../src/scene/creatureLife';

const env = (o: Partial<LifeEnv> = {}): LifeEnv => ({ px: 50, pz: 50, pace: 0, hour: 12, still: false, passable: () => true, ...o });
const make = (o: Partial<ConstructorParameters<typeof CreatureLife>[3]> = {}): CreatureLife => new CreatureLife(0, 0, null, { heightM: 0.5, pet: false, indoors: false, sleeps: true, seed: 11, ...o });

describe('creature life', () => {
  it('ambles and grazes within a few metres of its place', () => {
    const c = make(); const e = env(); const seen = new Set<string>(); let far = 0; let low = 0;
    for (let t = 0; t < 180 * 30; t++) { c.step(1 / 30, e); seen.add(c.state); far = Math.max(far, Math.hypot(c.x, c.z)); low = Math.max(low, c.nod); }
    expect([...seen].sort()).toEqual(['graze', 'idle', 'walk']);
    expect(far).toBeGreaterThan(1.5); expect(far).toBeLessThanOrEqual(LIFE.rangeM + 0.01);
    expect(low).toBeGreaterThan(0.15);
  });
  it('sleeps at its place at night and wakes in the morning; a ghost does not', () => {
    const c = make(); const e = env(); for (let t = 0; t < 900; t++) c.step(1 / 30, e);
    e.hour = 23; for (let t = 0; t < 40 * 30; t++) c.step(1 / 30, e);
    expect(c.state).toBe('sleep'); expect(c.crouch).toBeGreaterThan(0.2); expect(Math.hypot(c.x, c.z)).toBeLessThan(0.6);
    e.hour = 9; for (let t = 0; t < 3 * 30; t++) c.step(1 / 30, e);
    expect(c.state).not.toBe('sleep'); expect(c.crouch).toBeLessThan(0.05);
    const g = make({ sleeps: false }); e.hour = 23; for (let t = 0; t < 40 * 30; t++) { g.step(1 / 30, e); expect(g.state).not.toBe('sleep'); }
  });
  it('looks up at a trainer who walks by', () => {
    const c = make({ heightM: 1.4 }); const e = env({ px: 3, pz: 0, pace: 1.5 });
    for (let t = 0; t < 40; t++) c.step(1 / 30, e);
    expect(c.state).toBe('look'); expect(c.yaw).toBeCloseTo(Math.PI / 2, 1);
  });
  it('a small one runs from a runner, stays away while they are near, and comes home', () => {
    const c = make(); const e = env({ px: 4, pz: 0, pace: 6 }); let frights = 0;
    for (let t = 0; t < 60; t++) if (c.step(1 / 30, e)) frights++;
    expect(frights).toBe(1); expect(c.x).toBeLessThan(-4);
    e.pace = 0; for (let t = 0; t < 20 * 30; t++) c.step(1 / 30, e);
    expect(Math.hypot(c.x, c.z)).toBeGreaterThan(4);
    e.px = 40; for (let t = 0; t < 20 * 30; t++) c.step(1 / 30, e);
    expect(Math.hypot(c.x, c.z)).toBeLessThan(LIFE.rangeM + 0.1);
  });
  it('a pet and one in a hall stay; nothing moves for a photo; walls hold', () => {
    for (const o of [{ pet: true }, { indoors: true }]) { const c = make(o); const e = env({ px: 2, pz: 0, pace: 7 }); for (let t = 0; t < 900; t++) { c.step(1 / 30, e); expect(Math.hypot(c.x, c.z)).toBeLessThanOrEqual(LIFE.petRangeM + 0.01); } }
    const s = make(); const e = env({ still: true, px: 1, pace: 6 }); for (let t = 0; t < 90; t++) s.step(1 / 30, e); expect([s.x, s.z]).toEqual([0, 0]);
    const w = make({ heightM: 2 }); const wall = env({ passable: (x) => x < 0.5 }); for (let t = 0; t < 200 * 30; t++) { w.step(1 / 30, wall); expect(w.x).toBeLessThan(0.5); }
  });
});
