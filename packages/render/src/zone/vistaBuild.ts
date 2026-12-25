/**
 * Builds a zone's far land (`vista.ts`): the ground round it, what stands on the horizon (`vistaPlaces.ts`), and for a wild zone, which is wider than the
 * camera sees, a coarse copy of the zone itself with its lakes and woods. Deterministic from the zone's seed; nothing of it touches the layout.
 */
import type { BufferGeometry } from 'three/webgpu';
import type { ZoneSpec } from '../contracts.js';
import { surfaceDef, type SurfaceId } from '../materials/surfaces.js';
import { bakeMirror } from '../materials/waterMirror.js';
import { heightClamped } from '../terrain/field.js';
import { layoutOf } from './layout.js';
import { createPrng } from './prng.js';
import type { Steps } from '../steps.js';
import { FarGeometry, mixRgb, rgb, scaleRgb, type P3, type RGB, type Skin } from './vistaShapes.js';
import { VISTAS, buildPlace, capTree, fir, leafTree, type FarLand, type VistaDef } from './vistaPlaces.js';

export const FAR = Object.freeze({
  /** The land round the zone: so many spokes, and rows this far out from the zone's edge (m). */
  spokes: 84, rows: [0, 34, 80, 140, 215, 310, 430, 600] as const,
  /** Its ridges begin to rise this far out, and are whole this far (m). */
  riseM: [30, 330] as const,
  /** The coarse copy: a corner every so many metres, this much under the real ground. */
  cellM: 12, underM: 0.7,
  /** Its trees: a try every so many metres. */
  treeM: 13,
});

/** 0..1 smooth value noise. */
function noise2(seed: number): (x: number, z: number) => number {
  const h = (i: number, j: number): number => { const s = Math.sin(i * 127.1 + j * 311.7 + seed * 0.013) * 43758.5453; return s - Math.floor(s); };
  return (x, z) => { const i = Math.floor(x); const j = Math.floor(z); let u = x - i; let v = z - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v; };
}

interface LandAt { low: RGB; high: RGB; rise: number; table: number; sea: number; wood: FarLand['wood'] }
/** The land in a direction (degrees from north over east), between the two the zone names. */
export function landAt(land: readonly FarLand[], deg: number): LandAt {
  const d = ((deg % 360) + 360) % 360; const n = land.length;
  let i = n - 1; for (let k = 0; k < n; k++) if (land[k]!.at <= d) i = k;
  const a = land[i]!; const b = land[(i + 1) % n]!; const span = n === 1 ? 360 : ((b.at - a.at + 360) % 360) || 360;
  let t = (((d - a.at) + 360) % 360) / span; t = t * t * (3 - 2 * t);
  return { low: mixRgb(rgb(a.low), rgb(b.low), t), high: mixRgb(rgb(a.high), rgb(b.high), t), rise: a.rise + (b.rise - a.rise) * t, table: (a.table ?? 0) + ((b.table ?? 0) - (a.table ?? 0)) * t, sea: (a.sea === true ? 1 - t : 0) + (b.sea === true ? t : 0), wood: t < 0.5 ? a.wood : b.wood };
}

const TREES: Readonly<Record<string, { readonly wood: NonNullable<FarLand['wood']>; readonly share: number; readonly h: number; readonly color: string }>> = {
  grove: { wood: 'leaf', share: 0.5, h: 9, color: '#4f7a3a' }, salt: { wood: 'fir', share: 0.12, h: 9, color: '#4f6b4a' }, vesper: { wood: 'cap', share: 0.55, h: 12, color: '#5b4a78' }, marrow: { wood: 'dead', share: 0.05, h: 7, color: '#7a5b3c' },
  shrine: { wood: 'none', share: 0, h: 0, color: '#000000' }, forge: { wood: 'fir', share: 0.22, h: 11, color: '#46603c' }, cinder: { wood: 'dead', share: 0.14, h: 7, color: '#2e2724' }, storm: { wood: 'fir', share: 0.4, h: 12, color: '#3f5f48' }, sky: { wood: 'fir', share: 0.3, h: 12, color: '#5c7a6c' },
};

function tree(g: FarGeometry, wood: FarLand['wood'], x: number, y: number, z: number, h: number, c: RGB): void {
  if (wood === 'fir') fir(g, x, y, z, h, c);
  else if (wood === 'leaf') leafTree(g, x, y, z, h, c);
  else if (wood === 'cap') capTree(g, x, y, z, h, c);
  else if (wood === 'dead') g.rings([[x, y, z, h * 0.05], [x, y + h, z, 0]], 3, () => ({ color: c }));
}

export function vistaOf(id: string): VistaDef | null { return VISTAS[id] ?? null; }

