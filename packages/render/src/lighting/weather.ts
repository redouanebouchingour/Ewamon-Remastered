/**
 * SPEC §10.3.6 — overworld weather is cosmetic. `weatherParams` is the pure table; `PrecipitationSheet`
 * is the one rain / hail draw (layer 29, no shadow).
 */
import { BufferAttribute, BufferGeometry, DoubleSide, Mesh, MeshBasicNodeMaterial, Vector3, Vector4 } from 'three/webgpu';
import {
  attribute, cameraPosition, cameraProjectionMatrix, cross, float, int, length, luminance, max, mix, mod, normalize, positionGeometry, screenSize, smoothstep, uniform,
  varying, vec3, vec4,
} from 'three/tsl';
import type { Node, UniformNode } from 'three/webgpu';
import { LAYERS, type WeatherKind } from '../descriptors.js';
import type { SharedUniforms } from '../materials/harvest.js';
import { overlayMrt } from '../sprites/overlayMrt.js';
import { hexToSrgb } from './color.js';
import { createHorizonUniforms, type HorizonUniforms } from './skyDress.js';

export interface WeatherParams {
  readonly cloudCoverage: number;
  readonly sunMul: number;
  readonly envMul: number;
  readonly fogDensityMul: number;
  /** the air's density over the clear day's (`fog.ts` `AERIAL`) */
  readonly aerialMul: number;
  readonly fogTint: string | null;
  readonly fogTintSrgb: readonly [number, number, number] | null;
  readonly wetTarget: 0 | 1;
  readonly precipitation: 'none' | 'rain' | 'hail';
}

/** §10.3.3 default cloud coverage (0.35) is the `none` row. */
export const DEFAULT_CLOUD_COVERAGE = 0.35;

const row = (p: Omit<WeatherParams, 'fogTintSrgb'>): WeatherParams =>
  Object.freeze({ ...p, fogTintSrgb: p.fogTint !== null ? hexToSrgb(p.fogTint) : null });

const TABLE: Readonly<Record<WeatherKind, WeatherParams>> = {
  none: row({ cloudCoverage: DEFAULT_CLOUD_COVERAGE, sunMul: 1, envMul: 1, fogDensityMul: 1, aerialMul: 1, fogTint: null, wetTarget: 0, precipitation: 'none' }),
  sun: row({ cloudCoverage: 0.1, sunMul: 1, envMul: 1.1, fogDensityMul: 1, aerialMul: 1, fogTint: null, wetTarget: 0, precipitation: 'none' }),
  rain: row({ cloudCoverage: 0.85, sunMul: 0.55, envMul: 1, fogDensityMul: 1, aerialMul: 2.2, fogTint: null, wetTarget: 1, precipitation: 'rain' }),
  sand: row({ cloudCoverage: DEFAULT_CLOUD_COVERAGE, sunMul: 1, envMul: 1, fogDensityMul: 2.5, aerialMul: 3, fogTint: '#c9a24a', wetTarget: 0, precipitation: 'none' }),
  // SPEC: "hail → rain sheet with pointWidth 3, tint white"; surfaces also read wet (interpretation, notes).
  hail: row({ cloudCoverage: 0.85, sunMul: 0.55, envMul: 1, fogDensityMul: 1, aerialMul: 2.2, fogTint: null, wetTarget: 1, precipitation: 'hail' }),
};

/**
 * Honor shapes the world: a zone's shadow level 0..4 (content worldHonor.ts) dims the sun and the sky light and pulls
 * the fog towards a dusky violet, a step per level; level 0 changes nothing.
 */
export const SHADOW_FOG = '#2b1e3a';
export interface ShadowParams {
  readonly sunMul: number;
  readonly envMul: number;
  /** how far the fog colour moves towards SHADOW_FOG */
  readonly fogMix: number;
  readonly fogDensityMul: number;
}
export function shadowParams(level: number): ShadowParams {
  const l = Math.max(0, Math.min(4, Math.round(level)));
  return { sunMul: 1 - 0.12 * l, envMul: 1 - 0.1 * l, fogMix: 0.14 * l, fogDensityMul: 1 + 0.2 * l };
}

/**
 * Majin vs Tenjin seasons: the side that won the last season holds the sky over Solenne. Majin: a red sky
 * and a crimson haze; Tenjin: a gold sky and a warm haze with
 * a little more sky light. null: the sky as it is.
 */
