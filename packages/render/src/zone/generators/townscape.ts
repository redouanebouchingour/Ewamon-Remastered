/**
 * What makes a town itself, over the head of whoever walks through it (IMPLEMENTATION-NOTES "Four towns with a face"): the
 * lines from its landmark to its houses (signal pennants, prayer flags, cables, an ore ropeway) with lamps on them, the boats
 * in its harbour, and what stands on its horizon.
 *
 * Nothing here is ground: a line keeps `CLEAR_M` over it, a boat lies on water nobody walks, the horizon stands outside the
 * walkable square. So content's walkable mask, the footprints and the plan never hear of it. Everything is merged into the
 * static chunks and wears surfaces its zone binds already (`set.ts` `setSurfaces`): no material, no program.
 */
import type { Biome, BuildingSpec } from '../../contracts.js';
import type { SurfaceId } from '../../materials/surfaces.js';
import { windowCode } from '../../materials/windows.js';
import { beam, box, lathe, strip, trs, trsEuler, type Parts, type V3 } from '../geo.js';
import { hash2, valueNoise } from '../prng.js';
import { Vector3 } from 'three/webgpu';
import type { Steps } from '../../steps.js';
import type { BiomeSet } from './set.js';
import { hangingLantern } from './common.js';
import { CLOTH_CUT, wallTopOf } from './buildings.js';

export type Tiers = readonly [Parts, Parts, Parts];

/** The lowest anything on a line hangs over the ground (m): over a trainer on a mount. */
export const CLEAR_M = 2.7;

/** The camera behind a trainer looks from up to about 4.2 m: a lantern half a metre wide hangs higher than that, or it fills the picture. */
const LENS_M = 5.1;

/** What hangs on a town's lines. */
export type LineKind = 'pennants' | 'flags' | 'cables' | 'ropeway' | 'pipes' | 'names' | 'standards' | 'garland';

export interface TownLines {
  readonly kind: LineKind;
  /** Where they leave the landmark: height (m) and radius. */
  readonly y: number;
  readonly r: number;
  /** How far they hang through, in shares of their length. */
  readonly sag: number;
  /** Also from the landmark to the lamps round the square. */
  readonly lamps: boolean;
  /** Masts of a wide landmark the lines leave from, the nearest to each house (x, z from its middle). */
  readonly masts?: readonly (readonly [number, number])[];
}

export const TOWN_LINES: Readonly<Partial<Record<Biome, TownLines>>> = Object.freeze({
  salt: { kind: 'pennants', y: 7.2, r: 2.25, sag: 0.07, lamps: false },
  sky: { kind: 'flags', y: 6.75, r: 2.9, sag: 0.09, lamps: true },
  storm: { kind: 'cables', y: 6.9, r: 2.3, sag: 0.05, lamps: true },
  marrow: { kind: 'ropeway', y: 7.1, r: 1.0, sag: 0.045, lamps: false },
  cinder: { kind: 'pipes', y: 6.4, r: 2.6, sag: 0.004, lamps: false },
  capital: { kind: 'garland', y: 11.3, r: 3.4, sag: 0.06, lamps: true },
  forge: { kind: 'standards', y: 9.6, r: 2.3, sag: 0.035, lamps: false, masts: [[-6.4, 0], [6.4, 0]] },
  vesper: { kind: 'names', y: 7.3, r: 1.9, sag: 0.05, lamps: false },
});

/** Signal flags: the colours of a harbour. */
const PENNANTS = ['#c8402f', '#f0e6d0', '#2f6f9c', '#e2a63a', '#f0e6d0', '#3c8f86'] as const;
/** Prayer flags, always in this order: sky, air, fire, water, earth. Cut out of the red flag of their texture, upside down, so the hem flies and the cord holds. */
const FLAGS = ['#3565a8', '#ece4d2', '#b0362f', '#4d8a55', '#dfae3e'] as const;

/** An ore ropeway ends on a trestle this far over the eaves (m): its tubs hang lower than flags do. */
const ROPEWAY_UP = 1.25;

export interface TownLine { readonly a: V3; readonly b: V3; readonly sag: number; readonly seed: number; readonly to: 'house' | 'lamp'; /** Up to this share of its length something a metre long may hang from it. */ readonly free: number; /** ... and a lantern hangs over the lens of whoever stands under it. */ readonly high: number }

/** Where a town's lines run: from its landmark at (cx, cz) to the front of every house near the square, and to its lamps. */
export function townLines(
  biome: Biome, cx: number, cz: number, y0: number, buildings: readonly BuildingSpec[], lamps: readonly V3[], set: BiomeSet,
  heightAt: (x: number, z: number) => number, topOf: (b: BuildingSpec) => number,
): TownLine[] {
  const L = TOWN_LINES[biome];
  if (L === undefined) return [];
  const out: TownLine[] = [];
  const add = (x: number, y: number, z: number, to: TownLine['to'], seed: number): void => {
    let mx = cx; let mz = cz;
    for (const [i, [dx, dz]] of (L.masts ?? []).entries()) if (i === 0 || Math.hypot(cx + dx - x, cz + dz - z) < Math.hypot(mx - x, mz - z)) { mx = cx + dx; mz = cz + dz; }
    const a = Math.atan2(z - mz, x - mx);
    const A: V3 = [mx + Math.cos(a) * L.r, y0 + L.y, mz + Math.sin(a) * L.r];
    const len = Math.hypot(x - A[0], z - A[2]);
    let sag = L.sag * len;
    // never lower than a rider's head: a line over rising ground is drawn tighter
    const drop = L.kind === 'ropeway' ? 1.0 : L.kind === 'pipes' ? 1.15 : 0.6;
    for (let k = 1; k < 12; k++) {
      const t = k / 12; const px = A[0] + (x - A[0]) * t; const pz = A[2] + (z - A[2]) * t;
      const free = A[1] + (y - A[1]) * t - drop - heightAt(px, pz) - CLEAR_M;
      if (t < 0.92) sag = Math.min(sag, Math.max(0.05, free / (4 * t * (1 - t))));
    }
    // the share of the line, from the landmark on, that hangs `m` metres over the ground at least
    const over = (m: number): number => { for (let k = 0; k <= 24; k++) { const t = k / 24; if (A[1] + (y - A[1]) * t - 4 * sag * t * (1 - t) - m < heightAt(A[0] + (x - A[0]) * t, A[2] + (z - A[2]) * t)) return Math.max(0, (k - 1) / 24); } return 1; };
    out.push({ a: A, b: [x, y, z], sag, seed, to, free: over(1.2 + CLEAR_M), high: over(LENS_M) });
  };
  for (const [i, b] of buildings.entries()) {
    if (b.kind === 'crypt' || Math.hypot(b.x - cx, b.z - cz) > 40) continue;
    const y = topOf(b) + wallTopOf(set.building, b) + (L.kind === 'ropeway' ? ROPEWAY_UP : -0.22);
    const c = Math.cos(b.yaw); const s = Math.sin(b.yaw); const d = b.d / 2 + (L.kind === 'ropeway' ? -0.25 : 0.36);
    if (L.kind === 'ropeway' && (b.kind === 'gym' || i % 2 === 0)) continue;
    // a gym is wide: one line to each end of its front, clear of the door between them
    for (const u of b.kind === 'gym' ? [-1, 1] : [0]) {
      const lx = u * (b.w / 2 - 0.4);
      add(b.x + c * lx + s * d, y, b.z - s * lx + c * d, 'house', i * 7 + u);
    }
  }
  if (L.lamps) for (const [i, l] of lamps.entries()) if (i % 3 === 0 || (L.kind === 'cables' && i % 2 === 0)) add(l[0], l[1], l[2], 'lamp', 100 + i);
  return out;
}

