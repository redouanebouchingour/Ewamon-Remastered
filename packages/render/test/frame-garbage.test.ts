/**
 * Per-frame garbage (render IMPLEMENTATION-NOTES "Per-frame garbage", 2026-12-10). Three workarounds around three 0.186
 * internals, each held here against three's own code so that it provably changes no key (hence no node build, program,
 * pipeline or pixel):
 * - the shadow pass's alpha twin (`lighting/sunShadow.ts`): alpha-tested casters draw with a second override material,
 *   so neither override's `alphaTest` crosses 0 (each crossing bumped `version` and re-keyed every following caster);
 * - the forced lights key memo (`lighting/layout.ts`): `getCacheKey(true)` once per render call without walking the
 *   lights subtree again while the lights are unchanged;
 * - `renderObjectKeys.ts`: `RenderObject.getDynamicCacheKey` without `hash(...)` rest arrays.
 * three's source (`three/src/...`) is imported where its private methods are the reference.
 */
import { describe, expect, it } from 'vitest';
import {
  DirectionalLight, DoubleSide, LightsNode, Mesh, MeshStandardNodeMaterial, PlaneGeometry, PointLight, Renderer, Scene, SpotLight,
} from 'three/webgpu';
import type { Light, Material, NodeMaterial, Object3D } from 'three/webgpu';
import { float, positionLocal, uv, vec4 } from 'three/tsl';
import { SunShadowNode, createAlphaShadowTwin } from '../src/lighting/sunShadow.js';
import type { LayoutLightsNode } from '../src/lighting/layout.js';
import { PlainLightsNode } from '../src/lighting/layout.js';
import { createLightingLayout } from '../src/lighting/rig.js';
import { DYNAMIC_KEY_REVISION, dynamicCacheKey, installDynamicCacheKey } from '../src/renderObjectKeys.js';

/** three's own `RenderObject` (not exported from `three/webgpu`): the reference for the key methods. */
async function threeRenderObject(): Promise<{ prototype: { getMaterialCacheKey(this: unknown): number; getDynamicCacheKey(this: unknown): number } }> {
  const spec: string = 'three/src/renderers/common/RenderObject.js';
  return (await import(/* @vite-ignore */ spec)).default;
}

// ---- the shadow pass's alpha twin --------------------------------------------------------------------------

type Draw = { object: Mesh; material: NodeMaterial };

/**
 * A stand-in for the WebGPU renderer around three's real `Renderer.renderObject` / `_getShadowNodes`. `shadowNodes` is
 * the renderer's per-material shadow-node cache (one per renderer: both paths of a comparison must share it).
 */
function fakeRenderer(onDraw: (d: Draw) => void, shadowNodes: WeakMap<object, unknown>) {
  const proto = Renderer.prototype as unknown as Record<string, (...a: unknown[]) => unknown>;
  let fn: ((...a: unknown[]) => void) | null = null;
  const three = {
    _currentSourceMaterial: null,
    _cacheShadowNodes: shadowNodes,
    shadowMap: { type: 1, transmitted: false },
    _getShadowNodes: proto._getShadowNodes!,
    _handleObjectFunction: (object: Mesh, material: NodeMaterial) => onDraw({ object, material }),
  };
  const renderObject = (...a: unknown[]): void => { proto.renderObject!.apply(three, a); };
  // three's shadow render-object function (`ShadowBaseNode` `_getShadowRenderObjectFunction`), minus velocity
  const shadowFn = (object: Mesh, scene: Object3D, camera: unknown, geometry: unknown, material: Material, group: unknown, lightsNode: unknown, cc: unknown, passId: unknown): void => {
    if (object.castShadow === true) renderObject(object, scene, camera, geometry, material, group, lightsNode, cc, passId);
  };
  return {
    renderObject,
    shadowFn,
    renderer: {
      getRenderObjectFunction: () => fn,
      setRenderObjectFunction: (f: ((...a: unknown[]) => void) | null) => { fn = f; },
      /** `renderer.render(scene)` of the shadow pass: the render list in its sorted order through the current function */
      render(scene: Object3D & { casters?: Mesh[] }) {
        for (const o of scene.casters ?? []) (fn ?? renderObject)(o, scene, null, o.geometry, o.material, null, null, null, null);
      },
    },
  };
}

