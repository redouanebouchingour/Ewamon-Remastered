/**
 * §10.5.4 — the `storm` set (Stormrook, Galvan Route): squat stone houses under slate and verdigris roofs, brass
 * fittings, crystal lamps, slate outcrops, wind-bent pines; set-pieces `storm_coil_tower` (a stone tower wound with
 * brass coils under a lightning-glass crown — the light at 9.2 m) and `galvan_span` (a copper truss bridge on two
 * pylons capped with crystal insulators).
 */
import { Matrix4 } from 'three/webgpu';
import { beam, box, lathe, trs } from '../geo.js';
import { SET_PIECE_EXTENT } from '../layout.js';
import { createPrng } from '../prng.js';
import type { BuildingStyle } from './buildings.js';
import { brinks, finish, spLights, tiers3, tower } from './common.js';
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

/**
 * `galvan_span`: where the road crosses the gorge a copper girder stands on either side of it, wherever the ground beside it falls away, on
 * an arch of its own; and at each end a portal of the line spans the road, its insulator crown over the middle (the lights), with the wires
 * from one to the other.
 */
function galvanSpan(ctx: SetPieceContext): PropGeo {
  const t = tiers3();
  const HW = SET_PIECE_EXTENT.galvan_span.hw - 2.4; const road = (x: number): number => Math.max(ctx.ground(x, -1.6), ctx.ground(x, 0), ctx.ground(x, 1.6));
  let [a0, a1] = [Infinity, -Infinity];
  for (const s of [-1, 1]) for (const [x0, x1] of brinks(ctx.ground, s * 2.9, HW, 1.1, 0.35)) {
    a0 = Math.min(a0, x0); a1 = Math.max(a1, x1);
    const len = x1 - x0; const n = Math.max(2, Math.round(len / 1.5)); const step = len / n; const z = s * 2.52; const y = road((x0 + x1) / 2);
    for (const [k, parts] of t.entries()) {
      // the earth bank behind a slate face, the girder over it: two chords, posts, one brace to a bay
      box(parts, 'storm_slate', (x0 + x1) / 2, y - 1.5, s * 2.44, len, 1.5, 0.2, 0, 0.03);
      for (const [h, w] of [[1.06, 0.16], [0.06, 0.2]] as const) beam(parts, 'copper_oxide', [x0, y + h, z], [x1, y + h, z], w, w, 0.025);
      if (k === 2) continue;
      for (let i = 0; i <= n; i++) { const x = x0 + i * step; beam(parts, 'copper_oxide', [x, y - 1.3, z], [x, y + 1.12, z], 0.12, 0.12, 0.02); if (i < n) beam(parts, 'copper_oxide', [x, y + (i % 2 ? 1.0 : 0.1), z], [x + step, y + (i % 2 ? 0.1 : 1.0), z], 0.07, 0.07, 0.012); }
      for (const x of [x0, x1]) { box(parts, 'storm_slate', x, y - 0.8, z, 0.55, 2.2, 0.55, 0, 0.05); if (k === 0) lathe(parts, 'coil_brass', [[0.2, 1.4], [0.24, 1.46], [0.14, 1.6], [0.001, 1.68]], { segments: 8, smooth: false }, trs(x, y, z)); }
      // the arch that carries it, springing from the gorge's sides
      const m = k === 0 ? 10 : 6; const rise = 3.4; const at = (u: number): [number, number, number] => [x0 + 0.4 + u * (len - 0.8), y - 1.45 - rise * (2 * u - 1) ** 2, z + s * 0.06];
      for (let i = 0; i < m; i++) beam(parts, 'copper_oxide', at(i / m), at((i + 1) / m), 0.26, 0.2, 0.03, [0, 0, 1]);
      if (k === 0) for (let i = 1; i < 10; i++) { const q = at(i / 10); if (q[1] < y - 1.7) beam(parts, 'copper_oxide', q, [q[0], y - 1.3, q[2]], 0.09, 0.09, 0.015); }
    }
  }
  // the deck: planks across the road over the crossing, flush with it
  if (a1 > a0) {
    const n = Math.round((a1 - a0) / 0.42); const step = (a1 - a0) / n; const p = createPrng(ctx.seed);
    for (let i = 0; i < n; i++) { const x = a0 + (i + 0.5) * step; box(t[0], 'harbour_plank', x, road(x) - 0.04, 0, step - 0.03, 0.09, 4.7 - p.next() * 0.1, 0, 0.012); if (i % 3 === 1) for (const parts of [t[1], t[2]]) box(parts, 'harbour_plank', x, road(x) - 0.04, 0, step * 3, 0.09, 4.7, 0, 0.012); }
  }
  // the portals: legs beside the road, a double head over whoever walks under it, three insulators
  const lights = spLights('galvan_span');
  for (const l of lights) {
    const top = l.y - 0.62;
    for (const [k, parts] of t.entries()) {
      for (const s of [-1, 1]) {
        const g = ctx.ground(l.x, s * 2.9);
        box(parts, 'storm_slate', l.x, g - 0.4, s * 2.9, 0.7, 0.62, 0.7, 0, 0.05);
        for (const dx of [-0.24, 0.24]) beam(parts, 'copper_oxide', [l.x + dx, g + 0.15, s * 2.9], [l.x + dx * 0.55, top, s * 2.45], 0.13, 0.13, 0.02);
        if (k === 0) for (let y = g + 0.7, i = 0; y < top - 0.7; y += 0.62, i++) { const f = (y - g) / (top - g); const q = 2.9 - 0.45 * f; const w = (i % 2 ? 1 : -1) * 0.24 * (1 - 0.45 * f); beam(parts, 'copper_oxide', [l.x - w, y, s * q], [l.x + w, y + 0.62, s * (q - 0.04)], 0.05, 0.05, 0.01); }
        if (k < 2) beam(parts, 'copper_oxide', [l.x, top - 1.1, s * 2.55], [l.x, top - 0.05, s * 1.35], 0.1, 0.1, 0.02);
        if (k < 2) lathe(parts, 'insulator_glass', [[0.001, top - 0.02], [0.17, top + 0.04], [0.09, top + 0.12], [0.17, top + 0.2], [0.09, top + 0.28], [0.13, top + 0.34], [0.001, top + 0.42]], { segments: k === 0 ? 10 : 6, smooth: true }, trs(l.x, 0, s * 2.0));
      }
      for (const y of [top - 0.4, top]) beam(parts, 'copper_oxide', [l.x, y, -2.75], [l.x, y, 2.75], 0.16, 0.16, 0.025);
      if (k === 0) for (let i = 0; i < 6; i++) beam(parts, 'copper_oxide', [l.x, top - (i % 2 ? 0 : 0.4), -2.4 + i * 0.8], [l.x, top - (i % 2 ? 0.4 : 0), -1.6 + i * 0.8], 0.06, 0.06, 0.012);
      // the insulator crown is the light's housing: at the head of the portal, over the middle of the road
      const head = trs(l.x, 0, l.z);
      lathe(parts, 'lightning_glass', [[0.001, l.y - 0.55], [0.28, l.y - 0.3], [0.3, l.y + 0.3], [0.001, l.y + 0.5]], { segments: 6, smooth: false }, head);
      if (k === 0) lathe(parts, 'insulator_glass', [[0.2, l.y - 0.75], [0.3, l.y - 0.68], [0.2, l.y - 0.6], [0.3, l.y - 0.52]], { segments: 10, smooth: true }, head);
    }
  }
  const [a, b] = lights as [typeof lights[0], typeof lights[0]];
  for (const z of [-2.0, 2.0]) for (const [k, parts] of [t[0], t[1]].entries()) {
    const n = k === 0 ? 12 : 5; const wire = (u: number): [number, number, number] => [a.x + (b.x - a.x) * u, a.y - 0.24 + (b.y - a.y) * u - 0.7 * 4 * u * (1 - u), z];
    for (let i = 0; i < n; i++) beam(parts, 'coil_brass', wire(i / n), wire((i + 1) / n), 0.035, 0.035, 0.008);
  }
  return finish(t, ['storm_slate', 'copper_oxide', 'lightning_glass', 'insulator_glass', 'coil_brass', 'harbour_plank']);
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
