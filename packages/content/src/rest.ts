/**
 * Where a trainer comes to when the whole team is out (SPEC §3.30). It never costs anything and there is always a place:
 *
 * - in a town with a healer: right where they stand. A town heals its guests from anywhere (POST /heal has no range), so
 *   nobody walks back through a hall to try a leader again;
 * - in Ewa Utopia: the nearest camp they have found;
 * - everywhere else: the healer of the nearest town they have stood in and may enter, at the counter, or on the plaza of
 *   a town without a healer's house (Stormrook, Marrowdig, Skyrend).
 *
 * `restWhere` names the place (the client's button); `restLanding` is the spot there, which lays the zone out (the server).
 */
import { arrivalPoint } from './arrival';
import { getHeightfield, isWalkable, nearestWalkable } from './heightfield';
import { interiorAt, interiorNpcs } from './interiorIndex';
import { visitedFlag } from './flags';
import type { ZoneId } from './types';
import { UTOPIA_CAMPS, utopiaCampFlag } from './data/utopiaTravel';
import { ZONES } from './data/zones';

export interface RestWhere {
  /** `here`: healed on the spot */
  readonly at: 'here' | 'town' | 'camp';
  readonly zoneId: ZoneId;
  /** the town, or the camp */
  readonly name: string;
  readonly camp: string | null;
}

/** The healer's customer stands this far in front of them. */
export const REST_STAND_M = 2.5;

const BY_ID = new Map(ZONES.map((z) => [z.id, z] as const));

/** Crossings from `from` over the map's links, whatever they are gated by. */
function crossings(from: ZoneId): ReadonlyMap<ZoneId, number> {
  const out = new Map<ZoneId, number>([[from, 0]]);
  const queue: ZoneId[] = [from];
  for (let i = 0; i < queue.length; i++) {
    const at = queue[i]!;
    for (const dir of ['n', 'e', 's', 'w'] as const) {
      const to = BY_ID.get(at)!.links[dir];
      if (to === undefined || out.has(to) || !BY_ID.has(to)) continue;
      out.set(to, out.get(at)! + 1);
      queue.push(to);
    }
  }
  return out;
}

/** Null outside the world's own zones (a dream, a den): their runs heal by their own rules. */
export function restWhere(from: ZoneId, at: { readonly x: number; readonly z: number }, flags: ReadonlySet<string>, badges: readonly string[]): RestWhere | null {
  const here = BY_ID.get(from);
  if (here === undefined) return null;
  if (here.healer) return { at: 'here', zoneId: from, name: here.name, camp: null };
  if (here.kind === 'wild') {
    const far = (c: (typeof UTOPIA_CAMPS)[number]): number => Math.hypot(c.land.x - at.x, c.land.z - at.z);
    const found = UTOPIA_CAMPS.filter((c) => flags.has(utopiaCampFlag(c.id))).sort((a, b) => far(a) - far(b))[0];
    if (found !== undefined) return { at: 'camp', zoneId: from, name: found.name, camp: found.id };
  }
  const hops = crossings(from);
  const away = (id: ZoneId): number => hops.get(id) ?? Infinity;
  // everybody has stood in Mirevale: the account began there
  let best: ZoneId = 'mirevale';
  for (const z of ZONES) {
    if (z.kind !== 'town' || !z.healer || !flags.has(visitedFlag(z.id)) || (z.gate !== null && !badges.includes(z.gate))) continue;
    if (away(z.id) < away(best)) best = z.id;
  }
  return { at: 'town', zoneId: best, name: BY_ID.get(best)!.name, camp: null };
}

/** The healer who stands in this town's healer's house, or null (a town that heals from the party panel). */
export function restHealer(zoneId: ZoneId): { readonly id: string; readonly name: string; readonly x: number; readonly z: number } | null {
  return interiorNpcs(zoneId).find((n) => n.role === 'nurse' && interiorAt(zoneId, n.x, n.z)?.def.id === `${zoneId}.healer`) ?? null;
}

/** Where they open their eyes: before the healer's counter, on the plaza, or by the camp's fire. Not for `here`. */
export function restLanding(w: RestWhere): { readonly x: number; readonly z: number; readonly angle: number } {
  const camp = w.camp === null ? undefined : UTOPIA_CAMPS.find((c) => c.id === w.camp);
  if (camp !== undefined) return camp.land;
  const nurse = restHealer(w.zoneId);
  if (nurse !== null) {
    const h = getHeightfield(w.zoneId);
    const z = nurse.z + REST_STAND_M;
    const p = isWalkable(h, nurse.x, z) ? ([nurse.x, z] as const) : nearestWalkable(h, nurse.x, z, 4);
    if (p !== null && interiorAt(w.zoneId, p[0], p[1])?.def.id === `${w.zoneId}.healer`) return { x: p[0], z: p[1], angle: Math.atan2(nurse.x - p[0], nurse.z - p[1]) };
  }
  return arrivalPoint(w.zoneId);
}
