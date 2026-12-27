/**
 * The world map's region art: where each zone sits on the painted region (a hand-placed layout in map pixels, west
 * to east along the story road, the side spurs north and south as their links say) and the pixel-art painter that
 * draws the land, the sea, the biomes, mountains, forests, the river and the roads into one small RGBA image. The
 * screen scales it up with nearest-neighbour sampling, so it reads like a handheld region map.
 *
 * Pure and deterministic: a fixed seed, no Math.random, no DOM. `paintRegion()` is memoised; the markers, labels and
 * the player's state sit on top of it in the DOM (MapScreen), so the image never changes per player. It also says which
 * zone each pixel belongs to: a place that is grey for this player is greyed in a copy of the pixels (`greyRegion`).
 */
import { UTOPIA_CAMPS, allZones, harvestStateFor } from '@ewa/content';
import type { Biome, ZoneId, ZoneKind } from '@ewa/content';
import { MAP_LINKS } from './worldMap';

/** The art's size in map pixels. */
export const REGION_W = 256;
export const REGION_H = 160;

export type LabelSide = 'n' | 's' | 'e' | 'w';

export interface RegionSpot {
  /** map pixel, 0 = west / north edge */
  readonly x: number;
  readonly y: number;
  /** which side of the marker its name sits on (towns, landmarks and the wild area carry a name on the map) */
  readonly label: LabelSide;
}

/** Every zone's place on the region. A new zone fails to compile until it has one. */
export const REGION_SPOTS: Readonly<Record<ZoneId, RegionSpot>> = {
  mirevale: { x: 22, y: 80, label: 'n' },
  mire_route: { x: 34, y: 91, label: 's' },
  cinderhold: { x: 46, y: 102, label: 'w' },
  ash_route: { x: 58, y: 114, label: 's' },
  saltmourn: { x: 72, y: 124, label: 's' },
  tide_route: { x: 86, y: 130, label: 's' },
  stormrook: { x: 100, y: 122, label: 's' },
  galvan_route: { x: 111, y: 110, label: 'e' },
  marrowdig: { x: 122, y: 98, label: 'w' },
  the_rift: { x: 126, y: 130, label: 's' },
  deepcut_route: { x: 136, y: 92, label: 's' },
  ewa_utopia: { x: 118, y: 44, label: 'n' },
  vesperveil: { x: 150, y: 86, label: 's' },
  umbral_observatory: { x: 158, y: 62, label: 'n' },
  hollow_route: { x: 164, y: 94, label: 's' },
  forgewall: { x: 178, y: 102, label: 's' },
  siege_route: { x: 190, y: 94, label: 's' },
  skyrend: { x: 200, y: 80, label: 'e' },
  ascent_route: { x: 208, y: 66, label: 'e' },
  eclipse_shrine: { x: 220, y: 54, label: 'n' },
  solenne: { x: 234, y: 66, label: 's' },
  celestial_spire: { x: 236, y: 34, label: 'n' },
};

/** The zones in the order `RegionImage.zoneOf` numbers them. */
export const REGION_ZONES = Object.keys(REGION_SPOTS) as readonly ZoneId[];
/** `RegionImage.zoneOf` where no zone lies: the open sea, the islands, the land between. */
export const NO_ZONE = 255;

/** Ewa Utopia's wild area on the map: a disc this many map pixels across its 768 m side's half. */
const UTOPIA_R = 34;
const UTOPIA_SCALE = UTOPIA_R / 384;

/** A Utopia world position (x, z in metres, n = -z) on the region. */
export function utopiaToRegion(x: number, z: number): { readonly x: number; readonly y: number } {
  const c = REGION_SPOTS.ewa_utopia;
  return { x: c.x + x * UTOPIA_SCALE, y: c.y + z * UTOPIA_SCALE };
}

/** The camps' places on the region (fast-travel stops inside the wild area). */
export const CAMP_SPOTS: ReadonlyMap<string, { readonly x: number; readonly y: number }> = new Map(
  UTOPIA_CAMPS.map((c) => [c.id, utopiaToRegion(c.x, c.z)]),
);

