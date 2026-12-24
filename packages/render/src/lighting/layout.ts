/**
 * The fixed light layout (handover; SPEC §10.3.2 as amended 2026-10-06, render IMPLEMENTATION-NOTES "Handover: fixed
 * light layout"). Installed as the renderer's `lighting` at §10.1.2 step 4.
 *
 * three 0.186's stock `LightsNode` emits one light node per scene light and puts every light's `id` into the cache key
 * of every lit render object, so each zone's own lights made every lit object a new node build (and, with a different
 * count or kind mix, new programs). `LayoutLightsNode` instead:
 * - loops over every non-shadow `PointLight` / `SpotLight` (no `map`, no `colorNode`) in ONE uniform array of
 *   `LOCAL_LIGHT_VEC4` vec4 per light, bounded by a uniform count (`LocalLightsNode`): the zone's lamps, windows,
 *   braziers and crystals change uniform values, never a program or a cache key;
 * - keeps the stock per-light path for everything else (the sun with its CSM, the hemisphere fill), persistent
 *   objects whose ids never change. Since 2026-10-25 no punctual light casts a shadow map, so the arena beacons are
 *   looped too.
 *
 * One uniform buffer for all local lights: three's addon `DynamicLighting` keeps 3–4 arrays per light type (one
 * uniform buffer each), which took the lit fragment stages over WebGPU's 12-uniform-buffer limit (measured: 13).
 *
 * Shading is the stock spot/point math (`SpotLightNode` / `PointLightNode` in three 0.186): `getDistanceAttenuation`
 * on the view-space distance, and for a spot `smoothstep(cos(angle), cos(angle · (1 − penumbra)), dot(L, axis))`; a
 * point light is a spot whose cone factor is exactly 1 (cone cosines −2 / −1).
 *
 * Performance addition (2026-10-25): each render call packs only the lights that can reach a visible fragment — lit
 * (colour × intensity > 0) and, with a range, a range sphere inside the camera frustum. The loop runs over the packed
 * count, so the zone's lamps cost nothing by day (§10.3.5 multiplier 0) and off-screen lamps nothing at night. Measured
 * on a GTX 1650 at 1362 × 752 in mirevale at noon: 21 dark lamps looped by every lit fragment were ~4.3 ms of GPU.
 */
import { Frustum, Lighting, LightsNode, Matrix4, Node, Sphere, Vector3, Vector4 } from 'three/webgpu';
import type { Light, NodeBuilder, NodeFrame, Object3D, PointLight, SpotLight } from 'three/webgpu';
import { If, Loop, NodeUpdateType, getDistanceAttenuation, inverseSqrt, normalView, positionView, renderGroup, smoothstep, uniform, uniformArray, vec3 } from 'three/tsl';

/** vec4 rows per local light: [view pos, cutoff] [view axis (target → light), decay] [colour × intensity, cos outer] [cos inner, –] */
export const LOCAL_LIGHT_VEC4 = 4;

type Punctual = PointLight | SpotLight;
type LightLike = Light & { readonly isNode?: boolean; readonly isPointLight?: boolean; readonly isSpotLight?: boolean; readonly map?: unknown; readonly colorNode?: { getCacheKey(): number } | null };

/** A light the layout loops over (everything else keeps its own light node, keyed by id). */
export function isLocalLight(l: Light): boolean {
  const x = l as LightLike;
  if (x.isNode === true || x.castShadow) return false;
  if (x.isPointLight === true) return true;
  return x.isSpotLight === true && (x.map ?? null) === null && x.colorNode == null;
}

const _p = new Vector3();
const _t = new Vector3();
const _vp = new Matrix4();
const _frustum = new Frustum();
const _sphere = new Sphere();

/** Whether a local light can light a fragment `camera` sees: lit, and its range sphere (if it has a range) in the frustum. */
export function localLightReaches(l: Punctual, frustum: Frustum): boolean {
  if (!(l.intensity > 0) || l.color.r + l.color.g + l.color.b <= 0) return false;
  if (!(l.distance > 0)) return true;   // no cutoff: reaches everything
  _sphere.center.setFromMatrixPosition(l.matrixWorld);
  _sphere.radius = l.distance;
  return frustum.intersectsSphere(_sphere);
}

