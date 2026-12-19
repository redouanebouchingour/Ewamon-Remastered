/**
 * Shadow variants compiled ahead (smoothness round, wave 2; render IMPLEMENTATION-NOTES "Shadow variants compiled
 * ahead"). The renderer compiles each unit's shadow-pass variants through three's own `Renderer.renderObject`, with a
 * compile-only override in `scene.overrideMaterial`, and swaps that override (in the per-caster state three just gave
 * it) for a frozen copy (`freezeShadowOverride`) before three queues the work item. The stand-in only helps when its
 * render object's key is the one the real shadow draw computes (then three finds the node build and the pipeline in its
 * caches); held here against three's own `RenderObject` key methods, caster by caster, pass by pass, for both maps.
 */
import { describe, expect, it } from 'vitest';
import { DirectionalLight, DoubleSide, Mesh, MeshStandardNodeMaterial, NodeMaterial, PlaneGeometry, Renderer, Scene } from 'three/webgpu';
import type { Material, Object3D } from 'three/webgpu';
import { float, positionLocal, uv, vec4 } from 'three/tsl';
import type { MapShadowNode } from '../src/lighting/sunShadow.js';
import { SunShadowNode, freezeShadowOverride } from '../src/lighting/sunShadow.js';

type KeyMethods = { getMaterialCacheKey(this: unknown): number; getDynamicCacheKey(this: unknown): number };
/** three's own `RenderObject` (not exported from `three/webgpu`): the reference for the key methods. */
async function threeRenderObject(): Promise<{ prototype: KeyMethods }> {
  const spec: string = 'three/src/renderers/common/RenderObject.js';
  return (await import(/* @vite-ignore */ spec)).default;
}

/** three's key of a render object for `object` drawn with `material` (both key halves; geometry and context fixed). */
function roKey(RO: { prototype: KeyMethods }, object: Object3D, material: Material): string {
  const ro = {
    object, material, renderer: { backend: { isWebGPUBackend: true }, contextNode: { id: 7, version: 0 } },
    clippingContextCacheKey: '', getGeometryCacheKey: () => 'g', context: { id: 1 }, camera: {}, scene: null, lightsNode: null,
    _nodes: { getCacheKey: () => { throw new Error('a shadow-pass material never reads the lights key'); } },
  };
  return `${RO.prototype.getMaterialCacheKey.call(ro)}:${RO.prototype.getDynamicCacheKey.call(ro)}`;
}

/** Casters as the maps see them: solids, alpha-tested cards, two-sided, wind (positionNode), transparent, a double pass. */
function casters(): Mesh[] {
  const geo = new PlaneGeometry(1, 1);
  const solid = new MeshStandardNodeMaterial();
  solid.maskShadowNode = float(1).greaterThan(0);                 // the library's solids carry a constant mask
  const solidTwoSided = new MeshStandardNodeMaterial(); solidTwoSided.side = DoubleSide;
  const card = new MeshStandardNodeMaterial();
  const a = vec4(1, 1, 1, uv().x);
  card.colorNode = a; card.alphaTest = 0.5; card.maskShadowNode = a.a.greaterThan(0.5); card.side = DoubleSide; card.shadowSide = DoubleSide;
  const windy = new MeshStandardNodeMaterial();
  windy.alphaTest = 0.5; windy.colorNode = vec4(0.2, 0.6, 0.2, 1); windy.positionNode = positionLocal.add(float(0.1));
  const overlay = new MeshStandardNodeMaterial(); overlay.alphaTest = 0.004; overlay.transparent = true;
  const glass = new MeshStandardNodeMaterial(); glass.transparent = true; glass.side = DoubleSide;   // three draws it in two passes
  const mats = [solid, card, solidTwoSided, windy, solid, overlay, glass, card, solid];
  return mats.map((m, i) => {
    const o = new Mesh(geo, m);
    o.castShadow = true; o.receiveShadow = i % 2 === 0; o.name = `caster${i}`;
    return o;
  });
}

interface Fake {
  readonly renderer: { getRenderObjectFunction(): unknown; setRenderObjectFunction(f: unknown): void; render(scene: Scene & { casters?: Mesh[] }): void };
  readonly renderObject: (...a: unknown[]) => void;
}

/** A stand-in for the WebGPU renderer around three's real `Renderer.renderObject` / `_getShadowNodes`. */
function fakeRenderer(onHandle: (object: Mesh, material: Material, passId: unknown) => void, shadowNodes: WeakMap<object, unknown>): Fake {
  const proto = Renderer.prototype as unknown as Record<string, (...a: unknown[]) => unknown>;
  let fn: ((...a: unknown[]) => void) | null = null;
  const three = {
    _currentSourceMaterial: null,
    _cacheShadowNodes: shadowNodes,
    shadowMap: { type: 1, transmitted: false },
    _getShadowNodes: proto._getShadowNodes!,
    _handleObjectFunction: (object: Mesh, material: Material, _s: unknown, _c: unknown, _l: unknown, _g: unknown, _cc: unknown, passId: unknown) => onHandle(object, material, passId),
  };
  const renderObject = (...a: unknown[]): void => { proto.renderObject!.apply(three, a); };
  return {
    renderObject,
    renderer: {
      getRenderObjectFunction: () => fn,
      setRenderObjectFunction: (f: unknown) => { fn = f as typeof fn; },
      render(scene) { for (const o of scene.casters ?? []) (fn ?? renderObject)(o, scene, null, o.geometry, o.material, null, null, null, null); },
    },
  };
}

