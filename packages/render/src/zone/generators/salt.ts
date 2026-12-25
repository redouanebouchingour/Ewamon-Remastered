/**
 * §10.5.4 — the `salt` set (Saltmourn, Tide Route): whitewashed plaster cottages framed in driftwood on barnacled
 * stone, harbour-plank doors, wet rocks, dune grass, driftwood snags; set-pieces `salt_lighthouse` (a lathed
 * tower with a lamp room — the light housing at 12.4 m) and `tide_wreck` (a half-sunk hull of ribs and planks with
 * a lantern on its broken mast).
 */
import { Matrix4, Shape } from 'three/webgpu';
import { beam, box, extrude, lathe, strip, trs } from '../geo.js';
import { createPrng } from '../prng.js';
import type { BuildingStyle } from './buildings.js';
import { blockRing, finish, hangingLantern, spLights, tiers3 } from './common.js';
import { buoy } from './townscape.js';
import { TREE_SHAPES } from './nature.js';
import type { PropStyle } from './props.js';
import type { BiomeSet, SetPieceContext } from './set.js';
import type { PropGeo } from '../types.js';

export const SALT_BUILDING: BuildingStyle = {
  wall: 'plaster', upperWall: 'plaster', frame: 'driftwood', plinth: 'barnacle_stone', door: 'harbour_plank', glass: 'mist_glass', litGlass: 'glass_warm',
  sill: 'driftwood', trim: 'harbour_plank', chimney: 'barnacle_stone', metal: 'lantern_metal', greenery: null,
  roofs: { slate: 'slate_roof', thatch: 'thatch', tile: 'slate_roof', plate: 'harbour_plank' },
  storey: 2.6, pitchDeg: 40, overhang: 0.3, stoneBand: 0.7,
  // a fishing town paints its houses so its boats find them: no two neighbours alike, doors and shutters in the boats' colours
  paints: [
    { plaster: '#d08a72', harbour_plank: '#e9dfc9' },
    { plaster: '#e6c27c', harbour_plank: '#2f6277' },
    { plaster: '#8fb7bf', harbour_plank: '#f0e6d2' },
    { plaster: '#e8dfcc', harbour_plank: '#a83c30' },
    { plaster: '#a9c4a4', harbour_plank: '#3f5f6b' },
    { plaster: '#d9a58c', harbour_plank: '#356a63' },
    { plaster: '#dfe4df', harbour_plank: '#2f7f86' },
    { plaster: '#e2b06a', harbour_plank: '#7f3a34' },
  ],
  grandPaint: { plaster: '#e4e6de', harbour_plank: '#24576d', driftwood: '#5f7f88' },
  banner: { surface: 'sailcloth', cloth: '#1f5f86', mark: '#efe6d0' },
};

export const SALT_PROPS: PropStyle = {
  wood: 'harbour_plank', metal: 'lantern_metal', stone: 'barnacle_stone', housingGlass: 'glass_warm', glow: 'glass_warm', crystal: 'glass_warm', candle: 'glass_warm',
  cloth: 'sailcloth', awning: ['#b23a2c', '#efe6d2'], soil: 'salt_sand', leaf: 'tall_grass', rock: 'wet_rock', water: 'sea_water',
};

