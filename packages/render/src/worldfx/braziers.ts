/**
 * World effects: fire in the bowls (IMPLEMENTATION-NOTES "Fire in the bowls"). A brazier was a bowl with a pale disc in it, by day and by night. The bowl
 * holds coals now (`zone/generators/props.ts`), and over the nearest few of them this keeps flames going, with the campfires' own particles: no
 * mesh, no light, no program. Whoever builds a bowl notes it on its object: `userData.ewaFires`, a list of (x, y, z) in that object's frame; a
 * hall nobody stands in is hidden, and so is its fire.
 */
import { Vector3 } from 'three/webgpu';
import type { Object3D } from 'three/webgpu';
import { WORLD_BURSTS, type WorldParticles } from './particles.js';

export const BRAZIERS = Object.freeze({
  /** flames this often (ms), over this many bowls at most, no farther from the camera's focus than this (m) */
  everyMs: 130, most: 6, nearM: 26,
  /** a spark out of one bowl in so many turns */
  sparkOneIn: 9,
});

interface Bowl { readonly of: Object3D; readonly x: number; readonly y: number; readonly z: number; d: number }

const shown = (o: Object3D | null): boolean => { for (let p = o; p !== null; p = p.parent) if (!p.visible) return false; return true; };

export class Braziers {
  private bowls: Bowl[] = [];
  private left = 0;
  private turn = 0;

  constructor(private readonly particles: WorldParticles) {}

  get count(): number { return this.bowls.length; }

  onZone(root: Object3D | null): void {
    this.bowls = [];
    const v = new Vector3();
    root?.traverse((o) => {
      const fires = o.userData['ewaFires'] as readonly (readonly [number, number, number])[] | undefined;
      if (fires === undefined) return;
      o.updateWorldMatrix(true, false);
      for (const f of fires) { v.set(f[0], f[1], f[2]).applyMatrix4(o.matrixWorld); this.bowls.push({ of: o, x: v.x, y: v.y, z: v.z, d: 0 }); }
    });
  }

  /** Per frame; between two turns it costs a subtraction. `calm`: no sparks. */
  update(dtMs: number, focus: { readonly x: number; readonly z: number }, calm = false): void {
    if (this.bowls.length === 0 || (this.left -= dtMs) > 0) return;
    this.left = BRAZIERS.everyMs; this.turn++;
    const near: Bowl[] = [];
    for (const b of this.bowls) { b.d = Math.hypot(b.x - focus.x, b.z - focus.z); if (b.d < BRAZIERS.nearM && shown(b.of)) near.push(b); }
    near.sort((a, b) => a.d - b.d);
    for (let i = 0; i < Math.min(near.length, BRAZIERS.most); i++) {
      const b = near[i]!;
      this.particles.emit(WORLD_BURSTS.campFlame, b.x, b.y, b.z, 0, 0, 1);
      if (!calm && (this.turn + i * 4) % BRAZIERS.sparkOneIn === 0) this.particles.emit(WORLD_BURSTS.ember, b.x, b.y + 0.3, b.z, 0, 0, 0.5);
    }
  }
}
