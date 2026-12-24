/**
 * The guide's answer to "and where?": from the place an objective happens to the next thing to walk to (the hall's door,
 * the road out, the person), and the way there over the ground the game really lets you walk on. A straight arrow points
 * through cliffs and houses; `PathField` is one flood over the zone's heightfield from the target, so the way round is
 * known from anywhere in it for free.
 */
import { getHeightfield, interiorAt, interiorWarps } from '@ewa/content';
import type { Heightfield, RectSolid, ZoneId } from '@ewa/content';
import { minimapIcons } from '../world/minimapDraw';
import { zoneName } from '../data/content';
import type { Place } from './objective';
import { wayTo } from './zones';

/** The next thing to walk to. */
export interface Leg {
  readonly x: number;
  readonly z: number;
  /** what it is: "Sable", "Verdant Gym", "Mire Route" */
  readonly label: string;
  /** more crossings after this one (0 = the goal is in this zone) */
  readonly hopsLeft: number;
  /** the goal itself, not a door or a road on the way */
  readonly last: boolean;
}

/** From (x, z) in `zoneId` toward `place`. null: already there, or nothing to point at. */
export function legTo(place: Place, zoneId: ZoneId, x: number, z: number): Leg | null {
  const inside = interiorAt(zoneId, x, z);
  const sameZone = place.zoneId === zoneId;
  if (inside !== null && !(sameZone && place.interior === inside.def.id)) {
    const out = interiorWarps(zoneId).find((w) => w.id === `${inside.def.id}.out`);
    if (out !== undefined) return { x: out.x, z: out.z, label: 'Way out', hopsLeft: sameZone ? 0 : (wayTo(zoneId, place.zoneId)?.hops ?? 0), last: false };
  }
  if (!sameZone) {
    const way = wayTo(zoneId, place.zoneId);
    if (way === null) return null;
    const exit = minimapIcons(zoneId).find((i) => i.kind === 'exit' && i.dir === way.dir);
    return exit === undefined ? null : { x: exit.x, z: exit.z, label: zoneName(way.next), hopsLeft: way.hops, last: false };
  }
  if (place.interior !== null && inside === null) {
    const door = interiorWarps(zoneId).find((w) => w.id === `${place.interior}.in`);
    if (door !== undefined) return { x: door.x, z: door.z, label: door.label.replace(/^Enter /, ''), hopsLeft: 0, last: false };
  }
  return place.x === null || place.z === null ? null : { x: place.x, z: place.z, label: place.label, hopsLeft: 0, last: true };
}

const STRAIGHT = 10;
const DIAGONAL = 14;
const NEVER = 0x7fffffff;
/** How far round a target nobody can stand on (a counter, a person) the flood starts. */
const SEED_M = 3.5;
/** How far ahead on the way the arrow looks: long enough to be calm, short enough to turn before a wall. */
export const LOOK_AHEAD_M = 9;

const insideRect = (r: RectSolid, x: number, z: number): boolean => {
  const dx = x - r.x;
  const dz = z - r.z;
  const c = Math.cos(r.yaw);
  const s = Math.sin(r.yaw);
  return Math.abs(c * dx - s * dz) < r.hw && Math.abs(s * dx + c * dz) < r.hd;
};

/** Walking distance to one target from every sample of a zone (tenths of a sample step). */
export class PathField {
  private readonly cost: Int32Array;
  private readonly h: Heightfield;

