/**
 * What gives a town its face (`zone/generators/townscape.ts`, `Parts.paint`; IMPLEMENTATION-NOTES "Four towns with a face"):
 * paint survives every way a part is merged and never lies on the ground's surfaces, the lines hang over everybody's head,
 * the boats lie on water nobody walks, and the horizon stands outside the walkable square.
 */
import { describe, expect, it } from 'vitest';
import type { BufferGeometry } from 'three/webgpu';
import type { ZoneId } from '@ewa/content';
import { linearRgb } from '../src/materials/graph.js';
import { SURFACES } from '../src/materials/surfaces.js';
import { heightClamped, walkableAt, waterAt } from '../src/terrain/field.js';
import { Parts, box, propGeo, trs } from '../src/zone/geo.js';
import { housePaint, wallTopOf } from '../src/zone/generators/buildings.js';
import { addPropTier } from '../src/zone/generators/common.js';
import { BIOME_GENERATORS } from '../src/zone/generators/index.js';
import { setSurfaces } from '../src/zone/generators/set.js';
import { CLEAR_M, HARBOUR, HORIZON, TOWN_LINES, buildBoat, buildTownLine, townLines, type Tiers } from '../src/zone/generators/townscape.js';
import { layoutOf } from '../src/zone/layout.js';
import { realSpec } from './zone-helpers.js';

const TOWNS: ZoneId[] = ['saltmourn', 'skyrend', 'stormrook', 'marrowdig'];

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

  it('the horizon stands outside the walkable square', () => {
    for (const [id, list] of Object.entries(HORIZON)) for (const q of list) {
      const at = q.kind === 'pylons' ? q.at : [[q.x, q.z] as const];
      for (const [x, z] of at) expect(Math.max(Math.abs(x), Math.abs(z)), id).toBeGreaterThan(65.5);
    }
  });
});
