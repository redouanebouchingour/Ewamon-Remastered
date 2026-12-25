/**
 * §10.5.4 — the `capital` set (Solenne): sun-marble town houses with gilt-bronze doors and stained glass, laurel
 * cards, pale plaza stone, fountain water; set-piece `solenne_cathedral` (the Sun Tower: portals, clock storey, belfry,
 * dome and sun, thirty-four metres; the lamp over its doors is the light).
 */
import { Matrix4, Shape, Vector3 } from 'three/webgpu';
import { windowCode } from '../../materials/windows.js';
import { Parts, beam, box, extrude, lathe, trs, type V3 } from '../geo.js';
import type { MoverSpec } from '../movers.js';
import { hash2 } from '../prng.js';
import type { BuildingStyle } from './buildings.js';
import { finish, spLights, tiers3 } from './common.js';
import { TREE_SHAPES } from './nature.js';
import type { PropStyle } from './props.js';
import type { BiomeSet, SetPieceContext } from './set.js';
import { standard } from './townscape.js';
import type { PropGeo } from '../types.js';

const TAU = Math.PI * 2;
/** Gold as the sun sees it: the bake's bronze is brown from across a square. */
const GOLD = '#dcae4e';
const AZURE = '#2f5f9e';

export const CAPITAL_BUILDING: BuildingStyle = {
  wall: 'sun_marble', upperWall: 'sun_marble', frame: null, plinth: 'plaza_pale_stone', door: 'gilt_bronze', glass: 'mist_glass', litGlass: 'stained_glass',
  sill: 'plaza_pale_stone', trim: 'gilt_bronze', chimney: 'sun_marble', metal: 'gilt_bronze', greenery: 'grove_leaf_canopy',
  roofs: { slate: 'slate_roof', thatch: 'slate_roof', tile: 'forge_brick', plate: 'gilt_bronze' },
  storey: 3.2, pitchDeg: 34, overhang: 0.35, stoneBand: 0,
  // marble the colours of a morning, under azure slate or tile; gilt on everything that turns or shuts
  paints: [
    { sun_marble: '#e2bd7c', slate_roof: '#35639f', forge_brick: '#b4573a', gilt_bronze: '#c99d49' },
    { sun_marble: '#d79c80', slate_roof: '#2f5a86', forge_brick: '#a84e38', gilt_bronze: '#c99d49' },
    { sun_marble: '#e9d8b4', slate_roof: '#3b6ca6', forge_brick: '#bf6644', gilt_bronze: '#c99d49' },
    { sun_marble: '#93b0c2', slate_roof: '#345f93', forge_brick: '#a9543c', gilt_bronze: '#c99d49' },
    { sun_marble: '#d8ae58', slate_roof: '#2f5a86', forge_brick: '#b4573a', gilt_bronze: '#c99d49' },
  ],
  grandPaint: { sun_marble: '#f1e6cd', slate_roof: AZURE, forge_brick: '#35639f', gilt_bronze: GOLD },
  cornice: { surface: 'sun_marble', color: '#f6eedc' },
  banner: { surface: 'banner_cloth', cloth: '#28538f', mark: '#e6b955' },
  keepTrim: true,
  classical: { column: '#f6eedc' },
};

export const CAPITAL_PROPS: PropStyle = {
  wood: 'timber', metal: 'gilt_bronze', stone: 'plaza_pale_stone', housingGlass: 'glass_warm', glow: 'glass_warm', crystal: 'glass_warm', candle: 'glass_warm',
  cloth: 'banner_cloth', canvas: 'plaster', awning: ['#2f5f9e', '#f1e6cd'], soil: 'dirt', leaf: 'grove_leaf_canopy', rock: 'plaza_pale_stone', water: 'fountain_water',
};

/**
 * The Sun Tower (`solenne_cathedral`), in metres over the square: half its sides and its heights, storey by storey. Content's solid is a box 4.8 m
 * each way, so its lowest step ends where a trainer does; what a small foot cannot say, thirty-four metres do.
 */
const SUN = Object.freeze({
  step: 4.42, nave: 3.55, y0: 0.72, y1: 9.8, tower: 2.85, y2: 17.9, bell: 2.45, y3: 22.3, dome: 2.55, y4: 25.7, sun: 30.6,
});
const SIDES = [0, 1, 2, 3].map((q) => new Matrix4().makeRotationY((q * Math.PI) / 2));

