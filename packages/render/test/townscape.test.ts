/**
 * What gives a town its face (`zone/generators/townscape.ts`, `townGates.ts`, `zone/movers.ts`, `Parts.paint`; IMPLEMENTATION-NOTES "Four towns with a face", "Four more towns"):
 * paint survives every way a part is merged and never lies on the ground's surfaces, the lines hang over everybody's head,
 * the boats lie on water nobody walks, and the horizon stands outside the walkable square.
 */
import { describe, expect, it } from 'vitest';
import { Box3, Object3D, Scene, Vector3, type BufferGeometry } from 'three/webgpu';
import { linearRgb } from '../src/materials/graph.js';
import { SURFACES } from '../src/materials/surfaces.js';
import { heightClamped, walkableAt, waterAt } from '../src/terrain/field.js';
import { Parts, box, propGeo, trs } from '../src/zone/geo.js';
import { housePaint, wallTopOf } from '../src/zone/generators/buildings.js';
import { SOLID_SET_PIECES, zonePlan, type ZoneId } from '@ewa/content';
import { addPropTier } from '../src/zone/generators/common.js';
import { hammerAt, HAMMER_S } from '../src/zone/generators/forge.js';
import { GATE_CLEAR_M, GATE_UNDER_M, TOWN_GATES, WALL_GATES, buildTownGate, inlaySteps, railSteps } from '../src/zone/generators/townGates.js';
import { toAndFro, type Pose } from '../src/zone/movers.js';
import { drain } from '../src/steps.js';
import { BIOME_GENERATORS } from '../src/zone/generators/index.js';
import { setSurfaces } from '../src/zone/generators/set.js';
import { CLEAR_M, HARBOUR, HORIZON, TOWN_LINES, buildBoat, buildTownLine, townLines, type Tiers } from '../src/zone/generators/townscape.js';
import { SET_PIECE_LIGHTS, layoutOf } from '../src/zone/layout.js';
import { buildZone } from '../src/zone/builder.js';
import { mockLibrary, realSpec } from './zone-helpers.js';

const NEW: ZoneId[] = ['cinderhold', 'vesperveil', 'forgewall', 'solenne'];
const TOWNS: ZoneId[] = ['saltmourn', 'skyrend', 'stormrook', 'marrowdig', ...NEW];

/** The distinct vertex colours of a geometry, in order of appearance. */
function colours(g: BufferGeometry): string[] {
  const c = g.getAttribute('color'); const out: string[] = [];
  for (let i = 0; i < c.count; i++) { const k = [c.getX(i), c.getY(i), c.getZ(i)].map((v) => v.toFixed(4)).join(); if (!out.includes(k)) out.push(k); }
  return out;
}
const key = (hex: string): string => { const v = linearRgb(hex); return [v.x, v.y, v.z].map((x) => x.toFixed(4)).join(); };
const OWN = key(SURFACES.plaster.albedo);

