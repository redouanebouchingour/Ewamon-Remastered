/**
 * What a character rides (IMPLEMENTATION-NOTES "Bicycle", "Surf pose"): the bicycle (the client's bike key, Phase
 * D11) and the surfboard (open water, Phase D8), NPC-set models built by `tools/creature-models --npc`
 * (`scad/npc/<id>.scad` + `rigs/npc/<id>.mjs`) and served from `/npc-models/`: one vertex-coloured skinned mesh
 * each, 1 m tall, front +Z, origin the ground under the bottom bracket / the centre of the board's bottom. The character
 * pool (actors.ts) places them under the actor and poses the rider on them with `boneAim.ts`.
 *
 * - The bike is rigged: the pool turns its `wheel_front` / `wheel_rear` joints by the distance ridden (`BIKE.wheelMaxRad`
 *   caps the drawn spin: eight spokes alias past ~22° a frame) and its `crank` by the cadence (the pedals counter-turn,
 *   level), and reads the pedal joints back as the rider's foot targets.
 * - The surfboard is one rigid joint: the pool floats it on the water level with a slow swell (bob, pitch, roll), its
 *   nose up with speed, and stands the surfer on its deck side-on, left foot forward, knees bent, arms out.
 * - ONE material for all (`createMountMaterial`): the vertex colour, the character material's roughness, the
 *   character's `mask` MRT (GTAO applies, `userData.sharp` = the rider's DOF-sharp bit), no glow.
 *
 * Every length is metres in the model's frame (+x its left, +y up, +z forward); the scad numbers are centimetres.
 */
import { Group, MeshStandardNodeMaterial, Quaternion, Vector3 } from 'three/webgpu';
import type { Material, Node, Object3D, SkinnedMesh } from 'three/webgpu';
import { attribute, float, mrt, userData, vec2 } from 'three/tsl';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import type { CreatureRigTemplate } from '../sprites/creatureRig.js';
import { LAYERS } from '../descriptors.js';

export const BIKE = Object.freeze({
  /** The `/npc-models/` id. */
  model: 'bicycle',
  /** scad/npc/bicycle.scad's height (cm, the grips' top: frames.npc.json) / 100: the GLB is 1 m tall. */
  heightM: 0.5955,
  /** Drawn this much bigger than it is modelled (2026-12-23: the people have real legs now); every length below is as modelled. */
  sizeK: 1.28,
  /** Wheel radius to the tyre (scad R). */
  wheelRadiusM: 0.26,
  /** Wheel turns per crank turn, the cadence cap (crank rad/s) and the drawn wheel-spin cap (rad/s). */
  gear: 2.2, crankMaxRad: 12.5, wheelMaxRad: 11,
  /** The saddle's top (scad SEAT) and how high a sitting rider's hip joints are above it (m, as drawn); each rider's own leg length does the rest. */
  saddle: Object.freeze([0, 0.47, -0.07] as const), hipAboveM: 0.065,
  /** The left grip's centre (scad (19, −27, 58)); the right one mirrors x. */
  grip: Object.freeze([0.19, 0.58, 0.27] as const),
  /** The wrist rides this far above / behind the grip, the fist round it. */
  wristUpM: 0.035, wristBackM: 0.06,
  /** The ankle above / behind the pedal's centre (the ball of the foot on the pedal). */
  ankleUpM: 0.065, ankleBackM: 0.03,
  /** Upper-body lean forward (rad) at the spine and the chest; the head turned back up to look ahead. */
  leanSpine: 0.26, leanChest: 0.2, headUp: -0.34,
  /** Lean into a turn: roll (rad) per (yaw rate rad/s × speed m/s), its cap and smoothing (1/s). */
  rollK: 0.03, rollMax: 0.3, rollRate: 6,
  /** Mount / dismount blend (1/s). */
  blendRate: 10,
});

export const SURF = Object.freeze({
  /** The `/npc-models/` id. */
  model: 'surfboard',
  /** scad/npc/surfboard.scad's height (cm, the nose's rocker top: frames.npc.json) / 100: the GLB is 1 m tall. */
  heightM: 0.139736,
  /** The deck's top over the board's bottom (scad T), and how deep the board floats (its bottom under the water). */
  deckM: 0.06, sinkM: 0.025,
  /** Side-on, left foot forward: the body turned this far (rad) from the board's heading, its left side to the nose. */
  stanceYaw: -Math.PI / 2,
  /** The feet this far fore and aft of the deck's centre; the body lowered this far onto them (bent knees). */
  footM: 0.2, crouchM: 0.09,
  /** The ankle above the deck (the sole on it). */
  ankleUpM: 0.065,
  /** Lean forward (rad) at the spine and the chest, the head turned (rad) to look along the travel. */
  leanSpine: 0.14, leanChest: 0.1, headTurn: 1.15,
  /** Arms out for balance, in the body's frame (the left arm; the right mirrors x): upper arm and forearm directions. */
  armUpper: Object.freeze([0.95, -0.32, 0.15] as const), armFore: Object.freeze([0.9, -0.1, 0.35] as const),
  /** The swell: bob (m), pitch and roll (rad) at this rate (Hz); the nose rises with speed (rad per m/s, capped). */
  bobM: 0.025, pitch: 0.035, roll: 0.045, hz: 0.55, nosePerMps: 0.012, noseMax: 0.09,
  /** On / off the board blend (1/s). */
  blendRate: 8,
});

