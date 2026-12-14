/**
 * SPEC §10.7.4 — `BattleCamera` and arena framing (Pillar 7), plus the §10.7.5 inspector close-up.
 *
 * Every number lives in the constants region below (`camera-constants.test.ts` greps the rest of this file for
 * numeric literals). Pure math: the rig and the stage call these; node tests assert them.
 *
 * Interpretation (IMPLEMENTATION-NOTES "Part 3" P5): §10.7.4 says the battlers stand "on the line through the
 * BattleSummary (x, z) perpendicular to the diorama heading" but also that the player's battler is "the nearer
 * one" and that the +12° yaw keeps the two "staggered, not eclipsed" — both only hold when the line runs along
 * the camera's horizontal forward. The line here runs along the heading's view direction (near = player side 0).
 */
import type { Vector3 } from 'three/webgpu';

// #region constants — §10.7.4 arena framing (verbatim) + the inspector pose (§10.7.5 "4 m close-up")
/** Camera distance from the arena centre in the default battle pose (m). */
export const BATTLE_DISTANCE = 12;
/** Battle pose pitch (degrees from horizontal, negative = looking down). */
export const BATTLE_PITCH = -28;
/** Battle yaw = diorama yaw + 12° (so the two battlers are staggered, not eclipsed). */
export const BATTLE_YAW_OFFSET = 12;
/** The two battlers stand 5.5 m apart. */
export const BATTLER_SEPARATION = 5.5;
/** `SceneDirector.enterBattle` / `exitBattle` durations (20-client.md PUSH_IN / RELEASE). */
export const PUSH_IN_MS = 600;
export const RELEASE_MS = 600;
/** Pillar 7: the battle camera stays within 40 units of the pre-battle player position. */
export const PILLAR7_RADIUS = 40;
/** Doubles/raids: lateral spacing between battlers of one side (m; implementation value). */
export const SLOT_SPACING = 1.8;
/** The arena ring (7 m, §10.7.5). */
export const RING_DIAMETER = 7;
/** Inspector close-up: 4 m from the creature (§10.7.5), a shallow look-down, the card 1.2 m in front of the feet. */
export const INSPECT_DISTANCE = 4;
export const INSPECT_PITCH = -18;
export const INSPECT_OFFSET = 1.2;
/** The inspector frames the creature's chest: this fraction of its height above the feet. */
export const INSPECT_AIM = 0.45;
// #endregion

// #region constants — §10.7.4 CameraWork registry (verbatim)
export interface CameraWork {
  readonly push: { readonly distance: number; readonly ms: number } | null;   // dolly toward the cue target (m)
  readonly orbit: { readonly deg: number; readonly ms: number } | null;       // yaw around the arena centre
  readonly shake: { readonly amp: number; readonly ms: number } | null;       // forwarded to rig.shake (effects.shake gates)
  readonly slowmo: { readonly scale: number; readonly ms: number } | null;    // forwarded to setTimeScale (effects.slowmo gates)
  readonly hold: number;                                                       // ms before returning to the arena pose
}
export type CueKind = 'attacker' | 'defender' | 'impact' | 'wide' | 'ko' | 'throw';
export const CAMERA_WORK: Readonly<Record<'attacker' | 'defender' | 'impact' | 'wide' | 'ko' | 'throw', CameraWork>> = {
  attacker: { push: { distance: 2.5, ms: 220 }, orbit: { deg: -10, ms: 220 }, shake: null, slowmo: null, hold: 300 },
  defender: { push: { distance: 2.5, ms: 220 }, orbit: { deg: 10, ms: 220 }, shake: null, slowmo: null, hold: 300 },
  impact:   { push: { distance: 1.2, ms: 90 },  orbit: null, shake: { amp: 0.25, ms: 180 }, slowmo: null, hold: 200 },
  wide:     { push: { distance: -3.0, ms: 400 }, orbit: { deg: 25, ms: 400 }, shake: null, slowmo: null, hold: 500 },
  ko:       { push: { distance: 1.8, ms: 300 }, orbit: { deg: 35, ms: 900 }, shake: null, slowmo: { scale: 0.35, ms: 400 }, hold: 900 },
  throw:    { push: { distance: 1.5, ms: 600 }, orbit: { deg: 15, ms: 600 }, shake: null, slowmo: null, hold: 700 },   // follows the orb to the wild battler; the orb shakes play in this pose
};
export const CUE_KINDS: readonly CueKind[] = ['attacker', 'defender', 'impact', 'wide', 'ko', 'throw'];
// #endregion