// ─── painting ────────────────────────────────────────────────────────────────

type Paint = Biome | 'wild' | 'frost';
type Rgb = readonly [number, number, number];

const scale = (c: Rgb, k: number): Rgb => [Math.min(255, Math.round(c[0] * k)), Math.min(255, Math.round(c[1] * k)), Math.min(255, Math.round(c[2] * k))];
const hex = (h: string): Rgb => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

interface Palette {
  readonly base: Rgb;
  readonly dark: Rgb;
  readonly light: Rgb;
  /** the coast: sand, or a dark cliff edge */
  readonly shore: 'sand' | 'cliff';
}

const PAL: Readonly<Record<Paint, Palette>> = {
  grove: { base: hex('#5b8a4c'), dark: hex('#466f3b'), light: hex('#76a361'), shore: 'sand' },
  wild: { base: hex('#6e9c50'), dark: hex('#557f3d'), light: hex('#8cb768'), shore: 'sand' },
  cinder: { base: hex('#6e4f45'), dark: hex('#523831'), light: hex('#8a6656'), shore: 'cliff' },
  salt: { base: hex('#c4b58c'), dark: hex('#a59670'), light: hex('#ddd1ab'), shore: 'sand' },
  storm: { base: hex('#6c7c89'), dark: hex('#53616c'), light: hex('#8796a2'), shore: 'cliff' },
  marrow: { base: hex('#a27f4c'), dark: hex('#826339'), light: hex('#bd9a63'), shore: 'cliff' },
  vesper: { base: hex('#685a80'), dark: hex('#514566'), light: hex('#82739b'), shore: 'sand' },
  forge: { base: hex('#7b6e63'), dark: hex('#5f544b'), light: hex('#968979'), shore: 'cliff' },
  sky: { base: hex('#9aa8b2'), dark: hex('#7a8893'), light: hex('#c6d0d6'), shore: 'cliff' },
  frost: { base: hex('#c9d5dc'), dark: hex('#a6b5bf'), light: hex('#eef2f4'), shore: 'cliff' },
  capital: { base: hex('#c4a457'), dark: hex('#a3853d'), light: hex('#dcc079'), shore: 'sand' },
  shrine: { base: hex('#b09878'), dark: hex('#917c5e'), light: hex('#cab397'), shore: 'sand' },
  rift: { base: hex('#3f3646'), dark: hex('#2c2532'), light: hex('#574b60'), shore: 'cliff' },
};

/** This many pixels of sea along a coast go with the zone on it. */
const SHALLOWS = 4;
const SEA_DEEP = hex('#1e4560');
const SEA_MID = hex('#285a7a');
const SEA_SHALLOW = hex('#3a7594');
const SEA_FOAM = hex('#7fb1c6');
const WAVE = hex('#4f87a3');
const SAND = hex('#d8c595');
const ROAD = hex('#ecdcaa');
const BRIDGE = hex('#9b7448');
const LAVA = hex('#e0582a');
const RIFT_DEEP = hex('#17121c');
const RIFT_EDGE = hex('#7a5a8c');
const SNOW = hex('#f3f6f7');
const TRUNK = hex('#5a3d2a');

/** A land anchor: land within `r` (noisy), painted with its biome. */
interface Anchor {
  readonly x: number;
  readonly y: number;
  readonly r: number;
  readonly paint: Paint;
  /** its number in REGION_ZONES; none for land no zone stands on */
  readonly zone?: number;
}

const KIND_R: Readonly<Record<ZoneKind, number>> = { town: 16, route: 15, story: 13, wild: UTOPIA_R };

