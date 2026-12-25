/**
 * Geometry toolkit for the §10.5.4 generators. Everything a generator returns is a plain `BufferGeometry` built
 * from `Float32Array`s (type `'BufferGeometry'`): temporary `ExtrudeGeometry` / `Shape` paths and raw lathes are
 * baked into per-surface triangle soups (`Parts`) and disposed immediately, so Pillar 3's audit never meets a stock
 * primitive under the zone root. Output is unwelded (flat face normals) unless a part asks for smooth normals
 * (trunks, terrain), carries metre UVs (the library multiplies by `1 / manifest.metres`, part-1 note M3) and a
 * `color` attribute holding the surface albedo (the harvest level-2 colour, §10.5.4).
 */
import { Box3, BufferAttribute, BufferGeometry, Euler, ExtrudeGeometry, Matrix3, Matrix4, Quaternion, Shape, Sphere, Vector3 } from 'three/webgpu';
import type { InterleavedBufferAttribute } from 'three/webgpu';
import { linearRgb } from '../materials/graph.js';
import { surfaceDef, type SurfaceId } from '../materials/surfaces.js';
import { drain, type Steps } from '../steps.js';
import type { PropGeo } from './types.js';

const _nm = new Matrix3();

/** A colour in linear light. */
type Rgb = readonly [r: number, g: number, b: number];
const _c = new Vector3();
const RGB = new Map<string, Rgb>();

/** `linearRgb`, each hex worked out once: a part asks for its surface's own colour all the time. */
function rgbOf(hex: string): Rgb {
  let c = RGB.get(hex);
  if (c === undefined) { linearRgb(hex, _c); c = [_c.x, _c.y, _c.z]; RGB.set(hex, c); }
  return c;
}
const ownRgb = (s: SurfaceId): Rgb => rgbOf(surfaceDef(s).albedo);

/** The sizes a block of a soup comes in (vertices): whole triangles, so a triangle never lies in two. */
const BLOCK_ROOMS = [48, 192, 768, 3072, 12288] as const;

/**
 * A run of vertices: `room` positions, then the normals, then the uvs. Doubles: a part is moved into another one, and
 * rounding it on the way would shift its vertices.
 */
class Block {
  readonly data: Float64Array;
  n = 0;
  constructor(readonly size: number, readonly room: number) { this.data = new Float64Array(room * 8); }
}

/**
 * The blocks of parts that are done (`Parts.release`), by size, for the next ones: a town writes 180 to 360 MB of soup in
 * thousands of parts, and fresh memory costs more than what is written to it. Kept only while a zone is being built
 * (`keepBlocks`), and never more than `MAX_SPARE` vertices of it.
 */
const spare: Block[][] = BLOCK_ROOMS.map(() => []);
const MAX_SPARE = 400_000;
let spareVerts = 0;
let builds = 0;

/** A zone build begins (`on`) or ends: with the last one the spare blocks go. */
export function keepBlocks(on: boolean): void {
  builds += on ? 1 : -1;
  if (builds > 0) return;
  for (const s of spare) s.length = 0;
  spareVerts = 0;
}

/** An empty block for `want` vertices, or the largest there is. */
function takeBlock(want: number): Block {
  let k = 0;
  while (k < BLOCK_ROOMS.length - 1 && BLOCK_ROOMS[k]! < want) k++;
  const b = spare[k]!.pop();
  if (b === undefined) return new Block(k, BLOCK_ROOMS[k]!);
  spareVerts -= b.room; b.n = 0;
  return b;
}

function giveBlock(b: Block): void {
  if (builds <= 0 || spareVerts + b.room > MAX_SPARE) return;
  spareVerts += b.room;
  spare[b.size]!.push(b);
}

/** The triangles of one surface, in blocks that never move: a soup that grows copies nothing. */
class Acc {
  readonly blocks: Block[] = [];
  /** Vertices. */
  count = 0;
  /** Paint runs `[first vertex, linear r, g, b]`, in order; none = the surface's own colour throughout. */
  readonly runs: PaintRun[] = [];

  /** The block with room for the next triangle; a new one holds `want` vertices if it may, and more the longer the soup is. */
  tail(want = 3): Block {
    let b = this.blocks[this.blocks.length - 1];
    if (b === undefined || b.n === b.room) { b = takeBlock(Math.max(want, this.count * 3)); this.blocks.push(b); }
    return b;
  }
}

type PaintRun = readonly [from: number, r: number, g: number, b: number];
const samePaint = (a: PaintRun | null, r: number, g: number, b: number): boolean => a !== null && Math.abs(a[1] - r) + Math.abs(a[2] - g) + Math.abs(a[3] - b) < 1e-5;

/** What `append` reads: flat arrays, null where a geometry has none (normal up, uv 0). `n0`, `t0`: where the normals and the uvs start. */
interface Soup {
  readonly pos: ArrayLike<number>;
  readonly nrm: ArrayLike<number> | null;
  readonly uv: ArrayLike<number> | null;
  readonly n0: number;
  readonly t0: number;
  readonly idx: ArrayLike<number> | null;
}

/** An attribute's numbers, three (or two) to a vertex. */
function flat(a: BufferAttribute | InterleavedBufferAttribute | undefined, size: number): ArrayLike<number> | null {
  if (a === undefined) return null;
  if (!(a as InterleavedBufferAttribute).isInterleavedBufferAttribute && !a.normalized && a.itemSize === size) return a.array;
  const out = new Float64Array(a.count * size);
  for (let i = 0; i < a.count; i++) for (let k = 0; k < size; k++) out[i * size + k] = a.getComponent(i, k);
  return out;
}

/**
 * Appends `count` vertices (whole triangles) of `g` from vertex or index `start`, moved by `m`; a mirroring `m` turns the
 * triangles round again. uv = (u, v) or (v, u), times `us`, plus (u0, v0).
 */
function append(a: Acc, g: Soup, start: number, count: number, m: Matrix4 | undefined, us: number, u0: number, v0: number, swap: boolean): void {
  let e: ArrayLike<number> | null = null; let q: ArrayLike<number> | null = null; let flip = false;
  if (m !== undefined) { e = m.elements; q = _nm.getNormalMatrix(m).elements; flip = m.determinant() < 0; }
  for (let i = start; i < start + count;) {
    const b = a.tail(start + count - i);
    const n = Math.min(b.room - b.n, start + count - i);
    if (e === null || q === null) copyRun(b, g, i, n); else moveRun(b, g, i, n, e, q, flip);
    uvRun(b, g, i, n, flip, us, u0, v0, swap);
    b.n += n; a.count += n; i += n;
  }
}

