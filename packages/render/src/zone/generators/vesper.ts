/**
 * §10.5.4 — the `vesper` set (Vesperveil, Hollow Route, Umbral Observatory): lichened stone houses with black-bark
 * framing and wrought-iron trim, misted windows, candle stands, grave moss, black willows; set-pieces
 * `vesper_witch_hut` (the Medium's crooked house under a hat of slates that holds the town's lantern), `hollow_lantern_road` (three
 * iron lantern arches over the road) and `umbral_dome` (a drum-and-dome observatory with a lens crystal).
 */
import { Matrix4, Vector3 } from 'three/webgpu';
import type { SurfaceId } from '../../materials/surfaces.js';
import { windowCode } from '../../materials/windows.js';
import { Parts, beam, box, lathe, strip, trs, type V3 } from '../geo.js';
import type { MoverSpec } from '../movers.js';
import { createPrng, hash2 } from '../prng.js';
import { DOORWAY_SURFACE, type BuildingStyle } from './buildings.js';
import { finish, lanternAt, spLights, tiers3, tower } from './common.js';
import { TREE_SHAPES } from './nature.js';
import type { PropStyle } from './props.js';
import type { BiomeSet, SetPieceContext } from './set.js';
import { GHOST_PAPER, limb, paperLantern } from './townscape.js';
import type { PropGeo } from '../types.js';

const TAU = Math.PI * 2;

export const VESPER_BUILDING: BuildingStyle = {
  wall: 'lichen_stone', upperWall: 'plaster', frame: 'vesper_bark_black', plinth: 'lichen_stone', door: 'vesper_bark_black', glass: 'mist_glass', litGlass: 'candle_wax',
  sill: 'lichen_stone', trim: 'wrought_iron', chimney: 'lichen_stone', metal: 'wrought_iron', greenery: null,
  roofs: { slate: 'slate_roof', thatch: 'thatch', tile: 'slate_roof', plate: 'wrought_iron' },
  storey: 2.7, pitchDeg: 52, overhang: 0.4, stoneBand: 0,
  // the colours of an evening that takes six hours: mauve, moth, bone and rain, under plum and indigo slates
  paints: [
    { plaster: '#a693ab', slate_roof: '#463a5e', thatch: '#7a6a52' },
    { plaster: '#c4b69c', slate_roof: '#39405f', thatch: '#6d6257' },
    { plaster: '#8791a8', slate_roof: '#54405a', thatch: '#7a6a52' },
    { plaster: '#b59aa0', slate_roof: '#3f3b56', thatch: '#6d6257' },
    { plaster: '#939a8c', slate_roof: '#4b3f63', thatch: '#7a6a52' },
  ],
  grandPaint: { plaster: '#75698c', slate_roof: '#322c48' },
  banner: { surface: 'prayer_silk', cloth: '#3d2f5c', mark: '#d9cfe8' },
  crooked: 0.07, spire: true,
};

export const VESPER_PROPS: PropStyle = {
  wood: 'vesper_bark_black', metal: 'wrought_iron', stone: 'lichen_stone', housingGlass: 'candle_wax', glow: 'candle_wax', crystal: 'mist_glass', candle: 'candle_wax',
  cloth: 'thatch', canvas: 'plaster', awning: ['#5b4a78', '#c9bda8'], soil: 'grave_moss', leaf: 'willow_leaf', rock: 'lichen_stone', water: 'bog_water',
};

/** One storey of the Medium's house: half its sides, its foot, its height, how it has turned and slid on the one below. */
interface Storey { readonly hw: number; readonly hd: number; readonly y: number; readonly h: number; readonly yaw: number; readonly x: number; readonly z: number; readonly tilt: number }
/** Three storeys and a garret: no two agree on which way is up. The lowest keeps inside its collider (content: 3.3 by 3 m each way). */
const STOREYS: readonly Storey[] = [
  { hw: 2.7, hd: 2.42, y: 0.3, h: 2.9, yaw: 0, x: 0, z: 0, tilt: 0 },
  { hw: 3.1, hd: 2.85, y: 3.2, h: 2.35, yaw: 0.09, x: 0.12, z: 0.05, tilt: -0.035 },
  { hw: 2.35, hd: 2.2, y: 6.15, h: 2.15, yaw: -0.16, x: 0.3, z: 0.1, tilt: 0.05 },
  { hw: 1.7, hd: 1.65, y: 8.9, h: 1.75, yaw: 0.2, x: 0.12, z: 0, tilt: -0.05 },
];
/** Where the hat's tip lets its lantern down (x, z), and how high the lantern hangs: the light of the square. */
const HAT_LAMP = { x: 2.2, y: 8.7, z: 3.4 } as const;

