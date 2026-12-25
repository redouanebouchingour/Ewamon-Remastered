/**
 * Lit windows (IMPLEMENTATION-NOTES "Windows at night"): a pane carries its house and its own number in its uv, and the one
 * shared `timeOfDay` uniform turns it on at dusk and off when its people go to bed. No light, no material, no draw and no
 * program of its own: every library surface has the same few vertex-stage operations, and only glass has a glow to show.
 *
 * The code: a coded pane's u lies in [64·(16+c), 64·(17+c)) with c = 1..256 (sixteen houses' habits × sixteen panes'); whole tiles
 * of offset, so the pane's own texture does not move. The ground is mapped in world metres, up to 500 from the middle: the code begins past a
 * thousand. (It began at 64 until 2026-12-25, and at night the ground east of x = 64 shone amber like a sill, in every zone.)
 */
import type { Node, UniformNode } from 'three/webgpu';
import { float, floor, fract, length, max, mix, smoothstep, step, varying, vec2, vec3 } from 'three/tsl';
import { hexToSrgb, srgbToLinear } from '../lighting/color.js';
import { displayToScene } from '../lighting/skyPaint.js';
import type { SurfaceId } from './surfaces.js';

export const WINDOW_CELL = 64;
/** The first cells belong to whatever is mapped in world metres. */
export const WINDOW_FROM = 16;

/** What shines behind each glass: the colour you see at the middle of the pane (sRGB on the screen, as the sky's keys). Surfaces not named here never answer the code. */
export const WINDOW_GLOW: Readonly<Partial<Record<SurfaceId, string>>> = Object.freeze({
  mist_glass: '#fccb70', frost_glass: '#fcce78', insulator_glass: '#fcce74', iron_grate: '#fbb050',
});
export const WINDOW_LOOK = Object.freeze({
  /** the lamp stands behind the middle: what is left of each channel toward the frame, and from where to where (m, from the pane's middle) */
  rim: [0.56, 0.4, 0.2] as const, rimFrom: 0.1, rimTo: 0.72,
  /** a lit pane keeps this much of the light that falls on it (moonlight on it turned the amber pink) */
  own: 0.12,
  /** ... and an unlit one this much: a room behind glass is darker than the wall round it */
  dark: 0.5,
  /** light on the sill, in shares of its own colour */
  spill: [0.62, 0.3, 0.08] as const,
});
/** The light in the middle of a pane of `s` (scene-linear), null for what is no window glass. */
export function windowGlowOf(s: SurfaceId): readonly [number, number, number] | null {
  const hex = WINDOW_GLOW[s];
  return hex === undefined ? null : displayToScene(hexToSrgb(hex).map(srgbToLinear) as [number, number, number]);
}
/** Glass that shines by itself (the capital's stained panes, wax, warm glass): coded, it follows the hours too. */
const OWN_LIGHT: ReadonlySet<SurfaceId> = new Set<SurfaceId>(['stained_glass', 'glass_warm', 'candle_wax']);

export function isWindowSurface(s: SurfaceId): boolean { return WINDOW_GLOW[s] !== undefined || OWN_LIGHT.has(s); }

/** The u offset (metres) of pane `pane` of a house: add it to the pane's uvs. Pure. */
export function windowCode(houseSeed: number, pane: number): number {
  let h = Math.imul(houseSeed ^ 0x5bd1e995, 0x27d4eb2d); h ^= h >>> 15;
  let p = Math.imul((houseSeed + 0x9e37) ^ Math.imul(pane + 1, 0x165667b1), 0x85ebca77); p ^= p >>> 13;
  const c = 1 + ((h >>> 3) & 15) * 16 + ((p >>> 5) & 15);
  return WINDOW_CELL * (WINDOW_FROM + c + 0.5);   // the middle of the cell: a pane's own u runs both ways from 0
}

/** Lamps are coded in a cell of their own, past every house's: they burn from dusk to dawn, all of them. */
export const LAMP_U = WINDOW_CELL * 300.5;
const LAMP_CELL = 257;
/** Days since noon: they come on from 17:40 to 19:15 and go out from 04:35 to 05:50, as the light they throw does (§10.3.5 `punctual`). */
export const LAMP_HOURS = Object.freeze({ on: 0.236, onFull: 0.302, off: 0.691, offFull: 0.743, day: 0.035 });
/** Glass of a street lamp. The Rift's and the Eclipse shrine's crystals are not lamps: they have no day. */
export const LAMP_GLASS: ReadonlySet<SurfaceId> = new Set<SurfaceId>(['glass_warm', 'candle_wax', 'lightning_glass']);
/** ... and of a landmark: a storm tower's crown crackles at noon, a cathedral's rose window does not glow then. */
export const LANDMARK_GLASS: ReadonlySet<SurfaceId> = new Set<SurfaceId>(['glass_warm', 'candle_wax', 'stained_glass']);