// #region constants — battle framing above the DOM battle panel (implementation values, IMPLEMENTATION-NOTES Part 5, T2)
/** Default share of the viewport height the DOM battle panel covers (§20.5.6: the bottom 28 % plus its 24 px margin at 900 px). */
export const PANEL_DEFAULT_FRACTION = 0.307;
/** Gap kept between the near battler's feet and the panel's top edge (share of the viewport height). */
export const FRAME_BOTTOM_GAP = 0.015;
/** Head-room the framing keeps at both band edges for a cue's camera shake (share of the viewport height). */
export const FRAME_SHAKE_MARGIN = 0.02;
/** Nominal battler height (m) until the stage reports the real ones. */
export const NOMINAL_BATTLER_HEIGHT_M = 1.6;
/** The framing may pull the battle camera back to at most this distance (m); it never comes closer than BATTLE_DISTANCE. */
export const BATTLE_DISTANCE_MAX = 22;
export const FRAMING_STEP_M = 0.25;
/** A framing change during a battle (panel resize, a taller creature switched in) eases over this (ms). */
export const FRAMING_EASE_MS = 300;
// #endregion

// #region constants — the trainers' slots (implementation values; M3 independent review R-all-1)
/**
 * A trainer stands this far from the arena centre (m): just outside the 3.5 m ring top and its curb (content
 * `ARENA_SLOT_M`, client `TRAINER_BACK_M`, the hall fit's trainer disc).
 */
export const TRAINER_SLOT_M = 4.45;
/**
 * …and this far (degrees) off the battle axis, toward the side away from the battle camera's +12° yaw offset (the
 * camera's left for side 0; the far trainer is point-symmetric). On the axis itself (the pre-review 0°) the player's
 * own avatar stood in the camera → near-battler ray and hid 17–56 % of the creature in 17 of 21 M3 battle rows.
 */
export const TRAINER_SIDE_DEG = 45;
// #endregion

// #region constants: the PvP arena framing (implementation values, IMPLEMENTATION-NOTES "Arena battle framing")
/**
 * Vertical FOV (degrees) of a battle shot in the arena stadium: wider than the diorama's 28° so the bowl rises behind
 * the far battler. The camera stays on the stadium's −28° cone (BATTLE_PITCH, 12–22 m), which the stands are built
 * round (stage/arenaBackdrop.ts), so only the lens and the view's tilt change.
 */
export const ARENA_FOV_V = 44;
/**
 * The point of the bowl the frame's top must show (m beyond the arena centre on the far side, m up): the seated heads
 * about four rows up (stage/arenaBackdrop.ts: tier 4's front ~10.35 m out, its tread 2.36 m up, figures 1.12 m).
 */
export const ARENA_BOWL_ALONG_M = 10.4;
export const ARENA_BOWL_UP_M = 3.5;
/** Kept between that point and the frame's top edge (degrees). */
export const ARENA_BOWL_MARGIN_DEG = 1.5;
// #endregion

// #region constants: giant raids (implementation values, IMPLEMENTATION-NOTES "Giant raid stage")
/**
 * A giant raid's battle shot: a low camera behind the near row looking up at the giant (wider lens, shallow pitch), the
 * up to four trainers' creatures in one row on the near half, the giant alone far beyond the ring.
 */
