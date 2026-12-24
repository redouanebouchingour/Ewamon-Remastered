/**
 * Foliage in two steps (frame rate, 2026-12-24; IMPLEMENTATION-NOTES "A frame on a laptop"). A meadow or a wood is ten and
 * more layers of alpha-tested cards, and the full surface graph (1,300 lines of shader) ran on every one of them: on the Mire
 * Route that was most of an 80 ms frame. Each card material now has a twin that only writes depth: the leaf's outline, the
 * wind and the fade before the camera, nothing else. The scene pass draws all twins first (`installDepthTwins`), so by the
 * time anything is shaded the nearest leaf of every pixel is known: the leaves behind it, and the ground and walls behind
 * those, are turned away by the depth test before their shader runs.
 *
 * The twin's depth lies a hair behind the card's (`polygonOffset`): two programs need not agree on the last bit of a
 * position, and a card must never lose to its own twin. The card still tests and writes for itself, so a frame whose twins are not
 * compiled yet is the frame as it was.
 */
import { NodeMaterial } from 'three/webgpu';
import type { Camera, Material, Node, Object3D, WebGPURenderer } from 'three/webgpu';
import { mrt, vec2, vec3, vec4 } from 'three/tsl';

const TWINS = new WeakMap<Material, NodeMaterial>();
/** The render objects' pass name (`Renderer._renderObjects`' `passId`). */
export const DEPTH_TWIN_PASS = 'ewaDepth';

/** Gives `m` its depth twin: it keeps the fragments `keep` keeps and moves as `m` does. */
export function addDepthTwin(m: Material, keep: Node<'bool'>): void {
  const src = m as NodeMaterial;
  const t = new NodeMaterial();
  t.name = 'ewa:depth';
  t.lights = false;
  t.fog = false;
  t.colorWrite = false;
  t.side = src.side;
  t.polygonOffset = true;
  t.polygonOffsetFactor = 1;
  t.polygonOffsetUnits = 2;
  t.colorNode = vec4(0, 0, 0, 1);
  t.maskNode = keep;
  t.positionNode = src.positionNode;
  // nothing is written, and above all no velocity: its node remembers where the object was, once a frame, for the card itself
  t.mrtNode = mrt({ output: vec4(0, 0, 0, 1), normal: vec3(0, 0, 0), velocity: vec2(0, 0), mask: vec2(0, 0) });
  TWINS.set(m, t);
  m.addEventListener('dispose', () => { TWINS.delete(m); t.dispose(); });
}

export function depthTwinOf(m: Material): NodeMaterial | null { return TWINS.get(m) ?? null; }

interface RenderItem { readonly object: Object3D; readonly geometry: unknown; readonly material: Material; readonly group: unknown; readonly clippingContext: unknown }
type RenderObjects = (this: RendererLike, list: readonly RenderItem[], camera: Camera, scene: Object3D & { overrideMaterial?: Material | null }, lightsNode: unknown, passId?: string | null) => void;
interface RendererLike {
  _renderObjects: RenderObjects;
  _currentRenderObjectFunction(object: Object3D, scene: Object3D, camera: Camera, geometry: unknown, material: Material, group: unknown, lightsNode: unknown, clippingContext: unknown, passId: string | null): void;
}

/**
 * The scene camera's opaque lists draw their depth twins first. The same function serves three's `compileAsync`, so a unit
 * compiled ahead brings its twin's pipeline with it. `on`: read per list (the budget probe's and the comparisons' switch).
 */
export function installDepthTwins(gpu: WebGPURenderer, camera: Camera, on: () => boolean): void {
  const r = gpu as unknown as RendererLike;
  if (typeof r._renderObjects !== 'function') return;
  const base = r._renderObjects;
  r._renderObjects = function renderObjects(list, cam, scene, lightsNode, passId = null) {
    if (cam === camera && passId === null && (scene.overrideMaterial ?? null) === null && on()) {
      for (let i = 0; i < list.length; i++) {
        const it = list[i]!;
        const twin = TWINS.get(it.material);
        if (twin !== undefined) this._currentRenderObjectFunction(it.object, scene, cam, it.geometry, twin, it.group, lightsNode, it.clippingContext, DEPTH_TWIN_PASS);
      }
    }
    base.call(this, list, cam, scene, lightsNode, passId);
  };
}
