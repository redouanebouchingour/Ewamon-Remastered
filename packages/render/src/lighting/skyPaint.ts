/**
 * The painted sky's colours (IMPLEMENTATION-NOTES "The painted sky"): what the sky, its clouds and the far haze look like at
 * a sun elevation, in a zone's palette, under a weather. Pure math (node-tested), written into uniforms once a frame.
 *
 * The keys are the colours you SEE (sRGB on the screen). `displayToScene` runs the tone mapper backwards, so a key comes
 * out of ACES as it was picked instead of as a pale cousin of it.
 */
import { hexToSrgb, luminance709, srgbToLinear } from './color.js';

export type Rgb = readonly [number, number, number];
type Rgb3 = [number, number, number];

/** The colours a key names, in this order everywhere below. */
export const SKY_PARTS = ['zenith', 'mid', 'horizon', 'glow', 'cloudLit', 'cloudShade'] as const;
export type SkyPart = (typeof SKY_PARTS)[number];

export interface SkyKey {
  /** sun elevation (degrees) */
  readonly el: number;
  readonly zenith: string; readonly mid: string; readonly horizon: string;
  /** the horizon under the sun, and the light round it */
  readonly glow: string;
  readonly cloudLit: string; readonly cloudShade: string;
  /** 0..1: how far `glow` takes over toward the sun */
  readonly glowAmt: number;
}

const NIGHT: Omit<SkyKey, 'el'> = { zenith: '#0b1740', mid: '#1b3273', horizon: '#3b5c9c', glow: '#3b5c9c', cloudLit: '#6480bb', cloudShade: '#1d3166', glowAmt: 0 };
const NOON: Omit<SkyKey, 'el'> = { zenith: '#1f62c4', mid: '#4b9ae6', horizon: '#c6deea', glow: '#ecf1ea', cloudLit: '#fbfaf6', cloudShade: '#94afd6', glowAmt: 0.25 };

/** The evening, sun elevation ascending. */
export const SKY_DUSK: readonly SkyKey[] = Object.freeze([
  { el: -60, ...NIGHT },
  { el: -16, ...NIGHT },
  { el: -8, zenith: '#13225a', mid: '#38488f', horizon: '#7d6aa2', glow: '#c06a80', cloudLit: '#8c74a8', cloudShade: '#2f3a74', glowAmt: 0.7 },
  { el: -2, zenith: '#24428c', mid: '#7a66a6', horizon: '#dc8a80', glow: '#ff7a3c', cloudLit: '#f58c78', cloudShade: '#5a4f8a', glowAmt: 0.9 },
  { el: 5, zenith: '#2f5cac', mid: '#8f8cc2', horizon: '#f2b088', glow: '#ff9a40', cloudLit: '#ffb27a', cloudShade: '#7f70a6', glowAmt: 0.95 },
  { el: 13, zenith: '#2c66bb', mid: '#79a2d8', horizon: '#f0cda4', glow: '#ffc05e', cloudLit: '#ffdca6', cloudShade: '#9890bc', glowAmt: 0.85 },
  { el: 28, zenith: '#2464c2', mid: '#579ee2', horizon: '#d2dfe2', glow: '#ffeccb', cloudLit: '#fff4e2', cloudShade: '#a4b6d8', glowAmt: 0.5 },
  { el: 50, ...NOON },
  { el: 90, ...NOON },
]);