describe('paint', () => {
  const some = (): Parts => {
    const p = new Parts();
    box(p, 'plaster', 0, 0, 0, 1, 1, 1);
    p.paint('#a03020'); box(p, 'plaster', 2, 0, 0, 1, 1, 1);
    p.paint(null); box(p, 'plaster', 4, 0, 0, 1, 1, 1);
    return p;
  };

  it('a painted part has its colour, its neighbours the surface\'s own (which the material leaves alone)', () => {
    expect(colours(some().build().geometry)).toEqual([OWN, key('#a03020')]);
    const plain = new Parts(); box(plain, 'plaster', 0, 0, 0, 1, 1, 1);
    expect(colours(plain.build().geometry)).toEqual([OWN]);
  });

  it('comes along when parts are merged, moved, or a built prop is taken apart again', () => {
    const into = new Parts(); box(into, 'plaster', 9, 0, 0, 1, 1, 1); into.addParts(some(), trs(0, 3, 0, 1));
    const a = into.build().geometry;
    expect(colours(a)).toEqual([OWN, key('#a03020')]);
    const again = new Parts(); box(again, 'timber', 0, 0, 0, 1, 1, 1);
    addPropTier(again, propGeo(some(), some(), some()), 0, trs(1, 0, 0));
    const g = again.build(['plaster']);
    expect(colours(g.geometry)).toEqual([OWN, key('#a03020'), key(SURFACES.timber.albedo)]);
    // as many painted triangles as went in
    const c = g.geometry.getAttribute('color'); const red = linearRgb('#a03020'); let n = 0;
    for (let i = 0; i < c.count; i++) if (Math.abs(c.getX(i) - red.x) < 1e-5) n++;
    const one = new Parts(); box(one, 'plaster', 0, 0, 0, 1, 1, 1);
    expect(n).toBe(one.triangles() * 3);
  });

  it('is never put on the ground\'s surfaces, and neighbours in a town do not wear the same', () => {
    for (const id of TOWNS) {
      const spec = realSpec(id); const st = BIOME_GENERATORS[spec.generators].building;
      const looks = spec.buildings.map((b) => housePaint(st, b));
      for (const p of looks) { expect(p, id).not.toBeNull(); for (const s of Object.keys(p!)) expect(SURFACES[s as keyof typeof SURFACES].triplanar, `${id} ${s}`).toBe(false); }
      expect(new Set(looks.map((p) => JSON.stringify(p))).size, id).toBeGreaterThan(spec.buildings.length - 3);
    }
  });
});

describe('over a town', () => {
  it.each(TOWNS)('%s: its lines run from the landmark to its houses, over the head of a rider', (id) => {
    const spec = realSpec(id); const h = spec.heightfield; const sp = layoutOf(spec).setPiece; const set = BIOME_GENERATORS[spec.generators];
    const kind = TOWN_LINES[spec.biome]!.kind;
    const top = (b: (typeof spec.buildings)[number]): number => heightClamped(h, b.x, b.z);
    const lamps = spec.lights.filter((l) => l.housing.kind === 'generated' && l.housing.generator !== 'beacon' && Math.hypot(l.position[0], l.position[2]) < 19).map((l): [number, number, number] => [l.position[0], l.position[1] + 0.42, l.position[2]]);
    const lines = townLines(spec.biome, sp.x, sp.z, heightClamped(h, sp.x, sp.z), spec.buildings, lamps, set, (x, z) => heightClamped(h, x, z), top);
    expect(lines.length).toBeGreaterThan(kind === 'ropeway' ? 1 : 4);
    for (const l of lines) {
      const t: Tiers = [new Parts(), new Parts(), new Parts()];
      buildTownLine(l, kind, set, () => t);
      const g = t[0].build(); const p = g.geometry.getAttribute('position');
      let low = Infinity;
      for (let i = 0; i < p.count; i++) if (Math.hypot(p.getX(i) - l.b[0], p.getZ(i) - l.b[2]) > 1.6) low = Math.min(low, p.getY(i) - heightClamped(h, p.getX(i), p.getZ(i)));
      expect(low, `${id} to ${l.to} at ${l.b[0].toFixed(0)}, ${l.b[2].toFixed(0)}`).toBeGreaterThan(l.to === 'lamp' ? 1.9 : CLEAR_M - 0.5);
      // nothing the zone does not bind already
      for (const s of g.surfaces) expect([...setSurfaces(set), 'lantern_metal', 'glass_warm'], `${id} ${s}`).toContain(s);
      expect(wallTopOf(set.building, spec.buildings[0]!)).toBeGreaterThan(2.5);
    }
  });

  it('Saltmourn\'s boats float: on its water, off its piers', () => {
    const h = realSpec('saltmourn').heightfield;
    const set = BIOME_GENERATORS.salt;
    for (const b of HARBOUR) {
      const t: Tiers = [new Parts(), new Parts(), new Parts()];
      buildBoat(t, set, b.look, trs(b.x, 0, b.z, b.yaw));
      const p = t[0].build().geometry.getAttribute('position');
      for (let i = 0; i < p.count; i += 7) {
        if (p.getY(i) > 1) continue;      // a boom may reach over the planks
        const x = p.getX(i); const z = p.getZ(i);
        expect(waterAt(h, x, z) && !walkableAt(h, x, z), `the boat at ${b.x}, ${b.z}`).toBe(true);
      }
    }
  });

  it('a coloured column keeps its colour when the house round it is painted', () => {
    const p = new Parts(); box(p, 'plaster', 0, 0, 0, 1, 1, 1); p.paint('#a03020'); box(p, 'plaster', 2, 0, 0, 1, 1, 1); p.paint(null);
    p.tint('plaster', '#204060');
    expect(colours(p.build().geometry)).toEqual([key('#204060'), key('#a03020')]);
    const q = new Parts(); box(q, 'plaster', 0, 0, 0, 1, 1, 1); q.tint('plaster', '#204060');
    expect(colours(q.build().geometry)).toEqual([key('#204060')]);
  });

  it('the horizon stands outside the walkable square', () => {
    for (const [id, list] of Object.entries(HORIZON)) for (const q of list) {
      const at = q.kind === 'pylons' ? q.at : [[q.x, q.z] as const];
      for (const [x, z] of at) expect(Math.max(Math.abs(x), Math.abs(z)), id).toBeGreaterThan(65.5);
    }
  });
});

