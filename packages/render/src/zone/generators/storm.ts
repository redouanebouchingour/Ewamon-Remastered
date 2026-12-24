/**
 * §10.5.4 — the `storm` set (Stormrook, Galvan Route): squat stone houses under slate and verdigris roofs, brass
 * fittings, crystal lamps, slate outcrops, wind-bent pines; set-pieces `storm_coil_tower` (a stone tower wound with
 * brass coils under a lightning-glass crown — the light at 9.2 m) and `galvan_span` (a copper truss bridge on two
 * pylons capped with crystal insulators).
 */
import { Matrix4 } from 'three/webgpu';
import { beam, box, lathe, trs } from '../geo.js';
import type { BuildingStyle } from './buildings.js';
import { finish, spLights, tiers3, tower } from './common.js';
import { TREE_SHAPES } from './nature.js';
import type { PropStyle } from './props.js';
import type { BiomeSet, SetPieceContext } from './set.js';
import type { PropGeo } from '../types.js';

export const STORM_BUILDING: BuildingStyle = {
  wall: 'tower_stone', upperWall: 'plaster', frame: null, plinth: 'storm_slate', door: 'harbour_plank', glass: 'insulator_glass', litGlass: 'glass_warm',
  sill: 'storm_slate', trim: 'copper_oxide', chimney: 'tower_stone', metal: 'coil_brass', greenery: null,
  roofs: { slate: 'storm_slate', thatch: 'storm_slate', tile: 'copper_oxide', plate: 'copper_oxide' },
  storey: 2.6, pitchDeg: 34, overhang: 0.25, stoneBand: 0,
  // brick below, lime render above, copper gone green on top: each house its own render, brass rods on every ridge
  paints: [
    { tower_stone: '#8c7768', plaster: '#d8b072', harbour_plank: '#2f6b66' },
    { tower_stone: '#7d7f86', plaster: '#b9674c', harbour_plank: '#d0a444' },
    { tower_stone: '#8f8577', plaster: '#7fa3a0', harbour_plank: '#8c3f34' },
    { tower_stone: '#7a7480', plaster: '#d3c7ae', harbour_plank: '#3a5f86' },
    { tower_stone: '#8a7c70', plaster: '#c98f58', harbour_plank: '#2f6b66' },
  ],
  grandPaint: { tower_stone: '#6f7480', plaster: '#d6cbb2', harbour_plank: '#2f4a5e' },
  cornice: { surface: 'copper_oxide', color: '#58a892' },
  banner: { surface: 'sailcloth', cloth: '#353c78', mark: '#f0c53e' },
  rods: true,
};

export const STORM_PROPS: PropStyle = {
  wood: 'harbour_plank', metal: 'coil_brass', stone: 'tower_stone', housingGlass: 'lightning_glass', glow: 'lightning_glass', crystal: 'lightning_glass', candle: 'lightning_glass',
  cloth: 'sailcloth', awning: ['#2f7a70', '#e6d3a0'], paving: '#46525f', soil: 'storm_slate', leaf: 'pine_needle', rock: 'storm_slate', water: 'water_pond',
};

