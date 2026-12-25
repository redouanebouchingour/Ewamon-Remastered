/**
 * Where a town ends (IMPLEMENTATION-NOTES "Four more towns with a face"): the gate its road goes out by, and what its people laid
 * along that road. A gate stands on the boundary line outside the walkable square (`dressing.ts` `boundaryPieces`), one leg on each side of
 * the gap, and only goes over the road above everybody's head; a rail is flush with the ground. So neither is a solid content would have to know.
 */
import { Matrix4, Shape, Vector3 } from 'three/webgpu';
import type { Biome } from '../../contracts.js';
import type { Steps } from '../../steps.js';
import { hash2 } from '../prng.js';
import { beam, box, extrude, lathe, strip, trs, type V3 } from '../geo.js';
import { hangingLantern } from './common.js';
import { EMBER, GRANITE } from './props.js';
import type { BiomeSet } from './set.js';
import { standard, type Tiers } from './townscape.js';

/** Half the width a gate leaves open (m): the gap in the boundary. */
export const GATE_CLEAR_M = 3.8;
/** The lowest a gate goes over its road (m). */
export const GATE_UNDER_M = 4.2;

/** One gate: `m` puts its frame on the road (+x across it, +z into the town, y = 0 at the road), `foot` is how far its legs reach down. */
type Gate = (tiers: Tiers, set: BiomeSet, m: Matrix4, foot: number) => void;

/** A point of a gate's frame in the world. */
const at = (m: Matrix4, x: number, y: number, z: number): V3 => { const e = m.elements; return [e[0]! * x + e[4]! * y + e[8]! * z + e[12]!, e[1]! * x + e[5]! * y + e[9]! * z + e[13]!, e[2]! * x + e[6]! * y + e[10]! * z + e[14]!]; };

/** Cinderhold: two small stacks with fire in their crowns, a truss between them, and the town's flame on a wheel. */
const cinder: Gate = (tiers, set, m, foot) => {
  for (const [k, parts] of tiers.entries()) {
    for (const s of [-1, 1]) {
      const x = s * (GATE_CLEAR_M + 1.0);
      box(parts, 'cinder_basalt', x, -foot, 0, 2.0, foot + 1.0, 2.0, 0, 0.06, m);
      parts.paint('#7d4636'); lathe(parts, 'forge_brick', [[1.24, 1.0], [0.92, 6.4]], { segments: 4, smooth: false, phase: Math.PI / 4 }, m.clone().multiply(trs(x, 0, 0)));
      parts.paint('#9a7f62'); lathe(parts, 'forge_brick', [[1.09, 4.0], [1.02, 5.0]], { segments: 4, smooth: false, phase: Math.PI / 4 }, m.clone().multiply(trs(x, 0, 0)));
      parts.paint('#4b3530'); lathe(parts, 'forge_brick', [[0.92, 6.4], [1.24, 6.6], [1.24, 7.25], [0.8, 7.25]], { segments: 4, smooth: false, phase: Math.PI / 4 }, m.clone().multiply(trs(x, 0, 0))); parts.paint(null);
      parts.paint(EMBER); box(parts, 'coal_glow', x, 6.72, 0, 1.79, 0.32, 0.42, 0, 0.01, m); box(parts, 'coal_glow', x, 6.72, 0, 0.42, 0.32, 1.79, 0, 0.01, m); parts.paint(null);
    }
    const w = GATE_CLEAR_M + 0.5;
    for (const y of [4.7, 5.6]) for (const z of k < 2 ? [-0.3, 0.3] : [0]) beam(parts, 'iron_grate', at(m, -w, y, z), at(m, w, y, z), 0.14, 0.14, 0.02);
    if (k === 2) continue;
    for (let i = 0; i < 8; i++) for (const z of [-0.3, 0.3]) { const x0 = -w + (i * 2 * w) / 8; beam(parts, 'iron_grate', at(m, x0, i % 2 === 0 ? 4.7 : 5.6, z), at(m, x0 + (2 * w) / 8, i % 2 === 0 ? 5.6 : 4.7, z), 0.08, 0.08, 0.012); }
    // the wheel, a tongue of fire in it
    const wheel = m.clone().multiply(trs(0, 6.1, 0)).multiply(new Matrix4().makeRotationX(Math.PI / 2));
    lathe(parts, 'iron_grate', [[0.95, -0.14], [1.12, -0.14], [1.12, 0.14], [0.95, 0.14], [0.95, -0.14]], { segments: k === 0 ? 20 : 10, smooth: false }, wheel);
    parts.paint(EMBER);
    for (const [dx, h, r] of [[0, 1.25, 0.34], [-0.36, 0.8, 0.24], [0.34, 0.95, 0.26]] as const) lathe(parts, 'coal_glow', [[0.001, 0], [r, h * 0.28], [r * 0.6, h * 0.62], [0.001, h]], { segments: 5, smooth: false }, m.clone().multiply(trs(dx, 5.55, 0)));
    parts.paint(null);
  }
  for (const x of [-2.2, 2.2]) { const p = at(m, x, 4.45, 0); hangingLantern([tiers[0], tiers[1]], set, p[0], p[1] - 0.45, p[2], p[1] + 0.3); }
};

