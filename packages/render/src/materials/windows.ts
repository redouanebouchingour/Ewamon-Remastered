/**
 * Lit windows (IMPLEMENTATION-NOTES "Windows at night"): a pane carries its house and its own number in its uv, and the one
 * shared `timeOfDay` uniform turns it on at dusk and off when its people go to bed. No light, no material, no draw and no
 * program of its own: every library surface has the same few vertex-stage operations, and only glass has a glow to show.
 *
 * The code: a coded pane's u lies in [64·c, 64·(c+1)) with c = 1..256 (sixteen houses' habits × sixteen panes'); whole tiles
 * of offset, so the pane's own texture does not move. Nothing else in a zone maps glass that far out.
 */
import type { Node, UniformNode } from 'three/webgpu';
import { float, floor, fract, max, mix, smoothstep, step, varying, vec2 } from 'three/tsl';
import type { SurfaceId } from './surfaces.js';

export const WINDOW_CELL = 64;

/** What shines behind each glass: sRGB, and its light (scene-linear times). Surfaces not named here never answer the code. */
export const WINDOW_GLOW: Readonly<Partial<Record<SurfaceId, { readonly color: string; readonly intensity: number }>>> = Object.freeze({
  mist_glass: { color: '#ffa848', intensity: 1.15 },
  frost_glass: { color: '#ffb258', intensity: 1.15 },
  insulator_glass: { color: '#ffb65c', intensity: 1.1 },
  iron_grate: { color: '#ff8a34', intensity: 1.1 },
  // an open door's dark hall: the light of the room behind it
  lantern_metal: { color: '#ff8c3c', intensity: 0.13 },
});
/** Glass that shines by itself (the capital's stained panes, wax, warm glass): coded, it follows the hours too. */
const OWN_LIGHT: ReadonlySet<SurfaceId> = new Set<SurfaceId>(['stained_glass', 'glass_warm', 'candle_wax']);

export function isWindowSurface(s: SurfaceId): boolean { return WINDOW_GLOW[s] !== undefined || OWN_LIGHT.has(s); }

/** The u offset (metres) of pane `pane` of a house: add it to the pane's uvs. Pure. */
export function windowCode(houseSeed: number, pane: number): number {
  let h = Math.imul(houseSeed ^ 0x5bd1e995, 0x27d4eb2d); h ^= h >>> 15;
  let p = Math.imul((houseSeed + 0x9e37) ^ Math.imul(pane + 1, 0x165667b1), 0x85ebca77); p ^= p >>> 13;
  const c = 1 + ((h >>> 3) & 15) * 16 + ((p >>> 5) & 15);
  return WINDOW_CELL * (c + 0.5);   // the middle of the cell: a pane's own u runs both ways from 0
}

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

/** CPU mirror: how bright the pane with uv offset `u` is at time of day `t` (0..1). */
export function windowLevel(u: number, t: number): number {
  const c = Math.floor(u / WINDOW_CELL);
  if (c < 1) return 0;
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
  const c = floor(uvx.div(WINDOW_CELL));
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
  // rooms are not all lit alike
  return varying(vec2(coded, level.mul(coded).mul(mix(float(0.62), float(1.12), pp(0.4142136))))) as unknown as Node<'vec2'>;
}
