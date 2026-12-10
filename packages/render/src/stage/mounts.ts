/**
 * What a character rides (IMPLEMENTATION-NOTES "Bicycle"): the bicycle (the client's bike key, Phase D11), an NPC-set
 * model built by `tools/creature-models --npc` (`scad/npc/bicycle.scad` + `rigs/npc/bicycle.mjs`) and served from
 * `/npc-models/`: one vertex-coloured skinned mesh, 1 m tall, front +Z, origin the ground under the bottom bracket.
 * The character pool (actors.ts) places it under the actor and poses the rider on it with `boneAim.ts`.
 *
 * - The bike is rigged: the pool turns its `wheel_front` / `wheel_rear` joints by the distance ridden (`BIKE.wheelMaxRad`
 *   caps the drawn spin: eight spokes alias past ~22° a frame) and its `crank` by the cadence (the pedals counter-turn,
 *   level), and reads the pedal joints back as the rider's foot targets.
 * - ONE material for both (`createMountMaterial`): the vertex colour, the character material's roughness, the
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
  /** Wheel radius to the tyre (scad R). */
  wheelRadiusM: 0.26,
  /** Wheel turns per crank turn, the cadence cap (crank rad/s) and the drawn wheel-spin cap (rad/s). */
  gear: 2.2, crankMaxRad: 12.5, wheelMaxRad: 11,
  /** The rider's root (the feet) in the bike's frame, seated: up onto the saddle, a little behind the bottom bracket. */
  seat: Object.freeze([0, 0.17, -0.055] as const),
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
    body.scale.setScalar(BIKE.heightM);
    let mesh: SkinnedMesh | null = null;
    const bones = new Map<string, Object3D>();
    body.traverse((n) => {
      if (mesh === null && (n as SkinnedMesh).isSkinnedMesh === true) mesh = n as SkinnedMesh;
      bones.set(n.name, n);
    });
    if (mesh === null) throw new Error('@ewa/render: the bicycle has no skinned mesh');
    this.mesh = mesh;
    const m: SkinnedMesh = mesh;
    m.material = material;
    m.userData = ud;
    m.castShadow = false;
    m.receiveShadow = true;
    m.layers.enable(LAYERS.dynamicShadow);
    // the skinned bounds (bone matrices in world space) land off the bike once its group moves; one small mesh
    m.frustumCulled = false;
    m.name = 'ewa:bike';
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