/** One line with what hangs on it, in world space. `at(x, z)` gives the parts of the chunk a point lies in. */
export function buildTownLine(line: TownLine, kind: LineKind, set: BiomeSet, at: (x: number, z: number) => Tiers): void {
  const { a, b, sag } = line;
  const p = (t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - 4 * sag * t * (1 - t), a[2] + (b[2] - a[2]) * t];
  const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const dir: V3 = [(b[0] - a[0]) / len, 0, (b[2] - a[2]) / len];
  const side: V3 = [-dir[2], 0, dir[0]];
  const yaw = Math.atan2(-dir[2], dir[0]);
  const metal = set.building.metal;
  const cord: SurfaceId = kind === 'cables' || kind === 'ropeway' ? 'lantern_metal' : set.biome === 'salt' ? 'rope' : 'lantern_metal';
  const n = Math.max(4, Math.round(len / 2.2));
  const wire = (o: number, dy: number, w: number): void => {
    for (let k = 0; k < n; k++) {
      const u = p(k / n); const v = p((k + 1) / n);
      const t = at((u[0] + v[0]) / 2, (u[2] + v[2]) / 2);
      const q = (r: V3): V3 => [r[0] + side[0] * o, r[1] + dy, r[2] + side[2] * o];
      for (const parts of [t[0], t[1]]) { strip(parts, cord, q(u), q(v), w, side); strip(parts, cord, q(v), q(u), w, [-side[0], 0, -side[2]]); }
    }
  };
  const lamp = (t: number): void => {
    const c = p(t); const tp = at(c[0], c[2]);
    hangingLantern([tp[0], tp[1]], set, c[0], c[1] - 0.62, c[2], c[1]);
  };
  if (kind === 'pennants' || kind === 'flags') {
    wire(0, 0, 0.045);
    const pitch = kind === 'pennants' ? 0.62 : 0.5;
    const m = Math.floor((len - 1.2) / pitch);
    const lampAt = Math.max(5, Math.round(m / Math.max(1, Math.round(len / 7))));
    for (let k = 0; k < m; k++) {
      const t = (0.6 + (k + 0.5) * pitch) / len;
      if (line.to === 'house' && k % lampAt === Math.floor(lampAt / 2)) { lamp(t); continue; }
      const c = p(t); const tp = at(c[0], c[2]);
      const sway = (hash2(k, line.seed, 31) - 0.5) * 0.5;
      if (kind === 'pennants') pennant([tp[0], tp[1]], set.props.cloth, PENNANTS[(k + line.seed * 3 + 600) % PENNANTS.length]!, c, dir, side, sway);
      else for (const parts of [tp[0], tp[1]]) flag(parts, FLAGS[(k + line.seed + 600) % 5]!, c, dir, side, sway);
    }
    return;
  }
  if (kind === 'cables') {
    // three wires on glass: the town's current
    for (const [o, dy] of [[-0.22, 0], [0.22, 0], [0, 0.26]] as const) wire(o, dy, 0.04);
    for (const end of [a, b]) {
      const tp = at(end[0], end[2]);
      for (const parts of [tp[0], tp[1]]) {
        box(parts, metal, end[0], end[1] - 0.12, end[2], 0.12, 0.1, 0.7, yaw, 0.02);
        for (const [o, dy] of [[-0.22, 0], [0.22, 0], [0, 0.26]] as const) lathe(parts, 'insulator_glass', [[0.05, -0.1], [0.11, -0.06], [0.06, -0.02], [0.11, 0.02], [0.04, 0.07]], { segments: 7, smooth: false }, trs(end[0] + side[0] * o, end[1] + dy, end[2] + side[2] * o));
      }
    }
    // spacers, and a crystal in every other one: they light the way home
    const m = Math.max(2, Math.round(len / 3.4));
    for (let k = 1; k < m; k++) {
      const c = p(k / m); const tp = at(c[0], c[2]);
      for (const parts of [tp[0], tp[1]]) {
        beam(parts, metal, [c[0] - side[0] * 0.24, c[1], c[2] - side[2] * 0.24], [c[0] + side[0] * 0.24, c[1], c[2] + side[2] * 0.24], 0.05, 0.05, 0.01);
        beam(parts, metal, [c[0], c[1], c[2]], [c[0], c[1] + 0.27, c[2]], 0.04, 0.04, 0.01);
        if (k % 2 === 1) { lathe(parts.paint('#4a86c4'), set.props.glow, [[0.001, -0.62], [0.1, -0.4], [0.08, -0.16], [0.001, -0.04]], { segments: 5, smooth: false }, trs(c[0], c[1], c[2], k)); parts.paint(null); }
      }
    }
    return;
  }
  if (kind === 'garland') {
    // laurel in swags from tie to tie, a lamp in gilt at every tie and ribbons in the city's colours under it
    const ties = Math.max(3, Math.round(len / 2.6));
    for (let k = 0; k < ties; k++) {
      const u = p(k / ties); const v = p((k + 1) / ties); const mid = (s: number): V3 => [u[0] + (v[0] - u[0]) * s, u[1] + (v[1] - u[1]) * s - 0.34 * Math.sin(Math.PI * s), u[2] + (v[2] - u[2]) * s];
      const tp = at(mid(0.5)[0], mid(0.5)[2]);
      for (const [i, parts] of [tp[0], tp[1]].entries()) {
        strip(parts, metal, u, v, 0.05, side); strip(parts, metal, v, u, 0.05, [-side[0], 0, -side[2]]);
        const n = i === 0 ? 4 : 2; parts.paint('#4d6a36');
        limb(parts, 'laurel_leaf', Array.from({ length: n + 1 }, (_, j) => mid(j / n)), 0.045, 0.045, 4);
        // leaves in pairs along it, every one its own way: it is they that make it a garland
        const leaves = i === 0 ? 14 : 7;
        for (let j = 0; j < leaves; j++) {
          const c = mid((j + 0.5) / leaves); const h1 = hash2(j, k, line.seed + 3); const h2 = hash2(j, k, line.seed + 7); const q = j * 2.4 + h1; const l = (i === 0 ? 0.24 : 0.34) + h2 * 0.08;
          const out: V3 = [side[0] * Math.cos(q), Math.sin(q), side[2] * Math.cos(q)]; const tip: V3 = [c[0] + out[0] * l + dir[0] * l * 0.7, c[1] + out[1] * l, c[2] + out[2] * l + dir[2] * l * 0.7]; const w = 0.075 + h1 * 0.03;
          // a laurel leaf: widest before its middle
          const mx: V3 = [c[0] + (tip[0] - c[0]) * 0.42, c[1] + (tip[1] - c[1]) * 0.42, c[2] + (tip[2] - c[2]) * 0.42]; const wx: V3 = [-out[1] * side[0] + dir[0] * 0.5, Math.cos(q), -out[1] * side[2] + dir[2] * 0.5];
          const a: V3 = [mx[0] - wx[0] * w, mx[1] - wx[1] * w, mx[2] - wx[2] * w]; const b: V3 = [mx[0] + wx[0] * w, mx[1] + wx[1] * w, mx[2] + wx[2] * w];
          const nn: V3 = [side[0] * Math.sin(q) * 0.7, 0.7, side[2] * Math.sin(q) * 0.7];
          parts.paint(h2 < 0.33 ? '#6f8f45' : h2 < 0.7 ? '#587a3b' : '#46642f');
          const face = (u: V3, v: V3, z: V3): void => { parts.tri('laurel_leaf', [...u, ...v, ...z], nn, [0.1, 0.1, 0.18, 0.1, 0.14, 0.3]); parts.tri('laurel_leaf', [...u, ...z, ...v], [-nn[0], -nn[1], -nn[2]], [0.1, 0.1, 0.14, 0.3, 0.18, 0.1]); };
          face(a, b, tip); face(b, a, c);
        }
        parts.paint(null);
        if (k === 0) continue;
        const m = trs(u[0], u[1] - 0.16, u[2]);
        parts.paint('#dcae4e'); lathe(parts, metal, [[0.05, 0.2], [0.15, 0.13], [0.15, 0.07]], { segments: 6, smooth: false }, m); parts.paint(null);
        lathe(parts, 'glass_warm', [[0.13, 0.08], [0.17, -0.04], [0.1, -0.17], [0.001, -0.2]], { segments: 6, smooth: false }, m);
        if (k / ties > line.free && line.to === 'lamp') continue;
        const hex = ['#2f5f9e', '#e6b955', '#f1e6cd'] as const;
        for (const s of [-1, 0, 1]) hang(parts, hex[(k + s + 3) % 3]!, [u[0] + dir[0] * s * 0.13, u[1] - 0.28, u[2] + dir[2] * s * 0.13], dir, side, s * 0.12, 0.055, 0.34 + 0.12 * hash2(k, s, line.seed), 'banner_cloth');   // short: the lens fades a garland by the pixel, and long ribbons stayed behind in the air
      }
    }
    return;
  }
  if (kind === 'standards') {
    // a chain, and the colours of the wall's companies on it
    for (const [o, dy] of [[-0.05, 0], [0.05, 0.03]] as const) wire(o, dy, 0.06);
    const pitch = 1.15; const m = Math.floor((len - 2) / pitch); const every = 5;
    for (let k = 0; k < m; k++) {
      const f = (1 + (k + 0.5) * pitch) / len; const c = p(f); const tp = at(c[0], c[2]);
      if (k % every === 2) { if (f < line.high) hangingLantern([tp[0], tp[1]], set, c[0], c[1] - 0.7, c[2], c[1]); continue; }
      const [cloth, mark] = COMPANIES[(k + line.seed + 700) % COMPANIES.length]!;
      const long = Math.min(1.25, Math.max(0, line.free - f) * len * 0.25 + 0.55);
      for (const parts of [tp[0], tp[1]]) standard(parts, 'banner_cloth', cloth, mark, [c[0], c[1] - 0.05, c[2]], dir, side, 0.56, long);
    }
    return;
  }
  if (kind === 'names') {
    // a cord of paper lanterns, and between them the slips people hang out at dusk: a name on each, so that somebody can find it back
    wire(0, 0, 0.035);
    const pitch = 0.36; const m = Math.floor((len - 1.4) / pitch); const every = 7;
    for (let k = 0; k < m; k++) {
      const f = (0.7 + (k + 0.5) * pitch) / len; const c = p(f); const tp = at(c[0], c[2]);
      const r = hash2(k, line.seed, 61);
      if (k % every === 3 && f < line.high) { for (const [i, parts] of [tp[0], tp[1]].entries()) paperLantern(parts, trs(c[0], c[1] - 0.42, c[2], r * 3), 0.9 + r * 0.25, GHOST_PAPER[Math.floor(r * 23) % GHOST_PAPER.length]!, i === 0 ? 8 : 6); continue; }
      if (r < 0.3) continue;
      for (const parts of [tp[0], tp[1]]) hang(parts, r > 0.94 ? '#7d5fae' : r > 0.88 ? '#b8463c' : '#d9d3c4', c, dir, side, (r - 0.6) * 0.7, 0.062, 0.36 + r * 0.16);
    }
    return;
  }
  if (kind === 'pipes') { pipe(line, set, p, len, dir, side, at); return; }
  // an ore ropeway: a rope out, a rope back, tubs on both
  for (const o of [-0.45, 0.45]) wire(o, 0, 0.06);
  for (const end of [a, b]) {
    const tp = at(end[0], end[2]);
    for (const parts of [tp[0], tp[1]]) {
      beam(parts, set.props.wood, [end[0] - side[0] * 0.8, end[1], end[2] - side[2] * 0.8], [end[0] + side[0] * 0.8, end[1], end[2] + side[2] * 0.8], 0.2, 0.2, 0.03);
      for (const o of [-0.45, 0.45]) lathe(parts, metal, [[0.24, -0.05], [0.18, 0], [0.24, 0.05]], { segments: 10, smooth: false, capTop: true, capBottom: true }, trs(end[0] + side[0] * o, end[1], end[2] + side[2] * o, yaw).multiply(trs(0, 0, 0).makeRotationX(Math.PI / 2)));
    }
  }
  for (const parts of [at(b[0], b[2])[0], at(b[0], b[2])[1]]) for (const s of [-1, 1]) {
    beam(parts, set.props.wood, [b[0] + side[0] * s * 0.7, b[1], b[2] + side[2] * s * 0.7], [b[0] + side[0] * s * 0.95, b[1] - ROPEWAY_UP - 0.1, b[2] + side[2] * s * 0.95], 0.17, 0.17, 0.03);
    beam(parts, set.props.wood, [b[0] + side[0] * s * 0.7, b[1] - 0.1, b[2] + side[2] * s * 0.7], [b[0] + dir[0] * 1.1 + side[0] * s * 0.8, b[1] - ROPEWAY_UP + 0.35, b[2] + dir[2] * 1.1 + side[2] * s * 0.8], 0.13, 0.13, 0.02);
  }
  const tubs = Math.max(2, Math.round(len / 4.6));
  for (let k = 0; k < tubs; k++) {
    const t = (k + 0.5) / tubs; const c0 = p(t); const o = k % 2 === 0 ? -0.45 : 0.45;
    const c: V3 = [c0[0] + side[0] * o, c0[1], c0[2] + side[2] * o];
    const tp = at(c[0], c[2]);
    if (k % 3 === 1) { hangingLantern([tp[0], tp[1]], set, c[0], c[1] - 0.6, c[2], c[1]); continue; }
    for (const [i, parts] of [tp[0], tp[1]].entries()) {
      const m = trs(c[0], c[1], c[2], yaw + (hash2(k, line.seed, 5) - 0.5) * 0.3);
      for (const s of [-1, 1]) beam(parts, metal, [s * 0.36, -0.52, 0], [0, 0.02, 0], 0.045, 0.045, 0.01, [0, 0, 1], m);
      lathe(parts, metal, [[0.001, -1.0], [0.2, -1.0], [0.34, -0.52], [0.37, -0.52], [0.37, -0.47], [0.3, -0.5]], { segments: i === 0 ? 10 : 6, smooth: false }, m);
      const ore = k % 2 === 0 && set.accent !== null; if (ore) parts.paint(ORE);
      lathe(parts, ore ? set.accent! : set.props.rock, [[0.33, -0.52], [0.2, -0.36], [0.001, -0.3]], { segments: 6, smooth: false }, m); parts.paint(null);
    }
  }
}

