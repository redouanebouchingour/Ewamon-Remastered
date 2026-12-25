/**
 * How a town is first seen: the yaw the low camera starts at when a player appears in it (a new account's first step, a join,
 * fast travel, the escape rope), before they have turned it themselves.
 *
 * A layer of its own, like interiors: nothing here reaches the layout's random numbers, the heightfield or the arrival point,
 * so a view can be turned without moving a stone. Each view belongs to a spot (`arrivalPoint`, or where the opening lets go);
 * a player who appears anywhere else keeps the camera's own diagonal.
 */
import type { ZoneId } from '../types';

export interface ArrivalView {
  readonly x: number;
  readonly z: number;
  /** Degrees, the camera rig's convention: it stands at (sin yaw, cos yaw) from the trainer and looks back at them (0 = looking north, −z). */
  readonly yawDeg: number;
  /** How far the camera looks down (degrees, negative; its own is -15): a town with a landmark is seen from lower, so its head is in the picture. */
  readonly pitchDeg?: number;
}

/** A player within this far (m) of a view's spot appears at it. */
export const ARRIVAL_VIEW_M = 3;

/**
 * The views, looked at one by one from behind the trainer. Most towns are seen across their square, straight past the
 * trainer as they face it (30° at the plaza's south-east, 0° due south).
 */
export const ARRIVAL_VIEWS: Readonly<Partial<Record<ZoneId, readonly ArrivalView[]>>> = Object.freeze({
  mirevale: [
    { x: 0, z: 6, yawDeg: 75 },
    { x: 3.01, z: -10.54, yawDeg: 20 },
  ],
  cinderhold: [{ x: 5.5, z: 9.5, yawDeg: 30, pitchDeg: -8 }],
  saltmourn: [{ x: 5.5, z: 9.5, yawDeg: 30, pitchDeg: -8 }],
  stormrook: [{ x: 0, z: 11, yawDeg: 0, pitchDeg: -8 }],
  marrowdig: [{ x: 0, z: 11, yawDeg: 0, pitchDeg: -8 }],
  vesperveil: [{ x: 5.5, z: 9.5, yawDeg: 30, pitchDeg: -8 }],
  forgewall: [{ x: 5.5, z: 9.5, yawDeg: 30, pitchDeg: -8 }],
  skyrend: [{ x: 5.5, z: 9.5, yawDeg: 30, pitchDeg: -8 }],
  solenne: [{ x: 5.5, z: 9.5, yawDeg: 30, pitchDeg: -8 }],
});

/** The view for a player who appears at (x, z) in `zoneId`; null = the camera keeps its own. */
export function arrivalViewAt(zoneId: ZoneId, x: number, z: number): ArrivalView | null {
  let best: ArrivalView | null = null;
  let near = ARRIVAL_VIEW_M;
  for (const v of ARRIVAL_VIEWS[zoneId] ?? []) {
    const d = Math.hypot(v.x - x, v.z - z);
    if (d <= near) { near = d; best = v; }
  }
  return best;
}

/** The camera's first yaw (degrees) for a player who appears at (x, z) in `zoneId`; null = the camera's own diagonal. */
export function arrivalViewYaw(zoneId: ZoneId, x: number, z: number): number | null {
  return arrivalViewAt(zoneId, x, z)?.yawDeg ?? null;
}