export const GIANT_FOV_V = 46;
export const GIANT_PITCH = -12;
/** The near row stands this far (m) from the arena centre toward the camera; the giant this far beyond it. */
export const GIANT_NEAR_ALONG_M = 5;
export const GIANT_BOSS_ALONG_M = 9;
/** Lateral spacing (m) of the near row (four creatures, the player's centre-left). */
export const GIANT_SLOT_SPACING = 2.6;
/** The near row's positions by slot: slot 0 (the player's own) stands centre-left, the others fill out from it. */
export const GIANT_SEAT_ORDER: readonly number[] = [1, 0, 2, 3];
/** The giant shot's distance range (m). */
export const GIANT_DISTANCE_MIN = 12;
export const GIANT_DISTANCE_MAX = 30;
/** The raid boss stands its own height × this, clamped to [MIN, MAX] m. */
export const GIANT_BOSS_SCALE = 5;
export const GIANT_BOSS_MIN_M = 9;
export const GIANT_BOSS_MAX_M = 15;
/** Gigantify: a trainer's creature grows this much (× its size) over this long (ms). */
export const GIANT_GROW = 2.2;
export const GIANT_GROW_MS = 900;
// #endregion

/** A battle framing: the camera distance and the extra downward tilt (rad) of the view (T2). */
export interface Framing { distance: number; tilt: number; fits: boolean }

/**
 * T2 (IMPLEMENTATION-NOTES Part 5): the smallest battle distance in [BATTLE_DISTANCE, BATTLE_DISTANCE_MAX] and the
 * downward tilt that put both battlers inside the screen band `topFrac … 1 − bottomFrac` of the viewport height (the
 * DOM battle panel covers the bottom; `topFrac` includes the far battler's HP-bar allowance): the near battler's feet
 * above the band's bottom, the taller top of the two battlers below its top. The camera orbits the arena centre at
 * BATTLE_PITCH, BATTLE_YAW_OFFSET off the diorama heading (the battlers stand on the heading's view axis); tilting the
 * view down by α about its right axis raises every point's vertical view angle by exactly α, so the band test is exact.
 * When nothing fits up to BATTLE_DISTANCE_MAX the farthest pose is used, centred in the band. Pure, allocation-free.
 */
export function battleFraming(fovDeg: number, topFrac: number, bottomFrac: number, nearH: number, farH: number, out: Framing): Framing {
  return solveFraming(fovDeg, topFrac, bottomFrac, nearH, farH, false, STANDARD_SHOT, out);
}

/**
 * A giant raid's battle framing (IMPLEMENTATION-NOTES "Giant raid stage"): the near row's feet above the DOM panel and
 * the giant's crown under the band's top, at `GIANT_PITCH` from `GIANT_DISTANCE_MIN` out to `GIANT_DISTANCE_MAX`. When
 * the giant cannot fit even there, the near feet win and the frame cuts the giant (the "it does not fit" shot). Meant for
 * `GIANT_FOV_V`. Pure, allocation-free.
 */
export function giantFraming(fovDeg: number, topFrac: number, bottomFrac: number, nearH: number, bossH: number, out: Framing): Framing {
  return solveFraming(fovDeg, topFrac, bottomFrac, nearH, bossH, false, GIANT_SHOT, out);
}

/** The geometry a framing solves for: pitch (deg), near / far feet along the axis (m), the distance range (m). */
interface ShotGeometry { readonly pitchDeg: number; readonly near: number; readonly far: number; readonly dMin: number; readonly dMax: number; readonly feetWin: boolean }
const STANDARD_SHOT: ShotGeometry = { pitchDeg: BATTLE_PITCH, near: BATTLER_SEPARATION / 2, far: BATTLER_SEPARATION / 2, dMin: BATTLE_DISTANCE, dMax: BATTLE_DISTANCE_MAX, feetWin: false };
const GIANT_SHOT: ShotGeometry = { pitchDeg: GIANT_PITCH, near: GIANT_NEAR_ALONG_M, far: GIANT_BOSS_ALONG_M, dMin: GIANT_DISTANCE_MIN, dMax: GIANT_DISTANCE_MAX, feetWin: true };

