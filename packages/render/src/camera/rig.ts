/**
 * SPEC §10.7.1 `DioramaCamera` (Pillar 1) and §10.7.2 `CameraRig`.
 *
 * - Diorama pose: FOV 28°, pitch −52°, yaw −35° + 90°·heading (smoothstep over 320 ms, shortest arc), distance
 *   20 / 26 / 34 m by zoom stop (smoothstep over 260 ms). The camera orbits a spring-followed target point:
 *   critically damped (τ = 0.12 s, semi-implicit Euler at the render dt) toward a goal that moves only when the
 *   followed feet leave a 0.8 m dead zone. `focus` (the DOF plane anchor) is the followed actor's feet exactly.
 * - `pushIn` / `release` blend the orbit parameters (centre, yaw, pitch, distance) between the diorama pose and
 *   the battle pose (§10.7.4) with smoothstep; rig input is ignored while a battle (or inspector) shot is active, except `orbitBy`, which turns a battle shot
 *   around the arena centre (within 70°), and the battle's idle sweep (`setBattleSweep`), both on top of the pose.
 * - `cue(kind, ms)` plays the §10.7.4 `CAMERA_WORK` row on top of the battle pose (dolly toward the cue target,
 *   orbit about the arena centre, shake, slow-mo request), then eases back.
 * - `shake` is a rotation about the camera's right and up axes after the pose plus a roll of amp · 0.4°, decaying
 *   linearly over ms; with `effects.shake === false` the call returns before writing anything and an active shake
 *   is cut (Pillar 8).
 *
 * Every number is in the constants regions (`camera-constants.test.ts` greps this file). Zero allocation in
 * `update` (module scratch objects).
 */
import { Quaternion, Vector3 } from 'three/webgpu';
import type { PerspectiveCamera } from 'three/webgpu';
import type { CameraRig } from '../contracts.js';
import type { EffectsFlags } from '../descriptors.js';
import {
  ARENA_FOV_V, BAND_REST, BATTLE_FOV_V, BATTLE_PITCHES, DOUBLES_DIAG_DEG, DOUBLES_PITCHES, BATTLER_SEPARATION, CAMERA_WORK, CLOSE_CARD_DEG, CUE_AIM, FRAME_BOTTOM_GAP, FRAME_SHAKE_MARGIN, FRAMING_EASE_MS, RING_DIAMETER,
  GIANT_BOSS_ALONG_M, GIANT_FOV_V, GIANT_NEAR_ALONG_M, NOMINAL_ASPECT, CLOSE_FLOOR_M, NOMINAL_BATTLER_HEIGHT_M, PANEL_DEFAULT_FRACTION,
  arenaPitch, battlePose, closeShot, cueEnvelope, cueInMs, cueTotalMs, forwardOfYaw, giantFraming, inspectPose, newFraming, orbitPosition, sideShot,
  type CameraWork, type CloseSubject, type CueKind, type Framing, type OrbitPose, type ShotSubject,
} from './battle.js';

// #region constants — §10.7.1 table (verbatim)
/** Vertical field of view (degrees): 35 mm-equivalent as the spine defines it; 47.2° horizontal on 16:9. */
export const FOV_V = 28;
/** Fixed pitch, degrees from horizontal. */
export const PITCH = -52;
/** Heading 0 yaw; heading k ∈ 0..3 → YAW_BASE + HEADING_STEP · k (degrees). */
export const YAW_BASE = -35;
export const HEADING_STEP = 90;
/** Distance by zoom stop 0 · 1 · 2 (m); default stop 1. */
export const DISTANCE = [20, 26, 34] as const;
export const DEFAULT_ZOOM_STOP = 1;
/** Critically damped follow spring time constant (s): ω = 1/τ. */
export const SPRING_TAU = 0.12;
/** The target does not move until the feet leave this radius around the last target (m). */
export const DEAD_ZONE = 0.8;
/** Heading change: smoothstep yaw over 320 ms. */
export const HEADING_TURN_MS = 320;
/** Zoom-stop change: distance eased over 260 ms. */
export const ZOOM_MS = 260;
// #endregion

// #region constants — free orbit (implementation values, IMPLEMENTATION-NOTES "CameraRig.orbitBy")
/** Headings per turn (HEADING_STEP · HEADINGS = 360°). */
const HEADINGS = 4;
/** A yaw within this many radians of a heading counts as on the grid. */
const ON_GRID_RAD = 1e-6;
// #endregion

// #region constants: the battle camera's own orbit (implementation values, IMPLEMENTATION-NOTES "Battle camera sweep and drag")
/**
 * While a battle shot holds, the camera swings slowly around the arena centre on top of the battle pose, the way a
 * console creature battle's idle camera does: offset = centre + amplitude · sin(2π t / period), in degrees off the
 * battle pose's yaw. The swing only ever opens the shot (0° to 10° past the solved pose): the other way the near battler
 * would move before the foe. Off unless the client turns it on (`setBattleSweep`; reduced motion keeps it off).
 */
export const BATTLE_SWEEP_CENTER_DEG = 5;
export const BATTLE_SWEEP_AMP_DEG = 5;
export const BATTLE_SWEEP_PERIOD_MS = 18000;
/** The orbit eases toward the sweep with this time constant (ms), so a push-in or the end of a drag never jumps. */
export const BATTLE_SWEEP_EASE_MS = 1400;
/** A drag (`orbitBy` in a battle) turns the camera within this many degrees of the battle pose either way. */
export const BATTLE_DRAG_MAX_DEG = 70;
/** After the last drag the camera stays put this long (ms) before it eases back into the sweep. */
export const BATTLE_DRAG_HOLD_MS = 4000;
// #endregion

// #region constants — follow spring integration (implementation value)
/**
 * Longest semi-implicit Euler step of the follow spring (s). The integrator is stable only for dt < τ (0.12 s); a
 * longer frame (a shader-compile stall, a starved tab at ~4 fps) is integrated in sub-steps of at most this length.
 */
export const SPRING_MAX_STEP_S = 1 / 60;
// #endregion

// #region constants — battle cues inside the band (implementation value, IMPLEMENTATION-NOTES Part 5, T2)
/** Bisection steps when a cue must be scaled back to keep both battlers above the panel (1/64 resolution). */
export const CUE_FIT_STEPS = 6;
/** A shake uses at most 1 / this of the band's remaining room (off-centre points move more than the axis). */
export const SHAKE_BAND_SAFETY = 1.5;
/** A leaning cue keeps both battlers, to their outer edge, inside this NDC |x|. */
export const FRAME_SIDE_NDC = 0.985;
/** A final tilt correction smaller than this (NDC) is skipped. */
export const TILT_EPS_NDC = 1e-4;
// #endregion

// #region constants — shot camera vs tree crowns (implementation values, IMPLEMENTATION-NOTES Part 4, H11)
/** A battle / inspector camera stops this far (m) in front of the first crown between it and the orbit centre. */
export const CROWN_MARGIN_M = 0.4;
/** ... but never closer to the orbit centre than this (m). */
export const MIN_SHOT_DISTANCE_M = 3;
/** A battle camera leaves a crown it stands in by steps of this share of its distance. */
export const CROWN_STEP = 0.04;
// #endregion

// #region constants — first-person view (client NPC-voice build, IMPLEMENTATION-NOTES "First-person view")
/**
 * Eye height above the followed actor's feet (m), and how far in front of the body's axis the camera sits (m). The
 * people (stage/actors.ts) are 1.70 to 1.85 m with their hair, head joint at 1.17 m: the face is up to 0.35 m in front of the axis, the
 * eyes ~1.4 m up. The camera sits just in front of the face (the client also hides the player's own body).
 */
export const FP_EYE_HEIGHT_M = 1.4;
export const FP_EYE_FORWARD_M = 0.4;
/** Vertical FOV (degrees) and near plane (m) while in first person (the diorama's 28° / 0.5 m are restored after). */
export const FP_FOV_V = 70;
export const FP_NEAR_M = 0.08;
/** The near plane (m) under a cutscene's lens: it films what is held in a hand. */
export const CINE_NEAR_M = 0.12;
/** Pitch clamp (degrees). */
export const FP_PITCH_MAX = 80;
// #endregion

// #region constants: the adventure view (render IMPLEMENTATION-NOTES "The adventure view")
/**
 * The world seen from behind the trainer instead of from above: the same orbit as the diorama (heading, drag, spring), at a
 * low pitch through a wider lens, aimed at the chest, so there is a horizon and a sky. Distance (m) by zoom stop.
 */
export const ADVENTURE_PITCH = -15;
export const ADVENTURE_FOV_V = 44;
export const ADVENTURE_DISTANCE = [6.5, 9.5, 14] as const;
/** The orbit centre above the feet (m): the trainer stands in the lower half of the frame, the way ahead in the upper. */
export const ADVENTURE_LIFT_M = 1.7;
/** A vertical drag tilts it between these (degrees). */
export const ADVENTURE_PITCH_MIN = -58;
export const ADVENTURE_PITCH_MAX = -7;
/** Changing between the views (ms). */
export const VIEW_EASE_MS = 700;
/** The camera stays this far (m) above the ground under it and under its line to the trainer; how fast (1/s) it rises and sinks. */
export const ADVENTURE_CLEAR_M = 0.7;
export const ADVENTURE_RISE_RATE = 14;
export const ADVENTURE_SINK_RATE = 2.5;
/**
 * In a room (a town's pocket) the lens comes nearer instead of climbing whatever stands higher than `bank` over the floor behind the
 * door: a town's wall stands on a ridge of the ground itself, and from its crest one looked down past a slope of mud into the shop. It
 * stays `gap` before the ridge, never nearer to the trainer than `near` (m along the line), and looks for it every `step`.
 */