/** Forgewall: a gatehouse between the wall's two towers, its beam so high that the Great Gate stands whole in the opening. */
const forge: Gate = (tiers, set, m, foot) => {
  for (const [k, parts] of tiers.entries()) {
    // each leg runs from the edge of the opening into the wall's round tower and covers the stub of earth content left between them
    const W = 5.9;
    for (const s of [-1, 1]) { box(parts.paint(GRANITE), 'stone_wall', s * 4.5, -foot, 0, 1.2, foot + 9.7, 3.2, 0, 0.08, m); box(parts, 'stone_wall', s * 6.0, -foot, 0, 2.1, foot + 9.8, 4.3, 0, 0.08, m);
      // a footing over the end of the wall's earth, and one in the corner with the round tower: it stood in teeth against the ashlar (as far out as nobody walks)
      for (const [z, w, tall, deep] of [[4.02, 0.56, 1.3, 3.42], [4.75, 0.9, 1.55, 3.9], [6.62, 1.36, 1.55, 4.7], [6.9, 0.9, 1.45, 4.9]] as const) box(parts, 'stone_wall', s * z, -foot, 0, w, foot + tall, deep, 0, 0.06, m);
      parts.paint('#625f5b'); box(parts, 'forge_steel_plate', s * (W - 1.98), 0.2, 0, 0.14, 7.2, 2.5, 0, 0.02, m); parts.paint(null); }
    box(parts.paint(GRANITE), 'stone_wall', 0, 7.7, 0, 2 * W, 1.5, 2.6, 0, 0.06, m); parts.paint(null);
    for (const z of [-1, 1]) {
      const f = m.clone().multiply(new Matrix4().makeRotationY(z > 0 ? 0 : Math.PI));
      parts.paint('#625f5b'); box(parts, 'forge_steel_plate', 0, 7.85, 1.31, 2 * W - 2.6, 1.15, 0.1, 0, 0.02, f); parts.paint(null);
      for (let x = -6.6; x <= 6.7; x += 1.65) box(parts.paint(GRANITE), 'stone_wall', x, 9.2, 1.16, 0.95, 0.8, 0.5, 0, 0.05, f);
      parts.paint(null);
      if (k === 0) for (const x of [-4.2, -2.1, 0, 2.1, 4.2]) box(parts, 'rivet_iron', x, 7.75, 1.37, 0.16, 1.35, 0.1, 0, 0.02, f);
      const d = new Vector3(1, 0, 0).transformDirection(f); const n = new Vector3(0, 0, 1).transformDirection(f);
      for (const x of [-W, W]) { const p = at(f, x, 8.8, 2.27); standard(parts, 'banner_cloth', '#8e2a26', '#d9b45a', p, [d.x, 0, d.z], [n.x, 0, n.z], 1.3, 4.2); }
    }
    if (k === 2) continue;
    for (let x = -4.8; x <= 4.81; x += 0.6) if (k === 0) beam(parts, 'rivet_iron', at(m, x, 7.05, 0), at(m, x, 7.8, 0), 0.11, 0.11, 0.02); else for (const z of [-1, 1]) strip(parts, 'rivet_iron', at(m, x, z < 0 ? 7.05 : 7.8, 0), at(m, x, z < 0 ? 7.8 : 7.05, 0), 0.11, at(new Matrix4().extractRotation(m), 0, 0, z));
    beam(parts, 'rivet_iron', at(m, -5, 7.35, 0), at(m, 5, 7.35, 0), 0.09, 0.09, 0.015);
  }
  for (const x of [-4.5, 4.5]) for (const z of [-1.95, 1.95]) { const p = at(m, x, 6.6, z); hangingLantern([tiers[0], tiers[1]], set, p[0], p[1] - 0.45, p[2], p[1] + 1.2); }
};

