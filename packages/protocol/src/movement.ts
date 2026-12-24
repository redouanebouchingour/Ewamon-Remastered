/**
 * 20-client.md §20.4.5 / 30-server-netcode.md §30.2.4 — the ONE movement constants table shared by
 * client prediction and server validation, and the pure `stepMovement` the client predicts with.
 *
 * The server does NOT re-simulate: it validates each `input` against a speed cap derived from
 * `MOVEMENT` (`runSpeed × SPEED_TOLERANCE`), the dt budget and the heightfield. Its `WALK_SPEED` /
 * `RUN_SPEED` are re-exports of the values below.
 */

export const MOVEMENT = {
  /** units / s (= 30-server-netcode.md WALK_SPEED) */
  walkSpeed: 4.2,
  /** units / s (= RUN_SPEED) */
  runSpeed: 7.0,
  /** units / s on the bicycle (Phase D11: `MoveInput.bike` / `InputMsg.bike`; the server's BIKE_SPEED) */
  bikeSpeed: 10.5,
  /** units / s^2 toward target velocity */
  accel: 40,
  /** rad / s toward input heading */
  turnRate: 12,
  /** capsule radius for edge/collider tests (= 10-render.md MOVER.capsuleRadius) */
  radius: 0.35,
  /** 16.667: client fixed step */
  stepMs: 1000 / 60,
  /** input messages per second */
  sendHz: 20,
  /** matches InputMsg.dtMs max */
  maxDtMs: 100,
  /** Ewa Utopia's free flight (SPEC §3.22): cruise and boost speed (m/s) over the ground plane */
  flySpeed: 13,
  flyBoostSpeed: 19,
  /** vertical speeds (m/s): up with the climb key, down with the sink key (and a gentle drift down with neither) */
  climbRate: 7,
  sinkRate: 9,
  driftRate: 0.6,
} as const;

/**
 * §30.2.4 validation constants, restated here so the server's `movement.ts` and the netcode harness
 * read one table. (The spine's §20.4.5 block holds only `MOVEMENT`; these are the server-side
 * companions the task placed alongside it.)
 */
export const MOVEMENT_VALIDATION = {
  /** +15 % over the nominal speed before an input is rejected with `speed` */
  speedTolerance: 1.15,
  /** an input may not spend more than 100 ms of time the server has not seen */
  budgetMinMs: -100,
  /** idle time does not bank more than 250 ms */
  budgetMaxMs: 250,
  /** metres absorbed on the speed check for float32 quantisation on the wire */
  quantisationSlack: 0.02,
  /** the server samples the prev → new segment at this spacing for walkability */
  segmentSampleM: 0.25,
} as const;

/** The nominal speed of a gait (m/s): bike (Phase D11) > run > walk. */
export function gaitSpeed(running: boolean, bike = false): number {
  return bike ? MOVEMENT.bikeSpeed : running ? MOVEMENT.runSpeed : MOVEMENT.walkSpeed;
}

/** Maximum accepted displacement per second, including tolerance (m/s). */
export function speedCap(running: boolean, bike = false): number {
  return gaitSpeed(running, bike) * MOVEMENT_VALIDATION.speedTolerance;
}

/** Maximum accepted displacement for one input of `dtMs`, including tolerance and quantisation slack (m). */
export function maxStep(running: boolean, dtMs: number, bike = false): number {
  return (speedCap(running, bike) * dtMs) / 1000 + MOVEMENT_VALIDATION.quantisationSlack;
}

/** ax/az in [-1,1], normalised by the caller */
export interface MoveInput {
  readonly ax: number;
  readonly az: number;
  readonly running: boolean;
  /** Phase D11: riding the bicycle — `MOVEMENT.bikeSpeed`, `running` ignored */
  readonly bike?: boolean;
}

/** mutable scratch — the ONLY mutable type in protocol */
export interface MovePose {
  x: number;
  z: number;
  angle: number;
  vx: number;
  vz: number;
}

/** heightfield + blockers; pushes the pose out in place */
export interface Collider {
  resolve(pose: MovePose, radius: number): void;
}

/** A collider that never pushes back (open field / tests). */
export const NO_COLLIDER: Collider = { resolve(): void {} };

