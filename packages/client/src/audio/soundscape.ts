/**
 * What a place sounds like at this hour, in this weather, on this spot. Pure: `worldSound.ts` measures the spot and hands the answer to
 * the director's ambience.
 *
 * The rules, from `.design/audio-bible.md` §5: a bed carries the country, layers carry what changes. Wind follows how far the spot
 * stands out over what is round it; water and fire have a place; the night takes the birds out of the bed and puts crickets in;
 * rain takes both. Indoors the same world comes through the wall. A harvested place keeps its air and loses its birds: forgetting is
 * subtraction from the top. And silence is allowed: nothing here is there to fill a gap.
 */
import type { Biome, ZoneKind } from '@ewa/content';
import type { WeatherKind } from '@ewa/core';
import type { LayerWant } from './ambience';

export type WaterKind = 'brook' | 'shore' | 'lava';
export interface SpotAt { readonly x: number; readonly y: number; readonly z: number; readonly d: number }

export interface Spot {
  biome: Biome;
  kind: ZoneKind;
  /** 0..24 */
  hour: number;
  weather: WeatherKind;
  /** in a hall, a house, a crypt */
  indoor: boolean;
  /** -1 a hollow .. 1 a ridge or a tower: how far the spot stands over the ground 14 m round it */
  exposure: number;
  /** m/s */
  speed: number;
  gait: 'foot' | 'bike' | 'ride' | 'fly' | 'glide' | 'swim';
  /** above the ground (m) */
  altitude: number;
  battle: boolean;
  harvested: boolean;
  water: (SpotAt & { readonly kind: WaterKind }) | null;
  fire: SpotAt | null;
}

export interface Mix { bed: Biome | null; bedGain: number; bedLowpassHz: number; readonly layers: Record<string, LayerWant> }

const clamp01 = (x: number): number => Math.min(1, Math.max(0, x));
const ramp = (x: number, a: number, b: number): number => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/** 0 by day, 1 at night (dusk 19 to 21, dawn 4.5 to 6.5). */
export function nightOf(hour: number): number {
  return hour >= 12 ? ramp(hour, 19, 21) : 1 - ramp(hour, 4.5, 6.5);
}
/** The dawn chorus: 1 at half past five, gone by eight. */
export function dawnOf(hour: number): number {
  return ramp(hour, 4.2, 5.4) * (1 - ramp(hour, 6, 8));
}

/** How much wind a country has by itself, how loud its crickets are, and what its birds are. */
interface Country { readonly wind: number; readonly crickets: number; readonly day: readonly Caller[]; readonly night: readonly Caller[] }
/** A voice of the place: one call every `everyS` seconds, `far` m away, `up` m above. */
export interface Caller { readonly id: string; readonly clips: number; readonly everyS: readonly [number, number]; readonly far: readonly [number, number]; readonly up: readonly [number, number]; readonly gainDb: number; readonly rate: readonly [number, number] }

const birds = (everyS: readonly [number, number], gainDb = 0): Caller => ({ id: 'bird_call', clips: 6, everyS, far: [9, 26], up: [3, 7], gainDb, rate: [0.92, 1.12] });
const GULL: Caller = { id: 'gull', clips: 2, everyS: [11, 30], far: [22, 44], up: [10, 18], gainDb: 0, rate: [0.9, 1.08] };
const RAVEN: Caller = { id: 'raven', clips: 2, everyS: [22, 60], far: [18, 38], up: [6, 12], gainDb: -2, rate: [0.86, 1.02] };
const OWL: Caller = { id: 'owl', clips: 2, everyS: [26, 70], far: [20, 40], up: [5, 9], gainDb: 0, rate: [0.9, 1.06] };

