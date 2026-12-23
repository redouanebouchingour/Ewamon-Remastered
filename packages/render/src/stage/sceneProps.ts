/**
 * SPEC §10.7.11: the set pieces of the cutscenes (hedge, lectern, lens, orbs, things held up to the camera), sculpted by
 * `tools/creature-models` (`src/scene-build.mjs`) into `/scene-models/<id>.glb` + `index.json`. Nothing loads before a scene asks.
 *
 * A piece is in real metres, its origin at the foot's centre (a handheld: at the grip), its front +Z. Its joints are plain nodes with
 * a rigid mesh each (`body` always; `disc`, `needle`, `page` …), so a scene turns one with `partOf`. All of them draw with one material:
 * the painted vertex colour, its alpha the glow mask, `_GLOSS` how polished a spot is, and the zone's harvest look with the wave
 * (`materials/harvest.ts` `harvestBlend`): a hedge greys where the front has passed it.
 *
 * A model compiles (scene and shadow pass) off stage before anything shows it, once; every later copy of it is there at once.
 */
import { BufferAttribute, DoubleSide, FrontSide, Group, MeshStandardNodeMaterial } from 'three/webgpu';
import type { BufferGeometry, Mesh, Node, Object3D } from 'three/webgpu';
import { abs, attribute, dot, float, mix, mrt, normalFlat, normalView, oneMinus, positionViewDirection, pow, uniform, vec2, vec3, vec4 } from 'three/tsl';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { LAYERS } from '../descriptors.js';
import { cloudShade } from '../materials/clouds.js';
import { harvestBlend, harvestDrain, type SharedUniforms } from '../materials/harvest.js';
import type { SceneProps } from './sceneStage.js';

export const SCENE_PROP = Object.freeze({
  /** roughness of an unpolished spot, and of a fully polished one (glass) */
  rough: 0.82,
  gloss: 0.2,
  /** emissive gain of the glow mask, as on the people and the creatures */
  glow: 1.35,
  /** albedo that always shows, so a piece never turns into a black cut-out between two lamps */
  floor: 0.05,
  /** the light edge on polished spots: strength, exponent, colour (linear) */
  sheen: 0.22,
  sheenPower: 3,
  sheenColor: Object.freeze([0.78, 0.9, 1.0] as const),
});

/** Where the pieces come from (tests pass a synthetic one): a group whose named children are the joints; null = there is none. */
export interface ScenePropSource {
  piece(model: string): Promise<Object3D | null>;
}

export interface ScenePropStageOptions {
  /** Where `index.json` and the GLBs are served; null = no pieces (node tests). */
  readonly baseUrl: string | null;
  readonly uniforms: SharedUniforms;
  readonly source?: ScenePropSource;
  readonly warn?: (msg: string) => void;
  /** Compiles a piece's scene and shadow-pass programs before it shows (the host's `precompileObjects`); absent = the first frame does. */
  readonly compile?: (o: Object3D) => Promise<void>;
}

/** `userData` mark of a copy in a hand. */
const HELD = 'ewaHeld';

interface Template { readonly scene: Object3D; readonly geometries: readonly BufferGeometry[] }
interface Placed { readonly object: Group; body: Object3D | null }

export class ScenePropStage implements SceneProps {
  readonly material: MeshStandardNodeMaterial;
  private readonly source: ScenePropSource | null;
  private readonly templates = new Map<string, Promise<Template | null>>();
  private readonly loaded = new Map<string, Template>();
  private readonly placed = new Map<string, Placed>();
  private disposed = false;

  constructor(private readonly o: ScenePropStageOptions) {
    this.source = o.source ?? (o.baseUrl === null ? null : createScenePropSource(o.baseUrl));
    this.material = createScenePropMaterial(o.uniforms);
  }

  /** Loads and compiles these models ahead of the scene; resolves when each is ready to show, or found missing. */
  async preload(models: readonly string[]): Promise<void> {
    await Promise.all([...new Set(models)].map((m) => this.template(m)));
  }

  /** Whether `model` would show at once. */
  ready(model: string): boolean { return this.loaded.has(model); }

  /**
   * A copy of `model` under `parent`, empty until the model is ready. `id` is the scene's handle for `partOf`; taken = the old
   * copy goes. `held`: in somebody's hand it keeps its colour in a grey zone, as they do.
   */
  add(id: string, model: string, parent: Object3D, held = false): { readonly object: Object3D; dispose(): void } {
    this.placed.get(id)?.object.removeFromParent();
    const object = new Group();
    object.name = `ewa:scene-prop:${id}`;
    parent.add(object);
    const p: Placed = { object, body: null };
    this.placed.set(id, p);
    const show = (t: Template | null): void => {
      if (t === null || this.disposed || this.placed.get(id) !== p) return;
      p.body = t.scene.clone(true);
      if (held) p.body.traverse((x) => { x.userData = { ...x.userData, [HELD]: true }; });
      object.add(p.body);
    };
    const now = this.loaded.get(model);
    if (now !== undefined) show(now); else void this.template(model).then(show);
    return {
      object,
      dispose: () => {
        object.removeFromParent();
        if (this.placed.get(id) === p) this.placed.delete(id);
      },
    };
  }