export const ADVENTURE_ROOM = Object.freeze({ bank: 1.2, gap: 0.9, near: 4.5, step: 0.25 });
/** A lift smaller than this (m) is not applied. */
const LIFT_EPS_M = 1e-3;
/** The view turns after the trainer as they walk: at most this fast (rad/s, walking straight across the picture), after a drag it waits (ms). */
export const ADVENTURE_TURN_RATE = 0.75;
export const ADVENTURE_TURN_HOLD_MS = 1600;
/** Points of the line camera to trainer that are held above the ground. */
const ADVENTURE_RAY = [1, 0.8, 0.6, 0.4] as const;
/** ... and in a battle, whose shot is lower and looks at the ring itself: only the outer end. */
const BATTLE_RAY = [1, 0.75] as const;
/** The battle camera stays this far (m) over the ground: small creatures are looked at from low and close. */
const BATTLE_CLEAR_M = 0.45;
/** The shake's head-room (`FRAME_SHAKE_MARGIN`, a share of the height) in NDC. */
const SHAKE_NDC = 2 * FRAME_SHAKE_MARGIN;
// #endregion

// #region constants: Ewa Utopia's aim and catch camera (render IMPLEMENTATION-NOTES "Aim and catch camera")
/**
 * Over the shoulder while a trainer aims an orb: the eye this far behind the feet, to the right and up (m), looking
 * `SHOULDER_LOOK_M` ahead along the aim; its lens; the ease in and out (ms).
 */
export const SHOULDER_BACK_M = 4.4;
export const SHOULDER_SIDE_M = 1.5;
export const SHOULDER_UP_M = 2.6;
export const SHOULDER_LOOK_M = 12;
export const SHOULDER_LOOK_UP_M = 1.1;
export const SHOULDER_FOV_V = 48;
/** How much of the aim's pitch tilts the look (the rest the arc shows). */
export const SHOULDER_PITCH_GAIN = 0.5;
export const SHOULDER_EASE_MS = 240;
/** Watching an orb wobble: the orbit centre pulled this share toward it, the distance eased to `WATCH_DISTANCE_M`. */
export const WATCH_PULL = 1;
export const WATCH_DISTANCE_M = 9;
export const WATCH_EASE_MS = 600;
// #endregion

// #region constants — §10.7.2 shake (amp · 0.4° roll; oscillator rates/phases are implementation values)
/** Roll added to a shake: amp · 0.4 degrees per world unit. */
export const SHAKE_ROLL_DEG = 0.4;
/** `20-client.md` SHAKE_AMP ≤ 0.5 u: larger requests are clamped. */
export const SHAKE_AMP_MAX = 0.5;
/** Deterministic oscillator rates (Hz) and phases (rad) for pitch / yaw / roll (no Math.random, §10 NN 10). */
export const SHAKE_HZ = [13, 17, 11] as const;
export const SHAKE_PHASE = [0, 1.3, 2.1] as const;
/** A staged shot (`cine`) stands 2 to 5 m from its subject: the shake keeps this share of its size there. */
export const CINE_SHAKE = 0.3;
// #endregion

const DEG = Math.PI / 180;
const TAU = Math.PI * 2;

/** The §10.7.1 heading yaw in radians; `baseDeg` is the diorama yaw base (Phase A: a hall's axis, `setYawBase`). */
export function headingYaw(h: number, baseDeg: number = YAW_BASE): number {
  return (baseDeg + HEADING_STEP * h) * DEG;
}

/** §10.7.1 camera offset from the target at pitch −52°: height `d·sin 52°`, horizontal `d·cos 52°`. */
export function dioramaOffset(distance: number): { readonly height: number; readonly horizontal: number } {
  return { height: distance * Math.sin(-PITCH * DEG), horizontal: distance * Math.cos(-PITCH * DEG) };
}

function smooth(x: number): number { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); }

/** Shortest signed angular difference b − a in (−π, π]. */
function angleDelta(a: number, b: number): number {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d <= -Math.PI) d += TAU;
  return d;
}

/**
 * One critically damped spring axis step (semi-implicit Euler, §10.7.1): v first, then x with the new v. A frame
 * longer than SPRING_MAX_STEP_S runs as equal sub-steps: one step of dt ≥ τ diverges (at 250 ms the target flew
 * hundreds of metres off and went NaN — a black canvas that never recovered). Identical for dt ≤ 1/60 s.
 */
export function springStep(x: number, v: number, target: number, dtS: number, out: { x: number; v: number }): { x: number; v: number } {
  const w = 1 / SPRING_TAU;
  const n = dtS > SPRING_MAX_STEP_S ? Math.ceil(dtS / SPRING_MAX_STEP_S) : 1;
  const h = dtS / n;
  let px = x;
  let pv = v;
  for (let i = 0; i < n; i++) {
    pv = pv - (2 * w * pv + w * w * (px - target)) * h;
    px = px + pv * h;
  }
  out.v = pv;
  out.x = px;
  return out;
}

/** A staged shot (`DioramaRig.cine`). `fov`: vertical, degrees; `roll`: radians; `k`: 0 the rig's own pose … 1 the shot. */
export interface CineShot {
  readonly pos: Vector3; readonly look: Vector3; fov: number; roll: number; k: number;
  /**
   * A cutscene's shot (stage/scenePlayer.ts): what the shadows, the depth of field, the grass and the rain centre on is
   * `focus` instead of `look`, so a lens on the horizon leaves them with the cast, and nothing before it is dithered away.
   */
  free: boolean; readonly focus: Vector3;
  /** Photo mode: a tree between this free lens and `focus` steps aside, as it does while playing. */
  clear?: boolean;
}

/** Feet lookup (ActorPool.feetOf). */
export type FeetResolver = (actorId: string, out: Vector3) => Vector3 | null;
/** How far the feet float above the ground (CharacterPool.liftOf: a jump's hop, a glide), included in the feet. */
export type LiftResolver = (actorId: string) => number;
/**
 * The head while the body emotes (`CharacterPool.emoteHead`): the joint's world position, its upright offset above the
 * feet and its rotation from upright; returns the emote weight (0 = upright, nothing written).
 */
export type EmoteHeadResolver = (actorId: string, outHead: Vector3, outPivot: Vector3, outQ: Quaternion) => number;

export interface DioramaRigOptions {
  readonly effects: () => EffectsFlags;
  readonly feet?: FeetResolver;
  /**
   * The lift inside the feet: the camera springs toward the ground under them and rides the lift unsmoothed, so a
   * 0.6 s hop moves it in step (the 0.12 s spring reached 2/3 of a hop's height, late). Absent = all of it springs.
   */
  readonly lift?: LiftResolver;
  /** First person rides the followed body's head through every emote; absent = always upright. */
  readonly emoteHead?: EmoteHeadResolver;
  /** Called when a heading/zoom ease ends (§10.7.1's `csm.updateFrustums()`; the cached sun shadows need none). */
  readonly onSettled?: () => void;
  /** Slow-mo request from a `ko` cue (the host coerces it through `setTimeScale`, §10.8.4). */
  readonly onSlowmo?: (scale: number, ms: number) => void;
  /** Ground height (m) under a point of the loaded zone, for the adventure view's low camera; null / absent = no ground known. */
  readonly ground?: (x: number, z: number) => number | null;
  /** Tree crowns of the loaded zone (the collider's `crownClearance`); null / absent = none (H11). */
  readonly occluders?: () => CameraOccluders | null;
}

/** What a shot camera avoids: the parameter t ∈ [0, 1] where the segment a → b first enters a crown (1 = clear). */
export interface CameraOccluders {
  crownClearance(ax: number, ay: number, az: number, bx: number, by: number, bz: number): number;
  /** Whether a point lies inside a crown. */
  inCrown?(x: number, y: number, z: number): boolean;
}

type Mode = 'diorama' | 'battle' | 'inspect';
/** The cues that aim at a battler the stage names (`setCueTarget`). */
export type CueAim = 'attacker' | 'defender' | 'ko' | 'throw';
interface CueSubject extends CloseSubject { known: boolean }
const newSubject = (): CueSubject => ({ feet: new Vector3(), h: NOMINAL_BATTLER_HEIGHT_M, w: NOMINAL_BATTLER_HEIGHT_M, l: NOMINAL_BATTLER_HEIGHT_M, fx: 0, fz: 1, card: false, known: false });
/** Two nominal bodies, until the stage reports who stands there. */
function nominalSubjects(nearH: number, farH: number, nearAlong: number, farAlong: number): ShotSubject[] {
  return [{ side: 0, along: -nearAlong, lateral: 0, h: nearH, w: nearH, l: nearH, card: false }, { side: 1, along: farAlong, lateral: 0, h: farH, w: farH, l: farH, card: false }];
}
const UP = new Vector3(0, 1, 0);

const _pos = new Vector3();
const _sideAt = new Vector3();
const _feet = new Vector3();
const _spring = { x: 0, v: 0 };
const _dolly = new Vector3();
const _headPos = new Vector3();
const _headPivot = new Vector3();
const _headQ = new Quaternion();
const _band = new Vector3();
const _rows = { feet: 0, top: 0, side: 0 };
const _clear = new Vector3();
const _cineFrom = new Vector3();
const _cineLook = new Vector3();
const _fwdBand = new Vector3();
const _eye = new Vector3();
const _look = new Vector3();