function copyRun(b: Block, g: Soup, from: number, n: number): void {
  const out = b.data; const up = b.room * 3; const { pos: sp, nrm: sn, n0, idx } = g;
  for (let k = 0, o = b.n * 3; k < n; k++, o += 3) {
    const i = (idx === null ? from + k : idx[from + k]!) * 3;
    out[o] = sp[i]!; out[o + 1] = sp[i + 1]!; out[o + 2] = sp[i + 2]!;
    const w = up + o; const r = n0 + i;
    if (sn === null) { out[w] = 0; out[w + 1] = 1; out[w + 2] = 0; } else { out[w] = sn[r]!; out[w + 1] = sn[r + 1]!; out[w + 2] = sn[r + 2]!; }
  }
}

/** The arithmetic of three's `applyMatrix4` and `applyMatrix3().normalize()`, term for term: the vertices are the same to the bit. */
function moveRun(b: Block, g: Soup, from: number, n: number, e: ArrayLike<number>, q: ArrayLike<number>, flip: boolean): void {
  const out = b.data; const up = b.room * 3; const { pos: sp, nrm: sn, n0, idx } = g;
  const e0 = e[0]!, e1 = e[1]!, e2 = e[2]!, e3 = e[3]!, e4 = e[4]!, e5 = e[5]!, e6 = e[6]!, e7 = e[7]!, e8 = e[8]!, e9 = e[9]!, e10 = e[10]!, e11 = e[11]!, e12 = e[12]!, e13 = e[13]!, e14 = e[14]!, e15 = e[15]!;
  const q0 = q[0]!, q1 = q[1]!, q2 = q[2]!, q3 = q[3]!, q4 = q[4]!, q5 = q[5]!, q6 = q[6]!, q7 = q[7]!, q8 = q[8]!;
  for (let k = 0, o = b.n * 3; k < n; k++, o += 3) {
    const t = from + (flip ? turned(k) : k);
    const i = (idx === null ? t : idx[t]!) * 3;
    const x = sp[i]!; const y = sp[i + 1]!; const z = sp[i + 2]!;
    const s = 1 / (e3 * x + e7 * y + e11 * z + e15);
    out[o] = (e0 * x + e4 * y + e8 * z + e12) * s;
    out[o + 1] = (e1 * x + e5 * y + e9 * z + e13) * s;
    out[o + 2] = (e2 * x + e6 * y + e10 * z + e14) * s;
    const w = up + o; const r = n0 + i;
    if (sn === null) { out[w] = 0; out[w + 1] = 1; out[w + 2] = 0; continue; }
    const a = sn[r]!; const c = sn[r + 1]!; const d = sn[r + 2]!;
    const nx = q0 * a + q3 * c + q6 * d; const ny = q1 * a + q4 * c + q7 * d; const nz = q2 * a + q5 * c + q8 * d;
    const l = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
    out[w] = nx * l; out[w + 1] = ny * l; out[w + 2] = nz * l;
  }
}

/** Vertex `k` of a run of triangles turned round: 0 2 1, 3 5 4, ... */
function turned(k: number): number { const r = k % 3; return r === 0 ? k : r === 1 ? k + 1 : k - 1; }

function uvRun(b: Block, g: Soup, from: number, n: number, flip: boolean, us: number, u0: number, v0: number, swap: boolean): void {
  const out = b.data; const { uv: src, t0, idx } = g;
  for (let k = 0, o = b.room * 6 + b.n * 2; k < n; k++, o += 2) {
    const t = from + (flip ? turned(k) : k);
    const i = t0 + (idx === null ? t : idx[t]!) * 2;
    const u = src === null ? 0 : src[i]!; const v = src === null ? 0 : src[i + 1]!;
    out[o] = (swap ? v : u) * us + u0; out[o + 1] = (swap ? u : v) * us + v0;
  }
}

export interface AddOpts {
  /** Swap u and v (wood grain along beams). */
  readonly swapUV?: boolean;
  /** Multiply UVs. */
  readonly uvScale?: number;
  /** Offset UVs (metres), to decorrelate repeated parts. */
  readonly uvOffset?: readonly [number, number];
}

/** Per-surface triangle soup. */
export class Parts {
  private readonly map = new Map<SurfaceId, Acc>();
  private readonly orderSeen: SurfaceId[] = [];
  private brush: string | null = null;

  /**
   * What is added from here on is painted `hex` (null = the surface's own colour again). Paint is the colour the surface's
   * texture is re-toned to (`materials/graph.ts` paint: the vertex colour over the surface's albedo), so a red wall is still
   * plaster and costs no material. Not for the ground's triplanar surfaces.
   */
  paint(hex: string | null): this { this.brush = hex; return this; }

  /** Paints all of `surface` that is here already (a house's walls once they stand). */
  repaint(surface: SurfaceId, hex: string): void {
    const a = this.map.get(surface);
    if (a === undefined) return;
    a.runs.length = 0;
    a.runs.push([0, ...rgbOf(hex)]);
  }

  /** Paints what is still its own colour of `surface`: a house's walls, and not the columns that were painted on purpose. */
  tint(surface: SurfaceId, hex: string): void {
    const a = this.map.get(surface);
    if (a === undefined) return;
    if (a.runs.length === 0) { a.runs.push([0, ...rgbOf(hex)]); return; }
    const own = ownRgb(surface); const c = rgbOf(hex);
    const runs = a.runs.map((r): (typeof a.runs)[number] => (samePaint(r, own[0], own[1], own[2]) ? [r[0], ...c] : r));
    a.runs.length = 0; a.runs.push(...runs);
  }

  /** Starts a run of the brush's colour at the end of `a` (a surface never painted keeps no runs). */
  private dip(s: SurfaceId, a: Acc): void {
    if (this.brush === null && a.runs.length === 0) return;
    const [r, g, b] = this.brush === null ? ownRgb(s) : rgbOf(this.brush);
    this.run(s, a, a.count, r, g, b);
  }

  /** The paint from vertex `n` on. */
  private run(s: SurfaceId, a: Acc, n: number, r: number, g: number, b: number): void {
    const last = a.runs[a.runs.length - 1] ?? null;
    if (last === null) {
      const own = ownRgb(s);
      if (samePaint([0, ...own], r, g, b)) return;
      if (n > 0) a.runs.push([0, ...own]);
    } else if (samePaint(last, r, g, b)) return;
    a.runs.push([n, r, g, b]);
  }

  private acc(s: SurfaceId): Acc {
    let a = this.map.get(s);
    if (a === undefined) { a = new Acc(); this.map.set(s, a); this.orderSeen.push(s); }
    return a;
  }

  surfaces(): readonly SurfaceId[] { return this.orderSeen; }

  /** Whether `s` has any triangle here. */
  has(s: SurfaceId): boolean { return (this.map.get(s)?.count ?? 0) > 0; }