describe('shadow-pass stand-ins (freezeShadowOverride)', () => {
  it('copies three\'s override exactly: same class, same own keys in the same order, same values', () => {
    const node = new SunShadowNode(new DirectionalLight());
    const base = (node.maps[1] as unknown as { getShadowMaterial(): NodeMaterial }).getShadowMaterial();
    // as three leaves it after a draw: the per-draw properties appended in `renderObject`'s order
    const caster = new MeshStandardNodeMaterial(); caster.alphaTest = 0.5; caster.side = DoubleSide;
    const live = base as unknown as Record<string, unknown>;
    base.alphaTest = caster.alphaTest; live.alphaMap = null; live.displacementMap = null; live.displacementScale = 1; live.displacementBias = 0;
    base.transparent = false; base.side = DoubleSide;
    const frozen = freezeShadowOverride(base)!;
    expect(frozen).toBeInstanceOf(NodeMaterial);
    expect(Object.getPrototypeOf(frozen)).toBe(NodeMaterial.prototype);
    expect(Object.keys(frozen)).toEqual(Object.keys(base));
    for (const k of Object.keys(base)) {
      if (k === 'uuid' || k === 'version' || k === 'userData' || k === '_listeners') continue;
      expect((frozen as unknown as Record<string, unknown>)[k], k).toBe(live[k]);
    }
    expect(frozen.alphaTest).toBe(0.5);
    expect(frozen.colorNode).toBe(base.colorNode);
    expect(frozen.customProgramCacheKey()).toBe(base.customProgramCacheKey());
    expect(freezeShadowOverride(new MeshStandardNodeMaterial())).toBeNull();   // only three's plain NodeMaterial override
    node.dispose();
  });

  it('every caster\'s stand-in has the key of its real shadow draw (both maps, every pass)', async () => {
    const RO = await threeRenderObject();
    const node = new SunShadowNode(new DirectionalLight());
    for (const map of node.maps) {
      (map as unknown as { shadowMap: unknown }).shadowMap = { setSize: () => undefined, dispose: () => undefined, texture: {} };
      const base = (map as unknown as { getShadowMaterial(): NodeMaterial }).getShadowMaterial();
      const list = casters();
      const shadowNodes = new WeakMap<object, unknown>();           // the renderer's one per-material shadow-node cache
      // the real pass: three's override (and the map's alpha twin) through the map's own renderShadow, twice
      const real = new Map<string, string>();
      const fake = fakeRenderer((o, m, passId) => real.set(`${o.name}/${String(passId)}`, roKey(RO, o, m)), shadowNodes);
      const scene = new Scene() as Scene & { casters?: Mesh[] };
      scene.casters = list;
      const shadowFn = (object: Mesh, ...rest: unknown[]): void => { if (object.castShadow) fake.renderObject(object, ...rest); };
      for (let f = 0; f < 2; f++) {
        scene.overrideMaterial = base;
        fake.renderer.setRenderObjectFunction(shadowFn);
        map.renderShadow({ renderer: fake.renderer, scene, camera: null } as never);
      }
      // the compile: the compile-only override in the scene, each caster through three's renderObject, frozen at hand-off
      const t = map.compileTarget(4)!;
      expect(t.override).not.toBe(base);
      const frozen = new Map<string, string>();
      const compile = fakeRenderer((o, m, passId) => {
        expect(m).toBe(t.override);
        const f = freezeShadowOverride(m)!;
        frozen.set(`${o.name}/${String(passId)}`, roKey(RO, o, f));
      }, shadowNodes);
      const cs = new Scene();
      cs.overrideMaterial = t.override;
      for (const o of list) compile.renderObject(o, cs, null, o.geometry, o.material, null, null, null, null);
      expect([...frozen.keys()].sort()).toEqual([...real.keys()].sort());
      expect(frozen.size).toBe(list.length + 1);                      // the transparent two-sided caster: a back and a front pass
      for (const [k, v] of real) expect(frozen.get(k), k).toBe(v);
      // a different caster state gives a different key (the comparison above is not vacuous)
      expect(new Set(real.values()).size).toBeGreaterThan(3);
    }
    node.dispose();
  });

  it('castsFrom: three\'s castShadow test, and the static map leaves the dynamic layer to the actor map', () => {
    const node = new SunShadowNode(new DirectionalLight());
    const [stat, actor] = node.maps as readonly [MapShadowNode, MapShadowNode];
    expect(stat.isStatic).toBe(true);
    expect(actor.isStatic).toBe(false);
    const m = new Mesh(new PlaneGeometry(1, 1), new MeshStandardNodeMaterial());
    expect(stat.castsFrom(m, false)).toBe(false);
    m.receiveShadow = true;
    expect(stat.castsFrom(m, false)).toBe(false);
    expect(stat.castsFrom(m, true)).toBe(true);                       // VSM: receivers render into the map too
    m.castShadow = true;
    expect(stat.castsFrom(m, false)).toBe(true);
    expect(actor.castsFrom(m, false)).toBe(true);
    m.layers.enable(25);                                              // LAYERS.dynamicShadow
    expect(stat.castsFrom(m, false)).toBe(false);
    expect(actor.castsFrom(m, false)).toBe(true);
    expect(stat.compileTarget(3)).toBeNull();                         // no render target before three set the map up
    node.dispose();
  });

  it('the compile override is released with its map', () => {
    const node = new SunShadowNode(new DirectionalLight());
    const map = node.maps[0];
    (map as unknown as { shadowMap: unknown }).shadowMap = { setSize: () => undefined, dispose: () => undefined, texture: {} };
    const t = map.compileTarget(4)!;
    expect(t.depth).toBe(4);
    expect(map.compileTarget(9)!.override).toBe(t.override);          // one per map
    let disposed = 0;
    t.override.addEventListener('dispose', () => { disposed++; });
    node.dispose();
    expect(disposed).toBe(1);
  });
});
