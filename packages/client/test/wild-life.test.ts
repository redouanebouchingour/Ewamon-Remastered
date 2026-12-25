import { beforeAll, describe, expect, it } from 'vitest';
import { SIGHTS, WILDLIFE, getHeightfield, interiorFootprintAt, isWalkable, isWater, staticsFor, zonePlan, ZONES } from '@ewa/content';
import type { SightId, ZoneId } from '@ewa/content';
import { Curious, Hunter, Pair, Shy } from '../src/scene/wild/loners';
import { Flock } from '../src/scene/wild/flock';
import { HabitatScan } from '../src/scene/wild/habitat';
import type { Habitat } from '../src/scene/wild/habitat';
import { Herd } from '../src/scene/wild/herd';
import type { Serpent } from '../src/scene/wild/sights';
import { WildSim } from '../src/scene/wild/sim';
import { bondOf, waryM } from '../src/scene/wild/wary';
import type { WildGroup, WildWorld } from '../src/scene/wild/group';

const ROUTES = Object.keys(WILDLIFE) as ZoneId[];
const DT = 1 / 30;
const no = new Set<string>();
const lands = new Map<ZoneId, Habitat>();
const all = (): boolean => true;

function world(zone: ZoneId, over: Partial<WildWorld> = {}): WildWorld & { heard: string[] } {
  const h = getHeightfield(zone); const heard: string[] = [];
  return { px: -80, pz: 0, pace: 0, sneaking: false, dx: 1, dz: 0, lookX: 1, lookZ: 0, fx: Number.NaN, fz: Number.NaN, hour: 10, weather: 'none', passable: (x, z) => isWalkable(h, x, z) && !isWater(h, x, z), onWater: (x, z) => isWater(h, x, z), sound: (s) => { heard.push(s); }, heard, ...over };
}
function land(zone: ZoneId): Habitat {
  let l = lands.get(zone); if (l !== undefined) return l;
  const h = getHeightfield(zone); const z = ZONES.find((q) => q.id === zone)!;
  const scan = new HabitatScan(zonePlan(zone), (x, y) => isWalkable(h, x, y) && !isWater(h, x, y) && interiorFootprintAt(zone, x, y) === null, (x, y) => isWater(h, x, y), [...z.npcs, ...z.trainers, ...z.warps, ...z.items, ...staticsFor(zone)]);
  while (!scan.step(4)) { /* a few rows a frame */ }
  l = scan.done!; lands.set(zone, l); return l;
}
/** Walks the trainer straight at (x, z) for `s` seconds, `each` after every frame. */
function go(w: WildWorld, x: number, z: number, mps: number, s: number, each: () => void): void {
  for (let t = 0; t < s; t += DT) {
    const dx = x - w.px; const dz = z - w.pz; const d = Math.hypot(dx, dz);
    if (d > 0.3 && mps > 0) { w.dx = dx / d; w.dz = dz / d; w.px += w.dx * mps * DT; w.pz += w.dz * mps * DT; w.pace = mps; } else w.pace = 0;
    each();
  }
}
const of = <T extends WildGroup>(sim: WildSim, c: new (...a: never[]) => T): T => sim.places.find((p) => p.group instanceof c)!.group as T;
/** The trainer placed `d` metres from a group, on the road's side of it. */
function near(w: WildWorld, g: WildGroup, d: number): void { const a = Math.atan2(w.px - g.cx, w.pz - g.cz); w.px = g.cx + Math.sin(a) * d; w.pz = g.cz + Math.cos(a) * d; }

beforeAll(() => { for (const r of ROUTES) land(r); }, 60_000);