  isEmpty(): boolean {
    for (const a of this.map.values()) if (a.count > 0) return false;
    return true;
  }

  triangles(): number {
    let n = 0;
    for (const a of this.map.values()) n += a.count / 3;
    return n;
  }

  /** Appends `g` (indexed or not) transformed by `m`. Does not dispose `g`. */
  add(surface: SurfaceId, g: BufferGeometry, m?: Matrix4, o: AddOpts = {}): this {
    return this.addRange(surface, g, 0, g.getIndex()?.count ?? g.getAttribute('position').count, m, o);
  }

  /** Appends `count` vertices (whole triangles) of `g` from vertex (indexed: from index) `start`, as `add` does. */
  addRange(surface: SurfaceId, g: BufferGeometry, start: number, count: number, m?: Matrix4, o: AddOpts = {}): this {
    const a = this.acc(surface);
    const idx = g.getIndex()?.array ?? null;
    const col = flat(g.getAttribute('color'), 3);   // a built prop's slice brings its own paint
    if (col === null) this.dip(surface, a);
    else {
      let r = NaN; let gr = NaN; let b = NaN;
      for (let t = start; t < start + count; t += 3) {
        const i = (idx === null ? t : idx[t]!) * 3;
        if (col[i] === r && col[i + 1] === gr && col[i + 2] === b) continue;
        r = col[i]!; gr = col[i + 1]!; b = col[i + 2]!;
        this.run(surface, a, a.count + t - start, r, gr, b);
      }
    }
    return this.soup(a, { pos: flat(g.getAttribute('position'), 3)!, nrm: flat(g.getAttribute('normal'), 3), uv: flat(g.getAttribute('uv'), 2), n0: 0, t0: 0, idx }, start, count, m, o);
  }

  /** Appends a grid of triangles (positions, uvs, index) in flat facets, or smooth with the normals given. */
  addMesh(surface: SurfaceId, pos: Float32Array, uv: Float32Array, index: readonly number[], nrm: Float32Array | null, m?: Matrix4, o: AddOpts = {}): this {
    const a = this.acc(surface);
    this.dip(surface, a);
    if (nrm !== null) return this.soup(a, { pos, nrm, uv, n0: 0, t0: 0, idx: index }, 0, index.length, m, o);
    const p = new Float32Array(index.length * 3); const t = new Float32Array(index.length * 2);
    for (let k = 0; k < index.length; k++) {
      const i = index[k]!;
      p[k * 3] = pos[i * 3]!; p[k * 3 + 1] = pos[i * 3 + 1]!; p[k * 3 + 2] = pos[i * 3 + 2]!;
      t[k * 2] = uv[i * 2]!; t[k * 2 + 1] = uv[i * 2 + 1]!;
    }
    return this.soup(a, { pos: p, nrm: vertexNormals(p, null), uv: t, n0: 0, t0: 0, idx: null }, 0, index.length, m, o);
  }

  private soup(a: Acc, g: Soup, start: number, count: number, m: Matrix4 | undefined, o: AddOpts): this {
    append(a, g, start, count, m, o.uvScale ?? 1, o.uvOffset?.[0] ?? 0, o.uvOffset?.[1] ?? 0, o.swapUV === true);
    return this;
  }

  /** Empties the parts for good: what they held is built and nobody adds them to others. */
  release(): void {
    for (const a of this.map.values()) a.blocks.forEach(giveBlock);
    this.map.clear(); this.orderSeen.length = 0;
  }

  /** Appends one triangle (positions, one shared normal or per-vertex normals, uvs). */
  tri(surface: SurfaceId, p: readonly number[], n: readonly number[], uv: readonly number[]): this {
    const a = this.acc(surface);
    this.dip(surface, a);
    const b = a.tail();
    const out = b.data; const o = b.n * 3; const w = b.room * 3 + o; const u = b.room * 6 + b.n * 2; const one = n.length === 3;
    for (let k = 0; k < 9; k++) { out[o + k] = p[k]!; out[w + k] = n[one ? k % 3 : k]!; }
    for (let k = 0; k < 6; k++) out[u + k] = uv[k]!;
    b.n += 3; a.count += 3;
    return this;
  }

  /** Appends every surface of `other`, transformed by `m`. */
  addParts(other: Parts, m?: Matrix4): this {
    for (const s of other.orderSeen) {
      const src = other.map.get(s)!;
      const dst = this.acc(s);
      const at = dst.count;
      if (src.runs.length > 0 || dst.runs.length > 0) {
        const own = ownRgb(s);
        if (src.runs[0]?.[0] !== 0) this.run(s, dst, at, own[0], own[1], own[2]);
        for (const [from, cr, cg, cb] of src.runs) {
          if (dst.runs.length === 0 && at + from > 0) dst.runs.push([0, ...own]);
          dst.runs.push([at + from, cr, cg, cb]);
        }
      }
      // the uv as it is: x + -0 is x, a -0 included
      for (const b of src.blocks) append(dst, { pos: b.data, nrm: b.data, uv: b.data, n0: b.room * 3, t0: b.room * 6, idx: null }, 0, b.n, m, 1, -0, -0, false);
    }
    return this;
  }

  /**
   * One `BufferGeometry` with a group per surface (in `order`, then first-seen order). A group's `materialIndex` is its
   * surface's place in `slots` when given (the list the tiers of one prop share, `propGeo`), else its place in this build.
   */
  build(order?: readonly SurfaceId[], slots?: readonly SurfaceId[]): BuiltParts { return drain(this.buildSteps(order, slots)); }

  /** `build` as resumable steps (steps.ts): a yield every `MERGE_VERTS` vertices copied or measured. */
  *buildSteps(order?: readonly SurfaceId[], slots?: readonly SurfaceId[]): Steps<BuiltParts> {
    const seq: SurfaceId[] = [];
    if (order) for (const s of order) if (this.map.has(s) && !seq.includes(s)) seq.push(s);
    for (const s of this.orderSeen) if (!seq.includes(s)) seq.push(s);
    let verts = 0;
    for (const s of seq) verts += this.map.get(s)!.count;
    const pos = new Float32Array(verts * 3); const nrm = new Float32Array(verts * 3);
    const uv = new Float32Array(verts * 2); const col = new Float32Array(verts * 3);
    const g = new BufferGeometry();
    const groups: { surface: SurfaceId; start: number; count: number }[] = [];
    const surfaces: SurfaceId[] = [];
    let v0 = 0; let work = 0;
    for (const s of seq) {
      const a = this.map.get(s)!;
      if (a.count === 0) continue;
      let v = v0;
      for (const b of a.blocks) {
        copy(pos, v * 3, b.data, 0, b.n * 3); copy(nrm, v * 3, b.data, b.room * 3, b.n * 3); copy(uv, v * 2, b.data, b.room * 6, b.n * 2);
        colourRun(col, v0, v, b.n, a.runs, ownRgb(s));
        v += b.n; work += b.n;
        if (work >= MERGE_VERTS) { work = 0; yield 'merge'; }
      }
      g.addGroup(v0, a.count, slots === undefined ? surfaces.length : slots.indexOf(s));
      groups.push({ surface: s, start: v0, count: a.count });
      surfaces.push(s);
      v0 += a.count;
    }
    g.setAttribute('position', new BufferAttribute(pos, 3));
    g.setAttribute('normal', new BufferAttribute(nrm, 3));
    g.setAttribute('uv', new BufferAttribute(uv, 2));
    g.setAttribute('color', new BufferAttribute(col, 3));
    yield* boundsSteps(g, pos);
    return { geometry: g, groups, surfaces };
  }
}