/** three's `RenderObject.getMaterialCacheKey` for a draw (the part of a render object's key the override decides). */
function materialKey(RO: Awaited<ReturnType<typeof threeRenderObject>>, d: Draw): number {
  return RO.prototype.getMaterialCacheKey.call({
    object: d.object, material: d.material, renderer: { backend: { isWebGPUBackend: true } },
    clippingContextCacheKey: '', getGeometryCacheKey: () => 'g', context: { id: 1 },
  });
}

/** Casters as the actor and static maps see them: solids and alpha-tested cards interleaved (no renderOrder banding). */
function casters(): Mesh[] {
  const geo = new PlaneGeometry(1, 1);
  const solid = new MeshStandardNodeMaterial();
  const solidTwoSided = new MeshStandardNodeMaterial(); solidTwoSided.side = DoubleSide;
  const card = new MeshStandardNodeMaterial();
  const a = vec4(1, 1, 1, uv().x);
  card.colorNode = a; card.alphaTest = 0.5; card.maskShadowNode = a.a.greaterThan(0.5); card.side = DoubleSide;
  const windy = new MeshStandardNodeMaterial();
  windy.alphaTest = 0.5; windy.colorNode = vec4(0.2, 0.6, 0.2, 1); windy.positionNode = positionLocal.add(float(0.1));
  const overlay = new MeshStandardNodeMaterial(); overlay.alphaTest = 0.004; overlay.transparent = true;
  const mats = [solid, card, solidTwoSided, windy, solid, overlay, card, solid];
  return mats.map((m, i) => { const o = new Mesh(geo, m); o.castShadow = true; o.name = `caster${i}`; return o; });
}

describe('the shadow pass\'s alpha twin (sunShadow.ts)', () => {
  it('is built as three builds its override: same properties, same order, the same default colour node', () => {
    const node = new SunShadowNode(new DirectionalLight());
    const base = (node as unknown as { actorNode: { getShadowMaterial(): NodeMaterial } }).actorNode.getShadowMaterial();
    const twin = createAlphaShadowTwin(base);
    expect(twin).not.toBe(base);
    expect(Object.keys(twin)).toEqual(Object.keys(base));
    for (const k of Object.keys(base)) if (k !== 'uuid') expect((twin as unknown as Record<string, unknown>)[k], k).toEqual((base as unknown as Record<string, unknown>)[k]);
    expect(twin.colorNode).toBe(base.colorNode);
    expect(twin.customProgramCacheKey()).toBe(base.customProgramCacheKey());
    node.dispose();
  });

  it('every caster draws with the material key three\'s single override gave it; the overrides never re-key again', async () => {
    const RO = await threeRenderObject();
    const sun = new DirectionalLight();
    const node = new SunShadowNode(sun);
    for (const which of ['actorNode', 'staticNode'] as const) {
      const map = (node as unknown as Record<string, { getShadowMaterial(): NodeMaterial; renderShadow(f: unknown): void; shadowMap: unknown }>)[which]!;
      map.shadowMap = { setSize: () => undefined, dispose: () => undefined };
      const base = map.getShadowMaterial();
      const list = casters();
      const shadowNodes = new WeakMap<object, unknown>();
      // stock: three's override alone, the render list in order (what the pass did before)
      const stockKeys = new Map<Mesh, number>();
      const stockScene = new Scene() as Scene & { casters?: Mesh[] };
      stockScene.overrideMaterial = base;
      const stock = fakeRenderer((d) => stockKeys.set(d.object, materialKey(RO, d)), shadowNodes);
      const v0 = base.version;
      for (let f = 0; f < 3; f++) for (const o of list) stock.shadowFn(o, stockScene, null, o.geometry, o.material as Material, null, null, null, null);
      expect(base.version - v0).toBeGreaterThanOrEqual(6);          // the cause: ≥ 2 flips a frame, every caster re-keyed
      // with the twin: the map's own renderShadow wraps three's shadow function
      const keys = new Map<Mesh, number>(); const used = new Map<Mesh, Material>();
      const fake = fakeRenderer((d) => { keys.set(d.object, materialKey(RO, d)); used.set(d.object, d.material); }, shadowNodes);
      const scene = new Scene() as Scene & { casters?: Mesh[] };
      scene.casters = list;
      const frame = { renderer: fake.renderer, scene, camera: null };
      const versions: number[][] = [];
      for (let f = 0; f < 4; f++) {
        scene.overrideMaterial = base;                              // ShadowNode.updateShadow sets it before renderShadow
        fake.renderer.setRenderObjectFunction(fake.shadowFn as never);
        map.renderShadow(frame);
        expect(fake.renderer.getRenderObjectFunction()).toBe(fake.shadowFn);   // restored
        expect(scene.overrideMaterial).toBe(base);
        const twin = used.get(list[1]!)!;
        versions.push([base.version, twin.version]);
      }
      for (const o of list) expect(keys.get(o), `${which} ${o.name}`).toBe(stockKeys.get(o));
      for (const o of list) expect(used.get(o) === base, o.name).toBe((o.material as Material).alphaTest === 0);
      expect(versions[1]).toEqual(versions[0]);                     // no bump after the first frame: no caster re-keys
      expect(versions[3]).toEqual(versions[0]);
    }
    node.dispose();
  });

  it('the static map still skips the dynamic layer; the twin is released with the map', () => {
    const node = new SunShadowNode(new DirectionalLight());
    const map = (node as unknown as { staticNode: { getShadowMaterial(): NodeMaterial; renderShadow(f: unknown): void; shadowMap: unknown; twinOf(b: Material): NodeMaterial } }).staticNode;
    map.shadowMap = { setSize: () => undefined, dispose: () => undefined };
    const drawn: string[] = [];
    const fake = fakeRenderer((d) => drawn.push(d.object.name), new WeakMap());
    const list = casters();
    list[1]!.layers.enable(25);                                     // LAYERS.dynamicShadow: an actor card
    const scene = new Scene() as Scene & { casters?: Mesh[] };
    scene.casters = list;
    scene.overrideMaterial = map.getShadowMaterial();
    fake.renderer.setRenderObjectFunction(fake.shadowFn as never);
    map.renderShadow({ renderer: fake.renderer, scene, camera: null });
    expect(drawn).toEqual(list.filter((_, i) => i !== 1).map((o) => o.name));
    const twin = map.twinOf(scene.overrideMaterial);
    let disposed = 0;
    twin.addEventListener('dispose', () => { disposed++; });
    node.dispose();
    expect(disposed).toBe(1);
  });
});