/** `solenne_cathedral`: the Sun Tower of the capital: a nave of four portals, a clock storey, an open belfry, an azure dome and the sun over it. */
function sunTower(ctx: SetPieceContext): PropGeo {
  const t = tiers3(); const S = SUN; const M = 'sun_marble' as const; const G = 'gilt_bronze' as const;
  const pale = '#f1e6cd'; const warm = '#e6d3ad'; const white = '#f8f1e2'; let pane = 0;
  const sq = (r: number): number => r * Math.SQRT2;
  for (const [k, parts] of t.entries()) {
    const near = k === 0;
    const cornice = (half: number, y: number, h: number, out: number): void => {
      parts.paint(white); lathe(parts, M, [[sq(half), y], [sq(half + out * 0.5), y + h * 0.35], [sq(half + out), y + h * 0.55], [sq(half + out), y + h], [sq(half - 0.4), y + h]], { segments: 4, smooth: false, phase: Math.PI / 4 }); parts.paint(null);
    };
    const box4 = (half: number, y0: number, y1: number, hex: string): void => { box(parts.paint(hex), M, 0, y0, 0, 2 * half, y1 - y0, 2 * half, 0, 0.05); parts.paint(null); };
    // three steps, the nave
    box4(S.step, -0.5, 0.24, '#d9ccb2'); box4(S.step - 0.26, 0.2, 0.48, '#dfd3ba'); box4(S.step - 0.52, 0.44, S.y0, '#d9ccb2');
    box4(S.nave, S.y0, S.y1, pale);
    for (const [q, m] of SIDES.entries()) {
      // a portal as high as two houses: an arch of white stone round glass, and doors of gilt at its foot
      const w = 2.5; const h = 6.0; const z = S.nave;
      const arch = new Shape(); arch.moveTo(-w / 2 - 0.42, 0); arch.lineTo(-w / 2 - 0.42, h - w / 2); arch.absarc(0, h - w / 2, w / 2 + 0.42, Math.PI, 0, true); arch.lineTo(w / 2 + 0.42, 0); arch.lineTo(w / 2, 0); arch.lineTo(w / 2, h - w / 2); arch.absarc(0, h - w / 2, w / 2, 0, Math.PI, false); arch.lineTo(-w / 2, 0); arch.lineTo(-w / 2 - 0.42, 0);
      parts.paint(white); extrude(parts, M, arch, 0.32, near ? 0.03 : 0, m.clone().multiply(trs(0, S.y0, z)), { curveSegments: near ? 14 : 7 }); parts.paint(null);
      const y = q === 0 ? S.y0 + 3.3 : S.y0 + 0.7; const top = S.y0 + h - w / 2;
      box(parts, 'stained_glass', 0, y, z + 0.02, w, top - y, 0.06, 0, 0.005, m);
      lathe(parts, 'stained_glass', [[w / 2, 0], [0.001, 0.005]], { segments: near ? 20 : 10, smooth: false }, m.clone().multiply(trs(0, top, z + 0.05)).multiply(new Matrix4().makeRotationX(Math.PI / 2)));
      parts.paint(GOLD);
      if (q === 0) {
        // azure leaves, gilt round their panels
        for (const s of [-1, 1]) {
          parts.paint('#2a4f86'); box(parts, 'timber', s * 0.62, S.y0, z + 0.03, 1.2, 3.1, 0.14, 0, 0.02, m); parts.paint(GOLD);
          if (k < 2) for (const yy of [0.3, 1.25, 2.2]) for (const [dx, dy, ww, hh] of [[0, 0, 0.9, 0.07], [0, 0.72, 0.9, 0.07], [-0.42, 0, 0.07, 0.76], [0.42, 0, 0.07, 0.76]] as const) box(parts, G, s * 0.62 + dx, S.y0 + yy + dy, z + 0.12, ww, hh, 0.06, 0, 0.01, m);
          if (near) lathe(parts, G, [[0.001, 0], [0.09, 0.03], [0.001, 0.09]], { segments: 6, smooth: false }, m.clone().multiply(trs(s * 0.16, S.y0 + 1.5, z + 0.11)).multiply(new Matrix4().makeRotationX(Math.PI / 2)));
        }
        box(parts, G, 0, S.y0 + 3.1, z + 0.05, 2.6, 0.24, 0.24, 0, 0.03, m);
      } else box(parts, G, 0, S.y0 + 0.5, z + 0.05, 2.6, 0.22, 0.24, 0, 0.03, m);
      if (k < 2) { for (const x of [-0.42, 0.42]) beam(parts, G, at(m, x, y, z + 0.08), at(m, x, top + 0.95, z + 0.08), 0.08, 0.08, 0.015, axis(m)); for (let yy = y + 0.9; yy < top + 0.2; yy += 0.95) beam(parts, G, at(m, -w / 2, yy, z + 0.08), at(m, w / 2, yy, z + 0.08), 0.07, 0.07, 0.015, axis(m)); }
      parts.paint(null);
      // engaged columns either side of it, gilt at the capital; a frieze of azure over them
      for (const x of [-2.55, 2.55]) {
        parts.paint(white); lathe(parts, M, [[0.4, S.y0], [0.36, S.y0 + 0.3], [0.31, S.y0 + 0.4], [0.27, S.y1 - 2.1]], { segments: near ? 12 : 6, smooth: true }, m.clone().multiply(trs(x, 0, z + 0.12)));
        parts.paint(GOLD); lathe(parts, G, [[0.28, S.y1 - 2.15], [0.44, S.y1 - 1.65], [0.44, S.y1 - 1.55]], { segments: near ? 10 : 6, smooth: false }, m.clone().multiply(trs(x, 0, z + 0.12)));
      }
      parts.paint(AZURE); box(parts, M, 0, S.y1 - 1.45, z + 0.02, 2 * z - 0.5, 1.0, 0.14, 0, 0.02, m); parts.paint(GOLD);
      if (near) for (let i = 0; i < 7; i++) lathe(parts, G, [[0.24, 0], [0.001, 0.05]], { segments: 8, smooth: false }, m.clone().multiply(trs((i - 3) * 0.92, S.y1 - 0.95, z + 0.09)).multiply(new Matrix4().makeRotationX(Math.PI / 2)));
      parts.paint(null);
      // the balustrade over the nave
      if (k < 2) { parts.paint(white); box(parts, M, 0, S.y1 + 1.45, S.nave + 0.2, 2 * S.nave + 0.6, 0.16, 0.34, 0, 0.03, m); for (let i = 0; i < 11; i++) box(parts, M, (i - 5) * 0.66, S.y1 + 0.75, S.nave + 0.2, 0.2, 0.72, 0.2, 0, 0.04, m); parts.paint(null); }
      // the clock storey: three lancets, and the sun's face over them
      const tz = S.tower;
      for (const x of [-1.35, 0, 1.35]) {
        const lh = x === 0 ? 2.6 : 2.1;
        box(parts, 'mist_glass', x, S.y1 + 1.0, tz + 0.02, 0.74, lh, 0.06, 0, 0.005, m, { uvOffset: [windowCode(ctx.seed & 0xffff, 1 + ((pane++) % 15)), lh / 2 - 1.4] });
        if (k === 2) continue;
        parts.paint(white); for (const d of [-0.45, 0.45]) box(parts, M, x + d, S.y1 + 0.9, tz + 0.04, 0.16, lh + 0.1, 0.2, 0, 0.03, m); box(parts, M, x, S.y1 + 1.0 + lh, tz + 0.05, 1.1, 0.24, 0.26, 0, 0.04, m);
        parts.paint(GOLD); box(parts, G, x, S.y1 + 1.0, tz + 0.06, 0.06, lh, 0.05, 0, 0.01, m); parts.paint(null);
      }
      const face = m.clone().multiply(trs(0, S.y2 - 2.75, tz + 0.02)); const flat = face.clone().multiply(new Matrix4().makeRotationX(Math.PI / 2));
      parts.paint(AZURE); lathe(parts, M, [[1.72, 0], [1.72, 0.1], [0.001, 0.11]], { segments: near ? 28 : 14, smooth: false }, flat);
      parts.paint(GOLD); lathe(parts, G, [[1.62, 0.1], [1.62, 0.2], [1.86, 0.2], [1.86, 0]], { segments: near ? 28 : 14, smooth: false }, flat);
      lathe(parts, G, [[0.62, 0.1], [0.56, 0.24], [0.001, 0.3]], { segments: near ? 18 : 10, smooth: true }, flat);
      for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; const l = i % 3 === 0 ? 1.52 : 1.16; const f = face.clone().multiply(trs(0, 0, 0.13)); if (k < 2 || i % 3 === 0) beam(parts, G, at(f, Math.sin(a) * 0.62, Math.cos(a) * 0.62, 0), at(f, Math.sin(a) * l, Math.cos(a) * l, 0), i % 3 === 0 ? 0.17 : 0.1, 0.06, 0.015, axis(m)); }
      parts.paint(null);
      // long colours down the corners of the tower
      const d = axis(m); const x = at(m, 1, 0, 0); const o = at(m, 0, 0, 0); const dir: V3 = [x[0] - o[0], 0, x[2] - o[2]];
      if (k < 2) for (const u of [-2.25, 2.25]) standard(parts, 'banner_cloth', '#28538f', '#e6b955', at(m, u, S.y2 - 0.5, tz + 0.2), dir, d, 0.78, 4.2);
    }
    cornice(S.nave, S.y1 - 0.42, 0.9, 0.5); box4(S.tower, S.y1, S.y2, warm); cornice(S.tower, S.y2 - 0.35, 0.95, 0.55);
    // four obelisks at the corners of the nave
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
      const c = trs(sx * (S.nave + 0.12), S.y1 + 0.4, sz * (S.nave + 0.12));
      parts.paint(white); lathe(parts, M, [[0.55, 0], [0.55, 1.15], [0.36, 1.3], [0.2, 3.6], [0.001, 4.0]], { segments: 4, smooth: false, phase: Math.PI / 4 }, c);
      parts.paint(GOLD); lathe(parts, G, [[0.001, 3.8], [0.2, 4.05], [0.001, 4.35]], { segments: 6, smooth: false }, c); parts.paint(null);
    }
    // the belfry: eight columns, open to all the winds
    const y0 = S.y2 + 0.6; const seg = near ? 24 : k === 1 ? 16 : 8;
    parts.paint(pale); lathe(parts, M, [[S.bell + 0.35, y0 - 0.05], [S.bell + 0.35, y0 + 0.4], [0.001, y0 + 0.42]], { segments: seg, smooth: false });
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + Math.PI / 8; parts.paint(white); lathe(parts, M, [[0.33, y0 + 0.4], [0.24, y0 + 0.7], [0.21, S.y3 - 0.75], [0.36, S.y3 - 0.3]], { segments: near ? 10 : 5, smooth: true }, trs(Math.cos(a) * S.bell, 0, Math.sin(a) * S.bell)); }
    parts.paint(white); lathe(parts, M, [[S.bell - 0.35, S.y3 - 0.32], [S.bell + 0.35, S.y3 - 0.32], [S.bell + 0.35, S.y3], [S.bell + 0.75, S.y3 + 0.3], [S.bell + 0.75, S.y3 + 0.55], [S.dome, S.y3 + 0.6]], { segments: seg, smooth: false });
    lathe(parts, M, [[0.001, S.y3 - 0.3], [S.bell - 0.3, S.y3 - 0.32]], { segments: seg, smooth: false }); parts.paint(null);
    // the dome, its ribs, the lantern on it
    parts.paint(AZURE); const n = near ? 9 : 5; const dome = (u: number): readonly [number, number] => [Math.cos((u * Math.PI) / 2) * S.dome, S.y3 + 0.6 + Math.sin((u * Math.PI) / 2) * (S.y4 - S.y3 - 0.6)];
    lathe(parts, 'slate_roof', Array.from({ length: n }, (_, i) => dome((i / (n - 1)) * 0.86)), { segments: seg, smooth: true });
    parts.paint(GOLD);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; for (let j = 0; j < 5; j++) { const [r0, h0] = dome(j * 0.172); const [r1, h1] = dome((j + 1) * 0.172); beam(parts, G, [Math.cos(a) * r0, h0, Math.sin(a) * r0], [Math.cos(a) * r1, h1, Math.sin(a) * r1], 0.17, 0.12, 0.02, [Math.cos(a), 0.4, Math.sin(a)]); } }
    const yl = S.y4 - 0.35;
    lathe(parts, G, [[0.95, yl - 0.1], [0.95, yl + 0.15], [0.7, yl + 0.2]], { segments: 8, smooth: false }); parts.paint(null);
    lathe(parts, 'glass_warm', [[0.58, yl + 0.18], [0.58, yl + 1.35]], { segments: 8, smooth: false });
    parts.paint(GOLD); lathe(parts, G, [[0.85, yl + 1.35], [0.8, yl + 1.55], [0.3, yl + 2.1], [0.09, yl + 2.5], [0.07, S.sun]], { segments: 8, smooth: false });
    if (k < 2) for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.39; beam(parts, G, [Math.cos(a) * 0.66, yl + 0.18, Math.sin(a) * 0.66], [Math.cos(a) * 0.66, yl + 1.4, Math.sin(a) * 0.66], 0.09, 0.09, 0.015); }
    // the lamp over the doors: the light of the square
    const l = spLights('solenne_cathedral')[0]!;
    beam(parts, G, [0, l.y + 1.5, S.nave], [0, l.y + 1.5, l.z + 0.1], 0.14, 0.14, 0.03); beam(parts, G, [0, l.y + 0.6, l.z], [0, l.y + 1.5, l.z], 0.06, 0.06, 0.01); beam(parts, G, [0, l.y + 0.5, S.nave], [0, l.y + 1.45, l.z - 0.4], 0.1, 0.1, 0.02);
    lathe(parts, G, [[0.42, 0.42], [0.5, 0.46], [0.12, 0.8], [0.001, 0.82]], { segments: 6, smooth: false }, trs(l.x, l.y, l.z)); parts.paint(null);
    lathe(parts, 'glass_warm', [[0.001, -0.46], [0.26, -0.44], [0.4, 0.42], [0.001, 0.44]], { segments: 6, smooth: false }, trs(l.x, l.y, l.z));
  }
  return finish(t, ['sun_marble', 'gilt_bronze', 'stained_glass', 'slate_roof', 'timber', 'mist_glass', 'glass_warm', 'banner_cloth']);
}

