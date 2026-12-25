/**
 * §10.5.4 — the `cinder` set (Cinderhold, Ash Route): brick-and-basalt houses with charred-timber lintels, iron
 * grates, braziers, scoria boulders, dead ash trees; set-pieces `cinder_caldera` (the Emberlitt Forge: a hearth of lava under a
 * hood and a stack) and `ash_lava_bridge` (a stone arch over a lava channel between two fire bowls).
 */
import { Matrix4, Shape, Vector3 } from 'three/webgpu';
import { Parts, beam, box, card, extrude, lathe, strip, trs } from '../geo.js';
import { SET_PIECE_EXTENT } from '../layout.js';
import { toAndFro, type MoverSpec } from '../movers.js';
import { createPrng } from '../prng.js';
import type { BuildingStyle } from './buildings.js';
import { addPropTier, brinks, disposeProp, finish, spLights, tiers3 } from './common.js';
import { TREE_SHAPES, buildRock, rootArm } from './nature.js';
import { EMBER, buildBrazier, type PropStyle } from './props.js';
import type { BiomeSet, SetPieceContext } from './set.js';
import type { PropGeo } from '../types.js';

const TAU = Math.PI * 2;

export const CINDER_BUILDING: BuildingStyle = {
  wall: 'forge_brick', upperWall: 'plaster', frame: null, plinth: 'cinder_basalt', door: 'timber', glass: 'iron_grate', litGlass: 'glass_warm',
  sill: 'cinder_basalt', trim: 'charred_timber', chimney: 'forge_brick', metal: 'iron_grate', greenery: null,
  roofs: { slate: 'slate_roof', thatch: 'charred_timber', tile: 'slate_roof', plate: 'slate_roof' },
  storey: 2.8, pitchDeg: 34, overhang: 0.35, stoneBand: 0.9,
  // brick below, limewash above that the soot has got at, slates gone brown with iron; one bright door each, so people find home in the smoke
  paints: [
    { forge_brick: '#7a4736', plaster: '#c99a5e', slate_roof: '#4d4246', timber: '#2f6b70' },
    { forge_brick: '#5e4a45', plaster: '#b7654a', slate_roof: '#5c4640', timber: '#c9952f' },
    { forge_brick: '#8a5b3f', plaster: '#a89a8a', slate_roof: '#46474f', timber: '#a8452c' },
    { forge_brick: '#6a3f38', plaster: '#d2ad79', slate_roof: '#544341', timber: '#2f6b70' },
    { forge_brick: '#74584c', plaster: '#8f5a48', slate_roof: '#474045', timber: '#d0a444' },
  ],
  grandPaint: { forge_brick: '#5a3d38', plaster: '#8e3f2c', slate_roof: '#3e383c', timber: '#c9952f' },
  cornice: { surface: 'forge_brick', color: '#4b3530' },
  banner: { surface: 'prayer_silk', cloth: '#8c2618', mark: '#f0ac34' },
  keepTrim: true,
  stacks: 1.7, monitor: { light: 'coal_glow' },
};

export const CINDER_PROPS: PropStyle = {
  wood: 'charred_timber', metal: 'iron_grate', stone: 'cinder_basalt', housingGlass: 'glass_warm', glow: 'coal_glow', crystal: 'lava_glow', candle: 'glass_warm',
  cloth: 'charred_timber', canvas: 'plaster', awning: ['#9c3d24', '#d9c39a'], soil: 'cinder_ash_soil', leaf: 'tall_grass', rock: 'cinder_scoria', water: 'lava_glow',
};

/**
 * The Emberlitt Forge (`cinder_caldera`), in metres over the square. It stands inside its own collider (content: a box 3.9 m each way, a
 * trainer's half width off it), so what looks like stone there is stone.
 */
const FORGE = Object.freeze({
  /** the hearth: half its outer and inner side, the top of its wall, of the lava in it */
  half: 3.55, pool: 2.35, rim: 0.95, lava: 0.62,
  /** the four piers' middles and size, the height they carry the hood at */
  pier: 2.95, pierW: 1.2, piers: 4.1,
  /** the hood: half its side at its foot and neck, and those heights; the stack's top */
  foot: 3.45, footY: 4.85, neck: 1.72, neckY: 9.1, top: 19.2,
});