describe('where they live', () => {
  it('has meadows, trees and crossings on every route, on ground clear of everybody who stands there', () => {
    for (const r of ROUTES) {
      const l = land(r); const z = ZONES.find((q) => q.id === r)!;
      expect(l.meadows.length, `${r} meadows`).toBeGreaterThanOrEqual(14);
      expect(l.trees.length, `${r} trees`).toBeGreaterThanOrEqual(5);
      expect(l.road.length, `${r} crossings`).toBeGreaterThanOrEqual(5);
      for (const m of l.meadows) for (const n of [...z.npcs, ...z.trainers, ...z.items]) expect(Math.hypot(n.x - m.x, n.z - m.z)).toBeGreaterThan(6.9);
    }
    expect(land('mire_route').shores.length).toBeGreaterThan(3);
    expect(land('tide_route').shores.length).toBeGreaterThan(3);
  });

  it('places every group of every route, each its own stretch, the hunter near its herd', () => {
    for (const r of ROUTES) {
      const sim = new WildSim(r, land(r), 77); const rows = WILDLIFE[r]!;
      expect(sim.places.length, r).toBe(rows.length);
      const xs = sim.places.map((p) => p.group.cx); expect(Math.max(...xs) - Math.min(...xs), r).toBeGreaterThan(90);
    }
  });
});

describe('twenty minutes on every route', () => {
  it('keeps them on their feet, on dry ground, whatever the hour, the sky and the trainer', () => {
    for (const r of ROUTES) {
      const sim = new WildSim(r, land(r), 4242); const w = world(r); const road = zonePlan(r).roads[0]!.points; let k = 12; let n = 0;
      const mps = [4.2, 7, 1.9, 4.2, 0];
      for (let t = 0; t < 1200; t += DT, n++) {
        const [x, z] = road[k]!; const d = Math.hypot(x - w.px, z - w.pz); const v = mps[Math.floor(t / 23) % mps.length]!;
        if (d < 1) k = k >= road.length - 14 ? 14 : k + 1; else if (d > 20) { w.px = x; w.pz = z; }
        if (v > 0 && d > 0.1) { w.dx = (x - w.px) / d; w.dz = (z - w.pz) / d; w.px += w.dx * v * DT; w.pz += w.dz * v * DT; }
        w.pace = v; w.sneaking = v === 1.9; w.hour = (6 + t / 50) % 24; w.weather = ['none', 'rain', 'sun', 'none', 'hail'][Math.floor(t / 90) % 5]!; w.fx = w.px - w.dx * 1.5; w.fz = w.pz - w.dz * 1.5;
        sim.step(DT, w, no, all);
        if (n % 15 !== 0) continue;
        for (const p of [...sim.places.filter((q) => q.out && Math.hypot(q.group.cx - w.px, q.group.cz - w.pz) < 60).map((q) => q.group), ...(sim.sight === null ? [] : [sim.sight])]) for (const m of p.m) {
          if (!Number.isFinite(m.x + m.z + m.yaw + m.lift + m.nod + m.crouch)) throw new Error(`${r} ${p.kind} ${p.species}: lost at ${t.toFixed(1)} s`);
          if (!m.flying && (!w.passable(m.x, m.z) || w.onWater(m.x, m.z))) throw new Error(`${r} ${p.kind} ${p.species} (${p.mood}) stands in something at ${m.x.toFixed(1)}, ${m.z.toFixed(1)}`);
          expect(m.lift).toBeGreaterThanOrEqual(0);
        }
      }
    }
  }, 120_000);

  it('is the same twice for one seed', () => {
    const run = (): number[] => { const sim = new WildSim('mire_route', land('mire_route'), 9); const w = world('mire_route'); go(w, 60, 0, 5, 20, () => sim.step(DT, w, no, all)); return sim.places.flatMap((p) => p.group.m.flatMap((m) => [m.x, m.z, m.yaw])); };
    expect(run()).toEqual(run());
  });
});