export class DioramaRig implements CameraRig {
  readonly focus = new Vector3();
  // diorama state
  private heading: 0 | 1 | 2 | 3 = 0;
  private yawBase: number = YAW_BASE;
  private zoom: 0 | 1 | 2 = DEFAULT_ZOOM_STOP;
  private yaw = headingYaw(0);
  private yawFrom = this.yaw;
  private yawTo = this.yaw;
  private yawT = 1;
  private dist: number = DISTANCE[DEFAULT_ZOOM_STOP];
  private distFrom = this.dist;
  private distTo = this.dist;
  private distT = 1;
  private followed: string | null = null;
  private readonly goal = new Vector3();
  private readonly target = new Vector3();
  /** the followed actor's lift this frame (m), added to the orbit centre on top of the sprung target */
  private followLift = 0;
  private readonly vel = new Vector3();
  // shot state (battle / inspect)
  private mode: Mode = 'diorama';
  /** which kind of shot is on (or was, while it blends out) */
  private shotKind: 'battle' | 'inspect' = 'battle';
  private readonly shot: OrbitPose = { center: new Vector3(), yaw: 0, pitch: 0, distance: 0 };
  private readonly shotFocus = new Vector3();
  private blend = 0;              // 0 diorama … 1 shot
  private blendFrom = 0;
  private blendTo = 0;
  private blendMs = 0;
  private blendT = 0;
  // battle framing above the DOM panel (T2): insets as shares of the viewport height, subject heights, eased result
  private insetTop = 0;
  private insetBottom = PANEL_DEFAULT_FRACTION;
  private subjects: ShotSubject[] = nominalSubjects(NOMINAL_BATTLER_HEIGHT_M, NOMINAL_BATTLER_HEIGHT_M, BATTLER_SEPARATION / 2, BATTLER_SEPARATION / 2);
  private aspect: number = NOMINAL_ASPECT;
  private readonly framing: Framing = newFraming();
  /** the framing the shot shows now, and the two ends of the ease between two of them */
  private readonly shown: Framing = newFraming();
  private readonly frameFrom: Framing = newFraming();
  private readonly frameTo: Framing = newFraming();
  /** the battle's own yaw (the diorama heading it began on; rad) */
  private battleYaw = 0;
  private frameT = 1;
  private frameMs: number = FRAMING_EASE_MS;
  private cueScale = 1;
  // the battle camera's own orbit on top of the battle pose (rad): the idle sweep and the player's drag
  private sweepOn = false;
  private battleOrbit = 0;
  private sweepClock = 0;
  private sinceDrag: number = BATTLE_DRAG_HOLD_MS;
  // the PvP arena (setArenaFraming): its battle framing and wider lens; the lens of the current / last shot
  private arena = false;
  // a giant raid (setGiantFraming): the low look-up shot at the giant through GIANT_FOV_V
  private giant = false;
  private shotFov: number = FOV_V;
  // cue
  private cueWork: CameraWork | null = null;
  private cueT = 0;
  private cueIn = 0;
  private cueHold = 0;
  private readonly cueTarget = new Vector3();
  private readonly cueSubjects: Record<CueAim, CueSubject> = { attacker: newSubject(), defender: newSubject(), ko: newSubject(), throw: newSubject() };
  // a close shot (`CameraWork.cut`): staged over the battle pose the way `cine` is, by its own envelope
  private cutWork: CameraWork | null = null;
  private cutT = 0;
  private cutHold = 0;
  private cutIn = 0;
  private cutSubject: CueSubject = this.cueSubjects.attacker;
  private readonly cutShot: CineShot = { pos: new Vector3(), look: new Vector3(), fov: FOV_V, roll: 0, k: 0, free: false, focus: new Vector3() };
  // shake
  private shakeAmp = 0;
  private shakeMs = 0;
  private shakeLeft = 0;
  private shakeClock = 0;
  private settledPending = false;
  // first person: the look the client sets each frame (null = the diorama); the lens it last applied
  private fp: { yaw: number; pitch: number } | null = null;
  private fpLens = false;
  private fpActive = false;   // whether the last update posed the eye in first person (the occluder fade is off then)
  private dioramaNear = 0;
  // Ewa Utopia: the aim over the shoulder (diorama yaw convention) and the watched point (an orb), each eased in and out
  private shoulder: { yaw: number; pitch: number } | null = null;
  private shoulderK = 0;
  private readonly watchPoint = new Vector3();
  private shoulderYaw = 0;
  private shoulderPitch = 0;
  private watching = false;
  private watchK = 0;
  // the adventure view: on / off, its ease (0 the diorama … 1 the view), its tilt and how far the ground lifts the camera
  private adventure = false;
  private adventureK = 0;
  private adventurePitch: number = ADVENTURE_PITCH * DEG;
  private groundLift = 0;
  // a room: whether the trainer stands in one, and the share of the distance the ridge behind its door leaves
  private indoors = false;
  private roomK: number | null = 1;
  private sinceTurn: number = ADVENTURE_TURN_HOLD_MS;
  private frameDtS = 0;
  // blended pose (exposed for tests / HUD)
  private readonly pose: OrbitPose = { center: new Vector3(), yaw: 0, pitch: PITCH * DEG, distance: DISTANCE[DEFAULT_ZOOM_STOP] };

  /**
   * A staged shot over whatever the rig would show (stage/cinema.ts: the Majin / Tenjin transformation, the trainers'
   * face-off): the owner writes `pos`, `look`, `fov` and `roll` every frame and `k` (1 = the shot, 0 = the rig's own pose).
   * In between the camera swings round `look` (angle, radius and height eased apart) so it never flies through the subject.
   */
  readonly cine: CineShot = { pos: new Vector3(), look: new Vector3(), fov: FOV_V, roll: 0, k: 0, free: false, focus: new Vector3() };

  constructor(readonly camera: PerspectiveCamera, private readonly o: DioramaRigOptions) {
    camera.fov = FOV_V;
    this.dioramaNear = camera.near;
    camera.updateProjectionMatrix();
    this.update(0);
  }

  // ---- §10.7.2 -------------------------------------------------------------------------------------------------

  /**
   * First-person view: `view` = the look (yaw in the diorama convention — forward is (−sin yaw, −cos yaw) — and pitch
   * in radians, clamped to ±FP_PITCH_MAX); null = back to the diorama. Applies only to the diorama pose of a followed
   * actor: a battle / inspector shot blends from and releases to the diorama as before (the client turns first person
   * off for those).
   */
  setFirstPerson(view: { readonly yaw: number; readonly pitch: number } | null): void {
    if (view === null || !Number.isFinite(view.yaw) || !Number.isFinite(view.pitch)) {
      this.fp = null;
      return;
    }
    const lim = FP_PITCH_MAX * DEG;
    const pitch = Math.max(-lim, Math.min(lim, view.pitch));
    if (this.fp === null) this.fp = { yaw: view.yaw, pitch };
    else {
      this.fp.yaw = view.yaw;
      this.fp.pitch = pitch;
    }
  }

  get firstPerson(): boolean { return this.fp !== null; }
  /** True when the last `update` posed the eye in first person (a look is set, diorama mode, no shot, a followed actor). */
  get firstPersonActive(): boolean { return this.fpActive; }

  /**
   * Ewa Utopia's aim (render IMPLEMENTATION-NOTES "Aim and catch camera"): over the followed actor's right shoulder,
   * looking along `view` (diorama yaw convention: forward is (−sin yaw, −cos yaw); pitch in radians, up positive);
   * null eases back to the diorama. Only in the diorama pose (a battle shot or first person win).
   */
  setShoulder(view: { readonly yaw: number; readonly pitch: number } | null): void {
    if (view === null || !Number.isFinite(view.yaw) || !Number.isFinite(view.pitch)) { this.shoulder = null; return; }
    if (this.shoulder === null) this.shoulder = { yaw: view.yaw, pitch: view.pitch };
    else { this.shoulder.yaw = view.yaw; this.shoulder.pitch = view.pitch; }
  }

  /** The adventure view (from behind the trainer, a horizon in the picture) or the diorama from above; `ms` 0 = at once. */
  setAdventure(on: boolean, ms: number = VIEW_EASE_MS): void {
    this.adventure = on;
    if (!(ms > 0)) this.adventureK = on ? 1 : 0;
  }

  get adventureOn(): boolean { return this.adventure; }
  /** 0 = the diorama … 1 = the adventure view, 0 as a battle / inspector shot blends in. */
  get adventureBlend(): number { return smooth(this.adventureK) * (1 - this.blend); }

  /** A vertical drag in the adventure view: tilts it by `rad` (up positive) within its limits. */
  tiltBy(rad: number): void {
    if (!this.adventure || this.mode !== 'diorama' || !Number.isFinite(rad)) return;
    this.adventurePitch = Math.min(ADVENTURE_PITCH_MAX * DEG, Math.max(ADVENTURE_PITCH_MIN * DEG, this.adventurePitch + rad));
  }

  /** The adventure view's tilt itself (a town's arrival view), kept until the next drag; null = its own. */
  tiltTo(rad: number | null): void {
    const r = rad ?? ADVENTURE_PITCH * DEG;
    if (Number.isFinite(r)) this.adventurePitch = Math.min(ADVENTURE_PITCH_MAX * DEG, Math.max(ADVENTURE_PITCH_MIN * DEG, r));
  }