/** The along-axis feet offsets (m) the rig's band test uses: near (toward the camera) and far. */
export function shotAlong(giant: boolean, out: [number, number]): [number, number] {
  const g = giant ? GIANT_SHOT : STANDARD_SHOT;
  out[0] = g.near; out[1] = g.far;
  return out;
}

/** The raid boss's standing height (m) for its creature height: `clamp(h × GIANT_BOSS_SCALE, MIN, MAX)`. */
export function giantBossHeight(heightM: number): number {
  const h = heightM > 0 ? heightM : NOMINAL_BATTLER_HEIGHT_M;
  return Math.min(GIANT_BOSS_MAX_M, Math.max(GIANT_BOSS_MIN_M, h * GIANT_BOSS_SCALE));
}

/**
 * The arena's battle framing (IMPLEMENTATION-NOTES "Arena battle framing"): both battlers in the same band as
 * `battleFraming`, but the view tilted no lower than the near feet need (the bowl rises above the battlers instead of
 * the floor filling the frame) and the smallest distance at which the frame's top also shows the bowl behind the far
 * battler (`ARENA_BOWL_*`). Meant for `ARENA_FOV_V`. Pure, allocation-free.
 */
export function arenaFraming(fovDeg: number, topFrac: number, bottomFrac: number, nearH: number, farH: number, out: Framing): Framing {
  return solveFraming(fovDeg, topFrac, bottomFrac, nearH, farH, true, STANDARD_SHOT, out);
}

function solveFraming(fovDeg: number, topFrac: number, bottomFrac: number, nearH: number, farH: number, bowl: boolean, g: ShotGeometry, out: Framing): Framing {
  const t = Math.tan((fovDeg * DEG) / 2);
  const edge = Math.atan(t) - ARENA_BOWL_MARGIN_DEG * DEG;   // the frame's top, less the margin
  const top = Math.min(1, Math.max(0, topFrac) + FRAME_SHAKE_MARGIN);
  const bot = Math.max(top + FRAME_BOTTOM_GAP, 1 - Math.max(0, bottomFrac) - FRAME_BOTTOM_GAP - FRAME_SHAKE_MARGIN);
  const phiTop = Math.atan((1 - 2 * top) * t);           // NDC y = 1 − 2·(y px / H)
  const phiBot = Math.atan((1 - 2 * bot) * t);
  const th = BATTLE_YAW_OFFSET * DEG; const p = g.pitchDeg * DEG;
  const cp = Math.cos(p);
  // view basis for a camera at d·(cp·sin θ, sin(−p), cp·cos θ) looking at the arena centre (lookAt with +y up)
  const wx = -cp * Math.sin(th); const wy = -Math.sin(-p); const wz = -cp * Math.cos(th);
  const rn = Math.hypot(wz, wx);
  const rx = -wz / rn; const rz = wx / rn;                  // right = normalize(w × up)
  const ux = -rz * wy; const uy = rz * wx - rx * wz; const uz = rx * wy;   // up = right × w
  const zn = g.near; const zf = g.far;
  const hn = nearH > 0 ? nearH : NOMINAL_BATTLER_HEIGHT_M; const hf = farH > 0 ? farH : NOMINAL_BATTLER_HEIGHT_M;
  const angle = (d: number, z: number, y: number): number => {
    const vx = -d * cp * Math.sin(th); const vy = y - d * Math.sin(-p); const vz = z - d * cp * Math.cos(th);
    return Math.atan2(vx * ux + vy * uy + vz * uz, vx * wx + vy * wy + vz * wz);
  };
  let d = g.dMin;
  for (; ; d += FRAMING_STEP_M) {
    const low = Math.min(angle(d, zn, 0), angle(d, -zf, 0));          // near feet (z = +near faces the camera), far feet
    const high = Math.max(angle(d, zn, hn), angle(d, -zf, hf));
    const aB = phiBot - low; const aT = phiTop - high;                 // tilt ≥ aB lifts the feet into the band, ≤ aT keeps the tops in
    const last = d + FRAMING_STEP_M > g.dMax;
    // the arena: the lowest tilt the feet allow, and the bowl point under the frame's top at that tilt
    const ok = aB <= aT && (!bowl || angle(d, -ARENA_BOWL_ALONG_M, ARENA_BOWL_UP_M) + aB <= edge);
    if (ok || last) {
      out.distance = d;
      // a giant that does not fit: the near feet win (the tilt the feet need) and the frame cuts the giant
      out.tilt = bowl ? Math.min(aB, aT) : g.feetWin && !ok ? aB : (aB + aT) / 2;
      out.fits = ok;
      return out;
    }
  }
}

