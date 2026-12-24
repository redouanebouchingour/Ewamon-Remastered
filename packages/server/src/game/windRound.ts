/**
 * A flight round the bells of Skyrend, as the server judges it (content `windRound.ts`, SPEC §3.28). Pure: the room hands in the clock and the
 * positions it accepted, and gets back what rang and whether it is over. Nothing here reads a time or a bell from a client.
 *
 * The clock starts with the first flown step the room accepts, so a slow line costs nobody anything, and it runs on the room's own clock.
 */
import { ROUND, bellDistance, bellsLeft, canFlySpecies, roundMode, withWind } from '@ewa/content';
import { MOVEMENT, MOVEMENT_VALIDATION } from '@ewa/protocol';

/** A step may be this much ahead of the server's wind (ms): the first message of a flight can be the late one. */
export const WIND_AHEAD_MS = 400;
/** After the last step with the wind a flier may still be slowing down, or not know yet that it swung (ms). */
export const WIND_GRACE_MS = 900;
/** How closely "with the wind" is read here: wider than the flier's own rule, because a flier who turns downwind gains speed before the turn is through. */
export const WIND_COS = 0.2;

export const CRUISE_CAP = MOVEMENT.flySpeed * MOVEMENT_VALIDATION.speedTolerance;
export const WIND_CAP = MOVEMENT.flyBoostSpeed * MOVEMENT_VALIDATION.speedTolerance;

export interface RoundFlight {
  /** who carries them */
  readonly species: string;
  /** against the clock (the lamps, and every round after) or for the socks */
  readonly clock: boolean;
  /** held on the perch until then (room ms) */
  readonly readyAt: number;
  /** the first flown step was accepted (room ms); null on the perch */
  startedAt: number | null;
  readonly rung: Set<string>;
  /** the wind carries them until then (room ms) */
  windUntil: number;
  /** all eight have rung: the bird is theirs until they land */
  over: boolean;
}

/** The bird under a trainer whose lead is `lead`: the lead itself when it flies, else the one that is lent. */
export function mountFor(lead: string | null): string {
  return lead !== null && canFlySpecies(lead) ? lead : ROUND.loan;
}

export function beginFlight(flags: ReadonlySet<string>, lead: string | null, now: number): RoundFlight | null {
  const mode = roundMode(flags);
  if (mode === 'none') return null;
  return { species: mountFor(lead), clock: mode === 'clock', readyAt: now + ROUND.readyMs, startedAt: null, rung: new Set(), windUntil: 0, over: false };
}

/** The flight's own clock (ms): 0 on the perch. */
export function flightMs(f: RoundFlight, now: number): number {
  return f.startedAt === null ? 0 : Math.max(0, now - f.startedAt);
}

function goesWithWind(f: RoundFlight, dx: number, dz: number, now: number): boolean {
  const t = flightMs(f, now);
  return withWind(t, dx, dz, WIND_COS) || withWind(t + WIND_AHEAD_MS, dx, dz, WIND_COS);
}

/** The fastest a step along (dx, dz) may be now (m/s over the ground). */
export function flightCap(f: RoundFlight, dx: number, dz: number, now: number): number {
  return now <= f.windUntil || goesWithWind(f, dx, dz, now) ? WIND_CAP : CRUISE_CAP;
}

/** One accepted step from a to b (world m), which took `dtMs`: starts the clock, and rings what it passed. */
export function flownStep(f: RoundFlight, a: readonly [number, number, number], b: readonly [number, number, number], dtMs: number, now: number): string[] {
  if (f.startedAt === null) f.startedAt = now - dtMs;
  if (goesWithWind(f, b[0] - a[0], b[2] - a[2], now)) f.windUntil = now + WIND_GRACE_MS;
  if (f.over) return [];
  const out: string[] = [];
  for (;;) {
    const hit = bellsLeft(f.rung).find((x) => bellDistance(x, ...a, ...b) <= ROUND.ringM);
    if (hit === undefined) break;
    f.rung.add(hit.id);
    out.push(hit.id);
  }
  if (bellsLeft(f.rung).length === 0) f.over = true;
  return out;
}

/** The wicks have burnt down (against the clock), or the bird is wanted home. */
export function flightExpired(f: RoundFlight, now: number): boolean {
  if (f.startedAt === null) return now > f.readyAt + 20_000;
  const t = flightMs(f, now);
  return f.clock && !f.over ? t > ROUND.wickMs : t > ROUND.homeMs;
}