  /**
   * Per frame while the trainer walks (`heading`: the way they go, diorama yaw convention: forward is (−sin, −cos)): the
   * adventure view swings round behind them, fastest for a walk across the picture, not at all toward or away from the lens.
   */
  trail(heading: number, dtMs: number): void {
    if (!this.adventure || this.mode !== 'diorama' || this.yawT < 1 || !Number.isFinite(heading) || !(dtMs > 0)) return;
    this.sinceTurn += dtMs;
    if (this.sinceTurn < ADVENTURE_TURN_HOLD_MS) return;
    const held = this.sinceTurn;
    this.orbitBy(Math.sin(angleDelta(this.yaw, heading)) * ADVENTURE_TURN_RATE * (dtMs / 1000));
    this.sinceTurn = held;
  }

  /** The overworld lens now (degrees): the diorama's, or on its way to the adventure view's. */
  private worldFov(): number { return FOV_V + (ADVENTURE_FOV_V - FOV_V) * smooth(this.adventureK); }

  /** Whether the trainer stands in a town's room now (`ADVENTURE_ROOM`); the first frame in or out is a door, and jumps. */
  setIndoors(on: boolean): void {
    if (on === this.indoors) return;
    this.indoors = on; this.roomK = null;
  }

  /** The share (0..1) of the way from the orbit's centre to the camera that lies before the first ridge. Zero allocation. */
  private roomLeaves(): number {
    const ground = this.o.ground; const c = this.pose.center; const p = this.camera.position; const R = ADVENTURE_ROOM;
    const dx = p.x - c.x; const dz = p.z - c.z; const len = Math.hypot(dx, dz); const floor = ground?.(c.x, c.z) ?? null;
    if (ground === undefined || floor === null || !(len > R.near)) return 1;
    for (let m = R.near; m < len + R.gap; m += R.step) {
      const g = ground(c.x + (dx * m) / len, c.z + (dz * m) / len);
      if (g !== null && g > floor + R.bank) return Math.min(1, Math.max(R.near, m - R.gap) / len);
    }
    return 1;
  }

  /** The low camera stays above the ground it stands on and looks over: raised at once, lowered slowly. */
  private clearGround(k: number, ray: readonly number[], over: number): void {
    const ground = this.o.ground;
    let need = 0;
    if (ground !== undefined) {
      const c = this.pose.center; const p = this.camera.position;
      for (const t of ray) {
        const g = ground(c.x + (p.x - c.x) * t, c.z + (p.z - c.z) * t);
        if (g === null || !Number.isFinite(g)) continue;
        need = Math.max(need, (g + over - (c.y + (p.y - c.y) * t)) / t);
      }
    }
    const rate = need > this.groundLift ? ADVENTURE_RISE_RATE : ADVENTURE_SINK_RATE;
    this.groundLift += (need - this.groundLift) * (1 - Math.exp(-this.frameDtS * rate));
    if (this.groundLift > LIFT_EPS_M) this.camera.position.y += this.groundLift * k;
  }

  /** Ewa Utopia's catch: the diorama leans in toward `p` (an orb wobbling on the ground); null eases back. */
  setWatch(p: { readonly x: number; readonly y: number; readonly z: number } | null): void {
    if (p === null || !Number.isFinite(p.x) || !Number.isFinite(p.y) || !Number.isFinite(p.z)) { this.watching = false; return; }
    this.watchPoint.set(p.x, p.y, p.z);
    this.watching = true;
  }

  /** The aim (`shoulder`) and the watch (`watch`) on top of the composed diorama pose (b = 0 only). Zero allocation. */
  private applyAimAndWatch(dt: number): void {
    this.shoulderK = Math.max(0, Math.min(1, this.shoulderK + (this.shoulder !== null ? 1 : -1) * dt / SHOULDER_EASE_MS));
    this.watchK = Math.max(0, Math.min(1, this.watchK + (this.watching ? 1 : -1) * dt / WATCH_EASE_MS));
    if (this.watchK > 0) {
      const k = smooth(this.watchK);
      this.pose.center.lerp(this.watchPoint, WATCH_PULL * k);
      this.pose.distance += (WATCH_DISTANCE_M - this.pose.distance) * k;
      orbitPosition(this.pose, this.camera.position);
      this.camera.lookAt(this.pose.center);
    }
    if (this.shoulderK > 0 && this.followed !== null) {
      const k = smooth(this.shoulderK);
      const v = this.shoulder;
      if (v !== null) { this.shoulderYaw = v.yaw; this.shoulderPitch = v.pitch; }
      const fx = -Math.sin(this.shoulderYaw); const fz = -Math.cos(this.shoulderYaw);
      const base = this.focus.y + this.followLift;
      _eye.set(this.focus.x - fx * SHOULDER_BACK_M - fz * SHOULDER_SIDE_M, base + SHOULDER_UP_M, this.focus.z - fz * SHOULDER_BACK_M + fx * SHOULDER_SIDE_M);
      _look.set(this.focus.x + fx * SHOULDER_LOOK_M, base + SHOULDER_LOOK_UP_M + Math.tan(this.shoulderPitch) * SHOULDER_LOOK_M * SHOULDER_PITCH_GAIN, this.focus.z + fz * SHOULDER_LOOK_M);
      _pos.copy(this.camera.position);
      this.camera.position.lerpVectors(_pos, _eye, k);
      _dolly.copy(this.pose.center).lerp(_look, k);
      this.camera.lookAt(_dolly);
      this.setFov(this.worldFov() + (SHOULDER_FOV_V - this.worldFov()) * k);
    }
    this.camera.updateMatrixWorld();
  }

  /** True while the aim camera is (even partly) in. */
  get aiming(): boolean { return this.shoulderK > 0; }

  /** Switches the lens between the diorama's (28°, near 0.5 m) and first person's (70°, near 0.08 m). */
  private applyLens(fp: boolean): void {
    if (fp === this.fpLens) return;
    this.fpLens = fp;
    this.camera.fov = fp ? FP_FOV_V : FOV_V;
    this.camera.near = fp ? FP_NEAR_M : this.dioramaNear;
    this.camera.updateProjectionMatrix();
  }

  setHeading(h: 0 | 1 | 2 | 3): void {
    // a free orbit (`orbitBy`) can leave the yaw between headings: the same index then still eases back onto the grid
    if (this.mode !== 'diorama' || (h === this.heading && Math.abs(angleDelta(this.yawTo, headingYaw(h, this.yawBase))) < ON_GRID_RAD)) return;
    this.heading = h;
    this.yawFrom = this.yaw;
    this.yawTo = this.yaw + angleDelta(this.yaw, headingYaw(h, this.yawBase));
    this.yawT = 0;
  }

  /**
   * A drag over the canvas: turns the diorama yaw by `rad` at once (no ease; the drag itself is the motion). The
   * heading index follows the nearest 90° step, so the rotate keys and the hall / interior logic keep working.
   */
  orbitBy(rad: number): void {
    if (!Number.isFinite(rad) || rad === 0) return;
    if (this.mode === 'battle') {
      // a battle shot: the drag turns the camera around the arena centre, within BATTLE_DRAG_MAX_DEG of the battle pose
      const lim = BATTLE_DRAG_MAX_DEG * DEG;
      this.battleOrbit = Math.min(lim, Math.max(-lim, this.battleOrbit + rad));
      this.sinceDrag = 0;
      return;
    }
    if (this.mode !== 'diorama') return;
    this.sinceTurn = 0;
    this.yaw = this.yawTo + rad;
    this.yawFrom = this.yawTo = this.yaw;
    this.yawT = 1;
    const k = Math.round(angleDelta(headingYaw(0, this.yawBase), this.yaw) / (HEADING_STEP * DEG));
    this.heading = (((k % HEADINGS) + HEADINGS) % HEADINGS) as 0 | 1 | 2 | 3;
  }

  /**
   * Phase A: the diorama yaw base in degrees (headings become base + 90°·k; the current heading index is kept); null
   * restores the default diagonal. Eases like a heading turn; during a battle / inspector shot the new yaw applies to
   * the diorama pose the shot releases to (the shot itself keeps the yaw it was built from).
   */
  setYawBase(deg: number | null): void {
    const b = deg === null || !Number.isFinite(deg) ? YAW_BASE : deg;
    if (b === this.yawBase) return;
    this.yawBase = b;
    this.yawFrom = this.yaw;
    this.yawTo = this.yaw + angleDelta(this.yaw, headingYaw(this.heading, b));
    this.yawT = 0;
  }

  /** The diorama yaw base in degrees (YAW_BASE unless a hall set its axis). */
  get yawBaseDeg(): number { return this.yawBase; }

  setZoomStop(z: 0 | 1 | 2): void {
    if (this.mode !== 'diorama' || z === this.zoom) return;
    this.zoom = z;
    this.distFrom = this.dist;
    this.distTo = DISTANCE[z];
    this.distT = 0;
  }

  private liftOf(actorId: string): number {
    const m = this.o.lift?.(actorId) ?? 0;
    return Number.isFinite(m) && m > 0 ? m : 0;
  }

  follow(actorId: string | null): void {
    if (this.mode !== 'diorama') return;
    this.followed = actorId;
    if (actorId !== null && this.o.feet?.(actorId, _feet)) {
      this.focus.copy(_feet);
      this.followLift = this.liftOf(actorId);
      _feet.y -= this.followLift;
      this.goal.copy(_feet); this.target.copy(_feet); this.vel.set(0, 0, 0);
    }
  }