/** The morning: the same hours a shade cooler and pinker, with a clearer air. */
export const SKY_DAWN: readonly SkyKey[] = Object.freeze([
  { el: -60, ...NIGHT },
  { el: -16, ...NIGHT },
  { el: -8, zenith: '#16296a', mid: '#4a62a8', horizon: '#9a86b8', glow: '#d98a9c', cloudLit: '#a08cbc', cloudShade: '#36467f', glowAmt: 0.7 },
  { el: -2, zenith: '#2b55a2', mid: '#8b90c8', horizon: '#eaa6a2', glow: '#ff9c78', cloudLit: '#ffa69c', cloudShade: '#6a69a4', glowAmt: 0.85 },
  { el: 5, zenith: '#2f69bd', mid: '#8fb0de', horizon: '#f7c4b0', glow: '#ffb884', cloudLit: '#ffcdb6', cloudShade: '#8a8fc0', glowAmt: 0.85 },
  { el: 13, zenith: '#2a6cc6', mid: '#76b0e6', horizon: '#f0dcc4', glow: '#ffdca0', cloudLit: '#ffecd2', cloudShade: '#9aa8d2', glowAmt: 0.7 },
  { el: 28, zenith: '#2166c6', mid: '#55a2e8', horizon: '#d0e2e8', glow: '#fff0d4', cloudLit: '#fff8ea', cloudShade: '#a4bade', glowAmt: 0.45 },
  { el: 50, ...NOON },
  { el: 90, ...NOON },
]);

interface KeyRow { readonly el: number; readonly c: readonly Rgb3[]; readonly glowAmt: number }
const rows = (keys: readonly SkyKey[]): readonly KeyRow[] => keys.map((k) => ({ el: k.el, glowAmt: k.glowAmt, c: SKY_PARTS.map((p) => hexToSrgb(k[p])) }));
const DUSK_ROWS = rows(SKY_DUSK);
const DAWN_ROWS = rows(SKY_DAWN);

// ---- the tone mapper, backwards --------------------------------------------------------------------------

/** Inverses of three's `ACESInputMat` / `ACESOutputMat` (row major). */
const ACES_IN = [0.59719, 0.35458, 0.04823, 0.076, 0.90834, 0.01566, 0.0284, 0.13383, 0.83777] as const;
const ACES_OUT = [1.60475, -0.53108, -0.07367, -0.10208, 1.10813, -0.00605, -0.00327, -0.07276, 1.07602] as const;
function invert3(m: readonly number[]): readonly number[] {
  const [a, b, c, d, e, f, g, h, i] = m as [number, number, number, number, number, number, number, number, number];
  const A = e * i - f * h; const B = f * g - d * i; const C = d * h - e * g;
  const k = 1 / (a * A + b * B + c * C);
  return [A * k, (c * h - b * i) * k, (b * f - c * e) * k, B * k, (a * i - c * g) * k, (c * d - a * f) * k, C * k, (b * g - a * h) * k, (a * e - b * d) * k];
}
const IN_INV = invert3(ACES_IN);
const OUT_INV = invert3(ACES_OUT);

/** The RRT + ODT fit solved for its input. */
function unfit(y: number): number {
  const k = Math.min(0.97, Math.max(0, y));
  const a = 1 - k * 0.983729; const b = 0.0245786 - k * 0.432951 * 0.983729; const c = -0.000090537 - k * 0.238081;
  return (-b + Math.sqrt(Math.max(0, b * b - 4 * a * c))) / (2 * a);
}

/** The scene-linear colour that ACES (exposure 1) shows as this linear display colour, in place. Colours outside its gamut clamp at 0. */
export function displayToScene(rgb: Rgb3): Rgb3 {
  const [r, g, b] = rgb;
  const x = unfit(OUT_INV[0]! * r + OUT_INV[1]! * g + OUT_INV[2]! * b);
  const y = unfit(OUT_INV[3]! * r + OUT_INV[4]! * g + OUT_INV[5]! * b);
  const z = unfit(OUT_INV[6]! * r + OUT_INV[7]! * g + OUT_INV[8]! * b);
  for (let c = 0; c < 3; c++) rgb[c] = Math.max(0, (IN_INV[c * 3]! * x + IN_INV[c * 3 + 1]! * y + IN_INV[c * 3 + 2]! * z) * 0.6);
  return rgb;
}

