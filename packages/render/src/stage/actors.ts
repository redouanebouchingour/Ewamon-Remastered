/**
 * SPEC §10.7.6 `ActorPool` and §10.7.7 characters (amended 2026-12-23): the sculpted people of `public/people/` (`looks.ts`,
 * `tools/creature-models` `sculpt/trainers/`), in the same hand as the creatures.
 *
 * - Geometry: each actor clones its person's node graph with `SkeletonUtils.clone` (own bones, the template's geometry
 *   shared). A person has three bodies on one skeleton (`CHARACTER.lodM`): exactly one is visible. Clones are recycled per person on
 *   despawn. A person's GLB is 1 m tall; the manifest's `heightM` scales it.
 * - Material: ONE `'character'` material for everyone (`characterMaterial.ts`): painted vertex colours, the glow mask in their
 *   alpha, the DOF-sharp bit in `userData.sharp`.
 * - Animation: one `AnimationMixer` per actor over that person's own clips. Idle / walk / jog / run are blended by the MEASURED
 *   ground speed (the protocol's walk, 4.2 m/s, is a jog; its run, 7 m/s, a sprint). The gaits share one clock (`Rig.stride`: 0 the left
 *   foot lands, 0.5 the right one), which turns once per `toe speed × height × clip length` of ground (the pipeline measures the planted
 *   toe), so planted feet move with the ground and a change of gait never crosses the legs; emotes (spine §4.1) play a clip over the blend while standing; now and then a
 *   standing person looks round (`idle_look`). Facing is smoothed toward the actor's heading (shortest arc).
 * - A tool held in the hand (a joint `prop_…`, e.g. the starcounter's staff) is put away while a pose of the pool's own needs the hands:
 *   riding, surfing, the procedural emotes, the staged battle acts.
 * - Grounding: feet on the collider; one instanced contact decal for every actor (the §10.4.7 material) on the
 *   ground normal; real shadows from the nearest `shadowCasters` actors within `shadowRangeM` of the camera. Phase D8:
 *   on open water (`setGround`'s water probe: a surfer) the feet ride the sampler's water level and the contact decal
 *   gives way to an instanced ripple ring (two expanding rings, its own time uniform).
 * - Mounts (IMPLEMENTATION-NOTES "Bicycle"): `setMount(id, 'bike')` puts the actor on the NPC-set bicycle
 *   (`mounts.ts`): the bike stands at the feet, turned to the facing and rolled into turns; its wheels turn with the
 *   measured speed and its crank with the cadence; the rider holds the idle clip, sits on the saddle (the root raised
 *   and moved back), leans forward, and two-bone IK (`boneAim.ts`) puts the hands on the grips and the feet on the
 *   pedals. Emotes and hops wait while riding.
 * - Cutscenes (§10.7.11, `acting.ts`, `face.ts`): `setSceneClip` / `setSceneLook` / `setSceneFace` put a clip, a look and a mood over an
 *   actor's own way of standing; `clearScene` eases it all out. Only actors in a scene carry any of it.
 * - LOD: lighter bodies beyond `lodM`, beyond `shadowRangeM` no shadow, beyond `cullRangeM` hidden.
 * - Loading: while its person loads an actor shows only its decal and nameplate; a look id the
 *   manifest lacks resolves to its base look, else to a deterministic base look (`resolveLook`).
 *
 * 48 rigs are preallocated (§10.7.6) and never grow; `setTransform` and `update` allocate nothing. Nameplates and emote
 * cards are the HUD's (§10.9), anchored at the head joint (`screenPositions` / `projectHead`).
 */
import {
  AnimationMixer, Bone, BufferAttribute, BufferGeometry, Group, InstancedMesh, InterleavedBuffer, InterleavedBufferAttribute, LoopOnce, LoopRepeat, Matrix4, MeshBasicNodeMaterial, PlaneGeometry,
  Quaternion, Skeleton, SkinnedMesh, Sphere, Vector3,
} from 'three/webgpu';
import type { AnimationAction, Mesh, MeshStandardNodeMaterial, Object3D, PerspectiveCamera, UniformNode } from 'three/webgpu';
import { abs, fract, length, oneMinus, smoothstep, uniform, uv, vec4 } from 'three/tsl';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import type { ActorDescriptor, ActorPool } from '../contracts.js';
import type { CreatureModelSource } from '../sprites/creatureModels.js';
import { RIG, evenSkeleton, type CreatureRigTemplate } from '../sprites/creatureRig.js';
import { LAYERS } from '../descriptors.js';
import { isDevBuild } from '../env.js';
import { createDecalMaterial, type BillboardUniforms } from '../sprites/billboard.js';
import { OVERLAY_ALPHA_CUT, overlayMrt } from '../sprites/overlayMrt.js';
import { BILLBOARD, hash01 } from '../sprites/tables.js';
import { ActingRig, SceneActor, type ActingSet } from './acting.js';
import { aimBone, tiltBone, twoBoneIk } from './boneAim.js';
import { createCharacterMaterial, type CharacterMaterial } from './characterMaterial.js';
import { disposeMouth } from './face.js';
import { bodiesOf, pickHash, resolveLook, type CharacterSet, type CharacterSource, type PersonRef, type ShapeTemplate } from './looks.js';
import { BIKE, BikeBody, BoardBody, SURF, createMountMaterial } from './mounts.js';
import { harvestLook, type SharedUniforms } from '../materials/harvest.js';
import type { Listening } from './listening.js';
import type { StageMood } from './scenePlayer.js';
import type { PeopleActing } from './sceneStage.js';

// ---- numbers ---------------------------------------------------------------------------------------------------

export const ACTOR_POOL_SIZE = 48;
export const EMOTE_MS = 2000;
/** Emote 7, the breakdance (client NPC-voice build, IMPLEMENTATION-NOTES "Breakdance"): longer than the 2 s cards. */
export const BREAKDANCE_EMOTE = 7;
export const BREAKDANCE_MS = 6000;
/** First person shows the emoting body headless (the eye sits in the head): the head joint's scale meanwhile. */
export const FP_HEADLESS_SCALE = 0.001;
/**
 * The emote wheel (IMPLEMENTATION-NOTES "Emote wheel"): 7 the breakdance, 8..14 high five, "you, me, battle", whip /
 * nae nae, dab, six seven, the bird, crying. Lengths match protocol `emoteLengthMs`.
 */
export const EMOTE_WHEEL_MS: readonly number[] = Object.freeze([0, EMOTE_MS, EMOTE_MS, EMOTE_MS, EMOTE_MS, EMOTE_MS, EMOTE_MS, BREAKDANCE_MS, 2600, 3400, 5200, 3000, 3600, 3600, 4200]);
/** How long an emote plays (ms). */
export function emoteMs(n: number): number {
  return EMOTE_WHEEL_MS[n] ?? EMOTE_MS;
}
/** Head-top anchor above the feet before a look resolves (m). */
export const HEAD_ANCHOR_M = 1.7;
export const CHARACTER = Object.freeze({
  /** A grown-up's bare head stands about this high (m); each person's own height comes from the manifest. */
  heightM: 1.55,
  /** Nameplate / emote anchor: this much above the look's top (m). */
  headMarginM: 0.18,
  /** Contact decal diameter (m) (a creature's is `BILLBOARD.decalOfWidth` × its card width). */
  decalM: 0.85,
  /** Ground normal probe distance (m) for the decal. */
  normalProbeM: 0.3,
  /** Facing smoothing rate (1/s, exponential, shortest arc). */
  turnRate: 14,
  /** Idle / walk / run weight blend rate (1/s) and the emote fade rate (1/s). */
  gaitBlendRate: 10,
  emoteBlendRate: 8,
  /** Ground-speed smoothing time constant (s); a jump farther than `teleportM` in one update gives no speed. */
  speedTau: 0.1,
  teleportM: 3,
  /** Below this measured speed an actor stands (m/s). */
  standMps: 0.25,
  /** Walk → jog and jog → run blend bands (m/s). Sneaking (1.9) is a walk, the protocol's walk (4.2) a jog, its run (7) a sprint. */
  jogFromMps: 2.0, jogToMps: 2.9, runFromMps: 5.0, runToMps: 6.4,
  /** Slowest and fastest turn of the gait clock (cycles/s, two steps each): a grown-up jogs at about 1.9 and sprints at 2.4, a child at 2.3 and 2.9. */
  cadence: Object.freeze([0.45, 3.6] as const),
  /**
   * The lighter bodies take over beyond these camera distances (m), with `lodHysteresis` of slack so nobody flickers on the border. The
   * diorama camera stands 14 m and more away: the full body is for battles, close-ups, dialogue and first person.
   */
  lodM: Object.freeze([9, 26] as const),
  lodHysteresis: 0.08,
  /** A standing person looks round every so often (s between, seeded per actor) and how fast that blends (1/s). */
  lookEveryS: Object.freeze([7, 16] as const),
  lookBlendRate: 5,
  /** Shadow casters: the nearest N within the range (camera distance, m); culled beyond. */
  shadowCasters: 12,
  shadowRangeM: 45,
  cullRangeM: 140,
  /** Bounding sphere of a body in model units (1 = the person's height; centre y, radius), generous enough for every clip. */
  boundsCentreY: 0.55, boundsRadius: 0.95,
});

/**
 * What a trainer does in a staged sequence (stage/cinema.ts), posed over the idle on the sequence's own clock: `band` the
 * wrist band raised and thrust at the sky, `throw` an orb pitched overarm, `point` an arm levelled at the foe.
 */
export type TrainerAct = 'band' | 'throw' | 'point';
/** Beats of the acts (s from their start). */
export const ACT = Object.freeze({
  blendRate: 14,
  band: Object.freeze({ gatherEnd: 0.3, thrustAt: 0.92, thrustEnd: 1.1 }),
  throw: Object.freeze({ windEnd: 0.32, releaseAt: 0.46, followEnd: 0.7 }),
});

export type EmoteId = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14;
/** spine §4.1: 1..6 = wave happy sad alert heart cool; 7.. = the emote wheel (not in the spine). */
export const EMOTE_NAMES: readonly string[] = Object.freeze([
  '', 'wave', 'happy', 'sad', 'alert', 'heart', 'cool', 'breakdance', 'highfive', 'battle', 'whip', 'dab', 'sixseven', 'bird', 'crying',
]);
/**
 * The clip each emote plays (§10.7.7): everyone waves, cheers and starts in their own way. Sad is a procedural pose over the idle
 * (`EMOTE_POSES`): the head and chest bowed. Joy and the heart hop (`cheer`), alert flinches, cool is `use` (a hand on the hip, a salute).
 */
export const EMOTE_CLIPS: readonly (string | null)[] = Object.freeze([null, 'wave', 'cheer', null, 'flinch', 'cheer', 'use', null, null, null, null, null, null, null, null]);
type EmotePose = 'bow' | 'breakdance' | 'highfive' | 'battle' | 'whip' | 'dab' | 'sixseven' | 'bird' | 'crying';
/** Procedural emotes (applied after the mixer, weighted by the emote fade). */
export const EMOTE_POSES: readonly (EmotePose | null)[] = Object.freeze([
  null, null, null, 'bow', null, null, null, 'breakdance', 'highfive', 'battle', 'whip', 'dab', 'sixseven', 'bird', 'crying',
] as const);
/** Emotes that loop for their 2 s (the others play once and hold). */
const EMOTE_LOOPS: readonly boolean[] = Object.freeze([false, false, true, false, false, true, false, false]);
/** Procedural bow numbers (radians). */
export const EMOTE_POSE = Object.freeze({
  /** Bow: head and chest pitched forward (rad). */
  bowHead: 0.42, bowChest: 0.16,
});

/**
 * The breakdance (emote 7), all out, in seconds from its start: toprock (bouncing, arms pumping), windmill (body flat on
 * its side, spinning), headspin (upside down on the head), air flares (flips in the air) and a freeze. Heights (m),
 * spins (rev/s) and tilts (rad) apply to the actor root; the limbs are aimed in root space after the mixer.
 */
export const BREAKDANCE = Object.freeze({
  toprockEnd: 0.9, windmillEnd: 2.6, headspinEnd: 4.3, flaresEnd: 5.4,
  toprockHz: 3.2, toprockBounceM: 0.18, toprockSway: 0.3,
  windmillTilt: 1.35, windmillLiftM: 0.35, windmillRevS: 2.4,
  headspinLiftM: 1.5, headspinRevS: 3.6,
  flareHz: 2, flareJumpM: 0.95, flareRevS: 1.6,
  freezeTiltZ: 1.15, freezeTiltX: 0.35, freezeLiftM: 0.42,
  limbHz: 7,
});
/**
 * The wheel's silly ones (emotes 8..14), in seconds from their start. Directions are root space (+x left, +y up,
 * +z forward); a right-arm direction is mirrored (-x).
 */
export const SILLY = Object.freeze({
  /** High five: wind-up, the slap, the hold, then "OW OW OW" (hand flapping, hopping). */
  highFive: Object.freeze({ windEnd: 0.45, slapEnd: 0.6, holdEnd: 1.1, flapHz: 9, hopHz: 3, hopM: 0.14 }),
  /** You (point at the camera), me (thumbs at own chest), battle (boxing bob with alternating jabs). */
  battle: Object.freeze({ youEnd: 0.9, meEnd: 1.8, jabHz: 2.6, bobHz: 4, bobM: 0.08 }),
  /** Two whips (one per `whipS`), then the nae nae (hips swaying under a raised waving arm). */
  whip: Object.freeze({ whipEnd: 2.4, whipS: 1.2, naeHz: 1.1, waveHz: 2.2, bounceM: 0.06 }),
  /** Six snapping dabs (alternating sides), then one held, trembling with rage. */
  dab: Object.freeze({ count: 6, everyS: 0.32, snapS: 0.06, hopM: 0.16, finalHopM: 0.38, trembleHz: 23 }),
  /**
   * Six seven: palms up, the hands weighing "six" against "seven" faster and faster (`hzFrom` → `hzTo`) with shrugging
   * shoulders and a smug head wobble, then both arms flung up for the "SIX SEVEEEN" with a hip wiggle.
   */
  sixSeven: Object.freeze({ inEnd: 0.3, weighEnd: 2.9, hzFrom: 2, hzTo: 6, wiggleHz: 7 }),
  /**
   * The bird: the right fist out, the left hand cranking beside it like a music box while the finger "rises", the SNAP
   * up and a cocky hold, then the hands on the cheeks, peeking left and right (`peekHz`) with giggling shoulders.
   */
  bird: Object.freeze({ crankEnd: 1.3, crankHz: 2.4, popEnd: 1.45, holdEnd: 1.95, cheeksS: 0.25, peekHz: 0.9, peekRad: 0.75, giggleHz: 6 }),
  /** Crying: hands to the face, sobbing shoulders, and a wail (head thrown back, arms flung) every `wailEvery` s. */
  crying: Object.freeze({ faceEnd: 0.4, sobHz: 3.2, wailEvery: 1.3, wailS: 0.4 }),
});

/** Surfers bob out of step: each slot's swell clock starts this far (s) apart, and wraps here (s). */
const SURF_PHASE_S = 1.7;
const SURF_CLOCK_WRAP_S = 3600;
const _qs = new Quaternion();

/** Villagers dancing along: hop height (m) and rate (Hz). */
export const HOP = Object.freeze({ heightM: 0.28, hz: 2.4 });

/** Ground height sampler (the zone collider); flat 0 when unset. */
export type GroundSampler = (x: number, z: number) => number;
/** Phase D8: true on an open-water sample (the collider's `onWater`): the actor is surfing. */
/** A creeping trainer: how far the hips come down (share of their height), and how far the back bends and the head comes up again (rad). */
export const CREEP = Object.freeze({ dropK: 0.27, spine: 0.34, chest: 0.26, head: 0.46 });

/**
 * A hand on something (`setReach`): below `lowAt` of the trainer's height the knees bend all the way (the hips come down by `dropK` of theirs), from
 * `standAt` they stand; the lean of the back (rad), standing and down; the wrist over and behind the point (m, for a grown-up).
 */
export const REACH = Object.freeze({ lowAt: 0.3, standAt: 0.66, dropK: 0.62, lean: 0.16, leanLow: 0.3, nearM: 0.42, leanFar: 1.7, leanMax: 0.85, wristUpM: 0.05, wristBackM: 0.045, rate: 5, blendRate: 7 });

export type WaterProbe = (x: number, z: number) => boolean;