/** Solenne: an arch for whoever comes home from the league, the sun on it. */
const capital: Gate = (tiers, set, m, foot) => {
  const M = 'sun_marble' as const; const gold = '#dcae4e';
  for (const [k, parts] of tiers.entries()) {
    const X = GATE_CLEAR_M + 1.45;
    for (const s of [-1, 1]) {
      parts.paint('#ddd0b6'); box(parts, M, s * X, -foot, 0, 3.1, foot + 0.9, 3.3, 0, 0.06, m); parts.paint('#eee3cc'); box(parts, M, s * X, 0.9, 0, 2.7, 6.0, 2.8, 0, 0.05, m);
      if (k < 2) for (const z of [-1, 1]) for (const d of [-1, 1]) { parts.paint('#f4ecd9'); lathe(parts, M, [[0.3, 0.9], [0.26, 1.2], [0.23, 5.9], [0.34, 6.3]], { segments: k === 0 ? 10 : 6, smooth: true }, m.clone().multiply(trs(s * X + d * 0.95, 0, z * 1.5))); }
      parts.paint('#2f5f9e'); if (k < 2) for (const z of [-1, 1]) box(parts, M, s * X, 2.2, z * 1.42, 1.0, 2.6, 0.06, 0, 0.02, m);
    }
    const arch = new Shape(); const W = X + 1.55; const r = GATE_CLEAR_M + 0.1;
    arch.moveTo(-W, 0); arch.lineTo(-W, 4.5); arch.lineTo(W, 4.5); arch.lineTo(W, 0); arch.lineTo(r, 0); arch.absellipse(0, 0, r, 1.9, 0, Math.PI, false, 0); arch.lineTo(-W, 0);
    parts.paint('#e8dcc3'); extrude(parts, M, arch, 2.9, k === 0 ? 0.04 : 0, m.clone().multiply(trs(0, 6.6, -1.45)), { curveSegments: k === 0 ? 16 : 8 });
    parts.paint('#f4ecd9'); for (const [y, w, d] of [[8.75, 0.35, 3.5], [11.0, 0.4, 3.6]] as const) box(parts, M, 0, y, 0, 2 * W + w, w, d, 0, 0.05, m);
    parts.paint(gold);
    if (k < 2) for (const z of [-1, 1]) box(parts, 'gilt_bronze', 0, 9.35, z * 1.48, 6.4, 1.15, 0.08, 0, 0.02, m);
    // the sun, rising out of the attic
    const up = m.clone().multiply(trs(0, 11.4, 0));
    lathe(parts, 'gilt_bronze', [[0.001, -0.14], [1.1, -0.12], [1.1, 0.12], [0.001, 0.14]], { segments: 16, smooth: false }, up.clone().multiply(new Matrix4().makeRotationX(Math.PI / 2)));
    for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI; const l = i % 2 === 0 ? 2.5 : 1.95; beam(parts, 'gilt_bronze', at(up, Math.cos(a) * 1.2, Math.sin(a) * 1.2, 0), at(up, Math.cos(a) * l, Math.sin(a) * l, 0), 0.24, 0.12, 0.03); }
    for (const s of [-1, 1]) lathe(parts, 'gilt_bronze', [[0.3, 11.4], [0.12, 11.7], [0.42, 12.3], [0.3, 12.7], [0.001, 13.3]], { segments: 8, smooth: false }, m.clone().multiply(trs(s * (X + 0.4), 0, 0)));
    parts.paint(null);
  }
  for (const x of [-2.4, 2.4]) { const p = at(m, x, 7.4, 0); hangingLantern([tiers[0], tiers[1]], set, p[0], p[1] - 1.1, p[2], p[1] + 0.5); }
};

