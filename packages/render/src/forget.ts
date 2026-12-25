/**
 * three keeps what it made to draw a mesh (its render objects, the programs they hold) in a strong set until the mesh or its material fires
 * `dispose`. Meshes have no `dispose()` of their own, and freeing the geometry does not do it: a mesh that goes while its material stays has
 * to be told goodbye, or it is kept for the rest of the session. Call this for everything that is built and taken away again while the game runs.
 */
import type { Material, Object3D } from 'three/webgpu';

/** `but`: what says it by itself. */
export function forget(root: Object3D, but?: (o: Object3D) => boolean): void {
  root.traverse((o) => {
    if (but?.(o) === true) return;
    const x = o as { readonly isMesh?: boolean; readonly isSprite?: boolean; readonly isPoints?: boolean; readonly isLine?: boolean };
    if (x.isMesh === true || x.isSprite === true || x.isPoints === true || x.isLine === true) o.dispatchEvent({ type: 'dispose' } as never);
  });
}

/** Disposes `m` with the first of `owners` that goes, or when the returned function is called; `gone` hears it once. No owner holds on to it after that. */
export function diesWith(m: Material, owners: readonly (Object3D | Material | null)[], gone: () => void): () => void {
  let live = true;
  const release = (): void => {
    if (!live) return;
    live = false;
    for (const o of owners) (o as Material | null)?.removeEventListener('dispose', release);
    m.dispose();
    gone();
  };
  for (const o of owners) (o as Material | null)?.addEventListener('dispose', release);
  return release;
}
