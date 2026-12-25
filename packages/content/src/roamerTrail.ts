/**
 * A trainer's own trail of the season's roamer (SPEC §3.32, `.design/after-the-title.md`). It used to be one encounter in sixteen on one
 * route, and one catch ended it for the whole server. Now everybody with six badges follows their own: three tracks on a route, each
 * pointing at the next, and where they end it waits. Whoever does not catch it there finds its tracks again on another route, and what
 * they did to its health it still carries.
 *
 * Pure: server and client lay the same trail from (player, season, leg). `leg` counts the times it got away.
 */
import { createRng } from '@ewa/core';
import { reachFromSpawn } from './fieldPowers';
import { getHeightfield, getZoneSurface, isWalkable, isWater, playableBounds } from './heightfield';
import { interiorAt } from './interiorIndex';
import { roadDistance } from './plan';
import { LEGENDARY_STATICS } from './data/statics';
import { RAID_HOTSPOTS } from './data/liveops';
import { ROAMERS, ROAM_ZONES } from './data/roamer';
import { ZONES } from './data/zones';
import type { ZoneId } from './types';

export const ROAMER_TRAIL = Object.freeze({
  /** a trail is laid for whoever holds this many badges */
  badges: 6,
  /** tracks before the place where it waits */
  tracks: 3,
  /** read a track, or walk up to it, from this near (m) */
  reachM: 3,
  /** from one track to the next (m), and the first one's distance from the road (m): near enough to be come across */
  stepM: Object.freeze([26, 46] as const),
  roadM: Object.freeze([4, 14] as const),
  /** how much health it gets back at most when it gets away: it keeps the rest of what it lost (hundredths) */
  mends: 15,
  /** beaten to the ground it comes back whole; it never comes back with less than this (hundredths) */
  least: 10,
});

export interface TrailSpot {
  readonly x: number;
  readonly z: number;
  /** the way it went from here (radians, `atan2(dx, dz)`) */
  readonly yaw: number;
}
export interface RoamerTrailPlan {
  readonly zoneId: ZoneId;
  readonly tracks: readonly TrailSpot[];
  readonly lair: TrailSpot;
}

const GATE = new Map(ZONES.map((z) => [z.id as string, z.gate] as const));

/** The route `leg` leads over: every one of the routes this trainer may walk before one comes back, and never the same twice running. */
export function trailZone(playerId: string, season: number, leg: number, badges: readonly string[]): ZoneId {
  const open = ROAM_ZONES.filter((z) => {
    const gate = GATE.get(z) ?? null;
    return gate === null || badges.includes(gate);
  });
  const round = Math.floor(leg / open.length);
  const now = createRng(`roamer:${playerId}:${season}:${round}`).shuffle([...open]);
  // the first of a round is never the last of the one before
  if (round > 0 && now.length > 1 && now[0] === trailZone(playerId, season, round * open.length - 1, badges)) now.push(now.shift()!);
  return now[leg % open.length] as ZoneId;
}

/** Nothing of the zone's own stands within this of a track (m). */
const CLEAR_M = 7;
const EDGE_M = 14;

const memo = new Map<string, RoamerTrailPlan>();