describe('how close they let you come', () => {
  it('is a matter of noise', () => {
    expect(waryM(0, false)).toBeLessThan(waryM(4.2, false));
    expect(waryM(4.2, false)).toBeLessThan(waryM(7, false));
    expect(waryM(1.9, true)).toBeLessThan(waryM(0, false));
    expect(waryM(7, false)).toBeGreaterThan(12);
  });

  it('depends on who walks with you', () => {
    expect(bondOf('wooltug', 'mufflo', 'galvan_route')).toBe('kin');
    expect(bondOf('darkone', 'mufflo', 'galvan_route')).toBe('feared');
    expect(bondOf('wooltug', 'smellduck', 'mire_route')).toBe('calm');
    expect(bondOf(null, 'mufflo', 'galvan_route')).toBe('none');
  });

  /** How near the trainer is when the herd runs, coming at `mps`. */
  const flight = (mps: number, sneaking: boolean, lead: string | null): number => {
    const sim = new WildSim('mire_route', land('mire_route'), 5); const h = sim.places.find((p) => p.row.species === 'mufflo')!.group as Herd; const w = world('mire_route', { sneaking }); near(w, h, 26); sim.setLead(lead);
    for (let t = 0; t < 40; t += DT) { const d = Math.hypot(h.cx - w.px, h.cz - w.pz); w.dx = (h.cx - w.px) / d; w.dz = (h.cz - w.pz) / d; w.px += w.dx * mps * DT; w.pz += w.dz * mps * DT; w.pace = mps; h.step(DT, w); if (h.mood === 'flee') return h.near; if (d < 0.8) return 0; }
    return h.near;
  };
  it('lets one who creeps come much nearer than one who runs, and their own kin nearest', () => {
    const run = flight(7, false, null); const walk = flight(4.2, false, null); const creep = flight(1.9, true, null); const kin = flight(4.2, false, 'wooltug'); const feared = flight(4.2, false, 'darkone');
    expect(run).toBeGreaterThan(11); expect(walk).toBeLessThan(8); expect(walk).toBeGreaterThan(5); expect(creep).toBeLessThan(2.6); expect(kin).toBeLessThan(3.2); expect(feared).toBeGreaterThanOrEqual(walk);
  });
});