/** Land around the road that no zone stands on: the continent's shoulders and a few islands. */
const SCENERY: readonly Anchor[] = [
  { x: 28, y: 52, r: 22, paint: 'grove' },
  { x: 12, y: 92, r: 10, paint: 'grove' },
  { x: 62, y: 72, r: 15, paint: 'cinder' },
  { x: 82, y: 98, r: 14, paint: 'salt' },
  { x: 162, y: 40, r: 16, paint: 'vesper' },
  { x: 206, y: 38, r: 19, paint: 'sky' },
  { x: 160, y: 118, r: 13, paint: 'marrow' },
  { x: 192, y: 124, r: 19, paint: 'forge' },
  { x: 226, y: 92, r: 15, paint: 'capital' },
  { x: 244, y: 50, r: 9, paint: 'shrine' },
  // islands
  { x: 18, y: 138, r: 7, paint: 'salt' },
  { x: 40, y: 140, r: 4, paint: 'salt' },
  { x: 238, y: 134, r: 8, paint: 'capital' },
  { x: 74, y: 18, r: 6, paint: 'storm' },
  { x: 132, y: 150, r: 4, paint: 'storm' },
];

/** Sea pushed into the land: the bays and inlets that give the coast its shape. */
const BAYS: readonly { readonly x: number; readonly y: number; readonly r: number }[] = [
  { x: 40, y: 134, r: 11 },
  { x: 84, y: 36, r: 9 },
  { x: 8, y: 116, r: 9 },
  { x: 214, y: 146, r: 13 },
  { x: 190, y: 14, r: 10 },
  { x: 250, y: 104, r: 9 },
  { x: 146, y: 146, r: 9 },
];

function anchors(): readonly Anchor[] {
  const out: Anchor[] = [];
  for (const z of allZones()) {
    const s = REGION_SPOTS[z.id];
    out.push({ x: s.x, y: s.y, r: KIND_R[z.kind], paint: z.kind === 'wild' ? 'wild' : z.biome, zone: REGION_ZONES.indexOf(z.id) });
  }
  return [...out, ...SCENERY];
}

// hash noise: integer lattice → [0, 1)
function hash(x: number, y: number, seed: number): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(seed | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

function valueNoise(x: number, y: number, seed: number): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = hash(x0, y0, seed);
  const b = hash(x0 + 1, y0, seed);
  const c = hash(x0, y0 + 1, seed);
  const d = hash(x0 + 1, y0 + 1, seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

function fbm(x: number, y: number, seed: number, octaves = 4): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += valueNoise(x * freq, y * freq, seed + i * 101) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return sum / norm;
}

const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);

/** Small sprites: O outline, L light face, D dark face, S snow, R lava, H canopy highlight, C canopy, c canopy shade, k trunk. */
const MOUNTAIN = ['...O...', '..OSO..', '.OLLDO.', 'OLLLDDO', 'OOOOOOO'];
const PEAK = ['....O....', '...OSO...', '..OSSDO..', '.OSLLDDO.', 'OLLLLDDDO', 'OOOOOOOOO'];
const VOLCANO = [
  '....ORRRO....',
  '....OLRDO....',
  '...OLLRDDO...',
  '..OLLLLRDDO..',
  '.OLLLLLDRDDO.',
  'OLLLLLLDDDDDO',
  'OOOOOOOOOOOOO',
];
const TREE = ['.OO.', 'OHCO', 'OCcO', '.Ok.'];
const SPIRE = ['.O.', 'OSO', 'OSO', 'OLD', 'OLD', 'OLD'];

