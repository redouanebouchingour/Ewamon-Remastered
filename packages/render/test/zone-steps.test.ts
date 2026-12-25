/**
 * The zone build in steps (`builder.ts` `buildZoneSteps`): a step is never split, so one long step is one frozen frame.
 * What a step may do is counted here, not timed: vertices written, grid points tried. And what made the steps short may not
 * move a vertex: the shortcuts of `geo.ts` and `layout.ts` are held to three's own geometry and to the plain loops.
 */
import { describe, expect, it } from 'vitest';
import { BufferAttribute, BufferGeometry, ExtrudeGeometry, Matrix4, Shape } from 'three/webgpu';
import type { ZoneId } from '@ewa/content';
import type { ZoneSpec } from '../src/contracts.js';
import { wetNear } from '../src/terrain/field.js';
import { buildZone, buildZoneSteps, zoneSurfaces, type ZoneHandleImpl } from '../src/zone/builder.js';
import { Digest, MERGE_VERTS, Parts, bevelledBox, lathe, trs } from '../src/zone/geo.js';
import { createSplatContext, footprintDistance, inEllipse, inSetPiece, layoutOf, roadDistance, roadEdge, roundBody, scatterClear, wetAround, type SplatContext } from '../src/zone/layout.js';
import { createPrng } from '../src/zone/prng.js';
import { POINTS_PER_STEP, jitteredPointSteps } from '../src/zone/scatter.js';
import { mockLibrary, realSpec } from './zone-helpers.js';

const bytes = (a: ArrayBufferView): string => new Digest().add(a).hex();
const array = (g: BufferGeometry, name: string): Float32Array => g.getAttribute(name).array as Float32Array;

/** Vertices put into `Parts` between two yields of a zone build: the largest number, and the label it ended on. */
async function heaviestStep(spec: ZoneSpec): Promise<{ readonly verts: number; readonly label: string }> {
  const lib = await mockLibrary();
  await lib.preload(zoneSurfaces(spec));
  const P = Parts.prototype;
  const { addRange, addMesh, addParts, tri } = P;
  let n = 0; let most = { verts: 0, label: '' };
  P.addRange = function (...a) { n += a[3]; return addRange.apply(this, a); };
  P.addMesh = function (...a) { n += a[3].length; return addMesh.apply(this, a); };
  P.addParts = function (...a) { n += a[0].triangles() * 3; return addParts.apply(this, a); };
  P.tri = function (...a) { n += 3; return tri.apply(this, a); };
  try {
    const g = buildZoneSteps(spec, { materials: lib, lighting: null, scene: null });
    for (;;) {
      const r = g.next();
      if (n > most.verts) most = { verts: n, label: r.done === true ? '(end)' : r.value };
      n = 0;
      if (r.done === true) { r.value.dispose(); return most; }
    }
  } finally { Object.assign(P, { addRange, addMesh, addParts, tri }); }
}

/** Every number a build made: each attribute and index of each geometry, the groups, the instances. */
function everything(h: ZoneHandleImpl): string[] {
  return [
    h.geometryDigest,
    ...h.geometries.map((g) => [...Object.entries(g.attributes).map(([k, a]) => `${k}:${bytes(a.array)}`), g.index === null ? '' : bytes(g.index.array), JSON.stringify(g.groups), String(g.boundingSphere?.radius)].join(' ')),
    ...h.scatterInstances().map((s) => `${s.kind}:${bytes(s.matrices)}`),
  ];
}

describe('no step does more than its share', () => {
  // the most is a landmark's, whose builder knows no steps (80 000); a hall's thicket was one step of a million
  // skyrend: ten halls under a conifer thicket; the wooded route; the wild area is the same code region by region
  it.each(['skyrend', 'mire_route'] as const)('%s: the vertices written between two yields', async (id) => {
    const most = await heaviestStep(realSpec(id));
    expect(most.verts, `before '${most.label}'`).toBeLessThan(100_000);
  });

  it('a merge yields every MERGE_VERTS vertices, copied and measured', () => {
    const p = new Parts();
    const g = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(9 * 20_000), 3));
    for (let k = 0; k < 4; k++) p.add('plaster', g, trs(k, 0, 0));
    const verts = 4 * 60_000;
    let yields = 0;
    for (const s = p.buildSteps(); s.next().done !== true;) yields++;
    expect(yields).toBeGreaterThanOrEqual(3 * Math.floor(verts / MERGE_VERTS) - 3);
  });

  it('scatter points: one row of a wide field is many steps', () => {
    let tried = 0; let most = 0; let steps = 0;
    const g = jitteredPointSteps(-400, 400, -2, 2, 4, 7, () => { tried++; return 1; });
    for (;;) {
      const r = g.next();
      most = Math.max(most, tried); tried = 0; steps++;
      if (r.done === true) { expect(r.value.length).toBeGreaterThan(5000); break; }
    }
    expect(most).toBeLessThanOrEqual(POINTS_PER_STEP);
    expect(steps).toBeGreaterThan(10);
  });
});