describe('a herd', () => {
  it('has one that keeps watch, warns, and is heard by all before they run', () => {
    const sim = new WildSim('mire_route', land('mire_route'), 5); const h = sim.places.find((p) => p.row.species === 'mufflo')!.group as Herd; const w = world('mire_route'); near(w, h, 24);
    const moods: string[] = []; go(w, h.cx, h.cz, 4.2, 8, () => { h.step(DT, w); if (moods.at(-1) !== h.mood) moods.push(h.mood); });
    expect(moods.slice(0, 3)).toEqual(['calm', 'alert', 'flee']); expect(w.heard).toContain('warn');
    const from = { x: h.cx, z: h.cz }; go(w, w.px, w.pz, 0, 3, () => h.step(DT, w)); expect(Math.hypot(h.cx - w.px, h.cz - w.pz)).toBeGreaterThan(9); expect(from).toBeDefined();
  });
  it('lies down close together at night, and takes cover from the rain', () => {
    for (const [hour, weather, act] of [[23, 'none', 'sleep'], [10, 'rain', 'shelter']] as const) {
      const sim = new WildSim('mire_route', land('mire_route'), 5); const h = sim.places.find((p) => p.row.species === 'mufflo')!.group as Herd; const w = world('mire_route', { hour, weather }); near(w, h, 30);
      for (let t = 0; t < 45; t += DT) h.step(DT, w);
      expect(h.act).toBe(act); const wide = Math.max(...h.m.filter((_, i) => act !== 'sleep' || i !== h.watch).map((m) => Math.hypot(m.x - h.cx, m.z - h.cz))); expect(wide).toBeLessThan(5);
      if (act === 'sleep') expect(h.m.filter((m) => m.crouch > 0.2).length).toBe(h.m.length - 1);
    }
  });
  it('goes to drink when there is water near', () => {
    let drank = 0; for (let s = 1; s < 8; s++) { const sim = new WildSim('tide_route', land('tide_route'), s); const w = world('tide_route', { hour: 7 }); for (const p of sim.places) if (p.group instanceof Herd) { near(w, p.group, 32); for (let t = 0; t < 120; t += DT) { p.group.step(DT, w); if (p.group.act === 'drink' && p.group.m.every((m) => m.mps === 0 && m.later === 0)) { drank++; break; } } } }
    expect(drank).toBeGreaterThan(2);
  });
  it('on the Ascent a grown one keeps the watch for good, whistles for whoever starts the climb, and the young duck', () => {
    const sim = new WildSim('ascent_route', land('ascent_route'), 5); const h = sim.places.find((p) => p.row.lead === 'marmettle')!.group as Herd; const w = world('ascent_route'); near(w, h, 30);
    const last = h.m.length - 1; const s = h.m[last]!; expect(s.species).toBe('marmettle'); expect(h.m.filter((m) => m.species !== null)).toHaveLength(1);
    for (let t = 0; t < 70; t += DT) { h.step(DT, w); expect(h.watch).toBe(last); }
    expect(h.hail(w.px, w.pz)).toBe(true); expect(h.hail(w.px, w.pz)).toBe(false); expect(s.clip).toBe('idle_whistle'); s.clip = null; w.heard.length = 0;
    for (let t = 0; t < 2.4; t += DT) h.step(DT, w); expect(w.heard).not.toContain('whistle');
    for (let t = 0; t < 0.3; t += DT) h.step(DT, w); expect(w.heard.filter((q) => q === 'whistle')).toHaveLength(1);
    expect(h.m.slice(0, last).every((m) => m.pose === 'recoil')).toBe(true); expect(s.pose).toBeNull();
    for (let t = 0; t < 3; t += DT) h.step(DT, w); expect(h.hailing).toBe(false); expect(h.hail(w.px, w.pz)).toBe(true);
    // no other herd has one
    expect(sim.places.filter((p) => p.group instanceof Herd && p.group.lead !== null)).toHaveLength(1);
  });
  it('sends one over to its own kin', () => {
    const sim = new WildSim('galvan_route', land('galvan_route'), 3); sim.setLead('wooltug'); const h = sim.places.find((p) => p.row.species === 'mufflo' && p.row.kind === 'herd')!.group as Herd; const w = world('galvan_route'); near(w, h, 6.5); let nose = Infinity;
    for (let t = 0; t < 40; t += DT) { w.fx = w.px + 1; w.fz = w.pz; h.step(DT, w); if (h.guest >= 0) expect(Math.hypot(h.m[h.watch]!.x - w.px, h.m[h.watch]!.z - w.pz)).toBeLessThan(24); if (h.guest >= 0) nose = Math.min(nose, Math.hypot(h.m[h.guest]!.x - w.fx, h.m[h.guest]!.z - w.fz)); }
    expect(nose).toBeLessThan(1.7); expect(h.mood).toBe('calm');
  });
});