/** Vesperveil: two mossy piers, a wrought arch between them, and a lantern in the middle of it that is lit for whoever is late. */
const vesper: Gate = (tiers, set, m, foot) => {
  const I = 'wrought_iron' as const;
  for (const [k, parts] of tiers.entries()) {
    const X = GATE_CLEAR_M + 0.75;
    for (const s of [-1, 1]) {
      box(parts, 'lichen_stone', s * X, -foot, 0, 1.35, foot + 3.9, 1.35, s * 0.06, 0.07, m); box(parts, 'lichen_stone', s * X, 3.85, 0, 1.7, 0.3, 1.7, s * 0.06, 0.06, m);
      parts.paint('#40365a'); lathe(parts, 'slate_roof', [[1.3, 4.12], [0.72, 4.75], [0.26, 5.9], [0.001, 6.7]], { segments: 6, smooth: false, axis: (y) => [Math.max(0, y - 4.7) * 0.14 * s, 0] }, m.clone().multiply(trs(s * X, 0, 0))); parts.paint(null);
    }
    const n = k === 0 ? 14 : 7; const P = (u: number, r: number): V3 => { const a = Math.PI * u; return at(m, -Math.cos(a) * r, 3.7 + Math.sin(a) * (r * 0.62), 0); };
    for (const r of [GATE_CLEAR_M + 0.2, GATE_CLEAR_M - 0.45]) for (let i = 0; i < n; i++) beam(parts, I, P(i / n, r), P((i + 1) / n, r), 0.11, 0.11, 0.02);
    if (k < 2) for (let i = 1; i < n; i++) beam(parts, I, P(i / n, GATE_CLEAR_M - 0.45), P((i + (i % 2 === 0 ? 0.6 : -0.6)) / n, GATE_CLEAR_M + 0.2), 0.06, 0.06, 0.012);
    // the lantern in the arch
    const l = m.clone().multiply(trs(0, 5.15, 0));
    parts.paint('#eda04c'); lathe(parts, 'candle_wax', [[0.001, -0.36], [0.24, -0.3], [0.32, 0.16], [0.001, 0.34]], { segments: 6, smooth: false }, l); parts.paint(null);
    lathe(parts, I, [[0.26, 0.3], [0.44, 0.34], [0.2, 0.56], [0.001, 0.62]], { segments: 6, smooth: false }, l); lathe(parts, I, [[0.28, -0.28], [0.32, -0.34], [0.001, -0.5]], { segments: 6, smooth: false }, l);
  }
  void set;
};

/**
 * Vesperveil's edge from `a` to `b`: iron bars on a kerb of stone, and past them, `out` away from the town, a headstone here and there that has
 * sunk to one side. Bars are strips seen from both sides.
 */
export function railingRun(tiers: Tiers, a: V3, b: V3, out: readonly [number, number], ground: (x: number, z: number) => number, seed: number): void {
  const I = 'wrought_iron' as const; const len = Math.hypot(b[0] - a[0], b[2] - a[2]); if (len < 0.1) return;
  const d = [(b[0] - a[0]) / len, (b[2] - a[2]) / len] as const; const f: V3 = [out[0], 0, out[1]]; const back: V3 = [-out[0], 0, -out[1]]; const yaw = Math.atan2(-d[1], d[0]);
  const q = (s: number, y: number): V3 => [a[0] + d[0] * s, a[1] + (b[1] - a[1]) * (s / len) + y, a[2] + d[1] * s];
  for (const [k, parts] of tiers.entries()) {
    const mid = q(len / 2, 0); box(parts, 'lichen_stone', mid[0], Math.min(a[1], b[1]) - 0.35, mid[2], len + 0.02, Math.abs(a[1] - b[1]) + 0.75, 0.42, yaw, 0.05);
    const n = k === 0 ? Math.round(len / 0.3) : k === 1 ? Math.round(len / 0.6) : 0; const w = k === 0 ? 0.045 : 0.07;
    for (const y of [0.62, 1.55]) for (const [u, v, face] of [[q(0, y), q(len, y), f], [q(len, y), q(0, y), back]] as const) strip(parts, I, u, v, 0.07, face);
    for (let i = 0; i < n; i++) { const s = ((i + 0.5) * len) / n; const top = 1.86 + (i % 2) * 0.12; strip(parts, I, q(s, 0.35), q(s, top), w, f); strip(parts, I, q(s, top), q(s, 0.35), w, back); }
    if (k === 0) box(parts, I, a[0], a[1] + 0.3, a[2], 0.12, 1.9, 0.12, yaw, 0.02);
    if (k < 2) for (let i = 0; i < 2; i++) {
      const h1 = hash2(seed, i, 83); if (h1 > 0.42) continue;
      const s = len * hash2(seed, i, 89); const o = 1.3 + hash2(seed, i, 97) * 2.2; const x = a[0] + d[0] * s + out[0] * o; const z = a[2] + d[1] * s + out[1] * o; const h = 0.75 + h1;
      const m = trs(x, ground(x, z) - 0.25, z, yaw + (hash2(seed, i, 101) - 0.5) * 0.5).multiply(new Matrix4().makeRotationZ((h1 - 0.21) * 0.8));
      box(parts, 'lichen_stone', 0, 0, 0, 0.62, h + 0.1, 0.18, 0, 0.04, m); lathe(parts, 'lichen_stone', [[0.31, -0.09], [0.31, 0.09]], { segments: k === 0 ? 12 : 6, smooth: false, capTop: true, capBottom: true }, m.clone().multiply(trs(0, h + 0.1, 0)).multiply(new Matrix4().makeRotationX(Math.PI / 2)));
    }
  }
}

