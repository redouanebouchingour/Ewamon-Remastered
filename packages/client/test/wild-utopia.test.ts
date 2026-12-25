import { describe, expect, it } from 'vitest';
import { getHeightfield, isWater, zonePlan } from '@ewa/content';
import type { WildWorld } from '../src/scene/wild/group';
import { RUN, SOAR, UtopiaSim } from '../src/scene/wild/utopia';
import type { Run, Soar } from '../src/scene/wild/utopia';

const h = getHeightfield('ewa_utopia');
const world = (o: Partial<WildWorld> = {}): WildWorld => ({ px: 0, pz: 340, pace: 0, sneaking: false, dx: 0, dz: -1, lookX: 0, lookZ: -1, fx: Number.NaN, fz: Number.NaN, hour: 12, weather: 'none', alt: 0, passable: (x, z) => !isWater(h, x, z), onWater: (x, z) => isWater(h, x, z), sound: () => {}, ...o });
const NO = new Set<string>();
const sim = (): UtopiaSim => new UtopiaSim(zonePlan('ewa_utopia').roads, 5);

describe('Ewa Utopia from a height', () => {
  it('somebody circles in sight of whoever arrives, by day and by night something moves near the gate', () => {
    const s = sim(); const w = world(); s.step(1 / 30, w, NO, () => false);
    const near = s.places.filter((p) => p.out && Math.hypot(p.group.cx, p.group.cz - 340) < 120);
    expect(near.some((p) => p.row.kind === 'soar')).toBe(true);
    const n = sim(); n.step(1 / 30, world({ hour: 23 }), NO, () => false);
    expect(n.places.some((p) => p.out && p.row.kind === 'run' && Math.hypot(p.group.cx, p.group.cz - 340) < 190)).toBe(true);
  });

  it('nobody jumps, turns over or goes under the ground in five minutes', () => {
    const s = sim(); const w = world(); const dt = 1 / 30;
    for (let t = 0; t < 300; t += dt) {
      const was = s.places.map((p) => p.group.m.map((m) => [m.x, m.z, m.lift] as const));
      w.px = 60 * Math.sin(t * 0.05); w.pz = 280 + 60 * Math.cos(t * 0.05); w.alt = t > 60 && t < 200 ? 24 : 0;
      s.step(dt, w, NO, () => false);
      s.places.forEach((p, i) => p.group.m.forEach((m, j) => { const o = was[i]![j]!; expect(Math.hypot(m.x - o[0], m.z - o[1], m.lift - o[2])).toBeLessThan((SOAR.chaseMps + 1) * dt); expect(m.lift).toBeGreaterThanOrEqual(0); }));
    }
  });

  it('fliers come along with a flying trainer, at their side and not in front, and leave them again', () => {
    const g = sim().places.find((p) => p.row.kind === 'soar')!.group as Soar; const w = world({ px: g.cx, pz: g.cz, alt: 18 });
    let along = 0; let left = false;
    for (let t = 0; t < 45; t += 1 / 30) { w.pz -= 9 / 30; g.step(1 / 30, w); if (g.mood === 'along') along += 1 / 30; else if (along > 0) left = true; if (along > 8 && g.mood === 'along') for (const m of g.m) { expect(Math.hypot(m.x - w.px, m.z - w.pz)).toBeGreaterThan(3); expect(m.z - w.pz).toBeGreaterThan(-4); } }
    expect(along).toBeGreaterThan(10); expect(left).toBe(true);
  });

  it('a herd runs its trail to the end, rests, comes back, and goes round who stands on it', () => {
    const p = sim().places.find((q) => q.row.kind === 'run')!.group as Run; const w = world({ px: 500, pz: 500 }); const moods = new Set<string>(); let turned = 0; p.step(1 / 30, w); let was = p.cz;
    for (let t = 0; t < 120; t += 1 / 30) { p.step(1 / 30, w); moods.add(p.mood); if (Math.sign(p.cz - was) !== 0) turned = Math.max(turned, Math.abs(p.cz - was)); was = p.cz; }
    expect([...moods].sort()).toEqual(['rest', 'run']); expect(turned).toBeLessThan((RUN.mps * 1.5) / 30);
    const r = zonePlan('ewa_utopia').roads[14]!.points; const mid = r[Math.round(r.length * 0.5)]!; w.px = mid[0]; w.pz = mid[1]; let near = Infinity;
    for (let t = 0; t < 120; t += 1 / 30) { p.step(1 / 30, w); near = Math.min(near, p.near); }
    expect(near).toBeGreaterThan(1.5);
  });
});
