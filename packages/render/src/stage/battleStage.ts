/**
 * SPEC §10.7.5 `BattleStage` (Pillar 7: battles happen where you are standing).
 *
 * `dress(at, terrain, participants)` raises an arena out of the ground at (x, z) — no screen transition, no scene
 * unload: a 7 m plinth ring in the biome's stone (library surface, metre UVs, a stone curb), eight lathed rope posts
 * with sagging ropes, two lathed beacon pylons whose emissive housings take the zone's accent type colour and carry
 * the two RESERVED spot lights, and ≤ 6 spectators (procedural characters from the actor pool)
 * on the far half. The arena root is a child of the scene, never of the zone root, so the zone's light list and
 * graph are identical before and during a battle (Pillar 7 test, §50.4.6). The two beacon lights exist from
 * `createRenderer` on (warm-up light set, C13: a light appearing mid-battle would recompile every lit program) and sit
 * at intensity 0 while undressed. Since 2026-10-25 they cast no shadow map: they are local lights in the layout's
 * uniform loop (`lighting/layout.ts`), so they add no code to any lit program.
 *
 * Battlers are `CreatureBillboard`s from the shared `SpritePool`: side 0 (the player's) on the near half showing its
 * back sprite, side 1 on the far half showing its front, 5.5 m apart along the heading's view axis (§10.7.4
 * interpretation P5), all DOF-sharp. Phase D6 doubles: a side holding two battlers (render `BattlerRef.slot` = the field
 * position 0 / 1) spreads them on the diagonal of the shot (`doublesPlace`), mirrored per side, every foot
 * disc (`STAGE.battlerFootR`) on the ring; `fitCentre` keeps those four discs on a hall floor too. VFX spawn between battler anchors; `impact_crit` flashes the target white;
 * impacts pulse the beacons. `undress(ms)` sinks and hides the dressing and releases the battlers; it disposes
 * nothing shared (library materials, the sprite pool, the actor pool stay).
 */
import {
  BufferAttribute, CatmullRomCurve3, Color, Group, LatheGeometry, Mesh, MeshStandardNodeMaterial, Object3D, SpotLight, TubeGeometry, Vector2,
  Vector3,
} from 'three/webgpu';
import type { BufferGeometry, Material, PerspectiveCamera, UniformNode } from 'three/webgpu';
import { float, uniform, vec4 } from 'three/tsl';
import type { AuraKind, BattlerPose, BattlerRef, BattleStage, EvolutionHandle, EvolutionRequest, HallBounds, HatchHandle, HatchRequest, SpriteDescriptor, Terrain, TypeName, VfxId } from '../contracts.js';
import type { EffectsFlags, HarvestLevel, WeatherKind } from '../descriptors.js';
import type { MaterialLibrary } from '../materials/library.js';
import type { SurfaceId } from '../materials/surfaces.js';
import { paintSurfaceColor } from '../materials/library.js';
import { BATTLER_SEPARATION, BATTLE_YAW_OFFSET, DOUBLES_MAX_WIDTH_M, GIANT_NEAR_MAX_M, GIANT_YAW_OFFSET, INSPECT_AIM, INSPECT_DISTANCE, INSPECT_OFFSET, NOMINAL_BATTLER_HEIGHT_M, RING_DIAMETER, SLOT_SPACING, TRAINER_SLOT_M, GIANT_GROW, battleHeight, battleSeparation, battlerSlot, doublesSpacing, forwardOfYaw, giantBossHeight, giantSlot, trainerSlot, type ShotSubject, DOUBLES_MAX_LENGTH_M, doublesPlace, doublesSeparation } from '../camera/battle.js';
import type { CueAim, DioramaRig } from '../camera/rig.js';
import type { BillboardPool, CreatureBillboard } from '../sprites/billboard.js';
import { FAINT_THUD_T, LUNGE } from '../sprites/tables.js';
import { TYPE_COLORS, hexToLinearInto, validateTypeColorTable } from '../sprites/typeColors.js';
import { AuraSystem } from './aura.js';
import { BattleCatch, type CatchPhase } from './battleCatch.js';
import { CatchFilm } from './catchFilm.js';
import { CROWD, crowdMood } from './crowd.js';
import { HallCrowd } from './hallCrowd.js';
import { BossStage } from './boss/bossStage.js';
import type { HallKind, HallNow } from './boss/hallSet.js';
import { Cinema } from './cinema.js';
import { FILM } from './films/film.js';
import { SendOut } from './sendOut.js';
import { Sightline } from './sightline.js';
import { WinShot, type WinShotKind } from './winShot.js';
import type { CharacterPool } from './actors.js';
import { EvolutionSequence } from './evolution.js';
import { HatchStage } from './hatch.js';
import { SignatureSystem, type SignatureAnchor, type SignaturePlayOptions } from './signature.js';
import { isVfxId, type VfxAnchor, type VfxSystem } from './vfx.js';
import { WILD, leaveGround, treadGround, type Trodden, type WildSlots } from './wildGround.js';

// ---- numbers -------------------------------------------------------------------------------------------------------

export const STAGE = Object.freeze({
  ringRadius: RING_DIAMETER / 2,
  /** Gigantify's rim (HDR red-violet): a giant battler's silhouette glows in it. */
  giantRim: [2.4, 0.25, 1.1] as const,
  ringTop: 0.06,
  ringChamfer: 0.04,
  ringSkirt: 0.45,
  ringSegments: 64,
  curbInner: 3.5, curbOuter: 3.85, curbHeight: 0.16,
  /**
   * Six posts on five eighths of the circle: the side the battle camera looks in from (`BATTLE_YAW_OFFSET` round from behind the
   * player's side) is open, so no rope crosses the creatures' feet.
   */
  postRadius: 4.35, postCount: 6, postStepDeg: 45, postHeight: 0.85, ropeSag: 0.14, ropeRadius: 0.022, ropeHeights: [0.42, 0.74] as const,
  beaconRadius: 4.7, beaconHeight: 2.3,
  /** The pylons, in degrees from the toward-camera axis to its right: either side of the battle camera's own sector. */
  beaconAzimuthsDeg: [106, -22] as const, beaconWhiteMix: 0.55,
  beaconIntensity: 90, beaconRange: 18, beaconAngle: 0.8, beaconPenumbra: 0.6, beaconDecay: 2,
  housingEmissive: 3.2,
  pulseMs: 260, pulseGain: 0.9,
  spectatorRadius: 5.9, spectatorAnglesDeg: [28, -28, 58, -58, 88, -88] as const,
  dressMs: 450, sinkM: 0.7,
  inspectExitMs: 350,
  /**
   * Ground cover under a dressed arena (IMPLEMENTATION-NOTES Part 5, T1): grass / tufts / flowers are hidden inside
   * `coverHideM` (the ring, curb, posts and beacon pylons) and grow back by `coverOuterM`; small props (bushes, small
   * rocks, stumps, logs), big rocks and trees are hidden inside `propHideM` with a hard edge (a trunk that grew through the
   * ring stood before the foe). The trees round it stay.
   */
  coverHideM: 4.9, coverOuterM: 6.6, propHideM: 5.0,
  /**
   * The lens' side of the main arena: everything that grows (grass, bushes, rocks, trees) between the battle camera and the two sides is
   * gone for the length of the battle, in a disc from `lensOverM` past the ring's centre to behind the camera: half the way out
   * plus `lensMarginM` wide, measured to the shot (at least `lensMinM` out, so a later, wider shot finds it done). Grass eases back over
   * `lensRampM`; what stands taller has a hard edge (half a tree is no tree).
   */
  lensMinM: 9, lensMarginM: 3.5, lensShiftM: 0.5, lensRampM: 1.6,
  /**
   * Ground samples on the ring's rim and the curb's outer edge the arena is seated on. With a terrain pad (the zone is
   * loaded) the seat is the lowest that the 0.45 m skirt still closes on the downhill side (never above the highest
   * sample) and the pad cuts everything above it; without one the highest sample wins, capped by the skirt.
   */
  seatSamples: 24,
  /** M3 review R-forgewall-2: the terrain above the seat is levelled inside `padInnerM` (ring, curb, posts, pylons) and eases back by `padOuterM`. */
  padInnerM: 5.0, padOuterM: 7.0,
  /**
   * A giant raid's field reaches past the ring: ground cover, props and trees are hidden this far (m) from the centre.
   */
  giantCoverM: 7.5, giantCoverOuterM: 9.5, giantPropM: 9,
  /** Arenas whose ground cover is masked (main + 3 spectator arenas; 2 mask slots each, slots 0..7). */
  coverArenas: 4,
  /**
   * The evolution sequence's site (main-arena slots, free while undressed): grass hidden inside 1.3 m of the creature
   * (back by 2.3 m), small props inside 1.6 m, merged static props within 1.9 m of a point 1 m toward the camera.
   */
  evoCoverInnerM: 1.3, evoCoverOuterM: 2.3, evoPropHideM: 1.6, evoCutM: 1.9,
  /**
   * Phase A halls (`dress(…, hall)`): the trainers stand this far from the centre (camera/battle.ts `trainerSlot`:
   * `TRAINER_SIDE_DEG` off the battle axis since the M3 review R-all-1; content `ARENA_SLOT_M`); everything keeps `hallMarginM`
   * (+ its own radius) from the hall's floor edge. The rope posts may pull in to `postMinScale` of their radius, the
   * pylons to `pylonMinRadius`, the spectators to `spectatorMinRadius`; what still does not fit is not shown.
   */
  trainerSlotM: TRAINER_SLOT_M, trainerR: 0.4, ringFitR: 4.0, hallMarginM: 0.1,
  postMinScale: 0.92, postR: 0.1, pylonMinRadius: 4.05, pylonR: 0.3, spectatorMinRadius: 4.9, spectatorR: 0.45, fitStep: 0.1,
  /**
   * Phase D6: the foot disc of a battler (half the 1.1 m contact-shadow decal of a creature on a 1.6 m card).
   * A doubles battler's feet stand hypot(BATTLER_SEPARATION / 2, SLOT_SPACING / 2) ≈ 2.89 m from the centre, so the disc
   * stays on the 3.5 m ring top; `fitCentre` checks the four discs against the hall floor.
   */
  battlerFootR: 0.55,
  /** A battler already standing moves to its new place (a bigger or smaller foe came in) at this rate (1/s). */
  shiftRate: 6,
  /** A lunge stops this far (m) short of the bodies touching, between these (m). */
  reachGapM: 0.15, reachMinM: 0.6, reachMaxM: 4.6,
  /** A hit's knock-back by its strength (0..1): from the first to the second × the pose's; divided by a big body's heft. */
  recoil: [0.45, 2.1] as const, heftM: 1.6,
  /** Dust at the feet per impact effect, and of a body going down; a battler this tall (m) shakes the ring as it lands. */
  dust: { impact_resist: 0.35, impact_normal: 0.8, impact_super: 1.3, impact_crit: 1.6 } as Readonly<Record<string, number>>,
  thudShake: 0.16, thudMs: 240, heavyM: 2,
  /** Below this share of its HP a battler shows it (`setWeak`), fully at `weakFull`. */
  weakFrom: 0.34, weakFull: 0.1,
  /**
   * What brings the crowd to its feet, 0..1 (`cheer`): a hit from `from` strength up, a KO, a creature coming out. The spectators round the ring
   * hop from `hopFrom` on, one after the other.
   */
  cheer: { from: 0.55, ko: 1, out: 0.5, hopFrom: 0.5, hopGapMs: 90, hopMs: 620 },
  /** The white flash of a hit of strength 0..1: base + share; and the strength of a hurt nobody measured. */
  flash: [0.4, 0.3] as const, plainHit: 0.35,
});

/** Ground-cover mask the stage writes (the zone's `ScatterMask`; IMPLEMENTATION-NOTES Part 5, T1). */
export interface GroundCoverMask {
  set(slot: number, x: number, z: number, inner: number, outer: number, floor: number, classes: number): void;
  clear(slot: number): void;
}
/** Static props inside a ring (the zone's merged prop meshes; stage/propCutaway.ts, M2-battle-8). */
export interface PropCutawayLike { hide(slot: number, x: number, z: number, r: number): void; restore(slot: number): void }
/** The level pad under a ring (the zone's terrain chunks; stage/terrainPad.ts, M3 review R-forgewall-2). */
export interface TerrainPadLike { level(slot: number, x: number, z: number, y: number, inner: number, outer: number): void; restore(slot: number): void }
/** `COVER` bits (zone/scatter.ts), repeated so the stage does not import the zone builder. */
const COVER_GROUND = 1; const COVER_SMALL = 2; const COVER_LARGE = 4; const COVER_TREE = 8;
/** Mask slots owned by the stage: 2 per covered arena (0..7) + the main arena's lens side (8 its grass, 9 what stands taller) + a wild battle's own two (10, 11); the rest are the creature reveal's (stage/groundCover.ts). */
export const STAGE_COVER_SLOTS = 12;
const LENS_SLOT = 8;
/** The static-prop cut of a signature's film (the arenas' own are 0 to 3). */
const FILM_CUT = 9;
/** Who stands this far outside a film's sky (m) is taken out too: a big creature would reach in. */
const FILM_ROOM = 1.5;
/** The widest half of a scattered rock or a crown (m). */
const FILM_REACH = 4.5;
const WILD_SLOTS: WildSlots = { near: 0, foe: 10, room: 1, lens: LENS_SLOT, lensTall: LENS_SLOT + 1, under: 11 };

