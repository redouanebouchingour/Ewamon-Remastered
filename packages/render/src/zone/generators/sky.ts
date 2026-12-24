/**
 * §10.5.4 — the `sky` set (Skyrend, Ascent Route): marble houses under dragon-scale tile with gilt trim and
 * frosted windows, prayer-silk banners, cloud-stone crags, snow pines; set-pieces `sky_shrine` (a three-tier pagoda
 * on marble columns with two lanterns) and `ascent_stair` (a stone stair climbing to a gilt gate, a lantern at its
 * foot).
 */
import { beam, box, card, lathe, trs, type Parts } from '../geo.js';
import type { BuildingStyle } from './buildings.js';
import { finish, lanternAt, spLights, stair, tiers3 } from './common.js';
import { TREE_SHAPES } from './nature.js';
import type { PropStyle } from './props.js';
import type { BiomeSet, SetPieceContext } from './set.js';
import type { PropGeo } from '../types.js';

export const SKY_BUILDING: BuildingStyle = {
  wall: 'sky_marble', upperWall: 'sky_marble', frame: 'dragon_scale_tile', plinth: 'cloud_stone', door: 'timber', glass: 'frost_glass', litGlass: 'glass_warm',
  sill: 'cloud_stone', trim: 'gold_leaf', chimney: 'cloud_stone', metal: 'gold_leaf', greenery: null,
  roofs: { slate: 'slate_roof', thatch: 'dragon_scale_tile', tile: 'dragon_scale_tile', plate: 'gold_leaf' },
  storey: 2.8, pitchDeg: 30, overhang: 0.55, stoneBand: 0,
  // limewash in the colours of the high villages, a madder band under the eaves, snow on the tiles
  paints: [
    { sky_marble: '#e6ddcb', timber: '#8e2f2a' },
    { sky_marble: '#c98a5a', timber: '#2c5f66' },
    { sky_marble: '#dcb56c', timber: '#8e2f2a', dragon_scale_tile: '#7a3340' },
    { sky_marble: '#a9b9c4', timber: '#8e2f2a' },
    { sky_marble: '#d9a48a', timber: '#2c5f66', dragon_scale_tile: '#35505f' },
    { sky_marble: '#e2d8c4', timber: '#a5562c', dragon_scale_tile: '#7a3340' },
  ],
  // the great house: madder walls on a white foot, prayer wheels along it
  grandPaint: { sky_marble: '#a5493a', timber: '#e0c27a', dragon_scale_tile: '#2b6a70' },
  wheels: true,
  cornice: { surface: 'timber', color: '#7d2a2a' },
  snow: true,
  banner: { surface: 'sailcloth', cloth: '#28626b', mark: '#e0b552' },
};

export const SKY_PROPS: PropStyle = {
  // M3 review fixes (R-skyrend-3 / M3-skyrend-2): stall timber was the teal scale tile (it read as knitted fabric) and the
  // awnings the rainbow prayer-flag card; timber posts under teal tile roofs now (the flags stay on the shrine)
  wood: 'timber', metal: 'gold_leaf', stone: 'cloud_stone', housingGlass: 'glass_warm', glow: 'glass_warm', crystal: 'frost_glass', candle: 'glass_warm',
  cloth: 'sailcloth', awning: ['#8e2f2a', '#e0b552'], soil: 'snow', leaf: 'pine_needle', rock: 'cloud_stone', water: 'water_pond',
};

/**
 * A square pyramid roof (4-segment lathe, edges on the axes) of half-width w/2 + 0.6 m overhang rising `rise`, with a curled eave
 * lip, and a flat marble soffit inside the lip: the tiles are one-sided, so without it one looks through the roof from below.
 */
function tierRoof(parts: Parts, y: number, w: number, rise: number): void {
  const R = (w / 2 + 0.6) * Math.SQRT2;
  lathe(parts, 'sky_marble', [[0.001, y - 0.12], [R * 1.04, y - 0.12]], { segments: 4, phase: Math.PI / 4, smooth: false });
  // snow has slid off all but the top of them
  lathe(parts, 'snow', [[R * 0.5, y + rise * 0.585], [R * 0.47, y + rise * 0.66], [0.36, y + rise * 1.06], [0.001, y + rise * 1.12]], { segments: 4, phase: Math.PI / 4, smooth: false });
  lathe(parts, 'dragon_scale_tile', [[R * 1.04, y - 0.12], [R, y + 0.05], [R * 0.55, y + rise * 0.55], [0.35, y + rise], [0.001, y + rise + 0.05]], { segments: 4, phase: Math.PI / 4, smooth: false });
}

