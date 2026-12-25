/**
 * A townsperson's broom (IMPLEMENTATION-NOTES "Towns that live"): a pole and a flat brush, posed by the client through the two hands that
 * hold it. It has the attribute formats and the bone count of the people's GLBs and wears their material, so it draws with the program they
 * already have and nothing compiles when somebody starts to sweep. One geometry for every broom.
 */
import { Bone, BufferAttribute, BufferGeometry, Group, InterleavedBuffer, InterleavedBufferAttribute, Matrix4, Quaternion, Skeleton, SkinnedMesh, Sphere, Vector3 } from 'three/webgpu';
import type { Material } from 'three/webgpu';
import { LAYERS } from '../descriptors.js';
import { RIG } from '../sprites/creatureRig.js';

/** Its length (m) from the top of the pole to the ends of the brush. */
export const BROOM_M = 1.5;
/** The geometry is stored in −1 … 1: the object is scaled back by this. */
const S = 1.6;

/** The least the pole stands up (y of its direction). */
const STEEP = 0.76;

let shared: BufferGeometry | null = null;
let users = 0;

function build(): BufferGeometry {
  const pos: number[] = []; const nrm: number[] = []; const col: number[] = []; const idx: number[] = [];
  const quad = (a: readonly number[], b: readonly number[], c: readonly number[], d: readonly number[], n: readonly number[], rgb: readonly number[]): void => {
    const o = pos.length / 3;
    for (const v of [a, b, c, d]) { pos.push(v[0]! / S, v[1]! / S, v[2]! / S); nrm.push(n[0]!, n[1]!, n[2]!); col.push(rgb[0]!, rgb[1]!, rgb[2]!); }
    idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
  };
  /** A box from y0 to y1 with half sizes at both ends. */
  const block = (y0: number, y1: number, x0: number, z0: number, x1: number, z1: number, rgb: readonly number[], dark: readonly number[]): void => {
    quad([-x0, y0, z0], [x0, y0, z0], [x1, y1, z1], [-x1, y1, z1], [0, 0, 1], rgb); quad([x0, y0, -z0], [-x0, y0, -z0], [-x1, y1, -z1], [x1, y1, -z1], [0, 0, -1], dark);
    quad([x0, y0, z0], [x0, y0, -z0], [x1, y1, -z1], [x1, y1, z1], [1, 0, 0], rgb); quad([-x0, y0, -z0], [-x0, y0, z0], [-x1, y1, z1], [-x1, y1, -z1], [-1, 0, 0], dark);
    quad([-x1, y1, z1], [x1, y1, z1], [x1, y1, -z1], [-x1, y1, -z1], [0, 1, 0], rgb); quad([-x0, y0, -z0], [x0, y0, -z0], [x0, y0, z0], [-x0, y0, z0], [0, -1, 0], dark);
  };
  // y = 0 at the top of the pole, the brush at −BROOM_M; linear colours
  const wood = [0.32, 0.17, 0.07]; const woodD = [0.21, 0.11, 0.05]; const straw = [0.58, 0.4, 0.14]; const strawD = [0.4, 0.26, 0.08]; const cord = [0.3, 0.05, 0.04];
  block(-BROOM_M + 0.26, 0, 0.016, 0.016, 0.015, 0.015, wood, woodD);
  block(-BROOM_M + 0.22, -BROOM_M + 0.3, 0.07, 0.034, 0.03, 0.026, straw, strawD);
  block(-BROOM_M + 0.19, -BROOM_M + 0.22, 0.082, 0.04, 0.074, 0.037, cord, cord);
  block(-BROOM_M, -BROOM_M + 0.19, 0.155, 0.045, 0.08, 0.038, straw, strawD);
  return personGeometry('ewa:broom', pos, nrm, col, idx);
}