/**
 * "the biome's plaza stone" per battle terrain (cobble is the shared default). Sky takes Skyrend's plaza `cobble`, not
 * the near-white `cloud_stone`: a pale battler on a white ring had no edge (M3 review R-all-4, 2026-12-10).
 */
export const TERRAIN_SURFACE: Readonly<Record<Terrain, SurfaceId>> = Object.freeze({
  none: 'cobble', grove: 'cobble', cinder: 'cinder_basalt', salt: 'wet_rock', storm: 'wet_flagstone', marrow: 'marrow_sandstone',
  vesper: 'lichen_stone', forge: 'castle_granite', sky: 'cobble', shrine: 'eclipse_stone', rift: 'void_floor',
});

/** Accent type per terrain when the zone's `accentType` was not supplied (`setAccentType`). */
export const TERRAIN_ACCENT: Readonly<Record<Terrain, TypeName>> = Object.freeze({
  none: 'Normal', grove: 'Grass', cinder: 'Fire', salt: 'Water', storm: 'Electric', marrow: 'Ground', vesper: 'Ghost', forge: 'Steel',
  sky: 'Flying', shrine: 'Psychic', rift: 'Cosmic',
});

// ---- deps ------------------------------------------------------------------------------------------------------------

/** Terrain queries the stage needs (the zone's `TerrainCollider` satisfies it). */
export interface StageGround {
  sample(x: number, z: number): number;
  normal?(x: number, z: number, out: Vector3): Vector3;
  /** Footprints / blockers (camera occluders): the evolution sequence picks a clear spot for the creature. */
  blocked?(x: number, z: number): boolean;
  /** What a creature may stand on (walkable, not blocked). */
  passable?(x: number, z: number): boolean;
  /** Phase D8: feet height with open water at its level (the zone collider); actors use it when present */
  surfaceY?(x: number, z: number): number;
  /** Phase D8: open water (a surfer stands here) */
  onWater?(x: number, z: number): boolean;
}

export interface StageDeps {
  readonly parent: Object3D;
  readonly sprites: BillboardPool;
  readonly vfx: VfxSystem;
  readonly rig: DioramaRig;
  readonly actors: CharacterPool;
  readonly materials: MaterialLibrary;
  readonly effects: () => EffectsFlags;
  readonly harvestLevel: () => HarvestLevel;
  readonly camera: PerspectiveCamera;
  readonly viewport: () => { readonly w: number; readonly h: number };
  /** Arena-local weather (host day cycle + precipitation). */
  readonly weather?: (w: WeatherKind) => void;
  /** The validated type colour table (colourblind modes) for the HUD's type badges (M2-battle-7). */
  readonly typeColors?: (t: Readonly<Record<TypeName, string>>) => void;
  /** What casts a still shadow round the ring changed (the clearing is done, or has grown back). */
  readonly shadowsDue?: () => void;
  /** Dust and chips kicked up at a point of the ring (the world's lit particles); `k` = how much, (dx, dz) = the way they fly. `wild`: no ring, but what lies there. */
  readonly dust?: (x: number, y: number, z: number, k: number, dx: number, dz: number, wild: boolean) => void;
  /** Post exposure / vignette: the evolution sequence dims the world around the creature (restored exactly). */
  readonly post?: { readonly exposure: UniformNode<'float', number>; readonly vignette: UniformNode<'float', number>; readonly staged?: { dark: number } } | null;
  /** 0 night … 1 day: how much light a leader's hall has to take away. */
  readonly daylight?: () => number;
  /** Compiles an object's programs before it shows (a leader's hall set). */
  readonly compile?: (o: Object3D) => Promise<void>;
  /** The plain lens of a cutscene (`Renderer.setSceneMode`): a hatch is filmed with it. */
  readonly sceneMode?: (on: boolean) => void;
}

/**
 * `grow`: Gigantify's size factor now (1 = normal) and where it eases to (`setGiant`), per real ms over `growMs`;
 * `base`: the layout's own factor (a giant raid's boss stands at `giantBossHeight`).
 */
/* `w`, `l`: the drawn body's width and length (m) at `base`; `x`, `y`, `z` where it stands and `tx`, `tz` where it belongs (arena
 * local); `placed` false = not yet there (it appears in place); `body` = laid out with its 3D body; `thudMs` = its fall lands in. */
interface Battler {
  readonly ref: BattlerRef; bb: CreatureBillboard; id: string; hpFrac: number; grow: number; growTo: number; growMs: number; base: number;
  h: number; w: number; l: number; card: boolean; x: number; y: number; z: number; tx: number; tz: number; placed: boolean; body: boolean; thudMs: number;
  /** not seen before it enters (`awaitEntrance`) */
  waits: boolean;
}

interface Arena {
  readonly root: Group;
  readonly ring: Mesh;
  readonly curb: Mesh;
  readonly posts: Group;
  readonly pylons: Group;
  readonly center: Vector3;
  /** A wild battle's: nothing is built, the ground is as it is (stage/wildGround.ts). */
  wild: boolean;
  dressed: boolean;
  /** 0 = sunk/hidden … 1 = up. */
  rise: number;
  riseTarget: number;
  riseMs: number;
}

const _v = new Vector3();
const _w = new Vector3();
const _n = new Vector3();
const _fwd = new Vector3();
const _hole = { x: 0, z: 0, r: 0 };
const _near: Trodden = { x: 0, z: 0, r: 0 };
const _foe: Trodden = { x: 0, z: 0, r: 0 };
const _eye: Trodden = { x: 0, z: 0, r: 0 };
const _ext = { h: 1, w: 1, l: 1, card: true };
const DEG = Math.PI / 180;

function refKey(r: BattlerRef): string { return `${r.side}:${r.slot}`; }

const _fitOut: [number, number] = [0, 0];
const _hand = new Vector3();
const _slotOut: [number, number] = [0, 0];

/** Whether a disc of radius `r` at world (x, z) lies on the hall's floor rectangle. */
export function inHall(h: HallBounds, x: number, z: number, r: number): boolean {
  const dx = x - h.x; const dz = z - h.z;
  const c = Math.cos(h.yaw); const s = Math.sin(h.yaw);
  const lx = c * dx - s * dz; const lz = s * dx + c * dz;
  return Math.abs(lx) <= h.hw - r + 1e-9 && Math.abs(lz) <= h.hd - r + 1e-9;
}

/**
 * Phase A: the arena centre nearest (x, z) that keeps the ring (+ curb) and both trainer slots (`trainerSlot` for the
 * battle axis of diorama yaw `yaw`) on the hall floor; per hall axis the feasible interval is intersected, and an
 * axis too short for all of them takes the interval's middle. World (x, z) into `out`.
 * Phase D6: the four doubles battler foot discs (±BATTLER_SEPARATION / 2 along the axis, ±SLOT_SPACING / 2 across it,
 * radius `battlerFootR`) are part of the need list. They lie inside the ring-fit disc (2.89 + 0.55 < 4.0), so they
 * never move the centre today; listing them keeps the guarantee if the ring or the spacing changes.
 */
export function fitCentre(h: HallBounds, x: number, z: number, yaw: number, out: [number, number]): [number, number] {
  const c = Math.cos(h.yaw); const s = Math.sin(h.yaw);
  const dx = x - h.x; const dz = z - h.z;
  let lx = c * dx - s * dz; let lz = s * dx + c * dz;
  const fx = -Math.sin(yaw); const fz = -Math.cos(yaw);                       // the battle axis (world) → hall local
  // the two trainer slots, world offsets → hall local
  const t0 = trainerSlot(0, 0, fx, fz, 0, _slotOut);
  const ox = c * t0[0] - s * t0[1]; const oz = s * t0[0] + c * t0[1];
  const t1 = trainerSlot(0, 0, fx, fz, 1, _slotOut);
  const px = c * t1[0] - s * t1[1]; const pz = s * t1[0] + c * t1[1];
  const m = STAGE.hallMarginM;
  const need: (readonly [number, number, number])[] = [[0, 0, STAGE.ringFitR + m], [ox, oz, STAGE.trainerR + m], [px, pz, STAGE.trainerR + m]];
  // Phase D6: the doubles battlers' feet (the battle axis and its right-hand normal, in hall local)
  const rx = Math.cos(yaw); const rz = -Math.sin(yaw);
  const ax = (c * fx - s * fz) * (BATTLER_SEPARATION / 2); const az = (s * fx + c * fz) * (BATTLER_SEPARATION / 2);
  const bx = (c * rx - s * rz) * (SLOT_SPACING / 2); const bz = (s * rx + c * rz) * (SLOT_SPACING / 2);
  for (const sa of [-1, 1]) for (const sb of [-1, 1]) need.push([sa * ax + sb * bx, sa * az + sb * bz, STAGE.battlerFootR + m]);
  const fit = (v: number, half: number, axis: 0 | 1): number => {
    let lo = -Infinity; let hi = Infinity;
    for (const n of need) { lo = Math.max(lo, -half + n[2] - n[axis]); hi = Math.min(hi, half - n[2] - n[axis]); }
    return lo > hi ? (lo + hi) / 2 : Math.min(hi, Math.max(lo, v));
  };
  lx = fit(lx, h.hw, 0); lz = fit(lz, h.hd, 1);
  out[0] = h.x + c * lx + s * lz; out[1] = h.z - s * lx + c * lz;
  return out;
}

function sameFrame(a: SpriteDescriptor['front'], b: SpriteDescriptor['front']): boolean {
  return a.atlas === b.atlas && a.rect[0] === b.rect[0] && a.rect[1] === b.rect[1] && a.rect[2] === b.rect[2] && a.rect[3] === b.rect[3];
}

/** Same sprite frames and size (alpha / shiny may differ: those are uniform writes). */
function sameSprite(a: SpriteDescriptor, b: SpriteDescriptor): boolean {
  return a === b || (sameFrame(a.front, b.front) && sameFrame(a.back, b.back) && a.heightM === b.heightM && a.types[0] === b.types[0]);
}

// ---- geometry (built once; shared by every arena instance) ------------------------------------------------------------

function latheFrom(points: readonly (readonly [number, number])[], segments: number): LatheGeometry {
  return new LatheGeometry(points.map(([r, y]) => new Vector2(r, y)), segments);
}

/** Planar metre UVs (x, z) — library surfaces tile world-constant (IMPLEMENTATION-NOTES M3). */
function metreUvs(g: BufferGeometry): BufferGeometry {
  const p = g.getAttribute('position');
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { uv[i * 2] = p.getX(i); uv[i * 2 + 1] = p.getZ(i); }
  g.setAttribute('uv', new BufferAttribute(uv, 2));
  return g;
}

function ringGeometry(): BufferGeometry {
  const S = STAGE;
  const r = S.ringRadius;
  return metreUvs(latheFrom([[0.001, -S.ringSkirt], [r, -S.ringSkirt], [r, S.ringTop - S.ringChamfer], [r - S.ringChamfer, S.ringTop], [0.001, S.ringTop]], S.ringSegments));
}

function curbGeometry(): BufferGeometry {
  const S = STAGE;
  const c = S.ringChamfer;
  return metreUvs(latheFrom([
    [S.curbOuter, -S.ringSkirt], [S.curbOuter, S.curbHeight - c], [S.curbOuter - c, S.curbHeight], [S.curbInner + c, S.curbHeight],
    [S.curbInner, S.curbHeight - c], [S.curbInner, S.ringTop - 0.01],
  ], S.ringSegments));
}

function postGeometry(): BufferGeometry {
  const h = STAGE.postHeight;
  return latheFrom([[0.001, -0.2], [0.075, -0.2], [0.075, h - 0.08], [0.09, h - 0.05], [0.07, h], [0.001, h + 0.02]], 10);
}

function pylonGeometry(): BufferGeometry {
  const h = STAGE.beaconHeight;
  return latheFrom([[0.001, -0.2], [0.26, -0.2], [0.26, 0.12], [0.16, 0.2], [0.11, h - 0.35], [0.17, h - 0.3], [0.17, h - 0.26], [0.001, h - 0.26]], 12);
}

function housingGeometry(): BufferGeometry {
  const h = STAGE.beaconHeight;
  return latheFrom([[0.001, h - 0.26], [0.13, h - 0.24], [0.16, h - 0.1], [0.12, h + 0.02], [0.001, h + 0.05]], 8);
}

function capGeometry(): BufferGeometry {
  const h = STAGE.beaconHeight;
  return latheFrom([[0.001, h + 0.04], [0.2, h + 0.05], [0.05, h + 0.2], [0.001, h + 0.22]], 8);
}

/** Rope segments between adjacent posts: tubes along a sagging curve, merged per height into one geometry. */
function ropeGeometry(height: number): BufferGeometry {
  const S = STAGE;
  const parts: BufferGeometry[] = [];
  for (let i = 0; i < S.postCount - 1; i++) {
    const a0 = i * S.postStepDeg * DEG; const a1 = (i + 1) * S.postStepDeg * DEG;
    const p0 = new Vector3(Math.cos(a0) * S.postRadius, height, Math.sin(a0) * S.postRadius);
    const p1 = new Vector3(Math.cos(a1) * S.postRadius, height, Math.sin(a1) * S.postRadius);
    const mid = p0.clone().add(p1).multiplyScalar(0.5); mid.y -= S.ropeSag;
    parts.push(new TubeGeometry(new CatmullRomCurve3([p0, mid, p1]), 8, S.ropeRadius, 5, false).toNonIndexed());
  }
  let n = 0;
  for (const g of parts) n += g.getAttribute('position').count;
  const pos = new Float32Array(n * 3); const nor = new Float32Array(n * 3); const uv = new Float32Array(n * 2);
  let o = 0;
  for (const g of parts) {
    const P = g.getAttribute('position'); const N = g.getAttribute('normal'); const U = g.getAttribute('uv');
    for (let i = 0; i < P.count; i++, o++) {
      pos.set([P.getX(i), P.getY(i), P.getZ(i)], o * 3); nor.set([N.getX(i), N.getY(i), N.getZ(i)], o * 3);
      uv.set([U.getX(i) * 1.2, U.getY(i) * 0.15], o * 2);
    }
    g.dispose();
  }
  const out = new LatheGeometry([new Vector2(0, 0), new Vector2(0, 1)], 3);   // typed shell, attributes replaced below
  out.setIndex(null);
  out.setAttribute('position', new BufferAttribute(pos, 3));
  out.setAttribute('normal', new BufferAttribute(nor, 3));
  out.setAttribute('uv', new BufferAttribute(uv, 2));
  out.computeBoundingSphere();
  return out;
}

