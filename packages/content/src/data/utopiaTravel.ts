/**
 * Ewa Utopia's traversal and dens (`.design/ewa-utopia.md` M4 / M5, SPEC §3.22): the four camps fast travel reaches
 * once found, the raid dens and the updraft columns to the Skywell isles.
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
 * plans; the count of eight there is a gate). Each opens twice a day for 90 minutes, one after the other, so one is
 * always lit; a room holds one raid at a time, as on the routes. A den needs the zone's own gate badges (four).
 */
export const UTOPIA_DENS: readonly RaidHotspot[] = Object.freeze([
  { id: 'den_commons_rambull', zoneId: 'ewa_utopia', x: 79, z: 279, boss: { species: 'rambull', level: 60, hpMultiplier: 20 }, minBadges: 4, window: { utcHour: 0, minutes: 90, everyHours: 12 } },
  { id: 'den_mirror_kykaiser', zoneId: 'ewa_utopia', x: -109, z: 126, boss: { species: 'kykaiser', level: 62, hpMultiplier: 20 }, minBadges: 4, window: { utcHour: 1, utcMinute: 30, minutes: 90, everyHours: 12 } },
  { id: 'den_lantern_chrysotox', zoneId: 'ewa_utopia', x: -270, z: -30, boss: { species: 'chrysotox', level: 62, hpMultiplier: 20 }, minBadges: 4, window: { utcHour: 3, minutes: 90, everyHours: 12 } },
  { id: 'den_mesa_mesadrake', zoneId: 'ewa_utopia', x: -157, z: 330, boss: { species: 'mesadrake', level: 63, hpMultiplier: 20 }, minBadges: 4, window: { utcHour: 4, utcMinute: 30, minutes: 90, everyHours: 12 } },
  { id: 'den_prism_craterhulk', zoneId: 'ewa_utopia', x: 251, z: 300, boss: { species: 'craterhulk', level: 63, hpMultiplier: 20 }, minBadges: 4, window: { utcHour: 6, minutes: 90, everyHours: 12 } },
  { id: 'den_ashen_infernomorel', zoneId: 'ewa_utopia', x: 289, z: -10, boss: { species: 'infernomorel', level: 63, hpMultiplier: 20 }, minBadges: 4, window: { utcHour: 7, utcMinute: 30, minutes: 90, everyHours: 12 } },
  { id: 'den_storm_raikoni', zoneId: 'ewa_utopia', x: -60, z: -100, boss: { species: 'raikoni', level: 65, hpMultiplier: 20 }, minBadges: 4, window: { utcHour: 9, minutes: 90, everyHours: 12 } },
  { id: 'den_glacier_rimetusk', zoneId: 'ewa_utopia', x: -230, z: -330, boss: { species: 'rimetusk', level: 65, hpMultiplier: 20 }, minBadges: 4, window: { utcHour: 10, utcMinute: 30, minutes: 90, everyHours: 12 } },
]);

/** Every raid den of the world: the eight route hotspots, then Utopia's dens. */
export const ALL_RAID_DENS: readonly RaidHotspot[] = Object.freeze([...RAID_HOTSPOTS, ...UTOPIA_DENS]);

// ─── updrafts (M4) ───────────────────────────────────────────────────────────

/**
 * An updraft column: warm air rising off the Thunderhead plateau and the Mirrorlake shore that lifts a trainer standing
 * in it and carries them to a landing on the Skywell isles. A scripted flight, like a door warp: the server checks the
 * trainer is free and within `UPDRAFT.useM` of the column's foot, sets them down at `to` and holds their input for
 * `updraftFlightMs`; the client draws the rise and the glide (`updraftPose`). Never the only way anywhere: the plateau
 * road and the rope bridges reach every landing on foot (validate).
 */
export interface UtopiaUpdraft {
  readonly id: string;
  readonly name: string;
  /** the column's foot */
  readonly x: number;
  readonly z: number;
  /** the landing (walkable, reachable from the gate) */
  readonly to: { readonly x: number; readonly z: number };
}

export const UTOPIA_UPDRAFTS: readonly UtopiaUpdraft[] = Object.freeze([
  { id: 'storm_east', name: 'the Thunderhead east updraft', x: 110, z: -140, to: { x: 99, z: -310 } },
  { id: 'storm_west', name: 'the Thunderhead west updraft', x: -111, z: -142, to: { x: -99, z: -312 } },
  { id: 'mirrorlake', name: 'the Mirrorlake updraft', x: -60, z: 114, to: { x: -99, z: -312 } },
]);

export const UPDRAFT = Object.freeze({
  /** a trainer this close (m) to the column's foot may ride it (the server's interaction range) */
  useM: 3,
  /** the rise up the column (ms) and how high it carries (m above the foot) */
  riseMs: 2400,
  peakM: 30,
  /** the glide to the landing: its speed (m/s), never shorter or longer than these (ms) */
  glideMps: 30,
  glideMinMs: 3000,
  glideMaxMs: 11_000,
  /** the column's spiral on the way up: its radius (m) and turns */
  spiralM: 0.9,
  spiralTurns: 2.5,
});

export function utopiaUpdraft(id: string): UtopiaUpdraft | null {
  return UTOPIA_UPDRAFTS.find((u) => u.id === id) ?? null;
}

/** The glide's share of a flight (ms): its length at `UPDRAFT.glideMps`, within the bounds. */
export function updraftGlideMs(u: UtopiaUpdraft): number {
  const d = Math.hypot(u.to.x - u.x, u.to.z - u.z);
  return Math.round(Math.min(UPDRAFT.glideMaxMs, Math.max(UPDRAFT.glideMinMs, (d / UPDRAFT.glideMps) * 1000)));
}

/** The whole flight (ms): the rise, then the glide. The server holds the trainer's input this long. */
export function updraftFlightMs(u: UtopiaUpdraft): number {
  return UPDRAFT.riseMs + updraftGlideMs(u);
}

/** The heading (protocol convention: 0 = +z, `atan2(dx, dz)`) of the glide, the landing's facing. */
export function updraftHeading(u: UtopiaUpdraft): number {
  return Math.atan2(u.to.x - u.x, u.to.z - u.z);
}

/**
 * Where a flier is `ms` into the flight (0 .. `updraftFlightMs`), for the client's drawing: a spiral up the column from
 * the foot's ground `g0` to `peakM` above it (eased out), then a straight glide to the landing that sinks slowly at
 * first and faster near the end, onto the landing's ground `g1`. Writes `out` (y is a world height). Pure.
 */
export function updraftPose(u: UtopiaUpdraft, ms: number, g0: number, g1: number, out: { x: number; y: number; z: number; heading: number }): void {
  const P = UPDRAFT;
  const top = g0 + P.peakM;
  if (ms < P.riseMs) {
    const k = Math.max(0, ms) / P.riseMs;
    const e = 1 - (1 - k) * (1 - k);
    const a = k * P.spiralTurns * Math.PI * 2;
    const r = P.spiralM * Math.sin(Math.PI * k);
    out.x = u.x + Math.cos(a) * r;
    out.z = u.z + Math.sin(a) * r;
    out.y = g0 + (top - g0) * e;
    out.heading = Math.atan2(-Math.sin(a), Math.cos(a));
    return;
  }
  const s = Math.min(1, (ms - P.riseMs) / updraftGlideMs(u));
  out.x = u.x + (u.to.x - u.x) * s;
  out.z = u.z + (u.to.z - u.z) * s;
  out.y = top + (g1 - top) * s * s;
  out.heading = updraftHeading(u);
}