export const COUNTRY: Readonly<Record<Biome, Country>> = {
  grove: { wind: 0.5, crickets: 0.62, day: [birds([5, 15])], night: [OWL] },
  capital: { wind: 0.35, crickets: 0.3, day: [birds([10, 26], -3)], night: [OWL] },
  salt: { wind: 0.95, crickets: 0.22, day: [GULL], night: [] },
  sky: { wind: 1.35, crickets: 0.1, day: [birds([20, 50], -5)], night: [] },
  storm: { wind: 1.15, crickets: 0.08, day: [], night: [] },
  marrow: { wind: 0.9, crickets: 0.4, day: [RAVEN], night: [OWL] },
  vesper: { wind: 0.6, crickets: 0.2, day: [RAVEN], night: [OWL] },
  cinder: { wind: 0.65, crickets: 0.1, day: [], night: [] },
  forge: { wind: 0.6, crickets: 0.12, day: [RAVEN], night: [] },
  shrine: { wind: 0.4, crickets: 0, day: [], night: [] },
  rift: { wind: 0.5, crickets: 0, day: [], night: [] },
};
/** Its bed is a wood by day: at night the birds have to go out of it. */
const BIRD_BED: ReadonlySet<Biome> = new Set<Biome>(['grove']);

/** The levels of the layers at full, on their file's own (`-20 LUFS`); the bed's on its own (`-16`). Set by measuring (`scripts/sound-render.mjs`). */
export const LEVEL = Object.freeze({
  bed: 0.2, wind: 0.4, brook: 0.5, shore: 0.45, lava: 0.42, rain: 0.38, hail: 0.36, sand: 0.4, fire: 0.45, night: 0.17, bike: 0.3, flight: 0.45,
});

/** One breath of the wind (0.7..1.3): three slow sines that never meet the same way twice. `t` seconds. Pure. */
export function breath(t: number): number {
  return 1 + 0.16 * Math.sin(t * 0.41) + 0.09 * Math.sin(t * 0.173 + 1.3) + 0.05 * Math.sin(t * 1.07 + 4);
}

const OUTDOOR_LAYERS = ['loop_wind', 'loop_brook', 'loop_shore', 'loop_lava', 'loop_rain', 'loop_hail', 'loop_sand', 'loop_fire', 'loop_night', 'loop_bike', 'loop_flight'] as const;
export const LAYER_IDS: readonly string[] = OUTDOOR_LAYERS;

export function newMix(): Mix {
  return { bed: null, bedGain: 0, bedLowpassHz: 20000, layers: Object.fromEntries(OUTDOOR_LAYERS.map((id) => [id, { gain: 0 }])) };
}