// ---- the stage ----------------------------------------------------------------------------------------------------------

export class Stage implements BattleStage {
  readonly root = new Group();
  /** Battle-form auras (`SpriteDescriptor.aura`): flames, a floor sigil and a rim glow per battler holding a form. */
  readonly aura: AuraSystem;
  /** Signature moves drawn in 3D (stage/signature.ts): the client's cinematic plays one through `signature()`. */
  readonly signatures: SignatureSystem;
  /** The catch on the stage (stage/battleCatch.ts): the orb, the pull-in, the wobbles, the burst or the break-out. */
  readonly catcher: BattleCatch;
  /** The staged sequences (stage/cinema.ts): the Majin / Tenjin transformation and the trainers' face-off. */
  readonly cinema: Cinema;
  /** A leader's hall (stage/boss): the set piece its rule moves, its light, the turning point and the finish. */
  readonly boss: BossStage;
  /** The last shot of a won trainer battle. */
  readonly winShot: WinShot;
  /** Takes whoever stands before a staged shot's lens out of the picture (stage/sightline.ts). */
  private readonly sightline: Sightline;
  /** The people on a hall's benches while a battle is fought there (stage/hallCrowd.ts). */
  readonly benches: HallCrowd;
  private readonly hopIn: number[] = [];
  /** The orbs a trainer sends creatures out with (stage/sendOut.ts). */
  readonly sender: SendOut;
  private readonly trainers: [string | null, string | null] = [null, null];
  /** a staged sequence's tint of the beacons: its weight, colour and gain */
  private tint = 0; private readonly tintColor = new Color(); private tintGain = 1; private readonly ownColor = new Color(1, 1, 1);
  readonly beaconLights: readonly SpotLight[];
  private readonly beaconTargets: readonly Object3D[];
  private readonly housingColor: UniformNode<'vec3', Vector3>;
  private readonly housingMaterial: MeshStandardNodeMaterial;
  private readonly geo: { ring: Map<SurfaceId, BufferGeometry>; curb: BufferGeometry; post: BufferGeometry; pylon: BufferGeometry; housing: BufferGeometry; cap: BufferGeometry; ropes: BufferGeometry[] };
  private readonly main: Arena;
  private readonly spectatorArenas: Arena[] = [];
  private readonly battlers = new Map<string, Battler>();
  private readonly battlerList: Battler[] = [];
  private readonly spectators: string[] = [];
  private inspected: CreatureBillboard | null = null;
  private terrain: Terrain = 'none';
  private accent: TypeName | null = null;
  private typeTable: Readonly<Record<TypeName, string>> = TYPE_COLORS;
  private ground: StageGround | null = null;
  private cover: GroundCoverMask | null = null;
  private cut: PropCutawayLike | null = null;
  private pad: TerrainPadLike | null = null;
  private hall: HallBounds | null = null;
  private beaconLevel = 0;         // 0..1 fade
  private beaconTarget = 0;
  private beaconFadeMs: number = STAGE.dressMs;
  private pulse = 0;
  private evo: EvolutionSequence | null = null;
  /** The egg's own stage (stage/hatch.ts). */
  readonly hatching: HatchStage;
  private disposed = false;
  private giantLayout = false;
  /** a frame has shown this battle: from now on a battler that must move over walks there */
  private shown = false;
  /** how far out (m) and in which bearing (rad) the lens side is cleared: it only grows during a battle */
  private lensOut = 0;
  private lensYaw = 0;
  /** where the lens stood (m out) when a wild battle's grass was last taken from under it */
  private eyeOut = 0;

  constructor(private readonly d: StageDeps) {
    this.root.name = 'ewa:arena';
    d.parent.add(this.root);
    this.aura = new AuraSystem({ parent: this.root, clock: d.vfx.clock, sizeScale: d.vfx.sizeScale });
    this.benches = new HallCrowd(this.root);
    this.sightline = new Sightline(d.actors, d.camera);
    this.signatures = new SignatureSystem({ parent: this.root, vfx: d.vfx, camera: d.camera, post: d.post ?? null });
    this.geo = {
      ring: new Map(), curb: curbGeometry(), post: postGeometry(), pylon: pylonGeometry(), housing: housingGeometry(), cap: capGeometry(),
      ropes: STAGE.ropeHeights.map((h) => ropeGeometry(h)),
    };
    paintSurfaceColor(this.geo.curb, 'stone_wall');
    paintSurfaceColor(this.geo.post, 'timber');
    paintSurfaceColor(this.geo.pylon, 'lantern_metal');
    paintSurfaceColor(this.geo.cap, 'lantern_metal');
    for (const r of this.geo.ropes) paintSurfaceColor(r, 'rope');
    paintSurfaceColor(this.geo.housing, 'glass_warm');

    this.housingColor = uniform(new Vector3(1, 1, 1));
    const hm = new MeshStandardNodeMaterial();
    const hl = uniform(0).setName('ewaBeaconHarvest');
    hm.colorNode = vec4(this.housingColor.mul(0.35), 1);
    hm.roughnessNode = float(0.2);
    hm.metalnessNode = float(0);
    hm.emissiveNode = this.housingColor.mul(STAGE.housingEmissive).mul(float(1).sub(hl.clamp(0, 2).div(2)));
    hm.name = 'ewa:beacon-housing';
    hm.userData = { ewaClass: 'emissive', ewaHousing: true, lightSource: true, harvest: hl };
    this.housingMaterial = hm;

    this.main = this.makeArena('ewa:arena-main');
    this.catcher = new BattleCatch({
      parent: this.main.root,
      film: new CatchFilm({
        rig: d.rig, post: d.post ?? null, calm: () => !d.effects().shake,
        alone: (on) => { const held = this.catcher.holding; for (const b of this.battlerList) if (b.bb !== held) b.bb.setShown(!on); },
        ground: (x, z) => (this.main.wild ? this.standAt(x, z) : null),
      }),
      fx: (id, from, to, ms) => {
        if (this.disposed) return;
        this.anchorFeetA.copy(from); this.anchorA.height = 0;
        this.anchorFeetB.copy(to); this.anchorB.height = 0;
        const r = this.d.vfx.spawn(id, this.anchorA, this.anchorB, this.main.dressed ? this.main.center : this.d.rig.focus, ms, null);
        if (r.beaconPulse > 0 && this.main.dressed) this.pulse = Math.max(this.pulse, r.beaconPulse);
      },
    });
    this.sender = new SendOut({
      orbs: this.catcher.orbs, space: this.main.root, actors: d.actors, free: () => !this.catcher.active,
      trainerId: (s) => this.trainers[s], trainerSpot: (s, out) => this.trainerSpot(s, out),
    });
    this.cinema = new Cinema({
      parent: this.root, kit: this.signatures.kit, vfx: d.vfx, rig: d.rig, actors: d.actors, post: d.post ?? null, center: this.main.center,
      battler: (ref) => this.battler(ref),
      sizeOf: (ref) => { const b = this.battlers.get(refKey(ref)); return b === undefined ? 1 : b.base * b.grow; },
      showOthers: (except, on) => {
        for (const b of this.battlerList) if (except === null || b.ref.side !== except.side || b.ref.slot !== except.slot) b.bb.setShown(on);
      },
      facing: (side, out) => { forwardOfYaw(d.rig.dioramaYaw, out); return side === 0 ? out : out.negate(); },
      trainerSpot: (s, out) => this.trainerSpot(s, out),
      trainerId: (s) => this.trainers[s],
      beacons: (k, r, g, b, gain) => { this.tint = k; this.tintColor.setRGB(r, g, b); this.tintGain = gain; },
      sendOut: (side, ms) => this.sendOut(side, null, ms),
      dressing: (on) => {
        this.showDressing(on);
        for (const id of this.spectators) d.actors.setHidden(id, !on, true);      // their shadows too: on a slope those would show without them
      },
      holdAura: (ref) => this.aura.hold(ref === null ? null : refKey(ref)),
      clearing: (on) => this.clearFilm(on),
      edge: (on) => { this.main.curb.visible = on && !this.main.wild; },
      ...(d.compile !== undefined ? { compile: d.compile } : {}),
    });
    this.boss = new BossStage({
      parent: this.root, materials: d.materials, vfx: d.vfx, rig: d.rig, actors: d.actors, post: d.post ?? null, center: this.main.center,
      ...(d.compile !== undefined ? { compile: d.compile } : {}),
      ...(d.daylight !== undefined ? { daylight: d.daylight } : {}),
      battlerAt: (side, slot, feet, size) => {
        const b = this.battlers.get(`${side}:${slot}`);
        if (b === undefined) return false;
        b.bb.feet(feet); size.height = Math.max(0.3, b.h * b.grow); size.radius = Math.max(0.3, (Math.max(b.w, b.l) * b.grow) / 2);
        return true;
      },
      yaw: () => d.rig.dioramaYaw,
      trainerSpot: (s, out) => this.trainerSpot(s, out),
      trainerId: (s) => this.trainers[s],
      winner: (out) => { const b = this.battlers.get('0:0') ?? this.battlers.get('0:1'); if (b === undefined) return null; b.bb.feet(out); return b.h * b.grow; },
      face: (yaw) => { for (const b of this.battlerList) if (b.ref.side === 0) b.bb.setHeading(yaw); },
      dressing: (on) => { this.showDressing(on); for (const id of this.spectators) d.actors.setHidden(id, !on); },
      axis: (out) => forwardOfYaw(d.rig.dioramaYaw, out).negate(),
      beacons: (k, r, g, b, gain) => { this.tint = k; this.tintColor.setRGB(r, g, b); this.tintGain = gain; },
      cheer: (p) => this.cheer(p),
      calm: () => !d.effects().shake,
    });
    this.winShot = new WinShot({
      rig: d.rig, actors: d.actors, center: this.main.center,
      trainerSpot: (s, out) => this.trainerSpot(s, out),
      trainerId: (s) => this.trainers[s],
      winner: (out) => { const b = this.winnerNow(); if (b === null) return null; b.bb.feet(out); return b.h * b.grow; },
      partner: (out) => {
        const w = this.winnerNow();
        for (const b of this.battlerList) if (b !== w && b.ref.side === 0 && b.bb.currentPose !== 'faint') { b.bb.feet(out); return true; }
        return false;
      },
      face: (yaw) => { for (const b of this.battlerList) if (b.ref.side === 0) b.bb.setHeading(yaw); },
      axis: (out) => forwardOfYaw(d.rig.dioramaYaw, out).negate(),
      dressing: (on) => { this.showDressing(on); for (const id of this.spectators) d.actors.setHidden(id, !on); },
      burst: (ms) => { const b = this.winnerNow(); if (b !== null) this.vfx('style_erupt', b.ref, b.ref, ms, b.bb.descriptor.types[0]); },
      cheer: (p) => this.cheer(p),
    });
    // the two reserved beacon lights (exist from construction; intensity 0 until dressed)
    const lights: SpotLight[] = []; const targets: Object3D[] = [];
    for (let i = 0; i < 2; i++) {
      const L = new SpotLight(0xffffff, 0, STAGE.beaconRange, STAGE.beaconAngle, STAGE.beaconPenumbra, STAGE.beaconDecay);
      L.castShadow = false;   // a local light (the layout's loop): no per-light code in the lit programs
      L.name = `ewa:arena-beacon-light:${i}`;
      L.userData = { ewaLightId: `arena_beacon_${i}`, ewaLightKind: 'beacon', ewaReserved: true };
      const t = new Object3D();
      t.name = `ewa:arena-beacon-target:${i}`;
      L.target = t;
      this.root.add(L, t);   // always in a visible hierarchy: an invisible parent would drop the light from the light set (C13)
      lights.push(L); targets.push(t);
    }
    this.beaconLights = lights;
    this.beaconTargets = targets;
    this.hatching = new HatchStage({
      parent: this.root, sprites: d.sprites, vfx: d.vfx, rig: d.rig, kit: this.signatures.kit, lights, lightTargets: targets,
      ground: (x, z) => this.groundAt(x, z), effects: d.effects, post: d.post ?? null,
      occluded: (x, z) => this.ground?.blocked?.(x, z) ?? false,
      standable: (x, z) => this.ground?.passable?.(x, z) ?? true,
      clearSite: (on, x, z, cx, cz) => this.evolutionSite(on, x, z, cx, cz),
      typeColor: (t) => this.typeTable[t],
      ...(d.compile !== undefined ? { compile: d.compile } : {}),
      ...(d.sceneMode !== undefined ? { scene: d.sceneMode } : {}),
    });
    this.refreshAccent();
    this.main.root.visible = false;
  }