/** The companies of Forgewall: cloth and mark. */
export const COMPANIES = [['#8e2a26', '#d9b45a'], ['#3c4f68', '#d8dade'], ['#8e2a26', '#d9b45a'], ['#b98a2e', '#3a2a22']] as const;

/** A standard hanging from the line at `c`, seen from both sides: `w` wide, `h` long, notched at the foot, a chevron on it. The wind takes its tail (uv.y up = free). */
export function standard(parts: Parts, surface: SurfaceId, cloth: string, mark: string, c: V3, dir: V3, side: V3, w: number, h: number): void {
  const at = (s: number, d: number, o: number): V3 => [c[0] + dir[0] * w * 0.5 * s + side[0] * o, c[1] - h * d, c[2] + dir[2] * w * 0.5 * s + side[2] * o];
  const [u0, u1, v0, v1] = CLOTH_CUT[surface]!; const uv = (s: number, d: number): readonly [number, number] => [u0 + (u1 - u0) * (0.5 + s * 0.5), v0 + (v1 - v0) * d];
  const piece = (a: readonly [number, number], b: readonly [number, number], q: readonly [number, number], o: number): void => {
    const [A, B, C] = [at(a[0], a[1], o), at(b[0], b[1], o), at(q[0], q[1], o)]; const n: V3 = o >= 0 ? side : [-side[0], 0, -side[2]];
    parts.tri(surface, o >= 0 ? [...A, ...B, ...C] : [...A, ...C, ...B], n, o >= 0 ? [...uv(...a), ...uv(...b), ...uv(...q)] : [...uv(...a), ...uv(...q), ...uv(...b)]);
  };
  parts.paint(cloth);
  piece([-1, 1], [0, 0.82], [-1, 0], 0); piece([0, 0.82], [1, 0], [-1, 0], 0); piece([0, 0.82], [1, 1], [1, 0], 0);
  parts.paint(mark);
  for (const o of [0.015, -0.015]) for (const s of [-1, 1]) { piece([s * 0.72, 0.36], [0, 0.6], [s * 0.72, 0.5], s * o > 0 ? o : o); piece([0, 0.46], [s * 0.72, 0.36], [0, 0.6], o); }
  parts.paint(null);
}

/** The paper of Vesperveil's lanterns: most are warm, one in five burns the colour of whoever lit it. */
export const GHOST_PAPER = ['#eda04c', '#f0b55c', '#e88a48', '#7a55e6', '#f0c07a'] as const;

/** A paper lantern, its middle at the origin of `m`, about 0.5 m high at size 1: it shines all over, from dusk to dawn. */
export function paperLantern(parts: Parts, m: ReturnType<typeof trs>, size: number, paper: string, seg: number): void {
  const s = size;
  parts.paint(paper); lathe(parts, 'candle_wax', [[0.09 * s, -0.24 * s], [0.18 * s, -0.15 * s], [0.21 * s, 0], [0.18 * s, 0.15 * s], [0.09 * s, 0.24 * s]], { segments: seg, smooth: false }, m); parts.paint(null);
  lathe(parts, 'wrought_iron', [[0.001, 0.31 * s], [0.12 * s, 0.24 * s], [0.12 * s, 0.21 * s]], { segments: seg, smooth: false }, m);
  lathe(parts, 'wrought_iron', [[0.11 * s, -0.21 * s], [0.11 * s, -0.25 * s], [0.001, -0.27 * s]], { segments: seg, smooth: false }, m);
}

/** What dries on a heat pipe: sheets that were white once, aprons, somebody's one good shirt. */
const WASHING = ['#cfc8bb', '#b9b1a6', '#d8d2c4', '#7f8f9c', '#cfc8bb', '#a4553a'] as const;

/**
 * A heat pipe of the forge town: lagged iron on a pair of tie rods, a collar at every joint, a lamp under every other one. Its warmth is free,
 * so the washing of the whole street hangs on it.
 */
function pipe(line: TownLine, set: BiomeSet, p: (t: number) => V3, len: number, dir: V3, side: V3, at: (x: number, z: number) => Tiers): void {
  const n = Math.max(3, Math.round(len / 2.6)); const metal = set.building.metal;
  const over = (v: V3, dy: number): V3 => [v[0], v[1] + dy, v[2]];
  for (let k = 0; k < n; k++) {
    const u = p(k / n); const v = p((k + 1) / n); const tp = at((u[0] + v[0]) / 2, (u[2] + v[2]) / 2);
    for (const [i, parts] of [tp[0], tp[1]].entries()) {
      const seg = i === 0 ? 8 : 5;
      parts.paint(k % 2 === 0 ? '#6b5c50' : '#5a4c43'); limb(parts, 'plaster', [u, v], 0.14, 0.14, seg); parts.paint(null);
      const j: V3 = [u[0] + dir[0] * 0.09, u[1], u[2] + dir[2] * 0.09];
      limb(parts, metal, [[u[0] - dir[0] * 0.09, u[1], u[2] - dir[2] * 0.09], j], 0.21, 0.21, seg);
      // the rods it hangs from: up from the joint, tight over the span
      if (k > 0) beam(parts, metal, over(u, 0.2), over(u, 0.62), 0.05, 0.05, 0.01);
    }
    if (k % 2 === 1 && (k + 1) / n < line.high) hangingLantern([tp[0], tp[1]], set, v[0], v[1] - 0.72, v[2], v[1] - 0.18);
  }
  const [a, b] = [p(0), p(1)];
  const tp = at((a[0] + b[0]) / 2, (a[2] + b[2]) / 2);
  for (const parts of [tp[0], tp[1]]) for (const f of [1, -1]) strip(parts, 'lantern_metal', over(a, 0.62), over(b, 0.62), 0.05, [side[0] * f, 0, side[2] * f]);
  // into the wall it warms, through a plate
  const w: V3 = [b[0] + dir[0] * 0.5, b[1], b[2] + dir[2] * 0.5];
  for (const parts of [at(b[0], b[2])[0], at(b[0], b[2])[1]]) { parts.paint('#5a4c43'); limb(parts, 'plaster', [b, w], 0.14, 0.14, 6); parts.paint(null); limb(parts, metal, [[b[0] + dir[0] * 0.26, b[1], b[2] + dir[2] * 0.26], [b[0] + dir[0] * 0.38, b[1], b[2] + dir[2] * 0.38]], 0.34, 0.34, 8); }
  // the washing, in twos and threes between the joints
  const m = Math.floor((len - 3) / 0.92);
  for (let k = 0; k < m; k++) {
    if (hash2(Math.floor(k / 3), line.seed, 41) < 0.5) continue;
    const f = (1.6 + (k + 0.5) * 0.92) / len; if (f > line.free) break;
    const c = p(f); const t = at(c[0], c[2]); const r = hash2(k, line.seed, 43);
    for (const parts of [t[0], t[1]]) {
      const w2 = r < 0.6 ? 0.4 : 0.25; const h = r < 0.6 ? 0.85 + r * 0.25 : 0.62;
      hang(parts, WASHING[Math.floor(r * 47) % WASHING.length]!, [c[0], c[1] - 0.15, c[2]], dir, side, (r - 0.5) * 0.3, w2, h);
    }
  }
}