export interface BuiltParts { readonly geometry: BufferGeometry; readonly groups: { surface: SurfaceId; start: number; count: number }[]; readonly surfaces: SurfaceId[] }

/** three's `computeVertexNormals`: a triangle's own normal, or with an index the sum over the triangles round a vertex; float by float the same. */
function vertexNormals(pos: Float32Array, index: readonly number[] | null): Float32Array {
  const nrm = new Float32Array(pos.length);
  const n = index === null ? pos.length / 3 : index.length;
  for (let k = 0; k < n; k += 3) {
    const a = (index === null ? k : index[k]!) * 3; const b = (index === null ? k + 1 : index[k + 1]!) * 3; const c = (index === null ? k + 2 : index[k + 2]!) * 3;
    const bx = pos[b]!; const by = pos[b + 1]!; const bz = pos[b + 2]!;
    const ux = pos[c]! - bx; const uy = pos[c + 1]! - by; const uz = pos[c + 2]! - bz;
    const vx = pos[a]! - bx; const vy = pos[a + 1]! - by; const vz = pos[a + 2]! - bz;
    const x = uy * vz - uz * vy; const y = uz * vx - ux * vz; const z = ux * vy - uy * vx;
    if (index === null) {
      nrm[a] = x; nrm[a + 1] = y; nrm[a + 2] = z; nrm[b] = x; nrm[b + 1] = y; nrm[b + 2] = z; nrm[c] = x; nrm[c + 1] = y; nrm[c + 2] = z;
    } else {
      nrm[a] = nrm[a]! + x; nrm[a + 1] = nrm[a + 1]! + y; nrm[a + 2] = nrm[a + 2]! + z;
      nrm[b] = nrm[b]! + x; nrm[b + 1] = nrm[b + 1]! + y; nrm[b + 2] = nrm[b + 2]! + z;
      nrm[c] = nrm[c]! + x; nrm[c + 1] = nrm[c + 1]! + y; nrm[c + 2] = nrm[c + 2]! + z;
    }
  }
  for (let i = 0; i < nrm.length; i += 3) {
    const x = nrm[i]!; const y = nrm[i + 1]!; const z = nrm[i + 2]!;
    const l = 1 / (Math.sqrt(x * x + y * y + z * z) || 1);
    nrm[i] = x * l; nrm[i + 1] = y * l; nrm[i + 2] = z * l;
  }
  return nrm;
}

/** three's `BufferGeometry.applyMatrix4` over bare arrays. */
function moveInPlace(pos: Float32Array, nrm: Float32Array, m: Matrix4): void {
  const e = m.elements; const q = _nm.getNormalMatrix(m).elements;
  for (let i = 0; i < pos.length; i += 3) {
    const x = pos[i]!; const y = pos[i + 1]!; const z = pos[i + 2]!;
    const s = 1 / (e[3]! * x + e[7]! * y + e[11]! * z + e[15]!);
    pos[i] = (e[0]! * x + e[4]! * y + e[8]! * z + e[12]!) * s; pos[i + 1] = (e[1]! * x + e[5]! * y + e[9]! * z + e[13]!) * s; pos[i + 2] = (e[2]! * x + e[6]! * y + e[10]! * z + e[14]!) * s;
    const a = nrm[i]!; const b = nrm[i + 1]!; const c = nrm[i + 2]!;
    const nx = q[0]! * a + q[3]! * b + q[6]! * c; const ny = q[1]! * a + q[4]! * b + q[7]! * c; const nz = q[2]! * a + q[5]! * b + q[8]! * c;
    const l = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
    nrm[i] = nx * l; nrm[i + 1] = ny * l; nrm[i + 2] = nz * l;
  }
}

/** Vertices a merge handles in one step. */
export const MERGE_VERTS = 36864;

/** three's `computeBoundingSphere` and `computeBoundingBox` for a geometry over `pos`, as resumable steps. */
export function* boundsSteps(g: BufferGeometry, pos: Float32Array): Steps<void> {
  const verts = pos.length / 3;
  const box = new Box3();
  for (let v = 0; v < verts; v += MERGE_VERTS) { if (v > 0) yield 'merge:bounds'; growBox(box, pos, v, Math.min(verts, v + MERGE_VERTS)); }
  const ball = new Sphere(box.getCenter(new Vector3()), 0);
  let r2 = 0;
  for (let v = 0; v < verts; v += MERGE_VERTS) { if (v > 0) yield 'merge:bounds'; r2 = farthest(ball.center, pos, v, Math.min(verts, v + MERGE_VERTS), r2); }
  ball.radius = Math.sqrt(r2);
  g.boundingSphere = ball; g.boundingBox = box;
}

function copy(to: Float32Array, at: number, from: Float64Array, start: number, n: number): void {
  for (let i = 0; i < n; i++) to[at + i] = from[start + i]!;
}

/** The colour of vertices `v` to `v + n` of a surface that starts at vertex `v0`: its own, then its paint runs. */
function colourRun(col: Float32Array, v0: number, v: number, n: number, runs: readonly PaintRun[], own: Rgb): void {
  let [r, g, b] = own; let next = 0;
  for (let i = v; i < v + n;) {
    while (next < runs.length && runs[next]![0] + v0 <= i) { const q = runs[next++]!; r = q[1]; g = q[2]; b = q[3]; }
    const to = next < runs.length ? Math.min(v + n, runs[next]![0] + v0) : v + n;
    for (; i < to; i++) { col[i * 3] = r; col[i * 3 + 1] = g; col[i * 3 + 2] = b; }
  }
}