describe('the others', () => {
  it('a flock stays for a walker and goes up before a runner, and comes down on the ground', () => {
    const sim = new WildSim('ascent_route', land('ascent_route'), 6); const f = of(sim, Flock); const w = world('ascent_route', { hour: 10 }); near(w, f, 22); const x = f.cx; const z = f.cz;
    go(w, x, z, 4.2, 3.6, () => f.step(DT, w)); expect(f.mood).toBe('peck'); near(w, f, 20);
    go(w, x, z, 7, 1.6, () => f.step(DT, w)); expect(f.mood).toBe('up'); expect(w.heard).toContain('wings'); let high = 0;
    for (let t = 0; t < 12; t += DT) { f.step(DT, w); high = Math.max(high, f.m[0]!.lift); }
    expect(high).toBeGreaterThan(3.5); expect(f.mood).toBe('peck'); expect(f.m.every((m) => m.lift < 0.6)).toBe(true); expect(Math.hypot(f.cx - x, f.cz - z)).toBeGreaterThan(18);
  });
  it('two play, a shy one keeps its tree between', () => {
    const sim = new WildSim('mire_route', land('mire_route'), 6); const w = world('mire_route'); const p = of(sim, Pair); near(w, p, 25); const seen = new Set<string>(); let way = 0; let lx = p.m[0]!.x; let lz = p.m[0]!.z;
    for (let t = 0; t < 40; t += DT) { p.step(DT, w); seen.add(p.mood); way += Math.hypot(p.m[0]!.x - lx, p.m[0]!.z - lz); lx = p.m[0]!.x; lz = p.m[0]!.z; }
    for (const m of ['chase', 'tumble', 'rest']) expect(seen.has(m), m).toBe(true); expect(way).toBeGreaterThan(30);
    const s = of(sim, Shy); near(w, s, 12); const tree = land('mire_route').trees.reduce((a, b) => (Math.hypot(a.x - s.cx, a.z - s.cz) < Math.hypot(b.x - s.cx, b.z - s.cz) ? a : b)); let peeks = 0;
    for (let t = 0; t < 30; t += DT) { w.pace = 4; s.step(DT, w); if (s.mood === 'peek') peeks++; if (t > 5 && s.mood === 'hidden' && s.m[0]!.mps === 0) expect(Math.hypot(s.cx - w.px, s.cz - w.pz)).toBeGreaterThan(Math.hypot(tree.x - w.px, tree.z - w.pz) - 1.2); }
    expect(peeks).toBeGreaterThan(20);
  });
  it('a shy one comes out for somebody who waits', () => {
    const sim = new WildSim('mire_route', land('mire_route'), 6); const w = world('mire_route'); const s = of(sim, Shy); near(w, s, 8); let out = false;
    for (let t = 0; t < 60; t += DT) { s.step(DT, w); if (s.mood === 'out') out = true; } expect(out).toBe(true);
  });
  it('the curious one follows a walker, sits when they stop, and lets a runner be', () => {
    const sim = new WildSim('siege_route', land('siege_route'), 8); const w = world('siege_route'); const c = of(sim, Curious); near(w, c, 8); const road = zonePlan('siege_route').roads[0]!.points;
    let k = road.reduce((b, p, i) => (Math.hypot(p[0] - w.px, p[1] - w.pz) < Math.hypot(road[b]![0] - w.px, road[b]![1] - w.pz) ? i : b), 0); let followed = 0;
    for (let i = 0; i < 12; i++, k += k > road.length / 2 ? -1 : 1) go(w, road[k]![0], road[k]![1], 3.6, 1, () => { c.step(DT, w); if (c.mood === 'follow') followed += DT; });
    expect(followed).toBeGreaterThan(5); expect(c.near).toBeLessThan(12);
    go(w, w.px, w.pz, 0, 6, () => c.step(DT, w)); expect(c.mood).toBe('sit');
    go(w, c.cx, c.cz, 7, 1.2, () => c.step(DT, w)); expect(c.mood).toBe('flee');
  });
  it('a hunter stalks, rushes and misses, and the herd scatters', () => {
    const sim = new WildSim('siege_route', land('siege_route'), 8); const h = of(sim, Hunter); const herd = sim.places.find((p) => p.row.species === 'scraphog' && p.row.kind === 'herd')!.group as Herd; const w = world('siege_route'); near(w, h, 34); const seen = new Set<string>(); let ran = false;
    sim.step(DT, w, no, all); for (let t = 0; t < 240; t += DT) { sim.step(DT, w, no, all); seen.add(h.mood); if (herd.mood === 'flee') ran = true; }
    for (const m of ['stalk', 'freeze', 'rush', 'miss', 'rest']) expect(seen.has(m), m).toBe(true); expect(ran).toBe(true); expect(herd.m.length).toBeGreaterThanOrEqual(4);
  });
});

