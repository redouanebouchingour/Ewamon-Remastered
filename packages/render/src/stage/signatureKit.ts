/**
 * The shared kit of the 3D signature moves (stage/signature.ts): two materials, unit geometries, the per-play context,
 * the effect interface, timing helpers and particle recipe builders. Every effect (stage/signatures/*.ts) draws with it.
 */
import {
  AdditiveBlending, BoxGeometry, CapsuleGeometry, CircleGeometry, Color, ConeGeometry, CylinderGeometry, DoubleSide,
  IcosahedronGeometry, Matrix4, Mesh, MeshBasicNodeMaterial, OctahedronGeometry, PlaneGeometry, TorusGeometry, Vector3,
} from 'three/webgpu';
import type { BufferGeometry, Group, Node, Object3D, PerspectiveCamera } from 'three/webgpu';
import { abs, dot, float, mix, normalView, positionViewDirection, pow, userData, vec4 } from 'three/tsl';
import { LAYERS } from '../descriptors.js';
import { OVERLAY_ALPHA_CUT, overlayMrt } from '../sprites/overlayMrt.js';
import { hexToLinearInto } from '../sprites/typeColors.js';
import type { SequenceVfxRecipe, VfxPhase } from './vfx.js';

/** A battler for a signature: feet, height and width (m). */
export interface SignatureAnchor { readonly feet: Vector3; readonly height: number; readonly width: number }

// ---- the shared kit: two materials, a handful of unit geometries ----------------------------------------------------

/** Per-mesh values both materials read (`userData`). */
export interface SigUserData {
  sigColor: Vector3;    // linear HDR (glow: the colour; solid: the core)
  sigColor2: Vector3;   // solid: the rim colour (linear HDR)
  sigAlpha: number;     // glow: opacity × intensity (additive)
  sigRim: number;       // glow: 0 flat … 1 edges only
}

const _c = new Color();
export function linInto(hex: string, gain: number, out: Vector3): Vector3 {
  hexToLinearInto(hex, _c);
  return out.set(_c.r * gain, _c.g * gain, _c.b * gain);
}

function buildGlow(): MeshBasicNodeMaterial {
  const m = new MeshBasicNodeMaterial();
  const col = userData('sigColor', 'vec3') as unknown as Node<'vec3'>;
  const alpha = userData('sigAlpha', 'float') as unknown as Node<'float'>;
  const rim = userData('sigRim', 'float') as unknown as Node<'float'>;
  const edge = float(1).sub(abs(dot(normalView, positionViewDirection)).clamp(0, 1));
  const shade = mix(float(1), pow(edge, float(1.6)).mul(1.7).add(0.12), rim);
  m.colorNode = vec4(col, alpha.mul(shade).clamp(0, 1));
  m.transparent = true;
  m.blending = AdditiveBlending;
  m.depthWrite = false;
  m.depthTest = true;
  m.side = DoubleSide;
  m.fog = false;
  m.mrtNode = overlayMrt(true);   // a glow never sharpens and never darkens under GTAO (overlayMrt.ts)
  m.alphaTest = OVERLAY_ALPHA_CUT;
  m.name = 'ewa:signature-glow';
  m.userData = { ewaClass: 'fx' };
  return m;
}

function buildSolid(): MeshBasicNodeMaterial {
  const m = new MeshBasicNodeMaterial();
  const core = userData('sigColor', 'vec3') as unknown as Node<'vec3'>;
  const rimC = userData('sigColor2', 'vec3') as unknown as Node<'vec3'>;
  const edge = float(1).sub(abs(dot(normalView, positionViewDirection)).clamp(0, 1));
  m.colorNode = vec4(mix(core, rimC, pow(edge, float(1.8))), 1);
  m.fog = false;
  m.name = 'ewa:signature-solid';
  m.userData = { ewaClass: 'fx' };
  return m;
}

/** Unit geometries (built once, shared by every effect). Tori lie in XY (axis +z): `lookAt` faces them along +z. */
export class SigKit {
  readonly glow = buildGlow();
  readonly solid = buildSolid();
  readonly ring = new TorusGeometry(1, 0.085, 10, 56);
  readonly ringThin = new TorusGeometry(1, 0.03, 6, 56);
  readonly disc = new CircleGeometry(1, 40);
  readonly ball = new IcosahedronGeometry(1, 3);
  readonly gem = new OctahedronGeometry(1, 0);
  readonly box = new BoxGeometry(1, 1, 1);
  /** a capsule along +x, length 1 overall at radius 0.5 (scale y/z for the radius) */
  readonly capsule = new CapsuleGeometry(0.5, 1, 4, 10).rotateZ(Math.PI / 2);
  /** a cylinder from z 0 to z 1, radius 1 */
  readonly beam = new CylinderGeometry(1, 1, 1, 14, 1, true).translate(0, 0.5, 0).rotateX(Math.PI / 2);
  /** a cylinder along x centred on 0, length 1, radius 1 */
  readonly rod = new CylinderGeometry(1, 0.8, 1, 14, 1, false).rotateZ(Math.PI / 2);
  /** a cone along +z, base (radius 1) at z 0, tip at z 1 (a spike, a shard, a flame tongue) */
  readonly cone = new ConeGeometry(1, 1, 12, 1, false).translate(0, 0.5, 0).rotateX(Math.PI / 2);
  /** a unit square in XY (normal +z) */
  readonly plane = new PlaneGeometry(1, 1);