// ---- the forced lights key ---------------------------------------------------------------------------------

/** The layout key as it was computed before (an array, then FNV-1a): `customCacheKey` must give the same number. */
function referenceLayoutKey(lights: readonly Light[], isLocal: (l: Light) => boolean): number {
  const v: number[] = [0x45574131];
  for (const l of lights) {
    if (isLocal(l)) continue;
    const x = l as Light & { isSpotLight?: boolean; map?: { id: number } | null; colorNode?: { getCacheKey(): number } | null };
    v.push(l.id, l.castShadow ? 1 : 0);
    if (x.isSpotLight === true) v.push(x.map?.id ?? -1, x.colorNode ? x.colorNode.getCacheKey() : -1);
  }
  let h = 0x811c9dc5;
  for (const n of v) { h ^= n | 0; h = Math.imul(h, 0x01000193); h ^= (n / 4294967296) | 0; h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}

describe('the forced lights key (layout.ts)', () => {
  it('equals three\'s forced key through light-set changes, shadow toggles, loop updates and version bumps', async () => {
    const { PerspectiveCamera } = await import('three/webgpu');
    const { isLocalLight } = await import('../src/lighting/layout.js');
    const scene = new Scene();
    const node = createLightingLayout().getNode(scene) as LayoutLightsNode;
    const stock = (n: LightsNode): number => LightsNode.prototype.getCacheKey.call(n, true);
    const sun = new DirectionalLight(); sun.castShadow = true;
    const lamp = new PointLight(0xffcc88, 4, 8); lamp.position.set(1, 2, 0);
    const spot = new SpotLight(0xffffff, 3, 9); const shadowSpot = new SpotLight(); shadowSpot.castShadow = true;
    const camera = new PerspectiveCamera(); camera.position.set(0, 5, 10); camera.lookAt(0, 0, 0); camera.updateMatrixWorld(true);
    scene.add(sun, lamp, spot, spot.target, shadowSpot); scene.updateMatrixWorld(true);
    const sets: Light[][] = [[sun], [sun, lamp], [sun, lamp, spot], [sun, lamp, spot, shadowSpot], [lamp], []];
    for (const set of sets) {
      const before = (node as unknown as { _ewaLocalLights: unknown[] })._ewaLocalLights;
      node.setLights(set);
      expect((node as unknown as { _ewaLocalLights: unknown[] })._ewaLocalLights).toBe(before);   // refilled in place
      expect(node.local.count).toBe(set.filter(isLocalLight).length);
      expect(node.customCacheKey()).toBe(referenceLayoutKey(set, isLocalLight));
      for (let k = 0; k < 3; k++) expect(node.getCacheKey(true)).toBe(stock(node));
      node.local.update({ camera } as never);                        // uniform values move, the key does not
      expect(node.getCacheKey(true)).toBe(stock(node));
    }
    node.setLights([sun, lamp]);
    const k0 = node.getCacheKey(true);
    sun.castShadow = false;                                          // a light key change without a new set
    expect(node.getCacheKey(true)).toBe(stock(node));
    expect(node.getCacheKey(true)).not.toBe(k0);
    sun.castShadow = true;
    node.needsUpdate = true;                                         // version bump: recomputed by three's own path
    expect(node.getCacheKey(true)).toBe(stock(node));
    // the non-forced path is three's, untouched
    expect(node.getCacheKey()).toBe(LightsNode.prototype.getCacheKey.call(node));
  });

  it('the light-less root (quad and mesh renders) keys like three\'s LightsNode', () => {
    const layout = createLightingLayout();
    const none = layout.getNode(new Mesh());
    expect(none).toBeInstanceOf(PlainLightsNode);
    expect(layout.getNode(new Mesh())).toBe(none);
    const stockNode = new LightsNode();
    for (const set of [[], [new PointLight()], []] as Light[][]) {
      none.setLights(set); stockNode.setLights(set);
      expect(none.getCacheKey(true)).toBe(LightsNode.prototype.getCacheKey.call(none, true));
      expect(none.customCacheKey()).toBe(stockNode.customCacheKey());
    }
  });
});

// ---- RenderObject.getDynamicCacheKey ---------------------------------------------------------------------

describe('the allocation-free dynamic render-object key (renderObjectKeys.ts)', () => {
  it('returns three\'s RenderObject.getDynamicCacheKey for every branch', async () => {
    const RO = await threeRenderObject();
    const nodeKeys = [0, 1, 2 ** 31 + 5, 4294967296 * 2097150 + 12345, 7.5e15];
    let n = 0;
    for (const nk of nodeKeys) {
      for (const shadowPass of [false, true]) for (const array of [false, true]) for (const receive of [false, true]) {
        const ro = {
          material: { isShadowPassMaterial: shadowPass },
          camera: array ? { isArrayCamera: true, cameras: [1, 2, 3] } : { isArrayCamera: false },
          object: { receiveShadow: receive },
          scene: {}, lightsNode: {},
          renderer: { contextNode: { id: 17 + n, version: n % 3 } },
          _nodes: { getCacheKey: () => nk },
        };
        expect(dynamicCacheKey.call(ro), JSON.stringify({ nk, shadowPass, array, receive })).toBe(RO.prototype.getDynamicCacheKey.call(ro));
        n++;
      }
    }
    expect(n).toBe(40);
  });

  it('is installed per render object on three r186 only, through this renderer\'s RenderObjects', async () => {
    const { REVISION } = await import('three/webgpu');
    expect(REVISION).toBe(DYNAMIC_KEY_REVISION);   // a three upgrade: re-check RenderObject.getDynamicCacheKey, then bump
    const made: { getDynamicCacheKey(): number }[] = [];
    const objects = { createRenderObject: (...a: unknown[]) => { const ro = { args: a, getDynamicCacheKey: () => -1 }; made.push(ro); return ro; } };
    expect(installDynamicCacheKey({ _objects: objects } as never)).toBe(true);
    const ro = objects.createRenderObject(1, 2, 3);
    expect((ro as unknown as { args: unknown[] }).args).toEqual([1, 2, 3]);
    expect(ro.getDynamicCacheKey).toBe(dynamicCacheKey);
    expect(installDynamicCacheKey({ _objects: null } as never)).toBe(false);
  });
});