/** Phase D8 ripple ring under a surfer (m, Hz, opacity). */
export const RIPPLE = Object.freeze({ sizeM: 1.6, hz: 0.7, width: 0.09, opacity: 0.55, liftM: 0.015 });

/**
 * Phase D8: two rings expanding from the centre and fading as they grow (time = `t` seconds). Additive white over the
 * water, depth-tested, no depth write; class 'decal' (no three-map audit). One program for every surfer.
 */
export function createRippleMaterial(t: UniformNode<'float', number>, harvestLevel: UniformNode<'float', number>, shared?: SharedUniforms): MeshBasicNodeMaterial {
  const m = new MeshBasicNodeMaterial();
  const d = length(uv().sub(0.5)).mul(2);
  const h = harvestLook(harvestLevel, shared);
  const ring = (phase: number) => {
    const r = fract(t.mul(RIPPLE.hz).add(phase));
    return smoothstep(RIPPLE.width, 0, abs(d.sub(r))).mul(oneMinus(r));
  };
  m.colorNode = vec4(1, 1, 1, 1);
  m.opacityNode = ring(0).add(ring(0.5)).mul(RIPPLE.opacity).mul(oneMinus(h.mul(0.5)));
  m.transparent = true;
  m.depthWrite = false;
  m.polygonOffset = true;
  m.polygonOffsetFactor = -2;
  m.polygonOffsetUnits = -2;
  m.fog = false;
  m.mrtNode = overlayMrt(false);
  m.alphaTest = OVERLAY_ALPHA_CUT;
  m.name = 'ewa:surf-ripple';
  m.userData = { ewaClass: 'decal' };
  return m;
}

interface ActorUserData { sharp: number; ewaActor: string }

/** One cloned person (recycled per model). */
interface Instance {
  readonly shape: string;
  readonly root: Object3D;
  /** The full body and its lighter ones, on one skeleton; exactly one is visible (`lod`). */
  readonly bodies: readonly SkinnedMesh[];
  lod: number;
  readonly head: Object3D | null;
  readonly bones: ReadonlyMap<string, Object3D>;
  /** Joints of tools held in the hand (`prop_…`), shrunk away while the pool poses the hands. */
  readonly props: readonly Object3D[];
  /** The joints the pool's own poses turn (`POSED`), their rotation as the clips left it, and whether a pose went on top (`unpose`). */
  readonly posed: readonly Object3D[];
  readonly clean: readonly Quaternion[];
  dirty: boolean;
  propsShown: number;
  readonly mixer: AnimationMixer;
  readonly idle: AnimationAction | null;
  readonly walk: AnimationAction | null;
  readonly jog: AnimationAction | null;
  readonly run: AnimationAction | null;
  /** Looking round while standing (null: this person has no such clip). */
  readonly look: AnimationAction | null;
  /** By clip name. */
  readonly emotes: ReadonlyMap<string, AnimationAction>;
  /** Head joint y above the root in the bind pose (model units). */
  readonly headRestY: number;
  /** The head joint's bind-pose offset (model units) and rotation, both in root space (first person rides the head). */
  readonly headRest: Vector3;
  /** Hip joint y above the root in the bind pose (model units): how high this person sits. */
  readonly hipRestY: number;
  readonly headRestQ: Quaternion;
  /** This body measured for acting; made the first time it plays in a scene. */
  acting: ActingRig | null;
  /** The head joint is shrunk to `FP_HEADLESS_SCALE` (a first-person emote); restored before anyone else sees it. */
  headless: boolean;
}

interface Rig {
  readonly slot: number;
  readonly ud: ActorUserData;
  id: string | null;
  look: string;
  lookId: string | null;
  /** The person drawn and their numbers (null before the manifest). */
  model: string;
  person: PersonRef | null;
  name: string;
  guildTag: string;
  isLocal: boolean;
  /** hidden by the client (the first-person view hides the player's own body) */
  hidden: boolean;
  /** taken out of the picture, body and contact shadow, because it stands before a staged shot's lens (stage/sightline.ts) */
  veiled: boolean;
  /** hidden with its contact shadow (photo mode) */
  bare: boolean;
  readonly feet: Vector3;
  readonly groundN: Vector3;
  angle: number;
  yaw: number;
  hasYaw: boolean;
  moving: boolean;
  running: boolean;
  speed: number;
  lastX: number;
  lastZ: number;
  hasLast: boolean;
  idleW: number;
  walkW: number;
  jogW: number;
  runW: number;
  /** the gait clock, 0..1: at 0 the left foot lands, at 0.5 the right one; `strides` counts the landings, `striding` whether it turned this frame */
  stride: number;
  strides: number;
  striding: boolean;
  /** looking round: seconds until the next time, the blend, and how often this actor has */
  lookIn: number;
  lookW: number;
  lookN: number;
  emote: EmoteId;
  emoteLeft: number;
  emoteW: number;
  /** hopping along to a breakdance (ms left) and the hop clock (s) */
  hopLeft: number;
  hopT: number;
  emoteAction: AnimationAction | null;
  /** a trainer's act in a staged sequence (`setAct`): its clock (s), the weight asked for this frame and the eased one */
  act: TrainerAct | null;
  actT: number;
  actGoal: number;
  actW: number;
  inst: Instance | null;
  /** what a cutscene has this actor do; null outside one */
  scene: SceneActor | null;
  dist2: number;
  /** what the client mounted (`setMount`), the blend toward it (0..1), the bike body once loaded */
  mount: 'bike' | 'ride' | null;
  mountW: number;
  /** Ewa Utopia: sitting on a creature (`mount 'ride'`): the blend toward the seat and the seat's height (m) */
  rideW: number;
  /** creeping (`setCrouch`) and the blend into it */
  creep: boolean; creepW: number;
  /** a hand laid on a point in the world (`setReach`): the point, whether it is asked for, the blend, how low the trainer goes for it (0..1) */
  readonly reachAt: Vector3; reach: boolean; reachBend: boolean; reachW: number; reachLow: number;
  seatM: number;
  seatWide: number;
  bike: BikeBody | null;
  /** the bike's lean into a turn (rad) and last frame's facing (the yaw rate) */
  roll: number;
  prevYaw: number;
  /** surfing (open water): the blend onto the board (0..1), the board once loaded, the swell's clock (s) */
  surfW: number;
  board: BoardBody | null;
  surfT: number;
}

export interface ActorPoolOptions {
  readonly harvestLevel: UniformNode<'float', number>;
  readonly camera?: PerspectiveCamera;
  /** CSS viewport size for `screenPositions`. */
  readonly viewport?: () => { readonly w: number; readonly h: number };
  /** The people (`createPeopleSource`); absent / null = no bodies (node tests: decals and anchors only). */
  readonly source?: CharacterSource | null;
  /** The sprite pool's uniforms (the decal material reads them); own ones when absent. */
  readonly uniforms?: BillboardUniforms;
  /** The NPC-set models (`/npc-models/`): the bicycle (`mounts.ts`); absent / null = no mounts (the rider walks). */
  readonly mounts?: CreatureModelSource | null;
  readonly warn?: (msg: string) => void;
  /**
   * Pre-compiles a person's first instance (scene and shadow pass) before anyone wears it (the host's `precompileObjects`), so
   * the first actor of a kind never builds its variant synchronously. Absent = no pre-compile.
   */
  readonly compile?: (o: Object3D) => Promise<void>;
}

const _p = new Vector3();
const _m = new Matrix4();
const _q = new Quaternion();
const _s = new Vector3();
const _v = new Vector3();
const _up = new Vector3(0, 1, 0);
const _qFlat = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2);
const ZERO_SCALE = new Matrix4().makeScale(0, 0, 0);
const TWO_PI = Math.PI * 2;