  mesh(geo: BufferGeometry, solid: boolean, name: string): Mesh {
    const m = new Mesh(geo, solid ? this.solid : this.glow);
    m.frustumCulled = false;
    m.layers.set(LAYERS.fx);
    m.castShadow = false;
    m.receiveShadow = false;
    m.renderOrder = solid ? 0 : 10;
    m.name = name;
    const ud: SigUserData = { sigColor: new Vector3(1, 1, 1), sigColor2: new Vector3(1, 1, 1), sigAlpha: 0, sigRim: 0 };
    m.userData = ud as unknown as Record<string, unknown>;
    return m;
  }

  glowMesh(geo: BufferGeometry, name: string, hex: string, gain: number, rim: number): Mesh {
    const m = this.mesh(geo, false, name);
    const ud = m.userData as unknown as SigUserData;
    linInto(hex, gain, ud.sigColor);
    ud.sigRim = rim;
    return m;
  }

  solidMesh(geo: BufferGeometry, name: string, core: string, coreGain: number, rim: string, rimGain: number): Mesh {
    const m = this.mesh(geo, true, name);
    const ud = m.userData as unknown as SigUserData;
    linInto(core, coreGain, ud.sigColor);
    linInto(rim, rimGain, ud.sigColor2);
    return m;
  }

  dispose(): void {
    this.glow.dispose(); this.solid.dispose();
    for (const g of [this.ring, this.ringThin, this.disc, this.ball, this.gem, this.box, this.capsule, this.beam, this.rod, this.cone, this.plane]) g.dispose();
  }
}

/** A glow mesh's alpha (additive: alpha is its intensity); hidden at 0. */
export function alphaOf(m: Mesh, a: number): void {
  (m.userData as unknown as SigUserData).sigAlpha = a;
  m.visible = a > 0.002 && m.scale.x > 1e-4;
}

// ---- timing helpers ---------------------------------------------------------------------------------------------------