/** The loop over the local lights: one uniform array + a uniform count, updated per render call (view space). */
export class LocalLightsNode extends Node {
  static get type(): string { return 'EwaLocalLightsNode'; }

  private lights: readonly Punctual[] = [];
  private readonly rows: Vector4[];
  private readonly dataNode;
  private readonly countNode;

  constructor(readonly maxCount: number) {
    super();
    this.rows = Array.from({ length: maxCount * LOCAL_LIGHT_VEC4 }, () => new Vector4());
    this.dataNode = uniformArray(this.rows, 'vec4').setGroup(renderGroup);
    this.countNode = uniform(0, 'int').setGroup(renderGroup);
    this.updateType = NodeUpdateType.RENDER;
  }

  setLights(lights: readonly Punctual[]): this {
    this.lights = lights;
    return this;
  }

  get count(): number { return Math.min(this.lights.length, this.maxCount); }

  /** The lights the last update packed (the loop's bound): the reaching ones, in registration order. */
  get packedCount(): number { return this.countNode.value; }

  override update(frame: NodeFrame): boolean | undefined {
    const camera = frame.camera;
    if (!camera) return undefined;
    const view = camera.matrixWorldInverse;
    _vp.multiplyMatrices(camera.projectionMatrix, view);
    _frustum.setFromProjectionMatrix(_vp, camera.coordinateSystem, camera.reversedDepth);
    const total = this.count;
    let n = 0;
    for (let j = 0; j < total; j++) {
      const l = this.lights[j]!;
      if (!localLightReaches(l, _frustum)) continue;
      const r = this.rows;
      const k = n * LOCAL_LIGHT_VEC4;
      n++;
      _p.setFromMatrixPosition(l.matrixWorld);
      const pos = _t.copy(_p).applyMatrix4(view);
      r[k]!.set(pos.x, pos.y, pos.z, l.distance);
      const s = l as SpotLight;
      if (s.isSpotLight === true) {
        _t.setFromMatrixPosition(s.target.matrixWorld);
        _p.sub(_t).transformDirection(view);
        r[k + 1]!.set(_p.x, _p.y, _p.z, l.decay);
        r[k + 2]!.set(l.color.r * l.intensity, l.color.g * l.intensity, l.color.b * l.intensity, Math.cos(s.angle));
        r[k + 3]!.set(Math.cos(s.angle * (1 - s.penumbra)), 0, 0, 0);
      } else {
        r[k + 1]!.set(0, 1, 0, l.decay);
        r[k + 2]!.set(l.color.r * l.intensity, l.color.g * l.intensity, l.color.b * l.intensity, -2);   // cone factor 1
        r[k + 3]!.set(-1, 0, 0, 0);
      }
    }
    this.countNode.value = n;
    return undefined;
  }