  setGround(g: StageGround | null): void { this.ground = g; }
  private zoneRoot: Object3D | null = null;
  /** The loaded zone's root (its halls' benches, `hallCrowd.ts`). */
  setZoneRoot(o: Object3D | null): void { this.zoneRoot = o; if (o === null) this.benches.fill(null, 0, 0, null); }

  /**
   * The loaded zone's ground-cover mask (null when no zone is loaded). A dressed arena hides the grass and small props
   * inside its ring through it — per-instance scale in the zone's instance buffers, never a rebuild (T1, Pillar 7).
   */
  setGroundCover(m: GroundCoverMask | null, cut: PropCutawayLike | null = null, pad: TerrainPadLike | null = null): void {
    if (m === this.cover && cut === this.cut && pad === this.pad) return;
    this.cover = m;
    this.cut = cut;
    this.pad = pad;
    if (m === null) return;
    this.coverArena(this.main, this.main.rise > 0 || this.main.dressed);
    this.spectatorArenas.forEach((a) => this.coverArena(a, a.rise > 0 || a.dressed));
  }
  /** The zone's `accentType` (gym beacon + arena ring colour); null = derive from the battle terrain. */
  setAccentType(t: TypeName | null): void { this.accent = t; this.refreshAccent(); }

  // ---- §10.7.5 -----------------------------------------------------------------------------------------------------

  dress(at: { readonly x: number; readonly z: number }, terrain: Terrain, participants: readonly string[], hall?: HallBounds, wild = false): void {
    if (this.disposed) return;
    this.cancelEvolution();            // a battle owns the camera, the beacons and the VFX pool
    this.signatures.stop();
    this.cinema.stop();
    this.sender.clear();
    this.terrain = terrain;
    this.shown = false;
    this.lensOut = 0;
    const yaw = this.d.rig.dioramaYaw;
    // Phase A: inside a hall the ring centre is pulled in (if needed) so the ring and both trainer slots stay on the floor
    this.hall = hall ?? null;
    const c = this.hall !== null ? fitCentre(this.hall, at.x, at.z, yaw, _fitOut) : null;
    this.placeArena(this.main, c ? c[0] : at.x, c ? c[1] : at.z, terrain, wild);
    this.refreshAccent();
    this.d.rig.setRing(this.main.center);
    // beacons: key lights either side of the battle camera, aimed at the ring centre, so the battlers' visible faces are lit
    this.placePylons(this.main, yaw);
    if (this.hall !== null) this.fitToHall(this.main, this.hall);
    for (let i = 0; i < 2; i++) {
      const L = this.beaconLights[i]!;
      const c = this.main.center;
      const p = this.main.pylons.children[i * 3]!.position;
      L.position.set(c.x + p.x, c.y + STAGE.beaconHeight, c.z + p.z);
      this.beaconTargets[i]!.position.copy(c);
    }
    this.beaconTarget = 1;
    this.beaconFadeMs = STAGE.dressMs;
    this.benches.fill(this.hall === null || wild ? null : this.zoneRoot, this.main.center.x, this.main.center.z, this.typeTable[this.accent ?? TERRAIN_ACCENT[terrain]] ?? null);
    this.spawnSpectators(participants, this.main.center.x, this.main.center.z, yaw);
    this.d.rig.setCueTarget('attacker', this.main.center);
    this.d.rig.setCueTarget('defender', this.main.center);
  }

  dressSpectator(x: number, z: number, wild = false): void {
    if (this.disposed) return;
    let a = this.spectatorArenas.find((s) => !s.dressed && s.rise <= 0);
    if (a === undefined) { a = this.makeArena(`ewa:arena-spectator:${this.spectatorArenas.length}`); this.spectatorArenas.push(a); }
    this.placeArena(a, x, z, this.terrain, wild);
    this.placePylons(a, this.d.rig.dioramaYaw);
  }

  /** Beacon pylons at `beaconAzimuthsDeg` from the toward-camera axis (3 meshes per pylon: body, housing, cap), and the rope posts' open side to the camera. */
  private placePylons(a: Arena, yaw: number): void {
    const tx = Math.sin(yaw); const tz = Math.cos(yaw);        // toward the camera
    const rx = Math.cos(yaw); const rz = -Math.sin(yaw);       // right
    a.pylons.children.forEach((p, i) => {
      const az = STAGE.beaconAzimuthsDeg[Math.floor(i / 3) === 0 ? 0 : 1] * DEG;
      const ca = Math.cos(az); const sa = Math.sin(az);
      p.position.set((tx * ca + rx * sa) * STAGE.beaconRadius, 0, (tz * ca + rz * sa) * STAGE.beaconRadius);
    });
    // the posts' arc runs from 0 to (postCount − 1) steps; the middle of the gap goes to the camera's bearing
    const cam = yaw + BATTLE_YAW_OFFSET * DEG;
    const gap = Math.PI + ((STAGE.postCount - 1) * STAGE.postStepDeg * DEG) / 2;
    a.posts.rotation.y = gap - Math.atan2(Math.cos(cam), Math.sin(cam));
  }

  /**
   * Phase A: pulls the rope posts in (or hides those that still cross the hall's floor edge, and the ropes with them)
   * and walks each beacon pylon in along its bearing until it stands on the floor (else hides it). Transforms only.
   */
  private fitToHall(a: Arena, hall: HallBounds): void {
    const S = STAGE;
    const cx = a.center.x; const cz = a.center.z;
    const posts = a.posts.children;
    const postIn = (k: number, scale: number): boolean => {
      const ang = k * S.postStepDeg * DEG - a.posts.rotation.y;
      return inHall(hall, cx + Math.cos(ang) * S.postRadius * scale, cz + Math.sin(ang) * S.postRadius * scale, S.postR + S.hallMarginM);
    };
    const allIn = (sc: number): boolean => { for (let k = 0; k < S.postCount; k++) if (!postIn(k, sc)) return false; return true; };
    let scale = 1;
    while (!allIn(scale) && scale - 0.02 >= S.postMinScale - 1e-9) scale -= 0.02;
    const fits = allIn(scale);
    if (!fits) scale = 1;
    a.posts.scale.set(scale, 1, scale);
    // ropes (children after the posts) only when every post stands
    for (let k = 0; k < posts.length; k++) posts[k]!.visible = k < S.postCount ? fits || postIn(k, scale) : fits;
    for (let i = 0; i < 2; i++) {
      const body = a.pylons.children[i * 3]!;
      const px = body.position.x; const pz = body.position.z;
      const r0 = Math.hypot(px, pz) || 1;
      let r = r0;
      while (r >= S.pylonMinRadius && !inHall(hall, cx + (px / r0) * r, cz + (pz / r0) * r, S.pylonR + S.hallMarginM)) r -= S.fitStep;
      const ok = r >= S.pylonMinRadius;
      for (let j = 0; j < 3; j++) {
        const o = a.pylons.children[i * 3 + j]!;
        if (ok) o.position.set((px / r0) * r, 0, (pz / r0) * r);
        o.visible = ok;
      }
    }
  }

  /**
   * Where trainer `side` stands (camera/battle.ts `trainerSlot`: beside and behind its battler, out of the battle
   * camera's ray to it — M3 review R-all-1): world xz into `out`, y = the arena centre's.
   */
  trainerSpot(side: 0 | 1, out: Vector3): Vector3 {
    forwardOfYaw(this.d.rig.dioramaYaw, _fwd);
    const c = this.main.center;
    const t = trainerSlot(c.x, c.z, _fwd.x, _fwd.z, side, _slotOut);
    return out.set(t[0], this.main.wild ? this.standAt(t[0], t[1]) : c.y, t[1]);
  }

  /** The hall the main arena was last dressed in (null = open ground). */
  get hallBounds(): HallBounds | null { return this.hall; }

  /** Extra: removes the spectator arena dressed nearest (x, z). */
  undressSpectator(x: number, z: number, ms: number = STAGE.dressMs): void {
    let best: Arena | null = null; let bd = Number.POSITIVE_INFINITY;
    for (const a of this.spectatorArenas) {
      if (!a.dressed) continue;
      const d = Math.hypot(a.center.x - x, a.center.z - z);
      if (d < bd) { bd = d; best = a; }
    }
    if (best !== null) this.sinkArena(best, ms);
  }

  undress(ms: number): void {
    if (this.main.dressed) {
      this.sinkArena(this.main, ms);
      this.d.rig.setRing(null);
      this.boss.close(); this.winShot.stop();
      this.beaconTarget = 0;
      this.beaconFadeMs = Math.max(1, ms);
      this.catcher.release();
      for (const b of this.battlerList) b.bb.dispose();
      this.battlers.clear();
      this.battlerList.length = 0;
      for (const id of this.spectators) this.d.actors.despawn(id);
      this.spectators.length = 0;
      this.d.vfx.clear();
      this.aura.clear();
      this.signatures.stop();
      this.cinema.stop(); void this.cinema.prepareFilms([]);
      this.sender.clear();
      this.clearOver();
      this.trainers[0] = null; this.trainers[1] = null;
      if (this.giantLayout) { this.giantLayout = false; this.d.rig.setGiantFraming(false); }
      return;
    }
    for (const a of this.spectatorArenas) if (a.dressed) this.sinkArena(a, ms);
  }

  setBattler(ref: BattlerRef, desc: SpriteDescriptor | null): void {
    if (this.disposed) return;
    const key = refKey(ref);
    const have = this.battlers.get(key);
    if (have !== undefined && this.catcher.holds(have.bb) && (desc === null || have.id !== desc.id)) this.catcher.release();
    if (desc === null) {
      if (have !== undefined) { have.bb.dispose(); this.battlers.delete(key); this.removeFromList(have); this.layout(); }
      this.aura.set(key, null, null);
      return;
    }
    if (have !== undefined && have.id === desc.id && sameSprite(have.bb.descriptor, desc)) {
      // the same creature (the client rebuilds descriptor objects): keep the billboard, refresh the palette
      have.bb.setLook(desc.isAlpha, desc.isShiny === true, desc.shinyPalette ?? null);
      this.aura.set(key, have.bb, desc.aura ?? null, desc.auraRim);
      return;
    }
    if (have !== undefined) { have.bb.dispose(); this.removeFromList(have); }
    const bb = this.d.sprites.acquire(desc);
    bb.setModelScope('battle');             // "Ewamons in battle": 2D or 3D apart from the overworld
    bb.setFacing(ref.side === 0 ? 'back' : 'front');
    bb.setSharp(true);                      // active battlers are DOF-sharp (Pillar 1)
    this.main.root.add(bb.object);
    const b: Battler = { ref: { side: ref.side, slot: ref.slot }, bb, id: desc.id, hpFrac: 1, grow: 1, growTo: 1, growMs: 1, base: 1,
      h: 1, w: 1, l: 1, card: true, x: 0, y: 0, z: 0, tx: 0, tz: 0, placed: false, body: false, thudMs: 0, waits: false };
    this.battlers.set(key, b);
    this.battlerList.push(b);
    this.layout();
    this.aura.set(key, bb, desc.aura ?? null, desc.auraRim);
  }

  /**
   * Giant raids (IMPLEMENTATION-NOTES "Giant raid stage"): side 0 is a near row of up to four, the boss stands alone
   * `GIANT_BOSS_ALONG_M` beyond the centre at `giantBossHeight`, and the rig frames it with `setGiantFraming`.
   */
  setGiantLayout(on: boolean): void {
    if (on === this.giantLayout) return;
    this.giantLayout = on;
    this.d.rig.setGiantFraming(on);
    if (this.main.dressed) { this.lensOut = 0; this.coverArena(this.main, true); }      // the field is wider than the ring
    this.layout();
  }

  /** Gigantify: `ref` grows to `GIANT_GROW` × its size with a red-violet rim, or shrinks back, over ms. */
  setGiant(ref: BattlerRef, on: boolean, ms: number): void {
    const b = this.battlers.get(refKey(ref));
    if (b === undefined) return;
    const to = on ? GIANT_GROW : 1;
    if (to === b.growTo) return;
    b.growTo = to;
    b.growMs = Math.max(1, ms);
    if (on) b.bb.setRimColor(STAGE.giantRim[0], STAGE.giantRim[1], STAGE.giantRim[2]);
    else b.bb.refreshTypeColor();
    if (ms <= 0) { b.grow = to; this.applySize(b); }
    this.layout();
  }

  /** `ref` is not seen, nor its plate, until it enters (its `enter` pose, or any other but `idle`: a timeline cut short never leaves it away). */
  awaitEntrance(ref: BattlerRef): void {
    const b = this.battlers.get(refKey(ref));
    if (b === undefined) return;
    b.waits = true; b.bb.setShown(false);
  }

  setPose(ref: BattlerRef, pose: BattlerPose, ms: number): void {
    const b = this.battlers.get(refKey(ref));
    if (b === undefined) return;
    if (b.waits && (pose !== 'idle' || ms > 0)) { b.waits = false; b.bb.setShown(true); }
    if (this.catcher.holding === b.bb) return;   // the catch poses it (an exit into the orb, an enter out of it)
    if (pose === 'faint') { this.faint(ref, ms); return; }
    if (pose === 'lunge') b.bb.setReach(this.reachOf(b));
    b.bb.setPose(pose, ms);
    if (pose === 'hurt') b.bb.setRecoil(this.recoilOf(b, STAGE.plainHit));
    if (pose === 'enter' && b.h > STAGE.heavyM && ms > 0) b.thudMs = ms;
    if (pose === 'enter' && this.shown) this.cheer(STAGE.cheer.out);
    if (pose === 'lunge' || pose === 'windup') { this.aimCue('attacker', b); this.aimFoe(b); }
    else if (pose === 'hurt' || pose === 'recoil') this.aimCue('defender', b);
  }