describe('the sights', () => {
  const HOUR: Record<SightId, number> = { crossing: 6.5, duel: 17.2, raindance: 12, procession: 23, serpent: 12 };
  it('each finds a place on each of its routes, plays to its end, and is seen once', () => {
    for (const s of SIGHTS) for (const zone of Object.keys(s.cast) as ZoneId[]) {
      const sim = new WildSim(zone, land(zone), 31); const w = world(zone, { hour: HOUR[s.id], weather: s.weather ?? 'none' }); const seen: string[] = []; sim.onSeen = (id) => seen.push(id); const road = zonePlan(zone).roads[0]!.points; const moods = new Set<string>(); let ok = false;
      for (let k = 24; k < road.length - 30 && !ok; k += 3) { w.px = road[k]![0]; w.pz = road[k]![1]; const q = road[k + 2]!; const d = Math.hypot(q[0] - w.px, q[1] - w.pz); w.lookX = (q[0] - w.px) / d; w.lookZ = (q[1] - w.pz) / d; ok = sim.begin(s.id, w, all); }
      expect(ok, `${s.id} in ${zone}`).toBe(true);
      const at = sim.sight!; if (s.id !== 'serpent' && s.id !== 'procession') near(w, at, 16);
      for (let t = 0; t < 60 && sim.sight === at; t += DT) { sim.step(DT, w, no, all); moods.add(at.mood); }
      expect(seen, `${s.id} in ${zone}`).toEqual([s.id]);
      if (s.id === 'crossing') expect(moods.has('graze'), `${zone} ${[...moods].join(' ')}`).toBe(true);
      if (s.id === 'duel') expect(moods.has('leave'), `${zone} ${[...moods].join(' ')}`).toBe(true);
      if (s.id === 'serpent') expect(at.over).toBe(true);
    }
  });
  it('the serpent goes over the trainer, comes down where they look and is gone', () => {
    const sim = new WildSim('ash_route', land('ash_route'), 5); const w = world('ash_route', { hour: 12 }); expect(sim.begin('serpent', w, all)).toBe(true); const s = sim.sight as Serpent; const m = s.m[0]!; let over = Infinity; let low = Infinity; let dark = 0; let lens = 0;
    for (let t = 0; t < 20 && !s.over; t += DT) { sim.step(DT, w, no, all); over = Math.min(over, s.near); const ahead = (m.x - w.px) * w.lookX + (m.z - w.pz) * w.lookZ; if (ahead > 72 && ahead < 104) { low = Math.min(low, m.lift); lens += DT; expect(Math.atan2(m.lift + 3.5 * m.size - 3.4, ahead + 7)).toBeLessThan(0.145); } dark = Math.max(dark, s.shadow.k); }
    expect(over).toBeLessThan(9); expect(low).toBeGreaterThan(3.5); expect(lens).toBeGreaterThan(2.5); expect(dark).toBe(1); expect(s.over).toBe(true);
  });
  it('come by themselves in their hours, one at a time, and not at others', () => {
    const road = zonePlan('mire_route').roads[0]!.points; let came = 0; for (let k = 1; k <= 12; k++) { const sim = new WildSim('mire_route', land('mire_route'), k); const w = world('mire_route', { hour: 6.5 }); for (let t = 0; t < 200 && sim.sight === null; t += 0.1) { const p = road[Math.min(110, 16 + Math.floor(t * 2) % 90)]!; w.px = p[0]; w.pz = p[1]; sim.step(0.1, w, no, all); } if (sim.sight?.id === 'crossing') came++; }
    expect(came).toBeGreaterThan(7);
    const sim = new WildSim('mire_route', land('mire_route'), 3); const w = world('mire_route', { px: -40, hour: 12 }); for (let t = 0; t < 400; t += 0.1) sim.step(0.1, w, no, all); expect(sim.sight).toBeNull();
  });
});
