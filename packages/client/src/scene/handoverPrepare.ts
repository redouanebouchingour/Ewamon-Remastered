/**
 * Which linked zone to prepare off-scene before a crossing (render `prepareZone`, SPEC §20.10.3 "Handover prepare").
 *
 * The prepare (build + compile of the destination) takes 3 to 4 s on the dev iGPU. With a fixed 48 m trigger a bike
 * (10.5 m/s) reached the edge in 4.6 s, often before the prepare was done: the crossing then finished the build
 * synchronously (a short hitch). The trigger is therefore by time as well as by distance: a link is prepared when the
 * player stands within `PREPARE_EDGE_M` of its edge line, or would reach that line within `PREPARE_LEAD_S` at the speed
 * they are closing on it. A walker keeps the old 48 m; a runner prepares 63 m out, a rider 94 m out.
 *
 * Distances are to the edge LINE (the handover triggers anywhere along a linked edge, `HANDOVER_INSET` inside it), not to
 * the edge's midpoint as before, so a crossing far from the middle of a long route edge is prepared as early as one on
 * the road.
 */
import type { ZoneDef } from '@ewa/content';

type Dir = 'n' | 'e' | 's' | 'w';

/** Prepared within this distance (m) of a linked edge line, whatever the speed. */
export const PREPARE_EDGE_M = 48;
/** … or when the player would reach the edge line within this many seconds at their closing speed. */
export const PREPARE_LEAD_S = 9;
/** Closing speeds below this (m/s) count as standing still (no time-based trigger). */
export const PREPARE_MIN_CLOSING = 0.5;

/** The distance (m) a link is prepared at for a player closing on its edge at `speed` m/s. */
export function prepareLeadM(speed: number): number {
  return Math.max(PREPARE_EDGE_M, speed * PREPARE_LEAD_S);
}

export interface PrepareCandidate {
  readonly dir: Dir;
  readonly to: string;
  /** perpendicular distance (m) from the player to the edge line (negative past it) */
  readonly distance: number;
  /** seconds to the edge line at the current closing speed (Infinity when not closing on it) */
  readonly eta: number;
}

const OUTWARD: Readonly<Record<Dir, readonly [number, number]>> = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };

/**
 * The linked edges that qualify for a prepare, best first (soonest reached, then nearest). `half` is half the zone's
 * interior size (render `INTERIOR_SIZE[layout] / 2`: the edge lines sit at ±half); `vx`, `vz` the player's velocity (m/s).
 */
export function prepareCandidates(links: ZoneDef['links'], half: number, x: number, z: number, vx: number, vz: number): PrepareCandidate[] {
  const out: PrepareCandidate[] = [];
  for (const dir of ['n', 'e', 's', 'w'] as const) {
    const to = links[dir];
    if (to === undefined) continue;
    const [ox, oz] = OUTWARD[dir];
    const distance = half - (x * ox + z * oz);
    const closing = vx * ox + vz * oz;
    const eta = closing >= PREPARE_MIN_CLOSING ? Math.max(0, distance) / closing : Number.POSITIVE_INFINITY;
    if (distance <= PREPARE_EDGE_M || eta <= PREPARE_LEAD_S) out.push({ dir, to, distance, eta });
  }
  return out.sort((a, b) => a.eta - b.eta || a.distance - b.distance);
}

/**
 * The link to prepare now, or null to keep what is prepared. `current` is the zone prepared already (one at a time):
 * it is kept while it still qualifies, unless the player is closing on another edge and not on its own (a turn at a
 * corner), so walking along a corner never drops and rebuilds a prepare.
 */
export function pickPrepare(cands: readonly PrepareCandidate[], current: string | null): PrepareCandidate | null {
  const best = cands[0];
  if (best === undefined) return null;
  const mine = current === null ? undefined : cands.find((c) => c.to === current);
  if (mine === undefined) return best.to === current ? null : best;
  if (mine.eta === Number.POSITIVE_INFINITY && best.eta < Number.POSITIVE_INFINITY) return best;
  return null;
}