export function createPose(x = 0, z = 0, angle = 0): MovePose {
  return { x, z, angle, vx: 0, vz: 0 };
}

const TWO_PI = Math.PI * 2;

/** Wrap an angle into [-π, π). */
export function wrapAngle(a: number): number {
  let r = a - TWO_PI * Math.floor((a + Math.PI) / TWO_PI);
  if (r >= Math.PI) r -= TWO_PI; // guards the exact +π edge from float rounding
  return r;
}

/**
 * Advances pose in place by dtMs. Deterministic for identical inputs; allocation-free.
 *
 * - dtMs ≤ 0 (or non-finite) is a no-op; dtMs above `MOVEMENT.maxDtMs` is clamped to it (the client
 *   always passes `stepMs`).
 * - Velocity accelerates toward `input × speed` at `accel` and snaps exactly onto it when within one
 *   step, so a released stick stops the avatar dead (no exponential tail — §20.4.6 forbids it).
 * - Heading turns toward `atan2(ax, az)` (angle 0 = +z, radians, wrapped to [-π, π)) at `turnRate`
 *   along the shortest arc; no input → heading kept.
 * - The collider runs last and may move the pose; its velocity is left for the next step to correct.
 */
export function stepMovement(pose: MovePose, input: MoveInput, dtMs: number, collider: Collider): void {
  if (!(dtMs > 0) || !Number.isFinite(dtMs)) return;
  const dt = (dtMs > MOVEMENT.maxDtMs ? MOVEMENT.maxDtMs : dtMs) / 1000;

  let ax = input.ax;
  let az = input.az;
  let mag = Math.hypot(ax, az);
  if (!Number.isFinite(mag)) {
    ax = 0;
    az = 0;
    mag = 0;
  } else if (mag > 1) {
    ax /= mag;
    az /= mag;
    mag = 1;
  }

  const speed = gaitSpeed(input.running, input.bike === true);
  const tvx = ax * speed;
  const tvz = az * speed;
  const dvx = tvx - pose.vx;
  const dvz = tvz - pose.vz;
  const dv = Math.hypot(dvx, dvz);
  const maxDv = MOVEMENT.accel * dt;
  if (dv <= maxDv) {
    pose.vx = tvx;
    pose.vz = tvz;
  } else {
    const k = maxDv / dv;
    pose.vx += dvx * k;
    pose.vz += dvz * k;
  }

  if (mag > 1e-6) {
    const target = Math.atan2(ax, az);
    const diff = wrapAngle(target - pose.angle);
    const maxTurn = MOVEMENT.turnRate * dt;
    if (Math.abs(diff) <= maxTurn) pose.angle = target;
    else pose.angle = wrapAngle(pose.angle + (diff < 0 ? -maxTurn : maxTurn));
  }

  pose.x += pose.vx * dt;
  pose.z += pose.vz * dt;
  collider.resolve(pose, MOVEMENT.radius);
}

/** Ewa Utopia's free flight: one step's input (camera-relative ground direction, boost, climb -1 / 0 / 1). */
export interface FlyInput {
  readonly ax: number;
  readonly az: number;
  readonly boost: boolean;
  /** 1 climbs, -1 sinks, 0 drifts gently down */
  readonly climb: number;
}

/** A flier's place: the ground pose plus its height `y` (world metres, not over the ground). */
export interface FlyPose extends MovePose {
  y: number;
}

/** The fastest a flier moves over the ground (m/s, boost) and up or down (m/s): what the server caps. */
export function flyCaps(): { readonly horizontal: number; readonly vertical: number } {
  return { horizontal: MOVEMENT.flyBoostSpeed, vertical: Math.max(MOVEMENT.climbRate, MOVEMENT.sinkRate) };
}

/**
 * Ewa Utopia's free flight (SPEC §3.22): advances a flier in place by `dtMs`. Horizontal motion as `stepMovement`
 * (accelerating toward the input at the cruise or boost speed, heading turning toward it) with no collider; vertical
 * motion at the climb / sink rate (a slow drift down with neither), kept between the ground under it (`ground`) and
 * `ceiling` metres over it, and inside the square `|x|, |z| <= limit`. Deterministic, allocation-free.
 */
