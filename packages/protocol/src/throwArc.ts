/**
 * Ewa Utopia's aimed throw (SPEC §30.3.10): the orb's flight, shared by the client's aim preview and the server's
 * judgement. The trainer aims with a heading (`yaw`, the movement convention: forward = (sin yaw, cos yaw)) and a
 * `pitch` (radians above level); the orb leaves the hand at a fixed speed and falls under gravity. `orbHit` walks the
 * arc in fixed steps and returns the first roamer whose body it passes (a capsule on the ground, its radius from the
 * species' height plus a small aim assist), else where it meets the ground, else where its time runs out.
 *
 * Pure and allocation-light: one result object per call; `orbAt` writes into a caller's vector.
 */

export const ORB_ARC = Object.freeze({
  /** launch speed (m/s) */
  speed: 19,
  /** gravity (m/s^2): a game arc, a little floatier than the world's */
  gravity: 14,
  /** the hand above the trainer's feet (m) */
  handM: 1.4,
  /** pitch limits (rad) */
  minPitch: -0.25,
  maxPitch: 1.05,
  /** the pitch the aim starts at */
  startPitch: 0.32,
  /** the arc's sample step (s) */
  stepS: 1 / 60,
  /** the orb gives up after this long in the air (s) */
  maxS: 2.4,
  /** the aim assist added to a body's radius (m) */
  assistM: 0.55,
  /** the flight must start within this of the trainer's server position (m) */
  fromSlackM: 1.5,
});

/** A creature the orb can strike: its feet at (x, y, z), a capsule of `r` x `h`. */
export interface OrbTarget {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly r: number;
  readonly h: number;
}

/** Where an orb's flight ended. */
export interface OrbHit {
  readonly kind: 'creature' | 'ground' | 'air';
  /** the struck creature ('' unless `kind` is creature) */
  readonly id: string;
  /** seconds in the air */
  readonly t: number;
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/** A creature's body for the throw from its species height (m): a fat capsule, generous for the small. */
export function orbBody(heightM: number): { readonly r: number; readonly h: number } {
  const hm = Number.isFinite(heightM) && heightM > 0 ? heightM : 1;
  return { r: Math.min(1.6, Math.max(0.45, 0.3 + hm * 0.35)), h: Math.min(4, Math.max(0.7, hm * 1.05)) };
}

export function clampPitch(p: number): number {
  return Math.min(ORB_ARC.maxPitch, Math.max(ORB_ARC.minPitch, p));
}

/** The orb's place `t` seconds after it left a hand at `from` (the hand's height included in `from.y`). */
export function orbAt(from: { readonly x: number; readonly y: number; readonly z: number }, yaw: number, pitch: number, t: number, out: { x: number; y: number; z: number }): void {
  const p = clampPitch(pitch);
  const h = Math.cos(p) * ORB_ARC.speed;
  out.x = from.x + Math.sin(yaw) * h * t;
  out.z = from.z + Math.cos(yaw) * h * t;
  out.y = from.y + Math.sin(p) * ORB_ARC.speed * t - 0.5 * ORB_ARC.gravity * t * t;
}

/**
 * Walks the arc from `from` (the hand) and returns the first thing it meets. `ground(x, z)` is the surface height;
 * targets are tested as vertical capsules (feet to `h`), each widened by the aim assist.
 */
export function orbHit(
  from: { readonly x: number; readonly y: number; readonly z: number },
  yaw: number,
  pitch: number,
  targets: readonly OrbTarget[],
  ground: (x: number, z: number) => number,
): OrbHit {
  const pos = { x: from.x, y: from.y, z: from.z };
  const n = Math.ceil(ORB_ARC.maxS / ORB_ARC.stepS);
  for (let k = 1; k <= n; k++) {
    const t = k * ORB_ARC.stepS;
    orbAt(from, yaw, pitch, t, pos);
    let best: OrbTarget | null = null; let bestD = Infinity;
    for (const tg of targets) {
      const rr = tg.r + ORB_ARC.assistM;
      const dx = pos.x - tg.x; const dz = pos.z - tg.z;
      const flat = Math.hypot(dx, dz);
      if (flat > rr) continue;
      const below = tg.y - pos.y; const above = pos.y - (tg.y + tg.h);
      const dy = below > 0 ? below : above > 0 ? above : 0;
      const d = Math.hypot(flat, dy);
      if (d <= rr && d < bestD) { bestD = d; best = tg; }
    }
    if (best !== null) return { kind: 'creature', id: best.id, t, x: pos.x, y: pos.y, z: pos.z };
    const g = ground(pos.x, pos.z);
    if (pos.y <= g) return { kind: 'ground', id: '', t, x: pos.x, y: g, z: pos.z };
  }
  return { kind: 'air', id: '', t: ORB_ARC.maxS, x: pos.x, y: pos.y, z: pos.z };
}

/**
 * The catch sequence's beats (ms), shared so the server holds a struck roamer exactly as long as everyone's client
 * plays it: the flight, the pull into the orb, the drop and bounce, one beat a shake, then the end (the star burst or
 * the break out).
 */
export const CATCH_BEATS = Object.freeze({
  pullMs: 750,
  dropMs: 650,
  shakeMs: 850,
  endMs: 1100,
});

/** How long a struck roamer is held from the throw (ms): `flightS` in the air, `shakes` wobbles (0..3 shown). */
export function catchSequenceMs(flightS: number, shakes: number): number {
  const shown = Math.min(3, Math.max(0, Math.floor(shakes)));
  return Math.round(flightS * 1000) + CATCH_BEATS.pullMs + CATCH_BEATS.dropMs + shown * CATCH_BEATS.shakeMs + CATCH_BEATS.endMs;
}