function wrapPi(a: number): number {
  let x = a % TWO_PI;
  if (x > Math.PI) x -= TWO_PI;
  else if (x <= -Math.PI) x += TWO_PI;
  return x;
}
const smooth01 = (e0: number, e1: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
/** The ground (m) one loop of gait clip `a` covers for a body `h` m tall; `toe` its planted toe's speed in body heights per second. */
const strideM = (a: AnimationAction | null, toe: number | undefined, h: number): number => a === null || toe === undefined ? 1.6 : Math.max(0.05, toe * h * a.getClip().duration);
/** A gait clip at weight `w`, held on the gait clock: the mixer never moves it on by itself. */
function setGait(a: AnimationAction | null, w: number, stride: number): void {
  if (a === null) return;
  a.setEffectiveWeight(w); a.timeScale = 0; a.time = stride * a.getClip().duration;
}

/** Riding: the highest seat a ridden creature gives (m): an alpha of the tallest (Rimetusk) fits under it. */
export const RIDE_SEAT_MAX_M = 3.7;
/** ... and how far a rider's hip joints are above what they sit on (m). */
export const RIDE_HIP_ABOVE_M = 0.07;

export class CharacterPool implements ActorPool, PeopleActing {
  readonly root = new Group();
  readonly material: MeshStandardNodeMaterial;
  readonly characterMaterial: CharacterMaterial;
  readonly uniforms: BillboardUniforms;
  /** Resolves true once the manifest is bound (false without a source or on failure). */
  readonly ready: Promise<boolean>;
  private readonly source: CharacterSource | null;
  private readonly decalGeometry: PlaneGeometry;
  private readonly decalMaterial: MeshBasicNodeMaterial;
  private readonly decals: InstancedMesh;
  /** Phase D8: ripple rings under surfers (one instance slot per rig, zero-scaled off water) */
  private readonly rippleMaterial: MeshBasicNodeMaterial;
  private readonly ripples: InstancedMesh;
  private readonly rippleTime = uniform(0).setName('ewaRippleTime');
  private water: WaterProbe | null = null;
  private readonly wet = new Uint8Array(ACTOR_POOL_SIZE);
  /** Followers with field powers (§10.7.9): metres an actor's feet float above the ground (a glide), per slot */
  private readonly lift = new Float32Array(ACTOR_POOL_SIZE);
  private dirtyRipples = false;
  private readonly rigs: Rig[] = [];
  private readonly byId = new Map<string, Rig>();
  private set: CharacterSet | null = null;
  private readonly shapes = new Map<string, ShapeTemplate | null>();
  /** Bodies on their way: each settles once its person can be worn (or cannot be had). */
  private readonly pending = new Map<string, Promise<void>>();
  /** The shared acting clips ('idle' until a scene asks for them). */
  private acting: ActingSet | null = null;
  private actingP: Promise<void> | null = null;
  private readonly freeScenes: SceneActor[] = [];
  /** Vertex layouts of bodies whose programs are built (or being built): people share one, so only the first person waits. */
  private readonly compiled = new Map<string, Promise<void>>();
  private readonly freeInst = new Map<string, Instance[]>();
  private readonly order: number[] = [];
  private ground: GroundSampler | null = null;
  private camera: PerspectiveCamera | null;
  private readonly viewport: () => { readonly w: number; readonly h: number };
  private readonly warn: (msg: string) => void;
  private readonly compile: ((o: Object3D) => Promise<void>) | null;
  private warm: Group | null = null;
  private dirtyDecals = false;
  private disposed = false;
  private shadowCount = 0;
  /** mounts: the NPC-set source, the one material, the bike rig once loaded ('loading' / 'failed' meanwhile) */
  private readonly mountSource: CreatureModelSource | null;
  private readonly mountMaterial: MeshStandardNodeMaterial;
  private bikeTemplate: CreatureRigTemplate | 'idle' | 'loading' | 'failed' = 'idle';
  private readonly freeBikes: BikeBody[] = [];
  private boardTemplate: CreatureRigTemplate | 'idle' | 'loading' | 'failed' = 'idle';
  private readonly freeBoards: BoardBody[] = [];

  constructor(o: ActorPoolOptions) {
    this.root.name = 'ewa:actors';
    this.camera = o.camera ?? null;
    this.viewport = o.viewport ?? (() => ({ w: 1, h: 1 }));
    this.warn = o.warn ?? (() => undefined);
    this.compile = o.compile ?? null;
    this.uniforms = o.uniforms ?? {
      harvestLevel: o.harvestLevel,
      cameraYaw: uniform(0).setName('ewaCharYaw'),
      cameraLean: uniform(0).setName('ewaCharLean'),
      animTime: uniform(0).setName('ewaCharTime'),
    };
    this.characterMaterial = createCharacterMaterial();
    this.material = this.characterMaterial.material;
    this.decalGeometry = new PlaneGeometry(1, 1);
    this.decalGeometry.name = 'ewa:character-decal';
    this.decalMaterial = createDecalMaterial(this.uniforms);
    this.decalMaterial.name = 'ewa:character-decal';
    this.decals = new InstancedMesh(this.decalGeometry, this.decalMaterial, ACTOR_POOL_SIZE);
    this.decals.name = 'ewa:character-decals';
    this.decals.userData = { shade: 1, ewaDecal: true };
    this.decals.renderOrder = BILLBOARD.decalRenderOrder;
    this.decals.layers.set(LAYERS.decals);
    this.decals.castShadow = false;
    this.decals.receiveShadow = false;
    this.decals.frustumCulled = false;
    for (let i = 0; i < ACTOR_POOL_SIZE; i++) this.decals.setMatrixAt(i, ZERO_SCALE);
    this.decals.count = 0;
    this.root.add(this.decals);
    this.rippleMaterial = createRippleMaterial(this.rippleTime, o.harvestLevel, o.uniforms?.shared);
    this.ripples = new InstancedMesh(this.decalGeometry, this.rippleMaterial, ACTOR_POOL_SIZE);
    this.ripples.name = 'ewa:surf-ripples';
    this.ripples.userData = { ewaDecal: true };
    this.ripples.renderOrder = BILLBOARD.decalRenderOrder;
    this.ripples.layers.set(LAYERS.decals);
    this.ripples.castShadow = false;
    this.ripples.receiveShadow = false;
    this.ripples.frustumCulled = false;
    for (let i = 0; i < ACTOR_POOL_SIZE; i++) this.ripples.setMatrixAt(i, ZERO_SCALE);
    this.ripples.count = 0;
    this.root.add(this.ripples);
    for (let i = 0; i < ACTOR_POOL_SIZE; i++) { this.rigs.push(this.makeRig(i)); this.order.push(i); }

    this.mountSource = o.mounts ?? null;
    this.mountMaterial = createMountMaterial();
    this.source = o.source ?? null;
    const src = this.source;
    if (src === null) { this.ready = Promise.resolve(false); return; }
    const warn = this.warn;
    this.ready = (async (): Promise<boolean> => {
      const set = await src.set();
      if (set === null || this.disposed) return false;
      this.set = set;
      for (const r of this.rigs) if (r.id !== null) this.bindLook(r);
      return true;
    })().catch((e: unknown) => { warn(`characters unavailable (${e instanceof Error ? e.message : String(e)})`); return false; });
  }

  /** `water` (Phase D8): the open-water probe; an actor on open water rides `g` (the surface level) with a ripple. */
  setGround(g: GroundSampler | null, water: WaterProbe | null = null): void {
    this.ground = g;
    this.water = water;
    for (const r of this.rigs) if (r.id !== null) this.place(r);
  }

  /** The ground the actors stand on at (x, z): the zone's surface (water level on open water); 0 without a zone. */
  groundAt(x: number, z: number): number {
    const g = this.ground;
    const y = g !== null ? g(x, z) : 0;
    return Number.isFinite(y) ? y : 0;
  }

  /**
   * Followers with field powers (§10.7.9): `id`'s feet float `m` metres above the ground (a glide off a cliff; 0 = on
   * the ground). The contact shadow stays on the ground; a lifted actor is no walker for the world effects (no dust
   * kicked up mid-air).
   */
  setLift(id: string, m: number): void {
    const r = this.byId.get(id);
    if (r === undefined) return;
    const v = Number.isFinite(m) && m > 0 ? m : 0;
    if (this.lift[r.slot] === v) return;
    this.lift[r.slot] = v;
    this.place(r);
  }

  /** `id`'s current `setLift` (m; 0 for an unknown id). */
  liftOf(id: string): number {
    const r = this.byId.get(id);
    return r === undefined ? 0 : this.lift[r.slot]!;
  }

  /** Phase D8: true while `id` stands on open water (tests, the client's ripple audio). */
  onWater(id: string): boolean {
    const r = this.byId.get(id);
    return r !== undefined && this.water !== null && this.water(r.feet.x, r.feet.z);
  }
  setCamera(c: PerspectiveCamera): void { this.camera = c; }

  // ---- §10.7.6 -------------------------------------------------------------------------------------------------

  spawn(id: string, d: ActorDescriptor): void {
    if (this.disposed) return;
    let r = this.byId.get(id);
    if (r === undefined) {
      r = this.rigs.find((x) => x.id === null);
      if (r === undefined) {
        const msg = `@ewa/render: ActorPool exhausted (${ACTOR_POOL_SIZE} rigs, §10.7.6)`;
        if (isDevBuild()) throw new RangeError(msg);
        console.error(msg);
        return;
      }
      r.id = id;
      this.byId.set(id, r);
      r.feet.set(0, 0, 0); r.groundN.set(0, 1, 0); r.angle = 0; r.yaw = 0; r.hasYaw = false; r.moving = false; r.running = false;
      r.speed = 0; r.hasLast = false; r.idleW = 1; r.walkW = 0; r.jogW = 0; r.runW = 0; r.striding = false; r.emote = 0; r.emoteLeft = 0; r.emoteW = 0; r.emoteAction = null; r.act = null; r.actGoal = 0; r.actW = 0;
      r.lookN = 0; r.lookW = 0; r.lookIn = nextLook(id, 0);
      r.mount = null; r.mountW = 0; r.rideW = 0; r.creep = false; r.creepW = 0; r.reach = false; r.reachW = 0; r.reachLow = 0; r.seatM = 0; r.roll = 0; r.prevYaw = 0; r.surfW = 0; r.surfT = r.slot * SURF_PHASE_S;
      this.refreshCounts();
    }
    r.name = d.name; r.guildTag = d.guildTag; r.isLocal = d.isLocal; r.hidden = false; r.bare = false; r.veiled = false;
    r.ud.sharp = d.isLocal ? 1 : 0;
    r.ud.ewaActor = id;
    if (r.look !== d.look || r.person === null) { r.look = d.look; this.bindLook(r); }
    this.place(r);
  }

  setTransform(id: string, x: number, z: number, angle: number, moving: boolean, running: boolean): void {
    const r = this.byId.get(id);
    if (r === undefined) return;
    r.feet.x = Number.isFinite(x) ? x : 0;
    r.feet.z = Number.isFinite(z) ? z : 0;
    r.angle = Number.isFinite(angle) ? angle : 0;
    if (!r.hasYaw) { r.yaw = r.angle; r.hasYaw = true; }
    r.moving = moving;
    r.running = running;
    this.place(r);
  }

  /** Hides (or shows again) one actor's body; its feet, nameplate anchor and (unless `bare`) its decal stay. */
  setHidden(id: string, hidden: boolean, bare = false): void {
    const r = this.byId.get(id);
    if (r === undefined) return;
    r.hidden = hidden;
    // (the decal is laid when somebody moves: who stands still keeps theirs otherwise)
    if (r.bare !== (hidden && bare)) { r.bare = hidden && bare; this.place(r); }
  }

  /**
   * Takes an actor out of the picture while it stands before a staged shot's lens (stage/sightline.ts). Apart from `setHidden`, which is
   * the client's: a body it hid stays hidden when the veil goes.
   */
  setVeiled(id: string, on: boolean): void {
    const r = this.byId.get(id);
    if (r !== undefined && r.veiled !== on) { r.veiled = on; this.place(r); }
  }
  isVeiled(id: string): boolean { return this.byId.get(id)?.veiled === true; }

  /** Calls `take` for everybody whose feet are within `r` m of (x, z). */
  within(x: number, z: number, r: number, take: (id: string) => void): void {
    for (const [id, a] of this.byId) { const dx = a.feet.x - x; const dz = a.feet.z - z; if (dx * dx + dz * dz < r * r) take(id); }
  }

  /**
   * Mounts (IMPLEMENTATION-NOTES "Bicycle"): `'bike'` puts the actor on the bicycle (it appears once the NPC-set model
   * has loaded; the rider blends onto it), null gets off. Kept until changed or the actor despawns.
   */
  setMount(id: string, mount: 'bike' | 'ride' | null): void {
    const r = this.byId.get(id);
    if (r === undefined) return;
    const m = mount === 'bike' || mount === 'ride' ? mount : null;
    if (r.mount === m) return;
    r.mount = m;
    if (m === 'bike') this.ensureBike(r);
  }

  /**
   * Riding (IMPLEMENTATION-NOTES "Riding"): the height (m) of the creature's back the actor sits on while mounted
   * `'ride'` (the follower pool's `seatOf`); the rider straddles it, their hips (not their feet) at the seat, by the mount's blend.
   * `wide` (0..1): a back too broad for legs to hang beside; they lie on it.
   */
  setSeat(id: string, m: number, wide = 0): void {
    const r = this.byId.get(id);
    if (r === undefined) return;
    r.seatWide = Number.isFinite(wide) ? Math.min(1, Math.max(0, wide)) : 0;
    r.seatM = Number.isFinite(m) && m > 0 ? Math.min(RIDE_SEAT_MAX_M, m) : 0;
  }

  /** The actor's mount, its blend (0..1) and whether the bike body is there (sandbox, tests). */
  mountOf(id: string): { readonly mount: 'bike' | 'ride' | null; readonly weight: number; readonly loaded: boolean } | null {
    const r = this.byId.get(id);
    return r === undefined ? null : { mount: r.mount, weight: r.mount === 'ride' ? r.rideW : r.mountW, loaded: r.mount === 'ride' ? r.seatM > 0 : r.bike !== null };
  }

  /** The bike an actor rides (null when none is attached). */
  bikeOf(id: string): BikeBody | null { return this.byId.get(id)?.bike ?? null; }

  /** Creeping: low on bent knees, the back bent, the head up, whatever the gait does under it (IMPLEMENTATION-NOTES "Wild lives"). */
  setCrouch(id: string, on: boolean): void {
    const r = this.byId.get(id);
    if (r !== undefined) r.creep = on;
  }

  /**
   * Lays the right hand on `at` (world), down on bent knees when that is low; null = lets go. The point is read every frame, so the caller moves the
   * hand by writing to it again; `bend` false: the caller has them down already (a clip that kneels). A trainer who walks, rides or emotes keeps their hands to themselves.
   */
  setReach(id: string, at: Vector3 | null, bend = true): void {
    const r = this.byId.get(id);
    if (r === undefined) return;
    r.reach = at !== null; r.reachBend = bend;
    if (at !== null) r.reachAt.copy(at);
  }

  /** Whether the shared acting clips have loaded (asked for by the first scene pose). */
  get actingReady(): boolean { return this.acting !== null; }

  /** How low a trainer has gone for what the hand is on (0 standing .. 1 down on their knees). */
  reachLowOf(id: string): number { const r = this.byId.get(id); return r === undefined ? 0 : r.reachLow * r.reachW; }

  /** Hops the actor in place for `ms` (villagers dancing along to a breakdance); 0 stops. */
  setHop(id: string, ms: number): void {
    const r = this.byId.get(id);
    if (r === undefined) return;
    if (r.hopLeft <= 0) r.hopT = 0;
    r.hopLeft = Math.max(0, ms);
  }

  setEmote(id: string, n: EmoteId): void {
    const r = this.byId.get(id);
    if (r === undefined) return;
    r.emote = n;
    r.emoteLeft = n === 0 ? 0 : emoteMs(n);
    this.startEmote(r);
  }

  /**
   * Poses actor `id` in `act` at `t` seconds of it, by weight `w`. The caller repeats it every frame while the act lasts:
   * an act nobody repeats eases out by itself. Zero allocation.
   */
  setAct(id: string, act: TrainerAct, t: number, w = 1): void {
    const r = this.byId.get(id);
    if (r === undefined) return;
    r.act = act; r.actT = t; r.actGoal = Math.min(1, Math.max(0, w));
  }

  /**
   * World position of an actor's wrist (`left` or right) as posed last frame, and the forearm's direction into `along`
   * (elbow to wrist). False while the body is not there (still loading, culled).
   */
  wristOf(id: string, left: boolean, out: Vector3, along?: Vector3): boolean {
    const g = this.byId.get(id)?.inst;
    if (g === null || g === undefined || !g.root.visible) return false;
    const w = g.bones.get(left ? 'wristl' : 'wristr'); const e = g.bones.get(left ? 'lowerarml' : 'lowerarmr');
    if (w === undefined || e === undefined) return false;
    w.getWorldPosition(out);
    if (along !== undefined) { e.getWorldPosition(along); along.subVectors(out, along).normalize(); }
    return true;
  }

  // ---- cutscenes (§10.7.11) --------------------------------------------------------------------------------------

  /** Clip `name` (the body's own or a shared acting clip) at `s` seconds, over the gait; null = none. A look, a face and a clip hold until changed. */
  setSceneClip(id: string, name: string | null, s: number, loop: boolean): void {
    const r = this.byId.get(id);
    if (r !== undefined && (name !== null || r.scene !== null)) this.sceneOf(r).clip(name, s, loop);
  }
  /** The head, some of the neck and chest, and the eyes toward a world point; null = nowhere in particular. */
  setSceneLook(id: string, at: Vector3 | null): void {
    const r = this.byId.get(id);
    if (r !== undefined && (at !== null || r.scene !== null)) this.sceneOf(r).look(at);
  }
  /** The mood on the face, and how far the mouth is open on top of it (0..1). */
  setSceneFace(id: string, mood: StageMood, mouth: number): void {
    const r = this.byId.get(id);
    if (r !== undefined) this.sceneOf(r).setFace(mood, mouth);
  }
  /** The small things a listener does, over the way they stand (`listening.ts`); null = none. */
  setSceneListen(id: string, l: Listening | null): void {
    const r = this.byId.get(id);
    if (r !== undefined && (l !== null || r.scene !== null)) this.sceneOf(r).listen(l);
  }
  clearScene(id: string): void { this.byId.get(id)?.scene?.clear(); }

  private sceneOf(r: Rig): SceneActor {
    if (r.scene === null) {
      r.scene = this.freeScenes.pop() ?? new SceneActor();
      r.scene.start(pickHash(r.id ?? ''));
      void this.loadActing();
    }
    return r.scene;
  }
  private endScene(r: Rig): void {
    if (r.scene === null) return;
    r.scene.leave();
    this.freeScenes.push(r.scene);
    r.scene = null;
  }
  private loadActing(): Promise<void> {
    this.actingP ??= (this.source?.acting?.() ?? Promise.resolve(null)).then((a) => { this.acting = a; }, () => undefined);
    return this.actingP;
  }

  /** Loads and compiles the bodies of a coming scene, and the acting clips. Settles when all of them can be worn (or cannot be had); `measured`: and can act without a pause. */
  async preloadLooks(looks: readonly string[], measured = false): Promise<void> {
    await this.ready;
    const set = this.set;
    if (set === null || this.disposed) return;
    const models = new Set(looks.map((l) => resolveLook(set, l).model));
    await Promise.all([this.loadActing(), ...[...models].map((m) => (this.shapes.has(m) ? Promise.resolve() : this.request(m)))]);
    // the bodies that wait to be worn, measured for acting here and not on the frame somebody first waves (10 to 30 ms each)
    if (measured && !this.disposed) for (const m of models) for (const g of this.freeInst.get(m) ?? []) g.acting ??= this.measure(g);
  }

  /** A look's size: the whole height with hair and hat, and the height of the eyes (m); null before the manifest is in. */
  sizeOf(look: string): { readonly heightM: number; readonly eyeM: number } | null {
    if (this.set === null) return null;
    const p = resolveLook(this.set, look).person;
    return { heightM: p.heightM, eyeM: p.eyeM ?? p.heightM * 0.8 };
  }
  /** The whole height (m) of the person an actor wears; null for an unknown id or before the manifest is in. */
  heightOf(id: string): number | null { return this.byId.get(id)?.person?.heightM ?? null; }

  despawn(id: string): void {
    const r = this.byId.get(id);
    if (r === undefined) return;
    this.byId.delete(id);
    r.id = null;
    r.emote = 0; r.emoteLeft = 0; r.emoteW = 0; r.emoteAction = null; r.act = null; r.actGoal = 0; r.actW = 0;
    r.mount = null; r.mountW = 0; r.rideW = 0; r.creep = false; r.creepW = 0; r.reach = false; r.reachW = 0; r.reachLow = 0; r.seatM = 0; r.roll = 0; r.surfW = 0;
    this.releaseBike(r);
    this.releaseBoard(r);
    this.endScene(r);
    if (r.inst !== null) this.releaseInstance(r);
    r.person = null; r.model = ''; r.lookId = null; r.look = '';
    this.decals.setMatrixAt(r.slot, ZERO_SCALE);
    this.ripples.setMatrixAt(r.slot, ZERO_SCALE);
    this.wet[r.slot] = 0;
    this.lift[r.slot] = 0;
    this.dirtyDecals = true;
    this.dirtyRipples = true;
    this.refreshCounts();
  }

  feetOf(id: string, out: Vector3): Vector3 | null {
    const r = this.byId.get(id);
    return r === undefined ? null : out.copy(r.feet);
  }

  /** xy pairs (CSS px) of every live actor's head anchor, in pool-slot order; NaN when behind the camera. */
  screenPositions(out: Float32Array): number {
    let n = 0;
    for (let i = 0; i < this.rigs.length; i++) {
      const r = this.rigs[i]!;
      if (r.id === null) continue;
      if ((n + 1) * 2 > out.length) break;
      if (!this.projectAnchor(r, out, n * 2)) { out[n * 2] = Number.NaN; out[n * 2 + 1] = Number.NaN; }
      n++;
    }
    return n;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const r of this.rigs) { this.releaseBike(r); this.releaseBoard(r); if (r.inst !== null) this.releaseInstance(r); r.id = null; }
    for (const b of this.freeBikes) b.dispose();
    this.freeBikes.length = 0;
    for (const b of this.freeBoards) b.dispose();
    this.freeBoards.length = 0;
    this.mountMaterial.dispose();
    for (const list of this.freeInst.values()) for (const g of list) disposeInstance(g);
    this.freeInst.clear();         // clones share the template geometry (disposed by the source) and the pool material
    this.byId.clear();
    for (const t of this.shapes.values()) if (t !== null) disposeMouth(t);
    this.source?.dispose();
    this.shapes.clear();
    this.decals.removeFromParent();
    this.decals.dispose();
    this.ripples.removeFromParent();
    this.ripples.dispose();
    this.rippleMaterial.dispose();
    this.decalGeometry.dispose();
    this.decalMaterial.dispose();
    if (this.warm !== null) {
      this.warm.removeFromParent();
      this.warm.traverse((o) => {
        const m = o as SkinnedMesh;
        if (m.isMesh === true) m.geometry.dispose();
        if (m.isSkinnedMesh === true) m.skeleton.dispose();
      });
      this.warm = null;
    }
    this.characterMaterial.dispose();
    this.root.removeFromParent();
  }

  // ---- frame hook + extras ---------------------------------------------------------------------------------------

  /** Per frame (host step 3): speed, gait, facing, emotes, mixers, LOD and shadow casters. Zero allocation. */
  update(dtScaledMs: number): void {
    if (this.disposed) return;
    const dtMs = Number.isFinite(dtScaledMs) ? Math.max(0, dtScaledMs) : 0;
    const dt = dtMs / 1000;
    this.rippleTime.value = (this.rippleTime.value + dt) % 1000;
    const C = CHARACTER;
    const cam = this.camera;
    const kGait = 1 - Math.exp(-dt * C.gaitBlendRate);
    const kEmote = 1 - Math.exp(-dt * C.emoteBlendRate);
    const kReach = 1 - Math.exp(-dt * REACH.blendRate);
    const kTurn = 1 - Math.exp(-dt * C.turnRate);
    const kSpeed = dt > 0 ? 1 - Math.exp(-dt / C.speedTau) : 0;
    const kMount = 1 - Math.exp(-dt * BIKE.blendRate);
    const kSurf = 1 - Math.exp(-dt * SURF.blendRate);
    const kLook = 1 - Math.exp(-dt * C.lookBlendRate);
    for (let i = 0; i < this.rigs.length; i++) {
      const r = this.rigs[i]!;
      if (r.id === null) continue;
      // measured ground speed
      if (dt > 0) {
        if (r.hasLast) {
          const d = Math.hypot(r.feet.x - r.lastX, r.feet.z - r.lastZ);
          if (d < C.teleportM) r.speed += (d / dt - r.speed) * kSpeed;
        }
        r.lastX = r.feet.x; r.lastZ = r.feet.z; r.hasLast = true;
      }
      // mounts: the bike blends in once its body is there, and is let go once the rider is off; on open water the
      // surfboard takes over (Phase D8: the bike never rides the water)
      const wet = this.wet[r.slot] === 1;
      if (r.mount === 'bike' && r.bike === null) this.ensureBike(r);
      const riding = r.mount === 'bike' && r.bike !== null && !wet;
      r.mountW += ((riding ? 1 : 0) - r.mountW) * kMount;
      if (!riding && r.mountW < 0.01) { r.mountW = 0; if (r.bike !== null) this.releaseBike(r); }
      if (wet && r.board === null) this.ensureBoard(r);
      const surfing = wet && r.board !== null;
      r.surfW += ((surfing ? 1 : 0) - r.surfW) * kSurf;
      if (!surfing && r.surfW < 0.01) { r.surfW = 0; if (r.board !== null) this.releaseBoard(r); }
      // Ewa Utopia: astride the lead (its back at `seatM`), never on open water
      const astride = r.mount === 'ride' && r.seatM > 0 && !wet;
      r.rideW += ((astride ? 1 : 0) - r.rideW) * kMount;
      if (!astride && r.rideW < 0.01) r.rideW = 0;
      const low = r.creep && !riding && !surfing && !astride;
      r.creepW += ((low ? 1 : 0) - r.creepW) * kGait; if (!low && r.creepW < 0.01) r.creepW = 0;
      const reaches = r.reach && !riding && !surfing && !astride && r.emote === 0 && r.speed < C.standMps * 2;
      r.reachW += ((reaches ? 1 : 0) - r.reachW) * kReach; if (!reaches && r.reachW < 0.01) r.reachW = 0;
      // the gait follows the MEASURED speed (feet must match the ground); the moving / running flags are hints only;
      // a rider sits still on the saddle (the idle clip under the riding pose)
      const locomote = r.speed > C.standMps && !riding && !surfing && !astride;
      const s = r.speed;
      const jogT = smooth01(C.jogFromMps, C.jogToMps, s); const runT = smooth01(C.runFromMps, C.runToMps, s);
      // off from standing: the left foot is the one that has just landed
      if (locomote && r.idleW > 0.98) r.stride = 0;
      r.striding = false;
      r.idleW += ((locomote ? 0 : 1) - r.idleW) * kGait;
      r.walkW += ((locomote ? 1 - jogT : 0) - r.walkW) * kGait;
      r.jogW += ((locomote ? jogT * (1 - runT) : 0) - r.jogW) * kGait;
      r.runW += ((locomote ? runT : 0) - r.runW) * kGait;
      // facing
      if (r.hasYaw) r.yaw = wrapPi(r.yaw + wrapPi(r.angle - r.yaw) * kTurn);
      // emote timer (an emote yields to walking)
      if (r.emoteLeft > 0) { r.emoteLeft = Math.max(0, r.emoteLeft - dtMs); if (r.emoteLeft === 0) r.emote = 0; }
      const emoting = r.emote !== 0 && r.emoteLeft > 0 && !locomote && !riding && !surfing && !astride && (r.emoteAction !== null || EMOTE_POSES[r.emote] !== null);
      r.emoteW += ((emoting ? 1 : 0) - r.emoteW) * kEmote;
      // distance LOD
      r.dist2 = cam !== null ? cam.position.distanceToSquared(r.feet) : 0;
      if (r.bike !== null) this.placeBike(r, dt, r.dist2 <= C.cullRangeM * C.cullRangeM);
      if (r.board !== null) this.placeBoard(r, dt, r.dist2 <= C.cullRangeM * C.cullRangeM);
      r.prevYaw = r.yaw;
      const g = r.inst;
      if (g === null) continue;
      // a hidden body (first person) shows while it emotes, headless, so the player sees the hands move; it still poses
      // for the eye to ride its head (`emoteHead`)
      const fpEmote = r.hidden && r.emote !== 0 && r.emoteW > 0.002;
      const visible = !r.veiled && (!r.hidden || fpEmote) && r.dist2 <= C.cullRangeM * C.cullRangeM;
      g.root.visible = visible;
      g.root.position.copy(r.feet);
      // x / z reset every frame: the breakdance tilts the root
      g.root.rotation.set(0, r.yaw, 0);
      if (r.bike !== null && r.mountW > 0) this.seatRider(r, g);
      if (r.board !== null && r.surfW > 0) this.standSurfer(r, g);
      if (r.rideW > 0) g.root.position.y += (r.seatM + RIDE_HIP_ABOVE_M - g.hipRestY * g.root.scale.y) * r.rideW;
      if (r.hopLeft > 0 && (riding || surfing || astride)) r.hopLeft = 0;
      if (r.hopLeft > 0) {
        r.hopLeft = Math.max(0, r.hopLeft - dtMs);
        r.hopT += dt;
        g.root.position.y += Math.abs(Math.sin(r.hopT * Math.PI * HOP.hz)) * HOP.heightM * Math.min(1, r.hopLeft / 250);
      }
      if (visible) pickLod(g, r.dist2);
      const sc = r.scene;
      if (!visible && !fpEmote) { sc?.skip(); continue; }
      // a clip emote replaces the gait; a procedural one (the bow, the wheel) poses bones over it, so the gait keeps its full weight
      // (weights summing below 1 would blend the bind T-pose in)
      let base = r.emoteAction !== null ? 1 - r.emoteW : 1;
      if (sc !== null) {
        // last frame's acting comes off before the mixer writes; a clip of their own takes the gait's place
        if (g.acting === null) g.acting = this.measure(g);
        sc.undo(); g.look?.setEffectiveWeight(0);
        base *= 1 - sc.step(dt, g, g.acting, this.acting);
      }
      const sum = Math.max(1e-6, r.idleW + r.walkW + r.jogW + r.runW);
      // standing with nothing else to do, a person looks round now and then
      if (g.look !== null && sc === null) {
        const free = r.idleW > 0.98 && r.emoteW < 0.01 && r.act === null && !riding && !surfing && !astride;
        const dur = g.look.getClip().duration;
        if (r.lookIn > 0) { r.lookIn -= dt; if (r.lookIn <= 0) { if (free) g.look.time = 0; else r.lookIn = 1; } }
        const on = r.lookIn <= 0 && free && r.lookIn > -(dur - 0.4);
        if (r.lookIn <= 0) { r.lookIn -= dt; if (!on && r.lookW < 0.02) { r.lookN++; r.lookIn = nextLook(r.id, r.lookN); } }
        r.lookW += ((on ? 1 : 0) - r.lookW) * kLook;
        g.look.setEffectiveWeight((r.idleW / sum) * base * r.lookW);
      }
      const p = r.person;
      g.idle?.setEffectiveWeight((r.idleW / sum) * base * (g.look !== null && sc === null ? 1 - r.lookW : 1));
      // the ground one turn of the gait clock covers, over the gaits on show (a set without a jog runs instead)
      const jog = g.jog ?? g.run; const jogV = g.jog !== null ? p?.gait.jog : p?.gait.run; const h = p !== null ? p.heightM : 1.6;
      const far = (r.walkW * strideM(g.walk, p?.gait.walk, h) + r.jogW * strideM(jog, jogV, h) + r.runW * strideM(g.run, p?.gait.run, h)) / Math.max(1e-6, r.walkW + r.jogW + r.runW);
      if (locomote && far > 0) {
        const before = r.stride; const to = before + Math.min(C.cadence[1], Math.max(C.cadence[0], s / far)) * dt;
        r.strides += Math.floor(to * 2) - Math.floor(before * 2); r.stride = to % 1; r.striding = true;
      }
      const jogW = g.jog === null ? 0 : r.jogW; const runW = r.runW + r.jogW - jogW;
      setGait(g.walk, (r.walkW / sum) * base, r.stride); setGait(g.jog, (jogW / sum) * base, r.stride); setGait(g.run, (runW / sum) * base, r.stride);
      if (r.emoteAction !== null) r.emoteAction.setEffectiveWeight(r.emoteW);
      // The mixer skips a value that did not change (and a joint no clip moves), so a pose of the pool's own is taken off again first: what it
      // turns would add up frame after frame.
      if (g.dirty) { for (let j = 0; j < g.posed.length; j++) g.posed[j]!.quaternion.copy(g.clean[j]!); g.dirty = false; }
      g.mixer.update(dt);
      if ((r.emoteW > 0.002 && r.emote !== 0 && EMOTE_POSES[r.emote] !== null) || r.act !== null || r.mountW > 0.002 || r.surfW > 0.002 || r.rideW > 0.002 || r.creepW > 0.002 || r.reachW > 0.002) {
        for (let j = 0; j < g.posed.length; j++) g.clean[j]!.copy(g.posed[j]!.quaternion);
        g.dirty = true;
      }
      if (sc !== null) {
        sc.pose(dt, r.yaw, 1 - Math.min(1, Math.max(r.mountW, r.surfW, r.rideW, r.actW, r.emote !== 0 ? r.emoteW : 0)));
        if (sc.done) this.endScene(r);
      }
      if (r.emoteW > 0.002 && r.emote !== 0) {
        const pose = EMOTE_POSES[r.emote];
        const t = (emoteMs(r.emote) - r.emoteLeft) / 1000;
        if (pose === 'bow') this.poseBow(g, r.emoteW);
        else if (pose === 'breakdance') this.poseBreakdance(g, r.emoteW, t);
        else if (pose === 'highfive') this.poseHighFive(g, r.emoteW, t);
        else if (pose === 'battle') this.poseBattle(g, r.emoteW, t);
        else if (pose === 'whip') this.poseWhip(g, r.emoteW, t);
        else if (pose === 'dab') this.poseDab(g, r.emoteW, t);
        else if (pose === 'sixseven') this.poseSixSeven(g, r.emoteW, t);
        else if (pose === 'bird') this.poseBird(g, r.emoteW, t);
        else if (pose === 'crying') this.poseCrying(g, r.emoteW, t);
      }
      r.actW += (r.actGoal - r.actW) * (1 - Math.exp(-dt * ACT.blendRate));
      r.actGoal = 0;      // asked for every frame; an act nobody repeats eases out
      if (r.act !== null) { if (r.actW > 0.004) this.poseAct(g, r.act, r.actT, r.actW); else r.act = null; }
      if (r.bike !== null && r.mountW > 0.002) this.poseRider(r, g, Math.min(1, r.mountW));
      if (r.board !== null && r.surfW > 0.002) this.poseSurfer(r, g, Math.min(1, r.surfW));
      if (r.rideW > 0.002) this.poseAstride(g, Math.min(1, r.rideW), r.seatWide);
      if (r.creepW > 0.002) this.poseCreep(g, Math.min(1, r.creepW));
      if (r.reachW > 0.002) this.poseReach(r, g, dt, Math.min(1, r.reachW));
      if (g.props.length > 0) {
        const busy = Math.max(r.mountW, r.surfW, r.rideW, r.reachW, r.act !== null ? r.actW : 0, r.emote !== 0 && EMOTE_POSES[r.emote] !== null && r.emote !== 3 ? r.emoteW : 0, r.scene?.away ?? 0);
        const shown = busy > 0.08 ? Math.max(PROP_HIDDEN, 1 - busy * 2.5) : 1;
        if (shown !== g.propsShown) { for (const q of g.props) q.scale.setScalar(shown); g.propsShown = shown; }
      }
      // after the mixer (it skips a value that did not change, so the head's scale is restored here, not left to it)
      if (g.head !== null && fpEmote !== g.headless) { g.head.scale.setScalar(fpEmote ? FP_HEADLESS_SCALE : 1); g.headless = fpEmote; }
    }
    this.pickShadowCasters();
    if (this.dirtyDecals) { this.decals.instanceMatrix.needsUpdate = true; this.dirtyDecals = false; }
    if (this.dirtyRipples) { this.ripples.instanceMatrix.needsUpdate = true; this.dirtyRipples = false; }
  }

  /** Projects the head anchor of `id` to CSS px into `out[offset..offset+1]`; false when absent or behind the camera. */
  projectHead(id: string, out: Float32Array, offset = 0): boolean {
    const r = this.byId.get(id);
    return r !== undefined && this.projectAnchor(r, out, offset);
  }

  /** Live actor ids in slot order (the order `screenPositions` writes). */
  forEachLive(cb: (id: string, name: string, guildTag: string, emote: EmoteId, emoteT: number) => void): void {
    for (let i = 0; i < this.rigs.length; i++) { const r = this.rigs[i]!; if (r.id !== null) cb(r.id, r.name, r.guildTag, r.emote, r.emoteLeft / emoteMs(r.emote)); }
  }

  /** How often the actor in `slot` has set a foot down (odd after a right one), by the clip it shows; -1 while no gait of its own is on show. */
  footfalls(slot: number): number {
    const r = this.rigs[slot];
    return r === undefined || r.id === null || !r.striding ? -1 : r.strides * 2 + (r.stride < 0.5 ? 0 : 1);
  }

  /**
   * World effects (§10.7.8): every live actor's slot, feet, ground normal, measured ground speed (m/s), facing and
   * squared camera distance, in slot order. The arguments are the rig's own vectors: read them, never keep them.
   */
  forEachWalker(visit: (slot: number, feet: Vector3, normal: Vector3, speed: number, yaw: number, dist2: number) => void): void {
    for (let i = 0; i < this.rigs.length; i++) {
      const r = this.rigs[i]!;
      if (r.id !== null && this.lift[r.slot]! < 0.2) visit(r.slot, r.feet, r.groundN, r.speed, r.yaw, r.dist2);
    }
  }

  /**
   * While the actor emotes: its head joint's world position, where that joint sits above the feet when upright
   * (world-sized, facing applied) and the head's rotation relative to its upright rest, eased in by the emote weight
   * (first person rides it). Returns that weight; 0 when not emoting. The camera updates before the pool, so this is
   * last frame's pose.
   */
  emoteHead(id: string, outHead: Vector3, outPivot: Vector3, outQ: Quaternion): number {
    const r = this.byId.get(id);
    const g = r?.inst ?? null;
    if (r === undefined || g === null || g.head === null || r.emote === 0 || r.emoteW <= 0.002) return 0;
    const w = Math.min(1, r.emoteW);
    g.head.getWorldPosition(outHead);
    _q.setFromAxisAngle(_up, r.yaw);
    outPivot.copy(g.headRest).multiplyScalar(g.root.scale.x).applyQuaternion(_q);
    // posed head × (upright head)⁻¹, the upright head being facing × bind rest
    g.head.getWorldQuaternion(outQ);
    outQ.multiply(_qd.copy(g.headRestQ).invert()).multiply(_q.invert());
    // (not `slerpQuaternions(identity, outQ, w)`: that copies the identity over its own target first)
    _qw.copy(outQ);
    outQ.identity().slerp(_qw, w);
    return w;
  }

  /** Current emote of an actor and its remaining fraction (0 = none). */
  emoteOf(id: string): { readonly n: EmoteId; readonly left: number } {
    const r = this.byId.get(id);
    return r === undefined ? { n: 0, left: 0 } : { n: r.emote, left: r.emoteLeft / emoteMs(r.emote) };
  }

  /**
   * The renderer's warm-up frame (§10.1.2 step 8): a small skinned body with the shipped GLBs' attribute formats
   * (int16 normalized positions, int8 normals, uint8 colours, joints and weights) on the character material, casting a shadow, so
   * the beauty and shadow programs exist before the first character appears (never pooled).
   */
  warmupMesh(): Object3D {
    if (this.warm !== null) return this.warm;
    const g = new BufferGeometry();
    // padded to four bytes a vertex, as the GLBs' buffer views are
    g.setAttribute('position', new InterleavedBufferAttribute(new InterleavedBuffer(new Int16Array([0, 0, 0, 0, 0, 16000, 0, 0, 8000, 0, 0, 0, 0, 0, 0, 0]), 4), 3, 0, true));
    g.setAttribute('normal', new InterleavedBufferAttribute(new InterleavedBuffer(new Int8Array([0, 0, 127, 0, 0, 0, 127, 0, 0, 0, 127, 0, 0, 0, 127, 0]), 4), 3, 0, true));
    g.setAttribute('color', new BufferAttribute(new Uint8Array([160, 160, 160, 0, 160, 160, 160, 0, 160, 160, 160, 0, 160, 160, 160, 0]), 4, true));
    g.setAttribute('skinIndex', new BufferAttribute(new Uint8Array([0, 0, 0, 0, 1, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0]), 4));
    g.setAttribute('skinWeight', new BufferAttribute(new Uint8Array([255, 0, 0, 0, 255, 0, 0, 0, 255, 0, 0, 0, 255, 0, 0, 0]), 4, true));
    g.setIndex(new BufferAttribute(new Uint16Array([0, 1, 2, 0, 2, 3]), 1));
    const bones: Bone[] = [];
    for (let i = 0; i < RIG.bones; i++) { const b = new Bone(); b.name = `warm${i}`; if (i > 0) { b.position.y = 0.05; bones[i - 1]!.add(b); } bones.push(b); }
    const body = new SkinnedMesh(g, this.material);
    body.add(bones[0]!);
    body.updateMatrixWorld(true);
    body.bind(new Skeleton(bones));
    body.castShadow = true;
    body.receiveShadow = true;
    body.layers.enable(LAYERS.dynamicShadow);
    body.frustumCulled = false;
    body.userData = { sharp: 1, ewaActor: 'warmup' };
    body.name = 'ewa:actor-warmup';
    const group = new Group();
    group.name = 'ewa:actor-warmup';
    group.add(body);
    this.warm = group;
    // the warm-up frame draws it (and its shadow) before any zone loads: people of the same layout need no build of their own
    this.compiled.set(layoutOf(body), Promise.resolve());
    return group;
  }

  has(id: string): boolean { return this.byId.has(id); }
  get liveCount(): number { return this.byId.size; }
  get capacity(): number { return this.rigs.length; }
  /** The instanced contact-decal mesh (one draw for every actor). */
  get decalMesh(): InstancedMesh { return this.decals; }
  /** Whether the character set (the manifest) is bound. */
  get setReady(): boolean { return this.set !== null; }
  /** The body an actor draws (null while its shape loads). */
  meshOf(id: string): SkinnedMesh | null { const g = this.byId.get(id)?.inst; return g === null || g === undefined ? null : g.bodies[g.lod]!; }
  /** Which of its bodies an actor draws (0 the full one), -1 without a body. */
  lodOf(id: string): number { return this.byId.get(id)?.inst?.lod ?? -1; }
  /** How far an actor's hand-held tool is out (1 shown, near 0 put away); null without one. */
  propOf(id: string): number | null { const g = this.byId.get(id)?.inst; return g === null || g === undefined || g.props.length === 0 ? null : g.propsShown; }
  /** Whether an actor's body is attached. */
  hasModel(id: string): boolean { return (this.byId.get(id)?.inst ?? null) !== null; }
  /** The resolved look an actor draws (`casual2_male:dusk`, a base look, or the hash pick), null before the manifest. */
  lookOf(id: string): string | null { return this.byId.get(id)?.lookId ?? null; }
  /** The actor's DOF-sharp bit (the local player: 1). */
  sharpOf(id: string): number { return this.byId.get(id)?.ud.sharp ?? 0; }
  /** Gait weights of an actor (sandbox, tests). */
  gaitOf(id: string): { readonly idle: number; readonly walk: number; readonly jog: number; readonly run: number; /** the gait clock, 0..1 */ readonly stride: number; readonly emote: number; readonly speed: number; readonly yaw: number } | null {
    const r = this.byId.get(id);
    if (r === undefined) return null;
    const sum = Math.max(1e-6, r.idleW + r.walkW + r.jogW + r.runW);
    return { idle: r.idleW / sum, walk: r.walkW / sum, jog: r.jogW / sum, run: r.runW / sum, stride: r.stride, emote: r.emoteW, speed: r.speed, yaw: r.yaw };
  }
  /** Counts for the budget: live, attached bodies, visible bodies, shadow casters, triangles of the visible bodies. */
  stats(): { readonly live: number; readonly bodies: number; readonly visible: number; readonly shadowCasters: number; readonly triangles: number } {
    let bodies = 0, visible = 0, triangles = 0;
    for (const r of this.rigs) {
      if (r.id === null || r.inst === null) continue;
      bodies++;
      if (r.inst.root.visible) { visible++; triangles += (r.inst.bodies[r.inst.lod]!.geometry.index?.count ?? 0) / 3; }
    }
    return { live: this.byId.size, bodies, visible, shadowCasters: this.shadowCount, triangles };
  }

  // ---- looks ------------------------------------------------------------------------------------------------------

  /** Resolves the rig's look and attaches its person when loaded, else requests them. */
  private bindLook(r: Rig): void {
    const set = this.set;
    if (set === null || r.id === null) return;
    const res = resolveLook(set, r.look);
    r.lookId = res.id;
    r.model = res.model;
    r.person = res.person;
    if (r.inst !== null && r.inst.shape !== res.model) this.releaseInstance(r);
    if (r.inst === null) {
      const t = this.shapes.get(res.model);
      if (t === undefined) void this.request(res.model);
      else if (t !== null) this.attachInstance(r, t);
    }
    if (r.inst !== null) r.inst.root.scale.setScalar(res.person.heightM);
  }

  private request(id: string): Promise<void> {
    const src = this.source;
    const under = this.pending.get(id);
    if (src === null) return Promise.resolve();
    if (under !== undefined) return under;
    let settle: () => void = () => undefined;
    const p = new Promise<void>((r) => { settle = r; });
    this.pending.set(id, p);
    const done = (t: ShapeTemplate | null): void => {
      this.pending.delete(id);
      settle();
      if (this.disposed) return;
      this.shapes.set(id, t);
      if (t === null) return;
      for (const r of this.rigs) if (r.id !== null && r.model === id && r.inst === null) this.bindLook(r);
    };
    // perf round wave 2: a first instance compiles (scene and shadow pass, every body) before anyone wears it, then waits in the free pool
    // as the first actor's instance. Everybody after that with the same layout finds the build and appears at once.
    const compiled = (t: ShapeTemplate | null): void => {
      if (t === null || this.compile === null || this.disposed) { done(t); return; }
      const g = this.createInstance(t);
      const key = layoutOf(g.bodies[0]!);
      const known = this.compiled.get(key);
      if (known !== undefined) {
        const pool = (): void => { if (this.disposed) { disposeInstance(g); return; } g.root.visible = false; this.freeList(g.shape).push(g); done(t); };
        known.then(pool, pool);
        return;
      }
      for (const b of g.bodies) { b.userData = { sharp: 0, ewaActor: '' }; b.castShadow = true; b.visible = true; }   // so the shadow-pass variant compiles too
      g.root.updateMatrixWorld(true);
      const pool = (): void => {
        if (this.disposed) { disposeInstance(g); return; }
        g.root.visible = false;
        g.lod = -1;
        for (const b of g.bodies) b.castShadow = false;
        this.freeList(g.shape).push(g);
        done(t);
      };
      const build = this.compile(g.root);
      this.compiled.set(key, build);
      build.then(pool, pool);
    };
    src.shape(id).then(compiled, () => done(null));
    return p;
  }

  private freeList(shape: string): Instance[] {
    let list = this.freeInst.get(shape);
    if (list === undefined) { list = []; this.freeInst.set(shape, list); }
    return list;
  }

  private attachInstance(r: Rig, t: ShapeTemplate): void {
    const free = this.freeInst.get(t.id);
    const g = free !== undefined && free.length > 0 ? free.pop()! : this.createInstance(t);
    for (const b of g.bodies) { b.userData = r.ud as unknown as Record<string, unknown>; b.name = `ewa:actor:${r.id ?? ''}:${t.id}`; }
    if (g.acting !== null && g.acting.face.mesh !== null) g.acting.face.mesh.userData = r.ud as unknown as Record<string, unknown>;
    pickLod(g, this.camera !== null ? this.camera.position.distanceToSquared(r.feet) : 0, true);
    g.root.position.copy(r.feet);
    g.root.rotation.set(0, r.yaw, 0);
    g.root.visible = true;
    g.mixer.stopAllAction();
    g.idle?.reset().play();
    g.look?.reset().play().setEffectiveWeight(0);
    g.walk?.reset().play();
    g.jog?.reset().play();
    g.run?.reset().play();
    // the breath is per actor, so a crowd does not sway in step
    const phase = hash01(r.id ?? '');
    if (g.idle !== null) g.idle.time = phase * g.idle.getClip().duration;
    g.idle?.setEffectiveWeight(1); g.walk?.setEffectiveWeight(0); g.jog?.setEffectiveWeight(0); g.run?.setEffectiveWeight(0);
    if (g.root.parent !== this.root) this.root.add(g.root);
    r.inst = g;
    if (r.emote !== 0) this.startEmote(r);
  }

  private releaseInstance(r: Rig): void {
    const g = r.inst!;
    r.inst = null;
    r.emoteAction = null;
    r.scene?.leave();
    g.mixer.stopAllAction();
    g.root.removeFromParent();
    g.root.visible = false;
    for (const b of g.bodies) b.castShadow = false;
    if (g.dirty) { for (let j = 0; j < g.posed.length; j++) g.posed[j]!.quaternion.copy(g.clean[j]!); g.dirty = false; }
    if (g.propsShown !== 1) { for (const q of g.props) q.scale.setScalar(1); g.propsShown = 1; }
    if (g.head !== null && g.headless) { g.head.scale.setScalar(1); g.headless = false; }
    this.freeList(g.shape).push(g);
  }

  private createInstance(t: ShapeTemplate): Instance {
    const root = cloneSkinned(t.scene);
    const bones = new Map<string, Object3D>();
    const props: Object3D[] = [];
    root.traverse((n) => {
      if ((n as SkinnedMesh).isSkinnedMesh !== true && (n as Mesh).isMesh === true) n.visible = false;
      if ((n as Bone).isBone === true) { bones.set(n.name, n); if (n.name.startsWith('prop_')) props.push(n); }
    });
    const bodies = bodiesOf(root);
    const full = bodies[0];
    if (full === undefined) throw new Error(`@ewa/render: character '${t.id}' has no skinned mesh`);
    // one bone count for everybody: it is part of the shader, and a person with a count of their own took 4 to 7 s to appear in the running game
    evenSkeleton(full);
    for (const [i, m] of bodies.entries()) {
      m.material = this.material;
      m.castShadow = false;
      m.receiveShadow = true;
      m.layers.enable(LAYERS.dynamicShadow);   // the sun's actor shadow map (lighting/sunShadow.ts)
      m.frustumCulled = true;
      m.boundingSphere = new Sphere(new Vector3(0, CHARACTER.boundsCentreY, 0), CHARACTER.boundsRadius);
      m.visible = i === 0;
      // the clone gave every body a skeleton of its own over the same bones: one is enough
      if (i > 0) m.bind(full.skeleton, m.bindMatrix);
    }
    root.name = `ewa:actor-root:${t.id}`;
    const head = bones.get('head') ?? null;
    const hip = bones.get('upperlegl');
    let hipRestY = 0.42;
    if (hip !== undefined) { root.updateMatrixWorld(true); hip.getWorldPosition(_v); root.getWorldPosition(_p); hipRestY = _v.y - _p.y; }
    let headRestY = 0.75;
    const headRest = new Vector3(0, headRestY, 0);
    const headRestQ = new Quaternion();
    if (head !== null) {
      root.updateMatrixWorld(true);
      head.getWorldPosition(_v);
      root.getWorldPosition(_p);
      headRestY = _v.y - _p.y;
      root.worldToLocal(headRest.copy(_v));
      root.getWorldQuaternion(_q).invert();
      headRestQ.copy(_q).multiply(head.getWorldQuaternion(_qd));
    }
    const posed = POSED.map((n) => bones.get(n)).filter((b): b is Object3D => b !== undefined);
    const mixer = new AnimationMixer(root);
    const action = (name: string, loop: boolean): AnimationAction | null => {
      const clip = t.clips.find((c) => c.name === name);
      if (clip === undefined) return null;
      const a = mixer.clipAction(clip);
      a.enabled = true;
      a.setLoop(loop ? LoopRepeat : LoopOnce, loop ? Infinity : 1);
      a.clampWhenFinished = !loop;
      a.setEffectiveWeight(0);
      return a;
    };
    const emotes = new Map<string, AnimationAction>();
    for (let e = 1; e < EMOTE_CLIPS.length; e++) {
      const name = EMOTE_CLIPS[e] ?? null;
      if (name === null || emotes.has(name)) continue;
      const a = action(name, false);
      if (a !== null) emotes.set(name, a);
    }
    return { shape: t.id, root, bodies, lod: 0, props, propsShown: 1, posed, clean: posed.map((b) => b.quaternion.clone()), dirty: false, head, bones, mixer, idle: action('idle', true), walk: action('walk', true), jog: action('jog', true), run: action('run', true), look: action('idle_look', true), emotes, headRestY, headRest, headRestQ, hipRestY, acting: null, headless: false };
  }

  private measure(g: Instance): ActingRig {
    const rig = new ActingRig(this.shapes.get(g.shape)!, g, this.material);
    const mouth = rig.face.mesh;
    if (mouth !== null) { mouth.userData = g.bodies[0]!.userData; mouth.layers.mask = g.bodies[0]!.layers.mask; }
    return rig;
  }

  private startEmote(r: Rig): void {
    const g = r.inst;
    if (g === null) return;
    // called off: the clip fades out as one that has run out does (dropped here it would keep its last weight in the mixer)
    if (r.emoteAction !== null && r.emote === 0) return;
    const name = r.emote === 0 ? null : EMOTE_CLIPS[r.emote] ?? null;
    const a = name === null ? null : g.emotes.get(name) ?? null;
    if (r.emoteAction !== null && r.emoteAction !== a) r.emoteAction.setEffectiveWeight(0);
    r.emoteAction = a;
    if (a === null) return;
    const loop = EMOTE_LOOPS[r.emote] === true;
    a.setLoop(loop ? LoopRepeat : LoopOnce, loop ? Infinity : 1);
    a.clampWhenFinished = !loop;
    a.reset().play();
    a.setEffectiveWeight(r.emoteW);
  }

  // ---- procedural emotes (after the mixer; the mixer rewrites the bones next frame, so nothing accumulates) -------

  /** Bow: head and chest pitched forward about the actor's right axis. */
  private poseBow(g: Instance, w: number): void {
    const head = g.bones.get('head'), chest = g.bones.get('chest');
    g.root.getWorldQuaternion(_qRoot);
    _t.set(1, 0, 0).applyQuaternion(_qRoot);
    if (chest !== undefined) tiltBone(chest, _t, EMOTE_POSE.bowChest * w);
    if (head !== undefined) tiltBone(head, _t, EMOTE_POSE.bowHead * w);
  }

  /**
   * Breakdance (emote 7): the root lifts, tilts and spins per phase (`BREAKDANCE`), the limbs flail in root space. The
   * mixer rewrites the bones and the frame start resets the root, so nothing accumulates. Zero allocation.
   */
  private poseBreakdance(g: Instance, w: number, t: number): void {
    const B = BREAKDANCE;
    const root = g.root;
    root.rotation.order = 'YXZ';
    const yaw = root.rotation.y;
    const TAU = Math.PI * 2;
    const f = Math.sin(t * TAU * B.limbHz);
    // arms (x: ±1 left / right), legs: root-space directions per phase
    let ax = 0.9, ay = 0.3, az = 0.2, lx = 0.25, ly = -1, lz = 0;
    if (t < B.toprockEnd) {
      const k = Math.sin(t * TAU * B.toprockHz);
      root.position.y += Math.abs(k) * B.toprockBounceM * w;
      root.rotation.set(0, yaw + k * B.toprockSway * w, k * 0.18 * w);
      ax = 0.5; ay = 0.6 + 0.5 * k; az = 0.5; lx = 0.3 + 0.2 * Math.abs(k); ly = -1; lz = 0.3 * k;
    } else if (t < B.windmillEnd) {
      root.position.y += B.windmillLiftM * w;
      root.rotation.set(0.25 * f * w, yaw + (t - B.toprockEnd) * TAU * B.windmillRevS * w, B.windmillTilt * w);
      ax = 1; ay = -0.1; az = 0.1 * f; lx = 0.9; ly = -0.25; lz = 0.6 * f;
    } else if (t < B.headspinEnd) {
      root.position.y += B.headspinLiftM * w;
      root.rotation.set(Math.PI * w, yaw + (t - B.windmillEnd) * TAU * B.headspinRevS * w, 0.12 * f * w);
      // upside down: root-space up is the ground — the hands brace, the legs open in a V to the sky
      ax = 0.45; ay = 1; az = 0.25; lx = 0.85; ly = -0.6; lz = 0.25 * f;
    } else if (t < B.flaresEnd) {
      const p = (t - B.headspinEnd) * B.flareHz;
      const hop = p - Math.floor(p);
      root.position.y += Math.sin(hop * Math.PI) * B.flareJumpM * w;
      root.rotation.set(hop * TAU * w, yaw + (t - B.headspinEnd) * TAU * B.flareRevS * w, 0.4 * f * w);
      ax = 1; ay = 0.4 * f; az = 0; lx = 1; ly = -0.3; lz = 0.4 * f;
    } else {
      root.position.y += B.freezeLiftM * w;
      root.rotation.set(B.freezeTiltX * w, yaw, B.freezeTiltZ * w);
      ax = 0.6; ay = 1; az = 0.1; lx = 0.7; ly = -0.4; lz = 0.6;
    }
    root.updateMatrixWorld(true);
    root.getWorldQuaternion(_qRoot);
    this.aimLimb(g, 'upperarml', 'lowerarml', ax, ay, az, w);
    this.aimLimb(g, 'upperarmr', 'lowerarmr', -ax, ay, -az, w);
    this.aimLimb(g, 'upperlegl', 'lowerlegl', lx, ly, lz, w);
    this.aimLimb(g, 'upperlegr', 'lowerlegr', -lx, ly, -lz, w);
  }

  // ---- the emote wheel's silly ones (8..14): root first, then chest / head turns, then limbs, all in root space ----

  /** Root lift (m), lean forward (rad, about x), extra yaw and roll (rad), all by the emote weight; then `_qRoot`. */
  private rootPose(g: Instance, w: number, liftM: number, lean: number, yaw: number, roll: number): void {
    const root = g.root;
    root.rotation.order = 'YXZ';
    root.position.y += liftM * w;
    root.rotation.set(lean * w, root.rotation.y + yaw * w, roll * w);
    root.updateMatrixWorld(true);
    root.getWorldQuaternion(_qRoot);
  }

  /** Turns a bone about a root-space axis (x: pitch forward, y: yaw to the left, z: roll to the right). */
  private turnBone(g: Instance, bone: string, x: number, y: number, z: number, angle: number): void {
    const b = g.bones.get(bone);
    if (b === undefined || angle === 0) return;
    _t.set(x, y, z).applyQuaternion(_qRoot);
    tiltBone(b, _t, angle);
  }

  /** One arm: the upper arm along (ux, uy, uz), the forearm along (fx, fy, fz); `side` 1 = left, -1 = right (x mirrored). */
  private arm(g: Instance, side: 1 | -1, ux: number, uy: number, uz: number, fx: number, fy: number, fz: number, w: number): void {
    const left = side === 1;
    this.aimLimb(g, left ? 'upperarml' : 'upperarmr', left ? 'lowerarml' : 'lowerarmr', ux * side, uy, uz, w);
    this.aimLimb(g, left ? 'lowerarml' : 'lowerarmr', left ? 'wristl' : 'wristr', fx * side, fy, fz, w);
  }

  /** The acts of a staged sequence (`TrainerAct`). The band sits on the left wrist, the orb arm is the right one. */
  private poseAct(g: Instance, act: TrainerAct, t: number, w: number): void {
    if (act === 'band') {
      const B = ACT.band;
      const gather = ease(t / B.gatherEnd); const up = ease((t - B.thrustAt) / (B.thrustEnd - B.thrustAt));
      // the wrist before the face, the other hand on the band; then the fist goes up and the chest opens
      const tremble = up <= 0 ? Math.sin(t * 46) * 0.012 * gather : 0;
      this.rootPose(g, w, 0.05 * Math.sin(Math.min(1, up) * Math.PI), lerp(0.16 * gather, -0.14, up) + tremble, lerp(0.22 * gather, -0.12, up), 0);
      this.turnBone(g, 'head', 1, 0, 0, lerp(0.22 * gather, -0.32, up) * w);
      this.arm(g, 1, lerp(0.35, 0.3, up), lerp(-0.1, 1, up), lerp(0.85, 0.3, up), lerp(-0.75, 0.12, up), lerp(0.7, 1, up), lerp(0.35, 0.25, up), w * Math.max(gather, up));
      this.arm(g, -1, lerp(0.35, 0.6, up), lerp(-0.45, -0.75, up), lerp(0.7, -0.35, up), lerp(-0.7, 0.35, up), lerp(0.55, -0.6, up), lerp(0.5, 0.35, up), w * Math.max(gather, up));
      this.aimLimb(g, 'upperlegl', 'lowerlegl', 0.32, -1, 0.12, w * up);
      this.aimLimb(g, 'upperlegr', 'lowerlegr', -0.32, -1, -0.16, w * up);
    } else if (act === 'throw') {
      const T = ACT.throw;
      const wind = ease(t / T.windEnd); const go = ease((t - T.windEnd) / (T.releaseAt - T.windEnd)); const rest = ease((t - T.followEnd) / 0.5);
      this.rootPose(g, w, 0.07 * Math.sin(go * Math.PI), lerp(-0.2 * wind, 0.3 * (1 - rest * 0.7), go), lerp(-0.5 * wind, 0.35 * (1 - rest), go), 0);
      this.arm(g, -1, lerp(0.55, 0.12, go), lerp(0.55, lerp(0.1, -0.6, rest), go), lerp(-0.75, lerp(1, 0.4, rest), go), lerp(0.1, -0.05, go), lerp(0.9, lerp(-0.15, -0.8, rest), go), lerp(-0.4, 1, go), w * Math.max(wind, go));
      this.arm(g, 1, lerp(0.35, 0.7, go), lerp(0.1, -0.55, go), lerp(0.9, -0.4, go), lerp(0.1, 0.4, go), lerp(0.25, -0.6, go), lerp(1, 0.2, go), w * wind);
      this.aimLimb(g, 'upperlegl', 'lowerlegl', 0.18, -0.9, 0.5 * wind, w * wind * (1 - rest));
      this.aimLimb(g, 'upperlegr', 'lowerlegr', -0.22, -1, -0.4 * wind, w * wind * (1 - rest));
    } else {
      const k = ease(t / 0.22);
      this.rootPose(g, w, 0, 0.08 * k, 0.3 * k, 0);
      this.arm(g, -1, 0.1, 0.12, 1, 0.02, 0.12, 1, w * k);
      this.arm(g, 1, 0.8, -0.6, -0.1, -0.6, -0.45, 0.3, w * k);
      this.aimLimb(g, 'upperlegl', 'lowerlegl', 0.3, -1, 0.15, w * k);
      this.aimLimb(g, 'upperlegr', 'lowerlegr', -0.3, -1, -0.15, w * k);
    }
  }

  /** High five (8): the wind-up, the SLAP, the proud hold, then the hand flapping in pain while hopping on one foot. */
  private poseHighFive(g: Instance, w: number, t: number): void {
    const H = SILLY.highFive;
    if (t < H.windEnd) {
      const k = ease(t / H.windEnd);
      this.rootPose(g, w, 0, -0.16 * k, 0.25 * k, 0);
      this.turnBone(g, 'head', 1, 0, 0, -0.2 * k * w);
      this.arm(g, -1, 0.45, 0.75, -0.45, 0.2, 0.6, -0.75, w);
    } else if (t < H.holdEnd) {
      const k = ease((t - H.windEnd) / (H.slapEnd - H.windEnd));
      const buzz = t > H.slapEnd ? Math.sin(t * 90) * 0.02 : 0;
      this.rootPose(g, w, 0.12 * Math.sin(Math.min(1, k) * Math.PI), 0.2 * k, 0.25 * (1 - k) + buzz, buzz);
      this.arm(g, -1, 0.25, 0.75, 0.6, 0.15, 0.85, 0.5, w);
    } else {
      const ph = t - H.holdEnd;
      const flap = Math.sin(ph * Math.PI * 2 * H.flapHz);
      this.rootPose(g, w, Math.abs(Math.sin(ph * Math.PI * H.hopHz)) * H.hopM, 0.1, 0.15 * Math.sin(ph * 5), 0.12 * Math.sin(ph * 7));
      this.turnBone(g, 'head', 1, 0, 0, -0.35 * w);
      this.turnBone(g, 'head', 0, 0, 1, 0.2 * Math.sin(ph * 11) * w);
      this.arm(g, -1, 0.55, -0.1, 0.8, 0.2 + 0.25 * flap, 0.6 * flap, 0.75, w);
      // the right leg pulled up: hopping on the left foot
      this.aimLimb(g, 'upperlegr', 'lowerlegr', -0.2, -0.45, 0.85, w);
      this.aimLimb(g, 'lowerlegr', 'footr', -0.1, -1, -0.15, w);
    }
    // the left hand on the hip throughout
    this.arm(g, 1, 0.75, -0.6, -0.1, -0.55, -0.45, 0.3, w);
  }

  /** "You, me, battle" (9): point at the camera, both thumbs at the own chest, then put 'em up and jab. */
  private poseBattle(g: Instance, w: number, t: number): void {
    const B = SILLY.battle;
    if (t < B.youEnd) {
      const poke = Math.max(0, Math.sin(t * Math.PI * 2 * 2.2)) * 0.12;
      this.rootPose(g, w, 0, 0.14 + poke, -0.1, 0);
      this.turnBone(g, 'head', 1, 0, 0, 0.12 * w);
      this.arm(g, -1, 0.15, 0.2, 1, 0.1, 0.25, 1, w);
      this.arm(g, 1, 0.3, -1, 0, 0.2, -1, 0.2, w);
    } else if (t < B.meEnd) {
      const k = (t - B.youEnd) / (B.meEnd - B.youEnd);
      this.rootPose(g, w, Math.sin(k * Math.PI) * 0.12, -0.2, 0, 0);
      this.turnBone(g, 'head', 1, 0, 0, -0.3 * w);
      this.arm(g, 1, 0.75, -0.2, 0.45, -0.7, 0.35, -0.55, w);
      this.arm(g, -1, 0.75, -0.2, 0.45, -0.7, 0.35, -0.55, w);
    } else {
      const ph = t - B.meEnd;
      const jab = Math.sin(ph * Math.PI * 2 * B.jabHz);
      const jl = Math.max(0, jab);
      const jr = Math.max(0, -jab);
      this.rootPose(g, w, Math.abs(Math.sin(ph * Math.PI * B.bobHz)) * B.bobM, 0.1, 0.18 * jab, 0.06 * jab);
      this.turnBone(g, 'head', 1, 0, 0, 0.15 * w);
      this.arm(g, 1, 0.35 - 0.2 * jl, -0.45 + 0.5 * jl, 0.6 + 0.4 * jl, 0.1, 0.85 - 0.75 * jl, 0.5 + 0.5 * jl, w);
      this.arm(g, -1, 0.35 - 0.2 * jr, -0.45 + 0.5 * jr, 0.6 + 0.4 * jr, 0.1, 0.85 - 0.75 * jr, 0.5 + 0.5 * jr, w);
      this.aimLimb(g, 'upperlegl', 'lowerlegl', 0.3, -1, 0.1, w);
      this.aimLimb(g, 'upperlegr', 'lowerlegr', -0.3, -1, -0.1, w);
    }
  }

  /** Whip / nae nae (10): two whips (the arm out, the forearm snapping across, a crouch), then the nae nae. */
  private poseWhip(g: Instance, w: number, t: number): void {
    const W = SILLY.whip;
    if (t < W.whipEnd) {
      const p = (t % W.whipS) / W.whipS;
      const snap = p < 0.4 ? 0 : p < 0.55 ? ease((p - 0.4) / 0.15) : 1 - ease((p - 0.55) / 0.45);
      this.rootPose(g, w, -0.04 * snap, 0.1 * snap, -0.4 * snap, -0.12 * snap);
      this.turnBone(g, 'head', 0, 1, 0, -0.35 * snap * w);
      this.arm(g, -1, 0.6 - 0.9 * snap, 0.15 + 0.15 * snap, 0.8, 0.6 - 1.1 * snap, 0.15 + 0.2 * snap, 0.8 - 0.3 * snap, w);
      this.arm(g, 1, 0.5, -0.65, 0.2, 0.1, -0.1, 1, w);
      this.aimLimb(g, 'upperlegl', 'lowerlegl', 0.25, -0.85, 0.45 * snap, w);
      this.aimLimb(g, 'lowerlegl', 'footl', 0.1, -1, -0.35 * snap, w);
    } else {
      const ph = t - W.whipEnd;
      const sway = Math.sin(ph * Math.PI * 2 * W.naeHz);
      const wave = Math.sin(ph * Math.PI * 2 * W.waveHz);
      this.rootPose(g, w, Math.abs(Math.sin(ph * Math.PI * 2 * W.naeHz)) * W.bounceM, 0.04, 0.28 * sway, 0.16 * sway);
      this.turnBone(g, 'chest', 0, 0, 1, -0.2 * sway * w);
      this.turnBone(g, 'head', 0, 0, 1, 0.25 * sway * w);
      this.arm(g, -1, 0.15, 1, 0.1, 0.15 + 0.4 * wave, 1, 0.15, w);
      this.arm(g, 1, 0.25, -1, 0.3 * sway, 0.2, -1, 0.4 + 0.3 * sway, w);
    }
  }

  /** DAB aggressively (11): six dabs snapping side to side, each with a hop, then one held and trembling with rage. */
  private poseDab(g: Instance, w: number, t: number): void {
    const D = SILLY.dab;
    const i = Math.min(D.count, Math.floor(t / D.everyS));
    const since = t - i * D.everyS;
    const side = i % 2 === 0 ? 1 : -1;
    const k = ease(Math.min(1, since / D.snapS));
    // the pose blends from the other side over the snap (the first dab from standing)
    const from = i === 0 ? 0 : -side;
    const s = from + (side - from) * k;
    const final = i >= D.count;
    const tremble = final ? Math.sin(t * Math.PI * 2 * D.trembleHz) * 0.05 : 0;
    const hop = Math.max(0, 1 - since / (final ? 0.35 : 0.2)) * (final ? D.finalHopM : D.hopM);
    this.rootPose(g, w, hop, 0.18 + tremble, 0.3 * s + tremble, -0.1 * s + tremble);
    this.turnBone(g, 'chest', 1, 0, 0, 0.2 * w);
    this.turnBone(g, 'head', 1, 0, 0, 0.55 * Math.abs(s) * w);
    this.turnBone(g, 'head', 0, 1, 0, 0.45 * s * w);
    // the far arm straight out and up toward the dab side; the near arm bent across the face, pointing the same way
    const far: 1 | -1 = s >= 0 ? 1 : -1;
    const a = Math.abs(s);
    this.arm(g, far, 0.85 * a + 0.3 * (1 - a), 0.5 * a - 0.9 * (1 - a), 0.15, 0.85 * a + 0.25 * (1 - a), 0.5 * a - 0.95 * (1 - a), 0.15, w);
    const near = (-far) as 1 | -1;
    this.arm(g, near, -0.55 * a + 0.3 * (1 - a), 0.45 * a - 0.9 * (1 - a), 0.7 * a, -0.9 * a + 0.25 * (1 - a), 0.45 * a - 0.95 * (1 - a), -0.1 * a, w);
  }

  /** Six seven (12): palms up, weighing six against seven ever faster, shrugging; then arms up for the SIX SEVEEEN. */
  private poseSixSeven(g: Instance, w: number, t: number): void {
    const S = SILLY.sixSeven;
    if (t < S.weighEnd) {
      const k = ease(Math.min(1, t / S.inEnd));
      // the weighing speeds up: phase is the integral of a rate ramping from hzFrom to hzTo
      const u = Math.max(0, t - S.inEnd), span = S.weighEnd - S.inEnd;
      const s = Math.sin(Math.PI * 2 * (S.hzFrom * u + ((S.hzTo - S.hzFrom) * u * u) / (2 * span))) * k;
      this.rootPose(g, w, Math.abs(s) * 0.05, 0.08 * k, 0.16 * s, 0.05 * s);
      this.turnBone(g, 'chest', 0, 0, 1, 0.14 * s * w);
      this.turnBone(g, 'head', 0, 0, 1, -0.28 * s * w);
      this.turnBone(g, 'head', 1, 0, 0, -0.12 * k * w);
      // upper arms down and a little forward, forearms forward with the palms up, bobbing in turn
      this.arm(g, 1, 0.3, -0.85 + 0.3 * k, 0.35 * k, 0.2, -1 + (1 + 0.5 * s) * k, k, w);
      this.arm(g, -1, 0.3, -0.85 + 0.3 * k, 0.35 * k, 0.2, -1 + (1 - 0.5 * s) * k, k, w);
      this.aimLimb(g, 'upperlegl', 'lowerlegl', 0.2, -1, 0.15 * Math.abs(s), w);
      this.aimLimb(g, 'upperlegr', 'lowerlegr', -0.2, -1, 0.15 * Math.abs(s), w);
    } else {
      const u = t - S.weighEnd;
      const k = ease(Math.min(1, u / 0.15));
      const wig = Math.sin(u * Math.PI * 2 * S.wiggleHz);
      this.rootPose(g, w, Math.sin(Math.min(1, u / 0.35) * Math.PI) * 0.3, -0.25 * k, 0.22 * wig * k, 0.1 * wig * k);
      this.turnBone(g, 'chest', 1, 0, 0, -0.15 * k * w);
      this.turnBone(g, 'head', 1, 0, 0, -0.45 * k * w);
      this.turnBone(g, 'head', 0, 0, 1, 0.15 * wig * w);
      this.arm(g, 1, 0.65, 0.7 * k - 0.3 * (1 - k), 0.15, 0.6, 0.8 * k, 0.2, w);
      this.arm(g, -1, 0.65, 0.7 * k - 0.3 * (1 - k), 0.15, 0.6, 0.8 * k, 0.2, w);
    }
  }

  /** The bird (13): crank the music box, the finger SNAPS up, then hands on the cheeks, peeking around naughtily. */
  private poseBird(g: Instance, w: number, t: number): void {
    const B = SILLY.bird;
    // the right arm thrust at the camera, the fist (the finger) up: the forearm rises with the crank, then snaps up
    const fist = (rise: number, push: number): void => {
      this.arm(g, -1, 0.2, -0.3 + 0.35 * rise, 0.9 + push, 0.05, -0.1 + 1.1 * rise, 1 - 0.75 * rise, w);
    };
    if (t < B.crankEnd) {
      const c = t * Math.PI * 2 * B.crankHz;
      const rise = 0.35 * (t / B.crankEnd);
      this.rootPose(g, w, Math.abs(Math.sin(c)) * 0.03, 0.12, -0.15, 0);
      this.turnBone(g, 'head', 1, 0, 0, 0.3 * w);
      this.turnBone(g, 'head', 0, 0, 1, 0.18 * w);
      fist(rise, 0);
      // the left hand turns a crank beside the right fist
      this.arm(g, 1, 0.05, -0.45, 0.9, -0.45 + 0.3 * Math.cos(c), 0.35 * Math.sin(c), 0.75, w);
    } else if (t < B.holdEnd) {
      // the snap up, then held there with the head cocked
      const k = ease(Math.min(1, (t - B.crankEnd) / (B.popEnd - B.crankEnd)));
      this.rootPose(g, w, 0, 0.12 + 0.06 * k, -0.15 * (1 - k), 0.06 * k);
      this.turnBone(g, 'head', 1, 0, 0, (0.3 - 0.4 * k) * w);
      this.turnBone(g, 'head', 0, 0, 1, (0.18 + 0.12 * k) * w);
      fist(0.35 + 0.65 * k, 0.15 * k);
      this.arm(g, 1, 0.6, -0.5 - 0.3 * k, 0.3 - 0.2 * k, 0.5, -0.6, 0.3, w);
    } else {
      // hands on the cheeks, hunched and giggling, peeking left and right: did anybody see that?
      const u = t - B.holdEnd;
      const k = ease(Math.min(1, u / B.cheeksS));
      const peek = Math.sin(u * Math.PI * 2 * B.peekHz) * k;
      const giggle = Math.sin(u * Math.PI * 2 * B.giggleHz) * k;
      this.rootPose(g, w, Math.abs(giggle) * 0.025 - 0.04 * k, 0.16 * k, 0.12 * peek, 0.06 * peek);
      this.turnBone(g, 'chest', 1, 0, 0, (0.12 + 0.04 * giggle) * k * w);
      this.turnBone(g, 'head', 0, 1, 0, B.peekRad * peek * w);
      this.turnBone(g, 'head', 1, 0, 0, 0.12 * k * w);
      this.turnBone(g, 'head', 0, 0, 1, -0.15 * peek * w);
      // blend from the bird / dangling arm to both palms on the cheeks
      const ux = 0.45, uy = -0.55 + 0.05 * giggle, uz = 0.55, fx = -0.4, fy = 0.85, fz = 0.25;
      this.arm(g, -1, 0.2 + (ux - 0.2) * k, 0.05 + (uy - 0.05) * k, 1.05 + (uz - 1.05) * k, 0.05 + (fx - 0.05) * k, 1 + (fy - 1) * k, 0.25, w);
      this.arm(g, 1, 0.6 + (ux - 0.6) * k, -0.8 + (uy + 0.8) * k, 0.1 + (uz - 0.1) * k, 0.5 + (fx - 0.5) * k, -0.6 + (fy + 0.6) * k, 0.3 + (fz - 0.3) * k, w);
    }
  }

  /** Crying (14): hands to the face, the shoulders heaving, and every so often a WAIL (head back, arms flung up). */
  private poseCrying(g: Instance, w: number, t: number): void {
    const C = SILLY.crying;
    const k = ease(Math.min(1, t / C.faceEnd));
    const sob = Math.sin(t * Math.PI * 2 * C.sobHz);
    const wp = t < C.faceEnd ? 1 : ((t - C.faceEnd) % C.wailEvery) / C.wailS;
    const wail = wp < 1 ? Math.sin(wp * Math.PI) : 0;
    this.rootPose(g, w, Math.abs(sob) * 0.03 * k, (0.12 + 0.04 * sob) * (1 - wail) - 0.18 * wail, 0, 0.05 * sob);
    this.turnBone(g, 'chest', 1, 0, 0, (0.22 + 0.08 * sob) * k * (1 - wail) * w);
    this.turnBone(g, 'head', 1, 0, 0, (0.4 * k * (1 - wail) - 0.6 * wail) * w);
    this.turnBone(g, 'head', 0, 0, 1, 0.15 * Math.sin(t * 4) * w);
    // blend of three arm poses: hanging (rest), hands on the face, flung up in the wail
    const face = (1 - wail) * k;
    const rest = 1 - face - wail;
    const ux = 0.3 * face + 0.7 * wail + 0.25 * rest, uy = 0.6 * wail - 0.1 * face - 0.9 * rest, uz = 0.85 * face + 0.2 * wail;
    const fx = -0.3 * face + 0.75 * wail + 0.2 * rest, fy = 0.85 * face + 0.65 * wail - 0.9 * rest, fz = 0.25 * face;
    this.arm(g, 1, ux, uy, uz, fx, fy, fz, w);
    this.arm(g, -1, ux, uy, uz, fx, fy, fz, w);
  }

  // ---- mounts (IMPLEMENTATION-NOTES "Bicycle") ----------------------------------------------------------------------

  /** Gives the rig a bike body once the model is loaded (requests it the first time). */
  private ensureBike(r: Rig): void {
    if (r.bike !== null) return;
    const t = this.bikeTemplate;
    if (t === 'idle') { this.requestBike(); return; }
    if (typeof t === 'string') return;
    const b = this.freeBikes.pop() ?? new BikeBody(t, this.mountMaterial, r.ud as unknown as Record<string, unknown>);
    b.mesh.userData = r.ud as unknown as Record<string, unknown>;
    b.wheelA = 0; b.crankA = 0;
    b.root.visible = false;
    this.root.add(b.root);
    r.bike = b;
  }

  private requestBike(): void {
    this.bikeTemplate = 'loading';
    this.requestMount(BIKE.model, `the bicycle model '${BIKE.model}' is unavailable: riders stay on foot`, (t) => { this.bikeTemplate = t; });
  }

  /** Loads a mount's rig from the NPC-set source once; no model = `'failed'` with one warning. */
  private requestMount(model: string, missing: string, done: (t: CreatureRigTemplate | 'failed') => void): void {
    const src = this.mountSource;
    if (src === null) { done('failed'); return; }
    src.model(model).then((m) => {
      if (this.disposed) return;
      if (m?.rig === undefined) { this.warn(missing); done('failed'); return; }
      done(m.rig);
    }, () => { done('failed'); });
  }

  /** Gives a surfer's rig a board once the model is loaded (requests it the first time). */
  private ensureBoard(r: Rig): void {
    if (r.board !== null) return;
    const t = this.boardTemplate;
    if (t === 'idle') {
      this.boardTemplate = 'loading';
      this.requestMount(SURF.model, `the surfboard model '${SURF.model}' is unavailable: surfers stand on the water`, (x) => { this.boardTemplate = x; });
      return;
    }
    if (typeof t === 'string') return;
    const b = this.freeBoards.pop() ?? new BoardBody(t, this.mountMaterial, r.ud as unknown as Record<string, unknown>);
    b.mesh.userData = r.ud as unknown as Record<string, unknown>;
    b.root.visible = false;
    this.root.add(b.root);
    r.board = b;
  }

  private releaseBoard(r: Rig): void {
    const b = r.board;
    if (b === null) return;
    r.board = null;
    b.root.removeFromParent();
    this.freeBoards.push(b);
  }

  /** The board floating at the feet (the water level): the heading, the swell, the nose up with speed. */
  private placeBoard(r: Rig, dt: number, inRange: boolean): void {
    const b = r.board!;
    const S = SURF;
    r.surfT = (r.surfT + dt) % SURF_CLOCK_WRAP_S;
    const ph = r.surfT * S.hz * TWO_PI;
    const nose = Math.min(S.noseMax, Math.max(0, r.speed) * S.nosePerMps);
    b.root.visible = inRange && r.surfW > 0.2;
    b.root.position.copy(r.feet);
    b.root.position.y += Math.sin(ph) * S.bobM - S.sinkM;
    b.root.rotation.order = 'YXZ';
    // a positive x turn dips the nose (+z): the swell's pitch and the speed lift it
    b.root.rotation.set(-(Math.sin(ph + 1.1) * S.pitch + nose), r.yaw, Math.sin(ph * 0.73 + 0.4) * S.roll);
    b.root.updateMatrixWorld(true);
  }

  /** The surfer's root on the deck (the board's swell, the knees bent), turned side-on to it, by the blend. */
  private standSurfer(r: Rig, g: Instance): void {
    const b = r.board!;
    const w = r.surfW;
    _off.set(0, SURF.deckM - SURF.crouchM, 0).applyQuaternion(b.root.quaternion).add(b.root.position);
    g.root.position.lerp(_off, w);
    _qs.setFromAxisAngle(_up, SURF.stanceYaw).premultiply(b.root.quaternion);
    g.root.quaternion.slerp(_qs, w);
  }

  /**
   * After the mixer: the surfer leans in a little, looks along the travel, holds the arms out and stands on the deck
   * (two-bone IK to two spots fore and aft of its centre, knees forward and out), by the blend `w`. Zero allocation.
   */
  private poseSurfer(r: Rig, g: Instance, w: number): void {
    const b = r.board!;
    const S = SURF;
    g.root.updateMatrixWorld(true);
    g.root.getWorldQuaternion(_qRoot);
    this.turnBone(g, 'spine', 1, 0, 0, S.leanSpine * w);
    this.turnBone(g, 'chest', 1, 0, 0, S.leanChest * w);
    this.turnBone(g, 'head', 0, 1, 0, S.headTurn * w);
    for (let k = 0; k < 2; k++) {
      const side = k === 0 ? 1 : -1;
      const l = side === 1;
      this.arm(g, side, S.armUpper[0], S.armUpper[1], S.armUpper[2], S.armFore[0], S.armFore[1], S.armFore[2], w);
      // the left foot (towards the nose) forward on the deck, the right one aft
      const th = g.bones.get(l ? 'upperlegl' : 'upperlegr'), sh = g.bones.get(l ? 'lowerlegl' : 'lowerlegr'), ft = g.bones.get(l ? 'footl' : 'footr');
      if (th !== undefined && sh !== undefined && ft !== undefined) {
        _t.set(0, S.deckM + S.ankleUpM, side * S.footM);
        b.root.localToWorld(_t);
        _pole.set(0.35 * side, 0.1, 1).normalize().applyQuaternion(_qRoot);
        twoBoneIk(th, sh, ft, _t, _pole, w);
        this.aimLimb(g, l ? 'footl' : 'footr', l ? 'toesl' : 'toesr', 0.25 * side, -0.3, 1, w);
      }
    }
  }

  /** After the mixer: the hips come down by `CREEP.dropK` of their height, the feet stay where the gait put them, by the blend `w`. Zero allocation. */
  private poseCreep(g: Instance, w: number): void {
    const K = CREEP;
    g.root.updateMatrixWorld(true);
    g.root.getWorldQuaternion(_qRoot);
    const fl = g.bones.get('footl'); const fr = g.bones.get('footr');
    if (fl === undefined || fr === undefined) return;
    fl.getWorldPosition(_footL); fr.getWorldPosition(_footR);
    g.root.position.y -= g.hipRestY * g.root.scale.y * K.dropK * w;
    g.root.updateMatrixWorld(true);
    this.turnBone(g, 'spine', 1, 0, 0, K.spine * w);
    this.turnBone(g, 'chest', 1, 0, 0, K.chest * w);
    this.turnBone(g, 'head', 1, 0, 0, -K.head * w);
    for (let k = 0; k < 2; k++) {
      const l = k === 0;
      const th = g.bones.get(l ? 'upperlegl' : 'upperlegr'), sh = g.bones.get(l ? 'lowerlegl' : 'lowerlegr'), ft = l ? fl : fr;
      if (th === undefined || sh === undefined) continue;
      _pole.set(l ? 0.28 : -0.28, 0, 1).normalize().applyQuaternion(_qRoot);
      twoBoneIk(th, sh, ft, l ? _footL : _footR, _pole, 1);
    }
  }

  /** After the mixer: down as far as the point asks for, the back bent over it, the right hand on it (palm down, elbow out), by the blend `w`. Zero allocation. */
  private poseReach(r: Rig, g: Instance, dt: number, w: number): void {
    const K = REACH;
    const up = g.bones.get('upperarmr'), lo = g.bones.get('lowerarmr'), wr = g.bones.get('wristr');
    if (up === undefined || lo === undefined || wr === undefined) return;
    const h = g.root.scale.y;
    const want = 1 - smooth01(K.lowAt * h, K.standAt * h, r.reachAt.y - r.feet.y);
    r.reachLow += (want - r.reachLow) * (1 - Math.exp(-dt * K.rate));
    const low = r.reachBend ? r.reachLow * w : 0;
    g.root.updateMatrixWorld(true);
    g.root.getWorldQuaternion(_qRoot);
    const fl = g.bones.get('footl'); const fr = g.bones.get('footr');
    if (fl !== undefined && fr !== undefined && low > 0.002) {
      fl.getWorldPosition(_footL); fr.getWorldPosition(_footR);
      g.root.position.y -= g.hipRestY * h * K.dropK * low;
      g.root.updateMatrixWorld(true);
      for (let k = 0; k < 2; k++) {
        const l = k === 0;
        const th = g.bones.get(l ? 'upperlegl' : 'upperlegr'), sh = g.bones.get(l ? 'lowerlegl' : 'lowerlegr');
        if (th === undefined || sh === undefined) continue;
        _pole.set(l ? 0.5 : -0.5, 0, 1).normalize().applyQuaternion(_qRoot);
        twoBoneIk(th, sh, l ? fl : fr, l ? _footL : _footR, _pole, 1);
      }
    }
    // the further the point, the more of the back goes with the arm
    const far = Math.max(0, Math.hypot(r.reachAt.x - r.feet.x, r.reachAt.z - r.feet.z) - K.nearM * h / 1.55);
    const lean = Math.min(K.leanMax, K.lean + K.leanLow * r.reachLow + far * K.leanFar) * w;
    this.turnBone(g, 'spine', 1, 0, 0, lean * 0.55);
    this.turnBone(g, 'chest', 1, 0, 0, lean * 0.45);
    this.turnBone(g, 'head', 1, 0, 0, -lean * 0.35);
    // the other hand on its own knee
    this.arm(g, 1, 0.28, -0.78, 0.42, -0.05, -0.55, 0.75, r.reachLow * w * 0.9);
    // the wrist a little behind and over the point, the hand down onto it
    _t.set(0, K.wristUpM, -K.wristBackM).multiplyScalar(h / 1.55).applyQuaternion(_qRoot).add(r.reachAt);
    _pole.set(-1, -0.35, -0.2).normalize().applyQuaternion(_qRoot);
    twoBoneIk(up, lo, wr, _t, _pole, w);
    const hand = g.bones.get('handr');
    if (hand !== undefined) aimBone(wr, hand, _t.sub(r.reachAt).negate().normalize(), w * 0.8);
  }

  private releaseBike(r: Rig): void {
    const b = r.bike;
    if (b === null) return;
    r.bike = null;
    b.mesh.castShadow = false;
    b.root.removeFromParent();
    this.freeBikes.push(b);
  }

  /** The bike at the feet: the facing, a lean into the turn, wheels and crank turned by the ground covered. */
  private placeBike(r: Rig, dt: number, inRange: boolean): void {
    const b = r.bike!;
    const B = BIKE;
    const riding = r.mount === 'bike';
    let want = 0;
    if (riding && dt > 0) {
      const rate = wrapPi(r.yaw - r.prevYaw) / dt;
      want = Math.max(-B.rollMax, Math.min(B.rollMax, -rate * r.speed * B.rollK));
    }
    r.roll += (want - r.roll) * (1 - Math.exp(-dt * B.rollRate));
    b.root.visible = inRange && r.mountW > 0.35;
    b.root.position.copy(r.feet);
    b.root.rotation.order = 'YXZ';
    b.root.rotation.set(0, r.yaw, r.roll * r.mountW);
    const s = r.speed > CHARACTER.standMps ? r.speed : 0;
    const radius = B.wheelRadiusM * B.sizeK;
    b.wheelA = (b.wheelA + Math.min(s / radius, B.wheelMaxRad) * dt) % TWO_PI;
    b.crankA = (b.crankA + Math.min(s / (radius * B.gear), B.crankMaxRad) * dt) % TWO_PI;
    b.pose();
    b.root.updateMatrixWorld(true);
  }

  /** The rider's root onto the saddle: raised and moved back in the bike's frame, rolled with it (by the blend). */
  private seatRider(r: Rig, g: Instance): void {
    const b = r.bike!;
    const w = r.mountW;
    const B = BIKE;
    _off.set(B.saddle[0], B.saddle[1] * B.sizeK + B.hipAboveM - g.hipRestY * g.root.scale.y, B.saddle[2] * B.sizeK).multiplyScalar(w).applyQuaternion(b.root.quaternion);
    g.root.position.add(_off);
    g.root.rotation.order = 'YXZ';
    g.root.rotation.set(0, r.yaw, r.roll * w);
  }

  /**
   * After the mixer: the rider leans forward (spine, chest; the head back up), the hands on the grips and the feet on
   * the pedals (two-bone IK, knees forward, elbows out), by the mount blend `w`. Zero allocation.
   */
  private poseRider(r: Rig, g: Instance, w: number): void {
    const b = r.bike!;
    const B = BIKE;
    g.root.updateMatrixWorld(true);
    g.root.getWorldQuaternion(_qRoot);
    this.turnBone(g, 'spine', 1, 0, 0, B.leanSpine * w);
    this.turnBone(g, 'chest', 1, 0, 0, B.leanChest * w);
    this.turnBone(g, 'head', 1, 0, 0, B.headUp * w);
    const bq = b.root.quaternion;
    for (let k = 0; k < 2; k++) {
      const side = k === 0 ? 1 : -1;
      const l = side === 1;
      // hands: the wrist above / behind the grip, the elbow out and down
      const up = g.bones.get(l ? 'upperarml' : 'upperarmr'), lo = g.bones.get(l ? 'lowerarml' : 'lowerarmr'), wr = g.bones.get(l ? 'wristl' : 'wristr');
      if (up !== undefined && lo !== undefined && wr !== undefined) {
        _t.set(B.grip[0] * side * B.sizeK, B.grip[1] * B.sizeK + B.wristUpM, B.grip[2] * B.sizeK - B.wristBackM);
        b.root.localToWorld(_t);
        _pole.set(side, -0.7, -0.4).normalize().applyQuaternion(_qRoot);
        twoBoneIk(up, lo, wr, _t, _pole, w);
        this.aimLimb(g, l ? 'wristl' : 'wristr', l ? 'handl' : 'handr', 0.1 * side, -0.45, 1, w);
      }
      // feet: the ankle above / behind the pedal, the knee forward and a little out; the foot level and forward
      const th = g.bones.get(l ? 'upperlegl' : 'upperlegr'), sh = g.bones.get(l ? 'lowerlegl' : 'lowerlegr'), ft = g.bones.get(l ? 'footl' : 'footr');
      const pedal = l ? b.pedalL : b.pedalR;
      if (th !== undefined && sh !== undefined && ft !== undefined && pedal !== null) {
        pedal.getWorldPosition(_t);
        _t.add(_off.set(0, B.ankleUpM, -B.ankleBackM).applyQuaternion(bq));
        _pole.set(0.2 * side, 0.15, 1).normalize().applyQuaternion(_qRoot);
        twoBoneIk(th, sh, ft, _t, _pole, w);
        this.aimLimb(g, l ? 'footl' : 'footr', l ? 'toesl' : 'toesr', 0, -0.3, 1, w);
      }
    }
  }

  /**
   * Riding (IMPLEMENTATION-NOTES "Riding"): after the mixer, the rider sits astride the creature: thighs forward and
   * apart round its back, shins down its flanks, the torso a little forward, the hands down on its shoulders. By the
   * blend `w`. On a `wide` back (0..1) the legs lie on it, stretched out ahead. Zero allocation.
   */
  private poseAstride(g: Instance, w: number, wide: number): void {
    g.root.updateMatrixWorld(true);
    g.root.getWorldQuaternion(_qRoot);
    this.turnBone(g, 'spine', 1, 0, 0, 0.12 * w);
    this.turnBone(g, 'head', 1, 0, 0, -0.1 * w);
    for (let k = 0; k < 2; k++) {
      const side: 1 | -1 = k === 0 ? 1 : -1;
      const l = side === 1;
      this.aimLimb(g, l ? 'upperlegl' : 'upperlegr', l ? 'lowerlegl' : 'lowerlegr', 0.55 * side, -0.3 + 0.28 * wide, 0.78, w);
      this.aimLimb(g, l ? 'lowerlegl' : 'lowerlegr', l ? 'footl' : 'footr', 0.3 * side, -1 + 0.9 * wide, 0.05 + 0.85 * wide, w);
      this.arm(g, side, 0.25, -0.75, 0.6, 0.05, -0.55, 0.85, w);
    }
  }

  /** Aims a limb along a root-space direction (`_qRoot` holds the root's world rotation). */
  private aimLimb(g: Instance, upper: string, lower: string, x: number, y: number, z: number, w: number): void {
    const u = g.bones.get(upper), l = g.bones.get(lower);
    if (u === undefined || l === undefined) return;
    _t.set(x, y, z).normalize().applyQuaternion(_qRoot);
    aimBone(u, l, _t, w);
  }

  /** Shadows from the nearest `shadowCasters` visible people within `shadowRangeM`: the body on show casts. */
  private pickShadowCasters(): void {
    const C = CHARACTER;
    const o = this.order;
    // insertion sort of slot indices by camera distance (48 entries, no allocation)
    for (let i = 1; i < o.length; i++) {
      const v = o[i]!;
      const d = this.rigs[v]!.id === null ? Infinity : this.rigs[v]!.dist2;
      let j = i - 1;
      while (j >= 0) {
        const w = this.rigs[o[j]!]!;
        const dw = w.id === null ? Infinity : w.dist2;
        if (dw <= d) break;
        o[j + 1] = o[j]!;
        j--;
      }
      o[j + 1] = v;
    }
    let n = 0;
    const range2 = C.shadowRangeM * C.shadowRangeM;
    for (let i = 0; i < o.length; i++) {
      const r = this.rigs[o[i]!]!;
      if (r.id === null || r.inst === null) continue;
      const cast = n < C.shadowCasters && r.inst.root.visible && r.dist2 <= range2;
      for (const [i, b] of r.inst.bodies.entries()) b.castShadow = cast && i === r.inst.lod;
      if (r.bike !== null) r.bike.mesh.castShadow = cast;
      if (cast) n++;
    }
    this.shadowCount = n;
  }

  // ---- internals -------------------------------------------------------------------------------------------------

  /** Feet on the ground, the decal on the ground normal. */
  private place(r: Rig): void {
    const g = this.ground;
    const y = g !== null ? g(r.feet.x, r.feet.z) : 0;
    const lift = this.lift[r.slot]!;
    r.feet.y = (Number.isFinite(y) ? y : 0) + lift;
    if (g !== null) {
      const d = CHARACTER.normalProbeM;
      const hx = g(r.feet.x + d, r.feet.z) - g(r.feet.x - d, r.feet.z);
      const hz = g(r.feet.x, r.feet.z + d) - g(r.feet.x, r.feet.z - d);
      r.groundN.set(-hx, 2 * d, -hz);
      if (!Number.isFinite(r.groundN.x + r.groundN.z) || r.groundN.lengthSq() < 1e-8) r.groundN.set(0, 1, 0);
      r.groundN.normalize();
    }
    const wet = this.water !== null && this.water(r.feet.x, r.feet.z);
    if (wet) {
      // a surfer: flat on the level, a ripple instead of the contact shadow
      r.groundN.set(0, 1, 0);
      this.decals.setMatrixAt(r.slot, ZERO_SCALE);
      _s.set(RIPPLE.sizeM, RIPPLE.sizeM, 1);
      _p.copy(r.feet);
      _p.y += RIPPLE.liftM;
      _m.compose(_p, _qFlat, _s);
      this.ripples.setMatrixAt(r.slot, _m);
      this.wet[r.slot] = 1;
      this.dirtyRipples = true;
      this.dirtyDecals = true;
      if (r.inst !== null) r.inst.root.position.copy(r.feet);
      return;
    }
    if (this.wet[r.slot] === 1) { this.wet[r.slot] = 0; this.ripples.setMatrixAt(r.slot, ZERO_SCALE); this.dirtyRipples = true; }
    _q.setFromUnitVectors(_up, r.groundN).multiply(_qFlat);
    // a gliding actor's shadow stays on the ground, smaller the higher it flies; under a rider lies their creature's
    const k = r.bare || r.veiled || (r.mount === 'ride' && r.seatM > 0) ? 0 : lift > 0 ? Math.max(0.45, 1 - lift / 12) : 1;
    _s.set(CHARACTER.decalM * k, CHARACTER.decalM * k, 1);
    _p.copy(r.feet);
    _p.y += 0.01 - lift;
    _m.compose(_p, _q, _s);
    this.decals.setMatrixAt(r.slot, _m);
    this.dirtyDecals = true;
    if (r.inst !== null) r.inst.root.position.copy(r.feet);
  }

  /** Decal instances drawn: up to the highest live slot (slots are reused lowest-first). */
  private refreshCounts(): void {
    let top = 0;
    for (const x of this.rigs) if (x.id !== null) top = x.slot + 1;
    this.decals.count = top;
    this.ripples.count = top;
  }

  /** The head anchor: the head joint's world position raised to the look's top (+ margin), projected. */
  private projectAnchor(r: Rig, out: Float32Array, offset: number): boolean {
    const g = r.inst;
    const top = r.person?.heightM ?? HEAD_ANCHOR_M;
    if (g !== null && g.head !== null && g.root.visible) {
      g.head.updateWorldMatrix(true, false);
      g.head.getWorldPosition(_v);
      const scale = r.person?.heightM ?? 1;
      return this.projectPoint(_v.x, _v.y + (top - g.headRestY * scale) + CHARACTER.headMarginM, _v.z, out, offset);
    }
    return this.projectPoint(r.feet.x, r.feet.y + top + CHARACTER.headMarginM, r.feet.z, out, offset);
  }

  private projectPoint(x: number, y: number, z: number, out: Float32Array, offset: number): boolean {
    const cam = this.camera;
    if (cam === null) return false;
    _p.set(x, y, z).project(cam);
    if (_p.z < -1 || _p.z > 1) return false;
    const vp = this.viewport();
    out[offset] = (_p.x * 0.5 + 0.5) * vp.w;
    out[offset + 1] = (-_p.y * 0.5 + 0.5) * vp.h;
    return true;
  }

  private makeRig(i: number): Rig {
    return {
      slot: i, ud: { sharp: 0, ewaActor: '' }, id: null, look: '', lookId: null, model: '', person: null,
      name: '', guildTag: '', isLocal: false, hidden: false, bare: false, veiled: false, feet: new Vector3(), groundN: new Vector3(0, 1, 0), angle: 0, yaw: 0, hasYaw: false,
      moving: false, running: false, speed: 0, lastX: 0, lastZ: 0, hasLast: false, idleW: 1, walkW: 0, jogW: 0, runW: 0, stride: 0, strides: 0, striding: false, lookIn: 10, lookW: 0, lookN: 0, emote: 0, emoteLeft: 0,
      emoteW: 0, hopLeft: 0, hopT: 0, emoteAction: null, act: null, actT: 0, actGoal: 0, actW: 0, inst: null, scene: null, dist2: 0,
      mount: null, mountW: 0, rideW: 0, creep: false, creepW: 0, reachAt: new Vector3(), reach: false, reachBend: true, reachW: 0, reachLow: 0, seatM: 0, seatWide: 0, bike: null, roll: 0, prevYaw: 0, surfW: 0, board: null, surfT: i * SURF_PHASE_S,
    };
  }
}

