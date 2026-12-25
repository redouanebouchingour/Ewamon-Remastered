/**
 * The ground's mesh (`terrain/mesh.ts`) cuts its triangles over typed arrays and numbered corners. Here is the same mesh the
 * plain way, a vertex an object and its name a string: every number has to agree. And what one step does is counted, not timed.
 */
import { describe, expect, it } from 'vitest';
import { BufferAttribute, BufferGeometry, MeshBasicMaterial } from 'three/webgpu';
import type { HeightfieldData, ZoneSpec } from '../src/contracts.js';
import { linearRgb } from '../src/materials/graph.js';
import { surfaceDef, type SurfaceId } from '../src/materials/surfaces.js';
import { EDGE_BAND_M, TERRAIN_EDGE_ATTRIBUTE } from '../src/materials/terrainEdge.js';
import { drain } from '../src/steps.js';
import { CHUNK_WORK, FIELD_SAMPLES, PLAZA_UV_SCALE, bedFn, buildTerrainChunks, groundFieldSteps, terrainChunkSteps, type GroundFields, type RegionLayers, type TerrainLayers } from '../src/terrain/mesh.js';
import { createSplatContext, layoutOf, type SplatContext } from '../src/zone/layout.js';
import { chunkGrid, type ChunkGrid } from '../src/zone/lod.js';
import { createPrng } from '../src/zone/prng.js';
import { realSpec, syntheticSpec } from './zone-helpers.js';

const LAYERS: TerrainLayers = ['cobble', 'path_gravel', 'dirt', 'grove_moss'];
const GRID = chunkGrid(128);
const splatOf = (s: ZoneSpec): SplatContext => createSplatContext(layoutOf(s), s.buildings, s.seed, s.interiors);
const material = (() => { const made = new Map<SurfaceId, MeshBasicMaterial>(); return (id: SurfaceId) => made.get(id) ?? made.set(id, new MeshBasicMaterial({ name: id })).get(id)!; })();

/** Three grounds in stripes that share surfaces, one of them in two layers; the last has no worn earth of its own. */
const stripes = (seen: () => void = () => undefined): RegionLayers => ({
  at: (x, z) => { seen(); return Math.abs(Math.floor((x + z * 0.3) / 7)) % 3; },
  layers: [LAYERS, ['cobble', 'dirt', 'path_gravel', 'snow'], ['path_gravel', 'cobble', 'grove_moss', 'grove_moss']],
});

/** Narrow paths all over: more corners cut in one chunk than the cutter's tables hold at first (2048). */
function net(): ZoneSpec {
  const s = syntheticSpec(11); const p = createPrng(5);
  const line = (k: number, across: boolean): readonly [number, number][] => Array.from({ length: 25 }, (_, i) => { const a = -24 + i * 2; const b = -23 + k * 2.3 + p.next() * 0.9; return across ? [a, b] : [b, a]; });
  const roads = Array.from({ length: 40 }, (_, k) => ({ id: `r${k}`, kind: k % 3 === 0 ? 'path' as const : 'road' as const, width: 0.5 + p.next() * 0.6, points: line(k >> 1, (k & 1) === 0) }));
  return { ...s, plan: { ...s.plan!, roads } };
}

interface V { key: string; n: number[] }
interface Buf { uvScale: number; at: Map<string, number>; pos: number[]; nrm: number[]; uv: number[]; edge: number[]; idx: number[] }

