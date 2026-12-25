/**
 * What moves on a town's landmark: a forge's hoist, a gate's gears, the sun over the capital (IMPLEMENTATION-NOTES "Four more towns
 * with a face"). Each is one mesh on the library's own materials, so it costs a draw per surface and no program, and it is posed by a
 * pure function of the page's clock, so whoever wants to ring with it asks the same function the same time.
 *
 * They hang under one group of the zone root whose matrices are written here: the root itself lies still (`matrices.ts`). None casts a
 * shadow: the sun's shadow map is kept from frame to frame and would hold their last pose.
 */
import { Group } from 'three/webgpu';
import type { Object3D } from 'three/webgpu';
import type { Parts } from './geo.js';

/** Where a mover is, in its landmark's frame (m, rad; turned about z, then x, then y). */
export interface Pose { x: number; y: number; z: number; rx: number; ry: number; rz: number }

export interface MoverSpec {
  readonly id: string;
  readonly parts: Parts;
  /** Writes the pose at `t` seconds into `out`. Pure. */
  readonly pose: (t: number, out: Pose) => void;
}

/** 0..1..0 over `period` seconds, resting `rest` of the period at each end. */
export function toAndFro(t: number, period: number, rest: number): number {
  const u = (((t / period) % 1) + 1) % 1; const run = 0.5 - rest;
  const s = u < rest ? 0 : u < 0.5 ? (u - rest) / run : u < 0.5 + rest ? 1 : 1 - (u - 0.5 - rest) / run;
  return s * s * (3 - 2 * s);
}

export class Movers {
  readonly root = new Group();
  private readonly list: { readonly object: Object3D; readonly pose: MoverSpec['pose'] }[] = [];
  private readonly p: Pose = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0 };

  constructor(x: number, y: number, z: number, yaw: number) {
    this.root.name = 'ewa:movers';
    this.root.position.set(x, y, z);
    this.root.rotation.y = yaw;
  }

  add(object: Object3D, pose: MoverSpec['pose']): void {
    object.rotation.order = 'YXZ';
    this.root.add(object);
    this.list.push({ object, pose });
    this.step(0);
  }

  /** Per frame, zero allocation: every mover to where it is at `tS` seconds. */
  step(tS: number): void {
    const p = this.p;
    for (let i = 0; i < this.list.length; i++) {
      const m = this.list[i]!;
      p.x = p.y = p.z = p.rx = p.ry = p.rz = 0;
      m.pose(tS, p);
      m.object.position.set(p.x, p.y, p.z);
      m.object.rotation.set(p.rx, p.ry, p.rz);
    }
    this.root.updateMatrixWorld();
  }
}