/** Triangles (positions already divided by their scale, −1 … 1; linear colours) in the attribute formats of the people's GLBs, bound to one bone. */
export function personGeometry(name: string, pos: readonly number[], nrm: readonly number[], col: readonly number[], idx: readonly number[]): BufferGeometry {
  const n = pos.length / 3;
  const p = new Int16Array(n * 4); const m = new Int8Array(n * 4); const c = new Uint8Array(n * 4); const j = new Uint8Array(n * 4); const w = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    for (let q = 0; q < 3; q++) { p[i * 4 + q] = Math.round(pos[i * 3 + q]! * 32767); m[i * 4 + q] = Math.round(nrm[i * 3 + q]! * 127); c[i * 4 + q] = Math.round(col[i * 3 + q]! * 255); }
    w[i * 4] = 255;
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new InterleavedBufferAttribute(new InterleavedBuffer(p, 4), 3, 0, true));
  g.setAttribute('normal', new InterleavedBufferAttribute(new InterleavedBuffer(m, 4), 3, 0, true));
  g.setAttribute('color', new BufferAttribute(c, 4, true));
  g.setAttribute('skinIndex', new BufferAttribute(j, 4));
  g.setAttribute('skinWeight', new BufferAttribute(w, 4, true));
  g.setIndex(new BufferAttribute(Uint16Array.from(idx), 1));
  g.name = name;
  return g;
}

/** `mesh` stands still in one bone: the skinning of the people's program with nothing to move. */
export function stillSkeleton(mesh: SkinnedMesh, into: Group): void {
  const bone = new Bone();
  into.add(bone, mesh);
  mesh.bind(new Skeleton(new Array<Bone>(RIG.bones).fill(bone), Array.from({ length: RIG.bones }, () => new Matrix4())), new Matrix4());
}

const _y = new Vector3(); const _x = new Vector3(); const _z = new Vector3(); const _m = new Matrix4(); const _q = new Quaternion();

export class Broom {
  readonly object = new Group();
  readonly mesh: SkinnedMesh;
  private disposed = false;

  constructor(material: Material) {
    shared ??= build();
    users++;
    const mesh = new SkinnedMesh(shared, material);
    mesh.name = 'ewa:broom';
    mesh.userData = { sharp: 0, ewaActor: 'broom' };
    mesh.receiveShadow = true; mesh.castShadow = false;
    mesh.layers.enable(LAYERS.dynamicShadow);
    mesh.boundingSphere = new Sphere(new Vector3(0, -BROOM_M / 2 / S, 0), BROOM_M / S);
    this.object.name = 'ewa:broom';
    this.object.scale.setScalar(S);
    stillSkeleton(mesh, this.object);
    this.object.visible = false;
    this.mesh = mesh;
  }

  /**
   * The pole through `upper` and `lower` (world), the brush end on the ground at `groundY` when the line gets there within the pole's length;
   * `across` (rad) turns the flat of the brush about the pole. Zero allocation.
   */
  hold(upper: Vector3, lower: Vector3, groundY: number, across: number): void {
    _y.subVectors(upper, lower);
    const l = _y.length();
    if (l < 1e-3) _y.set(0, 1, 0); else _y.divideScalar(l);
    // steeper than the wrists have it when they are far apart, so the brush stays on the floor
    const flat = Math.hypot(_y.x, _y.z);
    if (_y.y < STEEP && flat > 1e-4) { const k = Math.sqrt(1 - STEEP * STEEP) / flat; _y.set(_y.x * k, STEEP, _y.z * k); }
    const s = (lower.y - groundY) / _y.y;                          // from the lower hand down to the floor, along the pole
    const down = Math.min(BROOM_M - 0.2, Math.max(0.3, s));
    this.object.position.copy(lower).addScaledVector(_y, BROOM_M - down);
    _x.set(Math.cos(across), 0, -Math.sin(across)); _z.crossVectors(_x, _y).normalize(); _x.crossVectors(_y, _z);
    this.object.quaternion.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
  }

  /** Carried: the pole from the hand at `grip` up over the shoulder, against the way `yaw` they walk. */
  carry(grip: Vector3, yaw: number): void {
    _y.set(-Math.sin(yaw) * 0.5, -0.82, -Math.cos(yaw) * 0.5).normalize();      // the brush behind and up: the pole's own top points down before them
    _x.set(Math.cos(yaw), 0, -Math.sin(yaw)); _z.crossVectors(_x, _y).normalize(); _x.crossVectors(_y, _z);
    _q.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
    this.object.quaternion.copy(_q);
    this.object.position.copy(grip).addScaledVector(_y, 0.34);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.object.removeFromParent();
    this.mesh.skeleton.dispose();
    if (--users === 0) { shared?.dispose(); shared = null; }
  }
}