/** The mix of a spot at time `t` (s: only the breath of the wind reads it), into `out`. */
export function mixOf(s: Spot, t: number, out: Mix = newMix()): Mix {
  const c = COUNTRY[s.biome];
  const L = out.layers;
  const night = nightOf(s.hour);
  const wet = s.weather === 'rain' || s.weather === 'hail';
  // through a wall: little of it, and none of its top
  const wall = s.indoor ? 0.3 : 1;
  const shut = (hz: number, inside: number): number => (s.indoor ? Math.min(hz, inside) : hz);
  // a battle is fought in the same weather, but it is the battle one listens to
  const back = s.battle ? 0.6 : 1;

  out.bed = s.biome;
  const birds = BIRD_BED.has(s.biome);
  const asleep = night * (birds ? 0.55 : 0.4);
  out.bedGain = LEVEL.bed * (1 - asleep) * (wet ? (birds ? 0.35 : 0.6) : 1) * (s.harvested ? 0.6 : 1) * wall * back;
  let open = 20000;
  if (birds) open = 20000 * (900 / 20000) ** Math.max(night, wet ? 0.7 : 0);
  else open = 20000 * (5000 / 20000) ** night;
  if (s.harvested) open = Math.min(open, 1300);
  out.bedLowpassHz = shut(open, 420);

  // the wind: a little everywhere, more on a ridge, most at the end of a climb; what is high in it only comes with exposure
  const stand = clamp01(s.exposure);
  const hollow = clamp01(-s.exposure);
  const gale = s.weather === 'hail' ? 1.35 : s.weather === 'sand' ? 1.5 : s.weather === 'rain' ? 1.15 : 1;
  const aloft = clamp01(s.altitude / 14);
  const w = c.wind * gale * (0.42 + 0.95 * stand + 0.5 * aloft) * (1 - 0.65 * hollow);
  L['loop_wind'] = { gain: Math.min(1.5, LEVEL.wind * w * breath(t)) * wall * back, lowpassHz: shut(520 + 2600 * stand * stand + 1800 * aloft + (gale > 1.2 ? 1200 : 0), 260), highpassHz: 60 };

  const place = (d: number): number => (s.indoor ? 0 : 1 - ramp(d, 30, 40));
  const water = s.water;
  for (const k of ['brook', 'shore', 'lava'] as const) {
    const on = water !== null && water.kind === k;
    // in it or on it, it is all round
    L[`loop_${k}`] = on ? { gain: LEVEL[k] * place(water.d) * back * (s.gait === 'swim' ? 0.8 : 1), at: water, lowpassHz: water.d > 14 ? 5200 : 12000 } : { gain: 0 };
  }
  const fire = s.fire;
  L['loop_fire'] = fire !== null ? { gain: LEVEL.fire * (s.indoor ? 1 : place(fire.d)) * back * (s.weather === 'rain' ? 0.7 : 1), at: fire } : { gain: 0 };

  L['loop_rain'] = { gain: s.weather === 'rain' ? LEVEL.rain * (s.indoor ? 0.4 : 1) * (s.battle ? 0.75 : 1) : 0, lowpassHz: shut(14000, 700) };
  L['loop_hail'] = { gain: s.weather === 'hail' ? LEVEL.hail * (s.indoor ? 0.4 : 1) * (s.battle ? 0.75 : 1) : 0, lowpassHz: shut(12000, 900) };
  L['loop_sand'] = { gain: s.weather === 'sand' ? LEVEL.sand * (s.indoor ? 0.3 : 1) * (s.battle ? 0.75 : 1) : 0, lowpassHz: shut(9000, 500) };
  L['loop_night'] = { gain: LEVEL.night * c.crickets * night * (wet || s.weather === 'sand' ? 0.12 : 1) * (s.harvested ? 0.35 : 1) * (s.indoor ? 0.25 : 1) * back, lowpassHz: shut(12000, 1400) };

  // what one makes oneself: a wheel, the air in one's ears
  const roll = s.gait === 'bike' ? ramp(s.speed, 0.3, 5) : 0;
  L['loop_bike'] = { gain: LEVEL.bike * roll, rate: 0.6 + 0.09 * Math.min(9, s.speed) };
  const rush = s.gait === 'fly' || s.gait === 'glide' ? 0.3 + 0.7 * ramp(s.speed, 2, 15) : s.gait === 'ride' || s.gait === 'bike' ? 0.22 * ramp(s.speed, 5, 9) : 0;
  L['loop_flight'] = { gain: LEVEL.flight * rush, rate: 0.85 + 0.02 * Math.min(18, s.speed), lowpassHz: 700 + 260 * Math.min(18, s.speed) };
  return out;
}

/** Who calls here now, and how much more often than by themselves (0: nobody). */
export function callersOf(s: Spot): { readonly who: readonly Caller[]; readonly often: number } {
  if (s.indoor || s.battle || s.harvested || s.weather === 'rain' || s.weather === 'hail' || s.weather === 'sand') return NOBODY;
  const c = COUNTRY[s.biome];
  const night = nightOf(s.hour);
  // the birds are up before the light is
  if (night > 0.5 && dawnOf(s.hour) < 0.3) return c.night.length === 0 ? NOBODY : { who: c.night, often: 1 };
  return c.day.length === 0 ? NOBODY : { who: c.day, often: 1 + 1.6 * dawnOf(s.hour) };
}
const NOBODY = { who: [], often: 0 } as const;

/** Frogs sit where still water is, on a warm dry night in green country. */
export function frogsAt(s: Spot): boolean {
  return s.water !== null && s.water.kind === 'shore' && s.water.d < 26 && !s.indoor && !s.battle && !s.harvested && nightOf(s.hour) > 0.6
    && (s.biome === 'grove' || s.biome === 'vesper') && s.weather !== 'hail' && s.weather !== 'sand';
}

/** Seconds until the next thunder: often over storm country, now and then in any rain; null: none. `u` 0..1. */
export function thunderIn(s: Spot, u: number): number | null {
  if (s.biome === 'storm' && s.weather === 'rain') return 9 + 22 * u;
  if (s.biome === 'storm' || s.weather === 'rain') return 34 + 60 * u;
  return null;
}