  pushIn(target: { readonly x: number; readonly z: number }, ms: number): void {
    _pos.set(target.x, this.focus.y, target.z);
    if (this.ringAt !== null && Math.hypot(this.ringAt.x - target.x, this.ringAt.z - target.z) < RING_DIAMETER) _pos.copy(this.ringAt);
    battlePose(_pos, this.yawTo, this.shot);
    this.battleYaw = this.yawTo;
    // T2: everyone in the screen band above the DOM battle panel, nobody behind anybody (`sideShot`)
    this.shotFov = this.lens();
    this.solveFraming();
    copyFraming(this.framing, this.frameTo);
    this.frameT = 1;
    this.showFraming(this.framing);
    this.shotFocus.copy(_pos);
    this.battleOrbit = 0; this.sweepClock = 0; this.sinceDrag = BATTLE_DRAG_HOLD_MS;
    this.enterShot('battle', ms);
    this.cueWork = null; this.cutWork = null;
    for (const k of ['attacker', 'defender', 'ko', 'throw'] as const) { this.cueSubjects[k].feet.copy(_pos); this.cueSubjects[k].known = false; }
  }

  /**
   * Stage → rig: the ring's own centre and floor once it is laid (null: gone). It is seated on the ground under all of it, and in a hall it is pulled in,
   * so the player's feet are not its height: framed from those, the battlers stood too high in the picture on uneven ground. Call it as the
   * push-in starts (the shot moves with it).
   */
  setRing(at: Readonly<Vector3> | null): void {
    this.ringAt = at === null ? null : new Vector3().copy(at as Vector3);
    if (this.ringAt === null || this.mode !== 'battle') return;
    this.shot.center.copy(this.ringAt); this.shotFocus.copy(this.ringAt);
  }
  private ringAt: Vector3 | null = null;

  release(ms: number): void {
    if (this.mode === 'diorama') return;
    this.mode = 'diorama';
    this.cueWork = null; this.cutWork = null;
    this.startBlend(0, ms);
    if (this.followed !== null && this.o.feet?.(this.followed, _feet)) this.goal.copy(_feet);
  }

  shake(amp: number, ms: number): void {
    if (!this.o.effects().shake) return;   // §10.7.2 / Pillar 8: returns before writing anything
    const a = Math.min(SHAKE_AMP_MAX, Math.max(0, Number.isFinite(amp) ? amp : 0));
    if (a <= 0 || !(ms > 0)) return;
    this.shakeAmp = a;
    this.shakeMs = ms;
    this.shakeLeft = ms;
  }

  /**
   * A battle cue (`CAMERA_WORK`). A row with a `cut` goes to a close shot of its battler (the attacker, the one hit, the one
   * that falls) when the arena has room for one, else leans the held shot. With `effects.shake` off (reduced motion, or
   * the player's own setting) the camera keeps still; the slow-motion has its own switch.
   */
  cue(kind: CueKind, ms: number): void {
    if (this.mode !== 'battle') return;
    const w = CAMERA_WORK[kind];
    if (w.slowmo !== null && this.o.effects().slowmo) this.o.onSlowmo?.(w.slowmo.scale, w.slowmo.ms);
    if (!this.o.effects().shake) return;
    if (w.shake !== null) this.shake(w.shake.amp, w.shake.ms);
    const s = kind === 'attacker' || kind === 'close' ? this.cueSubjects.attacker : kind === 'ko' ? this.cueSubjects.ko : kind === 'throw' ? this.cueSubjects.throw : this.cueSubjects.defender;
    if (w.cut !== null && s.known && !this.giant && this.subjects.length === 2) {
      // from one close shot to the next is a cut; from the battle pose it eases in when the row says so
      this.cutIn = this.cutShot.k > 0 ? 0 : w.cut.inMs;
      this.cutWork = w; this.cutSubject = s; this.cutT = 0;
      this.cutHold = ms > 0 ? ms : w.hold;
      this.cueWork = null;
      return;
    }
    if (this.cutWork !== null) return;          // a close shot has the camera: it is not leaned on
    this.cueWork = w;
    this.cueT = 0;
    this.cueIn = cueInMs(w);
    this.cueHold = ms > 0 ? Math.max(0, ms - this.cueIn) : w.hold;
    this.cueTarget.copy(kind === 'wide' ? this.shot.center : s.feet);
  }

  /** The close shot this frame: its envelope, its creep and its place round the battler as it moves. Zero allocation. */
  private stepCut(dt: number): void {
    const w = this.cutWork; const c = this.cutShot;
    if (w === null || w.cut === null || this.mode !== 'battle') { c.k = 0; return; }
    this.cutT += dt;
    const end = this.cutIn + this.cutHold;
    if (this.cutT >= end + w.cut.outMs) { this.cutWork = null; c.k = 0; return; }
    c.k = this.cutT < this.cutIn ? smooth(this.cutT / this.cutIn) : this.cutT <= end ? 1 : 1 - smooth((this.cutT - end) / w.cut.outMs);
    forwardOfYaw(this.battleYaw, _fwdBand);
    const a = CLOSE_CARD_DEG * DEG; const rx = -_fwdBand.z; const rz = _fwdBand.x;
    const mid = this.insetBottom - this.insetTop;          // NDC y of the middle of the band between the insets
    c.fov = closeShot(this.cutSubject, w.cut, this.cutT / Math.max(1, end), rx, rz,
      rx * Math.sin(a) - _fwdBand.x * Math.cos(a), rz * Math.sin(a) - _fwdBand.z * Math.cos(a), mid, this.shot.center.x, this.shot.center.z, c.pos, c.look);
    c.focus.copy(this.cutSubject.feet);
  }