/** The tracks and the lair of `leg` on `zoneId`: open ground the spawn reaches, off the road, clear of what the zone keeps there. */
export function roamerTrail(playerId: string, season: number, leg: number, zoneId: ZoneId): RoamerTrailPlan {
  const key = `${playerId}:${season}:${leg}:${zoneId}`;
  const hit = memo.get(key);
  if (hit !== undefined) return hit;
  const zone = ZONES.find((z) => z.id === zoneId)!;
  const h = getHeightfield(zoneId);
  const reach = reachFromSpawn(zoneId);
  const roads = getZoneSurface(zoneId).plan.roads;
  const b = playableBounds(h);
  const avoid: (readonly [number, number])[] = [
    ...[...zone.npcs, ...zone.trainers, ...zone.items, ...zone.lore, ...zone.warps, ...(zone.obstacles ?? [])].map((p) => [p.x, p.z] as const),
    ...LEGENDARY_STATICS.filter((s) => s.zoneId === zoneId).map((s) => [s.x, s.z] as const),
    ...RAID_HOTSPOTS.filter((r) => r.zoneId === zoneId).map((r) => [r.x, r.z] as const),
  ];
  const free = (x: number, z: number, clearM: number): boolean => {
    if (x < b.minX + EDGE_M || x > b.maxX - EDGE_M || z < b.minZ + EDGE_M || z > b.maxZ - EDGE_M) return false;
    // room to stand round it, all of it ground the road leads to
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
      const px = x + i * 0.75; const pz = z + j * 0.75;
      if (!isWalkable(h, px, pz) || isWater(h, px, pz)) return false;
      if (reach[Math.round((pz - h.originZ) / h.step) * h.res + Math.round((px - h.originX) / h.step)] !== 1) return false;
    }
    if (interiorAt(zoneId, x, z) !== null) return false;
    return avoid.every(([ax, az]) => Math.hypot(ax - x, az - z) >= clearM);
  };
  /** Ground nobody walks on, in metres, straight from one to the other: a cliff between two tracks made thirty metres ninety on foot. */
  const shut = (ax: number, az: number, bx: number, bz: number): number => {
    const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.5);
    let k = 0;
    for (let i = 1; i < n; i++) if (!isWalkable(h, ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n)) k++;
    return k * 0.5;
  };
  const rng = createRng(`trail:${key}`);
  const between = (lo: number, hi: number): number => lo + rng.next() * (hi - lo);
  const pick = (from: { readonly x: number; readonly z: number } | null, taken: readonly { readonly x: number; readonly z: number }[]): { x: number; z: number } => {
    // the wishes loosen one by one: a narrow route still has its trail
    for (let loose = 0; loose < 6; loose++) {
      const [lo, hi] = [ROAMER_TRAIL.stepM[0] * (1 - loose * 0.12), ROAMER_TRAIL.stepM[1] * (1 + loose * 0.3)];
      for (let n = 0; n < 160; n++) {
        const a = rng.next() * Math.PI * 2;
        const d = between(lo, hi);
        const x = from === null ? between(b.minX + EDGE_M, b.maxX - EDGE_M) : from.x + Math.sin(a) * d;
        const z = from === null ? between(b.minZ + EDGE_M, b.maxZ - EDGE_M) : from.z + Math.cos(a) * d;
        const off = roadDistance(roads, x, z);
        if (from === null ? off < ROAMER_TRAIL.roadM[0] || off > ROAMER_TRAIL.roadM[1] * (1 + loose) : off < 5 - loose) continue;
        if (taken.some((t) => Math.hypot(t.x - x, t.z - z) < lo * 0.8)) continue;
        if (from !== null && shut(from.x, from.z, x, z) > Math.max(0, loose - 2) * 1.5) continue;
        if (free(x, z, CLEAR_M - loose)) return { x, z };
      }
    }
    return from ?? { x: zone.spawn.x, z: zone.spawn.z };
  };
  const pts: { x: number; z: number }[] = [];
  for (let i = 0; i <= ROAMER_TRAIL.tracks; i++) pts.push(pick(pts[i - 1] ?? null, pts));
  const toward = (i: number): number => { const p = pts[i]!; const q = pts[i + 1]!; return Math.atan2(q.x - p.x, q.z - p.z); };
  const spots = pts.map((p, i): TrailSpot => ({ ...p, yaw: i < ROAMER_TRAIL.tracks ? toward(i) : toward(i - 1) + Math.PI }));
  const out: RoamerTrailPlan = { zoneId, tracks: spots.slice(0, ROAMER_TRAIL.tracks), lair: spots[ROAMER_TRAIL.tracks]! };
  if (memo.size > 400) memo.clear();
  memo.set(key, out);
  return out;
}

/** What the roamer has left when it is met again, after a fight that left it `left` (0..100) of its health. */
export function trailMends(left: number): number {
  return left <= 0 ? 100 : Math.min(100, Math.max(ROAMER_TRAIL.least, Math.round(left)) + ROAMER_TRAIL.mends);
}

const WINDS = ['south', 'south-east', 'east', 'north-east', 'north', 'north-west', 'west', 'south-west'] as const;
/** The way `yaw` points on the map (north is up). */
export function windOf(yaw: number): string {
  return WINDS[((Math.round(yaw / (Math.PI / 4)) % 8) + 8) % 8]!;
}

/** What stands beside each track, what is felt before it, and what the town crier has heard. One set a roamer. */
export interface RoamerTale {
  readonly tracks: readonly [string, string, string];
  readonly near: string;
  readonly rumour: (route: string) => string;
}
export const ROAMER_TALES: Readonly<Record<string, RoamerTale>> = Object.freeze({
  raikitsune: {
    tracks: [
      'Nine burnt lines in the grass, side by side, as if somebody had pulled a hot comb through it.',
      'Paw prints, small for what made them. The sand in the bottom of each has turned to glass.',
      'Here the prints stop being in a hurry. It sat down, and it looked back.',
    ],
    near: 'Your hair is standing up. Nine tails turn round, and then the rest of it does.',
    rumour: (r) => `Every lamp on ${r} went out last night and came back blue. The lamp-man wants a word with whatever it was.`,
  },
  sunjaw: {
    tracks: [
      'Four toes, deep, and a heel you could sit in. The mud round it has baked to brick.',
      'It stood still here and stamped. The ground is cracked in a star, nine steps across.',
      'You can hear it from here. It is laughing at something.',
    ],
    near: 'It stops laughing when it sees you. Then it starts again, louder.',
    rumour: (r) => `A carter on ${r} heard somebody laugh behind him, looked round, and drove eleven miles without stopping for his hat.`,
  },
  hyoryu: {
    tracks: [
      'A petal as long as your hand. It is ice, and it is not melting.',
      'The grass lies flat in half a circle, white at the edge. Something big turned round here on one wing.',
      'You can see your breath. Two steps back, you cannot.',
    ],
    near: 'The air stands still. A flower of ice opens over its shoulder, and it looks down at you past it.',
    rumour: (r) => `There was frost on ${r} this morning, on one side of the road. Somebody picked a flower there and it cut her.`,
  },
});
for (const r of ROAMERS) if (ROAMER_TALES[r] === undefined) throw new RangeError(`roamer '${r}' has no tale`);
