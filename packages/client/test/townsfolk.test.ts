/** Townsfolk (scene/folk/): where they can go in the real towns, and that a day of them never walks through a wall or the player. */
import { describe, expect, it } from 'vitest';
import { ZONES, getHeightfield, isOut, isWalkable, townsfolkFor, zonePlan } from '@ewa/content';
import type { ZoneId } from '@ewa/content';
import { FOLK, FolkSim } from '../src/scene/folk/folk';
import type { FolkWorld } from '../src/scene/folk/folk';
import { FOLK_PATHS, buildFolkMap, route } from '../src/scene/folk/paths';
import type { FolkMap } from '../src/scene/folk/paths';

const TOWNS = ZONES.filter((z) => z.kind === 'town').map((z) => z.id);
const standing = (id: ZoneId): { x: number; z: number }[] => { const z = ZONES.find((q) => q.id === id)!; return [...z.npcs, ...z.trainers, ...z.warps, ...z.items, ...z.lore]; };
const walkable = (id: ZoneId) => { const h = getHeightfield(id); return (x: number, z: number): boolean => isWalkable(h, x, z); };
const mapOf = (id: ZoneId): FolkMap => buildFolkMap(zonePlan(id), walkable(id), standing(id))!;
const world = (id: ZoneId, map: FolkMap, hour: number): FolkWorld => ({ map, passable: walkable(id), hour, px: 60, pz: 60, pace: 0, rings: [], still: false, unseen: () => true });
const town = (id: ZoneId, hour: number, at?: Partial<FolkWorld>): { sim: FolkSim; w: FolkWorld } => {
  const w = Object.assign(world(id, mapOf(id), hour), at); const sim = new FolkSim(w, 7);
  for (const t of townsfolkFor(id)) sim.add(t);
  return { sim, w };
};

describe('the walking graph', () => {
  it('covers every town: doors, a bench, sights, places to meet, all of it connected', () => {
    for (const id of TOWNS) {
      const m = mapOf(id); const out = new Int16Array(FOLK_PATHS.maxRoute);
      expect(m.n, id).toBeGreaterThan(30);
      expect(m.doors.length, id).toBeGreaterThanOrEqual(2);
      expect(m.seats.length, id).toBeGreaterThanOrEqual(1);
      expect(m.looks.length, id).toBeGreaterThanOrEqual(3);
      expect(m.meets.length, id).toBeGreaterThanOrEqual(4);
      for (const d of m.doors) expect(route(m, m.meets[0]!, d.node, out), `${id} to a door`).toBeGreaterThanOrEqual(0);
    }
  });
  it('and every route its road', () => {
    for (const z of ZONES) if (z.kind === 'route') expect(mapOf(z.id).n, z.id).toBeGreaterThan(20);
  });
  it('no way crosses anything solid', () => {
    for (const id of TOWNS) {
      const m = mapOf(id); const ok = walkable(id);
      for (let i = 0; i < m.n; i++) for (let k = 0; k < FOLK_PATHS.ways; k++) {
        const j = m.to[i * FOLK_PATHS.ways + k]!; if (j < 0) continue;
        for (let s = 0; s <= 10; s++) expect(ok(m.x[i]! + ((m.x[j]! - m.x[i]!) * s) / 10, m.z[i]! + ((m.z[j]! - m.z[i]!) * s) / 10), `${id} ${i}-${j}`).toBe(true);
      }
    }
  });
});