export type SkyMood = 'majin' | 'tenjin';
export interface SkyMoodParams {
  /** the painted sky moves this far to `skyTint` (it keeps its own lightness, `skyPaint.ts`) */
  readonly paintMix: number;
  readonly fogTint: string | null;
  readonly fogMix: number;
  readonly envMul: number;
  /** the hemisphere's sky colour (the fill every surface takes from above) moves this far to `skyTint` */
  readonly skyTint: string | null;
  readonly hemiMix: number;
  /** the sun's colour (what lights the diorama most) moves this far to `skyTint` */
  readonly sunMix: number;
}
const NO_MOOD: SkyMoodParams = Object.freeze({ paintMix: 0, fogTint: null, fogMix: 0, envMul: 1, skyTint: null, hemiMix: 0, sunMix: 0 });
const MOODS: Readonly<Record<SkyMood, SkyMoodParams>> = Object.freeze({
  majin: Object.freeze({ paintMix: 0.45, fogTint: '#7a2433', fogMix: 0.38, envMul: 0.92, skyTint: '#c0394f', hemiMix: 0.55, sunMix: 0.35 }),
  tenjin: Object.freeze({ paintMix: 0.4, fogTint: '#f0d79a', fogMix: 0.32, envMul: 1.08, skyTint: '#ffd27a', hemiMix: 0.5, sunMix: 0.3 }),
});
export function skyMoodParams(mood: SkyMood | null): SkyMoodParams {
  return mood === null ? NO_MOOD : MOODS[mood];
}

/** The weather as the light has it now: it moves to a new one over a few seconds (`easeWeather`), so a sky never jumps to overcast. */
export interface WeatherNow { cloudCoverage: number; sunMul: number; envMul: number; fogDensityMul: number; aerialMul: number; tintMix: number; readonly tint: [number, number, number] }
export function weatherNow(w: WeatherParams = TABLE.none): WeatherNow {
  const n: WeatherNow = { cloudCoverage: 0, sunMul: 1, envMul: 1, fogDensityMul: 1, aerialMul: 1, tintMix: 0, tint: [1, 1, 1] };
  easeWeather(n, w, Infinity);
  return n;
}
/** 1 / s: how fast (most of the way in three seconds). */
export const WEATHER_EASE = 1.1;
const EASED = ['cloudCoverage', 'sunMul', 'envMul', 'fogDensityMul', 'aerialMul'] as const;
/** Moves `n` toward `w` by `dtS` seconds (Infinity = at once), in place. */
export function easeWeather(n: WeatherNow, w: WeatherParams, dtS: number): void {
  const k = 1 - Math.exp(-Math.max(0, dtS) * WEATHER_EASE);
  const to = (a: number, b: number): number => (Math.abs(b - a) < 1e-4 || k === 1 ? b : a + (b - a) * k);
  for (const key of EASED) n[key] = to(n[key], w[key]);
  if (w.fogTintSrgb !== null) for (let c = 0; c < 3; c++) n.tint[c] = w.fogTintSrgb[c]!;   // a tint that leaves keeps its colour on the way out
  n.tintMix = to(n.tintMix, w.fogTintSrgb !== null ? 1 : 0);
}

export function weatherParams(w: WeatherKind): WeatherParams {
  return TABLE[w] ?? TABLE.none;
}

/** Drops in the sheet (§10.3.6: 4,000 lines; a deviation, IMPLEMENTATION-NOTES "Rain with depth"). */
export const RAIN_STREAKS = 3200;
export const RAIN = Object.freeze({
  /** the box round the focus (m): it holds the adventure camera, 9.5 m behind, and the diorama's whole floor */
  boxXZ: 44, boxH: 20,
  /** m/s, streak length and width (m), opacity */
  rain: { fall: 12, length: 0.7, width: 0.009, alpha: 0.8, slant: 1.6 },
  hail: { fall: 8, length: 0.05, width: 0.034, alpha: 0.85, slant: 0.8 },
  /** nothing is drawn nearer to the lens than the first, everything past the second */
  lensM: [1.6, 6.5] as const,
});

/** A deterministic hash in [0,1): the sheet's layout must not use Math.random (§10.0.3 rule 2). */
function hash01(i: number): number {
  let x = (i + 0x9e3779b9) | 0;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
  x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}

/**
 * The rain, one draw of `RAIN_STREAKS` thin quads that turn to the lens. Every position comes from the vertex stage: a drop
 * has a seed in a box that wraps round the focus and stays put in the world as the focus moves. A drop is as wide as a drop
 * and never thinner than a pixel: what a far one gains in width it loses in opacity, so the rain thins into the distance
 * instead of standing there as a white fence, and one close to the lens fades out. Its light is the horizon's, so it is grey
 * by day and dark by night. The clock is the shared `windTime` (× timeScale), so hitstop freezes rain too.
 */
export class PrecipitationSheet {
  readonly object: Mesh;
  private readonly fall: UniformNode<'float', number>;
  /** length, width, opacity, slant */
  private readonly shape: UniformNode<'vec4', Vector4>;
  private readonly focus: UniformNode<'vec3', Vector3>;
  private readonly material: MeshBasicNodeMaterial;
  private readonly geometry: BufferGeometry;
  private mode: 'none' | 'rain' | 'hail' = 'none';
  /** 0..1: how much of it falls (it sets in and stops over a second or two), and the clock at the last frame */
  private falling = 0;
  private last = 0;

