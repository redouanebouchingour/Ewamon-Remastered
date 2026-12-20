/**
 * Ewa Utopia's thrown orbs (SPEC §10.7.8, render IMPLEMENTATION-NOTES "Thrown orbs"): the orbs a trainer throws at
 * roamers, and the aim's dotted arc. One material (vertex colours times the instance colour) and three instanced
 * meshes: the coloured top shells, the white lower shells with their dark band and button, and the arc's dots. The
 * client poses every orb each frame (`pose`, then `commit`); the top shell hinges open on the band (`open` 0..1) for the
 * pull-in and the break-out. Lives under the world effects root (outside the zone's material budget), pre-compiled with
 * it (`warmupObjects`). Zero allocation per frame.
 */
import { Color, CylinderGeometry, Float32BufferAttribute, DynamicDrawUsage, Group, InstancedMesh, Matrix4, MeshStandardNodeMaterial, Quaternion, SphereGeometry, TorusGeometry, Vector3 } from 'three/webgpu';
import type { BufferGeometry, Object3D } from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** How many orbs can be in the world at once, and the arc's dots. */
export const ORB_SLOTS = 8;
export const ARC_DOTS = 36;
/** The orb's radius (m): big enough to read from the diorama camera. */
export const ORB_RADIUS_M = 0.26;
/** How far the top shell swings open (rad) at `open` = 1. */
const OPEN_RAD = 1.9;

/** One orb's pose this frame. */
export interface OrbPose {
  x: number; y: number; z: number;
  /** yaw (rad) and the wobble's roll (rad) */
  yaw: number; roll: number;
  /** spin about its own axis while it flies (rad) */
  spin: number;
  /** the top shell open 0..1 */
  open: number;
  scale: number;
}

function paint(g: BufferGeometry, hex: string): BufferGeometry {
  const c = new Color(hex);
  const n = g.getAttribute('position').count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new Float32BufferAttribute(a, 3));
  return g;
}

function strip(g: BufferGeometry): BufferGeometry {
  // merge needs the same attributes: position, normal, color
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  return g;
}

const _m = new Matrix4();
const _q = new Quaternion();
const _q2 = new Quaternion();
const _p = new Vector3();
const _s = new Vector3();
const _axis = new Vector3();
const _hinge = new Matrix4();
const _c = new Color();

export class ThrownOrbs {
  readonly object = new Group();
  readonly material: MeshStandardNodeMaterial;
  private readonly tops: InstancedMesh;
  private readonly bottoms: InstancedMesh;
  private readonly dots: InstancedMesh;
  private used = 0;
  private dotsUsed = 0;

  constructor() {
    this.object.name = 'ewa:thrown-orbs';
    const m = new MeshStandardNodeMaterial();
    m.vertexColors = true;
    m.roughness = 0.32;
    m.metalness = 0.1;
    // a faint glow of its own: an orb reads at night and from the diorama's height
    m.emissive = new Color('#ffffff');
    m.emissiveIntensity = 0.12;
    this.material = m;
    const r = ORB_RADIUS_M;
    // the top shell: a hemisphere above the band, painted white (the instance colour gives it the orb's colour)
    const top = paint(strip(new SphereGeometry(r, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2)), '#ffffff');
    // the lower shell, the band and the button, in their own colours (instance colour white)
    const low = paint(strip(new SphereGeometry(r * 0.995, 24, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2)), '#f4f1ea');
    const band = paint(strip(new TorusGeometry(r * 1.005, r * 0.075, 6, 32).rotateX(Math.PI / 2)), '#26232b');
    const button = paint(strip(new CylinderGeometry(r * 0.26, r * 0.26, r * 0.14, 16).rotateX(Math.PI / 2).translate(0, 0, r * 0.98)), '#f8f6f0');
    const ring = paint(strip(new TorusGeometry(r * 0.27, r * 0.05, 6, 16).translate(0, 0, r * 1.03)), '#26232b');
    const lower = mergeGeometries([low, band, button, ring]);
    if (lower === null) throw new Error('@ewa/render: thrown orb geometry did not merge');
    const dot = paint(strip(new SphereGeometry(0.06, 8, 6)), '#ffffff');
    this.tops = new InstancedMesh(top, m, ORB_SLOTS);
    this.bottoms = new InstancedMesh(lower, m, ORB_SLOTS);
    this.dots = new InstancedMesh(dot, m, ARC_DOTS);
    for (const im of [this.tops, this.bottoms, this.dots]) {
      im.instanceMatrix.setUsage(DynamicDrawUsage);
      im.count = 0;
      im.frustumCulled = false;
      im.castShadow = false;
      im.receiveShadow = false;
      this.object.add(im);
    }
    this.tops.castShadow = true;
    this.bottoms.castShadow = true;
    for (let i = 0; i < ORB_SLOTS; i++) { this.tops.setColorAt(i, _c.set('#ffffff')); this.bottoms.setColorAt(i, _c.set('#ffffff')); }
    for (let i = 0; i < ARC_DOTS; i++) this.dots.setColorAt(i, _c.set('#ffffff'));
  }