/** A four-sided skirt of roof from (hw0, hd0) at y0 up to (hw1, hd1) at y1. */
function skirt(parts: Parts, surface: SurfaceId, hw0: number, hd0: number, y0: number, hw1: number, hd1: number, y1: number, m: Matrix4): void {
  const lo = [[-hw0, hd0], [hw0, hd0], [hw0, -hd0], [-hw0, -hd0]] as const; const hi = [[-hw1, hd1], [hw1, hd1], [hw1, -hd1], [-hw1, -hd1]] as const;
  const v = (p: readonly [number, number], y: number): Vector3 => new Vector3(p[0], y, p[1]).applyMatrix4(m);
  for (let i = 0; i < 4; i++) {
    const [a, b, c, d] = [v(lo[i]!, y0), v(lo[(i + 1) % 4]!, y0), v(hi[(i + 1) % 4]!, y1), v(hi[i]!, y1)];
    const n = b.clone().sub(a).cross(d.clone().sub(a)).normalize().toArray(); const w = a.distanceTo(b); const h = a.distanceTo(d); const o = (w - c.distanceTo(d)) / 2;
    parts.tri(surface, [...a.toArray(), ...b.toArray(), ...c.toArray()], n, [0, 0, w, 0, w - o, h]);
    parts.tri(surface, [...a.toArray(), ...c.toArray(), ...d.toArray()], n, [0, 0, w - o, h, o, h]);
  }
}