const DEG = Math.PI / 180;

/** An orbit pose: the camera sits at `center + distance · (cos p · sin yaw, −sin p, cos p · cos yaw)`. */
export interface OrbitPose { readonly center: Vector3; yaw: number; pitch: number; distance: number }

/** Writes the camera position of `pose` into `out` (§10.7.1 formula; pitch negative = looking down). */
export function orbitPosition(pose: OrbitPose, out: Vector3): Vector3 {
  const c = Math.cos(pose.pitch);
  return out.set(
    pose.center.x + pose.distance * c * Math.sin(pose.yaw),
    pose.center.y + pose.distance * Math.sin(-pose.pitch),
    pose.center.z + pose.distance * c * Math.cos(pose.yaw),
  );
}

/** Horizontal forward (camera → scene) for a yaw, as (x, z) written into `out.x` / `out.z` (`out.y = 0`). */
export function forwardOfYaw(yaw: number, out: Vector3): Vector3 {
  return out.set(-Math.sin(yaw), 0, -Math.cos(yaw));
}

/** The default battle pose around `center` for a diorama yaw (radians). */
export function battlePose(center: Vector3, dioramaYaw: number, out: OrbitPose): OrbitPose {
  out.center.copy(center);
  out.yaw = dioramaYaw + BATTLE_YAW_OFFSET * DEG;
  out.pitch = BATTLE_PITCH * DEG;
  out.distance = BATTLE_DISTANCE;
  return out;
}

/**
 * Feet position of battler (`side`, `slot`) of a side holding `count` battlers: side 0 (the player's) on the near
 * half of the arena axis, side 1 on the far half, 5.5 m apart; slots spread laterally by `SLOT_SPACING`.
 * Phase D6 doubles: `slot` is the field position and `count` is two; each side's first position stands on its own
 * left (the layout is point-symmetric about the centre), a single battler stands on the axis.
 */
export function battlerSlot(center: Vector3, dioramaYaw: number, side: 0 | 1, slot: number, count: number, out: Vector3): Vector3 {
  const fx = -Math.sin(dioramaYaw); const fz = -Math.cos(dioramaYaw);   // forward
  const rx = Math.cos(dioramaYaw); const rz = -Math.sin(dioramaYaw);    // right
  const along = (side === 0 ? -1 : 1) * BATTLER_SEPARATION / 2;
  const n = Math.max(1, count);
  const lateral = (Math.min(Math.max(0, slot), n - 1) - (n - 1) / 2) * SLOT_SPACING * (side === 0 ? 1 : -1);
  return out.set(center.x + fx * along + rx * lateral, center.y, center.z + fz * along + rz * lateral);
}

/**
 * A giant raid's feet positions (IMPLEMENTATION-NOTES "Giant raid stage"): side 0 is the near row of up to four
 * (`GIANT_SLOT_SPACING` apart, `GIANT_NEAR_ALONG_M` toward the camera, slot 0 centre-left by `GIANT_SEAT_ORDER`), side 1
 * the giant `GIANT_BOSS_ALONG_M` beyond the centre on the axis. Pure, allocation-free.
 */