  /** A staged shot may stand on the other side of a creature: a card shows the side the lens is on, and its own again when the shot is over. */
  private turnCards(): void {
    const cine = this.d.rig.cine; const staged = cine.k > 0.5;
    if (staged) forwardOfYaw(this.d.rig.dioramaYaw, _fwd);
    for (let i = 0; i < this.battlerList.length; i++) {
      const b = this.battlerList[i]!; const own = b.ref.side === 0;
      if (!staged) { b.bb.setFacing(own ? 'back' : 'front'); continue; }
      const p = b.bb.object.position; const x = cine.pos.x - p.x; const z = cine.pos.z - p.z;
      const before = (own ? 1 : -1) * (x * _fwd.x + z * _fwd.z) / Math.max(0.01, Math.hypot(x, z));
      if (Math.abs(before) > 0.12) b.bb.tryFacing(before > 0 ? 'front' : 'back');
    }
  }

  /** How far (m) `b` runs to strike the nearest one across: until the bodies all but touch. */
  private reachOf(b: Battler): number {
    let best = Number.POSITIVE_INFINITY;
    for (const o of this.battlerList) {
      if (o.ref.side === b.ref.side || o.bb.currentPose === 'faint') continue;
      best = Math.min(best, Math.hypot(o.tx - b.tx, o.tz - b.tz) - (o.l * o.grow + b.l * b.grow) / 2 - STAGE.reachGapM);
    }
    return Number.isFinite(best) ? Math.min(STAGE.reachMaxM, Math.max(STAGE.reachMinM, best)) : LUNGE.reachM;
  }

  /** The knock-back (× the pose's) of a hit of `strength` (0..1) on `b`: a big body gives less. */
  private recoilOf(b: Battler, strength: number): number {
    const s = Math.min(1, Math.max(0, strength));
    return (STAGE.recoil[0] + (STAGE.recoil[1] - STAGE.recoil[0]) * s) / Math.max(1, Math.sqrt((b.h * b.grow) / STAGE.heftM));
  }

  /** Names the battler a camera cue is about: its feet, its size, the way it faces. */
  private aimCue(kind: CueAim, b: Battler): void {
    forwardOfYaw(this.d.rig.dioramaYaw, _fwd);
    const s = b.ref.side === 0 ? 1 : -1;
    b.bb.feet(_v);
    _v.set(this.main.center.x + b.tx, _v.y, this.main.center.z + b.tz);
    this.cueBody.h = b.h * b.growTo; this.cueBody.w = b.w * b.growTo; this.cueBody.l = b.l * b.growTo;
    this.cueBody.fx = _fwd.x * s; this.cueBody.fz = _fwd.z * s; this.cueBody.card = b.card;
    this.d.rig.setCueTarget(kind, _v, this.cueBody);
  }
  private readonly cueBody = { h: 1, w: 1, l: 1, fx: 0, fz: 1, card: false };

  /** Singles: whoever winds up is about to hit the one across (the cut to it comes before the hit does). */
  private aimFoe(b: Battler): void {
    for (const o of this.battlerList) if (o.ref.side !== b.ref.side) { this.aimCue('defender', o); return; }
  }

  /** The HP share of battler `ref` as its bar shows it (the HUD's; wiring.ts): a worn creature slumps and sways. */
  setVitality(ref: BattlerRef, frac: number): void {
    const b = this.battlers.get(refKey(ref));
    if (b === undefined || !Number.isFinite(frac) || Math.abs(frac - b.hpFrac) < 1e-3) return;
    b.hpFrac = frac;
    b.bb.setWeak(frac <= 0 ? 0 : (STAGE.weakFrom - frac) / (STAGE.weakFrom - STAGE.weakFull));
  }

  hurt(ref: BattlerRef, strength: number): void {
    const b = this.battlers.get(refKey(ref));
    if (b === undefined) return;
    // the flash, and a hit's weight when it is reeling from one (a status flash moves nothing)
    b.bb.setHurt(STAGE.flash[0] + STAGE.flash[1] * Math.min(1, Math.max(0, strength)));
    if (b.bb.currentPose === 'hurt') {
      b.bb.setRecoil(this.recoilOf(b, strength));
      if (strength >= STAGE.cheer.from) this.cheer(strength * 0.85);
    }
    this.aimCue('defender', b);
  }

  faint(ref: BattlerRef, ms: number): void {
    const b = this.battlers.get(refKey(ref));
    if (b === undefined) return;
    b.bb.setPose('faint', ms);
    b.hpFrac = 0;
    b.thudMs = Math.max(1, ms) * FAINT_THUD_T;
    this.cheer(STAGE.cheer.ko);
    this.aura.set(refKey(ref), null, null);   // a fainted battler's form is over
    this.aimCue('ko', b);
  }

  setWeather(w: WeatherKind): void { this.d.weather?.(w); }

  /**
   * The catch (render IMPLEMENTATION-NOTES "Battle catch"): `throw` from the other side's trainer at `target` (`orb` the
   * content orb id, its design; `ms` the flight, `pullMs` the pull-in and the drop), `shake` the `n`th wobble, then `catch` or `break`,
   * each over `ms`. Draws its own VFX (the timeline sends none for the orb).
   */
  catchOrb(phase: CatchPhase, target: BattlerRef, o: { readonly ms: number; readonly orb?: string; readonly pullMs?: number; readonly n?: number }): void {
    if (this.disposed) return;
    const b = this.battlers.get(refKey(target));
    if (b === undefined) return;
    if (phase === 'throw') {
      this.trainerSpot(target.side === 0 ? 1 : 0, _hand);
      this.catcher.throwAt({
        bb: b.bb,
        size: () => b.base * b.grow,
        restore: () => this.restoreBattler(b),
      }, _hand, o.orb ?? 'spark_orb', o.ms, o.pullMs ?? 0);
      this.aimCue('throw', b);
      return;
    }
    if (!this.catcher.holds(b.bb)) return;
    if (phase === 'shake') this.catcher.shake(o.n ?? 1, o.ms);
    else this.catcher.result(phase === 'catch', o.ms);
  }

  /** A caught or freed battler's own place, size, rim and pose again. */
  private restoreBattler(b: Battler): void {
    if (b.bb.isDisposed || this.battlers.get(refKey(b.ref)) !== b) return;
    b.bb.setGlow(0);
    b.bb.setShown(true);
    if (b.growTo !== 1) b.bb.setRimColor(STAGE.giantRim[0], STAGE.giantRim[1], STAGE.giantRim[2]);
    else b.bb.refreshTypeColor();
    b.placed = false;
    this.layout();
    b.bb.setPose('idle', 0);
  }

  vfx(id: VfxId, from: BattlerRef | null, to: BattlerRef | null, ms: number, type?: TypeName): void {
    if (this.disposed) return;
    if (!isVfxId(id)) throw new RangeError(`@ewa/render: unknown VfxId '${String(id)}'`);
    const fb = from !== null ? this.battlers.get(refKey(from)) ?? null : null;
    const tb = to !== null ? this.battlers.get(refKey(to)) ?? null : null;
    const fa = fb !== null ? this.anchorOf(fb, this.anchorA) : null;
    const ta = tb !== null ? this.anchorOf(tb, this.anchorB) : null;
    const center = this.main.dressed ? this.main.center : this.d.rig.focus;
    const r = this.d.vfx.spawn(id, fa, ta, center, ms, type ?? null);
    if (fb !== null) this.aimCue('attacker', fb);
    if (tb !== null) { this.aimCue('defender', tb); if (id === 'orb_throw') this.aimCue('throw', tb); }
    const kick = STAGE.dust[id];
    if (kick !== undefined && tb !== null) this.kickDust(tb, kick, fb);
    if (r.flash > 0 && tb !== null) tb.bb.setHurt(r.flash);   // impact_crit: white flash on the target (hurt 1.0)
    if (r.beaconPulse > 0 && this.main.dressed) this.pulse = Math.max(this.pulse, r.beaconPulse);
  }

  prewarm(ids: readonly VfxId[]): void { this.d.vfx.prewarm(ids); }

  /** The arena reacts (0..1): the seated crowd (`crowd.ts`) and, from `hopFrom` on, the spectators round the ring. */
  cheer(power: number): void {
    const p = this.d.effects().shake ? power : power * CROWD.calm;
    crowdMood.cheer(p);
    if (p < STAGE.cheer.hopFrom) return;
    for (let i = 0; i < this.spectators.length; i++) if ((this.hopIn[i] ?? 0) <= 0) this.hopIn[i] = 60 + ((i * 5) % 7) * STAGE.cheer.hopGapMs;
  }

  /** Dust and chips from under `b`'s feet, away from `from` (a hit) or all round (a fall). */
  private kickDust(b: Battler, k: number, from: Battler | null): void {
    if (this.d.dust === undefined) return;
    b.bb.feet(_v);
    let dx = 0; let dz = 0;
    if (from !== null) { from.bb.feet(_w); dx = _v.x - _w.x; dz = _v.z - _w.z; const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d; }
    this.d.dust(_v.x, _v.y, _v.z, k * Math.min(2, Math.max(0.6, Math.sqrt(b.h * b.grow))), dx, dz, this.main.wild);
  }

  /**
   * A signature move's effect in 3D (stage/signature.ts) from battler `from` at `to`, on the cinematic's clock. Returns
   * false (nothing plays) when `fx` has no 3D effect or a battler is missing: the client then draws its SVG layer.
   */
  signature(fx: string, from: BattlerRef, to: BattlerRef | null, o: SignaturePlayOptions): boolean {
    if (this.disposed || !this.signatures.has(fx)) return false;
    const fb = this.battlers.get(refKey(from));
    const tb = to !== null ? this.battlers.get(refKey(to)) : undefined;
    if (fb === undefined || tb === undefined) return false;
    return this.signatures.play(fx, this.sigAnchor(fb, this.sigFrom), this.sigAnchor(tb, this.sigTo), o);
  }

  /** The films of these signature moves (stage/films/), built and compiled for a battle in which somebody knows them; the others go. */
  prepareFilms(fxs: readonly string[]): Promise<void> { return this.disposed ? Promise.resolve() : this.cinema.prepareFilms(fxs); }

  /**
   * Whether the film of `fx` can play now: it is compiled. Not on a giant raid's field, nor for a player whose camera is to keep
   * still: their move plays in front of the battle camera (`signature`).
   */
  filmReady(fx: string): boolean {
    return !this.disposed && !this.giantLayout && this.main.dressed && this.d.effects().shake && this.cinema.filmReady(fx);
  }

  /** Plays the film of a signature's first use in a battle on its clock; false, and nothing plays, when `filmReady` says no or one of the two has gone. */
  film(fx: string, from: BattlerRef, to: BattlerRef | null, clock: (() => number) | null = null): boolean {
    if (to === null || !this.filmReady(fx)) return false;
    this.signatures.stop();
    return this.cinema.playFilm(fx, { from, to, clock });
  }

  /** The one who stands for side 0 when the fight is over (doubles: whichever still does). */
  private winnerNow(): Battler | null { for (const k of ['0:0', '0:1']) { const b = this.battlers.get(k); if (b !== undefined && b.hpFrac > 0) return b; } return null; }

  /** A won trainer battle's last shot (stage/winShot.ts) on `clock`; false when nobody of side 0 stands. */
  win(kind: WinShotKind, clock: (() => number) | null = null): boolean { return !this.disposed && this.d.effects().shake && this.winShot.play(kind, clock); }

  /** Ends a running 3D signature or staged sequence at once (a timeline cut short). */
  stopSignature(): void { this.signatures.stop(); this.cinema.stop(); this.boss.cut(); this.winShot.stop(); this.sender.clear(); this.clearOver(); }

  /** The actors standing as the two sides' trainers (null: nobody), for the staged sequences and the send-outs. */
  setTrainers(own: string | null, foe: string | null): void { this.clearOver(); this.trainers[0] = own; this.trainers[1] = foe; }

  /**
   * A trainer's Majin / Tenjin transformation of battler `ref`, staged in the arena (stage/transformation.ts) on `clock`
   * (ms from its start). False, and nothing plays, when nobody stands at `ref` or the arena is a giant raid's.
   */
  transform(ref: BattlerRef, kind: 'majin' | 'tenjin', o: { readonly aura?: AuraKind; readonly clock?: (() => number) | null } = {}): boolean {
    if (this.disposed || this.giantLayout || !this.main.dressed) return false;
    this.signatures.stop();
    return this.cinema.transform({ ref, kind, ...o });
  }

  /** The two trainers' face-off that opens their battle (stage/faceoff.ts), in their leads' type colours. */
  faceoff(own: TypeName, foe: TypeName, clock: (() => number) | null = null): boolean {
    if (this.disposed || this.giantLayout || !this.main.dressed) return false;
    return this.cinema.openFaceoff({ colors: [this.typeTable[own] ?? TYPE_COLORS[own], this.typeTable[foe] ?? TYPE_COLORS[foe]], clock });
  }

  /** `side`'s trainer throws an orb at field position `slot` (null: at every one it fills); it lands `ms` from now. */
  sendOut(side: 0 | 1, slot: number | null, ms: number): void {
    if (this.disposed || this.giantLayout || !this.main.dressed) return;
    for (const b of this.battlerList) if (b.ref.side === side && (slot === null || b.ref.slot === slot)) this.sender.throwAt(side, b.bb.feet(_v), ms);
  }