/** `sky_shrine`: a marble platform, eight columns, three diminishing dragon-scale roofs with a gilt finial; two lanterns. */
function skyShrine(ctx: SetPieceContext): PropGeo {
  const t = tiers3();
  const [L0, L1] = t;
  const RED = '#a23428'; const TEAL = '#2b6a70';
  for (const [k, parts] of t.entries()) {
    box(parts, 'cloud_stone', 0, -0.5, 0, 9.5, 1.1, 9.5, 0, 0.06);
    box(parts, 'sky_marble', 0, 0.6, 0, 8.4, 0.3, 8.4, 0, 0.04);
    if (k < 2) for (const [x, z] of [[-3.3, -3.3], [0, -3.3], [3.3, -3.3], [-3.3, 0], [3.3, 0], [-3.3, 3.3], [0, 3.3], [3.3, 3.3]] as const) {
      const m = trs(x, 0, z); const o = { segments: k === 0 ? 12 : 6, smooth: true };
      lathe(parts, 'cloud_stone', [[0.46, 0.9], [0.46, 1.02], [0.36, 1.14]], { ...o, smooth: false }, m);
      lathe(parts.paint(RED), 'sky_marble', [[0.3, 1.12], [0.27, 3.3]], { ...o, uvScale: 0.3 }, m); parts.paint(null);
      for (const y of [1.5, 3.25]) lathe(parts, 'gold_leaf', [[0.29, y - 0.05], [0.33, y], [0.29, y + 0.05]], { ...o, smooth: false }, m);
      box(parts, 'gold_leaf', x, 3.34, z, 0.62, 0.14, 0.62, 0, 0.03); box(parts.paint(TEAL), 'sky_marble', x, 3.46, z, 0.8, 0.26, 0.8, 0, 0.04); parts.paint(null);
    }
    box(parts.paint(RED), 'sky_marble', 0, 3.7, 0, 7.6, 0.4, 7.6, 0, 0.04); parts.paint(null);
    tierRoof(parts, 4.1, 7.6, 1.6);
    box(parts, 'sky_marble', 0, 4.8, 0, 4.4, 1.9, 4.4, 0, 0.04);   // down into the lower roof: its tiles meet these walls at 5.05
    tierRoof(parts, 6.7, 4.4, 1.1);
    lathe(parts, 'gold_leaf', [[0.25, 7.6], [0.12, 8.3], [0.2, 8.6], [0.001, 9.4]], { segments: 8, smooth: false });
  }
  for (const parts of [L0, L1]) {
    // three steps up on every side, gilt along the hips, a gilt line on the lintel, lattice windows above
    for (let q = 0; q < 4; q++) {
      const m = trs(0, 0, 0, (q * Math.PI) / 2);
      for (let k = 0; k < 3; k++) box(parts, 'cloud_stone', 0, -0.4, 4.9 + (2 - k) * 0.3, 2.6, 0.4 + 0.2 * (k + 1), 0.62, 0, 0.03, m);
      for (const y of [3.74, 4.0]) box(parts, 'gold_leaf', 0, y, 3.83, 7.7, 0.05, 0.05, 0, 0.012, m);
      for (let x = -3.2; x <= 3.21; x += 0.8) box(parts, 'gold_leaf', x, 3.83, 3.82, 0.12, 0.12, 0.05, Math.PI / 4, 0.02, m);
      for (const [y, w, rise] of [[4.1, 7.6, 1.6], [6.7, 4.4, 1.1]] as const) {
        const e = (w / 2 + 0.6) * 1.02;
        beam(parts, 'gold_leaf', [e, y + 0.06, e], [e * 0.56, y + rise * 0.57, e * 0.56], 0.16, 0.12, 0.03, [0, 1, 0], m);
        beam(parts, 'gold_leaf', [e * 0.56, y + rise * 0.57, e * 0.56], [0.25, y + rise + 0.02, 0.25], 0.16, 0.12, 0.03, [0, 1, 0], m);
        lathe(parts, 'gold_leaf', [[0.001, 0.02], [0.13, -0.3], [0.17, -0.36], [0.001, -0.36]], { segments: 7, smooth: false }, m.clone().multiply(trs(e - 0.1, y - 0.12, e - 0.1)));   // a bell under every corner
      }
      box(parts.paint(RED), 'sky_marble', 0, 5.3, 2.2, 4.44, 0.2, 0.12, 0, 0.02, m); box(parts, 'sky_marble', 0, 6.42, 2.2, 4.44, 0.2, 0.12, 0, 0.02, m); parts.paint(null);
      for (const x of [-1.3, 0, 1.3]) {
        box(parts, 'frost_glass', x, 5.6, 2.2, 0.8, 0.7, 0.06, 0, 0.01, m);
        parts.paint(TEAL);
        for (const s of [-1, 1]) box(parts, 'sky_marble', x + s * 0.44, 5.55, 2.23, 0.1, 0.8, 0.1, 0, 0.015, m);
        for (const v of [5.52, 6.28]) box(parts, 'sky_marble', x, v, 2.23, 0.98, 0.1, 0.1, 0, 0.015, m);
        if (parts === L0) for (const s of [-0.2, 0, 0.2]) box(parts, 'sky_marble', x + s, 5.6, 2.24, 0.04, 0.7, 0.05, 0, 0.01, m);
        parts.paint(null);
      }
    }
    // the great bell, its yoke and the log that strikes it
    const seg = parts === L0 ? 20 : 10;
    beam(parts.paint(RED), 'sky_marble', [-3.5, 3.5, 0], [3.5, 3.5, 0], 0.34, 0.34, 0.04); parts.paint(null);
    lathe(parts, 'gold_leaf', [[0.001, 3.4], [0.16, 3.36], [0.3, 3.2], [0.62, 3.05], [0.74, 2.7], [0.78, 2.1], [0.9, 1.78], [0.9, 1.68], [0.76, 1.68], [0.66, 2.1]], { segments: seg, smooth: true });
    for (const y of [2.2, 2.75]) lathe(parts, 'gold_leaf', [[0.77, y - 0.05], [0.83, y], [0.77, y + 0.05]], { segments: seg, smooth: false });
    beam(parts, 'timber', [1.3, 2.2, 0], [2.7, 2.2, 0], 0.24, 0.24, 0.05);
    for (const x of [1.6, 2.4]) beam(parts, 'lantern_metal', [x, 2.3, 0], [x, 3.4, 0], 0.05, 0.05, 0.01);
    // offering bowls round its foot, a prayer stone at each corner of the floor
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.3; lathe(parts, 'gold_leaf', [[0.06, 0.9], [0.17, 1.04], [0.14, 1.04]], { segments: 8, smooth: false }, trs(Math.cos(a) * 1.35, 0, Math.sin(a) * 1.35)); }
  }
  // prayer silk strips on the columns
  for (const [x, z] of [[-3.3, 3.68], [3.3, 3.68], [-3.68, 3.3], [3.68, -3.3]] as const) card(t[0], 'prayer_silk', x, 1.4, z, 0.5, 2.0, Math.abs(x) > 3.5 ? Math.PI / 2 : 0, 0, undefined, 0.6, [0, 0, 1, 1], true);
  for (const l of spLights('sky_shrine')) lanternAt(t, ctx.set, l.x, l.y, l.z, ctx.ground(l.x, l.z), ctx.seed + Math.round(l.x));
  return finish(t, ['cloud_stone', 'sky_marble', 'dragon_scale_tile', 'gold_leaf', 'timber', 'frost_glass', 'prayer_silk', 'lantern_metal', 'glass_warm']);
}