/** Widens `box` to vertices `from` to `to` (three's `setFromBufferAttribute`, in parts). */
function growBox(box: Box3, pos: Float32Array, from: number, to: number): void {
  let { x: x0, y: y0, z: z0 } = box.min; let { x: x1, y: y1, z: z1 } = box.max;
  for (let i = from * 3; i < to * 3; i += 3) {
    const x = pos[i]!; const y = pos[i + 1]!; const z = pos[i + 2]!;
    x0 = Math.min(x0, x); y0 = Math.min(y0, y); z0 = Math.min(z0, z); x1 = Math.max(x1, x); y1 = Math.max(y1, y); z1 = Math.max(z1, z);
  }
  box.min.set(x0, y0, z0); box.max.set(x1, y1, z1);
}

/** The squared distance from `c` to the farthest of vertices `from` to `to`, at least `r2`. */
function farthest(c: Vector3, pos: Float32Array, from: number, to: number, r2: number): number {
  const { x, y, z } = c;
  for (let i = from * 3; i < to * 3; i += 3) {
    const dx = x - pos[i]!; const dy = y - pos[i + 1]!; const dz = z - pos[i + 2]!;
    r2 = Math.max(r2, dx * dx + dy * dy + dz * dz);
  }
  return r2;
}

/**
 * Moves the u of every vertex of `which` in a built prop by `du` metres, unless something else has coded it already: a zone's
 * outdoor lamps are told apart from the same glass indoors this way (`materials/windows.ts` `LAMP_U`).
 */
export function shiftSurfaceU(geo: PropGeo, which: ReadonlySet<SurfaceId>, du: number, codedFrom: number): void {
  for (const g of new Set([geo.lod0, geo.lod1, geo.lod2])) {
    const uv = (g.getAttribute('uv') as BufferAttribute | undefined)?.array;
    if (uv === undefined) continue;
    for (const r of g.groups) {
      const s = geo.surfaces[r.materialIndex ?? 0];
      if (s === undefined || !which.has(s)) continue;
      for (let i = r.start * 2; i < (r.start + r.count) * 2; i += 2) if (uv[i]! < codedFrom) uv[i] = uv[i]! + du;
    }
  }
}

/** The surfaces the tiers of one prop draw: lod0's in its group order, then what only a lower tier has. */
function sharedSlots(tiers: readonly Parts[], order?: readonly SurfaceId[]): SurfaceId[] {
  const out: SurfaceId[] = [];
  for (const t of tiers) {
    const own = t.surfaces().filter((s) => t.has(s));
    for (const s of order ?? []) if (own.includes(s) && !out.includes(s)) out.push(s);
    for (const s of own) if (!out.includes(s)) out.push(s);
  }
  return out;
}

/** The tiers `propGeo` has built so far, for `disposeTiers`. */
const TIERS = new WeakMap<PropGeo, readonly (() => BufferGeometry | null)[]>();

/**
 * A `PropGeo` from three `Parts` tiers (lod2 may equal lod1 content). Every tier numbers its groups by the one
 * `surfaces` list, so a tier that lacks a surface of lod0 (no glass at lod1) still wears its own materials. A tier is merged
 * when it is first asked for: a hall's props are only ever seen at lod0, and what is large is then merged a tier to a step.
 * The parts are the prop's from here on: a tier that is merged lets go of its own.
 */
export function propGeo(lod0: Parts, lod1: Parts, lod2: Parts, impostorKind: string | null = null, order?: readonly SurfaceId[]): PropGeo {
  const surfaces = sharedSlots([lod0, lod1, lod2], order);
  const tier = (parts: Parts): { get(): BuiltParts; made(): BufferGeometry | null } => {
    let b: BuiltParts | null = null;
    // the same parts may be two of the tiers
    const last = (): boolean => [lod0, lod1, lod2].filter((p) => p === parts).length === 1;
    return { get: () => { if (b === null) { b = parts.build(order, surfaces); if (last()) parts.release(); } return b; }, made: () => b?.geometry ?? null };
  };
  const t0 = tier(lod0); const t1 = tier(lod1); const t2 = tier(lod2);
  const out: PropGeo = {
    get lod0() { return t0.get().geometry; }, get lod1() { return t1.get().geometry; }, get lod2() { return t2.get().geometry; },
    impostorKind, surfaces, get groups() { return t0.get().groups; },
  };
  TIERS.set(out, [t0.made, t1.made, t2.made]);
  return out;
}

/** Disposes a prop's tiers, those that were never asked for left alone. */
export function disposeTiers(g: PropGeo): void {
  const made = TIERS.get(g);
  if (made === undefined) { g.lod0.dispose(); g.lod1.dispose(); g.lod2.dispose(); } else for (const t of made) t()?.dispose();
}

/** `propGeo` with its tiers merged at once, as resumable steps (steps.ts): a zone's static chunks. */
export function* propGeoSteps(lod0: Parts, lod1: Parts, lod2: Parts, impostorKind: string | null = null, order?: readonly SurfaceId[]): Steps<PropGeo> {
  const surfaces = sharedSlots([lod0, lod1, lod2], order);
  const b0 = yield* lod0.buildSteps(order, surfaces); const b1 = yield* lod1.buildSteps(order, surfaces); const b2 = yield* lod2.buildSteps(order, surfaces);
  return { lod0: b0.geometry, lod1: b1.geometry, lod2: b2.geometry, impostorKind, surfaces, groups: b0.groups };
}

// ---- matrices ----------------------------------------------------------------------------------------------

const _q = new Quaternion();
const _s = new Vector3();
const _p = new Vector3();
const _e = new Vector3();
const _eu = new Euler();

/** Translation + yaw (about +Y) + uniform scale. */
export function trs(x: number, y: number, z: number, yaw = 0, s = 1): Matrix4 {
  _q.setFromAxisAngle(_e.set(0, 1, 0), yaw);
  return new Matrix4().compose(_p.set(x, y, z), _q, _s.set(s, s, s));
}

/** Translation + euler XYZ + non-uniform scale. */
export function trsEuler(x: number, y: number, z: number, rx: number, ry: number, rz: number, sx = 1, sy = 1, sz = 1): Matrix4 {
  const m = new Matrix4().makeRotationFromEuler(_eu.set(rx, ry, rz, 'YXZ'));
  m.scale(_s.set(sx, sy, sz));
  m.setPosition(x, y, z);
  return m;
}

// ---- shapes ------------------------------------------------------------------------------------------------

const _bm = new Matrix4();

let boxCache = new Map<string, BufferGeometry>();

/**
 * Handover II: makes `cache` the shape cache and returns the one it replaces. A zone build gives each of its steps its
 * own cache (`buildZoneSteps`), so a sliced build interleaved with another build never sees that build's boxes (a hit
 * matches sizes to 1 mm, so what is in the cache decides the exact vertices, and the digest).
 */
export function swapShapeCache(cache: Map<string, BufferGeometry>): Map<string, BufferGeometry> {
  const prev = boxCache;
  boxCache = cache;
  return prev;
}