export const TOWN_GATES: Readonly<Partial<Record<Biome, Gate>>> = Object.freeze({ cinder, capital, vesper });
/** Gates that stand in a town's own wall instead of on its boundary: how far out (m). */
export const WALL_GATES: Readonly<Record<string, { readonly gate: Gate; readonly at: number }>> = Object.freeze({ forgewall: { gate: forge, at: 46 } });

/** Builds the gate where a road leaves on `side` at `along`, on the boundary line `ih` metres out. */
export function buildTownGate(gate: Gate, tiers: Tiers, set: BiomeSet, side: 'n' | 's' | 'e' | 'w', along: number, ih: number, ground: (x: number, z: number) => number): void {
  const [x, z] = side === 'n' ? [along, -ih] : side === 's' ? [along, ih] : side === 'e' ? [ih, along] : [-ih, along];
  const yaw = side === 'n' ? 0 : side === 's' ? Math.PI : side === 'e' ? -Math.PI / 2 : Math.PI / 2;
  const y = ground(x, z); const m = trs(x, y, z, yaw);
  let low = y;
  for (const s of [-1, 1]) for (const d of [GATE_CLEAR_M, GATE_CLEAR_M + 2.2]) for (const q of [-1.2, 1.2]) { const p = at(m, s * d, 0, q); low = Math.min(low, ground(p[0], p[2])); }
  gate(tiers, set, m, y - low + 0.6);
}

/** A tram line let into a road: two rails and their sleepers along `points`, all but flush. `tiersAt` gives the parts of a place. */
export function* railSteps(points: readonly (readonly [number, number])[], ground: (x: number, z: number) => number, tiersAt: (x: number, z: number) => Tiers): Steps<void> {
  const up: V3 = [0, 1, 0]; const G = 0.5; let left = 0;
  for (let i = 0; i + 1 < points.length; i++) {
    const [ax, az] = points[i]!; const [bx, bz] = points[i + 1]!;
    const len = Math.hypot(bx - ax, bz - az); if (len < 1e-3) continue;
    const d = [(bx - ax) / len, (bz - az) / len] as const; const n = [-d[1], d[0]] as const;
    const t = tiersAt((ax + bx) / 2, (az + bz) / 2);
    const p = (s: number, o: number, y: number): V3 => { const x = ax + d[0] * s + n[0] * o; const z = az + d[1] * s + n[1] * o; return [x, ground(x, z) + y, z]; };
    for (const parts of [t[0], t[1]]) for (const o of [-G, G]) {
      strip(parts, 'iron_grate', p(0, o, 0.1), p(len, o, 0.1), 0.09, up);
      for (const f of [-1, 1]) { const q: V3 = [n[0] * f, 0, n[1] * f]; const [u, v] = [p(0, o + f * 0.045, 0.045), p(len, o + f * 0.045, 0.045)]; if (f > 0) strip(parts, 'iron_grate', u, v, 0.11, q); else strip(parts, 'iron_grate', v, u, 0.11, q); }
    }
    for (; left < len; left += 0.86) for (const parts of [t[0], t[1]]) strip(parts, 'charred_timber', p(left, -G - 0.28, 0.05), p(left, G + 0.28, 0.05), 0.24, up);
    left -= len;
    if ((i & 7) === 7) yield 'townscape:rails';
  }
  yield 'townscape:rails';
}