/** The ore of Marrowdig: amber in the rock, not a lamp. */
export const ORE = '#45280a';

/** A swallow of cloth from the cord down to a point, seen from both sides. */
function pennant(tiers: readonly Parts[], cloth: SurfaceId, hex: string, c: V3, dir: V3, side: V3, sway: number): void {
  const w = 0.21; const h = 0.58;
  const A: V3 = [c[0] - dir[0] * w, c[1], c[2] - dir[2] * w]; const B: V3 = [c[0] + dir[0] * w, c[1], c[2] + dir[2] * w];
  const T: V3 = [c[0] + side[0] * sway * h + dir[0] * sway * 0.12, c[1] - h, c[2] + side[2] * sway * h + dir[2] * sway * 0.12];
  for (const parts of tiers) {
    parts.paint(hex);
    parts.tri(cloth, [...T, ...B, ...A], side, [0.5, 0.2, 0.75, 0.75, 0.25, 0.75]);
    parts.tri(cloth, [...T, ...A, ...B], [-side[0], 0, -side[2]], [0.5, 0.2, 0.25, 0.75, 0.75, 0.75]);
    parts.paint(null);
  }
}

/** A prayer flag, its cord edge at `c`. The wind takes its hem (uv.y up = free, `materials/wind.ts`). */
function flag(parts: Parts, hex: string, c: V3, dir: V3, side: V3, sway: number): void {
  hang(parts, hex, c, dir, side, sway, 0.2, 0.5);
}

/** Cloth `2w` wide and `h` long over the line at `c`, both sides of it one skin: the wind takes its hem. */
function hang(parts: Parts, hex: string, c: V3, dir: V3, side: V3, sway: number, w: number, h: number, surface: SurfaceId = 'prayer_silk'): void {
  const [u0, u1, v0, v1] = CLOTH_CUT[surface]!;
  const at = (s: number, d: number): V3 => [c[0] + dir[0] * w * s + side[0] * sway * d, c[1] - h * d, c[2] + dir[2] * w * s + side[2] * sway * d];
  const [A, B, C, D] = [at(-1, 0), at(1, 0), at(1, 1), at(-1, 1)];
  parts.paint(hex);
  parts.tri(surface, [...D, ...C, ...B], side, [u0, v1, u1, v1, u1, v0]);
  parts.tri(surface, [...D, ...B, ...A], side, [u0, v1, u1, v0, u0, v0]);
  parts.paint(null);
}

// ---- boats -----------------------------------------------------------------------------------------------------------

/** A skin over ribs: quads between neighbouring sections, out or in. */
function skin(parts: Parts, surface: SurfaceId, ribs: readonly (readonly V3[])[], inside: boolean, m: ReturnType<typeof trs>, rows: readonly [number, number]): void {
  const pos: number[] = [];
  const e = m.elements;
  const w = (v: V3): V3 => [e[0]! * v[0] + e[4]! * v[1] + e[8]! * v[2] + e[12]!, e[1]! * v[0] + e[5]! * v[1] + e[9]! * v[2] + e[13]!, e[2]! * v[0] + e[6]! * v[1] + e[10]! * v[2] + e[14]!];
  const face = (a: V3, b: V3, c: V3, uv: readonly number[]): void => {
    pos.length = 0; pos.push(...a, ...b, ...c);
    const nx = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]); const ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]); const nz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    const l = Math.hypot(nx, ny, nz); if (l < 1e-9) return;
    parts.tri(surface, pos, [nx / l, ny / l, nz / l], uv);
  };
  for (let i = 0; i + 1 < ribs.length; i++) for (let k = rows[0]; k < rows[1]; k++) {
    const a = w(ribs[i]![k]!); const b = w(ribs[i + 1]![k]!); const c = w(ribs[i + 1]![k + 1]!); const d = w(ribs[i]![k + 1]!);
    const u = i * 0.5; const v = k * 0.3;
    if (!inside) { face(a, b, c, [v, u, v, u + 0.5, v + 0.3, u + 0.5]); face(a, c, d, [v, u, v + 0.3, u + 0.5, v + 0.3, u]); }
    else { face(a, c, b, [v, u, v + 0.3, u + 0.5, v, u + 0.5]); face(a, d, c, [v, u, v + 0.3, u, v + 0.3, u + 0.5]); }
  }
}

export interface BoatLook { readonly len: number; readonly hull: string; readonly strake: string; readonly sail: string | null; readonly mast: boolean }

/** A clinker boat along local x, its waterline at y = 0: painted hull and top strake, thwarts, a mast and its sail. */
export function buildBoat(tiers: readonly Parts[], set: BiomeSet, b: BoatLook, m: ReturnType<typeof trs>): void {
  const st = set.props; const L = b.len; const B = L * 0.17; const D = L * 0.12;
  for (const [t, parts] of tiers.entries()) {
    const N = t === 0 ? 10 : 6;
    const rib = (i: number, inset: number): V3[] => {
      const u = i / N; const x = (u - 0.5) * L;
      const f = Math.pow(Math.max(0, Math.sin(Math.PI * (0.1 + 0.9 * u))), 0.62);    // a stern, and a bow at u = 1
      const w = Math.max(0.02, B * f - inset); const sheer = D * (1 + 1.1 * Math.pow(Math.abs(u - 0.42) * 1.7, 2.4));
      const keel = -D * 0.75 * (1 - Math.pow(Math.max(0, u - 0.62) / 0.38, 2.2)) + inset;
      return [[x, sheer, -w], [x, sheer * 0.45, -w * 0.93], [x, keel * 0.35, -w * 0.62], [x, keel, 0], [x, keel * 0.35, w * 0.62], [x, sheer * 0.45, w * 0.93], [x, sheer, w]];
    };
    const out = Array.from({ length: N + 1 }, (_, i) => rib(i, 0)); const inn = Array.from({ length: N + 1 }, (_, i) => rib(i, 0.07));
    parts.paint(b.hull); skin(parts, st.wood, out, false, m, [1, 5]);
    parts.paint(b.strake); skin(parts, st.wood, out, false, m, [0, 1]); skin(parts, st.wood, out, false, m, [5, 6]);
    parts.paint(null); skin(parts, st.wood, inn, true, m, [0, 6]);
    for (let i = 0; i < N; i++) for (const k of [0, 6]) beam(parts, 'driftwood', out[i]![k]!, out[i + 1]![k]!, 0.09, 0.07, 0.012, [0, 1, 0], m);
    // the transom, the thwarts
    parts.paint(b.strake); box(parts, st.wood, -L / 2, -D * 0.4, 0, 0.07, D * 1.75, B * 1.05, 0, 0.02, m); parts.paint(null);
    if (t === 0) for (const u of [0.24, 0.46, 0.66]) box(parts, st.wood, (u - 0.5) * L, D * 0.55, 0, 0.26, 0.05, B * 1.8 * Math.pow(Math.sin(Math.PI * (0.1 + 0.9 * u)), 0.62), 0, 0.01, m);
    if (!b.mast) { if (t === 0) for (const s of [-1, 1]) beam(parts, 'driftwood', [-L * 0.3, D * 0.95, s * B * 0.4], [L * 0.28, D * 1.02, s * B * 0.3], 0.07, 0.05, 0.01, [0, 1, 0], m); continue; }
    const mx = L * 0.12; const H = L * 1.02;
    beam(parts, 'driftwood', [mx, 0, 0], [mx, H, 0], 0.12, 0.12, 0.02, [1, 0, 0], m);
    beam(parts, 'driftwood', [mx, D * 2.1, 0], [-L * 0.46, D * 2.3, 0], 0.09, 0.09, 0.015, [0, 1, 0], m);
    if (b.sail === null) {
      // furled on its boom
      parts.paint('#e6dcc6'); lathe(parts, st.cloth, [[0.03, 0], [0.13, 0.2], [0.15, L * 0.28], [0.1, L * 0.5], [0.02, L * 0.54]], { segments: 6, uvScale: 0.1, uvOffset: [0.3, 0.3] }, m.clone().multiply(trs(mx - 0.05, D * 2.3, 0)).multiply(trs(0, 0, 0).makeRotationZ(Math.PI / 2)));
      parts.paint(null);
      continue;
    }
    // a gaff sail, a little belly in it, and a jib
    const belly = L * 0.07;
    const q = (x: number, y: number, z: number): V3 => { const e = m.elements; return [e[0]! * x + e[4]! * y + e[8]! * z + e[12]!, e[1]! * x + e[5]! * y + e[9]! * z + e[13]!, e[2]! * x + e[6]! * y + e[10]! * z + e[14]!]; };
    const sheet = (a: V3, c: V3, d: V3, uv: readonly number[]): void => {
      const nx = (c[1] - a[1]) * (d[2] - a[2]) - (c[2] - a[2]) * (d[1] - a[1]); const ny = (c[2] - a[2]) * (d[0] - a[0]) - (c[0] - a[0]) * (d[2] - a[2]); const nz = (c[0] - a[0]) * (d[1] - a[1]) - (c[1] - a[1]) * (d[0] - a[0]);
      const l = Math.hypot(nx, ny, nz) || 1;
      parts.tri(st.cloth, [...a, ...c, ...d], [nx / l, ny / l, nz / l], uv);
      parts.tri(st.cloth, [...a, ...d, ...c], [-nx / l, -ny / l, -nz / l], [uv[0]!, uv[1]!, uv[4]!, uv[5]!, uv[2]!, uv[3]!]);
    };
    parts.paint(b.sail);
    const tack = q(mx - 0.08, D * 2.35, 0); const clew = q(-L * 0.45, D * 2.55, 0); const throat = q(mx - 0.08, H * 0.72, 0); const peak = q(-L * 0.2, H * 0.98, 0); const mid = q(-L * 0.16, H * 0.5, belly);
    sheet(tack, mid, clew, [0.8, 0.15, 0.5, 0.45, 0.2, 0.15]); sheet(clew, mid, peak, [0.2, 0.15, 0.5, 0.45, 0.35, 0.8]); sheet(peak, mid, throat, [0.35, 0.8, 0.5, 0.45, 0.8, 0.7]); sheet(throat, mid, tack, [0.8, 0.7, 0.5, 0.45, 0.8, 0.15]);
    sheet(q(mx + 0.08, H * 0.86, 0), q(L * 0.5, D * 2, 0), q(mx + 0.2, D * 2.4, belly * 0.6), [0.5, 0.8, 0.75, 0.2, 0.3, 0.2]);
    parts.paint(null);
  }
}