/** `salt_lighthouse`: stone base, whitewashed lathed tower, gallery with rail, glass lamp room (housing at 12.4 m), cap. */
function lighthouse(ctx: SetPieceContext): PropGeo {
  const t = tiers3();
  const [L0] = t;
  // banded white and red to where the ships look for it; the tower tapers from 2.5 m to 2.07 m
  const rad = (y: number): number => 2.3 - (0.23 * (y - 1)) / 9.8;
  const RED = '#b23a2c'; const WHITE = '#ece5d6';
  for (const [k, parts] of t.entries()) {
    const seg = k === 0 ? 24 : 12;
    lathe(parts, 'barnacle_stone', [[2.75, -0.4], [2.75, 0.45], [2.6, 0.62]], { segments: seg, smooth: false });
    const rings = [1, 2.55, 4.4, 6.25, 8.1, 10.8];
    lathe(parts.paint(WHITE), 'plaster', [[2.55, 0.62], [rad(1), 1.0]], { segments: seg, smooth: true });
    for (let q = 0; q + 1 < rings.length; q++) {
      const [y0, y1] = [rings[q]!, rings[q + 1]!];
      lathe(parts.paint(q % 2 === 0 ? WHITE : RED), 'plaster', [[rad(y0), y0], [rad(y1), y1]], { segments: seg, smooth: true, uvScale: 0.5 });
    }
    parts.paint(null);
    if (k < 2) for (const y of [2.55, 6.25]) lathe(parts, 'barnacle_stone', [[rad(y), y - 0.07], [rad(y) + 0.09, y - 0.04], [rad(y) + 0.09, y + 0.04], [rad(y), y + 0.07]], { segments: seg, smooth: false });
    lathe(parts, 'barnacle_stone', [[2.07, 10.8], [2.37, 11.0], [2.37, 11.3], [2.1, 11.35]], { segments: seg, smooth: false });
    // the eye of the winch-loft, where the town's lines leave
    lathe(parts, 'lantern_metal', [[rad(7.2), 7.1], [rad(7.2) + 0.1, 7.14], [rad(7.2) + 0.1, 7.26], [rad(7.2), 7.3]], { segments: seg, smooth: false });
    lathe(parts, 'harbour_plank', [[2.7, 11.3], [2.7, 11.45], [0.001, 11.46]], { segments: seg, smooth: false });
    lathe(parts, 'glass_warm', [[1.15, 11.5], [1.15, 13.2]], { segments: 8, smooth: false, capTop: false });
    lathe(parts, 'lantern_metal', [[1.35, 13.2], [1.4, 13.35], [0.6, 14.2], [0.08, 14.6], [0.001, 14.7]], { segments: 8, smooth: false });
  }
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    beam(L0, 'lantern_metal', [Math.cos(a) * 2.6, 11.45, Math.sin(a) * 2.6], [Math.cos(a) * 2.6, 12.4, Math.sin(a) * 2.6], 0.05, 0.05, 0.01);
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    beam(L0, 'lantern_metal', [Math.cos(a) * 1.18, 11.5, Math.sin(a) * 1.18], [Math.cos(a) * 1.18, 13.2, Math.sin(a) * 1.18], 0.07, 0.07, 0.015);
  }
  const L01 = [t[0], t[1]] as const;
  // the keeper's door under a little porch, a lamp beside it, three windows up the stair
  for (const parts of L01) {
    parts.paint('#24576d');
    box(parts, 'harbour_plank', 0, 0.55, 2.44, 1.1, 2.05, 0.14, 0, 0.02);
    for (const s of [-1, 1]) box(parts, 'harbour_plank', s * 0.68, 0.45, 2.5, 0.16, 2.35, 0.3, 0, 0.02);
    box(parts, 'harbour_plank', 0, 2.72, 2.5, 1.7, 0.2, 0.44, 0, 0.03);
    parts.paint(null);
    for (const s of [-1, 1]) beam(parts, 'driftwood', [s * 0.95, 2.35, 2.5], [s * 0.95, 2.95, 3.05], 0.1, 0.1, 0.02);
    beam(parts.paint(RED), 'harbour_plank', [0, 3.35, 2.42], [0, 2.92, 3.3], 2.4, 0.08, 0.02, [0, 0.9, 0.44]); parts.paint(null);
    box(parts, 'barnacle_stone', 0, 0, 2.95, 1.7, 0.42, 0.7, 0, 0.05);
    box(parts, 'barnacle_stone', 0, 0, 3.4, 1.9, 0.2, 0.7, 0, 0.05);
    for (const [y, a] of [[4.9, 0], [7.6, 0.5], [9.6, -0.35], [5.2, 2.2], [8.4, 3.5], [5.0, -2.1]] as const) {
      const r = rad(y); const m = trs(0, y, 0, a);
      box(parts, 'mist_glass', 0, 0, r - 0.02, 0.56, 0.95, 0.1, 0, 0.02, m);
      parts.paint('#24576d');
      for (const s of [-1, 1]) box(parts, 'harbour_plank', s * 0.36, -0.06, r + 0.02, 0.13, 1.08, 0.16, 0, 0.02, m);
      for (const v of [-0.12, 0.95]) box(parts, 'harbour_plank', 0, v, r + 0.03, 0.95, 0.13, 0.22, 0, 0.02, m);
      parts.paint(null);
    }
  }
  hangingLantern(t, ctx.set, 1.35, 2.35, 2.75, 2.85);
  beam(L0, 'lantern_metal', [1.1, 2.87, 2.05], [1.35, 2.87, 2.75], 0.05, 0.05, 0.01);
  // floats on the wall, a life ring, coils of rope and a net hung out to dry
  const BUOYS = ['#c8402f', '#e2a63a', '#2f6f9c', '#3c8f86', '#c8402f', '#e2a63a', '#2f6f9c'] as const;
  for (const [i, hex] of BUOYS.entries()) for (const parts of L01) {
    const a = 0.62 + i * 0.17; const y = 2.0 + (i % 3) * 0.42; const r = rad(y) + 0.16;
    buoy(parts, ctx.set, hex, Math.sin(a) * r, y, Math.cos(a) * r, 0.15 + (i % 2) * 0.03, parts === t[0] ? 10 : 6);
  }
  const ringAt = (a: number, y: number, R: number, tube: number, surface: 'harbour_plank' | 'rope', parts: typeof L0): void => {
    const prof: [number, number][] = []; for (let q = 0; q <= 6; q++) { const u = (q / 6) * Math.PI * 2; prof.push([R + Math.cos(u) * tube, Math.sin(u) * tube]); }
    lathe(parts, surface, prof, { segments: 14 }, trs(0, y, 0, a).multiply(trs(0, 0, rad(y) + 0.08)).multiply(new Matrix4().makeRotationX(Math.PI / 2)));
  };
  for (const parts of L01) { ringAt(-0.55, 2.3, 0.3, 0.085, 'harbour_plank', parts.paint('#d9563f')); parts.paint(null); ringAt(-1.0, 2.0, 0.26, 0.06, 'rope', parts); ringAt(-1.0, 1.92, 0.2, 0.05, 'rope', parts); }
  for (const parts of L01) for (let i = 0; i <= 10; i++) {
    // the net: ropes down from a rail, crossed by ropes
    const a0 = -2.5 + i * 0.12; const r = rad(2) + 0.1; const top = 3.3; const low = 1.0 + Math.abs(Math.sin(i * 1.3)) * 0.5;
    const at = (a: number, y: number): [number, number, number] => [Math.sin(a) * r, y, Math.cos(a) * r];
    if (i < 10) for (let y = top; y > 1.4; y -= 0.45) { strip(parts, 'rope', at(a0, y), at(a0 + 0.12, y - 0.22), 0.035, [Math.sin(a0), 0, Math.cos(a0)]); strip(parts, 'rope', at(a0 + 0.12, y), at(a0, y - 0.22), 0.035, [Math.sin(a0), 0, Math.cos(a0)]); }
    if (i % 3 === 0) strip(parts, 'rope', at(a0, top), at(a0, low), 0.05, [Math.sin(a0), 0, Math.cos(a0)]);
    if (i % 5 === 0 && parts === L0) buoy(parts, ctx.set, BUOYS[(i / 5) % 3]!, Math.sin(a0) * (r + 0.05), low, Math.cos(a0) * (r + 0.05), 0.1, 6);
  }
  blockRing(L0, 'barnacle_stone', 3.4, -0.2, 22, 0.9, 0.45, 0.7, ctx.seed);
  return finish(t, ['plaster', 'barnacle_stone', 'harbour_plank', 'glass_warm', 'lantern_metal', 'mist_glass']);
}

