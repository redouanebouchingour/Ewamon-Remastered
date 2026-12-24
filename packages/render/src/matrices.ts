/**
 * World matrices only where something can have moved (frame rate, 2026-12-24; IMPLEMENTATION-NOTES "A frame on a laptop").
 * three recomputes the matrix of every object in the scene before every render call of the scene: the picture, the actors' shadow map
 * and, when due, the static one. A zone is a thousand objects that never move, and hundreds more wait hidden for a move.
 *
 * - `stillRoot`: a zone's root. Its tree is walked when something under it moved (`touch`), when a child joined it, and once
 *   in `STILL_REFRESH` walks as the net under whoever moves a thing and does not say so. A child that was put somewhere
 *   and shown (a trophy, a trace of a fire) is walked in the frame it shows.
 * - `hiddenRoot`: a tree that is not walked while it is invisible. Its objects update themselves (`matrixAutoUpdate`), so the
 *   first walk after it shows is a whole one.
 */
import { Object3D } from 'three/webgpu';

/** A tree of this many children is worth a look at its own visibility. */
const HIDDEN_MIN = 6;

/** The walks after which a still tree is walked anyway (about half a second at 60 frames, as the static shadow map's age). */
export const STILL_REFRESH = 30;

const base = Object3D.prototype.updateMatrixWorld;

/** Holds `root`'s tree still; the returned function says that something under it moved. A forced call (`true`) walks it as always. */
export function stillRoot(root: Object3D): () => void {
  let moved = true;
  let age = 0;
  const touch = (): void => { moved = true; };
  root.addEventListener('childadded', touch);
  root.addEventListener('childremoved', touch);
  const shown: boolean[] = [];
  root.updateMatrixWorld = function updateMatrixWorld(force?: boolean): void {
    const c = this.children;
    if (force !== true && !moved && ++age < STILL_REFRESH) {
      for (let i = 0; i < c.length; i++) {
        const v = c[i]!.visible;
        if (v && shown[i] !== true) c[i]!.updateMatrixWorld();
        shown[i] = v;
      }
      return;
    }
    moved = false;
    age = 0;
    for (let i = 0; i < c.length; i++) shown[i] = c[i]!.visible;
    base.call(this, force);
  };
  return touch;
}

/** Leaves `o`'s tree alone while `o` is invisible. */
export function hiddenRoot<T extends Object3D>(o: T): T {
  o.updateMatrixWorld = function updateMatrixWorld(force?: boolean): void {
    if (!this.visible && force !== true) return;
    base.call(this, force);
  };
  return o;
}

/** `hiddenRoot` for what waits hidden under the scene's groups at boot: the signature moves, the cinema's props, the bosses' sets. */
export function hideWaiting(scene: Object3D): number {
  let n = 0;
  for (const g of scene.children) {
    for (const o of [g, ...g.children]) if (!o.visible && o.children.length >= HIDDEN_MIN) { hiddenRoot(o); n++; }
  }
  return n;
}