/** The Medium's house (`vesper_witch_hut`): crooked storeys under a hat whose tip has curled over, and holds the town's lantern out over the square. */
function mediumHouse(ctx: SetPieceContext): PropGeo {
  const t = tiers3(); const p = createPrng(ctx.seed);
  const walls = ['#6e6480', '#a693ab', '#8791a8', '#b59aa0'] as const; const roof = '#40365a';
  let pane = 0;
  for (const [k, parts] of t.entries()) {
    const near = k === 0;
    box(parts, 'lichen_stone', 0, -0.4, 0, 5.75, 0.8, 5.2, 0, 0.06);
    for (const [q, s] of STOREYS.entries()) {
      const m = trs(s.x, s.y, s.z, s.yaw).multiply(new Matrix4().makeRotationZ(s.tilt));
      const wall: SurfaceId = q === 0 ? 'lichen_stone' : 'plaster';
      if (q > 0) parts.paint(walls[q]!);
      box(parts, wall, 0, 0, 0, 2 * s.hw, s.h, 2 * s.hd, 0, 0.03, m); parts.paint(null);
      // the skirt of slates its storey wears, and the joists the next one leans out on
      const up = STOREYS[q + 1];
      if (up !== undefined) {
        parts.paint(roof); skirt(parts, 'slate_roof', s.hw + 0.55, s.hd + 0.55, s.h - 0.18, Math.min(s.hw, up.hw) - 0.1, Math.min(s.hd, up.hd) - 0.1, s.h + 0.62, m); parts.paint(null);
        if (k < 2) box(parts, 'vesper_bark_black', 0, s.h - 0.3, 0, 2 * s.hw + 0.9, 0.12, 2 * s.hd + 0.9, 0, 0.02, m);
      }
      // timber: posts, plates and a brace to a side; it is the timber that says the house is standing
      const sides = [[0, s.hw, s.hd], [Math.PI / 2, s.hd, s.hw], [Math.PI, s.hw, s.hd], [-Math.PI / 2, s.hd, s.hw]] as const;
      for (const [f, [yaw, half, out]] of sides.entries()) {
        const w = m.clone().multiply(new Matrix4().makeRotationY(yaw)).multiply(trs(0, 0, out));
        const B: SurfaceId = 'vesper_bark_black'; const at = (x: number, y: number): V3 => { const v = new Vector3(x, y, 0.03).applyMatrix4(w); return [v.x, v.y, v.z]; }; const nv = new Vector3(0, 0, 1).transformDirection(w); const face: V3 = [nv.x, nv.y, nv.z];
        const wood = (a: V3, b: V3, wd: number): void => { if (near) beam(parts, B, a, b, wd, 0.1, 0.02, face); else strip(parts, B, a, b, wd, face); };
        if (k < 2 || q > 0) { wood(at(-half, 0), at(-half, s.h), 0.22); wood(at(half, 0), at(half, s.h), 0.22); wood(at(-half, s.h - 0.1), at(half, s.h - 0.1), 0.2); if (q > 0) wood(at(-half, 0.1), at(half, 0.1), 0.2); }
        const door = q === 0 && f === 0;
        const n = q === 3 ? 1 : 2;
        for (let i = 0; i < n; i++) {
          const x = n === 1 ? 0 : (i === 0 ? -1 : 1) * half * (door ? 0.66 : 0.48); const ww = q === 3 ? 0.95 : 0.8; const wh = q === 0 ? 1.0 : 1.15; const y = 0.65; const tl = (hash2(q * 7 + f, i, 5) - 0.5) * 0.16;
          const g = w.clone().multiply(trs(x, y, 0)).multiply(new Matrix4().makeRotationZ(tl));
          box(parts, 'mist_glass', 0, 0, 0.0, ww, wh, 0.05, 0, 0.01, g, { uvOffset: [windowCode(ctx.seed & 0xffff, 1 + ((pane++) % 15)), wh / 2 - 1] });
          if (k === 2) continue;
          const [l, r, o] = [new Vector3(-ww / 2, 0, 0.05).applyMatrix4(g), new Vector3(ww / 2, 0, 0.05).applyMatrix4(g), new Vector3(0, wh, 0).transformDirection(g).multiplyScalar(wh)];
          const L: V3 = [l.x, l.y, l.z]; const Rr: V3 = [r.x, r.y, r.z]; const L2: V3 = [l.x + o.x, l.y + o.y, l.z + o.z]; const R2: V3 = [r.x + o.x, r.y + o.y, r.z + o.z]; const mid = (a: V3, b: V3): V3 => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
          wood(L, L2, 0.12); wood(Rr, R2, 0.12); wood(L2, R2, 0.14); wood(L, Rr, 0.16); wood(mid(L, Rr), mid(L2, R2), 0.05); wood(mid(L, L2), mid(Rr, R2), 0.05);
        }
        if (k < 2 && q > 0 && q < 3) wood(at(-half + 0.1, f % 2 === 0 ? 0.2 : s.h - 0.2), at(-half * 0.75, f % 2 === 0 ? s.h - 0.2 : 0.2), 0.14);
        if (door) {
          box(parts, DOORWAY_SURFACE, 0, 0.1, 0.02, 1.05, 2.05, 0.05, 0, 0.01, w);
          if (k < 2) { wood(at(-0.6, 0.1), at(-0.6, 2.25), 0.16); wood(at(0.6, 0.1), at(0.6, 2.25), 0.16); wood(at(-0.8, 2.25), at(0.8, 2.25), 0.2); box(parts, 'lichen_stone', 0, -0.7, 0.35, 1.7, 0.55, 0.5, 0, 0.04, w); }
        }
      }
    }
    // the hat: a wide brim, a cone that leans, and a tip that has curled right over
    const g = STOREYS[3]!; const y0 = g.y + g.h - 0.25;
    const lean = (y: number): readonly [number, number] => { const u = Math.max(0, (y - y0) / 5.0); return [g.x + 0.62 * u * u, g.z + 0.95 * u * u]; };
    parts.paint(roof);
    const seg = near ? 14 : k === 1 ? 9 : 7;
    lathe(parts, 'slate_roof', [[2.95, y0 - 0.12], [2.9, y0], [2.1, y0 + 0.5], [1.5, y0 + 1.35], [1.1, y0 + 2.4], [0.76, y0 + 3.5], [0.5, y0 + 4.5]], { segments: seg, smooth: true, axis: (y) => lean(y) }, undefined);
    lathe(parts, 'slate_roof', [[1.6, y0 - 0.1], [2.95, y0 - 0.12]], { segments: seg, smooth: false, axis: () => lean(y0) });
    const e = lean(y0 + 4.5); const tip: V3[] = [[e[0], y0 + 4.42, e[1]], [e[0] + 0.28, y0 + 5.4, e[1] + 0.4], [e[0] + 0.72, y0 + 5.95, e[1] + 1.05], [HAT_LAMP.x - 0.25, y0 + 5.9, HAT_LAMP.z - 0.55], [HAT_LAMP.x, y0 + 5.2, HAT_LAMP.z], [HAT_LAMP.x - 0.1, y0 + 4.7, HAT_LAMP.z + 0.1]];
    limb(parts, 'slate_roof', tip, 0.5, 0.07, near ? 9 : 6); parts.paint(null);
    // a band of iron round it, and one round eye that never goes dark first
    lathe(parts, 'wrought_iron', [[1.78, y0 + 0.9], [1.86, y0 + 0.94], [1.72, y0 + 1.18], [1.64, y0 + 1.16]], { segments: seg, smooth: false, axis: (y) => lean(y) });
    // the lantern: chain, cage, glass
    const L = HAT_LAMP; const lm = trs(L.x, L.y, L.z);
    if (k < 2) { const c = y0 + 4.7; for (const f of [1, -1]) { strip(parts, 'wrought_iron', [L.x, L.y + 0.9, L.z], [L.x - 0.05, c, L.z + 0.05], 0.07, [0, 0, f]); strip(parts, 'wrought_iron', [L.x, L.y + 0.9, L.z], [L.x - 0.05, c, L.z + 0.05], 0.07, [f, 0, 0]); } }
    parts.paint('#ffd49a'); lathe(parts, 'candle_wax', [[0.001, -0.5], [0.36, -0.42], [0.44, 0.2], [0.3, 0.46], [0.001, 0.48]], { segments: 6, smooth: false }, lm); parts.paint(null);
    lathe(parts, 'wrought_iron', [[0.36, 0.44], [0.58, 0.48], [0.3, 0.74], [0.08, 0.98], [0.001, 1.0]], { segments: 6, smooth: false }, lm);
    lathe(parts, 'wrought_iron', [[0.4, -0.4], [0.46, -0.46], [0.2, -0.6], [0.001, -0.78]], { segments: 6, smooth: false }, lm);
    if (k < 2) for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; beam(parts, 'wrought_iron', [L.x + Math.cos(a) * 0.4, L.y - 0.42, L.z + Math.sin(a) * 0.4], [L.x + Math.cos(a) * 0.42, L.y + 0.48, L.z + Math.sin(a) * 0.42], 0.05, 0.05, 0.01); }
    // a stovepipe that went looking for the draught
    const pipe: V3[] = [[-2.1, 5.9, -1.1], [-2.75, 6.8, -1.2], [-2.55, 8.1, -1.3], [-3.0, 9.0, -1.25], [-2.95, 10.0, -1.3]];
    limb(parts, 'wrought_iron', pipe, 0.24, 0.2, near ? 8 : 5);
    lathe(parts, 'wrought_iron', [[0.4, 0.14], [0.36, 0.2], [0.05, 0.44], [0.001, 0.45]], { segments: 6, smooth: false }, trs(-2.95, 10.05, -1.3));
    // three ravens who live here too
    if (near) for (const [x, y, z, a] of [[1.7, STOREYS[1]!.y + STOREYS[1]!.h + 0.3, 2.6, 0.4], [2.05, STOREYS[1]!.y + STOREYS[1]!.h + 0.26, 2.75, -0.5], [-2.6, 10.52, -1.3, 1.2]] as const) raven(parts, trs(x, y, z, a));
  }
  void p;
  const geo = finish(t, ['lichen_stone', 'plaster', 'slate_roof', 'vesper_bark_black', 'wrought_iron', 'candle_wax', 'mist_glass']);
  geo.lod0.userData['chimney'] = { setPiece: 'vesper_witch_hut', at: [-2.95, 10.5, -1.3], size: 1 };
  return geo;
}