  override setup(builder: NodeBuilder): null {
    const ctx = builder.context as unknown as {
      positionView?: Node<'vec3'>;
      lightingModel: { direct(input: unknown, builder: NodeBuilder): void };
      reflectedLight: { directDiffuse: Node<'vec3'>; directSpecular: Node<'vec3'> };
    };
    const surface = ctx.positionView ?? positionView;
    const diffuse = vec3(0).toVar('ewaLocalDiffuse');
    const specular = vec3(0).toVar('ewaLocalSpecular');
    const data = this.dataNode;
    Loop(this.countNode, ({ i }: { i: Node<'int'> }) => {
      const k = i.mul(LOCAL_LIGHT_VEC4);
      const row = (j: number): Node<'vec4'> => data.element(j === 0 ? k : k.add(j)) as unknown as Node<'vec4'>;
      const r0 = row(0);
      const r1 = row(1);
      const r2 = row(2);
      const r3 = row(3);
      const lightVector = r0.xyz.sub(surface).toVar();
      // A lamp out of reach, behind the surface or shining past it adds exactly nothing: its attenuation, N·L or cone is 0. Most lamps
      // of a town at night are that to most pixels, and each ran two BRDF lobes for it.
      const reach2 = lightVector.dot(lightVector).toVar();
      If(r0.w.lessThanEqual(0).or(reach2.lessThan(r0.w.mul(r0.w))), () => {
        const lightDirection = lightVector.mul(inverseSqrt(reach2.max(1e-12))).toVar();
        const cone = smoothstep(r2.w, r3.x, lightDirection.dot(r1.xyz)).toVar();
        If(cone.greaterThan(0).and(normalView.dot(lightDirection).greaterThan(0)), () => {
          const attenuation = getDistanceAttenuation({ lightDistance: reach2.sqrt(), cutoffDistance: r0.w, decayExponent: r1.w });
          const lightColor = r2.xyz.mul(cone).mul(attenuation).toVar();
          ctx.lightingModel.direct({ lightDirection, lightColor, lightNode: { light: {}, shadowNode: null }, reflectedLight: { directDiffuse: diffuse, directSpecular: specular } }, builder);
        });
      });
    });
    ctx.reflectedLight.directDiffuse.addAssign(diffuse);
    ctx.reflectedLight.directSpecular.addAssign(specular);
    return null;
  }
}

/** One FNV-1a step over a number (the cache key needs no more than stable mixing); start at `FNV_SEED`, end with `>>> 0`. */
function mixStep(h: number, v: number): number {
  h ^= v | 0; h = Math.imul(h, 0x01000193);
  h ^= (v / 4294967296) | 0;
  return Math.imul(h, 0x01000193);
}

const FNV_SEED = 0x811c9dc5;
const LAYOUT_KEY = 0x45574131;   // 'EWA1'

/**
 * Performance (2026-12-10, render IMPLEMENTATION-NOTES "Per-frame garbage"): three 0.186's `NodeManager.getCacheKey`
 * calls `lightsNode.getCacheKey(true)` once per render call (≈ 30 a frame: shadow maps, the scene pass, every post
 * quad), and the forced key walks the whole subtree (`Node._getChildren`: `getOwnPropertyNames`, a `Set`, arrays,
 * `{ property, childNode }` records) — ~4 MB/s of garbage measured. The forced key is a pure function of
 * `customCacheKey()` (the lights) and the subtree's node-valued properties, which are set once in the constructors
 * (three's PropertyNode singletons, the local loop's uniform nodes) and never reassigned. So a forced key is computed
 * by three's own `getCacheKey(true)` only when `customCacheKey()` or the node's `version` changed, else the last one
 * is returned. Non-forced calls and calls inside another traversal (`ignores`) keep three's path untouched.
 * `test/frame-garbage.test.ts` holds the memo against three's forced key.
 */
interface ForcedKeyMemo { key: number; custom: number; version: number; valid: boolean }

function memoForcedKey(node: LightsNode, memo: ForcedKeyMemo, custom: number, compute: () => number): number {
  if (memo.valid && memo.custom === custom && memo.version === node.version) return memo.key;
  memo.key = compute();
  memo.custom = custom;
  memo.version = node.version;
  memo.valid = true;
  return memo.key;
}

/** The scene's lights node under the layout. */
export class LayoutLightsNode extends LightsNode {
  static get type(): string { return 'EwaLayoutLightsNode'; }

  readonly local: LocalLightsNode;
  /** one light node per own-path light, kept for the light's lifetime (as three's own `LightsNode` does) */
  private readonly perLight = new WeakMap<Light, Node>();
  /** `local`'s light list, refilled in place by `setLights` (three calls it once per render call). */
  private readonly _ewaLocalLights: Punctual[] = [];
  // `_`-prefixed: three's `Node._getChildren` skips them, so the key's traversal is exactly the stock one
  private readonly _ewaForced: ForcedKeyMemo = { key: 0, custom: 0, version: -1, valid: false };
  private readonly _ewaForcedCompute = (): number => super.getCacheKey(true);

  constructor(maxLocal: number) {
    super();
    this.local = new LocalLightsNode(maxLocal);
  }