/** The one material of the mounts (see the file header). */
export function createMountMaterial(): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial();
  m.colorNode = (attribute('color', 'vec4') as unknown as Node<'vec4'>).rgb;
  m.roughnessNode = float(0.7);
  m.metalnessNode = float(0);
  m.mrtNode = mrt({ mask: vec2(0, userData('sharp', 'float') as unknown as Node<'float'>) });
  m.name = 'ewa:mount';
  m.userData = { ewaClass: 'character' };
  return m;
}

/** A mount clone's skinned mesh, on the mount material, never frustum-culled (see BikeBody). */
function mountMesh(body: Object3D, material: Material, ud: Record<string, unknown>, name: string): SkinnedMesh {
  let mesh: SkinnedMesh | null = null;
  body.traverse((n) => { if (mesh === null && (n as SkinnedMesh).isSkinnedMesh === true) mesh = n as SkinnedMesh; });
  if (mesh === null) throw new Error(`@ewa/render: the ${name} has no skinned mesh`);
  const m: SkinnedMesh = mesh;
  m.material = material;
  m.userData = ud;
  m.castShadow = false;
  m.receiveShadow = true;
  m.layers.enable(LAYERS.dynamicShadow);
  // the skinned bounds (bone matrices in world space) land off the model once its group moves; one small mesh
  m.frustumCulled = false;
  m.name = `ewa:${name}`;
  return m;
}

const _qx = new Quaternion();
const X_AXIS = new Vector3(1, 0, 0);

/** One bike: a clone of the rig (bones, skeleton) under `root`, which the pool places at the rider's feet. */
export class BikeBody {
  /** At the feet: yaw and the turn's roll (the pool writes them). */
  readonly root = new Group();
  readonly mesh: SkinnedMesh;
  readonly wheelFront: Object3D | null;
  readonly wheelRear: Object3D | null;
  readonly crank: Object3D | null;
  readonly pedalL: Object3D | null;
  readonly pedalR: Object3D | null;
  private readonly rest = new Map<Object3D, Quaternion>();
  /** Wheel and crank angles (rad; positive rolls forward). */
  wheelA = 0;
  crankA = 0;

  constructor(t: CreatureRigTemplate, material: Material, ud: Record<string, unknown>) {
    this.root.name = 'ewa:bike';
    const body = cloneSkinned(t.scene);
    body.scale.setScalar(BIKE.heightM * BIKE.sizeK);
    const bones = new Map<string, Object3D>();
    body.traverse((n) => { bones.set(n.name, n); });
    this.mesh = mountMesh(body, material, ud, 'bike');
    const bone = (name: string): Object3D | null => {
      const b = bones.get(name) ?? null;
      if (b !== null) this.rest.set(b, b.quaternion.clone());
      return b;
    };
    this.wheelFront = bone('wheel_front');
    this.wheelRear = bone('wheel_rear');
    this.crank = bone('crank');
    this.pedalL = bone('pedal_l');
    this.pedalR = bone('pedal_r');
    this.root.add(body);
  }

  /** Writes the wheel and crank angles to the joints (the pedals counter-turn to stay level). */
  pose(): void {
    this.turn(this.wheelFront, this.wheelA);
    this.turn(this.wheelRear, this.wheelA);
    this.turn(this.crank, this.crankA);
    this.turn(this.pedalL, -this.crankA);
    this.turn(this.pedalR, -this.crankA);
  }

  private turn(b: Object3D | null, a: number): void {
    if (b === null) return;
    _qx.setFromAxisAngle(X_AXIS, a);
    b.quaternion.copy(this.rest.get(b)!).multiply(_qx);
  }

  dispose(): void {
    this.mesh.skeleton.dispose();
    this.root.removeFromParent();
  }
}

/** One surfboard: a clone of its one-joint rig under `root`, which the pool floats at the surfer's feet. */
export class BoardBody {
  /** On the water: the swell's height, pitch and roll and the heading (the pool writes them). */
  readonly root = new Group();
  readonly mesh: SkinnedMesh;

  constructor(t: CreatureRigTemplate, material: Material, ud: Record<string, unknown>) {
    this.root.name = 'ewa:surfboard';
    const body = cloneSkinned(t.scene);
    body.scale.setScalar(SURF.heightM);
    this.mesh = mountMesh(body, material, ud, 'surfboard');
    this.root.add(body);
  }

  dispose(): void {
    this.mesh.skeleton.dispose();
    this.root.removeFromParent();
  }
}
