/** Which way the zones hang together: crossings between two zones, and the first link to take. And which have grass worth a walk. */
import { STORY, allZones, beatDoneFlag, beatEligible, zone as zoneDef } from '@ewa/content';
import type { LinkDir, StoryBeat, ZoneId } from '@ewa/content';
import { HABITAT_ZONES, zoneRoster } from '../data/dexInfo';

/** Zones where something steps out of the grass on land: a town with tall grass but only fishing spots is not one. */
export const GRASS_ZONES: readonly ZoneId[] = HABITAT_ZONES.filter((z) => zoneDef(z).kind !== 'wild' && zoneRoster(z).some((r) => r.habitat.land));
/** The same without the Rift, where the story's last page is played: before the title nobody is sent down there to grow. */
export const STORY_GRASS: readonly ZoneId[] = GRASS_ZONES.filter((z) => z !== 'the_rift');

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

/** Whether somebody sells here (a town's shop or stall opens from anywhere in the town). */
export const hasShop = (zoneId: string | null): boolean => allZones().some((z) => z.id === zoneId && z.shop !== null);

/** The nearest town that sells and lets this player in, by crossings on foot; null when no road leads to one (a dream, a den). */
export function nearestShop(from: string | null, badges: readonly string[]): { readonly zoneId: ZoneId; readonly hops: number } | null {
  let best: { zoneId: ZoneId; hops: number } | null = null;
  if (from === null) return best;
  for (const z of allZones()) {
    if (z.shop === null || !openTo(z.id, badges)) continue;
    const hops = hopsBetween(from as ZoneId, z.id);
    if (hops !== null && hops < (best?.hops ?? Infinity)) best = { zoneId: z.id, hops };
  }
  return best;
}

/** Crossings with fast travel: on foot, or from any town this player has stood in (picking one on the map counts as a crossing). */
export function travelHops(from: ZoneId, to: ZoneId, visited: ReadonlySet<string>): number | null {
  const walk = hopsBetween(from, to);
  const jump = jumpTo(from, to, visited);
  return jump === null ? walk : jump.hops;
}

/** The town to travel to on the way to `to`, when that saves at least `JUMP_SAVES` crossings; null when walking is as good. */
export const JUMP_SAVES = 3;
export function jumpTo(from: ZoneId, to: ZoneId, visited: ReadonlySet<string>): { readonly town: ZoneId; readonly hops: number } | null {
  const walk = hopsBetween(from, to) ?? Infinity;
  let best: { town: ZoneId; hops: number } | null = null;
  for (const z of allZones()) {
    if (z.kind !== 'town' || z.id === from || !visited.has(z.id)) continue;
    const n = hopsBetween(z.id, to);
    if (n !== null && 1 + n < (best?.hops ?? Infinity)) best = { town: z.id, hops: 1 + n };
  }
  return best !== null && walk - best.hops >= JUMP_SAVES ? best : null;
}

/**
 * Scenes that lose their meaning after a later one. Wynn on Mire Route ends with "then go to the Spire, she's early", but from the capital the
 * Spire is one step away and Mire Route sixteen: by distance alone everybody heard it after the Spire, on the way from the league hall.
 */
const FIRST: Readonly<Record<string, string>> = { spire_withdrawal: 'restore_the_grove' };

/**
 * The story's next scene. Several are often open at once (Maren in Saltmourn and Sable on the marsh behind it): the nearest by crossings
 * goes first, so nobody is sent past the person standing next to them and back again; of two as near, the story's own order.
 */
export function nearestBeat(from: ZoneId | null, flags: ReadonlySet<string>): StoryBeat | null {
  let best: StoryBeat | null = null;
  let bestN = Infinity;
  const open = STORY.filter((b) => !flags.has(beatDoneFlag(b.id)) && beatEligible(b, flags));
  for (const b of open) {
    if (open.some((x) => x.id === FIRST[b.id])) continue;
    const n = from === null ? 0 : (hopsBetween(from, b.zoneId) ?? 1e6);
    if (n < bestN) {
      best = b;
      bestN = n;
    }
  }
  return best;
}