/** Every lod0 vertex of some parts. */
function* points(p: Parts): Generator<readonly [number, number, number]> { const a = p.build().geometry.getAttribute('position'); for (let i = 0; i < a.count; i++) yield [a.getX(i), a.getY(i), a.getZ(i)]; }

describe('the landmarks of the last four towns', () => {
  /** Under this height (m) a trainer would walk into it. */
  const HEAD = 2.3;
  it.each(NEW)('%s: what stands on the ground is inside the solid content gave it, and it is seen from afar', (id) => {
    const spec = realSpec(id); const sp = zonePlan(id).setPiece; const set = BIOME_GENERATORS[spec.generators]; const h = spec.heightfield;
    const y0 = heightClamped(h, sp.x, sp.z); const geo = set.setPieces[sp.id]!({ set, seed: spec.seed, ground: (x, z) => heightClamped(h, sp.x + x, sp.z + z) - y0 });
    for (const g of [geo.lod0, geo.lod1, geo.lod2]) {
      const p = g.getAttribute('position'); let top = 0; let wide = 0;
      for (let i = 0; i < p.count; i++) {
        const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)]; top = Math.max(top, y);
        if (y > HEAD || y < 0.15) continue;
        if (SOLID_SET_PIECES.has(sp.id)) expect(Math.abs(x) <= sp.hw * 0.6 + 0.02 && Math.abs(z) <= sp.hd * 0.6 + 0.02, `${id} ${x.toFixed(2)}, ${y.toFixed(2)}, ${z.toFixed(2)}`).toBe(true);
        else wide = Math.max(wide, Math.min(Math.abs(Math.abs(x) - 6.4), Math.abs(z)) < 1.2 ? Infinity : 0);
      }
      // nothing solid for content: then only legs, never across the way under them
      if (!SOLID_SET_PIECES.has(sp.id)) expect(wide, `${id}: something stands in the way under the gate`).toBe(0);
      expect(top, id).toBeGreaterThan(15);
    }
  });

  it.each(NEW)('%s: what moves on it stays over everybody\'s head and comes back', (id) => {
    const spec = realSpec(id); const sp = zonePlan(id).setPiece; const set = BIOME_GENERATORS[spec.generators];
    const list = set.movers![sp.id]!({ set, seed: spec.seed, ground: () => 0 });
    expect(list.length).toBeGreaterThan(0); expect(new Set(list.map((m) => m.id)).size).toBe(list.length);
    const o: Pose = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0 };
    for (const m of list) {
      const own = [...points(m.parts)]; const box3 = new Box3(); const q = new Object3D(); q.rotation.order = 'YXZ'; const v = new Vector3(); let moved = 0; let first: string | null = null;
      for (let t = 0; t < 60; t += 1.7) {
        o.x = o.y = o.z = o.rx = o.ry = o.rz = 0; m.pose(t, o); q.position.set(o.x, o.y, o.z); q.rotation.set(o.rx, o.ry, o.rz); q.updateMatrixWorld();
        for (const c of own) box3.expandByPoint(v.set(...c).applyMatrix4(q.matrixWorld));
        const s = JSON.stringify(o); if (first === null) first = s; else if (s !== first) moved++;
      }
      expect(moved, m.id).toBeGreaterThan(20);
      expect(box3.min.y, m.id).toBeGreaterThan(id === 'cinderhold' ? HEAD : 4.5);
    }
  });

  it('the hammer rests on the anvil, goes up slowly and comes down fast', () => {
    const at = (u: number): number => hammerAt(u * HAMMER_S);
    expect(at(0.12)).toBe(0); expect(at(0.9)).toBe(1);
    expect(at(0.5)).toBeGreaterThan(0.2); expect(at(0.5)).toBeLessThan(0.8);
    let last = 0; for (let u = 0.16; u < 0.86; u += 0.01) { expect(at(u)).toBeGreaterThanOrEqual(last); last = at(u); }
    for (let u = 0; u < 3; u += 0.01) { expect(at(u)).toBeGreaterThanOrEqual(0); expect(at(u)).toBeLessThanOrEqual(1); }
    expect(toAndFro(0, 10, 0.1)).toBe(0); expect(toAndFro(5.5, 10, 0.1)).toBe(1); expect(toAndFro(3, 10, 0.1)).toBeCloseTo(toAndFro(8, 10, 0.1), 5);
  });
});