/** A float on a line, a harbour's own colours: painted halves and a ring. */
export function buoy(parts: Parts, set: BiomeSet, hex: string, x: number, y: number, z: number, r: number, segments: number): void {
  const m = trs(x, y, z);
  parts.paint(hex); lathe(parts, set.props.wood, [[0.001, -r * 1.5], [r * 0.8, -r * 0.7], [r, 0]], { segments, smooth: true }, m);
  parts.paint('#efe7d6'); lathe(parts, set.props.wood, [[r, 0], [r * 0.85, r * 0.6], [0.02, r * 1.3]], { segments, smooth: true }, m);
  parts.paint(null);
  strip(parts, 'rope', [x, y + r * 1.2, z], [x, y + r * 1.2 + 0.5, z], 0.03, [0, 0, 1]);
}

/** The boats of Saltmourn's harbour: moored by its piers (0 = local x to world x), then those out at sea. All on water nobody walks. */
export const HARBOUR: readonly { readonly x: number; readonly z: number; readonly yaw: number; readonly look: BoatLook }[] = Object.freeze([
  { x: -1.1, z: 60.2, yaw: 1.62, look: { len: 6, hull: '#e9e0cc', strake: '#b23a2c', sail: null, mast: true } },
  { x: -7.6, z: 57.6, yaw: -1.45, look: { len: 4.2, hull: '#2f6f9c', strake: '#efe7d6', sail: null, mast: false } },
  { x: 4.6, z: 60.4, yaw: 0.5, look: { len: 4.4, hull: '#3c8f86', strake: '#e2a63a', sail: null, mast: false } },
  { x: -14, z: 62.5, yaw: 2.75, look: { len: 7, hull: '#7f3a34', strake: '#efe7d6', sail: '#b5563c', mast: true } },
  { x: 20.4, z: 65.4, yaw: 1.5, look: { len: 6.4, hull: '#24576d', strake: '#e2a63a', sail: null, mast: true } },
  { x: 13, z: 71, yaw: 0.2, look: { len: 7.5, hull: '#e9e0cc', strake: '#2f6f9c', sail: '#ece2cc', mast: true } },
  { x: -33, z: 72, yaw: 2.9, look: { len: 9, hull: '#b23a2c', strake: '#efe7d6', sail: '#ece2cc', mast: true } },
  { x: 41, z: 73, yaw: -0.3, look: { len: 9, hull: '#2f6f9c', strake: '#efe7d6', sail: '#c56a45', mast: true } },
  { x: -57, z: 68, yaw: 0.4, look: { len: 8, hull: '#e9e0cc', strake: '#3c8f86', sail: '#ece2cc', mast: true } },
]);

// ---- the horizon -----------------------------------------------------------------------------------------------------

/** How a mountain is dressed: snow on marble (none), or a fire mountain, cut off at its crater, with lava in its gullies, or bare rock the colour of the evening or of ore. */
export type PeakLook = 'fire' | 'dusk' | 'iron';

/** What stands past the edge of a town's land. Positions are world metres, outside the walkable square (|x| or |z| > 66). */
export type HorizonPiece =
  | { readonly kind: 'peak'; readonly x: number; readonly z: number; readonly r: number; readonly h: number; readonly look?: PeakLook }
  /** A quarter of the capital: `n` houses in terraces round (x, z), looking at the square; `tall` = a dome or a tower stands among them. */
  | { readonly kind: 'quarter'; readonly x: number; readonly z: number; readonly w: number; readonly d: number; readonly n: number; readonly tall: 'dome' | 'tower' | null }
  /** A watch-tower in the hills, its fire lit. */
  | { readonly kind: 'watch'; readonly x: number; readonly z: number; readonly h: number }
  /** The Umbral Observatory on its crag, a mile off: a drum, a dome, the slit of the lens room with its light on. */
  | { readonly kind: 'dome'; readonly x: number; readonly z: number; readonly r: number; readonly h: number }
  /** A line of lattice pylons, wires between them. */
  | { readonly kind: 'pylons'; readonly at: readonly (readonly [number, number])[]; readonly h: number; readonly x: number; readonly z: number }
  /** The ribs of something that died here before there were people: `n` pairs along `yaw`, the tallest `h`; a skull at the head end. */
  | { readonly kind: 'bones'; readonly x: number; readonly z: number; readonly yaw: number; readonly n: number; readonly step: number; readonly w: number; readonly h: number; readonly skull: boolean };

export const HORIZON: Readonly<Record<string, readonly HorizonPiece[]>> = Object.freeze({
  skyrend: [
    { kind: 'peak', x: -78, z: -128, r: 46, h: 66 }, { kind: 'peak', x: -28, z: -138, r: 40, h: 50 }, { kind: 'peak', x: -132, z: -82, r: 44, h: 54 },
    { kind: 'peak', x: 34, z: -136, r: 44, h: 60 }, { kind: 'peak', x: 104, z: -112, r: 42, h: 46 }, { kind: 'peak', x: 138, z: -38, r: 40, h: 56 },
    { kind: 'peak', x: 136, z: 52, r: 44, h: 48 }, { kind: 'peak', x: -138, z: 10, r: 38, h: 44 },
    { kind: 'peak', x: -46, z: 138, r: 42, h: 58 }, { kind: 'peak', x: 26, z: 142, r: 40, h: 48 },
  ],
  stormrook: [
    { kind: 'pylons', x: 0, z: -84, h: 24, at: [[-104, -66], [-62, -84], [-18, -88], [26, -84], [66, -78], [104, -62]] },
    { kind: 'pylons', x: 84, z: 30, h: 22, at: [[84, -34], [88, 6], [84, 46], [72, 86]] },
  ],
  // the mountain the Emberlitt burns on, and two that went out
  cinderhold: [
    { kind: 'peak', x: -52, z: -142, r: 58, h: 62, look: 'fire' }, { kind: 'peak', x: 66, z: -134, r: 40, h: 34, look: 'fire' }, { kind: 'peak', x: -142, z: 62, r: 44, h: 40, look: 'fire' },
  ],
  // the city goes on: its quarters climb the hills all round, but for the two roads out
  solenne: [
    { kind: 'quarter', x: 52, z: -88, w: 40, d: 26, n: 16, tall: 'dome' }, { kind: 'quarter', x: 92, z: -66, w: 34, d: 34, n: 15, tall: 'tower' }, { kind: 'quarter', x: 96, z: -20, w: 30, d: 40, n: 15, tall: null },
    { kind: 'quarter', x: 94, z: 26, w: 32, d: 40, n: 15, tall: 'dome' }, { kind: 'quarter', x: 82, z: 80, w: 36, d: 32, n: 14, tall: 'tower' }, { kind: 'quarter', x: 34, z: 94, w: 42, d: 26, n: 15, tall: null },
    { kind: 'quarter', x: -14, z: 96, w: 42, d: 26, n: 15, tall: 'dome' }, { kind: 'quarter', x: -62, z: 88, w: 40, d: 30, n: 14, tall: null }, { kind: 'quarter', x: -94, z: 50, w: 32, d: 36, n: 13, tall: 'tower' },
    { kind: 'quarter', x: -52, z: -88, w: 40, d: 26, n: 15, tall: 'tower' }, { kind: 'quarter', x: -92, z: -56, w: 34, d: 38, n: 14, tall: 'dome' },
  ],
  // the hills the ore came out of, and the watch on them
  forgewall: [
    { kind: 'peak', x: -76, z: -136, r: 52, h: 42, look: 'iron' }, { kind: 'peak', x: 58, z: -146, r: 56, h: 50, look: 'iron' }, { kind: 'peak', x: 146, z: -52, r: 46, h: 36, look: 'iron' }, { kind: 'peak', x: -146, z: 48, r: 48, h: 38, look: 'iron' },
    { kind: 'watch', x: -92, z: -84, h: 17 }, { kind: 'watch', x: 90, z: -90, h: 19 }, { kind: 'watch', x: 96, z: 74, h: 16 },
  ],
  // "every window facing east": what Nyx Hollow looks at, and the hills it stands among
  vesperveil: [
    { kind: 'dome', x: 112, z: -44, r: 15, h: 34 }, { kind: 'peak', x: 134, z: 34, r: 46, h: 40, look: 'dusk' }, { kind: 'peak', x: 74, z: -140, r: 48, h: 44, look: 'dusk' }, { kind: 'peak', x: -58, z: 142, r: 50, h: 38, look: 'dusk' },
  ],
  marrowdig: [
    { kind: 'bones', x: -25, z: -90, yaw: 0, n: 10, step: 7, w: 12, h: 22, skull: true },
    // the gates of the east and the west road go through two ribs each
    { kind: 'bones', x: 68, z: 0, yaw: 0, n: 2, step: 3.2, w: 5.6, h: 8.5, skull: false },
    { kind: 'bones', x: -68, z: 0, yaw: 0, n: 2, step: 3.2, w: 5.6, h: 8.5, skull: false },
  ],
});