interface RockColours {
  readonly light: Rgb;
  readonly dark: Rgb;
  readonly cap: Rgb;
}
const ROCK: Partial<Readonly<Record<Paint, RockColours>>> = {
  sky: { light: hex('#c3ccd3'), dark: hex('#7d8b97'), cap: SNOW },
  frost: { light: hex('#d7e0e6'), dark: hex('#8f9faa'), cap: SNOW },
  storm: { light: hex('#8b98a3'), dark: hex('#4f5c67'), cap: hex('#b4bec6') },
  marrow: { light: hex('#c29b62'), dark: hex('#83623a'), cap: hex('#d6b47c') },
  cinder: { light: hex('#8c6a5b'), dark: hex('#553b32'), cap: hex('#9d7a68') },
  forge: { light: hex('#958877'), dark: hex('#5a5047'), cap: hex('#a89b8a') },
};
const CANOPY: Partial<Readonly<Record<Paint, readonly [Rgb, Rgb]>>> = {
  grove: [hex('#3e6a35'), hex('#2d5027')],
  wild: [hex('#4b7c38'), hex('#365d28')],
  vesper: [hex('#4b3d62'), hex('#372c49')],
  capital: [hex('#7a8a3c'), hex('#5c6a2b')],
};
/** How thick each paint grows mountains / trees (chance per candidate spot). */
const MOUNTAIN_DENSITY: Partial<Readonly<Record<Paint, number>>> = { sky: 0.5, frost: 0.55, storm: 0.22, marrow: 0.14, cinder: 0.1, forge: 0.06 };
const TREE_DENSITY: Partial<Readonly<Record<Paint, number>>> = { grove: 0.55, wild: 0.28, vesper: 0.45, capital: 0.04 };

export interface RegionImage {
  readonly width: number;
  readonly height: number;
  /** RGBA, row-major */
  readonly data: Uint8ClampedArray;
  /** the zone of each pixel, a number in REGION_ZONES, or NO_ZONE */
  readonly zoneOf: Uint8Array;
}

let painted: RegionImage | null = null;

/** The region's pixel art (memoised). */
export function paintRegion(): RegionImage {
  painted ??= paint();
  return painted;
}

// ─── the grey places ─────────────────────────────────────────────────────────

/** How much of its colour a place has lost: nearly all of it once the Office took its Ewamon, partly while it is fading. */
const LOST = { intact: 0, thinning: 0.76, harvested: 0.96 } as const;
/** A grey place is paler as well: this far toward `ASH` at most. */
const PALER = 0.42;
const ASH = 168;
/** The border between grey and colour is mixed over this many pixels, in the dither the ground is painted with. */
const EDGE = 6;

/** How grey each zone of REGION_ZONES is for a player with these flags (0 = in colour). The Rift never had any colour, so it stays as it is painted. */
export function greyOf(flags: ReadonlySet<string>): readonly number[] {
  return REGION_ZONES.map((id) => (id === 'the_rift' ? 0 : LOST[harvestStateFor(id, flags)]));
}

/** The region's pixels with those zones greyed: a copy, the painted one stays as it is. */
export function greyRegion(art: RegionImage, grey: readonly number[]): Uint8ClampedArray {
  const out = new Uint8ClampedArray(art.data);
  if (!grey.some((g) => g > 0)) return out;
  const { width: W, height: H, zoneOf } = art;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      // each pixel asks a neighbour a few steps away: at a border some of them stand on the other side
      const xx = Math.min(W - 1, Math.max(0, x + Math.round((BAYER4[(y % 4) * 4 + (x % 4)]! - 0.5) * EDGE)));
      const yy = Math.min(H - 1, Math.max(0, y + Math.round((BAYER4[((x + 2) % 4) * 4 + (y % 4)]! - 0.5) * EDGE)));
      const g = grey[zoneOf[yy * W + xx]!] ?? 0;
      if (g === 0) continue;
      const [r, gr, b] = [out[i * 4]!, out[i * 4 + 1]!, out[i * 4 + 2]!];
      const l = 0.3 * r + 0.59 * gr + 0.11 * b;
      const pale = l + (ASH - l) * PALER * g;
      out[i * 4] = r + (pale - r) * g;
      out[i * 4 + 1] = gr + (pale - gr) * g;
      out[i * 4 + 2] = b + (pale - b) * g;
    }
  }
  return out;
}