  /** The joint `name` of the piece `id`, to turn or to hang something on; null while it loads or when it has no such joint. */
  partOf(id: string, name: string): Object3D | null {
    return this.placed.get(id)?.body?.getObjectByName(name) ?? null;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const p of this.placed.values()) p.object.removeFromParent();
    this.placed.clear();
    for (const t of this.loaded.values()) for (const g of t.geometries) g.dispose();
    this.loaded.clear();
    this.templates.clear();
    this.material.dispose();
  }

  private template(model: string): Promise<Template | null> {
    let p = this.templates.get(model);
    if (p === undefined) {
      p = this.load(model).catch((e: unknown) => {
        this.o.warn?.(`scene model '${model}' failed to load (${e instanceof Error ? e.message : String(e)})`);
        this.templates.delete(model);   // the next scene tries again
        return null;
      });
      this.templates.set(model, p);
    }
    return p;
  }

  private async load(model: string): Promise<Template | null> {
    if (this.source === null || this.disposed) return null;
    const scene = await this.source.piece(model);
    if (scene === null) { this.o.warn?.(`no scene model '${model}'`); return null; }
    const geometries = dress(scene, this.material);
    const t: Template = { scene, geometries };
    if (this.o.compile !== undefined && !this.disposed) {
      try { await this.o.compile(scene); } catch { /* the first frame builds it */ }
    }
    if (this.disposed) { for (const g of geometries) g.dispose(); return null; }
    this.loaded.set(model, t);
    return t;
  }
}

/** Puts the shared material, the shadow flags and the layers on a loaded piece, and fills in what a mesh lacks. */
function dress(scene: Object3D, material: MeshStandardNodeMaterial): BufferGeometry[] {
  const out: BufferGeometry[] = [];
  scene.updateMatrixWorld(true);
  scene.traverse((n) => {
    const m = n as Mesh;
    if (m.isMesh !== true) return;
    for (const x of Array.isArray(m.material) ? m.material : [m.material]) if (x !== material) x.dispose();
    m.material = material;
    m.castShadow = true;
    m.receiveShadow = true;
    m.layers.set(LAYERS.default);
    m.layers.enable(LAYERS.dynamicShadow);   // a scene moves them: the sun's actor map
    const g = m.geometry as BufferGeometry;
    const count = g.getAttribute('position').count;
    if (!g.getAttribute('color')) g.setAttribute('color', new BufferAttribute(Float32Array.from({ length: count * 4 }, (_, i) => (i % 4 === 3 ? 0 : 1)), 4));
    // the file's is one byte per vertex, which WebGPU has no vertex format for
    const gloss = g.getAttribute('_gloss');
    g.setAttribute('_gloss', new BufferAttribute(Float32Array.from({ length: count }, (_, i) => gloss?.getX(i) ?? 0), 1));
    out.push(g);
  });
  return out;
}

/** The one material of the set pieces (see the file header). */
export function createScenePropMaterial(u: SharedUniforms): MeshStandardNodeMaterial {
  const P = SCENE_PROP;
  const paint = attribute('color', 'vec4') as unknown as Node<'vec4'>;
  const gloss = attribute('_gloss', 'float') as unknown as Node<'float'>;
  // one number per piece, so a held copy draws with the same program
  const world = uniform(1).onObjectUpdate(({ object }) => (object?.userData[HELD] === true ? 0 : 1));
  const h = (harvestBlend(u) as Node<'float'>).mul(world) as Node<'float'>;
  const left = oneMinus(h);   // nothing burns or gleams in a harvested place
  const albedo = harvestDrain(paint.rgb as unknown as Node<'vec3'>, h);
  const m = new MeshStandardNodeMaterial();
  m.colorNode = vec4(albedo.mul(cloudShade(u, h)), 1);
  m.roughnessNode = mix(float(P.rough), float(P.gloss), gloss.mul(left));
  m.metalnessNode = float(0);
  m.normalNode = mix(normalView, normalFlat, h).normalize();
  const edge = pow(oneMinus(abs(dot(normalView, positionViewDirection))), P.sheenPower).mul(gloss.mul(gloss)).mul(P.sheen);
  m.emissiveNode = albedo.mul(P.floor)
    .add((paint.rgb as unknown as Node<'vec3'>).mul(paint.a).mul(P.glow).mul(left))
    .add(vec3(...P.sheenColor).mul(edge).mul(left));
  m.mrtNode = mrt({ mask: vec2(0, 0) });   // real shapes: GTAO darkens them, the depth of field takes them
  m.side = FrontSide;
  m.shadowSide = DoubleSide;
  m.name = 'ewa:scene-prop';
  m.userData = { ewaClass: 'character' };
  return m;
}

interface IndexJson { readonly models?: Readonly<Record<string, { readonly url: string; readonly hash?: string }>> }

/** The browser source: `index.json` once, then each GLB when it is first asked for. */
export function createScenePropSource(baseUrl: string): ScenePropSource {
  const base = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  let index: Promise<IndexJson['models']> | null = null;
  return {
    async piece(model) {
      index ??= fetch(`${base}index.json`).then((r) => { if (!r.ok) throw new Error(`index.json: HTTP ${r.status}`); return r.json() as Promise<IndexJson>; }).then((j) => j.models);
      let models: IndexJson['models'];
      try { models = await index; } catch (e) { index = null; throw e; }
      const ref = models?.[model];
      if (ref === undefined) return null;
      return (await loader.loadAsync(`${base}${ref.url}?h=${ref.hash ?? ''}`)).scene;
    },
  };
}