/** Hours of the windows, in days since noon (0.5 = midnight). `house` and `pane` are hashes 0..1. */
export const WINDOW_HOURS = Object.freeze({
  /** first light: 18:50 at the earliest, 20:35 at the latest */
  on: 0.285, onHouse: 0.05, onPane: 0.023,
  /** last light: from 21:50 to 02:30 */
  off: 0.41, offHouse: 0.16, offPane: 0.035,
  /** some rooms stay dark, a house in fourteen altogether; one in fourteen burns through the night */
  roomShare: 0.8, houseDark: 0.07, nightOwl: 0.93,
  /** early risers: from about 04:20 until the sun is up */
  dawnShare: 0.4, dawn: 0.68, dawnHouse: 0.05, dawnEnd: 0.755,
  fade: 0.0022,
});

const fr = (x: number): number => x - Math.floor(x);
const ss = (a: number, b: number, x: number): number => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };

/** How bright the lamps burn at time of day `t` (0..1). */
export function lampLevel(t: number): number {
  const n = fr(t + 0.5); const L = LAMP_HOURS;
  return L.day + (1 - L.day) * ss(L.on, L.onFull, n) * (1 - ss(L.off, L.offFull, n));
}

/** CPU mirror: how bright the pane with uv offset `u` is at time of day `t` (0..1). */
export function windowLevel(u: number, t: number): number {
  const c = Math.floor(u / WINDOW_CELL) - WINDOW_FROM;
  if (c < 1) return 0;
  if (c >= LAMP_CELL) return lampLevel(t);
  const H = WINDOW_HOURS;
  const house = Math.floor((c - 1) / 16) + 1; const pane = c;
  const n = fr(t + 0.5);
  const h1 = fr(house * 0.6180340); const h2 = fr(house * 0.7548777); const h3 = fr(house * 0.5698403); const h4 = fr(house * 0.8191725);
  const p1 = fr(pane * 0.6180340); const p2 = fr(pane * 0.7548777); const p3 = fr(pane * 0.5698403);
  const on = H.on + h1 * H.onHouse + p1 * H.onPane;
  const off = H.off + h2 * H.offHouse + p2 * H.offPane + (h4 >= H.nightOwl ? 0.3 : 0);
  const evening = ss(on, on + H.fade, n) * (1 - ss(off, off + H.fade, n));
  const d0 = H.dawn + h2 * H.dawnHouse + p1 * H.onPane;
  const dawn = (h1 < H.dawnShare ? 1 : 0) * ss(d0, d0 + H.fade, n) * (1 - ss(H.dawnEnd, H.dawnEnd + 0.01, n));
  return Math.max(evening, dawn) * (p3 < H.roomShare ? 1 : 0) * (h3 >= H.houseDark ? 1 : 0);
}

/** (coded 0/1, level 0..1) of this vertex's pane, as a varying: every vertex of a pane agrees, so the fragment reads a constant. */
export function windowNode(uvx: Node<'float'>, timeOfDay: UniformNode<'float', number>): Node<'vec2'> {
  const H = WINDOW_HOURS;
  const c = floor(uvx.div(WINDOW_CELL)).sub(WINDOW_FROM);
  const house = floor(c.sub(1).div(16)).add(1);
  const n = fract(timeOfDay.add(0.5));
  const hh = (k: number): Node<'float'> => fract(house.mul(k)) as Node<'float'>;
  const pp = (k: number): Node<'float'> => fract(c.mul(k)) as Node<'float'>;
  const h1 = hh(0.6180340); const h2 = hh(0.7548777); const p1 = pp(0.6180340);
  const on = h1.mul(H.onHouse).add(p1.mul(H.onPane)).add(H.on);
  const off = h2.mul(H.offHouse).add(pp(0.7548777).mul(H.offPane)).add(H.off).add(step(H.nightOwl, hh(0.8191725)).mul(0.3));
  const evening = smoothstep(on, on.add(H.fade), n).mul(float(1).sub(smoothstep(off, off.add(H.fade), n)));
  const d0 = h2.mul(H.dawnHouse).add(p1.mul(H.onPane)).add(H.dawn);
  const dawn = float(1).sub(step(H.dawnShare, h1)).mul(smoothstep(d0, d0.add(H.fade), n)).mul(float(1).sub(smoothstep(H.dawnEnd, H.dawnEnd + 0.01, n)));
  const level = max(evening, dawn).mul(float(1).sub(step(H.roomShare, pp(0.5698403)))).mul(step(H.houseDark, hh(0.5698403)));
  const coded = step(1, c);
  const L = LAMP_HOURS;
  const lamp = smoothstep(L.on, L.onFull, n).mul(float(1).sub(smoothstep(L.off, L.offFull, n))).mul(1 - L.day).add(L.day);
  // rooms are not all lit alike
  const room = level.mul(coded).mul(mix(float(0.66), float(1.08), pp(0.4142136)));
  return varying(vec2(coded, mix(room, lamp, step(LAMP_CELL, c)))) as unknown as Node<'vec2'>;
}

/** The light of a lit pane over its face (a multiplier per channel): full at the middle, a deeper amber toward the frame. */
export function paneFalloff(uv: Node<'vec2'>): Node<'vec3'> {
  const W = WINDOW_LOOK;
  const x = fract(uv.x.div(WINDOW_CELL)).sub(0.5).mul(WINDOW_CELL);                 // metres from the pane's middle
  const d = length(vec2(x.mul(1.25), uv.y));
  return mix(vec3(1), vec3(...W.rim), smoothstep(W.rimFrom, W.rimTo, d)) as unknown as Node<'vec3'>;
}