describe('a day in town', () => {
  const plain = new Set(['out', 'enter', 'down', 'sit', 'up']);
  it('ten minutes of every town: they walk, talk, sit and sweep on free ground, at a stroll, and nobody stays stuck', () => {
    for (const id of TOWNS) {
      const { sim } = town(id, 12); const ok = walkable(id); const seen = new Set<string>(); const far = sim.folk.map(() => 0); let off = 0; let n = 0;
      const at = sim.folk.map((f) => ({ x: f.x, z: f.z }));
      for (let t = 0; t < 600 * 30; t++) {
        const before = sim.folk.map((f) => [f.x, f.z, f.state] as const);
        sim.step(1 / 30);
        sim.folk.forEach((f, i) => {
          seen.add(f.state === 'walk' && f.goal === 'enter' ? 'home' : f.state);
          const b = before[i]!; const d = Math.hypot(f.x - b[0], f.z - b[1]);
          if (b[2] !== 'in' && f.state !== 'in') expect(d, `${f.who.id} ${b[2]} ${f.state}`).toBeLessThan(0.06);
          far[i] = Math.max(far[i]!, Math.hypot(f.x - at[i]!.x, f.z - at[i]!.z));
          if (f.state === 'in' || plain.has(f.state) || f.goal === 'sit' || f.goal === 'meet') return;
          n++; if (!ok(f.x, f.z)) off++;
        });
      }
      expect(off / n, id).toBeLessThan(0.002);
      for (const s of ['walk', 'stand', 'chat', 'sit', 'sweep']) expect(seen.has(s), `${id} ${s}`).toBe(true);
      sim.folk.forEach((f, i) => { if (f.who.hours[0] < 12 && f.who.hours[1] > 12) expect(far[i], f.who.id).toBeGreaterThan(4); });
    }
  });

  it('they go in at dusk, one keeps a lamp through the night, and they come out in the morning', () => {
    const { sim, w } = town('mirevale', 12);
    const day = sim.out;
    expect(day).toBeGreaterThanOrEqual(6);
    w.hour = 3;
    for (let t = 0; t < 260 * 20; t++) sim.step(0.05);
    expect(sim.folk.filter((f) => f.state !== 'in').map((f) => f.who.id)).toEqual(['folk:mirevale.lamplighter']);
    w.hour = 12;
    for (let t = 0; t < 260 * 20; t++) sim.step(0.05);
    expect(sim.out).toBe(sim.folk.filter((f) => isOut(f.who.hours, 12)).length);
  });

  it('they keep off the player, who stands in the middle of the square', () => {
    const { sim, w } = town('solenne', 12, { px: 1.5, pz: 8 });
    let close = 0; let n = 0;
    for (let t = 0; t < 400 * 30; t++) { sim.step(1 / 30); for (const f of sim.folk) if (f.state !== 'in') { n++; if (Math.hypot(f.x - w.px, f.z - w.pz) < 0.45) close++; } }
    expect(close / n).toBeLessThan(0.002);
  });

  it('somebody the player walks up to steps aside; one spoken to stands and faces them', () => {
    const { sim, w } = town('mirevale', 12);
    const f = sim.folk.find((q) => q.state === 'stand')!;
    w.px = f.x + 0.3; w.pz = f.z; w.pace = 2;
    const x = f.x;
    for (let t = 0; t < 30; t++) sim.step(1 / 30);
    expect(Math.hypot(f.x - w.px, f.z - w.pz)).toBeGreaterThan(0.6);
    expect(f.x).toBeLessThan(x + 0.4);
    sim.hold(f, true);
    for (let t = 0; t < 60; t++) sim.step(1 / 30);
    expect(f.state).toBe('stand'); expect(f.look).toBe(1);
    expect(Math.abs(Math.sin(Math.atan2(w.px - f.x, w.pz - f.z) - f.yaw))).toBeLessThan(0.05);
  });

  it('waves once at a passer-by, and stands still for a photo', () => {
    const { sim, w } = town('saltmourn', 12); let waves = 0; let last: string | null = null;
    const f = sim.folk[0]!;
    for (let t = 0; t < 30 * 30; t++) { w.px = f.x + Math.sin(f.yaw) * 2.6; w.pz = f.z + Math.cos(f.yaw) * 2.6; sim.step(1 / 30); if (f.clip === 'wave' && last !== 'wave') waves++; last = f.clip; }
    expect(waves).toBe(1);
    w.still = true; const at = sim.folk.map((q) => [q.x, q.z]);
    for (let t = 0; t < 100; t++) sim.step(1 / 30);
    expect(sim.folk.map((q) => [q.x, q.z])).toEqual(at);
    expect(FOLK.waveRestS).toBeGreaterThan(30);
  });
});