/**
 * A box with `c` chamfers on all 12 edges (Pillar 3: 3–5 cm on buildings), bottom at y = 0, centred in x/z,
 * built as an `ExtrudeGeometry` (bevel) of an inset rectangle; UVs in metres. Cached per size within a build;
 * `releaseShapeCache()` disposes the cache.
 */
export function chamferBox(w: number, h: number, d: number, c = 0.04): BufferGeometry {
  const cc = Math.max(0.005, Math.min(c, w / 2.2, h / 2.2, d / 2.2));
  const key = `${mm(w)}|${mm(h)}|${mm(d)}|${mm(cc)}`;
  const hit = boxCache.get(key);
  if (hit) return hit;
  const g = bevelledBox(w / 2 - cc, d / 2 - cc, Math.max(0.001, h - 2 * cc), cc);
  const pos = g.getAttribute('position').array as Float32Array; const nrm = g.getAttribute('normal').array as Float32Array;
  moveInPlace(pos, nrm, UPRIGHT);
  moveInPlace(pos, nrm, _bm.makeTranslation(0, cc, 0));
  boxCache.set(key, g);
  return g;
}

/** A size in whole millimetres, rounded as `toFixed(3)` rounds it (near a tie `toFixed` itself decides). */
function mm(v: number): number {
  const r = v * 1000; const n = Math.round(r);
  return Math.abs(Math.abs(r - n) - 0.5) > 1e-6 ? n : Math.round(Number(v.toFixed(3)) * 1000);
}

const UPRIGHT = new Matrix4().makeRotationX(-Math.PI / 2);

/** `ExtrudeGeometry` turns the rectangle round and starts it at this corner: signs of (x, y). */
const CORNER_X = [-1, 1, 1, -1] as const;
const CORNER_Y = [1, 1, -1, -1] as const;
/** The corners of the two triangles at the back and of the two in front, as its triangulation cuts them. */
const BACK = [3, 0, 1, 1, 2, 3] as const;
const FRONT = [1, 0, 3, 3, 2, 1] as const;
/** Rings of four corners along the depth: two of the bevel, the two ends of the straight part, two of the bevel. */
const RINGS = 6;
const BOX_VERTS = (4 + (RINGS - 1) * 4 * 2) * 3;
const _ring = new Float64Array(RINGS * 4 * 3);

/**
 * `ExtrudeGeometry` of the rectangle ±hw × ±hd with two bevel segments, to the bit (`test/zone-steps.test.ts` holds it to
 * the real one), without its paths, triangulation and vectors: a town has thousands of boxes and beams of their own size.
 */