/** `storm_coil_tower`: tower, three brass coil rings, copper cap, a lightning-glass crown (the housing, light at 9.2 m). */
function coilTower(_ctx: SetPieceContext): PropGeo {
  const t = tiers3();
  const l = spLights('storm_coil_tower')[0]!;
  const [L0, L1] = t;
  const up = (y: number): number => 2.0 - (0.2 * (y - 1)) / 6.4;    // the shaft tapers from 2 m to 1.8 m
  for (const [k, parts] of t.entries()) {
    const seg = k === 0 ? 20 : 10;
    tower(parts.paint('#77706c'), 'tower_stone', 'storm_slate', 2.0, 7.4, seg); parts.paint(null);
    for (const y of [2.6, 4.4, 6.2]) lathe(parts, 'coil_brass', [[1.95, y - 0.16], [2.15, y - 0.1], [2.18, y], [2.15, y + 0.1], [1.95, y + 0.16]], { segments: seg, smooth: true });
    lathe(parts, 'copper_oxide', [[2.2, 8.0], [1.3, 8.4], [0.5, 8.6]], { segments: seg, smooth: false });
    lathe(parts, 'lightning_glass', [[0.001, l.y - 0.7], [0.42, l.y - 0.25], [0.38, l.y + 0.35], [0.001, l.y + 1.1]], { segments: 6, smooth: false });
  }
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    beam(t[0], 'coil_brass', [Math.cos(a) * 0.5, 8.5, Math.sin(a) * 0.5], [Math.cos(a) * 0.15, l.y + 0.9, Math.sin(a) * 0.15], 0.06, 0.06, 0.015);
  }
  for (const parts of [L0, L1]) {
    const near = parts === L0; const seg = near ? 20 : 10;
    // the primary winding: a glass tube full of lightning, twice round the shaft from the ground to the crown
    const n = near ? 72 : 30; const TURNS = 2.6;
    const at = (q: number): [number, number, number] => { const y = 1.15 + (q / n) * 6.5; const a = 2.2 + (q / n) * TURNS * Math.PI * 2; const r = up(y) + 0.2; return [Math.sin(a) * r, y, Math.cos(a) * r]; };
    parts.paint('#1c4f9e');
    for (let q = 0; q < n; q++) beam(parts, 'lightning_glass', at(q), at(q + 1), near ? 0.13 : 0.15, near ? 0.13 : 0.15, 0.03, [Math.sin(2.2 + ((q + 0.5) / n) * TURNS * Math.PI * 2), 0, Math.cos(2.2 + ((q + 0.5) / n) * TURNS * Math.PI * 2)]);
    parts.paint(null);
    for (let q = 3; q < n; q += near ? 6 : 10) { const [x, y, z] = at(q); box(parts, 'coil_brass', x * 0.95, y - 0.16, z * 0.95, 0.3, 0.32, 0.3, Math.atan2(x, z), 0.04); }
    // the footing: a ring of brass-bound copper bells, each a capacitor taller than a trainer's hip
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8; if (Math.cos(a) > 0.95) continue;
      const m = trs(Math.sin(a) * 2.42, 0, Math.cos(a) * 2.42);
      lathe(parts.paint('#58a892'), 'copper_oxide', [[0.3, 0], [0.3, 0.9], [0.22, 1.05], [0.001, 1.08]], { segments: near ? 12 : 6, smooth: false }, m); parts.paint(null);
      for (const y of [0.12, 0.5, 0.86]) lathe(parts, 'coil_brass', [[0.3, y - 0.05], [0.35, y], [0.3, y + 0.05]], { segments: near ? 12 : 6, smooth: false }, m);
      lathe(parts, 'insulator_glass', [[0.06, 1.05], [0.13, 1.12], [0.07, 1.18], [0.13, 1.25], [0.03, 1.34]], { segments: near ? 8 : 5, smooth: false }, m);
    }
    // the collar the town's cables leave from
    lathe(parts, 'coil_brass', [[up(6.9), 6.72], [2.25, 6.8], [2.25, 7.0], [up(6.9), 7.08]], { segments: seg, smooth: false });
    // the door, a gauge board beside it with a live dial
    parts.paint('#2f4a5e'); box(parts, 'harbour_plank', 0, 0.5, 2.12, 1.1, 2.05, 0.14, 0, 0.02); parts.paint(null);
    for (const s of [-1, 1]) box(parts, 'copper_oxide', s * 0.68, 0.4, 2.14, 0.16, 2.35, 0.26, 0, 0.03);
    box(parts, 'copper_oxide', 0, 2.68, 2.16, 1.65, 0.2, 0.36, 0, 0.03);
    box(parts, 'storm_slate', 0, 0, 2.55, 1.6, 0.42, 0.6, 0, 0.04);
    const g = trs(0, 0, 0, -0.62);
    box(parts, 'copper_oxide', 0, 1.25, up(1.6) + 0.12, 0.85, 1.05, 0.2, 0, 0.04, g);
    for (const [x, y] of [[-0.2, 2.02], [0.2, 2.02], [0, 1.6]] as const) {
      const d = g.clone().multiply(trs(x, y, up(1.6) + 0.23)).multiply(new Matrix4().makeRotationX(Math.PI / 2));
      lathe(parts, 'coil_brass', [[0.19, 0], [0.19, 0.05], [0.14, 0.06]], { segments: 12, smooth: false }, d);
      lathe(parts, 'lightning_glass', [[0.14, 0.035], [0.001, 0.036]], { segments: 10, smooth: false }, d);
    }
  }
  return finish(t, ['tower_stone', 'storm_slate', 'coil_brass', 'copper_oxide', 'lightning_glass', 'harbour_plank']);
}