  update(dtMs: number): void {
    const dt = Number.isFinite(dtMs) && dtMs > 0 ? dtMs : 0;
    const dtS = dt / 1000;
    this.frameDtS = dtS;
    if (this.adventure ? this.adventureK < 1 : this.adventureK > 0) {
      this.adventureK = Math.min(1, Math.max(0, this.adventureK + (this.adventure ? 1 : -1) * dt / VIEW_EASE_MS));
    }
    const settledBefore = this.yawT >= 1 && this.distT >= 1;

    // follow: focus = feet; dead-zone goal; critically damped target
    if (this.followed !== null && this.o.feet?.(this.followed, _feet)) {
      this.focus.copy(_feet);
      const dx = _feet.x - this.goal.x; const dz = _feet.z - this.goal.z;
      const d = Math.hypot(dx, dz);
      if (d > DEAD_ZONE) { const k = (d - DEAD_ZONE) / d; this.goal.x += dx * k; this.goal.z += dz * k; }
      this.followLift = this.liftOf(this.followed);
      this.goal.y = _feet.y - this.followLift;
    } else {
      this.followLift = 0;
    }
    springStep(this.target.x, this.vel.x, this.goal.x, dtS, _spring); this.target.x = _spring.x; this.vel.x = _spring.v;
    springStep(this.target.y, this.vel.y, this.goal.y, dtS, _spring); this.target.y = _spring.x; this.vel.y = _spring.v;
    springStep(this.target.z, this.vel.z, this.goal.z, dtS, _spring); this.target.z = _spring.x; this.vel.z = _spring.v;

    // heading / zoom eases
    if (this.yawT < 1) { this.yawT = Math.min(1, this.yawT + dt / HEADING_TURN_MS); this.yaw = this.yawFrom + (this.yawTo - this.yawFrom) * smooth(this.yawT); }
    if (this.distT < 1) { this.distT = Math.min(1, this.distT + dt / ZOOM_MS); this.dist = this.distFrom + (this.distTo - this.distFrom) * smooth(this.distT); }
    if (!settledBefore && this.yawT >= 1 && this.distT >= 1) this.settledPending = true;

    // framing ease (a panel resize / a switch-in during the battle)
    if (this.frameT < 1) {
      this.frameT = Math.min(1, this.frameT + dt / Math.max(1, this.frameMs));
      lerpFraming(this.frameFrom, this.frameTo, smooth(this.frameT), _framing);
      this.showFraming(_framing);
    }

    // shot blend
    if (this.blendT < 1) {
      this.blendT = this.blendMs > 0 ? Math.min(1, this.blendT + dt / this.blendMs) : 1;
      this.blend = this.blendFrom + (this.blendTo - this.blendFrom) * smooth(this.blendT);
    }

    // the battle camera's own orbit: the player's drag holds, then it eases into the idle sweep (when on)
    if (this.mode === 'battle') {
      this.sinceDrag += dt;
      if (this.sweepOn && this.sinceDrag >= BATTLE_DRAG_HOLD_MS) {
        this.sweepClock += dt;
        const goal = (BATTLE_SWEEP_CENTER_DEG + BATTLE_SWEEP_AMP_DEG * Math.sin((TAU * this.sweepClock) / BATTLE_SWEEP_PERIOD_MS)) * DEG;
        this.battleOrbit += (goal - this.battleOrbit) * (1 - Math.exp(-dt / BATTLE_SWEEP_EASE_MS));
      }
    }

    // cue on top of the shot
    let push = 0; let orbit = 0; let aim = 0;
    const w = this.cueWork;
    if (w !== null) {
      this.cueT += dt;
      const pe = cueEnvelope(this.cueT, this.cueIn, this.cueHold, w.push?.ms ?? 0);
      const oe = cueEnvelope(this.cueT, this.cueIn, this.cueHold, w.orbit?.ms ?? 0);
      push = (w.push?.share ?? 0) * this.shot.distance * pe;
      orbit = (w.orbit?.deg ?? 0) * DEG * oe;
      aim = pe * CUE_AIM;
      if (this.cueT >= cueTotalMs(this.cueIn, this.cueHold)) this.cueWork = null;
    }

    // blend the orbit parameters: diorama ↔ shot; a battle cue is scaled back until both battlers stay in the band
    // above the DOM panel (T2 / M2-battle-5: the impact push had put the near battler below the frame)
    const b = this.blend;
    let k = 1;
    // the shot's lens (the arena's wider one) blends with the shot; first person sets its own below
    if (!this.fpLens) { const w0 = this.worldFov(); this.setFov(w0 + (this.shotFov - w0) * b); }
    this.composePose(b, orbit, push, aim);
    const banded = this.mode === 'battle' && b > 0;
    if (w !== null && banded && this.bandSlack() < 0) {
      let lo = 0; let hi = 1;
      for (let i = 0; i < CUE_FIT_STEPS; i++) {
        const m = (lo + hi) / 2;
        this.composePose(b, orbit * m, push * m, aim * m);
        if (this.bandSlack() >= 0) lo = m; else hi = m;
      }
      k = lo;
      this.composePose(b, orbit * k, push * k, aim * k);
    }
    aim *= k;
    this.cueScale = k;
    // Ewa Utopia: the aim over the shoulder and the watched orb, in the plain diorama only
    if (b === 0 && this.mode === 'diorama' && this.fp === null) this.applyAimAndWatch(dt);
    else { this.shoulderK = 0; this.watchK = 0; }
    // the shake may use what is left of the band (a rotation of α moves NDC y by ≈ α / tan(fov/2))
    const shakeRoom = banded ? Math.max(0, this.bandSlack()) * Math.tan((this.camera.fov * DEG) / 2) / SHAKE_BAND_SAFETY : Number.POSITIVE_INFINITY;

    // DOF focus: the feet in the diorama (held when nothing is followed), the shot's focus (arena centre /
    // inspected creature, pulled toward the cue target) in a shot
    if (b > 0) {
      this.focus.lerpVectors(this.followed !== null ? this.focus : this.target, this.shotFocus, b);
      if (aim > 0) this.focus.lerp(this.cueTarget, aim * b);
    }

    // first person: the eye at the followed actor's head, looking along the client's yaw / pitch (focus stays the feet)
    const fpOn = this.fp !== null && this.mode === 'diorama' && b === 0 && this.followed !== null;
    this.applyLens(fpOn);
    this.fpActive = fpOn;
    if (fpOn) {
      const f = this.fp!;
      const fx = -Math.sin(f.yaw);
      const fz = -Math.cos(f.yaw);
      const cp = Math.cos(f.pitch);
      this.camera.position.set(this.focus.x + fx * FP_EYE_FORWARD_M, this.focus.y + FP_EYE_HEIGHT_M, this.focus.z + fz * FP_EYE_FORWARD_M);
      _pos.set(this.camera.position.x + fx * cp, this.camera.position.y + Math.sin(f.pitch), this.camera.position.z + fz * cp);
      this.camera.lookAt(_pos);
      // an emoting body: the eye stays on the face and turns with the head (a dab's nod, a breakdance's flips)
      const hw = this.o.emoteHead?.(this.followed!, _headPos, _headPivot, _headQ) ?? 0;
      if (hw > 0) {
        _pos.set(fx * FP_EYE_FORWARD_M, FP_EYE_HEIGHT_M, fz * FP_EYE_FORWARD_M).sub(_headPivot).applyQuaternion(_headQ);
        this.camera.position.lerp(_pos.add(_headPos), hw);
        this.camera.quaternion.premultiply(_headQ);
      }
      this.camera.updateMatrixWorld();
    }

    // a battle's close shot, under any staged sequence
    this.stepCut(dt);
    if (this.cutShot.k > 0 && b > 0 && !fpOn) { this.applyCine(this.cutShot); this.holdAboveGround(); }

    const cined = this.cine.k > 0 && !fpOn;
    // a cutscene films what is held in a hand: its lens may stand closer than the diorama's near plane
    const near = cined && this.cine.free ? CINE_NEAR_M : fpOn ? FP_NEAR_M : this.dioramaNear;
    if (near !== this.camera.near) { this.camera.near = near; this.camera.updateProjectionMatrix(); }
    if (cined) this.applyCine(this.cine);

    // shake: rotation about right/up after the pose, plus roll
    if (this.shakeLeft > 0) {
      if (!this.o.effects().shake) { this.shakeLeft = 0; }
      else {
        this.shakeLeft = Math.max(0, this.shakeLeft - dt);
        this.shakeClock += dtS;
        // first person: the eye is ~1.4 m from the feet; shake as at the diorama distance, not ~18× harder
        const fd = fpOn ? DISTANCE[DEFAULT_ZOOM_STOP] : Math.max(1, this.camera.position.distanceTo(this.focus));
        const mag = cined || this.cutShot.k > 0 ? this.shakeOffset * CINE_SHAKE : Math.min(this.shakeOffset, shakeRoom * fd);     // T2: never shakes a battler out of the band
        const a = mag / fd;
        this.camera.rotateX(a * Math.sin(TAU * SHAKE_HZ[0] * this.shakeClock + SHAKE_PHASE[0]));
        this.camera.rotateY(a * Math.sin(TAU * SHAKE_HZ[1] * this.shakeClock + SHAKE_PHASE[1]));
        this.camera.rotateZ(mag * SHAKE_ROLL_DEG * DEG * Math.sin(TAU * SHAKE_HZ[2] * this.shakeClock + SHAKE_PHASE[2]));
      }
    }
    this.camera.updateMatrixWorld();

    if (this.settledPending) { this.settledPending = false; this.o.onSettled?.(); }
  }

  /** The staged shot (`cine`) over the pose just composed: position, look and lens by its weight. Zero allocation. */
  private applyCine(c: CineShot): void {
    const cam = this.camera;
    const k = Math.min(1, c.k);
    this.setFov(cam.fov + (c.fov - cam.fov) * k);
    if (k < 1) {
      // swing round the subject from the rig's pose to the shot: the shortest way about, radius and height eased apart
      _cineFrom.copy(cam.position);
      _cineLook.set(0, 0, -1).applyQuaternion(cam.quaternion).multiplyScalar(_cineFrom.distanceTo(c.look)).add(_cineFrom);
      const ax = _cineFrom.x - c.look.x; const az = _cineFrom.z - c.look.z;
      const bx = c.pos.x - c.look.x; const bz = c.pos.z - c.look.z;
      const a0 = Math.atan2(ax, az);
      const a = a0 + angleDelta(a0, Math.atan2(bx, bz)) * k;
      const ra = Math.hypot(ax, az);
      const r = ra + (Math.hypot(bx, bz) - ra) * k;
      cam.position.set(c.look.x + Math.sin(a) * r, _cineFrom.y + (c.pos.y - _cineFrom.y) * k, c.look.z + Math.cos(a) * r);
      cam.lookAt(_cineLook.lerp(c.look, k));
    } else {
      cam.position.copy(c.pos);
      cam.lookAt(c.look);
    }
    if (c.roll !== 0) cam.rotateZ(c.roll * k);
    this.focus.lerp(c.free ? c.focus : c.look, k);
    cam.updateMatrixWorld();
  }

  /** Writes framing `f` into the shot: its orbit, its tilt and its pan. */
  private showFraming(f: Framing): void {
    copyFraming(f, this.shown);
    this.shot.yaw = this.battleYaw + f.yaw;
    this.shot.pitch = f.pitch;
    this.shot.distance = f.distance;
  }

  /** The adventure view's distance: its own stops, eased along with the diorama's zoom. */
  private adventureDistance(): number {
    const d = this.dist; const [a, m, z] = DISTANCE; const [a1, m1, z1] = ADVENTURE_DISTANCE;
    return d <= m ? a1 + (m1 - a1) * ((d - a) / (m - a)) : m1 + (z1 - m1) * ((d - m) / (z - m));
  }