/**
 * A mountain: ridged rock with snow on its shoulders, coarse (nobody comes nearer than 60 m). Painted marble, not the ground's own
 * rock and snow: those are sampled along three axes, and a peak fills a good part of the sky (2 ms a frame at `low`).
 */
function peak(tiers: readonly Parts[], q: Extract<HorizonPiece, { kind: 'peak' }>, y: number, seed: number): void {
  const seg = 18; const rows = 9; const fire = q.look === 'fire'; const cut = fire ? 0.8 : 1;
  // ridges: |sin| of the angle, their feet wider than their tops
  const at = (i: number, j: number): V3 => {
    const a = (i / seg) * Math.PI * 2; const f = (j / rows) * cut;
    const ridge = 0.72 + 0.5 * Math.abs(Math.sin(a * 2.5 + seed + f * 0.7)) + 0.22 * valueNoise(Math.cos(a) * 2 + seed, Math.sin(a) * 2 + f * 3, 7 + seed);
    const r = q.r * Math.pow(1 - f, 1.25) * (f > 0.98 ? 0 : ridge);
    const h = q.h * f * (1 + (f < 1 ? 0.07 * valueNoise(i * 0.9, j * 0.8, 11 + seed) : 0));
    return [q.x + Math.cos(a) * r, y - 6 + h, q.z + Math.sin(a) * r];
  };
  for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) {
    const a = at(i, j); const b = at((i + 1) % seg, j); const c = at((i + 1) % seg, j + 1); const d = at(i, j + 1);
    for (const [p0, p1, p2] of [[a, d, b], [b, d, c]] as const) {
      const nx = (p1[1] - p0[1]) * (p2[2] - p0[2]) - (p1[2] - p0[2]) * (p2[1] - p0[1]); const ny = (p1[2] - p0[2]) * (p2[0] - p0[0]) - (p1[0] - p0[0]) * (p2[2] - p0[2]); const nz = (p1[0] - p0[0]) * (p2[1] - p0[1]) - (p1[1] - p0[1]) * (p2[0] - p0[0]);
      const l = Math.hypot(nx, ny, nz); if (l < 1e-6) continue;
      const up = ny / l; const high = (p0[1] + p1[1] + p2[1]) / 3 - y;
      const uv = [p0[0] * 0.2, p0[1] * 0.2, p1[0] * 0.2, p1[1] * 0.2, p2[0] * 0.2, p2[1] * 0.2]; const nm = [nx / l, up, nz / l];
      if (fire) {
        // two gullies run red from the crater's lip, broken where the crust has closed over them; the rest is old lava
        const run = (i === FIRE_GULLY[0] || i === FIRE_GULLY[1]) && j >= 4 && hash2(i, j, seed + 3) < 0.35 + j * 0.08;
        const grey = 0.75 + 0.5 * hash2(i * 2, j * 3, seed + 17) + 0.35 * (j / rows);
        for (const t of tiers) t.paint(run ? '#a03c02' : shade('#3f322e', grey)).tri(run ? 'lava_glow' : 'plaster', [...p0, ...p1, ...p2], nm, uv).paint(null);
        continue;
      }
      if (q.look !== undefined) {
        const k = 0.8 + 0.35 * hash2(i * 2, j * 3, seed + 23) + 0.3 * up;
        for (const t of tiers) t.paint(shade(q.look === 'dusk' ? '#575268' : '#5b6068', k)).tri('plaster', [...p0, ...p1, ...p2], nm, uv).paint(null);
        continue;
      }
      const snow = high > q.h * 0.72 || up > 0.62 - (high / q.h) * 0.25;
      for (const t of tiers) t.paint(snow ? '#dfe5ec' : '#8a94a4').tri('sky_marble', [...p0, ...p1, ...p2], nm, uv).paint(null);
    }
  }
}

/** Which two of a fire mountain's eighteen gullies carry lava: those that look south, at the town. */
const FIRE_GULLY = [3, 6] as const;

/** `hex` made `k` times as bright. */
export function shade(hex: string, k: number): string {
  const n = Number.parseInt(hex.slice(1), 16);
  return `#${[16, 8, 0].map((s) => Math.min(255, Math.round(((n >> s) & 255) * k)).toString(16).padStart(2, '0')).join('')}`;
}

/** A tapering, bending limb of bone through `pts`, `r0` thick at its foot and `r1` at its tip. */
export function limb(parts: Parts, surface: SurfaceId, pts: readonly V3[], r0: number, r1: number, seg: number): void {
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i]!; const b = pts[i + 1]!;
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; const l = Math.hypot(d[0]!, d[1]!, d[2]!);
    if (l < 1e-4) continue;
    const m = trs(0, 0, 0); const y = [d[0]! / l, d[1]! / l, d[2]! / l];
    const h = Math.abs(y[1]!) > 0.92 ? [1, 0, 0] : [0, 1, 0];
    const x = [h[1]! * y[2]! - h[2]! * y[1]!, h[2]! * y[0]! - h[0]! * y[2]!, h[0]! * y[1]! - h[1]! * y[0]!]; const xl = Math.hypot(x[0]!, x[1]!, x[2]!); for (let k = 0; k < 3; k++) x[k]! /= xl;
    const z = [x[1]! * y[2]! - x[2]! * y[1]!, x[2]! * y[0]! - x[0]! * y[2]!, x[0]! * y[1]! - x[1]! * y[0]!];
    m.set(x[0]!, y[0]!, z[0]!, a[0], x[1]!, y[1]!, z[1]!, a[1], x[2]!, y[2]!, z[2]!, a[2], 0, 0, 0, 1);
    const R = (t: number): number => r0 + (r1 - r0) * t;
    lathe(parts, surface, [[R(i / (pts.length - 1)), -0.02 * l], [R((i + 1) / (pts.length - 1)), l * 1.02]], { segments: seg, smooth: true, uvScale: 0.2 }, m);
  }
}

/** Giant ribs, their spine and a skull that looks at the town (see `HorizonPiece`), local x along the spine. */
function* bones(tiers: Tiers, q: Extract<HorizonPiece, { kind: 'bones' }>, ground: (x: number, z: number) => number, seed: number): Steps<void> {
  const c = Math.cos(q.yaw); const s = Math.sin(q.yaw);
  const w = (lx: number, y: number, lz: number): V3 => [q.x + c * lx + s * lz, y, q.z - s * lx + c * lz];
  const B: SurfaceId = 'plaster';      // painted: the chalk of the square is a ground surface, three samples for one, and shows its flags
  const long = q.n > 2;
  const base = Math.min(...[-1, 0, 1].flatMap((i) => [-1, 1].map((k) => { const p = w((i * (q.n - 1) * q.step) / 2, 0, k * q.w); return ground(p[0], p[2]); })));
  const size = (i: number): number => (long ? 0.55 + 0.45 * Math.sin(Math.PI * (0.18 + 0.72 * (i / (q.n - 1)))) : 1);   // the chest is widest
  for (const [t, parts] of tiers.entries()) {
    const seg = t === 0 ? 9 : t === 1 ? 7 : 5; const n = t === 0 ? 11 : t === 1 ? 8 : 6;
    parts.paint('#d9cfb8');
    for (let i = 0; i < q.n; i++) {
      const lx = (i - (q.n - 1) / 2) * q.step; const H = q.h * size(i); const W = q.w * size(i); const thick = q.h * 0.045;
      for (const side of [-1, 1]) {
        const end = long && hash2(i, side, seed + 5) < 0.22 ? 0.55 : 1;      // here and there one has snapped
        const pts: V3[] = [];
        for (let k = 0; k <= n; k++) {
          const u = 1 - (k / n) * end;                                        // from the spine down to its tip in the sand
          const a = (u * Math.PI) / 2;
          pts.push(w(lx - Math.sin((1 - u) * 1.6) * q.step * 0.3, base - 1.2 + (H + 1.2) * Math.pow(Math.sin(a), 0.86), side * W * Math.pow(Math.cos(a), 0.62)));
        }
        limb(parts, B, pts, thick, thick * (end < 1 ? 0.75 : 0.5), seg);
      }
      if (!long) { limb(parts, B, [w(lx - thick, base + H + thick * 0.2, 0), w(lx + thick, base + H + thick * 0.2, 0)], thick * 1.5, thick * 1.5, seg); continue; }
      // two knuckles of the spine to a rib, a blade standing on each
      for (const h of i + 1 < q.n ? [0, 0.5] : [0]) {
        const y = base + q.h * (size(i) + (size(Math.min(i + 1, q.n - 1)) - size(i)) * h); const x = lx + h * q.step;
        lathe(parts, B, [[0.001, -q.step * 0.27], [thick * 1.25, -q.step * 0.23], [thick * 0.95, 0], [thick * 1.25, q.step * 0.23], [0.001, q.step * 0.27]], { segments: seg, smooth: true, uvScale: 0.2 }, trs(...w(x, y, 0), q.yaw).multiply(trs(0, 0, 0).makeRotationZ(Math.PI / 2)));
        limb(parts, B, [w(x, y, 0), w(x - 0.5, y + thick * 2.6, 0)], thick * 0.7, thick * 0.12, 5);
      }
    }
    yield 'townscape:horizon';
    if (!q.skull) { parts.paint(null); continue; }
    // at the head of the spine, chin in the sand, turned to the square: a brow, two holes that were eyes, horns
    const K = q.h * 0.36; const [sx, , sz] = w(((q.n - 1) / 2) * q.step + K * 2.1, 0, K * 1.3);
    const m = trs(sx, ground(sx, sz) - K * 0.12, sz, Math.atan2(-sx, -sz));
    const lump = (surface: SurfaceId, x: number, y: number, z: number, rx: number, ry: number, rz: number, g = seg + 3): void => {
      const prof: [number, number][] = []; const k = t === 0 ? 8 : 6; for (let j = 0; j <= k; j++) { const a = -Math.PI / 2 + (j / k) * Math.PI; prof.push([Math.max(0.001, Math.cos(a)), Math.sin(a)]); }
      lathe(parts, surface, prof, { segments: g, smooth: true, uvScale: 0.6 }, m.clone().multiply(trsEuler(x * K, y * K, z * K, 0, 0, 0, rx * K, ry * K, rz * K)));
    };
    const e = m.elements; const at = (x: number, y: number, z: number): V3 => [e[0]! * x * K + e[8]! * z * K + e[12]!, e[13]! + y * K, e[2]! * x * K + e[10]! * z * K + e[14]!];
    lump(B, 0, 1.1, -0.1, 1.05, 0.9, 1.15); lump(B, 0, 0.62, 0.95, 0.6, 0.5, 0.95); lump(B, 0, 0.12, 0.7, 0.66, 0.24, 1.0);
    for (const h of [-1, 1]) {
      parts.paint(null); lump('lantern_metal', h * 0.5, 1.12, 0.78, 0.3, 0.25, 0.3, seg); lump('lantern_metal', h * 0.17, 0.78, 1.74, 0.1, 0.14, 0.14, 6); parts.paint('#d9cfb8'); lump(B, h * 0.78, 0.62, 0.55, 0.26, 0.24, 0.5, seg);
      limb(parts, B, [at(h * 0.12, 1.32, 1.12), at(h * 0.5, 1.5, 1.05), at(h * 0.92, 1.3, 0.6)], K * 0.14, K * 0.09, seg);
      limb(parts, B, [at(h * 0.72, 1.55, 0), at(h * 1.35, 1.85, -0.1), at(h * 1.85, 2.4, 0.05), at(h * 1.95, 3.05, 0.4), at(h * 1.62, 3.6, 0.85)], K * 0.3, K * 0.03, seg);
      if (t < 2) for (let k = 0; k < 5; k++) limb(parts, B, [at(h * (0.12 + k * 0.105), 0.42, 1.82 - k * k * 0.055), at(h * (0.12 + k * 0.1), 0.06 + k * 0.03, 1.86 - k * k * 0.055)], K * 0.075, K * 0.008, 5);
    }
    parts.paint(null);
  }
}

