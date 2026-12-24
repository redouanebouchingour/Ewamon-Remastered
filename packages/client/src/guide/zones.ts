/** Which way the zones hang together: crossings between two zones, and the first link to take. And which have grass worth a walk. */
import { STORY, allZones, beatDoneFlag, beatEligible, zone as zoneDef } from '@ewa/content';
import type { LinkDir, StoryBeat, ZoneId } from '@ewa/content';
import { HABITAT_ZONES, zoneRoster } from '../data/dexInfo';

/** Zones where something steps out of the grass on land: a town with tall grass but only fishing spots is not one. */
export const GRASS_ZONES: readonly ZoneId[] = HABITAT_ZONES.filter((z) => zoneDef(z).kind !== 'wild' && zoneRoster(z).some((r) => r.habitat.land));

export const openTo = (zoneId: ZoneId, badges: readonly string[]): boolean => {
  const gate = zoneDef(zoneId).gate;
  return gate === null || badges.includes(gate);
};

/** from -> (zone -> the first link out of `from` on the shortest way there, and how many crossings it is) */
const memo = new Map<ZoneId, ReadonlyMap<ZoneId, { readonly dir: LinkDir; readonly hops: number }>>();

function waysFrom(from: ZoneId): ReadonlyMap<ZoneId, { readonly dir: LinkDir; readonly hops: number }> {
  const hit = memo.get(from);
  if (hit !== undefined) return hit;
  const out = new Map<ZoneId, { dir: LinkDir; hops: number }>();
  const queue: ZoneId[] = [];
  const known = new Set<string>(allZones().map((z) => z.id));
  const links = (id: ZoneId): [LinkDir, ZoneId][] => (Object.entries(zoneDef(id).links) as [LinkDir, ZoneId][]).filter(([, to]) => known.has(to));
  if (known.has(from)) {
    for (const [dir, to] of links(from)) {
      if (to === from || out.has(to)) continue;
      out.set(to, { dir, hops: 1 });
      queue.push(to);
    }
  }
  for (let i = 0; i < queue.length; i++) {
    const at = queue[i]!;
    const w = out.get(at)!;
    for (const [, to] of links(at)) {
      if (to === from || out.has(to)) continue;
      out.set(to, { dir: w.dir, hops: w.hops + 1 });
      queue.push(to);
    }
  }
  memo.set(from, out);
  return out;
}

export function hopsBetween(from: ZoneId, to: ZoneId): number | null {
  return from === to ? 0 : (waysFrom(from).get(to)?.hops ?? null);
}

/** The link to leave `from` by, and the zone behind it. */
export function wayTo(from: ZoneId, to: ZoneId): { readonly dir: LinkDir; readonly next: ZoneId; readonly hops: number } | null {
  const w = waysFrom(from).get(to);
  return w === undefined ? null : { ...w, next: zoneDef(from).links[w.dir] as ZoneId };
}

/**
 * The story's next scene. Several are often open at once (Maren in Saltmourn and Sable on the marsh behind it): the nearest by crossings
 * goes first, so nobody is sent past the person standing next to them and back again; of two as near, the story's own order.
 */
export function nearestBeat(from: ZoneId | null, flags: ReadonlySet<string>): StoryBeat | null {
  let best: StoryBeat | null = null;
  let bestN = Infinity;
  for (const b of STORY) {
    if (flags.has(beatDoneFlag(b.id)) || !beatEligible(b, flags)) continue;
    const n = from === null ? 0 : (hopsBetween(from, b.zoneId) ?? 1e6);
    if (n < bestN) {
      best = b;
      bestN = n;
    }
  }
  return best;
}
