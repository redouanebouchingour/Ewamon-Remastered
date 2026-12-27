/**
 * One roaming legendary per ranked season (seasons.ts). Every trainer follows a trail of their own (`roamerTrail.ts`) and may
 * catch it once; the first in a season is recorded for good (the Dex names them). The roamers are legendaries the world
 * already holds as statics, so nothing becomes obtainable only this way.
 */

/** The season's roamer, in turn (season 1 the first). */
// raikitsune and hyoryu took the retired Voltaura's and Glacinid's turns (2026-12-10): the trio stays singular, and
// Voltaura, back since 2026-12-27, is met on Galvan Route only (a new roamer would move whose season it is)
export const ROAMERS: readonly string[] = Object.freeze(['raikitsune', 'sunjaw', 'hyoryu']);
export const ROAMER_LEVEL = 50;
/** The routes it roams. */
export const ROAM_ZONES: readonly string[] = Object.freeze([
  'mire_route',
  'ash_route',
  'tide_route',
  'galvan_route',
  'deepcut_route',
  'hollow_route',
  'siege_route',
  'ascent_route',
]);
/** The roamer of a season (1-based). */
export function roamerOf(season: number): string {
  const i = (((season - 1) % ROAMERS.length) + ROAMERS.length) % ROAMERS.length;
  return ROAMERS[i]!;
}