export function stepFlight(pose: FlyPose, input: FlyInput, dtMs: number, ground: (x: number, z: number) => number, ceiling: number, limit: number): void {
  if (!(dtMs > 0) || !Number.isFinite(dtMs)) return;
  const dt = (dtMs > MOVEMENT.maxDtMs ? MOVEMENT.maxDtMs : dtMs) / 1000;
  let ax = input.ax; let az = input.az;
  let mag = Math.hypot(ax, az);
  if (!Number.isFinite(mag)) { ax = 0; az = 0; mag = 0; }
  else if (mag > 1) { ax /= mag; az /= mag; mag = 1; }
  const speed = input.boost ? MOVEMENT.flyBoostSpeed : MOVEMENT.flySpeed;
  const tvx = ax * speed; const tvz = az * speed;
  const dvx = tvx - pose.vx; const dvz = tvz - pose.vz;
  const dv = Math.hypot(dvx, dvz);
  // a flier eases more than a walker: half the ground's acceleration
  const maxDv = MOVEMENT.accel * 0.5 * dt;
  if (dv <= maxDv) { pose.vx = tvx; pose.vz = tvz; }
  else { pose.vx += (dvx / dv) * maxDv; pose.vz += (dvz / dv) * maxDv; }
  pose.x += pose.vx * dt;
  pose.z += pose.vz * dt;
  if (pose.x > limit) pose.x = limit; else if (pose.x < -limit) pose.x = -limit;
  if (pose.z > limit) pose.z = limit; else if (pose.z < -limit) pose.z = -limit;
  if (mag > 1e-6) {
    const want = Math.atan2(ax, az);
    const d = wrapAngle(want - pose.angle);
    const maxTurn = MOVEMENT.turnRate * dt;
    pose.angle = wrapAngle(Math.abs(d) <= maxTurn ? want : pose.angle + Math.sign(d) * maxTurn);
  }
  const c = input.climb > 0 ? 1 : input.climb < 0 ? -1 : 0;
  pose.y += (c > 0 ? MOVEMENT.climbRate : c < 0 ? -MOVEMENT.sinkRate : -MOVEMENT.driftRate) * dt;
  const g = ground(pose.x, pose.z);
  if (pose.y < g) pose.y = g;
  if (pose.y > g + ceiling) pose.y = g + ceiling;
}

/** How far ahead a flier looks for a roof (s of its own flight). */
const ROOF_AHEAD_S = 0.9;
/** A flier this little under a roof is over it (m): the slow drift down never holds it at the edge. */
const ROOF_SOFT_M = 0.3;

/**
 * `stepFlight` over a town (the bells of Skyrend, SPEC §3.26): `floor` is the lowest a flier goes over (x, z), a roof where there is one. A flier that is
 * heading for a roof higher than itself climbs of its own accord, and one that is still too low when it gets there waits at the wall until it is over.
 * Never faster than `stepFlight` itself, so the server's caps hold as they are. Deterministic, allocation-free.
 */
export function stepFlightOver(pose: FlyPose, input: FlyInput, dtMs: number, ground: (x: number, z: number) => number, floor: (x: number, z: number) => number, ceiling: number, limit: number): void {
  const x = pose.x; const z = pose.z; const y = pose.y;
  const low = floor(x + pose.vx * ROOF_AHEAD_S, z + pose.vz * ROOF_AHEAD_S) > y || floor(x + pose.vx * ROOF_AHEAD_S * 0.5, z + pose.vz * ROOF_AHEAD_S * 0.5) > y;
  OVER.ax = input.ax; OVER.az = input.az; OVER.boost = input.boost; OVER.climb = low ? 1 : input.climb;
  stepFlight(pose, OVER, dtMs, ground, ceiling, limit);
  const roof = floor(pose.x, pose.z);
  if (pose.y >= roof - ROOF_SOFT_M) return;
  if (floor(x, z) <= y) {
    // at the wall, too low: hold there and go up
    pose.x = x; pose.z = z; pose.vx = 0; pose.vz = 0;
  }
  const dt = Math.min(MOVEMENT.maxDtMs, dtMs) / 1000;
  pose.y = Math.min(Math.max(roof, y), y + MOVEMENT.climbRate * dt);
}
const OVER = { ax: 0, az: 0, boost: false, climb: 0 };
