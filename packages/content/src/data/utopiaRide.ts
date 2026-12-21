/**
 * Riding your own Ewamon in Ewa Utopia (`.design/ewa-utopia.md` M4, SPEC §3.22), and the trails that decide where the
 * bicycle keeps its speed there.
 *
 * - **Rideable**: the party lead walking behind the trainer (`fieldLead`), when it is one of `RIDEABLE_SPECIES` (big land
 *   finals with a back to sit on), carries them in a `wild` zone at the bicycle's speed over any land.
 * - **Trails**: in a `wild` zone the bicycle keeps its speed only on the sculpt's roads, paths and lanes (`onTrail`, their
 *   width plus `TRAIL.slackM`); on the rough ground between them it rolls no faster than a run. Every other zone has no
 *   trail map (`onTrail` is true everywhere), so the bike is as it always was there.
 *
 * Pure and deterministic: the server's movement check and the client's prediction read the same raster.
 */
import { SCULPTS } from './sculpts';
import { regionMapOf } from '../regions';
import type { ZoneId } from '../types';

/** The species a trainer can ride (their lead): finals, never legendary, 1.5 m or taller, with a back to sit on (validate). */
export const RIDEABLE_SPECIES: readonly string[] = Object.freeze([
  'thornback', 'clementar', 'florasage', 'verdatide', 'pyrothal', 'blizzraak', 'resilithorn', 'darkyon', 'aonred', 'hollowmane',
  'castlemaw', 'hollowolf', 'rimetusk', 'craterhulk', 'mesadrake',
]);

/**
 * The species a trainer can fly on (their lead, SPEC §3.22 free flight): winged finals (Flying, or a dragon with
 * wings), never legendary (save the `FLYABLE_LEGENDARIES`), 1.3 m or taller (validate). Every flier can be ridden on the
 * ground too, and its rig has a `fly` clip (its wing beat, tools/creature-models `rigs/lib/fly.mjs`). Pyrothal is a
 * wingless dragon: ridden, not flown.
 */
export const FLYABLE_SPECIES: readonly string[] = Object.freeze([
  'rexaloft', 'solpyre', 'blizzraak', 'petraptor', 'hoarfrowl', 'galeforth', 'ravenmourne', 'rivetalon', 'thundrix', 'augurvane',
  'hyoryu',
]);

/** The legendaries a trainer may still fly on (the user's pick, 2026-12-21): Hyoryu, the ice serpent on crystal wings. */
export const FLYABLE_LEGENDARIES: readonly string[] = Object.freeze(['hyoryu']);

const RIDEABLE = new Set([...RIDEABLE_SPECIES, ...FLYABLE_SPECIES]);
const FLYABLE = new Set(FLYABLE_SPECIES);

/** A trainer can ride a lead of this species (in a `wild` zone, outdoors, on land): the big ones and every flier. */
export function canRideSpecies(speciesId: string): boolean {
  return RIDEABLE.has(speciesId);
}

/** A trainer can take off on a lead of this species (in a `wild` zone, outdoors; free flight). */
export function canFlySpecies(speciesId: string): boolean {
  return FLYABLE.has(speciesId);
}

/**
 * Free flight (SPEC §3.22): how high a flier may climb over the ground under it (m), and how far inside the zone's
 * edge it must stay (m: a flier never crosses a zone link; it lands to leave).
 */
export const FLIGHT = Object.freeze({
  ceilingM: 90,
  edgeM: 26,
  /** a flier lands when it sinks this close to the ground (m) */
  landM: 0.35,
  /** a landing message may start this high above the ground (m): the last window's sink */
  landSlackM: 3,
});

export const RIDE = Object.freeze({
  /** where the rider sits on the creature: this share of its height */
  seatFrac: 0.58,
});

export const TRAIL = Object.freeze({
  /** a trail reaches this far (m) past its drawn edge (a wheel on the verge still rolls) */
  slackM: 1.5,
});

interface TrailRaster { readonly half: number; readonly res: number; readonly bits: Uint8Array }

const RASTERS = new Map<ZoneId, TrailRaster | null>();

/** A `wild` zone's trail raster (1 m cells over the zone's field), null for every other zone. Built once. */
function trailRaster(zoneId: ZoneId): TrailRaster | null {
  const hit = RASTERS.get(zoneId);
  if (hit !== undefined) return hit;
  const map = regionMapOf(zoneId);
  const roads = SCULPTS[zoneId]?.roads ?? [];
  if (map === null || roads.length === 0) {
    RASTERS.set(zoneId, null);
    return null;
  }
  const half = map.half;
  const res = half * 2 + 1;
  const bits = new Uint8Array(res * res);
  for (const road of roads) {
    const reach = road.width / 2 + TRAIL.slackM;
    for (let k = 1; k < road.points.length; k++) {
      const [ax, az] = road.points[k - 1]!;
      const [bx, bz] = road.points[k]!;
      const x0 = Math.max(-half, Math.floor(Math.min(ax, bx) - reach));
      const x1 = Math.min(half, Math.ceil(Math.max(ax, bx) + reach));
      const z0 = Math.max(-half, Math.floor(Math.min(az, bz) - reach));
      const z1 = Math.min(half, Math.ceil(Math.max(az, bz) + reach));
      const dx = bx - ax;
      const dz = bz - az;
      const len2 = dx * dx + dz * dz;
      for (let z = z0; z <= z1; z++) {
        for (let x = x0; x <= x1; x++) {
          const t = len2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / len2)) : 0;
          const px = ax + dx * t - x;
          const pz = az + dz * t - z;
          if (px * px + pz * pz <= reach * reach) bits[(z + half) * res + (x + half)] = 1;
        }
      }
    }
  }
  const r = { half, res, bits };
  RASTERS.set(zoneId, r);
  return r;
}

/** The zone has a trail map (a `wild` zone): off its trails the bicycle rolls at a run. */
export function hasTrails(zoneId: ZoneId): boolean {
  return trailRaster(zoneId) !== null;
}

/** (x, z) lies on a trail of the zone (its nearest 1 m cell); true everywhere in a zone without a trail map. */
export function onTrail(zoneId: ZoneId, x: number, z: number): boolean {
  const r = trailRaster(zoneId);
  if (r === null) return true;
  const cx = Math.round(x) + r.half;
  const cz = Math.round(z) + r.half;
  if (cx < 0 || cz < 0 || cx >= r.res || cz >= r.res) return false;
  return r.bits[cz * r.res + cx] === 1;
}