  /** The orbit pose, camera position (crown-avoided), look-at and band tilt for blend `b` and cue components. */
  private composePose(b: number, orbit: number, push: number, aim: number): void {
    const shotYaw = this.shot.yaw + this.battleOrbit + orbit;
    this.pose.yaw = this.yaw + angleDelta(this.yaw, shotYaw) * b;
    const v = smooth(this.adventureK);
    const pitch0 = PITCH * DEG + (this.adventurePitch - PITCH * DEG) * v;
    const dist0 = this.dist + (this.adventureDistance() - this.dist) * v;
    this.pose.pitch = pitch0 + (this.shot.pitch - pitch0) * b;
    this.pose.distance = dist0 + (this.shot.distance - dist0) * b;
    this.pose.center.lerpVectors(this.target, this.shot.center, b);
    this.pose.center.y += (this.followLift + ADVENTURE_LIFT_M * v) * (1 - b);
    if (aim > 0) {
      // dolly toward the cue target: aim the orbit centre at it and shorten the distance by `push`
      _dolly.lerpVectors(this.shot.center, this.cueTarget, aim);
      this.pose.center.lerp(_dolly, b);
      this.pose.distance = Math.max(1, this.pose.distance - push * b);
    }
    orbitPosition(this.pose, this.camera.position);
    if (this.indoors && v > 0 && b < 1) {
      const want = this.roomLeaves();
      const now = this.roomK ?? want;                       // null: through the door this frame
      this.roomK = now + (want - now) * (1 - Math.exp(-this.frameDtS * (want < now ? ADVENTURE_RISE_RATE : ADVENTURE_SINK_RATE)));
      const k = 1 + (this.roomK - 1) * v * (1 - b);
      if (k < 1) this.camera.position.lerpVectors(this.pose.center, this.camera.position, k);
    }
    const low = v * (1 - b) + (this.shotTurned ? b : 0);
    if (low > 0) this.clearGround(low, b > 0 ? BATTLE_RAY : ADVENTURE_RAY, b > 0 ? BATTLE_CLEAR_M : ADVENTURE_CLEAR_M);
    if (b > 0) this.avoidCrowns(b);
    this.camera.lookAt(this.pose.center);
    if (b > 0 && this.shotTurned) {
      if (this.shown.pan !== 0) this.camera.rotateOnWorldAxis(UP, -this.shown.pan * b);
      if (this.shown.tilt !== 0) this.camera.rotateX(-this.shown.tilt * b);   // T2: content up into the band
    }
    this.camera.updateMatrixWorld();
    if (b > 0 && this.mode === 'battle') this.correctTilt(b);
  }

  /**
   * T2: the framing was solved for the orbit distance; a crown can pull the camera in (H11) and a cue moves it, so the
   * final camera is re-checked: the view is tilted until the near battler's feet clear the band's bottom (the panel),
   * and down again while the tops are above its top as far as the feet allow: the player's battler wins when both
   * cannot fit (the far bar is clamped inside the screen by the HUD). With room to spare they rest where the solver rests them
   * (`BAND_REST`): a camera the ground lifted looked down on them, their feet high in the frame. Two passes (the NDC ↔ angle map is not linear).
   */
  private correctTilt(b: number): void {
    const t = Math.tan((this.camera.fov * DEG) / 2);
    const bottom = 1 - 2 * Math.min(1, 1 - this.insetBottom - FRAME_BOTTOM_GAP);
    const top = 1 - 2 * this.insetTop;
    for (let pass = 0; pass < 2; pass++) {
      this.bandRows();
      const need = bottom - _rows.feet;                // > 0: the feet are below the band
      const room = top - _rows.top;                    // < 0: a top is above the band
      let sh = 0;
      if (need > 0) sh = need;
      else if (room < 0) sh = Math.max(room, need);    // move down, but never below the feet's limit
      else if (!this.giant) {
        const spare = room - need - SHAKE_NDC - SHAKE_NDC;
        if (spare > 0) sh = need + SHAKE_NDC + spare * BAND_REST;
      }
      if (Math.abs(sh) < TILT_EPS_NDC) return;
      this.camera.rotateX(-Math.atan(sh * t) * b);
      this.camera.updateMatrixWorld();
    }
  }

  /** NDC y of the lowest feet and the highest top of the framed battlers for the current camera (into `_rows`). */
  private bandRows(): void {
    const c = this.shot.center;
    forwardOfYaw(this.battleYaw, _fwdBand);
    _rows.feet = Number.POSITIVE_INFINITY; _rows.top = Number.NEGATIVE_INFINITY; _rows.side = 0;
    for (let i = 0; i < this.subjects.length; i++) {
      const s = this.subjects[i]!;
      const x = c.x + _fwdBand.x * s.along - _fwdBand.z * s.lateral; const z = c.z + _fwdBand.z * s.along + _fwdBand.x * s.lateral;
      const y = c.y + (s.y ?? 0);
      _band.set(x, y, z).project(this.camera);
      if (_band.y < _rows.feet) _rows.feet = _band.y;
      // its whole width, not its middle: a lens leaning in cut the near one off at the frame's edge
      const half = (s.card ? s.w : Math.abs(Math.sin(this.shown.yaw)) * s.l + Math.abs(Math.cos(this.shown.yaw)) * s.w) / 2;
      _rows.side = Math.max(_rows.side, Math.abs(_band.x) + (half * this.camera.projectionMatrix.elements[0]!) / Math.max(this.camera.near, _sideAt.set(x, y, z).applyMatrix4(this.camera.matrixWorldInverse).z * -1));
      _band.set(x, y + s.h, z).project(this.camera);
      if (_band.y > _rows.top) _rows.top = _band.y;
      _rows.side = Math.max(_rows.side, Math.abs(_band.x));
    }
  }

  /**
   * T2: how far (NDC y) both battlers — nominal slots on the arena axis, the reported heights — are inside the band:
   * the feet above `1 − insetBottom − gap`, the tops below `insetTop` (which holds the HP-bar allowance). Negative =
   * outside. Zero allocation.
   */
  private bandSlack(): number {
    const bottom = 1 - 2 * Math.min(1, 1 - this.insetBottom - FRAME_BOTTOM_GAP);
    const top = 1 - 2 * this.insetTop;
    this.bandRows();
    return Math.min(_rows.feet - bottom, top - _rows.top, FRAME_SIDE_NDC - _rows.side);
  }

  /**
   * H11: an inspector shot never puts the camera inside or behind a tree crown: it is pulled in along the orbit ray to
   * just before the first crown it would cross, by the shot blend. The stage clears the way of a
   * battle shot (`Stage.maskArena`), so that one only leaves a crown the player dragged it into. Zero allocation.
   */
  private avoidCrowns(b: number): void {
    const occ = this.o.occluders?.() ?? null;
    if (occ === null) return;
    const c = this.pose.center; const p = this.camera.position;
    if (this.shotTurned) {
      if (Math.abs(this.battleOrbit) <= (BATTLE_SWEEP_CENTER_DEG + BATTLE_SWEEP_AMP_DEG) * DEG) return;
      _clear.copy(p);
      for (let f = 1; f > 0 && occ.inCrown?.(p.x, p.y, p.z) === true && p.distanceTo(c) > MIN_SHOT_DISTANCE_M; f -= CROWN_STEP) p.lerpVectors(c, _clear, 1 + (f - 1) * b);
      return;
    }
    const t = occ.crownClearance(c.x, c.y, c.z, p.x, p.y, p.z);
    if (!(t < 1)) return;
    const d = Math.max(this.pose.distance, MIN_SHOT_DISTANCE_M);
    const k = Math.min(1, Math.max(MIN_SHOT_DISTANCE_M / d, t - CROWN_MARGIN_M / d));
    const f = 1 + (k - 1) * b;
    p.set(c.x + (p.x - c.x) * f, c.y + (p.y - c.y) * f, c.z + (p.z - c.z) * f);
  }

  /** The shot on screen is a battle's (or the last one, blending out): its own turn and tilt apply. */
  private get shotTurned(): boolean { return this.shotKind === 'battle'; }

  /** A close shot's camera stays over the ground and the ring under it. */
  private holdAboveGround(): void {
    const p = this.camera.position;
    const g = this.o.ground?.(p.x, p.z) ?? null;
    if (g !== null && Number.isFinite(g) && p.y < g + CLOSE_FLOOR_M) { p.y = g + CLOSE_FLOOR_M; this.camera.updateMatrixWorld(); }
  }

  private setFov(fov: number): void {
    if (fov === this.camera.fov) return;
    this.camera.fov = fov;
    this.camera.updateProjectionMatrix();
  }

  setAspect(aspect: number): void {
    if (!(aspect > 0)) return;
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    if (aspect !== this.aspect) { this.aspect = aspect; this.reframe(); }
  }

  // ---- extras (documented in IMPLEMENTATION-NOTES "Part 3") ----------------------------------------------------

  /** Teleports the diorama target/focus to (x, y, z) when nothing is followed (sandbox, harness `setShot`). */
  setFocus(x: number, y: number, z: number): void {
    this.focus.set(x, y, z);
    this.goal.set(x, y, z);
    this.target.set(x, y, z);
    this.vel.set(0, 0, 0);
  }

  /** Stage → rig: where the cue kinds point (attacker / defender battler feet, the fainting battler, the orb target). */
  setCueTarget(kind: CueAim, p: Vector3, body?: Omit<CloseSubject, 'feet'>): void {
    const s = this.cueSubjects[kind];
    s.feet.copy(p);
    if (body !== undefined) { s.h = body.h; s.w = body.w; s.l = body.l; s.fx = body.fx; s.fz = body.fz; s.card = body.card; s.known = true; }
  }

  /**
   * T2 (IMPLEMENTATION-NOTES Part 5): the shares of the viewport height a battle shot must keep clear — the DOM battle
   * panel at the bottom, the far battler's HP-bar allowance at the top. Default: no top inset, the SPEC panel (bottom
   * 28 % + margin). During a battle the framing eases to the new values.
   */
  setShotInsets(topFrac: number, bottomFrac: number): void {
    const t = Number.isFinite(topFrac) ? Math.min(1, Math.max(0, topFrac)) : 0;
    const b = Number.isFinite(bottomFrac) ? Math.min(1, Math.max(0, bottomFrac)) : PANEL_DEFAULT_FRACTION;
    if (t === this.insetTop && b === this.insetBottom) return;
    this.insetTop = t; this.insetBottom = b;
    this.reframe();
  }