const fit = (v: number): number => (v * (v + 0.0245786) - 0.000090537) / (v * (v + 0.432951) * 0.983729 + 0.238081);
/** CPU mirror of three's `acesFilmicToneMapping` at exposure 1 (tests, tuning). */
export function sceneToDisplay(rgb: Rgb): Rgb3 {
  const [r, g, b] = rgb.map((v) => v / 0.6) as Rgb3;
  const m = (k: readonly number[], x: number, y: number, z: number): Rgb3 => [k[0]! * x + k[1]! * y + k[2]! * z, k[3]! * x + k[4]! * y + k[5]! * z, k[6]! * x + k[7]! * y + k[8]! * z];
  const [x, y, z] = m(ACES_IN, r, g, b);
  return m(ACES_OUT, fit(x), fit(y), fit(z)).map((v) => Math.min(1, Math.max(0, v))) as Rgb3;
}

// ---- a zone's own sky ------------------------------------------------------------------------------------

/** The palette the keys were picked for: another zone's sky colours move the keys by their ratio to these. */
export const SKY_REFERENCE = Object.freeze({ zenith: '#8fb3de', horizon: '#dfe6d6' });

export interface SkyTone { readonly zenith: Rgb3; readonly horizon: Rgb3 }

/** Per-channel ratios (linear) of a zone's sky to the reference one. */
export function skyTone(zenith: string, horizon: string): SkyTone {
  const ratio = (a: string, b: string): Rgb3 => {
    const x = hexToSrgb(a); const y = hexToSrgb(b);
    return [0, 1, 2].map((c) => Math.min(2.5, Math.max(0.05, srgbToLinear(x[c]!) / srgbToLinear(y[c]!)))) as Rgb3;
  };
  return { zenith: ratio(zenith, SKY_REFERENCE.zenith), horizon: ratio(horizon, SKY_REFERENCE.horizon) };
}

/** How much of the zone's tone each part takes, and how much of it is lightness (the rest keeps the key's own lightness). */
const TONE_SHARE: Readonly<Record<SkyPart, readonly [zenith: number, horizon: number]>> = {
  zenith: [0.85, 0], mid: [0.6, 0.2], horizon: [0.15, 0.6], glow: [0, 0.45], cloudLit: [0, 0.45], cloudShade: [0.35, 0.3],
};

export interface SkyPaint {
  /** scene-linear, in `SKY_PARTS` order */
  readonly c: readonly Rgb3[];
  glowAmt: number;
  /** cosine-weighted mean luminance of the sky's upper half (the light the environment is normalised by) */
  mean: number;
}
export function createSkyPaint(): SkyPaint {
  return { c: SKY_PARTS.map((): Rgb3 => [0, 0, 0]), glowAmt: 0, mean: 0.3 };
}
export const skyPart = (p: SkyPaint, part: SkyPart): Rgb3 => p.c[SKY_PARTS.indexOf(part)]!;

export interface SkyMods {
  /** cloud cover 0..1 (0.35 = the clear sky): past it the sky greys */
  cover: number;
  /** a tint over everything (sand, a season's sky, a shadow over the zone): linear display colour and its share */
  readonly tint: Rgb3;
  tintMix: number;
  /** a second one, on top of it */
  readonly tint2: Rgb3;
  tint2Mix: number;
}
export function createSkyMods(): SkyMods { return { cover: 0.35, tint: [0, 0, 0], tintMix: 0, tint2: [0, 0, 0], tint2Mix: 0 }; }

const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
const SHARES: readonly (readonly [number, number])[] = SKY_PARTS.map((p) => TONE_SHARE[p]);

/**
 * The sky at a sun elevation, morning or evening, with a zone's tone and the weather on it. Writes `out`, allocates nothing.
 * By night the tone gives its hue only: a dark palette's night is as readable as any other.
 */