export function giantSlot(center: Vector3, dioramaYaw: number, side: 0 | 1, slot: number, count: number, out: Vector3): Vector3 {
  const fx = -Math.sin(dioramaYaw); const fz = -Math.cos(dioramaYaw);
  const rx = Math.cos(dioramaYaw); const rz = -Math.sin(dioramaYaw);
  if (side === 1) return out.set(center.x + fx * GIANT_BOSS_ALONG_M, center.y, center.z + fz * GIANT_BOSS_ALONG_M);
  const n = Math.min(GIANT_SEAT_ORDER.length, Math.max(1, count));
  const s = Math.min(Math.max(0, slot), n - 1);
  // the seat order compacted to the n positions present (slot 0 stays nearest the middle)
  let pos = 0;
  for (let i = 0; i < n; i++) if (GIANT_SEAT_ORDER[i]! < GIANT_SEAT_ORDER[s]!) pos++;
  const lateral = (pos - (n - 1) / 2) * GIANT_SLOT_SPACING;
  return out.set(center.x - fx * GIANT_NEAR_ALONG_M + rx * lateral, center.y, center.z - fz * GIANT_NEAR_ALONG_M + rz * lateral);
}

/**
 * Where trainer `side` stands for an arena centred at (`cx`, `cz`) on the battle axis `forward` (camera → scene,
 * horizontal): `TRAINER_SLOT_M` from the centre, `TRAINER_SIDE_DEG` off the axis. Side 0 stands on the near half to the
 * camera's left, out of the battle camera's ray to its own battler (the camera sits at +BATTLE_YAW_OFFSET, i.e. to the
 * right of the axis, and every cue orbit keeps it right of the axis); side 1 is the point reflection (far half, right).
 * World x / z into `out[0]` / `out[1]`. Pure, allocation-free; the stage, the hall fit and the client all use it.
 */
export function trainerSlot(cx: number, cz: number, fx: number, fz: number, side: 0 | 1, out: [number, number]): [number, number] {
  const a = TRAINER_SIDE_DEG * DEG;
  const along = Math.cos(a) * TRAINER_SLOT_M * (side === 0 ? -1 : 1);
  const lateral = Math.sin(a) * TRAINER_SLOT_M * (side === 0 ? -1 : 1);   // right = (−fz, fx)
  out[0] = cx + fx * along - fz * lateral;
  out[1] = cz + fz * along + fx * lateral;
  return out;
}

/** Inspector pose: the camera 4 m from the creature's aim point, a shallow look-down, the current diorama yaw. */
export function inspectPose(aim: Vector3, dioramaYaw: number, out: OrbitPose): OrbitPose {
  out.center.copy(aim);
  out.yaw = dioramaYaw;
  out.pitch = INSPECT_PITCH * DEG;
  out.distance = INSPECT_DISTANCE;
  return out;
}

/** Duration of a cue's ease-in (the longer of push / orbit). */
export function cueInMs(w: CameraWork): number {
  return Math.max(w.push?.ms ?? 0, w.orbit?.ms ?? 0);
}

/**
 * Cue envelope 0..1 at `t` ms: smoothstep in over the push/orbit ms, hold, smoothstep out over the same ms.
 * `holdMs` is the row's `hold` unless the timeline passes its own shot length (then `max(0, ms − in)`).
 */
export function cueEnvelope(tMs: number, inMs: number, holdMs: number, component: number): number {
  const i = Math.max(component, 0);
  const outStart = inMs + holdMs;
  if (tMs <= 0) return 0;
  if (i > 0 && tMs < i) { const x = tMs / i; return x * x * (3 - 2 * x); }
  if (tMs < outStart) return 1;
  const o = Math.max(inMs, 1);
  const x = Math.min(1, (tMs - outStart) / o);
  return 1 - x * x * (3 - 2 * x);
}

/** Total length of a cue (in + hold + out). */
export function cueTotalMs(inMs: number, holdMs: number): number {
  return inMs + holdMs + inMs;
}