/** The walls and roofs of the capital from afar. */
const CITY_WALLS = ['#ecdcb9', '#e2c3ab', '#ece4d2', '#c9d2d6', '#e6d19c', '#dcd0bb'] as const;
const CITY_ROOFS = ['#3a679f', '#b05a3e', '#35608f', '#bc6847', '#416f9e'] as const;

/** A quarter of the capital from afar (see `HorizonPiece`): houses as a box and a gable with lit windows toward the square, on terraces, one great building among them. */
function* quarter(tiers: Tiers, q: Extract<HorizonPiece, { kind: 'quarter' }>, ground: (x: number, z: number) => number, seed: number): Steps<void> {
  const W: SurfaceId = 'plaster'; const cols = Math.max(2, Math.round(Math.sqrt((q.n * q.w) / q.d))); const rows = Math.ceil(q.n / cols);
  for (let i = 0; i < q.n; i++) {
    const c = i % cols; const r = Math.floor(i / cols); const h1 = hash2(i, seed, 71); const h2 = hash2(i, seed, 73); const h3 = hash2(i, seed, 79);
    const x = q.x + ((c + 0.5 + (h1 - 0.5) * 0.5) / cols - 0.5) * q.w; const z = q.z + ((r + 0.5 + (h2 - 0.5) * 0.5) / rows - 0.5) * q.d;
    if (Math.max(Math.abs(x), Math.abs(z)) < 70) continue;                     // never on ground somebody walks
    const yaw = Math.atan2(-x, -z) + (h3 - 0.5) * 0.5; const big = q.tall !== null && i === Math.floor(q.n / 2);
    const w = big ? 11 : 6 + h1 * 4.5; const d = big ? 11 : 6 + h2 * 3;
    // on a slope a house stands by its lowest corner, dug in at the back: by its middle it hung in the air toward the town
    let y = Infinity; const [cy, sy] = [Math.cos(yaw), Math.sin(yaw)]; for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) { const [u, v] = [(a * w) / 2, (b * d) / 2]; y = Math.min(y, ground(x + cy * u + sy * v, z - sy * u + cy * v)); }
    y += 0.6; const m = trs(x, y, z, yaw);
    const h = big ? 11 : 5.5 + h3 * 7; const wall = CITY_WALLS[Math.floor(h2 * 29) % CITY_WALLS.length]!; const roof = CITY_ROOFS[Math.floor(h3 * 31) % CITY_ROOFS.length]!;
    const e = m.elements; const P = (px: number, py: number, pz: number): V3 => [e[0]! * px + e[8]! * pz + e[12]!, e[13]! + py, e[2]! * px + e[10]! * pz + e[14]!]; const N = (nx: number, ny: number, nz: number): V3 => [e[0]! * nx + e[8]! * nz, ny, e[2]! * nx + e[10]! * nz];
    const rise = big ? 0 : (d / 2 + 0.4) * 0.7;
    for (const parts of tiers) {
      const quad = (s: SurfaceId, a: V3, b: V3, f: V3, g: V3, n: V3, uv: readonly number[] = [0, 0, 1, 0, 1, 1, 0, 1]): void => { parts.tri(s, [...a, ...b, ...f], n, [uv[0]!, uv[1]!, uv[2]!, uv[3]!, uv[4]!, uv[5]!]); parts.tri(s, [...a, ...f, ...g], n, [uv[0]!, uv[1]!, uv[4]!, uv[5]!, uv[6]!, uv[7]!]); };
      const [hw, hd] = [w / 2, d / 2];
      parts.paint(wall);
      quad(W, P(-hw, -5, hd), P(hw, -5, hd), P(hw, h, hd), P(-hw, h, hd), N(0, 0, 1)); quad(W, P(hw, -5, hd), P(hw, -5, -hd), P(hw, h, -hd), P(hw, h, hd), N(1, 0, 0)); quad(W, P(-hw, -5, -hd), P(-hw, -5, hd), P(-hw, h, hd), P(-hw, h, -hd), N(-1, 0, 0));
      if (!big) { parts.tri(W, [...P(hw, h, hd), ...P(hw, h, -hd), ...P(hw, h + hd * 0.7, 0)], N(1, 0, 0), [0, 0, 1, 0, 0.5, 1]); parts.tri(W, [...P(-hw, h, -hd), ...P(-hw, h, hd), ...P(-hw, h + hd * 0.7, 0)], N(-1, 0, 0), [0, 0, 1, 0, 0.5, 1]); }
      parts.paint(roof);
      if (!big) { const o = 0.4; const nr = [0, 0.82, 0.573] as const; quad(W, P(-hw - o, h - 0.28, hd + o), P(hw + o, h - 0.28, hd + o), P(hw + o, h - 0.28 + rise, 0), P(-hw - o, h - 0.28 + rise, 0), N(...nr)); quad(W, P(hw + o, h - 0.28, -hd - o), P(-hw - o, h - 0.28, -hd - o), P(-hw - o, h - 0.28 + rise, 0), P(hw + o, h - 0.28 + rise, 0), N(0, 0.82, -0.573)); }
      else {
        parts.paint('#f4ecda'); box(parts, W, 0, h - 0.4, 0, w + 1.2, 1.0, d + 1.2, 0, 0.05, m);
        if (q.tall === 'dome') {
          lathe(parts, W, [[w * 0.36, h], [w * 0.36, h + 3.4], [w * 0.41, h + 3.6], [w * 0.41, h + 4.2]], { segments: 14, smooth: true }, m);
          parts.paint('#3a6ca8'); lathe(parts, W, Array.from({ length: 6 }, (_, j) => [Math.max(0.01, Math.cos((j / 5) * Math.PI / 2) * w * 0.38), h + 4.2 + Math.sin((j / 5) * Math.PI / 2) * w * 0.42] as [number, number]), { segments: 14, smooth: true }, m);
          parts.paint('#e0b45a'); lathe(parts, W, [[0.7, h + 4.1 + w * 0.42], [0.6, h + 5.6 + w * 0.42], [0.9, h + 5.8 + w * 0.42], [0.001, h + 8.4 + w * 0.42]], { segments: 6, smooth: false }, m);
        } else {
          parts.paint(wall); box(parts, W, 0, h, 0, w * 0.5, 13, d * 0.5, 0, 0.05, m); parts.paint('#f4ecda'); box(parts, W, 0, h + 13, 0, w * 0.6, 0.9, d * 0.6, 0, 0.05, m);
          parts.paint('#3a6ca8'); lathe(parts, W, [[w * 0.38, h + 13.9], [w * 0.1, h + 19.5], [0.001, h + 22]], { segments: 4, smooth: false, phase: Math.PI / 4 }, m); parts.paint('#e0b45a'); lathe(parts, W, [[0.001, h + 21.4], [0.55, h + 22.2], [0.001, h + 23.6]], { segments: 6, smooth: false }, m);
          parts.paint(null); for (const s of [0, 1]) quadWindow(quad, P, N, 0, h + 8.2 + s * 2.4, d * 0.25 + 0.06, 1.1, 1.7, seed * 31 + i, 9 + s);
        }
      }
      parts.paint(null);
      // two or three rows of windows toward the square, one end's too
      const floors = Math.max(2, Math.floor((h - 1.2) / 2.7)); const per = Math.max(2, Math.floor(w / 2.1)); let pane = 0;
      for (let f = 0; f < floors; f++) for (let k = 0; k < per; k++) quadWindow(quad, P, N, ((k + 0.5) / per - 0.5) * (w - 0.8), 1.2 + f * 2.7, hd + 0.05, 0.95, 1.5, seed * 31 + i, 1 + (pane++ % 15));
    }
    if ((i & 3) === 3) yield 'townscape:horizon';
  }
}