/** A point of a side's frame in the landmark's, and which way that side looks. */
const at = (m: Matrix4, x: number, y: number, z: number): V3 => { const v = new Vector3(x, y, z).applyMatrix4(m); return [v.x, v.y, v.z]; };
const axis = (m: Matrix4): V3 => { const v = new Vector3(0, 0, 1).transformDirection(m); return [v.x, v.y, v.z]; };

/** What moves over the capital: the sun on its tower, the great bell under it, and the doves that have the tower to themselves. */
function overTheCity(): MoverSpec[] {
  const sun = new Parts(); const G = 'gilt_bronze' as const;
  const flat = new Matrix4().makeRotationX(Math.PI / 2);
  sun.paint(GOLD);
  lathe(sun, G, [[1.5, -0.13], [2.15, -0.13], [2.15, 0.13], [1.5, 0.13], [1.5, -0.13]], { segments: 32, smooth: false }, flat);
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; const l = i % 2 === 0 ? 3.9 : 3.0; const w = i % 2 === 0 ? 0.3 : 0.2; const c = Math.cos(a); const s = Math.sin(a);
    const P = (r: number, o: number, z: number): V3 => [c * r - s * o, s * r + c * o, z];
    for (const z of [0.1, -0.1]) { const n: V3 = [0, 0, Math.sign(z)]; const [A, B, C] = [P(2.1, -w, z), P(2.1, w, z), P(l, 0, 0)]; sun.tri(G, z > 0 ? [...A, ...C, ...B] : [...A, ...B, ...C], n, [0, 0, 0.5, 1, 1, 0]); } }
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.2; beam(sun, G, [Math.cos(a) * 1.0, Math.sin(a) * 1.0, 0], [Math.cos(a) * 1.55, Math.sin(a) * 1.55, 0], 0.12, 0.12, 0.02, [0, 0, 1]); }
  sun.paint('#ffd98a'); lathe(sun, 'glass_warm', [[0.001, -0.3], [0.8, -0.2], [1.08, 0], [0.8, 0.2], [0.001, 0.3]], { segments: 20, smooth: true }, flat); sun.paint(null);
  const bell = new Parts(); bell.paint(GOLD);
  lathe(bell, G, [[0.001, 0], [0.24, -0.02], [0.52, -0.22], [0.66, -0.8], [0.82, -1.35], [1.12, -1.75], [1.0, -1.75], [0.7, -1.3], [0.001, -1.2]], { segments: 18, smooth: true });
  beam(bell, G, [0, -1.0, 0], [0, -1.75, 0], 0.12, 0.12, 0.02); lathe(bell, G, [[0.001, -2.0], [0.17, -1.86], [0.001, -1.7]], { segments: 8, smooth: true }); beam(bell, G, [-0.9, 0.08, 0], [0.9, 0.08, 0], 0.18, 0.18, 0.03); bell.paint(null);
  const doves = new Parts(); doves.paint('#fbf8f0');
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU * 0.62 + (hash2(i, 3, 9) - 0.5) * 0.3; const r = 8.2 + hash2(i, 5, 9) * 3.4; const y = (hash2(i, 7, 9) - 0.5) * 3.2; const u = 0.5 + hash2(i, 9, 9) * 0.4;
    const m = trs(Math.cos(a) * r, y, Math.sin(a) * r, -a + Math.PI).multiply(new Matrix4().makeRotationZ(0.25)); const v = (x: number, yy: number, z: number): V3 => at(m, x, yy, z);
    const both = (A: V3, B: V3, C: V3): void => { doves.tri('plaster', [...A, ...B, ...C], [0, 1, 0], [0, 0, 0.1, 0, 0, 0.1]); doves.tri('plaster', [...A, ...C, ...B], [0, -1, 0], [0, 0, 0.1, 0, 0, 0.1]); };
    both(v(0, 0, 0.26), v(0.06, 0, -0.24), v(-0.06, 0, -0.24));
    for (const s of [-1, 1]) { both(v(0, 0.02, 0.12), v(s * 0.42, u * 0.2, 0.05), v(0, 0.02, -0.1)); both(v(s * 0.42, u * 0.2, 0.05), v(s * 0.78, u * 0.12, -0.16), v(0, 0.02, -0.1)); }
    both(v(0, 0, -0.18), v(0.11, 0, -0.42), v(-0.11, 0, -0.42));
  }
  doves.paint(null);
  return [
    { id: 'sun', parts: sun, pose: (s, o) => { o.y = SUN.sun; o.ry = s * 0.22; } },
    { id: 'bell', parts: bell, pose: (s, o) => { o.y = SUN.y3 - 0.45; o.rz = Math.sin(s * 1.5) * 0.2 * Math.max(0, Math.sin(s * 0.07)); } },
    { id: 'doves', parts: doves, pose: (s, o) => { o.y = 19 + Math.sin(s * 0.13) * 3; o.ry = -s * 0.3; o.rx = Math.sin(s * 0.11) * 0.07; } },
  ];
}

export const CAPITAL_SET: BiomeSet = {
  biome: 'capital',
  building: CAPITAL_BUILDING,
  props: CAPITAL_PROPS,
  trees: [
    { kind: 'tree_oak', shape: { ...TREE_SHAPES.oak, height: 0.8 }, bark: 'grove_bark', leaf: 'grove_leaf_canopy', weight: 0.7 },
    { kind: 'tree_birch', shape: TREE_SHAPES.birch, bark: 'grove_bark', leaf: 'grove_leaf_canopy', weight: 0.3 },
  ],
  rock: 'plaza_pale_stone',
  tallGrass: 'tall_grass',
  tuft: 'tall_grass',
  bushLeaf: 'grove_leaf_canopy',
  flower: 'plaster',
  density: { treeMargin: 0.024, treeInterior: 0.02, rock: 0.003, bush: 0.024, flower: 0.018, tuft: 0.18, tallGrass: 2.2 },
  boundary: 'wall',
  accent: 'stained_glass',
  dress: ['banner_cloth', 'laurel_leaf'],
  movers: { solenne_cathedral: overTheCity },
  setPieces: { solenne_cathedral: sunTower },
};