  /** T2: the tallest battler (m) of the near (player's) side and of the far side, as two nominal bodies. */
  setBattleSubjects(nearM: number, farM: number): void {
    const n = nearM > 0 ? nearM : NOMINAL_BATTLER_HEIGHT_M; const f = farM > 0 ? farM : NOMINAL_BATTLER_HEIGHT_M;
    this.setShotSubjects(this.giant ? nominalSubjects(n, f, GIANT_NEAR_ALONG_M, GIANT_BOSS_ALONG_M) : nominalSubjects(n, f, BATTLER_SEPARATION / 2, BATTLER_SEPARATION / 2));
  }

  /** Everyone the battle shot frames, where they stand and how big they are; the stage reports them on every layout. */
  setShotSubjects(list: readonly ShotSubject[]): void {
    const now = this.subjects;
    if (list.length === now.length && list.every((s, i) => sameSubject(s, now[i]!))) return;
    this.subjects = list.map((s) => ({ ...s }));
    this.reframe();
  }

  /** The battle framing in use (T2; distance before crown avoidance, angles in rad). */
  get battleFramingNow(): Readonly<Framing> { return this.framing; }
  get tiltNow(): number { return this.mode === 'battle' ? this.shown.tilt : 0; }

  /** The battle framing for the current insets, subjects and venue. */
  private solveFraming(): void {
    if (this.giant) {
      let near = 0; let boss = 0;
      for (const s of this.subjects) { if (s.side === 0) near = Math.max(near, s.h); else boss = Math.max(boss, s.h); }
      giantFraming(GIANT_FOV_V, this.insetTop, this.insetBottom, near, boss, this.framing);
      return;
    }
    sideShot(this.subjects, { fovDeg: this.lens(), aspect: this.aspect, topFrac: this.insetTop, bottomFrac: this.insetBottom, ...(this.subjects.length > 2 ? { pitches: DOUBLES_PITCHES, yawMin: DOUBLES_DIAG_DEG } : { pitches: BATTLE_PITCHES }), ...(this.arena ? { climb: arenaPitch } : {}) }, this.framing);
  }

  /**
   * The PvP arena (IMPLEMENTATION-NOTES "Arena battle framing"): battle shots stay on its floor or climb over
   * the seats behind them (`arenaPitch`), with a wider `ARENA_FOV_V` lens, blended in with the shot. The client turns it on with the stadium backdrop and off when it goes; a battle in progress keeps its lens until its next push-in.
   */
  setArenaFraming(on: boolean): void {
    if (on === this.arena) return;
    this.arena = on;
    if (this.mode === 'battle') { this.shotFov = this.lens(); this.reframe(); }
  }

  /**
   * A giant raid (IMPLEMENTATION-NOTES "Giant raid stage"): battle shots look up at the giant from low behind the near
   * row (`giantFraming`, `GIANT_PITCH`, `GIANT_FOV_V`); takes effect at the next push-in, or at once in a battle shot.
   */
  setGiantFraming(on: boolean): void {
    if (on === this.giant) return;
    this.giant = on;
    if (this.mode === 'battle') {
      this.shotFov = this.lens();
      this.reframe();
    }
  }

  /** The battle lens for the venue: a giant raid's, the arena's, or the diorama's. */
  private lens(): number { return this.giant ? GIANT_FOV_V : this.arena ? ARENA_FOV_V : BATTLE_FOV_V; }

  private reframe(): void {
    this.solveFraming();
    if (this.mode !== 'battle') return;
    copyFraming(this.shown, this.frameFrom);
    copyFraming(this.framing, this.frameTo);
    this.frameT = 0;
    this.frameMs = FRAMING_EASE_MS;
  }

  /**
   * Inspector close-up (§10.7.5 `stage.inspect`): the camera 4 m from `aim` (or `distance` m — the evolution sequence
   * frames the taller of two forms); `release(ms)` exits.
   */
  inspect(aim: Vector3, ms: number, distance?: number): void {
    inspectPose(aim, this.yawTo, this.shot);
    if (distance !== undefined && Number.isFinite(distance) && distance > 0) this.shot.distance = distance;
    this.shown.tilt = 0; this.shown.pan = 0;
    this.frameT = 1;
    this.shotFocus.copy(aim);
    this.shotFov = FOV_V;
    this.battleOrbit = 0;
    this.enterShot('inspect', ms);
  }

  /**
   * Eases the current shot's orbit distance to `distance` m over `ms` (smoothstep): the evolution sequence's slow
   * push toward the creature during its build-up. Ignored in the diorama pose.
   */
  dollyShot(distance: number, ms: number): void {
    if (this.mode === 'diorama' || !(Number.isFinite(distance) && distance > 0)) return;
    copyFraming(this.shown, this.frameFrom);
    this.frameFrom.yaw = this.shot.yaw - this.battleYaw; this.frameFrom.pitch = this.shot.pitch; this.frameFrom.distance = this.shot.distance;
    copyFraming(this.frameFrom, this.frameTo);
    this.frameTo.distance = distance;
    this.frameMs = Number.isFinite(ms) && ms > 0 ? ms : FRAMING_EASE_MS;
    this.frameT = 0;
  }

  /**
   * The battle camera's idle sweep (IMPLEMENTATION-NOTES "Battle camera sweep and drag"): on, a battle shot swings
   * slowly around the arena centre (BATTLE_SWEEP_*) whenever the player has not dragged it for BATTLE_DRAG_HOLD_MS.
   * Off by default; the client turns it on unless reduced motion is in effect. Turned off, the camera stays where it is.
   */
  setBattleSweep(on: boolean): void { this.sweepOn = on; }

  /** The battle camera's own orbit on top of the battle pose (rad; the sweep and the drag; 0 outside a battle shot). */
  get battleOrbitNow(): number { return this.battleOrbit; }

  /** The current shot's orbit distance (m; the inspector's 4 m, a battle framing, a dolly in progress). */
  get shotDistance(): number { return this.shot.distance; }

  /** Current shake offset magnitude in world units (Pillar 8 hook: 0 whenever effects.shake is false). */
  get shakeOffset(): number {
    return this.shakeLeft > 0 && this.shakeMs > 0 ? this.shakeAmp * (this.shakeLeft / this.shakeMs) : 0;
  }

  get currentMode(): Mode { return this.mode; }
  get followedActor(): string | null { return this.followed; }
  get headingIndex(): 0 | 1 | 2 | 3 { return this.heading; }
  get zoomStop(): 0 | 1 | 2 { return this.zoom; }
  /** 0 = diorama pose, 1 = shot pose (battle / inspector). */
  get shotBlend(): number { return this.blend; }
  /** The blended orbit pose of the last update (read-only view). */
  get orbit(): Readonly<OrbitPose> { return this.pose; }
  /** Diorama yaw target (radians) — the heading the battle pose is built from. */
  get dioramaYaw(): number { return this.yawTo; }
  /** Horizontal forward of the diorama heading (camera → scene). */
  dioramaForward(out: Vector3): Vector3 { return forwardOfYaw(this.yawTo, out); }
  /** Whether a cue is playing. */
  get cueActive(): boolean { return this.cueWork !== null || this.cutWork !== null; }
  /** How far a close shot of one battler has the camera (0 = the battle pose). */
  get closeNow(): number { return this.cutShot.k; }
  /** Whom the close shot is of (feet, size), while one is on; null otherwise. */
  get closeSubject(): Readonly<CloseSubject> | null { return this.cutShot.k > 0 && this.mode === 'battle' ? this.cutSubject : null; }
  /** The share of the current cue's push / orbit / aim that keeps both battlers in the band (1 = the full row; T2). */
  get cueFit(): number { return this.cueScale; }

  // ---- internals ---------------------------------------------------------------------------------------------

  private enterShot(mode: 'battle' | 'inspect', ms: number): void {
    this.mode = mode;
    this.shotKind = mode;
    // finish any heading/zoom ease so the shot is built from a settled diorama pose
    this.yaw = this.yawTo; this.yawT = 1; this.dist = this.distTo; this.distT = 1;
    this.startBlend(1, ms);
  }

  private startBlend(to: number, ms: number): void {
    this.blendFrom = this.blend;
    this.blendTo = to;
    this.blendMs = Number.isFinite(ms) && ms > 0 ? ms : 0;
    this.blendT = 0;
    if (this.blendMs === 0) { this.blend = to; this.blendT = 1; }
  }
}

function copyFraming(f: Framing, out: Framing): Framing { return lerpFraming(f, f, 1, out); }
function lerpFraming(a: Framing, b: Framing, k: number, out: Framing): Framing {
  out.distance = a.distance + (b.distance - a.distance) * k; out.tilt = a.tilt + (b.tilt - a.tilt) * k; out.fits = b.fits;
  out.yaw = a.yaw + (b.yaw - a.yaw) * k; out.pitch = a.pitch + (b.pitch - a.pitch) * k; out.pan = a.pan + (b.pan - a.pan) * k;
  return out;
}
const _framing: Framing = newFraming();

function sameSubject(a: ShotSubject, b: ShotSubject): boolean {
  return a.side === b.side && a.along === b.along && a.lateral === b.lateral && a.h === b.h && a.w === b.w && a.l === b.l && a.card === b.card && (a.y ?? 0) === (b.y ?? 0);
}

export type { CueKind };
/** Horizontal forward helper re-exported for the stage. */
export { forwardOfYaw };
/** Current camera forward (world), scratch-safe helper for other subsystems. */
export function cameraForward(camera: PerspectiveCamera, out: Vector3): Vector3 {
  return camera.getWorldDirection(out);
}