describe('fire in the open', () => {
  it('every bowl of Forgewall is noted for the flames: the lamps on the zone, the Great Gate\'s two on the gate', async () => {
    const spec = realSpec('forgewall'); const h = buildZone(spec, { materials: await mockLibrary(), lighting: null, scene: new Scene() });
    const lamps = spec.lights.filter((l) => l.housing.kind === 'generated' && l.housing.generator === 'brazier');
    expect((h.group.userData['ewaFires'] as unknown[]).length).toBe(lamps.length);
    const gate = h.group.getObjectByName('ewa:setpiece:forge_great_gate')!;
    expect(gate.userData['ewaFires']).toEqual(SET_PIECE_LIGHTS.forge_great_gate.map((l) => l.local));
    h.dispose();
  }, 60_000);
});

describe('where a town ends', () => {
  const tiers = (): Tiers => [new Parts(), new Parts(), new Parts()];
  it('a gate leaves its road open, as wide as the gap and higher than a rider', () => {
    for (const id of NEW) {
      const spec = realSpec(id); const set = BIOME_GENERATORS[spec.generators]; const wall = WALL_GATES[id]; const gate = wall?.gate ?? TOWN_GATES[spec.biome];
      if (gate === undefined) continue;
      for (const side of ['n', 'e', 's', 'w'] as const) {
        const t = tiers(); const out = wall?.at ?? 65.2; buildTownGate(gate, t, set, side, 2, out, () => 0);
        for (const [x, y, z] of points(t[0])) {
          const across = Math.abs((side === 'n' || side === 's' ? x : z) - 2);
          if (across < GATE_CLEAR_M - 0.35) expect(y, `${id} ${side}`).toBeGreaterThan(GATE_UNDER_M - 0.75);
          if (y < 2) expect(Math.abs(side === 'n' || side === 's' ? z : x), `${id} ${side}`).toBeGreaterThan(out - 2.5);
        }
      }
    }
  });

  it('rails and the pattern of a square lie flush with the ground', () => {
    const slope = (x: number, z: number): number => x * 0.03 - z * 0.02;
    const t = tiers(); drain(railSteps([[4, 0], [20, 1], [40, -2], [64, 0]], slope, () => t));
    for (const b of ['capital', 'forge'] as const) drain(inlaySteps(b, { x: 0, z: 0, r: 14 }, 8, slope, () => t));
    let n = 0; for (const [x, y, z] of points(t[0])) { const up = y - slope(x, z); expect(up).toBeGreaterThan(-0.02); expect(up).toBeLessThan(0.13); n++; }
    expect(n).toBeGreaterThan(900);
  });
});
