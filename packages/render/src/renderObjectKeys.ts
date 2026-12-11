/**
 * Performance (2026-12-10, render IMPLEMENTATION-NOTES "Per-frame garbage"): an allocation-free
 * `RenderObject.getDynamicCacheKey` for this renderer's render objects.
 *
 * three 0.186 evaluates `renderObject.needsUpdate` for EVERY draw (`RenderObjects.get`), which calls
 * `getDynamicCacheKey()`, which calls the node utility `hash(...params)` two or three times — each a rest-parameter
 * array (0.5–0.9 MB/s of garbage measured at 100–260 draws a frame). `hash(...p)` is `cyrb53(p)` and so is
 * `hashArray(p)`: the replacement below is three's method line for line with the same numbers in reused arrays, so it
 * returns the identical key (`test/render-object-keys.test.ts` holds it against three's own source).
 *
 * Installed per render object (an own property set by a wrapper around this renderer's `RenderObjects.createRenderObject`),
 * not on three's prototype, and only on the three revision it was written against (`DYNAMIC_KEY_REVISION`): any other
 * revision keeps three's method, so an upgrade can only lose the saving, never change a key.
 */
import { NodeUtils, REVISION } from 'three/webgpu';
import type { WebGPURenderer } from 'three/webgpu';

/** The three revision `dynamicCacheKey` copies `RenderObject.getDynamicCacheKey` from. */
export const DYNAMIC_KEY_REVISION = '186';

/** What `getDynamicCacheKey` reads from a render object (three 0.186 `RenderObject`). */
export interface DynamicKeySource {
  readonly material: { readonly isShadowPassMaterial?: boolean };
  readonly camera: { readonly isArrayCamera?: boolean; readonly cameras?: readonly unknown[] };
  readonly object: { readonly receiveShadow?: boolean };
  readonly scene: unknown;
  readonly lightsNode: unknown;
  readonly renderer: { readonly contextNode: { readonly id: number; readonly version: number } };
  readonly _nodes: { getCacheKey(scene: unknown, lightsNode: unknown): number };
}

const _pair = [0, 0];
const _triple = [0, 0, 0];

/** three 0.186 `RenderObject.getDynamicCacheKey`, with `hash(a, b[, c])` as `hashArray` over reused arrays. */
export function dynamicCacheKey(this: DynamicKeySource): number {
  let cacheKey = 0;
  // `Nodes.getCacheKey()` returns an environment cache key which is not relevant inside a shadow pass (three's comment)
  if (this.material.isShadowPassMaterial !== true) cacheKey = this._nodes.getCacheKey(this.scene, this.lightsNode);
  if (this.camera.isArrayCamera) {
    _pair[0] = cacheKey; _pair[1] = this.camera.cameras!.length;
    cacheKey = NodeUtils.hashArray(_pair);
  }
  if (this.object.receiveShadow) {
    _pair[0] = cacheKey; _pair[1] = 1;
    cacheKey = NodeUtils.hashArray(_pair);
  }
  const ctx = this.renderer.contextNode;
  _triple[0] = cacheKey; _triple[1] = ctx.id; _triple[2] = ctx.version;
  return NodeUtils.hashArray(_triple);
}

type CreateRenderObject = (...args: unknown[]) => { getDynamicCacheKey(): number };

/**
 * Wraps `gpu._objects.createRenderObject` so every render object it creates from now on uses `dynamicCacheKey`.
 * Returns false (and changes nothing) on another three revision or when the internals are not where 0.186 has them.
 */
export function installDynamicCacheKey(gpu: WebGPURenderer): boolean {
  if (REVISION !== DYNAMIC_KEY_REVISION) return false;
  const objects = (gpu as unknown as { _objects?: { createRenderObject?: CreateRenderObject } | null })._objects;
  const create = objects?.createRenderObject;
  if (!objects || typeof create !== 'function') return false;
  objects.createRenderObject = function (this: unknown, ...args: unknown[]) {
    const ro = create.apply(this, args);
    ro.getDynamicCacheKey = dynamicCacheKey as unknown as () => number;
    return ro;
  };
  return true;
}