  private all(): Light[] { return (this as unknown as { _lights: Light[] })._lights; }

  /** Only the own-path lights' ids (the local lights are uniform data), so every zone keys like the boot. No allocation. */
  override customCacheKey(): number {
    let h = mixStep(FNV_SEED, LAYOUT_KEY);
    const lights = this.all();
    for (let i = 0; i < lights.length; i++) {
      const l = lights[i]!;
      if (isLocalLight(l)) continue;
      const x = l as LightLike;
      h = mixStep(h, l.id);
      h = mixStep(h, l.castShadow ? 1 : 0);
      if (x.isSpotLight === true) {
        h = mixStep(h, (x.map as { id?: number } | null | undefined)?.id ?? -1);
        h = mixStep(h, x.colorNode ? x.colorNode.getCacheKey() : -1);
      }
    }
    return h >>> 0;
  }

  /** three's key; the forced one (once per render call) memoized on `customCacheKey()` and `version` (see `memoForcedKey`). */
  override getCacheKey(force = false, ignores?: Set<Node>): number {
    if (force !== true || ignores !== undefined && ignores !== null) return super.getCacheKey(force, ignores);
    return memoForcedKey(this, this._ewaForced, this.customCacheKey(), this._ewaForcedCompute);
  }

  override setupLightsNode(builder: NodeBuilder): never[] {
    const ctx = builder.context as unknown as { materialLightings?: Light[] };
    const lights = [...(ctx.materialLightings ?? []), ...this.all()].sort((a, b) => a.id - b.id);
    const library = (builder.renderer as unknown as { library: { getLightNodeClass(c: unknown): (new (l: Light) => Node) | null } }).library;
    const out: Node[] = [];
    for (const l of lights) {
      if ((l as LightLike).isNode === true) { out.push(l as unknown as Node); continue; }
      if (isLocalLight(l)) continue;
      let node = this.perLight.get(l);
      if (node === undefined) {
        const C = library.getLightNodeClass(l.constructor);
        if (C === null) continue;
        node = new C(l);
        this.perLight.set(l, node);
      }
      out.push(node);
    }
    out.push(this.local);
    return out as never[];
  }

  override setLights(lights: Light[]): this {
    super.setLights(lights);
    const local = this._ewaLocalLights;
    local.length = 0;
    for (let i = 0; i < lights.length; i++) if (isLocalLight(lights[i]!)) local.push(lights[i] as Punctual);
    this.local.setLights(local);
    return this;
  }

}

/** three's `LightsNode` (the light-less root of a quad / mesh render) with the forced key memoized like the layout's. */
export class PlainLightsNode extends LightsNode {
  private readonly _ewaForced: ForcedKeyMemo = { key: 0, custom: 0, version: -1, valid: false };
  private readonly _ewaForcedCompute = (): number => super.getCacheKey(true);

  override getCacheKey(force = false, ignores?: Set<Node>): number {
    if (force !== true || ignores !== undefined && ignores !== null) return super.getCacheKey(force, ignores);
    return memoForcedKey(this, this._ewaForced, this.customCacheKey(), this._ewaForcedCompute);
  }
}

/** `renderer.lighting` for the layout: one `LayoutLightsNode` per scene (or group) rendered with lights. */
export class LightLayout extends Lighting {
  private readonly perScene = new WeakMap<object, LayoutLightsNode>();
  private readonly none: LightsNode = new PlainLightsNode();

  constructor(readonly maxLocal: number) { super(); }

  override createNode(lights: Light[] = []): LightsNode {
    return new LayoutLightsNode(this.maxLocal).setLights(lights);
  }

  override getNode(scene: Object3D): LightsNode {
    const s = scene as Object3D & { isScene?: boolean; isGroup?: boolean };
    if (s.isScene !== true && s.isGroup !== true) return this.none;
    let node = this.perScene.get(scene);
    if (node === undefined) {
      node = this.createNode() as LayoutLightsNode;
      this.perScene.set(scene, node);
    }
    return node;
  }
}