  /** Starts a frame's poses (orbs and dots alike). */
  begin(): void {
    this.used = 0;
    this.dotsUsed = 0;
  }

  /** Adds one orb this frame in `color` (the top shell's colour, a css colour). */
  pose(p: OrbPose, color: string): void {
    if (this.used >= ORB_SLOTS) return;
    const i = this.used++;
    const sc = Math.max(0.001, p.scale);
    // body: yaw, then the wobble's roll, then the flight spin about the throw's right axis
    _q.setFromAxisAngle(_axis.set(0, 1, 0), p.yaw);
    _q2.setFromAxisAngle(_axis.set(0, 0, 1), p.roll);
    _q.multiply(_q2);
    _q2.setFromAxisAngle(_axis.set(1, 0, 0), p.spin);
    _q.multiply(_q2);
    _p.set(p.x, p.y, p.z);
    _s.set(sc, sc, sc);
    _m.compose(_p, _q, _s);
    this.bottoms.setMatrixAt(i, _m);
    // the top shell swings open on the band's back edge (a hinge at (0, 0, -r))
    const open = Math.min(1, Math.max(0, p.open)) * OPEN_RAD;
    if (open > 0) {
      _hinge.makeTranslation(0, 0, -ORB_RADIUS_M);
      _m.multiply(_hinge);
      _hinge.makeRotationX(-open);
      _m.multiply(_hinge);
      _hinge.makeTranslation(0, 0, ORB_RADIUS_M);
      _m.multiply(_hinge);
    }
    this.tops.setMatrixAt(i, _m);
    this.tops.setColorAt(i, _c.set(color));
  }

  /** Adds one dot of the aim's arc at (x, y, z), `k` 0..1 its size (the far dots shrink). */
  dot(x: number, y: number, z: number, k: number, color: string): void {
    if (this.dotsUsed >= ARC_DOTS) return;
    const i = this.dotsUsed++;
    const sc = Math.max(0.2, Math.min(1.2, k));
    _m.compose(_p.set(x, y, z), _q.identity(), _s.set(sc, sc, sc));
    this.dots.setMatrixAt(i, _m);
    this.dots.setColorAt(i, _c.set(color));
  }

  /** Ends the frame: uploads what was posed. */
  commit(): void {
    for (const [im, n] of [[this.tops, this.used], [this.bottoms, this.used], [this.dots, this.dotsUsed]] as const) {
      im.count = n;
      if (n > 0) {
        im.instanceMatrix.needsUpdate = true;
        if (im.instanceColor !== null) im.instanceColor.needsUpdate = true;
      }
    }
  }

  /** Every orb and dot gone (a zone change). */
  clear(): void {
    this.begin();
    this.commit();
  }

  /** The warm-up frame's objects (one of each mesh with one instance). */
  warmupObjects(): Object3D[] {
    const out: Object3D[] = [];
    for (const im of [this.tops, this.bottoms, this.dots]) {
      const w = new InstancedMesh(im.geometry, this.material, 1);
      w.setMatrixAt(0, _m.identity());
      w.setColorAt(0, _c.set('#ffffff'));
      w.castShadow = im.castShadow;
      out.push(w);
    }
    return out;
  }

  dispose(): void {
    this.tops.geometry.dispose();
    this.bottoms.geometry.dispose();
    this.dots.geometry.dispose();
    this.material.dispose();
    this.object.removeFromParent();
  }
}