/** A raven on its feet, half a metre long, its beak toward +z. */
function raven(parts: Parts, m: Matrix4): void {
  const W: SurfaceId = 'wrought_iron';
  lathe(parts, W, [[0.001, -0.26], [0.09, -0.14], [0.115, 0.02], [0.07, 0.16], [0.001, 0.2]], { segments: 7, smooth: true }, m.clone().multiply(trs(0, 0.2, 0)).multiply(new Matrix4().makeRotationX(1.15)));
  lathe(parts, W, [[0.001, -0.075], [0.07, -0.02], [0.065, 0.04], [0.001, 0.08]], { segments: 7, smooth: true }, m.clone().multiply(trs(0, 0.35, 0.15)));
  lathe(parts, W, [[0.028, 0], [0.001, 0.14]], { segments: 4, smooth: false }, m.clone().multiply(trs(0, 0.35, 0.2)).multiply(new Matrix4().makeRotationX(1.75)));
  for (const s of [-1, 1]) beam(parts, W, [s * 0.045, 0.12, 0], [s * 0.045, 0, 0.02], 0.02, 0.02, 0.005, undefined, m);
}

/** Lanterns that nobody holds, going round the Medium's hat: two rings of them, one each way. */
function hatLights(): MoverSpec[] {
  const ring = (n: number, r: number, y: number, seed: number): Parts => {
    const g = new Parts();
    for (let i = 0; i < n; i++) {
      const a = ((i + (hash2(i, seed, 3) - 0.5) * 0.5) / n) * TAU; const rr = r + (hash2(i, seed, 5) - 0.5) * 1.6; const h = hash2(i, seed, 7);
      paperLantern(g, trs(Math.cos(a) * rr, y + (h - 0.5) * 2.6, Math.sin(a) * rr, h * 3), 1.15 + h * 0.5, GHOST_PAPER[Math.floor(h * 19) % GHOST_PAPER.length]!, 8);
    }
    return g;
  };
  return [
    { id: 'lights-a', parts: ring(8, 4.6, 14.2, 11), pose: (s, o) => { o.ry = s * 0.09; o.y = Math.sin(s * 0.5) * 0.35; o.rx = Math.sin(s * 0.21) * 0.05; } },
    { id: 'lights-b', parts: ring(6, 6.6, 11.2, 23), pose: (s, o) => { o.ry = -s * 0.055; o.y = Math.sin(s * 0.41 + 2) * 0.45; o.rz = Math.sin(s * 0.17) * 0.05; } },
  ];
}