  /**
   * A leader's hall (stage/boss, core `hall.ts`): the set of the rule in force rises round the ring and stands as `now` says. The people
   * who stand round an ordinary ring make room for it; the benches are full. Null: the battle has no such hall (any more).
   * `floor` (0..1): it opens this far into its second half (a rematch).
   */
  setHall(kind: HallKind | null, now: HallNow = { clock: 0, marks: [0, 0], hot: false }, floor = 0): void {
    if (this.disposed || kind === null) return;
    for (const id of this.spectators) this.d.actors.despawn(id);
    this.spectators.length = 0;
    this.boss.sync(kind, now, floor);
  }

  private readonly sigFrom = { feet: new Vector3(), height: 1.6, width: 1.6 };
  private readonly sigTo = { feet: new Vector3(), height: 1.6, width: 1.6 };
  private sigAnchor(b: Battler, out: { feet: Vector3; height: number; width: number }): SignatureAnchor {
    b.bb.feet(out.feet);
    out.height = b.bb.heightM;
    out.width = b.bb.widthM;
    return out;
  }

  syncFrom(hp: readonly { readonly ref: BattlerRef; readonly hpFrac: number }[]): void {
    this.catcher.release();
    for (const e of hp) {
      const b = this.battlers.get(refKey(e.ref));
      if (b === undefined) continue;
      b.hpFrac = e.hpFrac;
      if (b.waits) { b.waits = false; b.bb.setShown(true); }
      b.bb.setPose('idle', 0);
      b.bb.setFaint(e.hpFrac <= 0 ? 1 : 0);
      b.thudMs = 0;
      b.bb.setWeak(e.hpFrac <= 0 ? 0 : (STAGE.weakFrom - e.hpFrac) / (STAGE.weakFrom - STAGE.weakFull));
      if (e.hpFrac <= 0) this.aura.set(refKey(e.ref), null, null);
    }
    this.d.vfx.clear();
    this.signatures.stop();
    this.cinema.stop();
    this.sender.clear();
  }

  setTypeColors(table: Readonly<Record<TypeName, string>>): void {
    this.typeTable = validateTypeColorTable(table);
    this.d.sprites.setTypeColors(this.typeTable);
    this.d.vfx.setTypeColors(this.typeTable);
    this.d.typeColors?.(this.typeTable);
    this.refreshAccent();
  }

  /** The inspector's billboard while `inspect` is active (the capture harness's sprite-edge scan reads its rect; E3). */
  get inspectedBillboard(): CreatureBillboard | null { return this.inspected; }

  inspect(desc: SpriteDescriptor | null): void {
    if (this.disposed) return;
    this.cancelEvolution();
    if (this.inspected !== null) { this.inspected.dispose(); this.inspected = null; }
    if (desc === null) { this.d.rig.release(STAGE.inspectExitMs); return; }
    const bb = this.d.sprites.acquire(desc);
    bb.setFacing('front');
    bb.setSharp(true);
    forwardOfYaw(this.d.rig.dioramaYaw, _fwd);
    const f = this.d.rig.focus;
    const x = f.x - _fwd.x * INSPECT_OFFSET; const z = f.z - _fwd.z * INSPECT_OFFSET;
    const y = this.groundAt(x, z);
    bb.setPosition(x, y, z);
    this.d.parent.add(bb.object);
    this.inspected = bb;
    _w.set(x, y + bb.heightM * INSPECT_AIM, z);
    // INSPECT_DISTANCE frames a nominal 1.6 m card; a bigger card (a legendary at true size) backs the camera off with it
    this.d.rig.inspect(_w, STAGE.inspectExitMs, Math.max(INSPECT_DISTANCE, (INSPECT_DISTANCE * bb.heightM) / NOMINAL_BATTLER_HEIGHT_M));
  }

  /**
   * §10.7.5 evolution sequence (amended 2026-10-05; `stage/evolution.ts`): the creature appears beside the trainer under
   * the inspector camera, glows, alternates between its old and new silhouettes and is revealed in a light burst
   * (reduced effects: a gentle cross-fade). The caller plays it only after the server confirmed the evolution. A
   * running sequence is cancelled by a new one, `dress`, `inspect` and `dispose`.
   */
  evolve(r: EvolutionRequest): EvolutionHandle {
    this.cancelEvolution();
    if (this.disposed) return { phase: 'done', done: Promise.resolve('cancelled'), skip: () => undefined, cancel: () => undefined };
    if (this.inspected !== null) { this.inspected.dispose(); this.inspected = null; }   // the sequence takes the inspector shot over
    // a main arena still sinking after a battle goes at once: the sequence borrows its beacon and its ground-cover slots
    if (!this.main.dressed && this.main.rise > 0) { this.main.rise = 0; this.main.riseTarget = 0; this.hideArena(this.main); }
    if (!this.main.dressed) { this.beaconLevel = 0; this.beaconTarget = 0; }
    const g = this.ground;
    const seq = new EvolutionSequence({
      sprites: this.d.sprites, vfx: this.d.vfx, rig: this.d.rig, actors: this.d.actors, parent: this.d.parent,
      light: this.beaconLights[0]!, lightTarget: this.beaconTargets[0]!, ground: (x, z) => this.groundAt(x, z), effects: this.d.effects,
      post: this.d.post ?? null,
      occluded: g !== null && g.blocked !== undefined ? (x, z) => g.blocked!(x, z) : null,
      standable: g !== null && g.passable !== undefined ? (x, z) => g.passable!(x, z) : null,
      clearSite: (on, x, z, cx, cz) => this.evolutionSite(on, x, z, cx, cz),
    }, r);
    this.evo = seq;
    return seq;
  }

  /** §10.7.19 An egg hatches (`stage/hatch.ts`). A new one, `dress`, `inspect`, `evolve` and `dispose` cancel it. */
  hatch(r: HatchRequest): HatchHandle {
    this.cancelEvolution();
    if (this.disposed) return { phase: 'done', done: Promise.resolve('cancelled'), tap: () => undefined, skip: () => undefined, leave: () => undefined, cancel: () => undefined };
    if (this.inspected !== null) { this.inspected.dispose(); this.inspected = null; }
    if (!this.main.dressed && this.main.rise > 0) { this.main.rise = 0; this.main.riseTarget = 0; this.hideArena(this.main); }
    if (!this.main.dressed) { this.beaconLevel = 0; this.beaconTarget = 0; }
    return this.hatching.play(r);
  }
  prepareHatch(): Promise<void> { return this.hatching.prepare(); }

  /** The running evolution sequence (null when none). */
  get evolution(): EvolutionSequence | null { return this.evo !== null && !this.evo.isFinished ? this.evo : null; }

  /**
   * The evolution sequence's site (the main arena's two ground-cover slots and prop-cutaway slot, free while no battle
   * is dressed): grass and small props around the creature, and merged static props between it and the camera.
   */
  private evolutionSite(on: boolean, x: number, z: number, cx: number, cz: number): void {
    const m = this.cover;
    if (!on) { m?.clear(0); m?.clear(1); this.cut?.restore(0); return; }
    if (this.main.dressed) return;
    m?.set(0, x, z, STAGE.evoCoverInnerM, STAGE.evoCoverOuterM, 0, COVER_GROUND);
    m?.set(1, x, z, STAGE.evoPropHideM, STAGE.evoPropHideM + 0.05, 0, COVER_SMALL | COVER_LARGE);
    this.cut?.hide(0, cx, cz, STAGE.evoCutM);
  }

  private cancelEvolution(): void {
    this.hatching.cancel();
    if (this.evo === null) return;
    this.evo.cancel();
    this.evo = null;
  }

  dispose(): void {
    if (this.disposed) return;
    this.cancelEvolution();
    this.hatching.dispose();
    this.disposed = true;
    this.aura.dispose();
    this.boss.dispose();
    this.cinema.dispose();
    this.sender.clear();
    this.signatures.dispose();
    this.catcher.dispose();
    for (const b of this.battlerList) b.bb.dispose();
    this.battlers.clear(); this.battlerList.length = 0;
    this.inspected?.dispose(); this.inspected = null;
    for (const id of this.spectators) this.d.actors.despawn(id);
    this.spectators.length = 0;
    this.benches.dispose();
    this.coverArena(this.main, false);
    this.spectatorArenas.forEach((a) => this.coverArena(a, false));
    this.cover = null;
    this.cut = null;
    for (const L of this.beaconLights) { L.removeFromParent(); L.dispose(); }
    this.root.removeFromParent();
    for (const g of this.geo.ring.values()) g.dispose();
    this.geo.curb.dispose(); this.geo.post.dispose(); this.geo.pylon.dispose(); this.geo.housing.dispose(); this.geo.cap.dispose();
    for (const r of this.geo.ropes) r.dispose();
    this.housingMaterial.dispose();   // the stage's own material; library materials are never disposed here (§10.0.3 rule 3)
  }

  // ---- frame hook + HUD anchors --------------------------------------------------------------------------------------

  /**
   * Per frame, once the camera stands and before the people are drawn: nobody is between a staged shot's lens and its subject. In a
   * transformation the other side's trainer is out of the picture from the first frame until the lens is on its way home, and its own as soon
   * as the shot is the creature's; in a close shot of the battle camera whoever is in the way, for as long as that shot lasts. Not in the face-off,
   * which is the trainers' own. Zero allocation.
   */
  clearSightline(): void {
    const s = this.sightline;
    const tf = this.cinema.playing === 'transformation' ? this.cinema.transformation : null;
    const of = tf?.subject ?? null;
    if (tf !== null && of !== null) {
      const b = this.battlers.get(refKey(of));
      if (b === undefined) { this.clearOver(); return; }
      b.bb.feet(_v);
      const own = tf.trainerShot;
      const home = this.d.rig.cine.k < 1;
      s.begin(_v, b.h * b.grow, Math.max(b.w, b.l) * b.grow);
      for (const side of [0, 1] as const) {
        const id = this.trainers[side];
        if (id === null || side === own) continue;
        if (side !== of.side && !home) s.veil(id); else s.check(id, home);
      }
      this.clearBodies(b, home);
      this.veilWorld();
      return;
    }
    const film = this.cinema.film;
    if (film !== null) {
      if (!film.alone) { this.clearOver(); return; }
      for (const id of this.trainers) if (id !== null) s.veil(id);
      this.veilWorld();
      return;
    }
    const c = this.cinema.playing === null ? this.d.rig.closeSubject : null;
    if (c === null) { this.clearOver(); return; }
    s.begin(c.feet, c.h, Math.max(c.w, c.l));
    for (const id of this.trainers) if (id !== null) s.check(id, false);
    for (let i = 0; i < this.spectators.length; i++) s.check(this.spectators[i]!, false);
    // whose shot it is: the battler nearest to where the cut was aimed (a lunge may have carried it on)
    let of1: Battler | null = null; let near = Number.POSITIVE_INFINITY;
    for (const b of this.battlers.values()) {
      const d = b.bb.feet(_v).distanceToSquared(c.feet);
      if (d < near) { near = d; of1 = b; }
    }
    this.clearBodies(of1, false);
  }

  private readonly ringsOut = new Set<Arena>();
  /** Everybody and everything `clearSightline` took out is back. */
  private clearOver(): void {
    this.sightline.release();
    if (this.ringsOut.size === 0) return;
    for (const a of this.ringsOut) if (a.dressed || a.rise > 0) a.root.visible = true;
    this.ringsOut.clear();
  }

  /**
   * A film and a transformation have a sky of their own: whoever else of the world is inside it (somebody who lives where the ring rose, a
   * passer-by, a wild creature, the ring of a battle fought beside this one) is not in it, and nobody walks in. The trainers and the ring's
   * crowd are the caller's.
   */
  private veilWorld(): void {
    const m = this.main.center; const r = FILM.skyM + FILM_ROOM;
    this.d.actors.within(m.x, m.z, r, this.veilPerson);
    for (const bb of this.d.sprites.liveBillboards()) {
      if (bb.isVeiled || this.fights(bb)) continue;
      bb.feet(_v);
      if (Math.hypot(_v.x - m.x, _v.z - m.z) < r) this.sightline.veilCreature(bb);
    }
    for (const a of this.spectatorArenas) {
      if (!a.root.visible || Math.hypot(a.center.x - m.x, a.center.z - m.z) > r + STAGE.beaconRadius) continue;
      a.root.visible = false; this.ringsOut.add(a);
    }
  }

  private readonly veilPerson = (id: string): void => { if (id !== this.trainers[0] && id !== this.trainers[1] && !this.spectators.includes(id)) this.sightline.veil(id); };
  private fights(bb: CreatureBillboard): boolean {
    for (const b of this.battlers.values()) if (b.bb === bb) return true;
    return false;
  }

  /** The other creatures before the lens (a partner in doubles, the opponent in a turn round the subject): out of the picture likewise. */
  private clearBodies(subject: Battler | null, home: boolean): void {
    for (const b of this.battlers.values()) {
      if (b === subject) continue;
      b.bb.feet(_v);
      this.sightline.checkBody(b.bb.object, _v, (Math.max(b.w, b.l) * b.grow) / 2, home);
    }
  }