/** Four sides of a square, each its own frame with +z out of it. */
const SIDES = [0, 1, 2, 3].map((q) => new Matrix4().makeRotationY((q * Math.PI) / 2));

/** The Emberlitt Forge: a hearth of lava between four piers, a hood over it, and the stack the whole town steers by. */
function emberlitt(ctx: SetPieceContext): PropGeo {
  const p = createPrng(ctx.seed);
  const t = tiers3(); const F = FORGE;
  const brick = '#7d4636'; const dark = '#4b3530'; const pale = '#d3c2a2';
  const sq = (r: number): number => r * Math.SQRT2;
  for (const [k, parts] of t.entries()) {
    const near = k === 0;
    // the hearth: four walls of basalt round the pool, a course of brick over them, an iron lip
    for (const [q, m] of SIDES.entries()) {
      const w = q % 2 === 0 ? 2 * F.half : 2 * F.pool; const d = F.half - F.pool;
      box(parts, 'cinder_basalt', 0, -0.5, F.pool + d / 2, w, F.rim + 0.36, d, 0, 0.06, m);
      box(parts.paint(dark), 'forge_brick', 0, F.rim - 0.15, F.pool + d / 2, w + 0.06, 0.15, d + 0.08, 0, 0.03, m); parts.paint(null);
      if (k < 2) box(parts, 'iron_grate', 0, F.rim - 0.12, F.pool + 0.05, 2 * F.pool, 0.18, 0.14, 0, 0.03, m);
    }
    box(parts, 'lava_glow', 0, F.lava - 0.2, 0, 2 * F.pool + 0.04, 0.2, 2 * F.pool + 0.04, 0, 0.01);
    // piers with iron straps, arches between them, the cornice the hood sits on
    for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
      const [x, z] = [sx * F.pier, sz * F.pier];
      parts.paint(brick); box(parts, 'forge_brick', x, F.rim, z, F.pierW, F.piers - F.rim, F.pierW, 0, 0.05); parts.paint(null);
      for (const y of k < 2 ? [1.45, 2.95] : []) box(parts, 'iron_grate', x, y, z, F.pierW + 0.1, 0.16, F.pierW + 0.1, 0, 0.02);
      box(parts, 'cinder_basalt', x, F.piers - 0.12, z, F.pierW + 0.24, 0.3, F.pierW + 0.24, 0, 0.05);
    }
    const arch = new Shape(); const span = F.pier - F.pierW / 2;
    arch.moveTo(-F.pier, 0); arch.lineTo(-F.pier, 1.75); arch.lineTo(F.pier, 1.75); arch.lineTo(F.pier, 0); arch.lineTo(span, 0);
    arch.absellipse(0, 0, span, 1.15, 0, Math.PI, false, 0); arch.lineTo(-F.pier, 0);
    parts.paint(brick);
    for (const m of SIDES) extrude(parts, 'forge_brick', arch, 0.8, near ? 0.03 : 0, m.clone().multiply(trs(0, F.piers - 1.0, F.pier - 0.4)), { curveSegments: near ? 14 : 6 });
    parts.paint(null);
    lathe(parts, 'cinder_basalt', [[sq(F.pier), F.piers + 0.55], [sq(F.foot + 0.2), F.piers + 0.62], [sq(F.foot + 0.2), F.footY - 0.02], [sq(F.foot), F.footY]], { segments: 4, smooth: false, phase: Math.PI / 4 });
    // under the hood: soot, red with what lies beneath
    box(parts, 'lava_crust', 0, F.piers + 0.62, 0, 2 * F.pier, 0.12, 2 * F.pier, 0, 0.01);
    // the hood, ribbed and strapped
    parts.paint(dark);
    lathe(parts, 'forge_brick', [[sq(F.foot), F.footY], [sq(F.foot - 0.12), F.footY + 0.5], [sq(F.neck), F.neckY]], { segments: 4, smooth: false, phase: Math.PI / 4 });
    parts.paint(null);
    const half = (y: number): number => F.foot - 0.12 + ((F.neck - F.foot + 0.12) * (y - F.footY - 0.5)) / (F.neckY - F.footY - 0.5);
    for (const y of [5.9, 7.3, 8.6]) lathe(parts, 'iron_grate', [[sq(half(y) + 0.02), y - 0.1], [sq(half(y) + 0.07), y], [sq(half(y + 0.1) + 0.02), y + 0.1]], { segments: 4, smooth: false, phase: Math.PI / 4 });
    if (k < 2) for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) beam(parts, 'iron_grate', [sx * F.foot, F.footY + 0.2, sz * F.foot], [sx * F.neck, F.neckY, sz * F.neck], 0.24, 0.24, 0.03);
    // four louvres a side: the fire looks out of them
    const lean = Math.atan2(half(6) - half(8), 2);
    for (const m of SIDES) for (const x of [-1.35, -0.45, 0.45, 1.35]) {
      const y = 6.15; const at = m.clone().multiply(trs(x, y, half(y))).multiply(new Matrix4().makeRotationX(-lean));
      box(parts.paint(EMBER), 'coal_glow', 0, 0, -0.03, 0.34, 0.85, 0.1, 0, 0.01, at); parts.paint(null);
      if (k < 2) { box(parts, 'iron_grate', 0, -0.09, 0, 0.52, 0.1, 0.2, 0, 0.02, at); box(parts, 'iron_grate', 0, 0.84, 0.02, 0.6, 0.12, 0.3, 0, 0.02, at); }
      if (near) for (const s of [-1, 1]) box(parts, 'iron_grate', s * 0.22, 0, 0, 0.09, 0.88, 0.16, 0, 0.015, at);
    }
    // the gallery round its neck
    lathe(parts, 'iron_grate', [[1.6, F.neckY - 0.35], [2.75, F.neckY], [2.75, F.neckY + 0.12], [1.5, F.neckY + 0.12]], { segments: 8, smooth: false, phase: Math.PI / 8 });
    if (k < 2) {
      const seg = 16;
      for (const y of [0.62, 1.12]) for (let i = 0; i < seg; i++) { const [a0, a1] = [(i / seg) * TAU, ((i + 1) / seg) * TAU]; beam(parts, 'iron_grate', [Math.cos(a0) * 2.6, F.neckY + y, Math.sin(a0) * 2.6], [Math.cos(a1) * 2.6, F.neckY + y, Math.sin(a1) * 2.6], 0.06, 0.06, 0.01); }
      for (let i = 0; i < seg; i += 2) { const a = (i / seg) * TAU; beam(parts, 'iron_grate', [Math.cos(a) * 2.6, F.neckY + 0.1, Math.sin(a) * 2.6], [Math.cos(a) * 2.6, F.neckY + 1.14, Math.sin(a) * 2.6], 0.07, 0.07, 0.01); }
    }
    // the stack: brick, two bands of limewash, hoops, a corbelled crown with the fire in its slits
    const seg = near ? 18 : k === 1 ? 12 : 8;
    const r = (y: number): number => 1.5 - 0.42 * Math.pow((y - F.neckY) / (F.top - F.neckY), 0.8);
    const ring = (y0: number, y1: number, out: number, hex: string | null, s: 'forge_brick' | 'iron_grate' | 'cinder_basalt'): void => { parts.paint(hex); lathe(parts, s, [[r(y0) + out, y0], [r(y1) + out, y1]], { segments: seg, smooth: true }); parts.paint(null); };
    ring(F.neckY, 13.6, 0, brick, 'forge_brick'); ring(13.6, 14.9, 0.02, pale, 'forge_brick'); ring(14.9, 16, 0, brick, 'forge_brick'); ring(16, 17.1, 0.02, pale, 'forge_brick'); ring(17.1, 18.1, 0, brick, 'forge_brick');
    for (const y of [10.9, 12.4, 13.6, 17.1]) lathe(parts, 'iron_grate', [[r(y), y - 0.09], [r(y) + 0.08, y - 0.06], [r(y) + 0.08, y + 0.06], [r(y), y + 0.09]], { segments: seg, smooth: false });
    parts.paint(dark);
    lathe(parts, 'forge_brick', [[r(18.1), 18.05], [1.4, 18.35], [1.52, 18.4], [1.52, 18.9], [1.6, 18.95], [1.6, F.top], [1.12, F.top], [1.05, 18.6]], { segments: seg, smooth: false }); parts.paint(null);
    lathe(parts, 'coal_glow', [[1.06, 18.7], [0.001, 18.72]], { segments: 8, smooth: false });
    const n = near ? 9 : 6;
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU; box(parts.paint(EMBER), 'coal_glow', Math.sin(a) * 1.5, 18.47, Math.cos(a) * 1.5, k === 2 ? 0.6 : 0.42, 0.34, 0.1, a, 0.01); }
    parts.paint(null);
    // the skip's rails: up the east side to the gallery
    for (const z of [-0.42, 0.42]) beam(parts, 'iron_grate', [SKIP[0][0], 0.7, z], [SKIP[0][0], SKIP[0][1], z], 0.11, 0.13, 0.02, [1, 0, 0]);
    for (let i = 0; i + 1 < SKIP.length; i++) { const [u, v] = [SKIP[i]!, SKIP[i + 1]!]; for (const z of [-0.42, 0.42]) beam(parts, 'iron_grate', [u[0], u[1], z], [v[0], v[1], z], 0.11, 0.13, 0.02, [1, 0, 0]); }
    if (k < 2) for (const y of [1.6, 2.6, 3.6, 4.6]) beam(parts, 'charred_timber', [SKIP[0]![0] - 0.06, y, -0.55], [SKIP[0]![0] - 0.06, y, 0.55], 0.14, 0.1, 0.02);
    if (k < 2) {
      for (const z of [-0.5, 0.5]) beam(parts, 'iron_grate', [2.3, F.neckY, z], [2.05, F.neckY + 2.3, z * 0.5], 0.11, 0.11, 0.02);
      beam(parts, 'iron_grate', [1.98, F.neckY + 2.25, -0.4], [1.98, F.neckY + 2.25, 0.4], 0.12, 0.12, 0.02);
    }
  }
  // a cooled skin packed along the pool's edge, thinning to a few rafts: the hot middle stays open
  for (let i = 0; i < 15; i++) {
    const rim = i < 11; const a = rim ? (i / 11) * TAU + (p.next() - 0.5) * 0.3 : p.next() * TAU;
    const e = Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))); const at = rim ? (F.pool - 0.38 - p.next() * 0.2) / e : 0.5 + p.next() * 0.9;
    const g = buildRock('lava_crust', ctx.seed + i, { size: rim ? 0.52 + p.next() * 0.24 : 0.24 + p.next() * 0.16, squash: 0.26, elongate: rim ? 1.7 : 1.3, cuts: [3, 4] });
    const m = trs(Math.cos(a) * at, F.lava + 0.02, Math.sin(a) * at, p.next() * TAU);
    t.forEach((parts, k) => { if (k < 2) addPropTier(parts, g, k as 0 | 1 | 2, m); });
    disposeProp(g);
  }
  // the third column: 4,100 names in slate along the hearth's south and west walls
  for (const parts of [t[0], t[1]]) for (const m of [SIDES[0]!, SIDES[3]!]) for (let i = 0; i < 6; i++) {
    const x = (i - 2.5) * 1.1;
    parts.paint('#2c2b31'); box(parts, 'slate_roof', x, 0.06, F.half + 0.02, 0.94, 0.62, 0.05, 0, 0.012, m); parts.paint(null);
    if (parts !== t[0]) continue;
    parts.paint('#b9ae98');
    for (let l = 0; l < 7; l++) { const w = 0.62 + 0.18 * p.next(); const q = (dx: number): [number, number, number] => { const v = new Vector3(x + dx, 0.6 - l * 0.075, F.half + 0.05).applyMatrix4(m); return [v.x, v.y, v.z]; }; const f = new Vector3(0, 0, 1).applyMatrix4(m); strip(parts, 'plaster', q(-w / 2), q(w / 2), 0.026, [f.x, f.y, f.z]); }
    parts.paint(null);
  }
  const geo = finish(t, ['forge_brick', 'cinder_basalt', 'iron_grate', 'coal_glow', 'lava_glow', 'lava_crust', 'charred_timber', 'slate_roof', 'plaster']);
  geo.lod0.userData['chimney'] = { setPiece: 'cinder_caldera', at: [0, F.top, 0], size: 3 };
  return geo;
}