export const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
/** 0 before t0, 1 after t1, linear between. */
export const seg = (t: number, t0: number, t1: number): number => clamp01((t - t0) / Math.max(1e-6, t1 - t0));
export const easeOut = (x: number): number => 1 - (1 - x) * (1 - x) * (1 - x);
export const easeIn = (x: number): number => x * x * x;
export const easeOutBack = (x: number): number => { const c = 1.9; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
export const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;

// ---- the per-play context ---------------------------------------------------------------------------------------------

/** Where a signature plays: both battlers and the frames it is drawn in (all world space, fixed for the play). */
export class SigCtx {
  readonly aFeet = new Vector3();
  readonly dFeet = new Vector3();
  /** the battlers' centres (half their height) */
  readonly a = new Vector3();
  readonly d = new Vector3();
  aH = 1.6; aW = 1.6; dH = 1.6; dW = 1.6;
  /** horizontal attacker → target, its right hand; the camera's right, up and forward (into the screen) */
  readonly dir = new Vector3(1, 0, 0);
  readonly right = new Vector3(0, 0, 1);
  readonly camR = new Vector3(1, 0, 0);
  readonly camU = new Vector3(0, 1, 0);
  readonly camF = new Vector3(0, 0, -1);
  readonly camPos = new Vector3();
  burst: (r: SequenceVfxRecipe, at: Vector3, ms: number) => void = () => {};
  /** a particle recipe on the attacker (its phases' heights are fractions of its height) */
  onAttacker: (r: SequenceVfxRecipe, ms: number) => void = () => {};

  set(from: SignatureAnchor, to: SignatureAnchor, camera: PerspectiveCamera): void {
    this.aFeet.copy(from.feet); this.dFeet.copy(to.feet);
    this.aH = Math.max(0.3, from.height); this.aW = Math.max(0.3, from.width);
    this.dH = Math.max(0.3, to.height); this.dW = Math.max(0.3, to.width);
    this.a.copy(this.aFeet).setY(this.aFeet.y + this.aH * 0.5);
    this.d.copy(this.dFeet).setY(this.dFeet.y + this.dH * 0.5);
    this.dir.set(this.dFeet.x - this.aFeet.x, 0, this.dFeet.z - this.aFeet.z);
    if (this.dir.lengthSq() < 1e-6) this.dir.set(1, 0, 0);
    this.dir.normalize();
    this.right.set(-this.dir.z, 0, this.dir.x);
    camera.updateMatrixWorld();
    this.camR.setFromMatrixColumn(camera.matrixWorld, 0).normalize();
    this.camU.setFromMatrixColumn(camera.matrixWorld, 1).normalize();
    this.camF.setFromMatrixColumn(camera.matrixWorld, 2).negate().normalize();
    camera.getWorldPosition(this.camPos);
  }
}

/** One signature's 3D effect: built once, hidden; `begin` places it for a play, `frame` poses it at `t` (full clock). */
export interface SigEffect {
  readonly id: string;
  readonly totalMs: number;
  readonly root: Group;
  begin(c: SigCtx): void;
  /** `prev`: the previous frame's `t` (a beat at x fires when prev < x ≤ t) */
  frame(t: number, prev: number, c: SigCtx): void;
  end(): void;
  /** frees what the effect built beyond the kit (its own geometry) */
  dispose?(): void;
}

/** An effect's id and its builder (stage/signatures/index.ts). */
export interface SigFactory {
  readonly id: string;
  create(k: SigKit): SigEffect;
}

const _bt = new Vector3();
const _bx = new Vector3();
const _by = new Vector3();
const _bz = new Vector3();
const _bm = new Matrix4();
/**
 * Turns `obj` so its local +x runs along `forward` as the camera sees it (projected onto the screen plane), its local
 * +z faces the camera (leaning `tilt` radians towards `forward` in depth), +y = z × x: a flat shape drawn in XY reads
 * face-on from the camera however the line between the battlers runs.
 */
export function faceAlong(obj: Object3D, forward: Vector3, camF: Vector3, tilt = 0): void {
  _bz.copy(camF).negate();
  _bx.copy(forward).addScaledVector(_bz, -forward.dot(_bz));
  if (_bx.lengthSq() < 1e-6) _bx.set(1, 0, 0).addScaledVector(_bz, -_bz.x);
  _bx.normalize();
  if (tilt !== 0) { _bz.multiplyScalar(Math.cos(tilt)).addScaledVector(forward, -Math.sin(tilt)).normalize(); _bx.addScaledVector(_bz, -_bx.dot(_bz)).normalize(); }
  _by.crossVectors(_bz, _bx).normalize();
  _bm.makeBasis(_bx, _by, _bz);
  obj.quaternion.setFromRotationMatrix(_bm);
}
/** Lays a `beam` mesh (unit, along +z) from `a` towards `b`: radius `r`, `grow` (0..1) of the way. */
export function beamBetween(m: Mesh, a: Vector3, b: Vector3, r: number, grow: number): void {
  m.position.copy(a);
  m.lookAt(b);
  const len = _bt.copy(b).sub(a).length();
  m.scale.set(Math.max(1e-4, r), Math.max(1e-4, r), Math.max(1e-4, len * grow));
}

/** A point `k` of the way from `a` to `b`. */
export function along(out: Vector3, a: Vector3, b: Vector3, k: number): Vector3 {
  return out.copy(a).lerp(b, k);
}

/** Ping-pong 0..1..0 over [t0, t1] (a flash). */
export const pulse = (t: number, t0: number, t1: number): number => { const x = seg(t, t0, t1); return x <= 0 || x >= 1 ? 0 : Math.sin(x * Math.PI); };

/** 0..1 in, held, 1..0 out: up over [a, b], down over [c, d]. */
export const env = (t: number, a: number, b: number, c: number, d: number): number => Math.min(seg(t, a, b), 1 - seg(t, c, d));

/** Deterministic PRNG for effect layouts (no Math.random). */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---- particle recipes ---------------------------------------------------------------------------------------------------

export const PH = (o: Partial<VfxPhase> & Pick<VfxPhase, 'motion' | 'count' | 'color'>): VfxPhase => ({
  anchor: 'to', intensity: 2.4, lifeMs: 400, spreadMs: 40, size: 0.14, sizeEnd: 0.4, speed: 3, gravity: 0, drag: 1.8, swirl: 0, radius: 0.1,
  height: 0, shape: 'disc', delay: 0, color2: undefined, ...o,
});
export const recipe = (id: string, phases: readonly VfxPhase[], beaconPulse = 0.4): SequenceVfxRecipe => ({
  id, type: null, phases, chroma: null, flash: 0, beaconPulse, defaultMs: 600,
});