function plainChunk(h: HeightfieldData, f: GroundFields, [c0, c1, r0, r1]: readonly number[], layers: TerrainLayers, regions: RegionLayers | null): { bufs: Buf[]; surfaces: SurfaceId[] } {
  const bufs: Buf[] = []; const surfaces: SurfaceId[] = [];
  const bufOf = (id: SurfaceId, layer: number): Buf => {
    let k = regions === null ? -1 : surfaces.indexOf(id);
    if (k < 0) { k = bufs.length; surfaces.push(id); bufs.push({ uvScale: layer === 0 ? PLAZA_UV_SCALE : 1, at: new Map(), pos: [], nrm: [], uv: [], edge: [], idx: [] }); }
    return bufs[k]!;
  };
  const sets = (regions === null ? [layers] : regions.layers).map((ls) => ls.map(bufOf));
  const vert = (r: number, c: number): V => {
    const at = (rr: number, cc: number): number => h.heights[rr * h.res + cc]!;
    const [cb, ca, rb, ra] = [Math.min(h.res - 1, c + 1), Math.max(0, c - 1), Math.min(h.res - 1, r + 1), Math.max(0, r - 1)];
    const i = r * h.res + c;
    return { key: `g${i}`, n: [h.originX + c * h.step, h.heights[i]!, h.originZ + r * h.step, -((at(r, cb) - at(r, ca)) / ((cb - ca) * h.step)), 1, -((at(rb, c) - at(ra, c)) / ((rb - ra) * h.step)), f.plaza[i]!, f.path[i]!, f.detail[i]!, f.damp[i]!] };
  };
  const clip = (poly: V[], level: number, at: number, above: boolean): V[] => poly.flatMap((a, i) => {
    const b = poly[(i + 1) % poly.length]!;
    const side = (v: V): number => (above ? v.n[6 + level]! - at : at - v.n[6 + level]!);
    const fa = side(a); const fb = side(b); const t = fa / (fa - fb);
    const cut = (): V => ({ key: `(${[a.key, b.key].sort().join()},${level}@${at})`, n: a.n.map((x, k) => x + (b.n[k]! - x) * t) });
    return [...(fa > 0 ? [a] : []), ...((fa > 0) !== (fb > 0) ? [cut()] : [])];
  });
  const vertex = (b: Buf, { key, n }: V, layer: number): number => {
    const name = `${key}#${layer}`;
    const known = b.at.get(name);
    if (known !== undefined) return known;
    const l = Math.hypot(n[3]!, n[4]!, n[5]!) || 1;
    b.pos.push(n[0]!, n[1]!, n[2]!); b.nrm.push(n[3]! / l, n[4]! / l, n[5]! / l); b.uv.push(n[0]! * b.uvScale, n[2]! * b.uvScale); b.edge.push(n[7]!, n[8]!, layer, n[9]!);
    b.at.set(name, b.at.size);
    return b.at.size - 1;
  };
  const lay = (set: Buf[], poly: V[], level: number): void => {
    const emit = (p: V[]): void => { for (let i = 1; i + 1 < p.length; i++) set[level]!.idx.push(vertex(set[level]!, p[0]!, level), vertex(set[level]!, p[i]!, level), vertex(set[level]!, p[i + 1]!, level)); };
    if (poly.length < 3) return;
    if (level === 3) { emit(poly); return; }
    const band = level === 0 ? 0 : level === 1 ? EDGE_BAND_M.path : EDGE_BAND_M.detail;
    const of = poly.map((v) => v.n[6 + level]!); const lo = Math.min(...of); const hi = Math.max(...of);
    if (hi > -band) emit(lo > -band ? poly : clip(poly, level, -band, true));
    if (lo < band || (band === 0 && lo <= 0)) lay(set, hi < band || (band === 0 && hi <= 0) ? poly : clip(poly, level, band, false), level + 1);
  };
  const tri = (...p: V[]): void => lay(regions === null ? sets[0]! : sets[regions.at((p[0]!.n[0]! + p[1]!.n[0]! + p[2]!.n[0]!) / 3, (p[0]!.n[2]! + p[1]!.n[2]! + p[2]!.n[2]!) / 3)]!, p, 0);
  for (let r = r0!; r < r1!; r++) for (let c = c0!; c < c1!; c++) {
    const [a, b, d, e] = [vert(r, c), vert(r, c + 1), vert(r + 1, c), vert(r + 1, c + 1)];
    if (((r + c) & 1) === 0) { tri(a, d, b); tri(b, d, e); } else { tri(a, d, e); tri(a, e, b); }
  }
  return { bufs, surfaces };
}

/** The chunks of the field, one after the other, as `terrainChunkSteps` is to make them. */
function plainChunks(h: HeightfieldData, grid: ChunkGrid, f: GroundFields, layers: TerrainLayers, regions: RegionLayers | null): { name: string; surfaces: string[]; geometry: BufferGeometry }[] {
  const out: ReturnType<typeof plainChunks> = [];
  const span = (k: number, origin: number): [number, number] => { const at = grid.origin + k * grid.cell - origin; return [Math.max(0, Math.ceil(at / h.step - 1e-6)), Math.min(h.res - 1, Math.floor((at + grid.cell) / h.step + 1e-6))]; };
  for (let cz = 0; cz < grid.cells; cz++) for (let cx = 0; cx < grid.cells; cx++) {
    const [c0, c1] = span(cx, h.originX); const [r0, r1] = span(cz, h.originZ);
    if (c1 <= c0 || r1 <= r0) continue;
    const { bufs, surfaces } = plainChunk(h, f, [c0, c1, r0, r1], layers, regions);
    const g = new BufferGeometry(); const idx: number[] = []; const col: number[] = []; const used: string[] = [];
    let v0 = 0;
    bufs.forEach((b, k) => {
      if (b.idx.length === 0) return;
      g.addGroup(idx.length, b.idx.length, used.length); used.push(surfaces[k]!);
      const c = linearRgb(surfaceDef(surfaces[k]!).albedo);
      for (const i of b.idx) idx.push(i + v0);
      for (let i = 0; i < b.at.size; i++) col.push(c.x, c.y, c.z);
      v0 += b.at.size;
    });
    const all = (of: 'pos' | 'nrm' | 'uv' | 'edge', size: number): BufferAttribute => new BufferAttribute(Float32Array.from(bufs.flatMap((b) => b[of])), size);
    g.setAttribute('position', all('pos', 3)).setAttribute('normal', all('nrm', 3)).setAttribute('uv', all('uv', 2)).setAttribute(TERRAIN_EDGE_ATTRIBUTE, all('edge', 4));
    g.setAttribute('color', new BufferAttribute(Float32Array.from(col), 3)).setIndex(new BufferAttribute(Uint16Array.from(idx), 1));
    g.computeBoundingBox(); g.computeBoundingSphere();
    out.push({ name: `ewa:terrain:${cx},${cz}`, surfaces: used, geometry: g });
  }
  return out;
}