/** The far land of `spec`, or null for a zone that has none. */
export function* vistaSteps(spec: ZoneSpec): Steps<BufferGeometry | null> {
  const def = vistaOf(spec.id);
  if (def === null) return null;
  const h = spec.heightfield; const half = h.size / 2; const seed = spec.seed & 0xffff; const n = noise2(seed); const rng = createPrng(seed ^ 0x51f7);
  const g = new FarGeometry();
  // ---- the land round the zone: from its edge outward, ridges or tables by the compass ----
  const S = FAR.spokes; const rows = FAR.rows;
  const spot = (s: number, r: number): { p: P3; skin: Skin } => {
    const a = (s / S) * Math.PI * 2; const dx = Math.sin(a); const dz = -Math.cos(a); const reach = (half - 6) / Math.max(Math.abs(dx), Math.abs(dz));
    const out = rows[r]!; const x = dx * (reach + out); const z = dz * (reach + out);
    const L = landAt(def.land, (a * 180) / Math.PI); const edge = heightClamped(h, Math.max(-half, Math.min(half, x)), Math.max(-half, Math.min(half, z)));
    const t = Math.min(1, Math.max(0, (out - FAR.riseM[0]) / (FAR.riseM[1] - FAR.riseM[0]))); const up = t * t * (3 - 2 * t);
    let ridge = 1 - Math.abs(n(x * 0.0085, z * 0.0085) * 2 - 1); ridge = ridge * ridge * 0.75 + n(x * 0.024 + 9, z * 0.024) * 0.25;
    if (L.table > 0) { const tab = ridge > 0.42 ? 0.62 + Math.floor(ridge * 5) * 0.06 : ridge * 0.35; ridge = ridge * (1 - L.table) + tab * L.table; }
    const y = Math.max(-3, Math.min(6, edge)) * (1 - up) + up * L.rise * ridge - (r === 0 ? FAR.underM : 0);
    if (L.sea > 0.5 && r >= 2) return { p: [x, -1.6, z], skin: { color: rgb('#3c5a6a'), water: 1 } };
    const k = Math.min(1, Math.max(0, (y - L.rise * 0.18) / Math.max(1, L.rise * 0.5)));
    return { p: [x, y, z], skin: { color: scaleRgb(mixRgb(L.low, L.high, k), 0.86 + n(x * 0.05, z * 0.05) * 0.28) } };
  };
  const ring = Array.from({ length: S }, (_, s) => rows.map((_r, r) => spot(s, r)));
  for (let s = 0; s < S; s++) for (let r = 0; r + 1 < rows.length; r++) {
    const a = ring[s]![r]!; const b = ring[(s + 1) % S]![r]!; const c = ring[(s + 1) % S]![r + 1]!; const d = ring[s]![r + 1]!;
    g.quad(a.p, b.p, c.p, d.p, a.skin, b.skin, c.skin, d.skin);
    const L = landAt(def.land, ((s + 0.5) / S) * 360);
    const many = spec.regions !== undefined ? 2 + r : r === 1 ? 0 : 1;
    if (L.sea < 0.3 && L.wood !== undefined && L.wood !== 'none' && r >= 1 && r <= 4) for (let i = 0; i < many; i++) {
      const u = rng.next(); const v = rng.next(); const mix = (q: 0 | 1 | 2): number => (a.p[q]! * (1 - u) + b.p[q]! * u) * (1 - v) + (d.p[q]! * (1 - u) + c.p[q]! * u) * v;
      tree(g, L.wood, mix(0), mix(1) - 0.5, mix(2), (11 + rng.next() * 7) * (1 + r * 0.12), scaleRgb(L.wood === 'cap' ? rgb('#5b4a78') : L.wood === 'dead' ? rgb('#2e2724') : L.wood === 'leaf' ? rgb('#4f7a3a') : rgb('#43604a'), 0.8 + rng.next() * 0.4));
    }
  }
  // a road that leaves the zone lies lower than the land beside it: without a skirt one looks under the far land at the sky
  for (let s = 0; s < S; s++) { const a = ring[s]![0]!; const b = ring[(s + 1) % S]![0]!; g.quad([a.p[0], a.p[1] - 14, a.p[2]], [b.p[0], b.p[1] - 14, b.p[2]], b.p, a.p, a.skin, b.skin, b.skin, a.skin); }
  yield 'vista:land';
  // ---- the horizon's own ----
  g.sign(true); def.places.forEach((p, i) => buildPlace(g, p, Math.max(-2, landAt(def.land, (Math.atan2(p.x, -p.z) * 180) / Math.PI).rise * 0.12), seed + i * 977)); g.sign(false);
  yield 'vista:places';
  let mirror: Uint8Array<ArrayBuffer> | null = null; const lake = layoutOf(spec).water.reduce<number | null>((y, b) => (def.mirror !== undefined && Math.hypot(b.cx - def.mirror.x, b.cz - def.mirror.z) < 160 ? Math.max(y ?? b.level, b.level) : y), null);
  if (def.mirror !== undefined && lake !== null) { const far = g.build(); mirror = bakeMirror(far, def.mirror.x, lake, def.mirror.z); far.dispose(); yield 'vista:mirror'; }
  // ---- the zone itself, where it is wider than the camera sees ----
  if (spec.regions !== undefined && h.size > 440) {
    g.zone(true);
    const list = spec.regions.list; const at = spec.regions.at; const M = Math.round(h.size / FAR.cellM); const c = h.size / M;
    const look = list.map((r) => LOOK[r.look ?? r.biome] ?? LOOK.grove!).map((l) => ({ ground: rgb(surfaceDef(l[0]).albedo), other: rgb(surfaceDef(l[1]).albedo) }));
    const lava = rgb('#ff6a22'); const wet = rgb('#2f4c55');
    const bodies = layoutOf(spec).water;
    const corner = (i: number, j: number): { p: P3; skin: Skin } => {
      const x = -half + i * c; const z = -half + j * c; const y = heightClamped(h, x, z); const l = look[at(x, z)] ?? look[0]!;
      for (const b of bodies) if (x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1 && y < b.level - 0.1) { const r = list[at(b.cx, b.cz)]; const hot = r?.water === 'lava'; return { p: [x, b.level - 0.1, z], skin: hot ? { color: lava, glow: 1 } : { color: wet, water: 1 } }; }
      return { p: [x, y - FAR.underM, z], skin: { color: scaleRgb(mixRgb(l.ground, l.other, n(x * 0.03 + 5, z * 0.03) * 0.7), 0.85 + n(x * 0.09, z * 0.09) * 0.3) } };
    };
    const grid = Array.from({ length: M + 1 }, (_, i) => Array.from({ length: M + 1 }, (_q, j) => corner(i, j)));
    for (let i = 0; i < M; i++) {
      for (let j = 0; j < M; j++) { const a = grid[i]![j]!; const b = grid[i]![j + 1]!; const q = grid[i + 1]![j + 1]!; const d = grid[i + 1]![j]!; g.quad(a.p, b.p, q.p, d.p, a.skin, b.skin, q.skin, d.skin); }
      if (i % 8 === 7) yield 'vista:zone';
    }
    const T = FAR.treeM;
    for (let x = -half + 8; x < half - 8; x += T) {
      for (let z = -half + 8; z < half - 8; z += T) {
        const px = x + rng.next() * T; const pz = z + rng.next() * T; const r = list[at(px, pz)]; const t = r === undefined ? undefined : TREES[r.biome]; const roll = rng.next(); const s = rng.next(); const shade = rng.next();
        if (t === undefined || roll > t.share || r!.look === 'crystal') { if (r?.look === 'crystal' && roll < 0.12) g.rings([[px, heightClamped(h, px, pz) - 1, pz, 0.9 + s], [px + s, heightClamped(h, px, pz) + 5 + s * 9, pz, 0]], 4, () => ({ color: mixRgb(rgb('#c08cf0'), rgb('#d8f4f0'), shade), glow: 0.4 })); continue; }
        const y = heightClamped(h, px, pz);
        if (bodies.some((b) => px >= b.x0 && px <= b.x1 && pz >= b.z0 && pz <= b.z1 && y < b.level + 0.5)) continue;
        tree(g, t.wood, px, y - 0.6, pz, t.h * (0.75 + s * 0.55), scaleRgb(rgb(t.color), 0.8 + shade * 0.45));
      }
      if (Math.round((x + half) / T) % 6 === 5) yield 'vista:woods';
    }
  }
  const out = g.build();
  if (mirror !== null && def.mirror !== undefined) out.userData['ewaMirror'] = { data: mirror, x: def.mirror.x, y: lake, z: def.mirror.z, r: def.mirror.r };
  return out;
}

/** A region's ground and what is mixed into it, as the horizon sees them. */
const LOOK: Readonly<Record<string, readonly [SurfaceId, SurfaceId]>> = {
  grove: ['grove_moss', 'grove_leaf_canopy'], salt: ['salt_sand', 'grove_moss'], fungal: ['grave_moss', 'vesper_bark_black'], vesper: ['grave_moss', 'vesper_bark_black'], marrow: ['canyon_dust', 'marrow_sandstone'], crystal: ['eclipse_stone', 'void_glass'],
  shrine: ['eclipse_stone', 'star_iron'], forge: ['dirt', 'castle_granite'], cinder: ['cinder_ash_soil', 'cinder_scoria'], storm: ['storm_slate', 'grove_moss'], sky: ['snow', 'cloud_stone'], cloud: ['snow', 'cloud_stone'],
};
