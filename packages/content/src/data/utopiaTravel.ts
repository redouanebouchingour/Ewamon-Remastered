/**
 * Ewa Utopia's traversal and dens (`.design/ewa-utopia.md` M4 / M5, SPEC §3.22): the four camps fast travel reaches
 * once found, and the raid dens.
 *
 * A layer of its own: nothing here is in `ZoneDef` or the sculpt's layout RNG, so no heightfield digest moves. The camps
 * are the sculpt's tents and campfires (`data/utopiaSculpt.ts` props); this file names them and gives each a landing.
 */
import type { RaidHotspot } from '../types';
import { RAID_HOTSPOTS } from './liveops';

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

// ─── raid dens (M5) ──────────────────────────────────────────────────────────

/**
 * Ewa Utopia's raid dens: giant raids (SPEC §30.4.7, the route hotspots' rules and session) at eight dens across the
 * regions, each with a region giant at L60..65. Their own list, never `RAID_HOTSPOTS` (whose positions feed the routes'
 * plans; the count of eight there is a gate). One den opens every three hours for 90 minutes (UTC), so one is usually
 * lit; a room holds one raid at a time, as on the routes. A den needs the zone's own gate badges (four).
 */
export const UTOPIA_DENS: readonly RaidHotspot[] = Object.freeze([
  { id: 'den_commons_rambull', zoneId: 'ewa_utopia', x: 80, z: 280, boss: { species: 'rambull', level: 60, hpMultiplier: 20 }, minBadges: 4, window: { utcHour: 1, minutes: 90 } },
  { id: 'den_mirror_kykaiser', zoneId: 'ewa_utopia', x: -112, z: 124, boss: { species: 'kykaiser', level: 62, hpMultiplier: 20 }, minBadges: 4, window: { utcHour: 4, minutes: 90 } },
  { id: 'den_lantern_chrysotox', zoneId: 'ewa_utopia', x: -270, z: -30, boss: { species: 'chrysotox', level: 62, hpMultiplier: 20 }, minBadges: 4, window: { utcHour: 7, minutes: 90 } },
  { id: 'den_mesa_mesadrake', zoneId: 'ewa_utopia', x: -160, z: 330, boss: { species: 'mesadrake', level: 63, hpMultiplier: 20 }, minBadges: 4, window: { utcHour: 10, minutes: 90 } },
  { id: 'den_prism_craterhulk', zoneId: 'ewa_utopia', x: 250, z: 300, boss: { species: 'craterhulk', level: 63, hpMultiplier: 20 }, minBadges: 4, window: { utcHour: 13, minutes: 90 } },
  { id: 'den_ashen_infernomorel', zoneId: 'ewa_utopia', x: 290, z: -10, boss: { species: 'infernomorel', level: 63, hpMultiplier: 20 }, minBadges: 4, window: { utcHour: 16, minutes: 90 } },
  { id: 'den_storm_raikoni', zoneId: 'ewa_utopia', x: -60, z: -100, boss: { species: 'raikoni', level: 65, hpMultiplier: 20 }, minBadges: 4, window: { utcHour: 19, minutes: 90 } },
  { id: 'den_glacier_rimetusk', zoneId: 'ewa_utopia', x: -230, z: -330, boss: { species: 'rimetusk', level: 65, hpMultiplier: 20 }, minBadges: 4, window: { utcHour: 22, minutes: 90 } },
]);

/** Every raid den of the world: the eight route hotspots, then Utopia's dens. */
export const ALL_RAID_DENS: readonly RaidHotspot[] = Object.freeze([...RAID_HOTSPOTS, ...UTOPIA_DENS]);