/** `hollow_lantern_road`: three wrought-iron arches over the road, each with a lantern post beside it (the lights). */
function lanternRoad(ctx: SetPieceContext): PropGeo {
  const t = tiers3();
  for (const l of spLights('hollow_lantern_road')) {
    const x = l.x;
    for (const parts of [t[0], t[1]]) {
      for (const s of [-1, 1]) beam(parts, 'wrought_iron', [x, ctx.ground(x, s * 2.6) - 0.2, s * 2.6], [x, 3.6, s * 2.6], 0.1, 0.1, 0.02);
    }
    for (let i = 0; i < 12; i++) {
      const a0 = (i / 12) * Math.PI; const a1 = ((i + 1) / 12) * Math.PI;
      beam(t[0], 'wrought_iron', [x, 3.6 + Math.sin(a0) * 1.0, -Math.cos(a0) * 2.6], [x, 3.6 + Math.sin(a1) * 1.0, -Math.cos(a1) * 2.6], 0.08, 0.08, 0.015, [1, 0, 0]);
    }
    lanternAt(t, ctx.set, l.x, l.y, l.z, ctx.ground(l.x, l.z), ctx.seed + Math.round(x));
  }
  return finish(t, ['wrought_iron', 'candle_wax', 'lichen_stone']);
}

/**
 * `umbral_dome`: a round drum with a ribbed dome and a telescope, stone tables with instruments at the four corners of the ground content
 * keeps free, and the lens crystal (the light) in an iron cage on a bracket over the door.
 */