  constructor(private readonly shared: SharedUniforms, horizon: HorizonUniforms = createHorizonUniforms()) {
    const n = RAIN_STREAKS;
    const seed = new Float32Array(n * 4 * 3); const corner = new Float32Array(n * 4 * 2);
    const index = new Uint16Array(n * 6);
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 4; k++) {
        const o = (i * 4 + k) * 3;
        for (let c = 0; c < 3; c++) seed[o + c] = hash01(i * 3 + c);
        corner[(i * 4 + k) * 2] = (k & 1) * 2 - 1; corner[(i * 4 + k) * 2 + 1] = k >> 1;
      }
      const v = i * 4;
      index.set([v, v + 1, v + 2, v + 2, v + 1, v + 3], i * 6);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(seed, 3));   // seeds 0..1, not places
    g.setAttribute('corner', new BufferAttribute(corner, 2));
    g.setIndex(new BufferAttribute(index, 1));
    this.geometry = g;

    this.fall = uniform(RAIN.rain.fall).setName('ewaRainFall');
    this.shape = uniform(new Vector4()).setName('ewaRainShape');
    this.focus = uniform(new Vector3()).setName('ewaRainFocus');
    const t = shared.windTime;
    const s = positionGeometry as Node<'vec3'>;
    const c = attribute('corner', 'vec2') as unknown as Node<'vec2'>;
    const sh = this.shape as unknown as Node<'vec4'>;
    const f = this.focus as unknown as Node<'vec3'>;
    const vel = vec3(shared.windDir.x.mul(sh.w), this.fall.mul(s.x.mul(0.25).add(0.88)).negate(), shared.windDir.y.mul(sh.w));
    const box = vec3(RAIN.boxXZ, RAIN.boxH, RAIN.boxXZ);
    const lo = vec3(f.x, f.y.add(RAIN.boxH * 0.3), f.z).sub(box.mul(0.5));
    const at = lo.add(mod(s.mul(box).add(vel.mul(t)).sub(lo), box));
    const dir = normalize(vel);
    const toEye = cameraPosition.sub(at);
    const d = length(toEye);
    const side = normalize(cross(dir, toEye));
    // the width of one pixel at this distance: 2 d / (P₁₁ · height)
    const px = d.mul(2).div((cameraProjectionMatrix as unknown as { element(i: Node): Node<'vec4'> }).element(int(1)).y.mul(screenSize.y));
    const w = max(sh.y, px.mul(1.15));
    const m = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
    m.positionNode = at.sub(dir.mul(c.y.mul(sh.x))).add(side.mul(c.x.mul(w).mul(0.5)));
    const lens = smoothstep(RAIN.lensM[0], RAIN.lensM[1], d);
    const thin = sh.y.div(w).mul(0.64).add(0.36);
    const rim = smoothstep(RAIN.boxXZ * 0.5, RAIN.boxXZ * 0.36, length(at.xz.sub(f.xz)));
    const shown = varying(lens.mul(thin).mul(rim).mul(sh.z).mul(s.z.mul(0.5).add(0.6)));
    const across = varying(c.x); const along = varying(c.y);
    const soft = float(1).sub(across.mul(across)).mul(float(1).sub(along.mul(0.75)));
    const h = horizon.horizon as unknown as Node<'vec3'>;
    m.colorNode = vec4(mix(h, vec3(luminance(h)), 0.55).mul(1.45).add(0.05), shown.mul(soft));
    m.side = DoubleSide;
    m.forceSinglePass = true;   // each drop is one flat quad: three would draw (and compile) backs and fronts apart
    // no fog, and valid MRT values (view-axis normal, mask x = 1) so GTAO never darkens a drop (overlayMrt.ts)
    m.fog = false;
    m.mrtNode = overlayMrt(true);
    m.name = 'ewa:precipitation';
    this.material = m;

    const obj = new Mesh(g, m);
    obj.name = 'ewa:precipitation';
    obj.frustumCulled = false;
    obj.castShadow = false;
    obj.receiveShadow = false;
    obj.layers.set(LAYERS.fx);
    obj.visible = false;
    obj.renderOrder = 10;
    this.object = obj;
    this.setMode('rain');
    this.mode = 'none';
  }

  setMode(mode: 'none' | 'rain' | 'hail'): void {
    this.mode = mode;
    if (mode === 'none') return;                        // what is falling still falls out (`follow`)
    const r = mode === 'hail' ? RAIN.hail : RAIN.rain;
    this.fall.value = r.fall;
    this.shape.value.set(r.length, r.width, r.alpha * this.falling, r.slant);
  }

  get currentMode(): 'none' | 'rain' | 'hail' { return this.mode; }

  /** Per frame: keeps the box round the camera focus, and lets the rain set in or stop. */
  follow(focus: Vector3): void {
    this.focus.value.copy(focus);
    const now = this.shared.windTime.value;
    const dt = Math.min(0.25, Math.max(0, now - this.last));
    this.last = now;
    const want = this.mode === 'none' ? 0 : 1;
    this.falling = want > this.falling ? Math.min(1, this.falling + dt / 2) : Math.max(want, this.falling - dt / 1.5);
    this.shape.value.z = (this.mode === 'hail' ? RAIN.hail.alpha : RAIN.rain.alpha) * this.falling;
    this.object.visible = this.falling > 0;
  }

  dispose(): void {
    this.object.removeFromParent();
    this.geometry.dispose();
    this.material.dispose();
  }
}