  constructor(zoneId: ZoneId, readonly x: number, readonly z: number, gates: readonly RectSolid[] = []) {
    const h = getHeightfield(zoneId);
    this.h = h;
    const n = h.res * h.res;
    const cost = new Int32Array(n).fill(NEVER);
    this.cost = cost;
    const open = Uint8Array.from(h.walkable);
    for (const g of gates) {
      const r = Math.hypot(g.hw, g.hd);
      const [c0, c1] = [Math.max(0, Math.floor((g.x - r - h.originX) / h.step)), Math.min(h.res - 1, Math.ceil((g.x + r - h.originX) / h.step))];
      const [r0, r1] = [Math.max(0, Math.floor((g.z - r - h.originZ) / h.step)), Math.min(h.res - 1, Math.ceil((g.z + r - h.originZ) / h.step))];
      for (let row = r0; row <= r1; row++) for (let col = c0; col <= c1; col++) if (insideRect(g, h.originX + col * h.step, h.originZ + row * h.step)) open[row * h.res + col] = 0;
    }
    // Dial's buckets: the edge costs are 10 and 14, so 15 rings hold the whole frontier
    const ring: number[][] = Array.from({ length: DIAGONAL + 1 }, () => []);
    let waiting = 0;
    const put = (i: number, c: number): void => {
      if (c >= cost[i]!) return;
      cost[i] = c;
      ring[c % ring.length]!.push(i);
      waiting++;
    };
    this.around(x, z, SEED_M, (i, d) => {
      if (open[i] === 1) put(i, Math.round((d / h.step) * STRAIGHT));
    });
    // a seed further out than one turn of the rings waits in its ring for its own turn (`later`)
    const step = [-h.res - 1, -h.res, -h.res + 1, -1, 1, h.res - 1, h.res, h.res + 1];
    for (let c = 0; waiting > 0; c++) {
      const bucket = ring[c % ring.length]!;
      const later: number[] = [];
      while (bucket.length > 0) {
        const i = bucket.pop()!;
        waiting--;
        if (cost[i]! < c) continue; // reached more cheaply since
        if (cost[i]! > c) {
          later.push(i);
          continue;
        }
        const col = i % h.res;
        for (let k = 0; k < 8; k++) {
          const j = i + step[k]!;
          if (j < 0 || j >= n || open[j] !== 1 || Math.abs((j % h.res) - col) > 1) continue;
          const diagonal = k === 0 || k === 2 || k === 5 || k === 7;
          // never cut a corner: both sides of a diagonal are ground too
          if (diagonal && (open[i + (k < 4 ? -h.res : h.res)] !== 1 || open[i + (k === 0 || k === 5 ? -1 : 1)] !== 1)) continue;
          put(j, c + (diagonal ? DIAGONAL : STRAIGHT));
        }
      }
      for (const i of later) {
        bucket.push(i);
        waiting++;
      }
    }
  }

  private around(x: number, z: number, r: number, each: (i: number, d: number) => void): void {
    const h = this.h;
    const col = Math.round((x - h.originX) / h.step);
    const row = Math.round((z - h.originZ) / h.step);
    const k = Math.ceil(r / h.step);
    for (let rr = Math.max(0, row - k); rr <= Math.min(h.res - 1, row + k); rr++) {
      for (let cc = Math.max(0, col - k); cc <= Math.min(h.res - 1, col + k); cc++) {
        const d = Math.hypot(h.originX + cc * h.step - x, h.originZ + rr * h.step - z);
        if (d <= r) each(rr * h.res + cc, d);
      }
    }
  }

  /** The cheapest sample near (x, z), or -1 when no way leads here (a closed gate, an island). */
  private nearest(x: number, z: number): number {
    let best = -1;
    this.around(x, z, 1.5, (i) => {
      if (this.cost[i]! !== NEVER && (best < 0 || this.cost[i]! < this.cost[best]!)) best = i;
    });
    return best;
  }

  /** Metres on foot, or null when no way leads there. */
  distance(x: number, z: number): number | null {
    const i = this.nearest(x, z);
    return i < 0 ? null : (this.cost[i]! / STRAIGHT) * this.h.step;
  }

  /** Metres on foot to somewhere within `r` of (x, z), or null: a person behind a counter, a rune in a corner. */
  near(x: number, z: number, r: number): number | null {
    let best = NEVER;
    this.around(x, z, r, (i) => {
      if (this.cost[i]! < best) best = this.cost[i]!;
    });
    return best === NEVER ? null : (best / STRAIGHT) * this.h.step;
  }

  /** The way from (x, z): points `every` metres apart, `max` at most, the target last when it is that close. */
  way(x: number, z: number, every: number, max: number): readonly (readonly [number, number])[] {
    const h = this.h;
    const out: [number, number][] = [];
    let i = this.nearest(x, z);
    if (i < 0) return out;
    let since = 0;
    while (out.length < max) {
      let next = i;
      const col = i % h.res;
      for (const d of [-h.res - 1, -h.res, -h.res + 1, -1, 1, h.res - 1, h.res, h.res + 1]) {
        const j = i + d;
        if (j < 0 || j >= this.cost.length || Math.abs((j % h.res) - col) > 1) continue;
        if (this.cost[j]! < this.cost[next]!) next = j;
      }
      if (next === i) {
        out.push([this.x, this.z]);
        break;
      }
      since += ((this.cost[i]! - this.cost[next]!) / STRAIGHT) * h.step;
      i = next;
      if (since >= every) {
        since = 0;
        out.push([h.originX + (i % h.res) * h.step, h.originZ + Math.floor(i / h.res) * h.step]);
      }
    }
    return out;
  }
}