export function bevelledBox(hw: number, hd: number, depth: number, bevel: number): BufferGeometry {
  if (!(hw > 1e-5 && hd > 1e-5)) {                         // thinner than its own bevel: whatever three makes of it
    return new ExtrudeGeometry(rectShape(-hw, -hd, hw, hd), { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 1, steps: 1 });
  }
  for (let i = 0; i < 4; i++) {
    const x = CORNER_X[i]! * hw; const y = CORNER_Y[i]! * hd;
    const [mx, my] = bevelMove(x, y, CORNER_X[(i + 3) % 4]! * hw, CORNER_Y[(i + 3) % 4]! * hd, CORNER_X[(i + 1) % 4]! * hw, CORNER_Y[(i + 1) % 4]! * hd);
    for (let k = 0; k < RINGS; k++) {
      const b = Math.min(k, RINGS - 1 - k);                // 0 the lid, 1 the middle of the bevel, 2 its end
      const out = b === 2 ? bevel : bevel * Math.sin(((b / 2) * Math.PI) / 2); const over = b === 2 ? 0 : bevel * Math.cos(((b / 2) * Math.PI) / 2);
      const o = (k * 4 + i) * 3;
      _ring[o] = x + mx * out; _ring[o + 1] = y + my * out; _ring[o + 2] = k < 3 ? 0 - over : depth + over;
    }
  }
  const pos = new Float32Array(BOX_VERTS * 3); const uv = new Float32Array(BOX_VERTS * 2);
  let n = 0;
  // `side`: null = seen from the front (x, y), else the coordinate that runs along the wall
  const put = (v: number, side: 0 | 1 | null): void => {
    const x = _ring[v * 3]!; const y = _ring[v * 3 + 1]!; const z = _ring[v * 3 + 2]!;
    pos[n * 3] = x; pos[n * 3 + 1] = y; pos[n * 3 + 2] = z;
    uv[n * 2] = side === 1 ? y : x; uv[n * 2 + 1] = side === null ? y : 1 - z;
    n++;
  };
  for (const c of BACK) put(c, null);
  for (const c of FRONT) put((RINGS - 1) * 4 + c, null);
  for (let i = 3; i >= 0; i--) {
    const j = (i + 3) % 4;
    for (let k = 0; k + 1 < RINGS; k++) {
      const a = k * 4 + i; const b = k * 4 + j; const c = b + 4; const d = a + 4;
      const side = Math.abs(_ring[a * 3 + 1]! - _ring[b * 3 + 1]!) < Math.abs(_ring[a * 3]! - _ring[b * 3]!) ? 0 : 1;
      put(a, side); put(b, side); put(d, side); put(b, side); put(c, side); put(d, side);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('uv', new BufferAttribute(uv, 2));
  g.setAttribute('normal', new BufferAttribute(vertexNormals(pos, null), 3));
  return g;
}

/** Where a corner moves as its outline grows by one (`ExtrudeGeometry`'s getBevelVec for a corner that is one, term for term). */
function bevelMove(x: number, y: number, prevX: number, prevY: number, nextX: number, nextY: number): readonly [number, number] {
  const px = x - prevX; const py = y - prevY; const nx = nextX - x; const ny = nextY - y;
  const pl = Math.sqrt(px * px + py * py); const nl = Math.sqrt(nx * nx + ny * ny);
  const psx = prevX - py / pl; const psy = prevY + px / pl;
  const nsx = nextX - ny / nl; const nsy = nextY + nx / nl;
  const sf = ((nsx - psx) * ny - (nsy - psy) * nx) / (px * ny - py * nx);
  const tx = psx + px * sf - x; const ty = psy + py * sf - y;
  const l2 = tx * tx + ty * ty;
  if (l2 <= 2) return [tx, ty];
  const shrink = Math.sqrt(l2 / 2);
  return [tx / shrink, ty / shrink];
}

/** Disposes every cached temporary shape geometry (call once a zone build finished). */
export function releaseShapeCache(): void {
  for (const g of boxCache.values()) g.dispose();
  boxCache.clear();
}

const _a = new Vector3();
const _b = new Vector3();
const _dir = new Vector3();
const _fx = new Vector3();
const _fz = new Vector3();

export type V3 = readonly [number, number, number];

/**
 * A chamfered beam from `a` to `b` with cross-section `w` (in the plane ⟂ `face`) × `t` (along `face`), grain along
 * the beam. `face` defaults to world up for horizontal beams and world +z for vertical ones.
 */
export function beam(parts: Parts, surface: SurfaceId, a: V3, b: V3, w: number, t: number, c = 0.03, face?: V3, parent?: Matrix4): void {
  _a.set(a[0], a[1], a[2]); _b.set(b[0], b[1], b[2]);
  const len = _a.distanceTo(_b);
  if (len < 1e-4) return;
  _dir.copy(_b).sub(_a).divideScalar(len);
  if (face) _fz.set(face[0], face[1], face[2]); else if (Math.abs(_dir.y) > 0.9) _fz.set(0, 0, 1); else _fz.set(0, 1, 0);
  _fz.addScaledVector(_dir, -_fz.dot(_dir));
  if (_fz.lengthSq() < 1e-8) _fz.set(1, 0, 0).addScaledVector(_dir, -_dir.x);
  _fz.normalize();
  _fx.crossVectors(_dir, _fz).normalize();
  _bm.makeBasis(_fx, _dir, _fz).setPosition(_a);
  const m = parent ? _bm.clone().premultiply(parent) : _bm.clone();
  parts.add(surface, chamferBox(w, len, t, c), m, { swapUV: true, uvOffset: [a[0] * 0.37 + a[2] * 0.21, a[1] * 0.53] });
}

/** A flat strip from `a` to `b`, `w` wide and facing `face`: a beam as two triangles, for what is far away. */
export function strip(parts: Parts, surface: SurfaceId, a: V3, b: V3, w: number, face: V3, uvScale = 1): void {
  const d = new Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const len = d.length();
  if (len < 1e-4) return;
  const s = new Vector3().crossVectors(d.divideScalar(len), _fz.set(face[0], face[1], face[2])).normalize().multiplyScalar(w / 2);
  const P = [[a[0] + s.x, a[1] + s.y, a[2] + s.z], [b[0] + s.x, b[1] + s.y, b[2] + s.z], [b[0] - s.x, b[1] - s.y, b[2] - s.z], [a[0] - s.x, a[1] - s.y, a[2] - s.z]] as const;
  parts.tri(surface, [...P[0], ...P[1], ...P[2]], face, [0, 0, 0, len * uvScale, w * uvScale, len * uvScale]);
  parts.tri(surface, [...P[0], ...P[2], ...P[3]], face, [0, 0, w * uvScale, len * uvScale, w * uvScale, 0]);
}

/** Axis-aligned chamfered box placed with its bottom centre at (x, y, z) and yaw. */
export function box(parts: Parts, surface: SurfaceId, x: number, y: number, z: number, w: number, h: number, d: number, yaw = 0, c = 0.04, parent?: Matrix4, o?: AddOpts): void {
  const m = trs(x, y, z, yaw);
  if (parent) m.premultiply(parent);
  parts.add(surface, chamferBox(w, h, d, c), m, o);
}

/** Extrudes `shape` (in its local XY plane) by `depth` along +Z with a `bevel` chamfer, adds it with `m`. */
export function extrude(parts: Parts, surface: SurfaceId, shape: Shape, depth: number, bevel: number, m: Matrix4, o?: AddOpts & { readonly curveSegments?: number; readonly bevelSegments?: number }): void {
  const g = new ExtrudeGeometry(shape, {
    depth: Math.max(0.001, depth - 2 * bevel), bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel,
    bevelSegments: o?.bevelSegments ?? 2, curveSegments: o?.curveSegments ?? 6, steps: 1,
  });
  g.translate(0, 0, bevel);
  parts.add(surface, g, m, o);
  g.dispose();
}

export function rectShape(x0: number, y0: number, x1: number, y1: number): Shape {
  const s = new Shape();
  s.moveTo(x0, y0); s.lineTo(x1, y0); s.lineTo(x1, y1); s.lineTo(x0, y1); s.lineTo(x0, y0);
  return s;
}

/** A closed polygon shape from xy points. */
export function polyShape(pts: readonly (readonly [number, number])[]): Shape {
  const s = new Shape();
  s.moveTo(pts[0]![0], pts[0]![1]);
  for (let i = 1; i < pts.length; i++) s.lineTo(pts[i]![0], pts[i]![1]);
  s.lineTo(pts[0]![0], pts[0]![1]);
  return s;
}

// ---- lathe (raw arrays, metre UVs) ---------------------------------------------------------------------------

export interface LatheOpts {
  /** Radial segments. */
  readonly segments: number;
  /** Multiplier on the radius at (angle, profile index, height). */
  readonly radial?: (angle: number, j: number, y: number) => number;
  /** Horizontal offset of the axis at height y (lean / bend). */
  readonly axis?: (y: number, j: number) => readonly [number, number];
  /** Smooth normals (trunks) vs faceted (rocks, posts). Default smooth. */
  readonly smooth?: boolean;
  readonly phase?: number;
  /** Close the bottom / top with a cap fan. */
  readonly capBottom?: boolean;
  readonly capTop?: boolean;
  readonly uvOffset?: readonly [number, number];
  readonly uvScale?: number;
}

const uvOf = (o: LatheOpts): AddOpts => ({ ...(o.uvOffset ? { uvOffset: o.uvOffset } : {}), ...(o.uvScale !== undefined ? { uvScale: o.uvScale } : {}) });

/**
 * Lathes a profile of (radius, y) pairs around +Y into `parts`, transformed by `m`. UVs: u = arc length at the
 * mean radius (metres), v = profile arc length (metres).
 */
export function lathe(parts: Parts, surface: SurfaceId, profile: readonly (readonly [number, number])[], o: LatheOpts, m?: Matrix4): void {
  const seg = o.segments;
  const rows = profile.length;
  const cols = seg + 1;
  const pos = new Float32Array(rows * cols * 3);
  const uv = new Float32Array(rows * cols * 2);
  let meanR = 0;
  for (const [r] of profile) meanR += r;
  meanR = Math.max(0.02, meanR / rows);
  let vAcc = 0;
  for (let j = 0; j < rows; j++) {
    const [r, y] = profile[j]!;
    if (j > 0) vAcc += Math.hypot(r - profile[j - 1]![0], y - profile[j - 1]![1]);
    const ax = o.axis ? o.axis(y, j) : [0, 0] as const;
    for (let i = 0; i < cols; i++) {
      const a = ((i % seg) / seg) * Math.PI * 2 + (o.phase ?? 0);
      const rr = r * (o.radial ? o.radial(a, j, y) : 1);
      const k = j * cols + i;
      pos[k * 3] = ax[0] + Math.cos(a) * rr; pos[k * 3 + 1] = y; pos[k * 3 + 2] = ax[1] + Math.sin(a) * rr;
      uv[k * 2] = (i / seg) * Math.PI * 2 * meanR; uv[k * 2 + 1] = vAcc;
    }
  }
  const index: number[] = [];
  for (let j = 0; j + 1 < rows; j++) {
    for (let i = 0; i < seg; i++) {
      const a = j * cols + i; const b = a + 1; const c = a + cols; const d = c + 1;
      index.push(a, c, b, b, c, d);
    }
  }
  let nrm: Float32Array | null = null;
  if (o.smooth !== false) {
    nrm = vertexNormals(pos, index);
    // average the seam column so the smooth trunk has no shading seam
    for (let j = 0; j < rows; j++) {
      const a = j * cols * 3; const b = a + seg * 3;
      const x = nrm[a]! + nrm[b]!; const y = nrm[a + 1]! + nrm[b + 1]!; const z = nrm[a + 2]! + nrm[b + 2]!;
      const l = Math.hypot(x, y, z) || 1;
      nrm[a] = x / l; nrm[a + 1] = y / l; nrm[a + 2] = z / l; nrm[b] = x / l; nrm[b + 1] = y / l; nrm[b + 2] = z / l;
    }
  }
  parts.addMesh(surface, pos, uv, index, nrm, m, uvOf(o));
  if (o.capTop || o.capBottom) {
    const cap = (j: number, up: boolean): void => {
      const [, y] = profile[j]!;
      const ax = o.axis ? o.axis(y, j) : [0, 0] as const;
      const p: number[] = []; const nn: number[] = []; const uu: number[] = [];
      for (let i = 0; i < seg; i++) {
        const k0 = j * cols + i; const k1 = j * cols + i + 1;
        const tri = up ? [ax[0], y, ax[1], pos[k1 * 3]!, y, pos[k1 * 3 + 2]!, pos[k0 * 3]!, y, pos[k0 * 3 + 2]!] : [ax[0], y, ax[1], pos[k0 * 3]!, y, pos[k0 * 3 + 2]!, pos[k1 * 3]!, y, pos[k1 * 3 + 2]!];
        for (let q = 0; q < 9; q++) p.push(tri[q]!);
        for (let q = 0; q < 3; q++) nn.push(0, up ? 1 : -1, 0);
        for (let q = 0; q < 3; q++) uu.push(tri[q * 3]!, tri[q * 3 + 2]!);
      }
      const cg = new BufferGeometry();
      cg.setAttribute('position', new BufferAttribute(new Float32Array(p), 3));
      cg.setAttribute('normal', new BufferAttribute(new Float32Array(nn), 3));
      cg.setAttribute('uv', new BufferAttribute(new Float32Array(uu), 2));
      parts.add(surface, cg, m);
      cg.dispose();
    };
    if (o.capBottom) cap(0, false);
    if (o.capTop) cap(rows - 1, true);
  }
}

// ---- cards ---------------------------------------------------------------------------------------------------

/**
 * An alpha card (quad) of w × h: bottom edge centred at `c`, facing `n` (horizontal-ish), tilted by `tilt` toward
 * +Y; uv 0..1 (v = 0 at the stem, the wind weight). `normalBend` blends the vertex normals toward `bendFrom → vertex`
 * (foliage volume lighting).
 */
export function card(parts: Parts, surface: SurfaceId, cx: number, cy: number, cz: number, w: number, h: number, yaw: number, tilt: number, bendFrom?: readonly [number, number, number], bend = 0.65, uvRect: readonly [number, number, number, number] = [0, 0, 1, 1], twoSided = false): void {
  const rx = Math.cos(yaw); const rz = -Math.sin(yaw);          // card right axis
  const ux = Math.sin(yaw) * Math.sin(tilt); const uy = Math.cos(tilt); const uz = Math.cos(yaw) * Math.sin(tilt);   // card up axis (tilted)
  const fx = Math.sin(yaw) * Math.cos(tilt); const fy = -Math.sin(tilt); const fz = Math.cos(yaw) * Math.cos(tilt); // face normal
  const hw = w / 2;
  const P = [
    [cx - rx * hw, cy, cz - rz * hw], [cx + rx * hw, cy, cz + rz * hw],
    [cx + rx * hw + ux * h, cy + uy * h, cz + rz * hw + uz * h], [cx - rx * hw + ux * h, cy + uy * h, cz - rz * hw + uz * h],
  ] as const;
  const UV = [[uvRect[0], uvRect[1]], [uvRect[2], uvRect[1]], [uvRect[2], uvRect[3]], [uvRect[0], uvRect[3]]] as const;
  const N = P.map((p) => {
    if (!bendFrom) return [fx, fy, fz];
    let dx = p[0] - bendFrom[0]; let dy = p[1] - bendFrom[1]; let dz = p[2] - bendFrom[2];
    const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
    const nx = fx * (1 - bend) + dx * bend; const ny = fy * (1 - bend) + dy * bend + 0.15; const nz = fz * (1 - bend) + dz * bend;
    const nl = Math.hypot(nx, ny, nz) || 1;
    return [nx / nl, ny / nl, nz / nl];
  });
  for (const [a, b, c] of [[0, 1, 2], [0, 2, 3]] as const) {
    parts.tri(surface, [...P[a], ...P[b], ...P[c]], [...N[a]!, ...N[b]!, ...N[c]!], [...UV[a], ...UV[b], ...UV[c]]);
  }
  if (twoSided) {
    // a back-to-back twin 1 cm behind with reversed winding and the SAME bent normals: three flips the normal of a
    // DoubleSide back face, so a single card seen from behind renders dark; the twin shows its lit front instead
    const o = 0.01;
    const Q = P.map((p) => [p[0] - fx * o, p[1] - fy * o, p[2] - fz * o] as const);
    for (const [a, b, c] of [[0, 2, 1], [0, 3, 2]] as const) {
      parts.tri(surface, [...Q[a]!, ...Q[b]!, ...Q[c]!], [...N[a]!, ...N[b]!, ...N[c]!], [...UV[a], ...UV[b], ...UV[c]]);
    }
  }
}

// ---- digest --------------------------------------------------------------------------------------------------

/** Incremental FNV-1a 32 over typed-array bytes (little-endian hosts; every shipping browser and Node). */
export class Digest {
  private h = 0x811c9dc5 | 0;
  add(a: ArrayBufferView): this {
    const b = new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
    let h = this.h;
    for (let i = 0; i < b.length; i++) { h = (h ^ b[i]!) | 0; h = Math.imul(h, 0x01000193) | 0; }
    this.h = h;
    return this;
  }
  hex(): string { return (this.h >>> 0).toString(16).padStart(8, '0'); }
}