describe('two builds in turn', () => {
  it('a town and a route built step by step beside each other are what each is alone', async () => {
    const lib = await mockLibrary();
    const specs = [realSpec('stormrook'), realSpec('mire_route')] as const;
    for (const s of specs) await lib.preload(zoneSurfaces(s));
    const deps = { materials: lib, lighting: null, scene: null };
    const alone = specs.map((s) => { const h = buildZone(s, deps); const e = everything(h); h.dispose(); return e; });
    const runs = specs.map((s) => ({ g: buildZoneSteps(s, deps), done: null as ZoneHandleImpl | null }));
    while (runs.some((r) => r.done === null)) {
      for (const r of runs) { if (r.done !== null) continue; const n = r.g.next(); if (n.done === true) r.done = n.value; }
    }
    runs.forEach((r, i) => { expect(everything(r.done!)).toEqual(alone[i]); r.done!.dispose(); });
  });
});

describe('the shortcuts move no vertex', () => {
  it('bevelledBox is three\'s ExtrudeGeometry of the rectangle', () => {
    const p = createPrng(41);
    for (let k = 0; k < 400; k++) {
      const size = (): number => (p.chance(0.2) ? 0.001 + p.next() * 0.02 : 0.02 + p.next() * (p.chance(0.3) ? 40 : 2));
      const hw = size(); const hd = p.chance(0.1) ? hw : size(); const depth = size(); const bevel = 0.005 + p.next() * 0.08;
      const s = new Shape();
      s.moveTo(-hw, -hd); s.lineTo(hw, -hd); s.lineTo(hw, hd); s.lineTo(-hw, hd); s.lineTo(-hw, -hd);
      const three = new ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 1, steps: 1 });
      const own = bevelledBox(hw, hd, depth, bevel);
      for (const name of ['position', 'normal', 'uv']) expect(array(own, name), `${name} of ${hw} x ${hd} x ${depth}, ${bevel}`).toEqual(array(three, name));
    }
  });

  it('a lathe carries three\'s vertex normals and a merge three\'s bounds', () => {
    const profile = [[0.4, 0], [0.5, 0.7], [0.2, 1.9], [0.01, 2.3]] as const;
    for (const smooth of [true, false]) {
      const p = new Parts();
      lathe(p, 'plaster', profile, { segments: 9, smooth, radial: (a, j) => 1 + 0.1 * Math.sin(a * 3 + j) });
      const { geometry } = p.build();
      const { boundingBox, boundingSphere } = geometry;
      const again = new BufferGeometry().setAttribute('position', geometry.getAttribute('position'));
      again.computeBoundingBox(); again.computeBoundingSphere();
      expect(boundingBox).toEqual(again.boundingBox);
      expect(boundingSphere).toEqual(again.boundingSphere);
      if (!smooth) { again.computeVertexNormals(); expect(array(geometry, 'normal')).toEqual(array(again, 'normal')); }
    }
  });

  it('a mirrored part keeps its faces outside, whichever way it gets in', () => {
    const m = new Matrix4().makeScale(-1, 1, 1);
    const g = bevelledBox(1, 0.5, 0.3, 0.05);
    const direct = new Parts().add('plaster', g, m).build().geometry;
    const viaParts = new Parts().addParts(new Parts().add('plaster', g), m).build().geometry;
    expect(array(viaParts, 'position')).toEqual(array(direct, 'position'));
    direct.computeVertexNormals();
    const [n, made] = [array(direct, 'normal'), array(viaParts, 'normal')];
    for (let i = 0; i < n.length; i++) expect(made[i]).toBeCloseTo(n[i]!, 5);
  });

  it.each(['mirevale', 'tide_route', 'ewa_utopia'] as ZoneId[])('%s: roads, water and the ground scatter may stand on, as the plain loops have them', (id) => {
    const spec = realSpec(id); const h = spec.heightfield;
    const c = createSplatContext(layoutOf(spec), spec.buildings, spec.seed, spec.interiors);
    const p = createPrng(9);
    let clear = 0; let blocked = 0;
    for (let k = 0; k < 6000; k++) {
      const x = (p.next() - 0.5) * (h.size + 90); const z = (p.next() - 0.5) * (h.size + 90); const r = p.next() * 2.4;
      if (roadEdge(c, x, z) !== roadDistance(c.roads, x, z)) expect.fail(`roadEdge at ${x}, ${z}`);
      if (wetAround(h, x, z, r) !== wetNear(h, x, z, r)) expect.fail(`wetAround at ${x}, ${z}`);
      const patches = p.chance(0.5);
      const want = plainClear(c, x, z, r, patches);
      if (scatterClear(c, x, z, r, patches) !== want) expect.fail(`scatterClear at ${x}, ${z} (${r})`);
      if (want) clear++; else blocked++;
    }
    expect(Math.min(clear, blocked)).toBeGreaterThan(200);
  });
});

/** `scatterClear` as it was before it read the splat's cells, frozen. */
function plainClear(c: SplatContext, x: number, z: number, r: number, allowPatches: boolean): boolean {
  const plan = c.plan;
  if (plan.plaza && Math.hypot(x - plan.plaza.x, z - plan.plaza.z) < plan.plaza.r + r + 0.8) return false;
  if (roadDistance(c.roads, x, z) < r + 0.4) return false;
  for (const b of c.buildings) if (footprintDistance(b, x, z) < r + 1.0) return false;
  for (const [px, pz] of plan.points) if (Math.hypot(px - x, pz - z) < r + 1.5) return false;
  for (const w of plan.water) if (roundBody(w) && Math.hypot(w.cx - x, w.cz - z) < w.r * 1.05 + r + 0.6) return false;
  if (inSetPiece(plan, x, z, r)) return false;
  if (!allowPatches) for (const e of plan.grassPatches) if (inEllipse(e, x, z, r + 0.5)) return false;
  return true;
}