export function paintSky(elevationDeg: number, morning: boolean, tone: SkyTone, mods: SkyMods, out: SkyPaint): SkyPaint {
  const keys = morning ? DAWN_ROWS : DUSK_ROWS;
  let i = 0;
  while (i < keys.length - 2 && elevationDeg >= keys[i + 1]!.el) i++;
  const a = keys[i]!; const b = keys[i + 1]!;
  const f = clamp01((elevationDeg - a.el) / (b.el - a.el));
  const day = clamp01((elevationDeg + 10) / 30);
  const grey = clamp01((mods.cover - 0.45) / 0.4);
  for (let p = 0; p < SKY_PARTS.length; p++) {
    const o = out.c[p]!; const ca = a.c[p]!; const cb = b.c[p]!; const [wz, wh] = SHARES[p]!;
    for (let c = 0; c < 3; c++) o[c] = srgbToLinear(ca[c]! + (cb[c]! - ca[c]!) * f);
    const l0 = luminance709(o[0], o[1], o[2]);
    for (let c = 0; c < 3; c++) o[c] = o[c]! * Math.pow(tone.zenith[c]!, wz) * Math.pow(tone.horizon[c]!, wh);
    const l1 = luminance709(o[0], o[1], o[2]);
    const keep = Math.pow(l0 / Math.max(1e-5, l1), 1 - 0.8 * day);   // the key's lightness: all of it by night, a fifth by day
    for (let c = 0; c < 3; c++) o[c] = o[c]! * keep;
    if (grey > 0) {
      // an overcast sky: its colour goes, and by day some of its light
      const l = luminance709(o[0], o[1], o[2]);
      const dim = 1 - 0.28 * grey * day;
      const g = grey * 0.72;
      o[0] = (o[0] + (l * 0.93 - o[0]) * g) * dim; o[1] = (o[1] + (l * 1.0 - o[1]) * g) * dim; o[2] = (o[2] + (l * 1.12 - o[2]) * g) * dim;
    }
    for (let k = 0; k < 2; k++) {
      const t = k === 0 ? mods.tint : mods.tint2; const m = k === 0 ? mods.tintMix : mods.tint2Mix;
      if (m <= 0) continue;
      const l = luminance709(o[0], o[1], o[2]); const lt = Math.max(1e-4, luminance709(t[0], t[1], t[2]));
      for (let c = 0; c < 3; c++) o[c] = o[c]! + (t[c]! * (l / lt) - o[c]!) * m;
    }
    const top = Math.max(o[0], o[1], o[2]);
    if (top > 0.98) for (let c = 0; c < 3; c++) o[c] = o[c]! * (0.98 / top);
    displayToScene(o);
  }
  out.glowAmt = (a.glowAmt + (b.glowAmt - a.glowAmt) * f) * (1 - 0.75 * grey);
  out.mean = skyMean(out, mods.cover);
  return out;
}

const smooth = (e0: number, e1: number, x: number): number => { const k = clamp01((x - e0) / (e1 - e0)); return k * k * (3 - 2 * k); };

/** The gradient's stops over the height `y` = sin(elevation), shared with the shader. */
export const SKY_STOPS = Object.freeze({ midFrom: 0, midTo: 0.24, zenithFrom: 0.14, zenithTo: 0.8 });

function skyMean(p: SkyPaint, cover: number): number {
  const S = SKY_STOPS;
  const lum = (k: number): number => luminance709(p.c[k]![0], p.c[k]![1], p.c[k]![2]);
  const z = lum(0); const m = lum(1); const h = lum(2); const cl = (lum(4) + lum(5)) / 2;
  let sum = 0; let w = 0;
  for (let i = 0; i < 8; i++) {
    const y = (i + 0.5) / 8;
    let l = h + (m - h) * smooth(S.midFrom, S.midTo, y);
    l += (z - l) * smooth(S.zenithFrom, S.zenithTo, y);
    sum += l * y; w += y;
  }
  const c = clamp01(cover);
  return (sum / w) * (1 - c * 0.7) + cl * c * 0.7;
}