/** The way of the skip, foot to tip (x, y; it runs in the plane z = 0 on the forge's east side). It waits over everybody's head: its tub is wider than the hearth's wall. */
const SKIP = [[3.78, 2.45], [3.78, 5.0], [2.55, 9.6]] as const;

/** The skip that feeds the forge: up with its load, a tip into the throat, down again for more. */
function emberlittSkip(): MoverSpec[] {
  const g = new Parts();
  lathe(g, 'iron_grate', [[sq2(0.3), 0], [sq2(0.44), 0.78], [sq2(0.48), 0.8], [sq2(0.48), 0.86], [sq2(0.4), 0.8]], { segments: 4, smooth: false, phase: Math.PI / 4 }, trs(0.12, 0, 0));
  box(g, 'cinder_scoria', 0.12, 0.62, 0, 0.72, 0.16, 0.72, 0, 0.05);
  for (const z of [-0.42, 0.42]) for (const y of [0.16, 0.66]) lathe(g, 'iron_grate', [[0.11, -0.04], [0.11, 0.04]], { segments: 8, smooth: false, capTop: true, capBottom: true }, trs(-0.12, y, z).multiply(new Matrix4().makeRotationX(Math.PI / 2)));
  beam(g, 'iron_grate', [0.12, 0.8, -0.44], [0.12, 1.15, 0], 0.05, 0.05, 0.01, [1, 0, 0]); beam(g, 'iron_grate', [0.12, 0.8, 0.44], [0.12, 1.15, 0], 0.05, 0.05, 0.01, [1, 0, 0]);
  const l0 = SKIP[1]![1] - SKIP[0]![1]; const l1 = Math.hypot(SKIP[2]![0] - SKIP[1]![0], SKIP[2]![1] - SKIP[1]![1]); const L = l0 + l1;
  const slope = Math.atan2(SKIP[1]![0] - SKIP[2]![0], SKIP[2]![1] - SKIP[1]![1]);
  return [{
    id: 'skip', parts: g,
    pose: (s, o) => {
      const u = toAndFro(s, 26, 0.1) * L;
      const v = Math.max(0, (u - l0) / l1); const bend = Math.min(1, v * 6);
      o.x = u < l0 ? SKIP[0]![0] : SKIP[1]![0] + (SKIP[2]![0] - SKIP[1]![0]) * v;
      o.y = u < l0 ? SKIP[0]![1] + u : SKIP[1]![1] + (SKIP[2]![1] - SKIP[1]![1]) * v;
      o.rz = slope * bend + Math.max(0, (v - 0.9) / 0.1) * 0.9;      // at the top it tips
    },
  }];
}
const sq2 = (r: number): number => r * Math.SQRT2;