  /** Per frame: arena rise/sink, beacon fade + pulse, harvest. Zero allocation. */
  update(dtScaledMs: number, dtRealMs: number): void {
    if (this.disposed) return;
    crowdMood.advance(dtScaledMs / 1000);
    for (let i = 0; i < this.spectators.length; i++) {
      const left = this.hopIn[i] ?? 0;
      if (left <= 0) continue;
      this.hopIn[i] = left - dtScaledMs;
      if (left - dtScaledMs <= 0) this.d.actors.setHop(this.spectators[i]!, STAGE.cheer.hopMs);
    }
    this.stepArena(this.main, dtRealMs);
    for (let i = 0; i < this.spectatorArenas.length; i++) this.stepArena(this.spectatorArenas[i]!, dtRealMs);
    const k = Math.min(1, dtRealMs / Math.max(1, this.beaconFadeMs));
    this.beaconLevel += (this.beaconTarget > this.beaconLevel ? 1 : -1) * Math.min(Math.abs(this.beaconTarget - this.beaconLevel), k);
    this.pulse = Math.max(0, this.pulse - dtScaledMs / STAGE.pulseMs);
    const harvest = this.d.harvestLevel();
    const on = harvest < 2 ? 1 : 0;
    const I = STAGE.beaconIntensity * this.beaconLevel * (1 + this.pulse * STAGE.pulseGain) * on;
    for (let i = 0; i < this.beaconLights.length; i++) {
      const L = this.beaconLights[i]!;
      L.intensity = I * this.tintGain * (this.main.wild ? WILD.nightFill * (1 - (this.d.daylight?.() ?? 1)) : 1);
      if (this.main.dressed) L.color.lerpColors(this.ownColor, this.tintColor, this.tint);
    }
    this.aura.update(dtScaledMs, dtRealMs, this.d.camera);
    let landed = false;
    for (let i = 0; i < this.battlerList.length; i++) {
      const b = this.battlerList[i]!;
      // a 3D body that came in after its card, or the switch between the two: its own size again
      if (b.body !== b.bb.hasBody) landed = true;
      if (b.placed && (b.x !== b.tx || b.z !== b.tz) && this.catcher.holding !== b.bb) this.stepPlace(b, dtScaledMs);
      if (b.thudMs > 0 && (b.thudMs -= dtScaledMs) <= 0) {
        this.kickDust(b, 1.5, null);
        this.d.rig.shake(STAGE.thudShake * Math.min(2, b.h * b.grow), STAGE.thudMs);
      }
      // Gigantify: the grow / shrink eases in real time
      if (b.grow === b.growTo) continue;
      const step = (Math.abs(GIANT_GROW - 1) * dtRealMs) / b.growMs;
      b.grow = b.grow < b.growTo ? Math.min(b.growTo, b.grow + step) : Math.max(b.growTo, b.grow - step);
      this.applySize(b);
    }
    if (landed) this.layout();
    // a switch (or the first layout) set the lens further back than the clearing reaches: it grows with it
    if (this.main.dressed && this.main.rise > 0 && this.d.rig.battleFramingNow.distance > this.lensOut + 0.5) {
      this.maskArena(this.main, this.main.rise * this.main.rise * (3 - 2 * this.main.rise));
      if (this.main.rise >= 1) this.d.shadowsDue?.();
    }
    if (this.main.wild && this.main.dressed && this.main.rise >= 1) {
      const f = this.d.rig.battleFramingNow;
      if (Math.abs(f.distance * Math.cos(f.pitch) - this.eyeOut) > 0.4) this.maskArena(this.main, 1);
    }
    this.shown = this.main.dressed && this.battlerList.length > 0;
    this.signatures.update(dtScaledMs);
    this.cinema.update(dtScaledMs);
    this.boss.update(dtScaledMs, this.cinema.playing !== null || this.signatures.playing !== null);
    this.winShot.update(dtScaledMs);
    this.turnCards();
    this.catcher.update(dtScaledMs);
    this.sender.update(dtScaledMs);
    (this.housingMaterial.userData.harvest as UniformNode<'float', number>).value = harvest;
    // the evolution sequence borrows beacon 0 (written after the arena's own beacon values) and restores it at its end
    if (this.evo !== null) {
      this.evo.update(dtRealMs);
      if (this.evo.isFinished) this.evo = null;
    }
    this.hatching.update(dtRealMs);
  }

  /** Projects battler `ref`'s sprite top to CSS px (HUD bar anchor). */
  projectBattler(ref: BattlerRef, out: Float32Array, offset = 0): boolean {
    const b = this.battlers.get(refKey(ref));
    if (b === undefined || b.waits || b.bb.dissolve >= 1) return false;
    if (this.catcher.holding === b.bb && this.catcher.inside) return false;   // it is in the orb: no plate over the empty floor
    b.bb.topWorld(_v).project(this.d.camera);
    if (_v.z < -1 || _v.z > 1) return false;
    const vp = this.d.viewport();
    out[offset] = (_v.x * 0.5 + 0.5) * vp.w;
    out[offset + 1] = (-_v.y * 0.5 + 0.5) * vp.h;
    return true;
  }

  /** A housing mesh for the renderer's warm-up frame (compiles the beacon housing material). */
  warmupHousing(): Mesh {
    const m = new Mesh(this.geo.housing, this.housingMaterial);
    m.name = 'ewa:beacon-housing-warmup';
    m.userData = { ewaCompileDeferred: true };      // T4: needed by a battle, not by a zone's first frame (background phase)
    return m;
  }

  get dressed(): boolean { return this.main.dressed; }
  get arenaCenter(): Readonly<Vector3> { return this.main.center; }
  get arenaRoot(): Group { return this.main.root; }
  battler(ref: BattlerRef): CreatureBillboard | null { return this.battlers.get(refKey(ref))?.bb ?? null; }
  get battlerCount(): number { return this.battlerList.length; }
  get spectatorIds(): readonly string[] { return this.spectators; }
  get spectatorArenaCount(): number { return this.spectatorArenas.filter((a) => a.dressed).length; }
  get beaconIntensity(): number { return this.beaconLights[0]?.intensity ?? 0; }

  // ---- internals ---------------------------------------------------------------------------------------------------

  private readonly anchorFeetA = new Vector3();
  private readonly anchorFeetB = new Vector3();
  private readonly anchorA: { feet: Vector3; height: number } = { feet: this.anchorFeetA, height: 1.6 };
  private readonly anchorB: { feet: Vector3; height: number } = { feet: this.anchorFeetB, height: 1.6 };

  private anchorOf(b: Battler, out: { feet: Vector3; height: number }): VfxAnchor {
    b.bb.feet(out.feet);
    out.height = b.bb.heightM;
    return out;
  }

  private groundAt(x: number, z: number): number {
    const y = this.ground?.sample(x, z) ?? 0;
    return Number.isFinite(y) ? y : 0;
  }

  /** Where feet stand in a wild battle: the ground there, or the water's surface. */
  private standAt(x: number, z: number): number {
    const y = this.ground?.surfaceY?.(x, z) ?? this.groundAt(x, z);
    return Number.isFinite(y) ? y : 0;
  }

  /** The ropes and the beacons, which a staged sequence takes away and gives back; a wild battle never has them. */
  private filmClear = false;
  /** A film stands in a sky of its own (`FILM.skyM`): what the zone has inside it, lamps and fences and bushes and trees, is out of the picture meanwhile. */
  private clearFilm(on: boolean): void {
    if (on === this.filmClear) return;
    this.filmClear = on;
    const c = this.main.center; const r = FILM.skyM + 0.2;
    if (on) {
      this.cut?.hide(FILM_CUT, c.x, c.z, r);
      // the ring's pad reaches past the sky meanwhile: a slope beside it would rise through the film's own floor. In the grass nobody stands
      // lower than the ground is cut to
      let y = c.y;
      if (this.main.wild) for (const b of this.battlers.values()) y = Math.max(y, b.bb.feet(_v).y);
      this.pad?.level(0, c.x, c.z, y, FILM.skyM + 0.4, FILM.skyM + 2);
      // (a rock or a tree goes by its middle: one that stands outside would reach in, and nobody sees past the sky. The grass too: on
      // a slope the pad cuts away it would hang in the air)
      this.cover?.set(1, c.x, c.z, r + FILM_REACH, r + FILM_REACH + 0.05, 0, COVER_GROUND | COVER_SMALL | COVER_LARGE | COVER_TREE);
    } else {
      this.cut?.restore(FILM_CUT);
      if (this.main.wild) this.pad?.restore(0); else this.pad?.level(0, c.x, c.z, c.y, STAGE.padInnerM, STAGE.padOuterM);
      this.maskArena(this.main, this.main.dressed && this.main.rise >= 1 ? 1 : 0);
    }
  }

  private showDressing(on: boolean): void { this.main.posts.visible = this.main.pylons.visible = on && !this.main.wild; }

  private removeFromList(b: Battler): void {
    const i = this.battlerList.indexOf(b);
    if (i >= 0) this.battlerList.splice(i, 1);
  }

  /**
   * Places everyone by their real sizes (IMPLEMENTATION-NOTES "The over-the-shoulder battle"): the sides stand `battleSeparation`
   * apart, two of one side `doublesSpacing`; the small are drawn a little larger, a wide body in doubles smaller. Who is new
   * appears in place, who already stood there walks over. Reports the boxes to the rig.
   */
  private layout(): void {
    const yaw = this.d.rig.dioramaYaw;
    forwardOfYaw(yaw, _fwd);
    const fx = _fwd.x; const fz = _fwd.z;
    const giant = this.giantLayout;
    const count: [number, number] = [0, 0];
    for (const b of this.battlerList) count[b.ref.side] = Math.max(count[b.ref.side], b.ref.slot + 1);
    const long: [number, number] = [0, 0]; const wide: [number, number] = [0, 0]; const size: [number, number] = [0, 0];
    for (const b of this.battlerList) {
      const e = b.bb.extent(_ext); const side = b.ref.side;
      const boss = giant && side === 1;
      b.base = (boss ? giantBossHeight(e.h) : battleHeight(e.h)) / Math.max(1e-3, e.h);
      if (giant && !boss) b.base = Math.min(b.base, GIANT_NEAR_MAX_M / Math.max(1e-3, e.h));
      if (!giant && count[side] > 1) b.base = Math.min(b.base, DOUBLES_MAX_WIDTH_M / Math.max(1e-3, e.w), DOUBLES_MAX_LENGTH_M / Math.max(1e-3, e.l));
      b.h = e.h * b.base; b.w = e.w * b.base; b.l = e.l * b.base; b.card = e.card; b.body = b.bb.hasBody;
      long[side] = Math.max(long[side], b.l); wide[side] += b.w; size[side] += Math.max(b.w, b.l);
    }
    const double = count[0] > 1 || count[1] > 1;
    const mean = (side: 0 | 1): number => wide[side] / Math.max(1, count[side]);
    const sep = double ? doublesSeparation(Math.max(size[0] / Math.max(1, count[0]), size[1] / Math.max(1, count[1]))) : battleSeparation(long[0], long[1]);
    const c = this.main.center;
    const subjects: ShotSubject[] = [];
    for (const b of this.battlerList) {
      const side = b.ref.side; const n = count[side];
      if (giant) giantSlot(c, yaw, side, b.ref.slot, n, _v);
      else if (n > 1) { const [al, la] = doublesPlace(side, b.ref.slot, sep, doublesSpacing(mean(side), mean(side)), _slotOut); _v.set(c.x + fx * al - fz * la, c.y, c.z + fz * al + fx * la); }
      else battlerSlot(c, yaw, side, b.ref.slot, n, _v, sep);
      // relative to the arena root (the ring centre): the feet stand on the flat ring top and rise with the arena; a
      // giant raid's row and its giant stand off the ring, on the ground itself
      b.y = this.main.wild ? this.standAt(_v.x, _v.z) - c.y : giant ? this.groundAt(_v.x, _v.z) - c.y : STAGE.ringTop;
      b.tx = _v.x - c.x; b.tz = _v.z - c.z;
      if (!b.placed || !this.shown) { b.x = b.tx; b.z = b.tz; b.placed = true; b.bb.setPosition(b.x, b.y, b.z); }
      b.bb.setPoseAxis(side === 0 ? fx : -fx, side === 0 ? fz : -fz);
      if (this.main.wild && this.ground?.normal !== undefined) { this.ground.normal(_v.x, _v.z, _n); b.bb.setGroundNormal(_n.x, _n.y, _n.z); } else b.bb.setGroundNormal(0, 1, 0);
      this.applySize(b);
      // forward (fx, fz), right (−fz, fx); Gigantify counts at the size it grows to
      const g = b.growTo;
      subjects.push({ side, along: b.tx * fx + b.tz * fz, lateral: -b.tx * fz + b.tz * fx, h: b.h * g, w: b.w * g, l: b.l * g, card: b.card, ...(this.main.wild ? { y: b.y } : {}) });
    }
    if (count[0] > 0 && count[1] > 0) this.d.rig.setShotSubjects(subjects);
    if (this.main.wild) this.climbToFoe(fx, fz);
    // a bigger creature came in: the grass is trodden round the feet that stand there now
    if (this.main.wild && this.main.rise > 0) this.maskArena(this.main, this.main.rise * this.main.rise * (3 - 2 * this.main.rise));
  }

  /** On a slope a lunge runs up or down to the foe, not into the hill. */
  private climbToFoe(fx: number, fz: number): void {
    for (const b of this.battlerList) {
      const o = this.battlerList.find((x) => x.ref.side !== b.ref.side);
      if (o === undefined) continue;
      const s = b.ref.side === 0 ? 1 : -1;
      b.bb.setPoseAxis(s * fx, s * fz, (o.y - b.y) / Math.max(1, Math.hypot(o.tx - b.tx, o.tz - b.tz)));
    }
  }

  /** A standing battler on its way to its new place (its walk clip plays: the feet move). */
  private stepPlace(b: Battler, dtMs: number): void {
    const k = 1 - Math.exp((-dtMs / 1000) * STAGE.shiftRate);
    b.x += (b.tx - b.x) * k; b.z += (b.tz - b.z) * k;
    if (Math.hypot(b.tx - b.x, b.tz - b.z) < 0.01) { b.x = b.tx; b.z = b.tz; }
    b.bb.setPosition(b.x, b.y, b.z);
  }