/** One far window: a pane that knows when its house goes to bed. */
function quadWindow(quad: (s: SurfaceId, a: V3, b: V3, f: V3, g: V3, n: V3, uv?: readonly number[]) => void, P: (x: number, y: number, z: number) => V3, N: (x: number, y: number, z: number) => V3, x: number, y: number, z: number, w: number, h: number, house: number, pane: number): void {
  const u = windowCode(house, pane); const v0 = -h / 2; const v1 = h / 2;
  quad('mist_glass', P(x - w / 2, y, z), P(x + w / 2, y, z), P(x + w / 2, y + h, z), P(x - w / 2, y + h, z), N(0, 0, 1), [u - w / 2, v0, u + w / 2, v0, u + w / 2, v1, u - w / 2, v1]);
}

/** A watch-tower from afar (see `HorizonPiece`): a shaft, a wider head, a roof of plate, fire under it. */
function watchTower(tiers: Tiers, q: Extract<HorizonPiece, { kind: 'watch' }>, y: number): void {
  const m = trs(q.x, y, q.z, Math.atan2(-q.x, -q.z)); const { h } = q;
  for (const parts of tiers) {
    parts.paint('#767a80'); lathe(parts, 'plaster', [[h * 0.2, -4], [h * 0.15, h * 0.12], [h * 0.125, h * 0.68], [h * 0.2, h * 0.76], [h * 0.2, h * 0.84]], { segments: 8, smooth: false }, m);
    parts.paint('#2a1608'); lathe(parts, 'coal_glow', [[h * 0.13, h * 0.84], [h * 0.12, h * 0.93]], { segments: 8, smooth: false }, m);
    parts.paint(null); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.39; beam(parts, 'rivet_iron', [Math.cos(a) * h * 0.18 + q.x, y + h * 0.83, Math.sin(a) * h * 0.18 + q.z], [Math.cos(a) * h * 0.18 + q.x, y + h * 0.95, Math.sin(a) * h * 0.18 + q.z], h * 0.03, h * 0.03, 0.02); }
    parts.paint('#7c2f2a'); lathe(parts, 'forge_steel_plate', [[h * 0.24, h * 0.94], [h * 0.1, h * 1.1], [0.001, h * 1.24]], { segments: 8, smooth: false }, m); parts.paint(null);
  }
}

/** The Umbral Observatory from afar (see `HorizonPiece`): a crag, its drum and dome, the lens room's light toward the town. */
function observatory(tiers: Tiers, q: Extract<HorizonPiece, { kind: 'dome' }>, y: number, seed: number): void {
  for (const parts of tiers) {
    const m = trs(q.x, y, q.z, Math.atan2(-q.x, -q.z)); const { r, h } = q;
    // the crag, flat on top, steeper on the town's side
    parts.paint('#4f4a5c'); lathe(parts, 'plaster', [[r * 2.5, -8], [r * 1.9, h * 0.22], [r * 1.45, h * 0.5], [r * 1.12, h * 0.6], [r * 1.05, h * 0.66], [0.001, h * 0.67]], { segments: 14, smooth: false, radial: (a, j) => 1 + 0.16 * Math.sin(a * 3 + j * 1.7 + seed) + 0.1 * Math.sin(a * 7 - j) }, m);
    parts.paint('#8d889b'); lathe(parts, 'plaster', [[r * 0.72, h * 0.62], [r * 0.7, h * 0.86], [r * 0.76, h * 0.87], [r * 0.76, h * 0.9]], { segments: 18, smooth: true }, m);
    parts.paint('#4a4664'); lathe(parts, 'plaster', Array.from({ length: 7 }, (_, i) => [Math.max(0.01, Math.cos((i / 6) * Math.PI / 2) * r * 0.72), h * 0.9 + Math.sin((i / 6) * Math.PI / 2) * r * 0.7] as [number, number]), { segments: 18, smooth: true }, m);
    // the slit, and windows round the drum: a cold light, not a candle's
    parts.paint('#c9d2ff');
    for (let i = 0; i < 5; i++) { const at = (k: number): V3 => { const a = (k / 5) * 1.25; const e = m.elements; const z = Math.cos(a) * r * 0.735; return [e[8]! * z + e[12]!, y + h * 0.9 + Math.sin(a) * r * 0.715, e[10]! * z + e[14]!]; }; const f = new Vector3(0, 0, 1).transformDirection(m); strip(parts, 'candle_wax', at(i), at(i + 1), r * 0.2, [f.x, f.y, f.z]); }
    for (let i = -2; i <= 2; i++) box(parts, 'candle_wax', Math.sin(i * 0.42) * r * 0.715, h * 0.72, Math.cos(i * 0.42) * r * 0.715, r * 0.09, h * 0.07, 0.2, i * 0.42, 0.01, m);
    parts.paint(null);
  }
}

/** Pylons over the hills, the wires between them hanging: each carries a lamp of lightning on its head. */
function* pylons(tiersAt: (x: number, z: number) => Tiers, set: BiomeSet, q: Extract<HorizonPiece, { kind: 'pylons' }>, ground: (x: number, z: number) => number): Steps<void> {
  const feet = q.at.map(([x, z]) => [x, ground(x, z), z] as const);
  const arm = q.h * 0.2;
  for (const [i, f] of feet.entries()) {
    if (i > 0) yield 'townscape:horizon';
    const n = feet[Math.min(i + 1, feet.length - 1)]!; const p = feet[Math.max(i - 1, 0)]!;
    const yaw = Math.atan2(-(n[2] - p[2]), n[0] - p[0]); const m = trs(f[0], f[1], f[2], yaw);
    for (const parts of tiersAt(f[0], f[2])) {
      const w = q.h * 0.11; const M = 'copper_oxide' as const;
      for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) beam(parts, M, [sx * w, -1, sz * w], [sx * w * 0.16, q.h, sz * w * 0.16], 0.34, 0.34, 0.04, undefined, m);
      for (let k = 0; k < 6; k++) {
        const y0 = (k / 6) * q.h * 0.94; const y1 = ((k + 1) / 6) * q.h * 0.94; const r = (y: number): number => w * (1 - 0.84 * (y / q.h));
        for (const sz of [-1, 1]) { beam(parts, M, [-r(y0), y0, sz * r(y0)], [r(y1), y1, sz * r(y1)], 0.18, 0.18, 0.02, undefined, m); beam(parts, M, [r(y0), y0, sz * r(y0)], [-r(y1), y1, sz * r(y1)], 0.18, 0.18, 0.02, undefined, m); }
      }
      for (const y of [0.74, 0.9]) {
        beam(parts, M, [0, q.h * y, -arm], [0, q.h * y, arm], 0.3, 0.3, 0.03, undefined, m);
        for (const s of [-1, 1]) lathe(parts, 'insulator_glass', [[0.08, -1.1], [0.3, -0.8], [0.12, -0.6], [0.3, -0.4], [0.08, 0]], { segments: 6, smooth: false }, m.clone().multiply(trs(0, q.h * y, s * arm)));
      }
      lathe(parts, set.props.glow, [[0.001, q.h - 0.2], [0.5, q.h + 0.6], [0.001, q.h + 1.9]], { segments: 6, smooth: false }, m);
    }
    if (i + 1 === feet.length) continue;
    const g = feet[i + 1]!;
    const side = [-(g[2] - f[2]), g[0] - f[0]]; const sl = Math.hypot(side[0]!, side[1]!) || 1;
    for (const y of [0.74, 0.9]) for (const s of [-1, 1]) for (let k = 0; k < 8; k++) {
      const at = (u: number): V3 => [f[0] + (g[0] - f[0]) * u + (side[0]! / sl) * arm * s, f[1] + (g[1] - f[1]) * u + q.h * y - 1.1 - 4 * 3.2 * u * (1 - u), f[2] + (g[2] - f[2]) * u + (side[1]! / sl) * arm * s];
      const a = at(k / 8); const b = at((k + 1) / 8);
      for (const parts of tiersAt((a[0] + b[0]) / 2, (a[2] + b[2]) / 2)) { strip(parts, 'lantern_metal', a, b, 0.14, [0, 0, 1]); strip(parts, 'lantern_metal', b, a, 0.14, [0, 0, -1]); }
    }
  }
}

/** One piece of a town's horizon, in world space, as resumable steps (steps.ts): a yield between pylons, and in every tier of bones. */
export function* horizonSteps(tiersAt: (x: number, z: number) => Tiers, set: BiomeSet, q: HorizonPiece, ground: (x: number, z: number) => number, seed: number): Steps<void> {
  if (q.kind === 'peak') peak(tiersAt(q.x, q.z), q, ground(q.x, q.z), seed);
  else if (q.kind === 'quarter') yield* quarter(tiersAt(q.x, q.z), q, ground, seed);
  else if (q.kind === 'watch') watchTower(tiersAt(q.x, q.z), q, ground(q.x, q.z));
  else if (q.kind === 'dome') observatory(tiersAt(q.x, q.z), q, ground(q.x, q.z), seed);
  else if (q.kind === 'bones') yield* bones(tiersAt(q.x, q.z), q, ground, seed);
  else yield* pylons(tiersAt, set, q, ground);
}