/** `ascent_stair`: a 16-step stone stair between cloud-stone cheeks up to a gilt gate; a lantern at its foot. */
function ascentStair(ctx: SetPieceContext): PropGeo {
  const t = tiers3();
  const run = 14; const rise = 3.2;
  for (const [k, parts] of t.entries()) {
    stair(parts, 'cloud_stone', 3.6, run, rise, k === 0 ? 16 : 8, trs(0, ctx.ground(0, -run / 2), -run / 2));
    for (const s of [-1, 1]) box(parts, 'cloud_stone', s * 2.1, ctx.ground(s * 2.1, 0) - 0.5, 0, 0.6, rise * 0.6 + 1.1, run, 0, 0.05);
  }
  // the gate at the top
  const gy = ctx.ground(0, -run / 2) + rise;
  for (const parts of [t[0], t[1]]) {
    for (const s of [-1, 1]) beam(parts, 'sky_marble', [s * 2.2, gy, run / 2], [s * 2.2, gy + 4.2, run / 2], 0.45, 0.45, 0.05);
    beam(parts, 'gold_leaf', [-3.2, gy + 4.2, run / 2], [3.2, gy + 4.2, run / 2], 0.5, 0.35, 0.05);
    beam(parts, 'sky_marble', [-2.8, gy + 3.5, run / 2], [2.8, gy + 3.5, run / 2], 0.3, 0.25, 0.04);
  }
  for (const l of spLights('ascent_stair')) lanternAt(t, ctx.set, l.x, l.y, l.z, ctx.ground(l.x, l.z), ctx.seed);
  return finish(t, ['cloud_stone', 'sky_marble', 'gold_leaf', 'lantern_metal', 'glass_warm']);
}

export const SKY_SET: BiomeSet = {
  biome: 'sky',
  building: SKY_BUILDING,
  props: SKY_PROPS,
  trees: [{ kind: 'tree_pine', shape: { ...TREE_SHAPES.pine, snow: true }, bark: 'grove_bark', leaf: 'pine_needle', weight: 1 }],
  rock: 'cloud_stone',
  tallGrass: 'tall_grass',
  tuft: 'tall_grass',
  bushLeaf: 'pine_needle',
  flower: null,
  density: { treeMargin: 0.024, treeInterior: 0.02, rock: 0.012, bush: 0.006, flower: 0, tuft: 0.12, tallGrass: 2.0 },
  boundary: 'rocks',
  accent: 'gold_leaf',
  dress: ['prayer_silk'],
  setPieces: { sky_shrine: skyShrine, ascent_stair: ascentStair },
};