/** `galvan_span`: two lattice pylons with crystal insulators (the lights) carrying a copper truss over the road. */
function galvanSpan(ctx: SetPieceContext): PropGeo {
  const t = tiers3();
  const [L0, L1] = t;
  const lights = spLights('galvan_span');
  for (const l of lights) {
    const g = ctx.ground(l.x, l.z);
    for (const parts of [L0, L1]) {
      box(parts, 'storm_slate', l.x, g - 0.3, l.z, 1.6, 0.8, 1.6, 0, 0.05);
      for (const [dx, dz] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]] as const) beam(parts, 'copper_oxide', [l.x + dx, g + 0.4, l.z + dz], [l.x + dx * 0.3, l.y - 0.6, l.z + dz * 0.3], 0.12, 0.12, 0.02);
    }
    for (let y = g + 1.2; y < l.y - 0.8; y += 0.9) {
      const f = (y - g) / (l.y - g);
      const w = 0.5 - f * 0.35;
      beam(L0, 'copper_oxide', [l.x - w, y, l.z - w], [l.x + w, y + 0.9, l.z + w], 0.05, 0.05, 0.01);
      beam(L0, 'copper_oxide', [l.x + w, y, l.z - w], [l.x - w, y + 0.9, l.z + w], 0.05, 0.05, 0.01);
    }
    // the insulator crown is the light's housing: built at the pylon head (M3-all-6: without the translation both
    // crowns stood at the span's origin, 10.3 m from their lights)
    const head = trs(l.x, 0, l.z);
    for (const parts of t) lathe(parts, 'lightning_glass', [[0.001, l.y - 0.55], [0.28, l.y - 0.3], [0.3, l.y + 0.3], [0.001, l.y + 0.5]], { segments: 6, smooth: false }, head);
    lathe(L0, 'insulator_glass', [[0.2, l.y - 0.75], [0.3, l.y - 0.68], [0.2, l.y - 0.6], [0.3, l.y - 0.52]], { segments: 10, smooth: true }, head);
  }
  // the truss between the pylon heads
  const [a, b] = lights as [typeof lights[0], typeof lights[0]];
  for (const dz of [-0.6, 0.6]) {
    beam(L0, 'copper_oxide', [a.x, a.y - 0.9, dz], [b.x, b.y - 0.9, dz], 0.14, 0.14, 0.02);
    beam(L0, 'copper_oxide', [a.x, a.y - 1.9, dz], [b.x, b.y - 1.9, dz], 0.14, 0.14, 0.02);
    beam(L1, 'copper_oxide', [a.x, a.y - 1.4, dz], [b.x, b.y - 1.4, dz], 0.3, 0.3, 0.02);
    for (let x = a.x + 1; x < b.x - 0.5; x += 1.4) beam(L0, 'copper_oxide', [x, a.y - 1.9, dz], [x + 1.4, a.y - 0.9, dz], 0.07, 0.07, 0.012);
  }
  return finish(t, ['storm_slate', 'copper_oxide', 'lightning_glass', 'insulator_glass']);
}

export const STORM_SET: BiomeSet = {
  biome: 'storm',
  building: STORM_BUILDING,
  props: STORM_PROPS,
  trees: [{ kind: 'tree_pine', shape: { ...TREE_SHAPES.pine, lean: 0.4 }, bark: 'grove_bark', leaf: 'pine_needle', weight: 1 }],
  rock: 'storm_slate',
  tallGrass: 'tall_grass',
  tuft: 'tall_grass',
  bushLeaf: null,
  flower: null,
  density: { treeMargin: 0.02, treeInterior: 0.02, rock: 0.012, bush: 0, flower: 0, tuft: 0.2, tallGrass: 2.2 },
  boundary: 'rocks',
  accent: 'lightning_glass',
  dress: ['insulator_glass'],
  setPieces: { storm_coil_tower: coilTower, galvan_span: galvanSpan },
};