/** Ewa Utopia's own looks: snow to the north-west, ash in the east, a mesa south-west, a lake in the middle. */
function utopiaPaint(px: number, py: number): Paint | 'lake' {
  const c = REGION_SPOTS.ewa_utopia;
  const wx = (px - c.x) / UTOPIA_SCALE;
  const wz = (py - c.y) / UTOPIA_SCALE;
  const wob = (fbm(px / 6, py / 6, 41) - 0.5) * 90;
  if (Math.hypot(wx + 70, wz - 95) + wob * 0.5 < 52) return 'lake';
  if (wz + wob < -90 && wx + wob < 40) return 'frost';
  if (wx + wob > 170) return 'cinder';
  if (wx + wob < -120 && wz + wob > 200) return 'marrow';
  return 'wild';
}

function paint(): RegionImage {
  const W = REGION_W;
  const H = REGION_H;
  const N = W * H;
  const all = anchors();
  const land = new Uint8Array(N);
  const water = new Uint8Array(N); // inland water: lake, river
  const paintOf: (Paint | null)[] = new Array<Paint | null>(N).fill(null);
  const zoneOf = new Uint8Array(N).fill(NO_ZONE);

  // 1. land and biome: the nearest anchor by distance / radius, the coast and the borders wobbled by noise
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      const coast = (fbm(x / 13, y / 13, 3) - 0.5) * 0.45 + (fbm(x / 4, y / 4, 5) - 0.5) * 0.12;
      const wx = x + (fbm(x / 9, y / 9, 11) - 0.5) * 12;
      const wy = y + (fbm(x / 9, y / 9, 13) - 0.5) * 12;
      let best = Infinity;
      let bestPaint: Paint = 'grove';
      let bestZone = NO_ZONE;
      let field = 0;
      for (const a of all) {
        const d = Math.hypot(x - a.x, y - a.y) / a.r;
        field += Math.exp(-0.7 * d * d);
      }
      for (const b of BAYS) {
        const d = Math.hypot(x - b.x, y - b.y) / b.r;
        field -= 1.4 * Math.exp(-0.9 * d * d);
      }
      for (const a of all) {
        const dw = Math.hypot(wx - a.x, wy - a.y) / a.r;
        if (dw < best) {
          best = dw;
          bestPaint = a.paint;
          bestZone = a.zone ?? NO_ZONE;
        }
      }
      // keep a sea margin round the frame
      const edge = Math.min(x, y, W - 1 - x, H - 1 - y);
      const margin = edge < 7 ? (7 - edge) * 0.08 : 0;
      if (field + coast - margin > 0.5) {
        land[i] = 1;
        zoneOf[i] = bestZone;
        let p: Paint | 'lake' = bestPaint;
        if (p === 'wild') p = utopiaPaint(x, y);
        if (p === 'lake') water[i] = 1;
        else paintOf[i] = p;
        if (p === 'lake') paintOf[i] = 'wild';
      }
    }
  }

  // 2. a lake in the north-west woods, and the river from the Utopia highlands to the south sea under Galvan Span
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (land[i] === 0) continue;
      if (Math.hypot(x - 34, (y - 40) * 1.3) + (fbm(x / 3, y / 3, 17) - 0.5) * 4 < 6.5) water[i] = 1;
    }
  }
  const river: readonly (readonly [number, number])[] = [
    [102, 66],
    [104, 78],
    [108, 92],
    [110, 104],
    [111, 116],
    [114, 128],
    [113, 140],
    [116, 156],
  ];
  strokePolyline(river, 0.25, (x, y) => {
    for (const [dx, dy] of [
      [0, 0],
      [1, 0],
    ] as const) {
      const xx = x + dx;
      const yy = y + dy;
      if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
      const i = yy * W + xx;
      if (land[i] === 1) water[i] = 1;
    }
  });

  // 3. distance to land over the sea (shallows, foam), and the coast cells
  const seaDist = new Int16Array(N).fill(-1);
  const queue: number[] = [];
  for (let i = 0; i < N; i++) {
    if (land[i] === 1) {
      seaDist[i] = 0;
      queue.push(i);
    }
  }
  for (let q = 0; q < queue.length; q++) {
    const i = queue[q]!;
    const x = i % W;
    const y = (i - x) / W;
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      const xx = x + dx;
      const yy = y + dy;
      if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
      const j = yy * W + xx;
      if (seaDist[j] !== -1) continue;
      seaDist[j] = seaDist[i]! + 1;
      // the shallows belong to the coast they lie at
      if (seaDist[j]! <= SHALLOWS) zoneOf[j] = zoneOf[i]!;
      queue.push(j);
    }
  }
  const coastal = (i: number): boolean => {
    const x = i % W;
    const y = (i - x) / W;
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      const xx = x + dx;
      const yy = y + dy;
      if (xx < 0 || yy < 0 || xx >= W || yy >= H) return true;
      if (land[yy * W + xx] === 0) return true;
    }
    return false;
  };

  const img = new Uint8ClampedArray(N * 4);
  const put = (i: number, c: Rgb): void => {
    img[i * 4] = c[0];
    img[i * 4 + 1] = c[1];
    img[i * 4 + 2] = c[2];
    img[i * 4 + 3] = 255;
  };
  const elev = (x: number, y: number): number => fbm(x / 16, y / 16, 23);

  // 4. ground: relief shading (light from the north-west), dithered between three tones, plus texture specks
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (land[i] === 0) {
        const d = seaDist[i]!;
        let c = d <= 1 ? SEA_FOAM : d <= 3 ? SEA_SHALLOW : d <= 7 ? SEA_MID : SEA_DEEP;
        if (d === 4 && BAYER4[(y % 4) * 4 + (x % 4)]! < 0.5) c = SEA_SHALLOW;
        if (d === 8 && BAYER4[(y % 4) * 4 + (x % 4)]! < 0.5) c = SEA_MID;
        // little wave dashes on open water
        if (d > 4 && hash(x >> 2, y >> 1, 77) < 0.05 && (x & 3) < 2 && (y & 1) === 0) c = WAVE;
        put(i, c);
        continue;
      }
      if (water[i] === 1) {
        put(i, (x + y) % 5 === 0 ? SEA_FOAM : SEA_SHALLOW);
        continue;
      }
      const p = paintOf[i]!;
      const pal = PAL[p];
      if (coastal(i)) {
        put(i, pal.shore === 'sand' ? SAND : pal.dark);
        continue;
      }
      const shade = (elev(x - 1.5, y - 1.5) - elev(x + 1.5, y + 1.5)) * 9;
      const t = shade + (BAYER4[(y % 4) * 4 + (x % 4)]! - 0.5) * 0.5;
      let c = t > 0.3 ? pal.light : t < -0.3 ? pal.dark : pal.base;
      const r = hash(x, y, 91);
      if (p === 'capital' && (x + 2 * y) % 5 === 0) c = pal.light; // field furrows
      else if (p === 'wild' && r < 0.02) c = r < 0.01 ? hex('#e9d46c') : hex('#e893a8'); // flowers
      else if (p === 'salt' && r < 0.05) c = hex('#eee8d6'); // salt crust
      else if (p === 'cinder' && r < 0.004) c = LAVA; // embers
      else if (r < 0.025) c = pal.dark;
      put(i, c);
    }
  }

  // 5. roads, with a dark kerb, and a wooden span wherever one crosses water
  const road = new Uint8Array(N);
  const spots = REGION_SPOTS as Readonly<Record<string, RegionSpot>>;
  MAP_LINKS.forEach((k, n) => {
    const a = spots[k.from]!;
    const b = spots[k.to]!;
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    const bend = (hash(n, 3, 59) - 0.5) * 0.35 * len;
    const cx = mx + (-(b.y - a.y) / len) * bend;
    const cy = my + ((b.x - a.x) / len) * bend;
    const pts: [number, number][] = [];
    for (let s = 0; s <= 24; s++) {
      const t = s / 24;
      pts.push([(1 - t) * (1 - t) * a.x + 2 * (1 - t) * t * cx + t * t * b.x, (1 - t) * (1 - t) * a.y + 2 * (1 - t) * t * cy + t * t * b.y]);
    }
    strokePolyline(pts, 0.3, (x, y) => {
      for (const [dx, dy] of [
        [0, 0],
        [1, 0],
        [0, 1],
        [1, 1],
      ] as const) {
        const xx = x + dx;
        const yy = y + dy;
        if (xx >= 0 && yy >= 0 && xx < W && yy < H) road[yy * W + xx] = 1;
      }
    });
  });
  for (let i = 0; i < N; i++) {
    if (road[i] === 1) {
      put(i, water[i] === 1 || land[i] === 0 ? BRIDGE : ROAD);
      continue;
    }
    if (land[i] === 0 || water[i] === 1) continue;
    const x = i % W;
    const y = (i - x) / W;
    const next = (xx: number, yy: number): boolean => xx >= 0 && yy >= 0 && xx < W && yy < H && road[yy * W + xx] === 1;
    if (next(x + 1, y) || next(x - 1, y) || next(x, y + 1) || next(x, y - 1)) {
      img[i * 4] = Math.round(img[i * 4]! * 0.72);
      img[i * 4 + 1] = Math.round(img[i * 4 + 1]! * 0.72);
      img[i * 4 + 2] = Math.round(img[i * 4 + 2]! * 0.72);
    }
  }

  // 6. the Rift: a chasm south of Marrowdig, violet at the lip
  const rift = REGION_SPOTS.the_rift;
  const chasm: [number, number][] = [];
  for (let s = 0; s <= 8; s++) chasm.push([rift.x - 10 + s * 2.5, rift.y - 4 + s * 0.9 + (s % 2 === 0 ? -1.2 : 1.2)]);
  strokePolyline(chasm, 0.3, (x, y) => {
    for (const [dx, dy, deep] of [
      [0, 0, true],
      [0, 1, true],
      [0, -1, false],
      [0, 2, false],
    ] as const) {
      const xx = x + dx;
      const yy = y + dy;
      if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
      const i = yy * W + xx;
      if (land[i] === 0 || road[i] === 1) continue;
      if (deep || (img[i * 4] !== RIFT_DEEP[0] || img[i * 4 + 1] !== RIFT_DEEP[1])) put(i, deep ? RIFT_DEEP : RIFT_EDGE);
    }
  });

  // 7. features: mountains and trees on open ground, never on a road, the water or a marker
  const blocked = (x: number, y: number, w: number, h: number): boolean => {
    for (let yy = y - 1; yy <= y + h; yy++) {
      for (let xx = x - 1; xx <= x + w; xx++) {
        if (xx < 0 || yy < 0 || xx >= W || yy >= H) return true;
        const i = yy * W + xx;
        if (land[i] === 0 || water[i] === 1 || road[i] === 1 || coastal(i)) return true;
      }
    }
    for (const id of Object.keys(spots)) {
      const s = spots[id]!;
      if (x + w >= s.x - 4 && x <= s.x + 4 && y + h >= s.y - 4 && y <= s.y + 4) return true;
    }
    for (const s of CAMP_SPOTS.values()) {
      if (x + w >= s.x - 3 && x <= s.x + 3 && y + h >= s.y - 3 && y <= s.y + 3) return true;
    }
    return false;
  };
  const stamp = (sprite: readonly string[], x: number, y: number, rock: RockColours | null, canopy: readonly [Rgb, Rgb] | null): void => {
    sprite.forEach((row, dy) => {
      for (let dx = 0; dx < row.length; dx++) {
        const ch = row[dx];
        let c: Rgb | null = null;
        if (ch === 'O') c = rock !== null ? scale(rock.dark, 0.55) : canopy !== null ? scale(canopy[1], 0.6) : null;
        else if (ch === 'H') c = canopy !== null ? scale(canopy[0], 1.3) : null;
        else if (ch === 'L') c = rock?.light ?? null;
        else if (ch === 'D') c = rock?.dark ?? null;
        else if (ch === 'S') c = rock?.cap ?? null;
        else if (ch === 'R') c = LAVA;
        else if (ch === 'C') c = canopy?.[0] ?? null;
        else if (ch === 'c') c = canopy?.[1] ?? null;
        else if (ch === 'k') c = TRUNK;
        if (c !== null) put((y + dy) * W + x + dx, c);
      }
    });
  };

  // set pieces first: Cinderhold's volcano and the Spire's needle
  const volcano = { x: 50, y: 78 };
  stamp(VOLCANO, volcano.x, volcano.y, ROCK.cinder!, null);
  stamp(SPIRE, REGION_SPOTS.celestial_spire.x - 9, REGION_SPOTS.celestial_spire.y - 2, ROCK.sky!, null);

  const taken = new Uint8Array(N);
  const claim = (x: number, y: number, w: number, h: number): void => {
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) taken[yy * W + xx] = 1;
  };
  const free = (x: number, y: number, w: number, h: number): boolean => {
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) if (taken[yy * W + xx] === 1) return false;
    return true;
  };
  claim(volcano.x - 1, volcano.y - 1, 15, 9);
  claim(REGION_SPOTS.celestial_spire.x - 10, REGION_SPOTS.celestial_spire.y - 3, 5, 7);

  // mountains on a coarse jittered grid, painted top to bottom so the nearer ones overlap
  for (let gy = 0; gy < H; gy += 4) {
    for (let gx = 0; gx < W; gx += 5) {
      const x = gx + Math.floor(hash(gx, gy, 201) * 3);
      const y = gy + Math.floor(hash(gx, gy, 203) * 2);
      if (x >= W || y >= H) continue;
      const p = paintOf[y * W + x];
      if (p === null || p === undefined) continue;
      const dens = MOUNTAIN_DENSITY[p] ?? 0;
      if (dens === 0 || hash(gx, gy, 205) > dens) continue;
      const big = (p === 'sky' || p === 'frost') && hash(gx, gy, 207) < 0.45;
      const sprite = big ? PEAK : MOUNTAIN;
      const w = sprite[0]!.length;
      const h = sprite.length;
      const sx = x - (w >> 1);
      const sy = y - h + 1;
      if (sx < 0 || sy < 0 || blocked(sx, sy, w, h) || !free(sx, sy, w, h)) continue;
      const rock = ROCK[p]!;
      stamp(sprite, sx, sy, p === 'sky' || p === 'frost' || big ? rock : { ...rock, cap: rock.light }, null);
      claim(sx, sy, w, h);
    }
  }
  // trees: forests clump where a slow noise is high
  for (let y = 0; y < H - 4; y += 2) {
    for (let x = 0; x < W - 4; x += 2) {
      const jx = x + Math.floor(hash(x, y, 301) * 2);
      const jy = y + Math.floor(hash(x, y, 303) * 2);
      const p = paintOf[jy * W + jx];
      if (p === null || p === undefined) continue;
      const dens = TREE_DENSITY[p] ?? 0;
      if (dens === 0) continue;
      const clump = fbm(jx / 10, jy / 10, 307);
      if (hash(x, y, 305) > dens * (clump > 0.5 ? 1.6 : 0.35)) continue;
      if (blocked(jx, jy, 4, 4) || !free(jx + 1, jy + 1, 2, 2)) continue;
      stamp(TREE, jx, jy, null, CANOPY[p]!);
      claim(jx + 1, jy + 1, 2, 2);
    }
  }

  return { width: W, height: H, data: img, zoneOf };
}

/** Visits integer cells along a polyline, every `step` map pixels. */
function strokePolyline(pts: readonly (readonly [number, number])[], step: number, visit: (x: number, y: number) => void): void {
  for (let s = 0; s + 1 < pts.length; s++) {
    const [ax, ay] = pts[s]!;
    const [bx, by] = pts[s + 1]!;
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / step));
    for (let k = 0; k <= n; k++) {
      const t = k / n;
      visit(Math.round(ax + (bx - ax) * t), Math.round(ay + (by - ay) * t));
    }
  }
}
