/**
 * Who is seen from afar in Ewa Utopia besides the roaming ones (client IMPLEMENTATION-NOTES "Wild lives"): fliers that circle over a region, and
 * herds that run its trails. Drawn by the client alone: no level, no catch, no Dex entry. Everybody here also roams the region they are seen in
 * (`UTOPIA_SLOTS`), at the same hours, so what a player flies to is what they find there. `utopiaLifeProblems` holds that together.
 */
import { UTOPIA_SLOTS } from './utopia';

export interface UtopiaSoar {
  readonly region: string; readonly species: string; readonly n: number;
  /** what they circle over, how wide, and how high over its ground (m) */
  readonly x: number; readonly z: number; readonly r: number; readonly up: number;
}
export interface UtopiaRun {
  readonly region: string; readonly species: string; readonly n: number;
  /** the road of the zone's plan they run (its number), and between which shares of it */
  readonly road: number; readonly from: number; readonly to: number;
}

export const UTOPIA_SOAR: readonly UtopiaSoar[] = Object.freeze([
  // over the lake's near shore, ahead of whoever arrives; by night the ravens of the Thunderhead come no further than their own hills
  { region: 'commons', species: 'galeforth', n: 5, x: 14, z: 262, r: 26, up: 17 },
  { region: 'commons', species: 'galeforth', n: 3, x: -95, z: 285, r: 20, up: 22 },
  { region: 'thunderhead', species: 'galeforth', n: 4, x: 110, z: -140, r: 24, up: 26 },
  { region: 'thunderhead', species: 'ravenmourne', n: 5, x: -60, z: -130, r: 28, up: 22 },
  { region: 'glacier', species: 'hoarfrowl', n: 4, x: -250, z: -200, r: 26, up: 20 },
  { region: 'ashen', species: 'rivetalon', n: 4, x: 240, z: 20, r: 26, up: 22 },
  { region: 'caldera', species: 'solpyre', n: 3, x: 270, z: -150, r: 30, up: 26 },
  { region: 'skywell', species: 'petraptor', n: 3, x: 0, z: -240, r: 34, up: 28 },
  { region: 'skywell', species: 'rexaloft', n: 3, x: 0, z: -285, r: 24, up: 18 },
]);

export const UTOPIA_RUN: readonly UtopiaRun[] = Object.freeze([
  { region: 'commons', species: 'rambull', n: 5, road: 14, from: 0.1, to: 0.86 },
  { region: 'commons', species: 'wooltug', n: 5, road: 15, from: 0.14, to: 0.86 },
  { region: 'mesa', species: 'geoboxer', n: 4, road: 1, from: 0.62, to: 0.94 },
  { region: 'glacier', species: 'shagtusk', n: 4, road: 10, from: 0.84, to: 0.98 },
  { region: 'thunderhead', species: 'thundrum', n: 5, road: 3, from: 0.82, to: 0.97 },
]);

/** Whether `species` is out in `region` at `hour`, by the region's own slots (their weather and landmark aside). */
export function utopiaOut(region: string, species: string, hour: number): boolean {
  const day = hour >= 6 && hour < 18;
  return UTOPIA_SLOTS.some((s) => s.region === region && s.species === species && (s.timeOfDay === 'any' || (s.timeOfDay === 'day') === day));
}

/** What is wrong with the two lists; `regionOf` says in which region a place lies, `road` where a share of a road is. */
export function utopiaLifeProblems(regionOf: (x: number, z: number) => string | null, road: (i: number, share: number) => readonly [number, number] | null): string[] {
  const out: string[] = [];
  const lives = (tag: string, region: string, species: string): void => { if (!UTOPIA_SLOTS.some((s) => s.region === region && s.species === species && s.landmark === undefined && s.weather === undefined)) out.push(`${tag}: ${species} does not roam ${region}`); };
  for (const s of UTOPIA_SOAR) {
    const tag = `soar ${s.region}/${s.species}`;
    lives(tag, s.region, s.species);
    if (regionOf(s.x, s.z) !== s.region) out.push(`${tag}: circles over ${String(regionOf(s.x, s.z))}`);
    if (s.n < 2 || s.n > 6 || s.up < 12 || s.r < 14) out.push(`${tag}: ${s.n} at ${s.up} m, ${s.r} m wide`);
  }
  for (const r of UTOPIA_RUN) {
    const tag = `run ${r.region}/${r.species}`;
    lives(tag, r.region, r.species);
    if (!(r.from >= 0 && r.to <= 1 && r.to > r.from)) out.push(`${tag}: from ${r.from} to ${r.to}`);
    for (const k of [r.from, (r.from + r.to) / 2, r.to]) { const p = road(r.road, k); const at = p === null ? null : regionOf(p[0], p[1]); if (at !== r.region) out.push(`${tag}: at ${k} it runs through ${String(at)}`); }
  }
  return out;
}