  private applySize(b: Battler): void { b.bb.setSizeMul(b.base * b.grow); }

  private spawnSpectators(participants: readonly string[], x: number, z: number, yaw: number): void {
    if (this.boss.open) return;
    for (const id of this.spectators) this.d.actors.despawn(id);
    this.spectators.length = 0;
    if (this.main.wild) return;        // nobody looks on in the wild
    forwardOfYaw(yaw, _fwd);
    const seed = participants.join('|');
    const hall = this.hall;
    STAGE.spectatorAnglesDeg.forEach((deg, i) => {
      const a = Math.atan2(_fwd.x, _fwd.z) + deg * DEG;   // the far half, fanned out
      let r: number = STAGE.spectatorRadius;
      // Phase A: in a hall a spectator steps in toward the ring until on the floor, or stays away
      if (hall !== null) {
        while (r >= STAGE.spectatorMinRadius && !inHall(hall, x + Math.sin(a) * r, z + Math.cos(a) * r, STAGE.spectatorR + STAGE.hallMarginM)) r -= STAGE.fitStep;
        if (r < STAGE.spectatorMinRadius) return;
      }
      const sx = x + Math.sin(a) * r; const sz = z + Math.cos(a) * r;
      const id = `ewa:spectator:${i}`;
      this.d.actors.spawn(id, { look: `spectator_${seed}_${i}`, name: '', guildTag: '', isLocal: false });
      this.d.actors.setTransform(id, sx, sz, Math.atan2(x - sx, z - sz), false, false);
      this.spectators.push(id);
    });
  }

  private makeArena(name: string): Arena {
    const root = new Group();
    root.name = name;
    const ring = new Mesh(this.ringFor('cobble'), this.d.materials.get('cobble'));
    ring.receiveShadow = true; ring.castShadow = false; ring.name = `${name}:ring`;
    const curb = new Mesh(this.geo.curb, this.d.materials.get('stone_wall'));
    curb.receiveShadow = true; curb.castShadow = true; curb.name = `${name}:curb`;
    ring.renderOrder = curb.renderOrder = -1;   // before the hall's floor under them, which is then turned away by depth and not shaded (14 % of a hall fight's GPU frame)
    const posts = new Group();
    posts.name = `${name}:posts`;
    const timber = this.d.materials.get('timber');
    for (let i = 0; i < STAGE.postCount; i++) {
      const a = i * STAGE.postStepDeg * DEG;
      const p = new Mesh(this.geo.post, timber);
      p.position.set(Math.cos(a) * STAGE.postRadius, 0, Math.sin(a) * STAGE.postRadius);
      p.castShadow = true; p.receiveShadow = true;
      posts.add(p);
    }
    const rope = this.d.materials.get('rope');
    for (const g of this.geo.ropes) { const m = new Mesh(g, rope); m.castShadow = true; m.receiveShadow = true; posts.add(m); }
    const pylons = new Group();
    pylons.name = `${name}:beacons`;
    const metal = this.d.materials.get('lantern_metal');
    for (let i = 0; i < 2; i++) {
      const body = new Mesh(this.geo.pylon, metal); body.castShadow = true; body.receiveShadow = true;
      const housing = new Mesh(this.geo.housing, this.housingMaterial as Material); housing.castShadow = false;
      const cap = new Mesh(this.geo.cap, metal); cap.castShadow = true;
      pylons.add(body, housing, cap);
    }
    root.add(ring, curb, posts, pylons);
    root.visible = false;
    this.root.add(root);
    return { root, ring, curb, posts, pylons, center: new Vector3(), wild: false, dressed: false, rise: 0, riseTarget: 0, riseMs: STAGE.dressMs };
  }

  private ringFor(surface: SurfaceId): BufferGeometry {
    let g = this.geo.ring.get(surface);
    if (g === undefined) { g = ringGeometry(); paintSurfaceColor(g, surface); this.geo.ring.set(surface, g); }
    return g;
  }

  private placeArena(a: Arena, x: number, z: number, terrain: Terrain, wild: boolean): void {
    a.wild = wild;
    a.ring.visible = a.curb.visible = a.posts.visible = a.pylons.visible = !wild;
    if (wild) {
      a.center.set(x, this.standAt(x, z), z);
      this.raiseArena(a);
      return;
    }
    // seated against the slope: the ring and the curb's outer edge are sampled. With the terrain pad (a zone is loaded)
    // the seat is the lowest the 0.45 m skirt still closes downhill and the pad levels the uphill side to it (M3 review
    // R-forgewall-2: capped at centre + skirt, the uphill terrain rose through the ring floor). Without a pad the
    // highest sample wins, capped by the skirt (the Part 5 rule).
    const c = this.groundAt(x, z);
    let hi = c; let lo = c;
    for (let k = 0; k < STAGE.seatSamples; k++) {
      const ang = (k / STAGE.seatSamples) * Math.PI * 2;
      for (const r of [STAGE.ringRadius, STAGE.curbOuter]) {
        const g = this.groundAt(x + Math.cos(ang) * r, z + Math.sin(ang) * r);
        hi = Math.max(hi, g); lo = Math.min(lo, g);
      }
    }
    const y = this.pad !== null ? Math.min(hi, lo + STAGE.ringSkirt - 0.05) : Math.min(hi, c + STAGE.ringSkirt - 0.05);
    a.center.set(x, y, z);
    const surface = TERRAIN_SURFACE[terrain];
    a.ring.geometry = this.ringFor(surface);
    a.ring.material = this.d.materials.get(surface);
    // the ring lies right under the low camera: its finer texture comes too, also where the zone itself does not use the surface
    void this.d.materials.preload([surface, 'stone_wall', 'timber', 'rope', 'lantern_metal']).then(() => this.d.materials.preloadHero([surface])).catch(() => undefined);
    a.posts.scale.set(1, 1, 1);
    for (const o of a.posts.children) o.visible = true;
    for (const o of a.pylons.children) o.visible = true;
    this.raiseArena(a);
  }

  private raiseArena(a: Arena): void {
    a.dressed = true;
    a.riseTarget = 1;
    a.riseMs = STAGE.dressMs;
    a.root.visible = true;
    a.root.position.set(a.center.x, a.center.y - (a.wild ? 0 : STAGE.sinkM * (1 - a.rise)), a.center.z);
    this.coverArena(a, true);
  }

  private sinkArena(a: Arena, ms: number): void {
    a.dressed = false;
    a.riseTarget = 0;
    a.riseMs = Math.max(1, ms);
  }

  private stepArena(a: Arena, dtMs: number): void {
    if (a.rise === a.riseTarget) { if (a.rise <= 0 && a.root.visible && !a.dressed) this.hideArena(a); return; }
    const k = dtMs / Math.max(1, a.riseMs);
    a.rise = a.riseTarget > a.rise ? Math.min(a.riseTarget, a.rise + k) : Math.max(a.riseTarget, a.rise - k);
    const e = a.rise * a.rise * (3 - 2 * a.rise);
    a.root.position.y = a.center.y - (a.wild ? 0 : STAGE.sinkM * (1 - e));
    // what grows there shrinks into the ground as the ring comes up, and grows back as it sinks
    this.maskArena(a, e);
    if (a === this.main && a.rise === a.riseTarget) this.d.shadowsDue?.();
    if (a.rise <= 0 && !a.dressed) this.hideArena(a);
  }

  /** The sunk arena disappears and the ground cover under it comes back (undress, T1). */
  private hideArena(a: Arena): void {
    if (a === this.main) this.benches.fill(null, 0, 0, null);
    a.root.visible = false;
    this.coverArena(a, false);
  }

  /** The static props and the slope inside arena `a`: cut and levelled at once (or given back); its mask discs follow the rise (`maskArena`). */
  private coverArena(a: Arena, on: boolean): void {
    if (this.cover === null) return;
    const i = this.coverIndex(a);
    if (i < 0) return;
    // a film's cut lies over this one: it goes first, or it would write this one back for good
    if (i === 0) this.clearFilm(false);
    if (!on) { this.cut?.restore(i); this.pad?.restore(i); this.maskArena(a, 0); return; }
    this.cut?.hide(i, a.center.x, a.center.z, i === 0 && this.giantLayout ? STAGE.giantPropM : a.wild ? WILD.propM : STAGE.propHideM);
    if (a.wild) this.pad?.restore(i);
    else this.pad?.level(i, a.center.x, a.center.z, a.center.y, STAGE.padInnerM, STAGE.padOuterM);
    this.maskArena(a, a.rise * a.rise * (3 - 2 * a.rise));
  }

  private coverIndex(a: Arena): number {
    const i = a === this.main ? 0 : this.spectatorArenas.indexOf(a) + 1;
    return i < STAGE.coverArenas ? i : -1;
  }

  /** The mask discs of arena `a`, `k` of the way (0 = everything stands … 1 = gone): the ring's own two, and the main arena's lens side. */
  private maskArena(a: Arena, k: number): void {
    const m = this.cover;
    const i = this.coverIndex(a);
    if (m === null || i < 0) return;
    const s = i * 2; const lens = LENS_SLOT;
    if (k <= 0) { m.clear(s); m.clear(s + 1); if (i === 0) { m.clear(lens); m.clear(lens + 1); leaveGround(m, WILD_SLOTS); } return; }
    if (a.wild && i !== 0) {
      m.set(s, a.center.x, a.center.z, WILD.watchedM, WILD.watchedM + WILD.watchedEaseM, 1 - k * (1 - WILD.watchedGrass), COVER_GROUND);
      m.set(s + 1, a.center.x, a.center.z, WILD.watchedM, WILD.watchedM + 0.05, 1 - k, COVER_SMALL | COVER_LARGE | COVER_TREE);
      return;
    }
    if (a.wild) {
      let reach = 0; _near.r = _foe.r = 0;
      for (const b of this.battlerList) {
        const f = b.ref.side === 0 ? _near : _foe; const r = (Math.max(b.w, b.l) * b.growTo) / 2;
        f.x = a.center.x + b.tx; f.z = a.center.z + b.tz; f.r = Math.max(0.1, r);
        reach = Math.max(reach, Math.hypot(b.tx, b.tz) + r);
      }
      this.lensHole(_hole);
      const f = this.d.rig.battleFramingNow; const yaw = this.d.rig.dioramaYaw + f.yaw;
      _eye.r = this.eyeOut = f.distance * Math.cos(f.pitch);
      _eye.x = a.center.x + Math.sin(yaw) * _eye.r; _eye.z = a.center.z + Math.cos(yaw) * _eye.r;
      treadGround(m, WILD_SLOTS, k, a.center.x, a.center.z, reach, _near, _foe, _hole, _eye);
      return;
    }
    m.clear(WILD_SLOTS.foe); m.clear(WILD_SLOTS.under);
    const giant = i === 0 && this.giantLayout;
    const props = giant ? STAGE.giantPropM : STAGE.propHideM; const left = 1 - k;
    m.set(s, a.center.x, a.center.z, giant ? STAGE.giantCoverM : STAGE.coverHideM, giant ? STAGE.giantCoverOuterM : STAGE.coverOuterM, left, COVER_GROUND);
    m.set(s + 1, a.center.x, a.center.z, props, props + 0.05, left, COVER_SMALL | COVER_LARGE | COVER_TREE);
    if (i !== 0) return;
    this.lensHole(_hole);
    m.set(lens, _hole.x, _hole.z, _hole.r, _hole.r + STAGE.lensRampM, left, COVER_GROUND);
    m.set(lens + 1, _hole.x, _hole.z, _hole.r, _hole.r + 0.05, left, COVER_SMALL | COVER_LARGE | COVER_TREE);
  }

  /** The disc that holds the way from the battle's lens to both sides (world), for the widest shot so far. */
  private lensHole(out: { x: number; z: number; r: number }): void {
    const f = this.d.rig.battleFramingNow;
    const giant = this.giantLayout;
    if (this.shown || this.lensOut === 0) {
      const at = Math.max(STAGE.lensMinM, f.distance * Math.cos(f.pitch));
      if (at > this.lensOut) { this.lensOut = at; this.lensYaw = giant ? GIANT_YAW_OFFSET * DEG : f.yaw; }
    }
    const half = this.lensOut / 2; const yaw = this.d.rig.dioramaYaw + this.lensYaw;
    const c = this.main.center;
    out.x = c.x + Math.sin(yaw) * (half + STAGE.lensShiftM); out.z = c.z + Math.cos(yaw) * (half + STAGE.lensShiftM);
    out.r = half + (this.main.wild ? WILD.lensMarginM : STAGE.lensMarginM);
  }

  private refreshAccent(): void {
    const t = this.accent ?? TERRAIN_ACCENT[this.terrain];
    const c = hexToLinearInto(this.typeTable[t] ?? TYPE_COLORS[t], new Color());
    this.housingColor.value.set(c.r, c.g, c.b);
    // the housing glows the pure accent; the light it throws is tinted, not saturated, so creature colours read true
    const k = STAGE.beaconWhiteMix;
    this.ownColor.setRGB(c.r + (1 - c.r) * k, c.g + (1 - c.g) * k, c.b + (1 - c.b) * k);
    if (this.main?.wild === true) this.ownColor.setRGB(WILD.moon[0], WILD.moon[1], WILD.moon[2]);
    for (const L of this.beaconLights ?? []) L.color.copy(this.ownColor);
  }
}