/** What a square's paving shows, let into it flush: Solenne's sun, whose rays go out from the tower; Forgewall's great cog under the gate. */
export function* inlaySteps(biome: Biome, P: { readonly x: number; readonly z: number; readonly r: number }, r0: number, ground: (x: number, z: number) => number, at: (x: number, z: number) => Tiers): Steps<void> {
  const up: V3 = [0, 1, 0]; const p = (r: number, a: number): V3 => { const x = P.x + Math.cos(a) * r; const z = P.z + Math.sin(a) * r; return [x, ground(x, z) + 0.05, z]; };
  const TAU = Math.PI * 2;
  const quad = (s: 'plaster' | 'forge_steel_plate', hex: string, a: V3, b: V3, c: V3, d: V3): void => {
    const t = at((a[0] + c[0]) / 2, (a[2] + c[2]) / 2);
    for (const parts of [t[0], t[1]]) { parts.paint(hex); parts.tri(s, [...a, ...b, ...c], up, [a[0], a[2], b[0], b[2], c[0], c[2]]); parts.tri(s, [...a, ...c, ...d], up, [a[0], a[2], c[0], c[2], d[0], d[2]]); parts.paint(null); }
  };
  if (biome === 'capital') {
    const r1 = P.r - 2.2;
    for (let i = 0; i < 16; i++) {
      // a ray in three lengths, so it lies on the ground: gold and azure in turn, to a point
      const a = ((i + 0.5) / 16) * TAU; const long = i % 2 === 0; const e = long ? r1 : r0 + (r1 - r0) * 0.66; const w = long ? 0.34 : 0.26;
      for (let k = 0; k < 3; k++) { const [u, v] = [k / 3, (k + 1) / 3]; const [ra, rb] = [r0 + (e - r0) * u, r0 + (e - r0) * v]; const [wa, wb] = [(w * (1 - u)) / ra, (w * (1 - v)) / rb]; quad('plaster', long ? '#c98f35' : '#3a689f', p(ra, a + wa), p(rb, a + wb), p(rb, a - wb), p(ra, a - wa)); }
      if ((i & 7) === 7) yield 'townscape:inlay';
    }
    for (const [r, w, hex] of [[r0 - 0.12, 0.2, '#c98f35'], [r1 + 0.2, 0.16, '#c98f35'], [r1 + 0.55, 0.28, '#3a689f']] as const) for (let i = 0; i < 48; i++) { const [a, b] = [(i / 48) * TAU, ((i + 1) / 48) * TAU]; quad('plaster', hex, p(r, b), p(r + w, b), p(r + w, a), p(r, a)); }
  } else if (biome === 'forge') {
    const n = 18; const [ri, ro, rt] = [2.9, 3.9, 4.6] as const;
    for (let i = 0; i < n * 2; i++) { const [a, b] = [(i / (n * 2)) * TAU, ((i + 1) / (n * 2)) * TAU]; quad('plaster', '#3b3835', p(ri, b), p(ro, b), p(ro, a), p(ri, a)); if (i % 2 === 0) quad('plaster', '#3b3835', p(ro, b - 0.02), p(rt, b - 0.05), p(rt, a + 0.05), p(ro, a + 0.02)); }
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; quad('plaster', '#3b3835', p(0.88, a + 0.19), p(ri, a + 0.06), p(ri, a - 0.06), p(0.88, a - 0.19)); }
    for (let i = 0; i < 12; i++) quad('plaster', '#a5802f', p(0.35, ((i + 1) / 12) * TAU), p(0.85, ((i + 1) / 12) * TAU), p(0.85, (i / 12) * TAU), p(0.35, (i / 12) * TAU));
  }
  yield 'townscape:inlay';
}