/** `tide_wreck`: a hull (extruded rib profiles + plank strakes) listing in the sand, a broken mast with a lantern. */
function wreck(ctx: SetPieceContext): PropGeo {
  const p = createPrng(ctx.seed);
  const t = tiers3();
  const [L0, L1, L2] = t;
  const len = 14; const beamW = 4.2;
  // down by the stern and over on one side; no part of the keel clears the sand
  const list = new Matrix4().makeRotationX(0.2).premultiply(new Matrix4().makeRotationZ(0.1)).premultiply(new Matrix4().makeTranslation(0, -0.72, 0));
  // ribs
  for (let i = 0; i <= 12; i++) {
    const x = -len / 2 + (i * len) / 12;
    const taper = Math.sin((Math.PI * i) / 12) * 0.85 + 0.15;
    const rib = new Shape();
    const w = (beamW / 2) * taper;
    rib.moveTo(-w, 2.6); rib.quadraticCurveTo(-w * 1.05, 0.2, 0, 0); rib.quadraticCurveTo(w * 1.05, 0.2, w, 2.6);
    rib.lineTo(w - 0.16, 2.6); rib.quadraticCurveTo(w * 0.9, 0.35, 0, 0.18); rib.quadraticCurveTo(-w * 0.9, 0.35, -w + 0.16, 2.6); rib.lineTo(-w, 2.6);
    const m = list.clone().multiply(new Matrix4().makeRotationY(Math.PI / 2)).multiply(new Matrix4().makeTranslation(0, 0, x - 0.08));
    if (i % 2 === 0 || i < 3) extrude(L0, 'driftwood', rib, 0.16, 0.02, m, { curveSegments: 6 });
    if (i % 3 === 0) extrude(L1, 'driftwood', rib, 0.2, 0.02, m, { curveSegments: 3 });
  }
  // strakes on the near side, broken off unevenly
  for (let s = 0; s < 6; s++) {
    const y = 0.4 + s * 0.38;
    const x1 = len / 2 - p.next() * 5;
    const w = (beamW / 2) * (0.6 + s * 0.07);
    const A: [number, number, number] = [-len / 2 + 1.5, y, w]; const B: [number, number, number] = [x1, y, w];
    beam(L0, 'harbour_plank', A, B, 0.34, 0.07, 0.02, [0, 0, 1], list);
    if (s % 2 === 0) beam(L1, 'harbour_plank', A, B, 0.6, 0.08, 0.02, [0, 0, 1], list);
  }
  box(L2, 'driftwood', 0, -0.5, 0, len * 0.9, 1.6, beamW * 0.8, 0.1, 0.1);
  // keel
  beam(L0, 'driftwood', [-len / 2 - 0.5, 0.1, 0], [len / 2 + 0.3, 0.1, 0], 0.3, 0.4, 0.04, undefined, list);
  // broken mast with the lantern hanging from a yard arm (the table's light point)
  const l = spLights('tide_wreck')[0]!;
  const mx = l.x - 1.0;
  for (const parts of [L0, L1]) beam(parts, 'driftwood', [mx - 0.2, -0.5, l.z], [mx, l.y + 1.0, l.z], 0.28, 0.28, 0.04);
  beam(L0, 'driftwood', [mx, l.y + 0.8, l.z], [l.x + 0.15, l.y + 0.8, l.z], 0.09, 0.09, 0.02);
  hangingLantern(t, ctx.set, l.x, l.y, l.z, l.y + 0.8);
  return finish(t, ['driftwood', 'harbour_plank', 'lantern_metal', 'glass_warm']);
}

export const SALT_SET: BiomeSet = {
  biome: 'salt',
  building: SALT_BUILDING,
  props: SALT_PROPS,
  trees: [
    { kind: 'tree_pine', shape: { ...TREE_SHAPES.pine, height: 1.1 }, bark: 'driftwood', leaf: 'pine_needle', weight: 0.55 },
    { kind: 'tree_dead', shape: TREE_SHAPES.dead, bark: 'driftwood', leaf: 'pine_needle', weight: 0.45 },
  ],
  rock: 'wet_rock',
  tallGrass: 'tall_grass',
  tuft: 'tall_grass',
  bushLeaf: null,
  flower: null,
  density: { treeMargin: 0.012, treeInterior: 0.012, rock: 0.01, bush: 0, flower: 0, tuft: 0.18, tallGrass: 2.2 },
  boundary: 'fence',
  accent: null,
  dress: ['rope'],
  setPieces: { salt_lighthouse: lighthouse, tide_wreck: wreck },
};