const _qRoot = new Quaternion();
const _footL = new Vector3();
const _footR = new Vector3();
const _t = new Vector3();
const _pole = new Vector3();
const _off = new Vector3();
const _qd = new Quaternion();
const _qw = new Quaternion();

/** Smoothstep on 0..1 (clamped). */
function lerp(a: number, b: number, k: number): number { return a + (b - a) * k; }
function ease(x: number): number {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
}

/** The joints the pool turns after the mixer (riding, surfing, the procedural emotes, the staged acts). */
const POSED = ['spine', 'chest', 'neck', 'head', ...['l', 'r'].flatMap((s) => [`upperarm${s}`, `lowerarm${s}`, `wrist${s}`, `upperleg${s}`, `lowerleg${s}`, `foot${s}`])];

/** A put-away tool's scale (0 would break its normals). */
const PROP_HIDDEN = 0.001;

/** Seconds until actor `id` looks round for the `n`-th time: its own rhythm, the same on every client. */
function nextLook(id: string, n: number): number {
  const [a, b] = CHARACTER.lookEveryS;
  return a + (b - a) * (pickHash(`${id}#${n}`) / 4294967296);
}

/** What a body's program depends on beside the material: its attributes' formats and its bone count. */
function layoutOf(m: SkinnedMesh): string {
  const parts = Object.entries(m.geometry.attributes).map(([name, a]) => {
    const q = a as BufferAttribute & { readonly data?: { readonly stride: number }; readonly offset?: number };
    return `${name}:${q.array.constructor.name}:${q.itemSize}:${q.normalized}:${q.data?.stride ?? 0}:${q.offset ?? 0}`;
  });
  return `${parts.sort().join('|')}#${m.skeleton.bones.length}`;
}

/** Shows the body that fits the camera distance; `fresh` ignores the slack at the borders. */
function pickLod(g: Instance, dist2: number, fresh = false): void {
  const M = CHARACTER.lodM;
  let want = 0;
  for (let i = 0; i < M.length && i + 1 < g.bodies.length; i++) {
    const slack = fresh ? 1 : g.lod > i ? 1 - CHARACTER.lodHysteresis : 1 + CHARACTER.lodHysteresis;
    const m = M[i]! * slack;
    if (dist2 > m * m) want = i + 1;
  }
  if (want === g.lod) return;
  const casts = g.lod >= 0 && g.bodies[g.lod]!.castShadow;
  g.lod = want;
  for (let i = 0; i < g.bodies.length; i++) { const b = g.bodies[i]!; b.visible = i === want; b.castShadow = casts && i === want; }
}

function disposeInstance(g: Instance): void {
  g.acting?.dispose();
  g.mixer.stopAllAction();
  g.mixer.uncacheRoot(g.root);
  g.bodies[0]!.skeleton.dispose();
  g.root.removeFromParent();
}