function umbralDome(_ctx: SetPieceContext): PropGeo {
  const t = tiers3(); const l = spLights('umbral_dome')[0]!;
  const D = { r: 4.55, y: 5.2, h: 3.9 };
  const on = (f: number): [number, number] => [Math.cos(f) * D.r + 0.001, D.y + Math.sin(f) * D.h];
  for (const [k, parts] of t.entries()) {
    const seg = k === 0 ? 28 : 14; const near = k < 2;
    tower(parts, 'lichen_stone', 'lichen_stone', 4.9, 4.6, seg);
    lathe(parts, 'wrought_iron', Array.from({ length: 9 }, (_, i) => on((i / 8) * (Math.PI / 2))), { segments: seg, smooth: true });
    beam(parts, 'wrought_iron', [0.4, 6.9, 0.3], [3.1, 10.6, 2.1], 0.85, 0.85, 0.1); beam(parts, 'wrought_iron', [2.7, 10.05, 1.83], [3.3, 10.9, 2.24], 1.05, 1.05, 0.1);
    if (near) {
      for (let i = 0; i < 12; i++) { const m = trs(0, 0, 0, (i / 12) * TAU + 0.26); for (let j = 0; j < 4; j++) { const [a, b] = [on((j / 4) * 1.5), on(((j + 1) / 4) * 1.5)]; beam(parts, 'wrought_iron', [a[0] + 0.03, a[1], 0], [b[0] + 0.03, b[1], 0], 0.14, 0.1, 0.02, [1, 0.6, 0], m); } }
      box(parts, 'lichen_stone', 0, -0.1, 5.06, 2.3, 3.15, 0.36, 0, 0.05); box(parts, 'vesper_bark_black', 0, 0.12, 5.2, 1.6, 2.6, 0.12, 0, 0.03); box(parts, 'lichen_stone', 0, -0.2, 5.2, 2.0, 0.34, 0.36, 0, 0.04);
      for (const x of [-0.42, 0.42]) box(parts, 'wrought_iron', x, 1.35, 5.27, 0.09, 0.09, 0.05, 0, 0.015);
      for (const y of [0.55, 1.35, 2.2]) box(parts, 'wrought_iron', 0, y, 5.262, 1.5, 0.08, 0.03, 0, 0.01);
    }
    // the bracket, and the crystal that hangs from it
    beam(parts, 'wrought_iron', [0, 5.0, 4.4], [0, 7.45, 6.0], 0.16, 0.16, 0.03); beam(parts, 'wrought_iron', [0, 7.45, 3.6], [0, 7.45, 6.35], 0.14, 0.14, 0.03);
    lathe(parts, 'lightning_glass', [[0.001, l.y - 0.6], [0.35, l.y - 0.2], [0.3, l.y + 0.3], [0.001, l.y + 0.6]], { segments: 6, smooth: false }, trs(l.x, 0, l.z));
    lathe(parts, 'wrought_iron', [[0.42, l.y + 0.5], [0.24, l.y + 0.72], [0.05, l.y + 0.95]], { segments: 6, smooth: false }, trs(l.x, 0, l.z));
    // the corner tables, each with what is read from it: a sun dial, a globe in its ring, a quadrant, a pane on a stand
    for (let q = 0; q < 4; q++) {
      const m = trs(0, 0, 0, (q * Math.PI) / 2).multiply(trs(4.72, 0, 4.72));
      box(parts, 'lichen_stone', 0, -0.3, 0, 1.3, 0.62, 1.3, 0, 0.05, m); box(parts, 'lichen_stone', 0, 0.3, 0, 0.8, 0.62, 0.8, 0, 0.05, m); box(parts, 'lichen_stone', 0, 0.9, 0, 1.05, 0.12, 1.05, 0, 0.03, m);
      if (!near) continue;
      if (q === 0) { lathe(parts, 'wrought_iron', [[0.42, 1.02], [0.42, 1.06], [0.001, 1.06]], { segments: 16, smooth: false }, m); beam(parts, 'wrought_iron', [-0.3, 1.05, 0], [0.18, 1.5, 0], 0.05, 0.12, 0.01, [0, 0, 1], m); }
      if (q === 1) { const g = m.clone().multiply(trs(0, 1.55, 0)); lathe(parts, 'vesper_bark_black', [[0.001, -0.3], [0.21, -0.21], [0.3, 0], [0.21, 0.21], [0.001, 0.3]], { segments: 12, smooth: true }, g); lathe(parts, 'wrought_iron', [[0.4, -0.03], [0.45, 0], [0.4, 0.03], [0.4, -0.03]], { segments: 18, smooth: false }, g.clone().multiply(new Matrix4().makeRotationX(1.15))); beam(parts, 'wrought_iron', [0, 1.0, 0], [0, 1.28, 0], 0.08, 0.08, 0.02, undefined, m); }
      if (q === 2) for (let i = 0; i < 5; i++) { const a0 = (i / 5) * (Math.PI / 2); const a1 = ((i + 1) / 5) * (Math.PI / 2); beam(parts, 'wrought_iron', [-0.4 + Math.cos(a0) * 0.85, 1.02 + Math.sin(a0) * 0.85, 0], [-0.4 + Math.cos(a1) * 0.85, 1.02 + Math.sin(a1) * 0.85, 0], 0.06, 0.06, 0.012, undefined, m); if (i === 0) { beam(parts, 'wrought_iron', [-0.4, 1.02, 0], [-0.4, 1.87, 0], 0.06, 0.06, 0.012, undefined, m); beam(parts, 'wrought_iron', [-0.4, 1.05, 0], [0.45, 1.05, 0], 0.06, 0.06, 0.012, undefined, m); beam(parts, 'wrought_iron', [-0.4, 1.05, 0], [0.2, 1.66, 0], 0.05, 0.05, 0.012, undefined, m); } }
      if (q === 3) { beam(parts, 'wrought_iron', [0, 1.0, 0], [0, 1.3, 0], 0.08, 0.08, 0.02, undefined, m); lathe(parts, 'wrought_iron', [[0.36, -0.05], [0.42, 0], [0.36, 0.05]], { segments: 16, smooth: false }, m.clone().multiply(trs(0, 1.7, 0, 0.6)).multiply(new Matrix4().makeRotationX(1.35))); lathe(parts, 'mist_glass', [[0.36, 0.01], [0.001, 0.05]], { segments: 16, smooth: true }, m.clone().multiply(trs(0, 1.7, 0, 0.6)).multiply(new Matrix4().makeRotationX(1.35))); }
    }
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    beam(t[0], 'wrought_iron', [l.x + Math.cos(a) * 0.05, l.y - 0.72, l.z + Math.sin(a) * 0.05], [l.x + Math.cos(a) * 0.42, l.y - 0.2, l.z + Math.sin(a) * 0.42], 0.04, 0.04, 0.01);
    beam(t[0], 'wrought_iron', [l.x + Math.cos(a) * 0.42, l.y - 0.2, l.z + Math.sin(a) * 0.42], [l.x + Math.cos(a) * 0.4, l.y + 0.52, l.z + Math.sin(a) * 0.4], 0.04, 0.04, 0.01);
  }
  return finish(t, ['lichen_stone', 'wrought_iron', 'vesper_bark_black', 'lightning_glass', 'mist_glass']);
}

export const VESPER_SET: BiomeSet = {
  biome: 'vesper',
  building: VESPER_BUILDING,
  props: VESPER_PROPS,
  trees: [
    { kind: 'tree_willow', shape: TREE_SHAPES.willow, bark: 'vesper_bark_black', leaf: 'willow_leaf', weight: 0.6, nearWater: true },
    { kind: 'tree_dead', shape: TREE_SHAPES.dead, bark: 'vesper_bark_black', leaf: 'willow_leaf', weight: 0.4 },
  ],
  rock: 'lichen_stone',
  tallGrass: 'tall_grass',
  tuft: 'tall_grass',
  bushLeaf: 'willow_leaf',
  flower: null,
  density: { treeMargin: 0.026, treeInterior: 0.03, rock: 0.008, bush: 0.012, flower: 0, tuft: 0.18, tallGrass: 2.2 },
  boundary: 'fence',
  accent: 'candle_wax',
  dress: ['prayer_silk'],
  movers: { vesper_witch_hut: hatLights },
  setPieces: { vesper_witch_hut: mediumHouse, hollow_lantern_road: lanternRoad, umbral_dome: umbralDome },
};