/**
 * `ash_lava_bridge`: the basalt bridge that carries the road over the gorge content cut there: flags on the road, a parapet wherever the
 * ground beside it falls away, under each a wall with its arch down to the lava, and a fire bowl at each end (the two lights).
 */
function lavaBridge(ctx: SetPieceContext): PropGeo {
  const t = tiers3(); const p = createPrng(ctx.seed);
  const HW = SET_PIECE_EXTENT.ash_lava_bridge.hw - 1.6; const road = (x: number): number => Math.max(ctx.ground(x, -1.6), ctx.ground(x, 0), ctx.ground(x, 1.6));
  let [a0, a1] = [Infinity, -Infinity];
  for (const s of [-1, 1]) for (const [x0, x1] of brinks(ctx.ground, s * 2.9, HW, 1.1, 0.35)) {
    a0 = Math.min(a0, x0); a1 = Math.max(a1, x1);
    const len = x1 - x0; const mid = (x0 + x1) / 2; const y = road(mid); const n = Math.max(1, Math.round(len / 1.4)); const step = len / n;
    // where the drop is deepest the arch opens
    let deep = x0; for (let x = x0; x <= x1; x += 0.5) if (ctx.ground(x, s * 2.9) < ctx.ground(deep, s * 2.9) - 0.3) deep = x;
    let wide = 0; for (let x = x0; x <= x1; x += 0.25) if (ctx.ground(x, s * 2.9) < y - 5) { wide += 0.25; deep = deep < x ? deep : x; }
    const c = Math.min(x1 - 1.9, Math.max(x0 + 1.9, deep + wide / 2)); const r = Math.max(1.2, Math.min(2.3, wide / 2 - 0.2)); const z = s * 2.52;
    for (const [k, parts] of t.entries()) {
      // the parapet: posts, blocks between them a little uneven, a coping along the top
      if (k === 0) for (let i = 0; i < n; i++) box(parts, 'cinder_basalt', x0 + (i + 0.5) * step, y - 0.3, z, step - 0.06, 0.96 + p.next() * 0.06, 0.34, 0, 0.05);
      else box(parts, 'cinder_basalt', mid, y - 0.3, z, len, 0.98, 0.34, 0, 0.05);
      box(parts, 'forge_brick', mid, y + 0.66, z, len, 0.1, 0.48, 0, 0.03);
      for (const x of [x0, x1]) { box(parts, 'cinder_basalt', x, y - 0.6, z, 0.62, 1.62, 0.62, 0, 0.06); if (k < 2) box(parts, 'forge_brick', x, y + 1.02, z, 0.74, 0.12, 0.74, 0, 0.03); }
      // the wall under it, to the lava, with the arch as a shadow in it
      const wall = new Shape(); wall.moveTo(x0 + 0.1, 0); wall.lineTo(x0 + 0.1, -9.6); wall.lineTo(c - r, -9.6); wall.lineTo(c - r, -4.4);
      for (let i = 0; i <= 8; i++) { const a = Math.PI - (i / 8) * Math.PI; wall.lineTo(c + Math.cos(a) * r, -4.4 + Math.sin(a) * r); }
      wall.lineTo(c + r, -9.6); wall.lineTo(x1 - 0.1, -9.6); wall.lineTo(x1 - 0.1, 0); wall.lineTo(x0 + 0.1, 0);
      extrude(parts, 'cinder_basalt', wall, 0.36, 0.03, trs(0, y - 0.28, z - 0.18), { curveSegments: 4 });
      if (k < 2) for (let i = 0; i < 9; i++) {
        const a = Math.PI - ((i + 0.5) / 9) * Math.PI; const m = trs(c + Math.cos(a) * (r + 0.2), y - 0.28 - 4.4 + Math.sin(a) * (r + 0.2), z).multiply(new Matrix4().makeRotationZ(a - Math.PI / 2));
        box(parts, 'forge_brick', 0, -0.24, 0, ((r + 0.2) * Math.PI) / 9 - 0.05, i === 4 ? 0.66 : 0.48, 0.46, 0, 0.03, m);
      }
    }
  }
  // flags over the crossing, a hand's breadth over the ash at most
  if (a1 > a0) for (const [k, parts] of t.entries()) {
    const n = k === 0 ? Math.round((a1 - a0) / 0.8) : Math.round((a1 - a0) / 2.4); const step = (a1 - a0) / n;
    for (let i = 0; i < n; i++) { const x = a0 + (i + 0.5) * step; for (const s of k === 0 ? [-1, 0, 1] : [0]) box(parts, 'forge_brick', x, road(x) - 0.12, s * 1.46, step - 0.04, 0.16 + (k === 0 ? p.next() * 0.02 : 0), k === 0 ? 1.42 : 4.4, 0, 0.02); }
  }
  for (const l of spLights('ash_lava_bridge')) {
    const g = buildBrazier(ctx.set.props, 1);
    const m = new Matrix4().makeTranslation(l.x, l.y - 1.02, l.z);
    t.forEach((parts, i) => addPropTier(parts, g, i as 0 | 1 | 2, m));
    t.forEach((parts) => box(parts, 'cinder_basalt', l.x, ctx.ground(l.x, l.z) - 0.2, l.z, 0.8, l.y - 1.02 - ctx.ground(l.x, l.z) + 0.2, 0.8, 0, 0.05));
    disposeProp(g);
  }
  return finish(t, ['cinder_basalt', 'forge_brick', 'iron_grate', 'coal_glow']);
}

export const CINDER_SET: BiomeSet = {
  biome: 'cinder',
  building: CINDER_BUILDING,
  props: CINDER_PROPS,
  trees: [
    { kind: 'tree_dead', shape: TREE_SHAPES.dead, bark: 'charred_timber', leaf: 'tall_grass', weight: 1 },
  ],
  rock: 'cinder_scoria',
  tallGrass: 'tall_grass',
  tuft: 'tall_grass',
  bushLeaf: null,
  flower: null,
  density: { treeMargin: 0.012, treeInterior: 0.01, rock: 0.012, bush: 0, flower: 0, tuft: 0.08, tallGrass: 2.0 },
  boundary: 'rocks',
  accent: 'lava_glow',
  dress: ['prayer_silk', 'lava_crust'],
  setPieces: { cinder_caldera: emberlitt, ash_lava_bridge: lavaBridge },
  movers: { cinder_caldera: emberlittSkip },
};

export { card, rootArm };