describe('the ground is the plain mesh, number for number', () => {
  it.each([
    ['a village green', () => syntheticSpec(), null, 0],
    ['three grounds in stripes', () => syntheticSpec(), stripes(), 0],
    ['a net of narrow paths', net, null, 2048],
    ['the same net over three grounds', net, stripes(), 2048],
    ['Mirevale', () => realSpec('mirevale'), null, 0],
  ] as const)('%s', (_name, make, regions, corners) => {
    const spec = make(); const h = spec.heightfield; const splat = splatOf(spec);
    const made = buildTerrainChunks(h, GRID, splat, LAYERS, material, regions);
    const plain = plainChunks(h, GRID, drain(groundFieldSteps(h, splat, LAYERS, regions)), LAYERS, regions);
    expect(made.map((c) => c.mesh.name)).toEqual(plain.map((c) => c.name));
    let most = 0;
    made.forEach(({ mesh, geometry }, i) => {
      const want = plain[i]!;
      expect((mesh.material as MeshBasicMaterial[]).map((m) => m.name)).toEqual(want.surfaces);
      expect(Object.keys(geometry.attributes).sort()).toEqual(Object.keys(want.geometry.attributes).sort());
      const same = (a: ArrayLike<number>, b: ArrayLike<number>, what: string): void => {
        expect(a.length, `${want.name} ${what}`).toBe(b.length);
        for (let k = 0; k < a.length; k++) if (!Object.is(a[k], b[k])) expect.fail(`${want.name} ${what}[${k}]: ${a[k]} for ${b[k]}`);
      };
      for (const [name, a] of Object.entries(want.geometry.attributes)) same(geometry.getAttribute(name).array, a.array, name);
      same(geometry.index!.array, want.geometry.index!.array, 'index');
      expect(geometry.groups).toEqual(want.geometry.groups);
      expect(geometry.boundingBox).toEqual(want.geometry.boundingBox);
      expect(geometry.boundingSphere).toEqual(want.geometry.boundingSphere);
      const at = geometry.getAttribute('position'); const cut = new Set<string>();
      for (let k = 0; k < at.count; k++) if ((at.getX(k) / h.step) % 1 !== 0 || (at.getZ(k) / h.step) % 1 !== 0) cut.add(`${at.getX(k)},${at.getZ(k)}`);
      most = Math.max(most, cut.size);
    });
    expect(most).toBeGreaterThan(corners);
  });

  it('a bed of tall grass ends where the plain loop has it end', () => {
    const p = createPrng(3); const ease = (t: number): number => { const c = Math.min(1, Math.max(0, t)); return c * c * (3 - 2 * c); };
    const patches = Array.from({ length: 12 }, () => ({ x: p.range(-30, 30), z: p.range(-30, 30), rx: p.range(1, 9), rz: p.range(1, 9), yaw: p.range(-3, 3) }));
    const bed = bedFn(patches);
    let rim = 0;
    for (let k = 0; k < 20_000; k++) {
      const x = p.range(-45, 45); const z = p.range(-45, 45);
      let want = 0;
      for (const e of patches) {
        const [dx, dz, c, s] = [x - e.x, z - e.z, Math.cos(e.yaw), Math.sin(e.yaw)];
        want = Math.max(want, 1 - ease(((Math.hypot((c * dx - s * dz) / e.rx, (s * dx + c * dz) / e.rz) - 1) * Math.min(e.rx, e.rz)) / 1.1 + 0.35));
      }
      if (bed(x, z) !== want) expect.fail(`at ${x}, ${z}: ${bed(x, z)} for ${want}`);
      if (want > 0 && want < 1) rim++;
    }
    expect(rim).toBeGreaterThan(500);
  });
});

describe('no step does more than its share', () => {
  // the region of a point is asked once a sample and once a triangle: that is the count
  it('samples and triangles between two yields', () => {
    const spec = net(); const h = spec.heightfield;
    let n = 0; const most = new Map<string, number>(); const steps = new Map<string, number>();
    const g = terrainChunkSteps(h, GRID, splatOf(spec), LAYERS, material, stripes(() => { n++; }));
    for (;;) {
      const r = g.next();
      if (r.done === true) { expect(r.value.length).toBe(4); break; }
      most.set(r.value, Math.max(most.get(r.value) ?? 0, n)); steps.set(r.value, (steps.get(r.value) ?? 0) + 1); n = 0;
    }
    const row = 32 / h.step;
    expect(most.get('terrain:fields')).toBeLessThanOrEqual(Math.max(FIELD_SAMPLES, h.res));
    expect(most.get('terrain:cells')).toBeLessThanOrEqual(2 * (CHUNK_WORK + row));
    expect(most.get('terrain:chunk')).toBeLessThanOrEqual(2 * (CHUNK_WORK + row));
    // the vertices count too: a chunk full of rims is more steps than its cells alone would make it
    expect(steps.get('terrain:cells')).toBeGreaterThan(2 * ((h.res - 1) ** 2 / CHUNK_WORK));
  });
});
