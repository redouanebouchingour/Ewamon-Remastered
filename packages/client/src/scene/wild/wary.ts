/**
 * How close a wild Ewamon lets a trainer come (client IMPLEMENTATION-NOTES "Wild lives"): it is the noise that counts. Somebody who runs is
 * heard from fifteen metres, a walker from seven, one who creeps from two and a half; the Ewamon at their side counts too. Pure.
 */
import { foodChain, huntsByType } from '@ewa/content';
import type { ZoneId } from '@ewa/content';
import type { SpeciesDef } from '@ewa/core';
import { species } from '../../data/content';

export const WARY = Object.freeze({
  /** a trainer who stands, creeps, walks, runs, rides (m) */
  standM: 3.4, sneakM: 2.4, walkM: 7, runM: 15, rideM: 18,
  /** paces (m/s) between which they are read: standing under the first, walking to the second, running from the third, riding from the last */
  paces: [0.5, 4.4, 6.6, 10] as const,
  /** heads go up at this many times the distance they run at */
  noticeK: 1.7,
});

/** The distance (m) at which it runs from a trainer going `pace` m/s. */
export function waryM(pace: number, sneaking: boolean): number {
  const [stand, walk, run, ride] = WARY.paces;
  if (pace < stand) return sneaking ? WARY.sneakM * 0.8 : WARY.standM;
  if (sneaking) return WARY.sneakM;
  if (pace <= walk) return WARY.walkM;
  if (pace < run) return WARY.walkM + ((pace - walk) / (run - walk)) * (WARY.runM - WARY.walkM);
  return pace < ride ? WARY.runM : WARY.rideM;
}

/**
 * What the Ewamon walking with the trainer is to them: `kin` (their own family: they come and say hello), `calm` (shares a type),
 * `feared` (it hunts their kind), else `none`.
 */
export type Bond = 'kin' | 'calm' | 'feared' | 'none';
export const BOND_K: Readonly<Record<Bond, number>> = Object.freeze({ kin: 0.4, calm: 0.75, feared: 1.5, none: 1 });

function root(id: string): string {
  let at = id;
  for (let i = 0; i < 4; i++) { const from = species(at)?.evolvesFrom ?? null; if (from === null) break; at = from; }
  return at;
}

export function bondOf(lead: string | null, wild: string, zoneId: string | null): Bond {
  const a = lead === null ? undefined : species(lead); const b = species(wild);
  if (a === undefined || b === undefined) return 'none';
  if (root(a.id) === root(b.id)) return 'kin';
  if (hunts(a, b, zoneId)) return 'feared';
  return a.types.some((t) => b.types.includes(t)) ? 'calm' : 'none';
}
function hunts(a: SpeciesDef, b: SpeciesDef, zoneId: string | null): boolean {
  if (huntsByType(a, b)) return true;
  return zoneId !== null && foodChain(zoneId as ZoneId).some((l) => l.predator === a.id && l.prey === b.id);
}
