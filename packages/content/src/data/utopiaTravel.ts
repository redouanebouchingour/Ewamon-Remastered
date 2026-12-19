/**
 * Ewa Utopia's traversal (`.design/ewa-utopia.md` M4, SPEC §3.22): the four camps fast travel reaches once found.
 *
 * A layer of its own: nothing here is in `ZoneDef` or the sculpt's layout RNG, so no heightfield digest moves. The camps
 * are the sculpt's tents and campfires (`data/utopiaSculpt.ts` props); this file names them and gives each a landing.
 */
/**
 * A Utopia camp: a rest stop at one of the sculpt's campfires. Walking within `CAMP_FIND_M` of its fire finds it
 * (`utopiaCampFlag`); the world map's fast travel then lands a trainer at `land`, beside the fire.
 */
export interface UtopiaCamp {
  readonly id: string;
  readonly name: string;
  /** the campfire (the sculpt's `campfire` prop) */
  readonly x: number;
  readonly z: number;
  /** where fast travel sets a trainer down: open, reachable ground a few metres off the fire, away from the tent */
  readonly land: { readonly x: number; readonly z: number; readonly angle: number };
}

/** The four camps, from the gate north (the sculpt's campfires; `utopia-travel.test` ties them to the props). */
export const UTOPIA_CAMPS: readonly UtopiaCamp[] = Object.freeze([
  { id: 'gate', name: 'Gate Camp', x: 28, z: 324, land: { x: 31, z: 321, angle: 0.8 } },
  { id: 'lakeshore', name: 'Lakeshore Camp', x: -24, z: 146, land: { x: -21, z: 149, angle: -2.4 } },
  { id: 'ashfall', name: 'Ashfall Camp', x: 236, z: 46, land: { x: 239, z: 49, angle: -2.4 } },
  { id: 'frostline', name: 'Frostline Camp', x: -204, z: -124, land: { x: -201, z: -121, angle: -2.4 } },
]);

/** Walking this close (m) to a camp's fire finds it. */
export const CAMP_FIND_M = 10;

export const UTOPIA_CAMP_PREFIX = 'utopia:camp:';
export const utopiaCampFlag = (id: string): string => `${UTOPIA_CAMP_PREFIX}${id}`;

export function utopiaCamp(id: string): UtopiaCamp | null {
  return UTOPIA_CAMPS.find((c) => c.id === id) ?? null;
}

