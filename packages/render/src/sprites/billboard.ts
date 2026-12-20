/**
 * SPEC §10.4 (Pillars 5 and 6) — lit pixel-art creature billboards.
 *
 * - ONE `MeshStandardNodeMaterial` per atlas (§10.4.5); every per-creature value (atlas rect, size, pose, shiny
 *   palette, hurt flash, dissolve, DOF-sharp bit, type colour, bob) is a `userData(name, type)` read on a
 *   preallocated per-object record, so a creature costs zero materials and zero programs.
 * - Shared `PlaneGeometry(1, 1)` quad (with a tangent attribute) shaped entirely in `positionNode`: foot-point
 *   anchoring, size, pose lift/squash, idle bob, a lean toward the camera, then a Y rotation by the per-frame
 *   `cameraYaw` uniform. The shadow pass falls back to `positionNode`, so the shadow silhouette is the same card
 *   (§10.4.4); `normalLocal`/`tangentLocal` are rotated with it so the derived normal map lights correctly.
 * - Alpha: binary albedo alpha, `alphaTest 0.5`, a faint dissolve that raises the cut and punches texel-sized holes
 *   (alpha stays binary, Pillar 6), and `maskShadowNode` so the shadow comes from the same alpha.
 * - Rim `typeColor · (1 − |N·V|)^3 · 0.6` on the normal-mapped normal + the emissive mask × 1.8 + the alpha shimmer.
 * - `mask` MRT: x = 1 (excluded from GTAO darkening), y = `sharp` (tilt-shift DOF mask, Pillar 1).
 * - Contact decal (§10.4.7): shared flat quad + one shared multiply-blended `MeshBasicNodeMaterial`.
 * - Flipbooks (amended 2026-10-06): a side whose `SpriteFrame.anim` atlas is bound (`bindAnimAtlas`) plays its pages by
 *   rewriting the per-object `rect` (four scalars) when the page changes — the page from the billboard's own clock
 *   (`dt × timeScale`, held while fainted) plus a per-id phase over the source's delays. The anim atlas is one
 *   ordinary atlas material of the same graph: no program, material switch or draw call while it plays; lighting,
 *   normals, the alpha shadow, rim and emissive all sample the current page. Until the anim atlas lands the side shows
 *   its static rect (the frame-select page, normalised identically), then re-points once.
 *
 * Corrections vs the SPEC text (three 0.186, recorded in IMPLEMENTATION-NOTES "Part 3"):
 * - `cameraYaw = atan2(camDir.x, camDir.z)` with `camDir` = camera forward turns the quad's +Z face AWAY from
 *   the camera (FrontSide would cull it); the yaw here is taken from the direction TOWARD the camera.
 * - `FrontSide` alone casts no shadow when the sun is on the camera's side: the shadow pass renders the flipped
 *   side (`Renderer._shadowSide[FrontSide] = BackSide`), so `shadowSide = DoubleSide`.
 * - `material.map` is NOT set: `Renderer._getShadowNodes` multiplies the shadow alpha by `map.a` sampled at the
 *   raw quad uv (the whole atlas), which would punch wrong holes in the shadow. The albedo is published as
 *   `material.userData.ewaAlbedo` for the audit instead.
 * - The shimmer clock is a pool uniform advanced by `dt × timeScale` (hitstop freezes it) rather than `time`.
 */
import {
  BufferAttribute, BufferGeometry, Color, DoubleSide, FrontSide, Group, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, MultiplyBlending,
  PlaneGeometry, Quaternion, Sphere, Box3, Vector2, Vector3, Vector4,
} from 'three/webgpu';
import type { Node, Object3D, PerspectiveCamera, Texture, UniformNode } from 'three/webgpu';
import {
  Fn, abs, cameraPosition, cos, dot, float, floor, hash, hue, length, mix, mrt, normalLocal, normalMap, normalView, normalWorld, oneMinus,
  positionLocal, positionWorld, pow, saturation, select, sin, smoothstep, step, tangentLocal, texture, uniform, userData, uv, vec2, vec3, vec4,
} from 'three/tsl';
import type { BattlerPose, ShinyPalette, SpriteAnim, SpriteDescriptor, SpriteFrame, TypeName } from '../contracts.js';
import type { HarvestLevel } from '../descriptors.js';
import { LAYERS } from '../descriptors.js';
import {
  AtlasCache, assertSingleBudget, browserDecoder, disposeAtlasTextures, infoOvercountBytes, loadAnimAtlasTextures, loadAtlasTextures, loadSingleTextures,
  neutralAtlasTextures, singleKey, type AnimAtlasSet, type AtlasDecoder, type AtlasSet, type AtlasTextures,
} from './atlas.js';
import { OVERLAY_ALPHA_CUT, overlayMrt } from './overlayMrt.js';
import {
  BILLBOARD, billboardDims, bobOffset, bobPhase, cardBodyV, decayHurt, flipbookFrame, flipbookPhase01, flipbookTotalMs, paletteFor, poseDurationMs, POSES,
  samplePose, type BillboardDims, type PaletteValues, type PoseSample,
} from './tables.js';
import { TYPE_COLORS, hexToLinearInto, validateTypeColorTable } from './typeColors.js';
import { CREATURE_MODEL, createCreatureModelMaterial, warmupModelGeometry, type CreatureModel, type CreatureModelSource } from './creatureModels.js';
import { CreatureRigPlayer } from './creatureRig.js';

// ---- §10.4.2 SpritePool (verbatim) ---------------------------------------------------------------------------

export interface SpritePool {
  bindAtlas(set: AtlasSet): Promise<void>;                 // fetches 3 maps × 4 levels (WebP), one MeshStandardNodeMaterial per atlas
  /** A party single: decodes only `frame.px` (and the matching cells of the mip files) of the creature's home atlas into a private 1024² set keyed `single:<set.id>:<frame.px>`. ≤ 6 live. */
  bindSingle(set: AtlasSet, frame: SpriteFrame): Promise<void>;
  /** Amended 2026-10-06: a flipbook atlas (`SpriteFrame.anim.atlas`); one material like any atlas. Released by `releaseAtlas(set.id)`. */
  bindAnimAtlas(set: AnimAtlasSet): Promise<void>;
  releaseAtlas(id: string): void;                          // also releases singles keyed on it when no billboard uses them
  acquire(d: SpriteDescriptor): CreatureBillboard;
  readonly uniforms: { readonly harvestLevel: UniformNode<'float', number>; readonly cameraYaw: UniformNode<'float', number> };
  stats(): { readonly live: number; readonly atlases: number; readonly bytes: number };
  dispose(): void;
}

/** Pool uniforms: the verbatim two plus the lean and the scaled animation clock (documented additions). */
export interface BillboardUniforms {
  readonly harvestLevel: UniformNode<'float', number>;
  readonly cameraYaw: UniformNode<'float', number>;
  /** Lean of the card toward the camera (radians about the foot line), `leanFraction × camera pitch-down`. */
  readonly cameraLean: UniformNode<'float', number>;
  /** Seconds × timeScale (shimmer). */
  readonly animTime: UniformNode<'float', number>;
  /**
   * §10.7.8 sit in the light (additions; absent = off): the unit direction toward the sun and the sun's rim colour
   * (linear × strength, 0 at night), written by the part-3 frame hook from the day cycle.
   */
  readonly sunDir?: UniformNode<'vec3', Vector3>;
  readonly sunRim?: UniformNode<'vec3', Vector3>;
}

/** The per-object record `userData(name, type)` reads (§10.4.5; preallocated, scalar writes only). */
export interface BillboardUserData {
  readonly rect: Vector4;          // u0, v0, u1, v1 (a flipbook rewrites it when the page changes)
  /** Dissolve holes per uv unit (x, y): 1024 on a static atlas / single, 512 / rect size on a flipbook (amended 2026-10-06). */
  readonly dissolveCells: Vector2;
  readonly size: Vector2;          // width, height (m)
  footV: number;
  scaleY: number;
  lift: number;
  bob: number;
  hueShift: number;
  satMul: number;
  lightMul: number;
  alphaGlow: number;
  hurt: number;
  dissolve: number;
  sharp: number;
  /** Evolution glow 0..1 (white silhouette; §10.7.5 evolution sequence). */
  glow: number;
  readonly typeColor: Color;
  ewaBillboard: true;
}

interface DecalUserData { shade: number; ewaDecal: true }

// ---- graph -------------------------------------------------------------------------------------------------------

const B = BILLBOARD;

function f(name: string): Node<'float'> { return userData(name, 'float') as unknown as Node<'float'>; }

/**
 * The §10.4.4 vertex transform: foot-anchored, sized, posed quad → lean → yaw. Also rotates the local normal and
 * tangent (the same assignment pattern `SkinningNode` uses) so the tangent-space normal map lights the turned card.
 */
function billboardPosition(u: BillboardUniforms): Node<'vec3'> {
  return Fn(() => {
    const size = userData('size', 'vec2') as unknown as Node<'vec2'>;
    const x = positionLocal.x.mul(size.x);
    const y = positionLocal.y.add(0.5).sub(f('footV')).mul(size.y).mul(f('scaleY')).add(f('bob')).add(f('lift'));
    const cl = cos(u.cameraLean); const sl = sin(u.cameraLean);
    const cy = cos(u.cameraYaw); const sy = sin(u.cameraYaw);
    // lean about x (top away from the camera, which sits toward local +Z): (x, y, 0) → (x, y·cos λ, −y·sin λ);
    // then the §10.4.4 yaw: (x, y, z) → (x·c + z·s, y, z·c − x·s). Normal (0,0,1) → (cos λ·s, sin λ, cos λ·c),
    // tangent (1,0,0) → (c, 0, −s).
    const ly = y.mul(cl); const lz = y.mul(sl).negate();
    normalLocal.assign(vec3(cl.mul(sy), sl, cl.mul(cy)));
    tangentLocal.assign(vec3(cy, 0, sy.negate()));
    return vec3(x.mul(cy).add(lz.mul(sy)), ly, lz.mul(cy).sub(x.mul(sy)));
  })() as unknown as Node<'vec3'>;
}

/** §10.4.5 — one material per atlas. */
export function createBillboardMaterial(tex: AtlasTextures, u: BillboardUniforms, atlasId: string): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial();
  const rect = userData('rect', 'vec4') as unknown as Node<'vec4'>;
  const uvRect = rect.xy.add(uv().mul(rect.zw.sub(rect.xy)));
  const a = texture(tex.albedo, uvRect);
  const n = texture(tex.normal, uvRect);
  const em = texture(tex.emissive, uvRect).r;
  const h = u.harvestLevel.clamp(0, 2).div(2);

  // palette (shiny): 4 per-object values (never re-baked pixels, Pillar 6)
  let c: Node<'vec3'> = hue(a.rgb, f('hueShift')) as unknown as Node<'vec3'>;
  c = saturation(c, f('satMul')) as unknown as Node<'vec3'>;
  c = c.mul(f('lightMul'));
  c = mix(c, vec3(1), f('hurt').mul(B.hurtFlashMix));

  // faint dissolve: texel-sized holes (alpha stays binary) and a raised cut
  const dissolve = f('dissolve');
  const cell = floor(uvRect.mul(userData('dissolveCells', 'vec2') as unknown as Node<'vec2'>));
  const holes = hash(cell.x.add(cell.y.mul(B.dissolveCells * 4))).lessThan(dissolve);
  const alpha = select(holes, float(0), a.a);
  const cut = float(B.alphaTest).add(dissolve.mul(0.5));

  // evolution glow: the card becomes a white silhouette of its own alpha (lit white + white emissive below)
  const glow = f('glow');
  // §10.7.8 grounding: the bottom of the card, just above the feet, takes a little contact shade (not on a glow)
  const footShade = mix(float(B.footShade), float(1), smoothstep(f('footV'), f('footV').add(B.footShadeBand), uv().y));
  m.colorNode = vec4(mix(mix(c, a.rgb, h).mul(mix(footShade, float(1), h)), vec3(1), glow), alpha);
  m.normalNode = mix(normalMap(n.rgb, float(1)) as unknown as Node<'vec3'>, normalView, h).normalize();
  m.roughnessNode = float(B.roughness);
  m.metalnessNode = float(B.metalness);
  m.alphaTest = B.alphaTest;
  m.alphaTestNode = cut;
  m.maskShadowNode = alpha.greaterThan(cut);

  // rim + emissive
  const V = cameraPosition.sub(positionWorld).normalize();
  const rim = pow(oneMinus(abs(dot(normalWorld, V))), B.rimPower);
  const typeC = userData('typeColor', 'color') as unknown as Node<'vec3'>;
  // alphaGlow = alpha (0/1) + shinyGlow (2) for a shiny (Phase D4): decode both from the one per-object value
  const alphaGlowV = f('alphaGlow');
  const shinyOn = step(B.shinyGlow - 0.5, alphaGlowV);
  const alphaOn = alphaGlowV.sub(shinyOn.mul(B.shinyGlow));
  const shimmer = alphaOn.mul(B.shimmerAmp).mul(sin(u.animTime.mul(B.shimmerRate).add(uv().y.mul(B.shimmerBands))).mul(0.5).add(0.5));
  const sCell = floor(uv().mul(B.sparkleCells));
  const twinkle = hash(sCell.x.add(sCell.y.mul(B.sparkleCells * 7)).add(floor(u.animTime.mul(B.sparkleRate)).mul(131)));
  const sparkle = smoothstep(1 - B.sparkleDensity, 1, twinkle).mul(shinyOn).mul(B.sparkleGain).mul(alpha);
  // §10.7.8 sit in the light: the sun catches the silhouette's edge, most when the creature stands against it
  let sunEdge: Node<'vec3'> = vec3(0);
  if (u.sunDir !== undefined && u.sunRim !== undefined) {
    const against = dot(V.negate(), u.sunDir as unknown as Node<'vec3'>).max(0);
    const edge = pow(oneMinus(abs(dot(normalWorld, V))), B.sunRimPower);
    sunEdge = (u.sunRim as unknown as Node<'vec3'>).mul(edge).mul(mix(float(B.sunRimSide), float(1), against)).mul(alpha.greaterThan(cut).select(float(1), float(0)));
  }
  // the type rim is lifted 40 % toward white so a rim reads on a creature of its own hue (audit M2-sprite-edge-4: a
  // Grass rim on a green creature over green ground could not be seen)
  m.emissiveNode = mix(typeC, vec3(1), B.rimLift).mul(rim).mul(B.rimStrength).add(a.rgb.mul(em).mul(B.emissiveGain)).add(a.rgb.mul(shimmer)).add(vec3(1, 0.93, 0.7).mul(sparkle)).add(sunEdge).mul(oneMinus(h))
    .add(vec3(glow.mul(B.glowGain)));

  m.mrtNode = mrt({ mask: vec2(1, f('sharp')) });   // x: exclude from GTAO darkening; y: DOF-sharp (§10.8.2)
  m.positionNode = billboardPosition(u);
  m.side = FrontSide;
  m.shadowSide = DoubleSide;
  m.transparent = false;
  m.depthWrite = true;
  m.name = `ewa:billboard:${atlasId}`;
  m.userData = { ewaClass: 'billboard', ewaAtlas: atlasId, ewaAlbedo: tex.albedo };
  return m;
}

/** §10.4.7 — the one contact-decal material shared by every billboard. */
export function createDecalMaterial(u: BillboardUniforms): MeshBasicNodeMaterial {
  const m = new MeshBasicNodeMaterial();
  const h = u.harvestLevel.clamp(0, 2).div(2);
  m.colorNode = vec4(0, 0, 0, 1);
  m.opacityNode = smoothstep(B.decalOuter, B.decalInner, length(uv().sub(0.5))).mul(B.decalOpacity).mul(oneMinus(h)).mul(f('shade'));
  m.transparent = true;
  m.blending = MultiplyBlending;
  m.premultipliedAlpha = true;          // three 0.186: MultiplyBlending requires it on WebGPU
  m.depthWrite = false;
  m.polygonOffset = true;
  m.polygonOffsetFactor = B.decalPolygonOffset;
  m.polygonOffsetUnits = B.decalPolygonOffset;
  m.fog = false;                        // fog would tint the multiply factor
  m.mrtNode = overlayMrt(false);        // mask (1, 0); keeps its own (ground) normal + velocity — see overlayMrt.ts
  m.alphaTest = OVERLAY_ALPHA_CUT;      // transparent texels write no MRT channel
  m.name = 'ewa:contact-decal';
  m.userData = { ewaClass: 'decal' };
  return m;
}

// ---- pool --------------------------------------------------------------------------------------------------------

/** Which 3D-bodies switch a creature follows: the overworld (default) or the battle stage. */
export type ModelScope = 'world' | 'battle';

/**
 * `compiled` (hitch round): `true` once a battler may show the material (its keeper card compiled, or there is no compile
 * hook), the pending compile while it runs, absent before anything asked.
 */
interface AtlasEntry { readonly textures: AtlasTextures; readonly material: MeshStandardNodeMaterial; compiled?: Promise<void> | true }

interface Rig {
  readonly group: Group;
  readonly quad: Mesh;
  /** The 3D body (creatureModels.ts): `body` takes the pose / heading / size, `bodyMesh` the GLB node's own transform. */
  readonly body: Group;
  readonly bodyMesh: Mesh;
  readonly decal: Mesh;
  readonly ud: BillboardUserData;
  readonly dud: DecalUserData;
}

export interface BillboardPoolOptions {
  /** Fetch/decode seam (default: `fetch` + `createImageBitmap`). */
  readonly decoder?: AtlasDecoder;
  /** Share the material library's `harvestLevel` uniform (one write reaches every material, §10.0.3 rule 6). */
  readonly harvestLevel?: UniformNode<'float', number>;
  /** Eager GPU upload (`renderer.initTexture`) so the first frame after a bind uploads nothing. */
  readonly upload?: (t: Texture) => void;
  /** Camera whose direction drives `cameraYaw` / `cameraLean`. */
  readonly camera?: PerspectiveCamera;
  /** 3D creature bodies (creatureModels.ts); absent / null = cards only. Shown once `setModels(true)`. */
  readonly models?: CreatureModelSource | null;
  /**
   * Hitch round (2026-12-10): compiles a detached keeper card on an atlas's material (the host's `precompileObjects`) the
   * first time a battler (`setModelScope('battle')`) wants it; the battler stays hidden until it is compiled. Every atlas
   * has its own material, so a battle's new foe built its whole node graph in the frame it first showed (13–24 ms,
   * measured at wild battle starts). World cards are not held (an atlas bound for a creature that is never drawn would
   * compile for nothing). Absent = battlers show as soon as the atlas is bound.
   */
  readonly compile?: (o: Object3D) => Promise<void>;
}

const _dir = new Vector3();
const _up = new Vector3(0, 1, 0);
const _n = new Vector3();
const _qFlat = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2);

/** A rig's per-object record at its defaults (a pooled card's, or a compile keeper's). */
function rigUserData(): BillboardUserData {
  return {
    rect: new Vector4(0, 0, 1, 1), dissolveCells: new Vector2(B.dissolveCells, B.dissolveCells), size: new Vector2(1, 1.6), footV: 0.08, scaleY: 1, lift: 0, bob: 0,
    hueShift: 0, satMul: 1, lightMul: 1, alphaGlow: 0, hurt: 0, dissolve: 0, sharp: 0, glow: 0, typeColor: new Color(1, 1, 1), ewaBillboard: true,
  };
}

function createQuadGeometry(): PlaneGeometry {
  const g = new PlaneGeometry(1, 1);
  const n = g.getAttribute('position').count;
  const t = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { t[i * 4] = 1; t[i * 4 + 3] = 1; }
  g.setAttribute('tangent', new BufferAttribute(t, 4));
  // Conservative bounds for the posed, scaled card (H ≤ 3.52 × 1.12 m, lunges ±0.9 m): culling stays correct
  // although the geometry is shaped in the vertex stage.
  g.boundingSphere = new Sphere(new Vector3(0, 1.9, 0), 3.2);
  g.boundingBox = new Box3(new Vector3(-2.3, -0.8, -2.3), new Vector3(2.3, 4.6, 2.3));
  g.name = 'ewa:billboard-quad';
  return g;
}

export class BillboardPool implements SpritePool {
  readonly uniforms: BillboardUniforms;
  readonly quadGeometry: PlaneGeometry;
  readonly decalGeometry: PlaneGeometry;
  readonly decalMaterial: MeshBasicNodeMaterial;
  private readonly neutral: AtlasEntry;
  private readonly cache: AtlasCache<AtlasEntry>;
  private readonly decoder: AtlasDecoder;
  private readonly upload: ((t: Texture) => void) | null;
  private readonly compile: ((o: Object3D) => Promise<void>) | null;
  /** Hitch round: the keeper card of each compiled atlas material (its render objects keep the build cached). */
  private readonly keepers = new Map<MeshStandardNodeMaterial, Mesh>();
  /** Perf round wave 2: the compile keeper of each rigged body (its render objects keep the build cached). */
  private readonly modelKeepers = new Map<string, CreatureRigPlayer>();
  private camera: PerspectiveCamera | null;
  private readonly free: Rig[] = [];
  private readonly all: Rig[] = [];
  /** Live billboards (array, swap-remove: iterating a Set allocates an iterator per frame). */
  private readonly live: CreatureBillboard[] = [];
  private readonly waiting = new Map<string, CreatureBillboard[]>();
  private typeTable: Readonly<Record<TypeName, string>> = TYPE_COLORS;
  private warm: Rig | null = null;
  private disposed = false;
  /** Σ `infoOvercountBytes` of the loaded sets (the level 0 three's `Info` counts twice; the host subtracts it). */
  private overcount = 0;
  private readonly modelSource: CreatureModelSource | null;
  /** 3D bodies per scope (`CreatureBillboard.setModelScope`): the overworld and the battle stage switch apart. */
  private readonly modelsOn = { world: false, battle: false };
  /** The one material of every 3D body (creatureModels.ts). */
  readonly modelMaterial: MeshStandardNodeMaterial;
  private readonly emptyGeometry = new BufferGeometry();
  private readonly models = new Map<string, CreatureModel | null>();
  private readonly modelWaiting = new Map<string, CreatureBillboard[]>();
  private warmModelGeometry: BufferGeometry | null = null;

  constructor(o: BillboardPoolOptions = {}) {
    this.uniforms = {
      harvestLevel: o.harvestLevel ?? uniform(0).setName('ewaSpriteHarvest'),
      cameraYaw: uniform(0).setName('ewaCameraYaw'),
      cameraLean: uniform(0).setName('ewaCameraLean'),
      animTime: uniform(0).setName('ewaSpriteTime'),
      sunDir: uniform(new Vector3(0, 1, 0)).setName('ewaSpriteSunDir'),
      sunRim: uniform(new Vector3(0, 0, 0)).setName('ewaSpriteSunRim'),
    };
    this.decoder = o.decoder ?? browserDecoder();
    this.upload = o.upload ?? null;
    this.compile = o.compile ?? null;
    this.camera = o.camera ?? null;
    this.quadGeometry = createQuadGeometry();
    this.decalGeometry = new PlaneGeometry(1, 1);
    this.decalGeometry.name = 'ewa:contact-decal';
    this.decalMaterial = createDecalMaterial(this.uniforms);
    const nt = neutralAtlasTextures();
    this.neutral = { textures: nt, material: createBillboardMaterial(nt, this.uniforms, 'neutral'), compiled: true };
    this.modelSource = o.models ?? null;
    this.modelMaterial = createCreatureModelMaterial(this.uniforms);
    this.emptyGeometry.name = 'ewa:creature-model-empty';
    this.cache = new AtlasCache<AtlasEntry>(
      (e) => { this.overcount -= infoOvercountBytes(e.textures); this.keepers.delete(e.material); e.material.dispose(); disposeAtlasTextures(e.textures); },
      (e) => e.textures.bytes,
    );
  }

  setCamera(c: PerspectiveCamera): void { this.camera = c; }

  /**
   * 3D bodies on / off for one scope (the client's "Ewamons overworld" / "Ewamons in battle" settings), or for both
   * when `scope` is omitted: every live creature of that scope with a model swaps between its card and its body at once;
   * a body still loading shows the card until it lands. Off by default; no source = cards always.
   */
  setModels(on: boolean, scope?: ModelScope): void {
    for (const k of scope === undefined ? (['world', 'battle'] as const) : [scope]) this.modelsOn[k] = on;
    for (let i = 0; i < this.live.length; i++) this.live[i]!.refreshBody();
  }

  /** Whether creatures of `scope` draw their 3D bodies (models on for it and a source to load them from). */
  modelsEnabled(scope: ModelScope = 'world'): boolean { return this.modelsOn[scope] && this.modelSource !== null; }

  /**
   * The loaded body for sprite id `id`, or null: none, still loading (the billboard is re-pointed when it lands) or
   * models off. @internal
   */
  modelFor(id: string, b: CreatureBillboard): CreatureModel | null {
    if (!this.modelsEnabled(b.modelScope)) return null;
    if (this.models.has(id)) return this.models.get(id)!;
    const list = this.modelWaiting.get(id);
    if (list !== undefined) { if (!list.includes(b)) list.push(b); return null; }
    this.modelWaiting.set(id, [b]);
    void this.modelSource!.model(id).then(async (m) => {
      if (this.disposed) return;
      // perf round wave 2: a rigged body's programs (skinned layout, bone count) and its shadow-pass variants compile
      // on a keeper clone before any creature wears it, so its first frame builds nothing synchronously; the card
      // shows meanwhile, as while the GLB loaded
      if (m?.rig !== undefined && this.compile !== null) await this.compileModelKeeper(id, m);
      if (this.disposed) return;
      this.models.set(id, m);
      const waiting = this.modelWaiting.get(id) ?? [];
      this.modelWaiting.delete(id);
      for (const w of waiting) w.refreshBody();
    });
    return null;
  }

  // ---- SpritePool ------------------------------------------------------------------------------------------

  bindAtlas(set: AtlasSet): Promise<void> {
    return this.cache.bind(set.id, () => this.load(set.id, loadAtlasTextures(set, this.decoder))).then((e) => { if (e) this.resolveWaiting(set.id); });
  }

  bindAnimAtlas(set: AnimAtlasSet): Promise<void> {
    return this.cache.bind(set.id, () => this.load(set.id, loadAnimAtlasTextures(set, this.decoder))).then((e) => { if (e) this.resolveWaiting(set.id); });
  }

  bindSingle(set: AtlasSet, frame: SpriteFrame): Promise<void> {
    const key = singleKey(set.id, frame.px);
    if (!this.cache.has(key)) assertSingleBudget(this.cache.countPrefix('single:'));
    return this.cache.bind(key, () => this.load(key, loadSingleTextures(set, frame, this.decoder))).then((e) => { if (e) this.resolveWaiting(key); });
  }

  /**
   * Followers (§10.7.9): drops one bind of a single (`bindSingle(set, frame)`), leaving the full atlas `atlasId` and its
   * other singles alone; the single is freed once no billboard samples it.
   */
  releaseSingle(atlasId: string, px: readonly number[]): void {
    this.cache.release(singleKey(atlasId, px));
  }

  /** Singles bound now (`single:` keys), against `MAX_SINGLES`. */
  singlesBound(): number { return this.cache.countPrefix('single:'); }

  releaseAtlas(id: string): void {
    this.cache.release(id);
    const prefix = `single:${id}:`;
    for (const k of [...this.cache.keys()]) if (k.startsWith(prefix) && this.cache.users(k) === 0) this.cache.releaseAll(k);
  }

  acquire(d: SpriteDescriptor): CreatureBillboard {
    if (this.disposed) throw new Error('@ewa/render: SpritePool used after dispose()');
    return new CreatureBillboard(this, d);
  }

  /** The live billboards (the pool's own array: read it, never keep or mutate it). Zero allocation. */
  liveBillboards(): readonly CreatureBillboard[] { return this.live; }

  /**
   * Billboards sampling atlas `id` right now (static or flipbook; 0 when none or unknown). A released atlas stays on
   * the GPU while this is > 0, so the client's residency bookkeeping never counts it as freed (client
   * IMPLEMENTATION-NOTES "Creature textures").
   */
  atlasUsers(id: string): number { return this.cache.users(id); }

  /** Outstanding binds of atlas `id` (0 when none or unknown). */
  atlasRefs(id: string): number { return this.cache.refs(id); }

  /**
   * Bytes three's `Info.texturesSize` counts twice for the loaded sets — each map's level 0, which is both the image and
   * `mipmaps[0]` (`infoOvercountBytes`). The host subtracts it from the §50.2.2 texture metric (render
   * IMPLEMENTATION-NOTES Part 9), so a creature atlas reads its GPU bytes (`stats().bytes`), not 1.75 ×.
   */
  infoOvercountBytes(): number { return Math.max(0, this.overcount); }

  stats(): { readonly live: number; readonly atlases: number; readonly bytes: number } {
    return { live: this.live.length, atlases: this.cache.loaded(), bytes: this.cache.bytes() };
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (let i = this.live.length - 1; i >= 0; i--) this.live[i]!.dispose();
    for (const r of this.all) r.group.removeFromParent();
    this.cache.dispose();
    this.neutral.material.dispose();
    disposeAtlasTextures(this.neutral.textures);
    this.decalMaterial.dispose();
    for (const k of this.modelKeepers.values()) k.dispose();
    this.modelKeepers.clear();
    this.modelMaterial.dispose();
    this.modelSource?.dispose();
    this.emptyGeometry.dispose();
    this.warmModelGeometry?.dispose();
    this.models.clear();
    this.modelWaiting.clear();
    this.quadGeometry.dispose();
    this.decalGeometry.dispose();
    this.waiting.clear();
  }

  // ---- frame hook ------------------------------------------------------------------------------------------

  /** Per frame (host step 3): camera yaw/lean uniforms, the scaled clock, every live billboard's animation. */
  update(dtScaledMs: number): void {
    if (this.disposed) return;
    const cam = this.camera;
    if (cam !== null) {
      cam.getWorldDirection(_dir);
      this.uniforms.cameraYaw.value = Math.atan2(-_dir.x, -_dir.z);      // toward the camera (see header)
      const pitchDown = Math.asin(Math.min(1, Math.max(-1, -_dir.y)));
      this.uniforms.cameraLean.value = B.leanFraction * Math.max(0, pitchDown);
    }
    this.uniforms.animTime.value += dtScaledMs / 1000;
    for (let i = 0; i < this.live.length; i++) this.live[i]!.update(dtScaledMs);
  }

  setHarvestLevel(l: HarvestLevel): void { this.uniforms.harvestLevel.value = l; }

  /** Colourblind palettes (20-client.md §20.8.3): re-colours every live rim. */
  setTypeColors(table: Readonly<Record<TypeName, string>>): void {
    this.typeTable = validateTypeColorTable(table);
    for (let i = 0; i < this.live.length; i++) this.live[i]!.refreshTypeColor();
  }

  typeColorHex(t: TypeName): string { return this.typeTable[t] ?? TYPE_COLORS[t]; }

  /** One billboard on the neutral set, for the §10.1.2 step-8 warm-up frame (never recycled). */
  warmupObject(): Group {
    if (this.warm === null) {
      this.warm = this.makeRig();
      const ud = this.warm.ud;
      ud.rect.set(0, 0, 1, 1); ud.size.set(1, 1.6); ud.footV = 0.08;
      this.warm.quad.material = this.neutral.material;
      this.warm.group.name = 'ewa:billboard-warmup';
      // the 3D body's program compiles in the same frame (a small triangle beside the card)
      this.warmModelGeometry = warmupModelGeometry();
      this.warm.bodyMesh.geometry = this.warmModelGeometry;
      this.warm.body.visible = true;
    }
    return this.warm.group;
  }

  // ---- internals used by CreatureBillboard -----------------------------------------------------------------

  /** @internal */
  takeRig(): Rig { return this.free.pop() ?? this.makeRig(); }

  /** @internal */
  returnRig(r: Rig): void {
    r.group.removeFromParent();
    r.group.visible = true;
    r.quad.material = this.neutral.material;
    r.body.visible = false;
    r.bodyMesh.geometry = this.emptyGeometry;
    this.free.push(r);
  }

  /** @internal */
  addLive(b: CreatureBillboard): void { this.live.push(b); }

  /** @internal */
  removeLive(b: CreatureBillboard): void {
    const i = this.live.indexOf(b);
    if (i >= 0) { this.live[i] = this.live[this.live.length - 1]!; this.live.pop(); }
    for (const [k, list] of this.waiting) {
      const j = list.indexOf(b);
      if (j >= 0) { list.splice(j, 1); if (list.length === 0) this.waiting.delete(k); }
    }
    for (const list of this.modelWaiting.values()) {
      const j = list.indexOf(b);
      if (j >= 0) list.splice(j, 1);
    }
  }

  /**
   * Resolves the material for `frame`: its flipbook atlas if the frame has one and it is bound (`animated`), else its
   * atlas if bound, else a bound single (rect → the whole texture), else the neutral material with `ready = false` (the
   * billboard stays hidden and is re-pointed when the bind lands).
   * @internal
   */
  resolve(frame: SpriteFrame, flipbook = true, compiledOnly = false): { key: string; material: MeshStandardNodeMaterial; rect: readonly [number, number, number, number] | null; ready: boolean; animated: boolean } {
    // `compiledOnly` (a battler, hitch round): a bound set whose material is not compiled yet starts its compile and
    // answers not ready under its own key, so the billboard waits and is re-pointed once it is compiled
    const held = (key: string, e: AtlasEntry): { key: string; material: MeshStandardNodeMaterial; rect: null; ready: false; animated: false } | null =>
      compiledOnly && !this.compiledOrStart(key, e) ? { key, material: this.neutral.material, rect: null, ready: false, animated: false } : null;
    if (flipbook && frame.anim !== undefined && frame.anim.rects.length > 0) {
      const anim = this.cache.get(frame.anim.atlas);
      if (anim !== null) return held(frame.anim.atlas, anim) ?? { key: frame.anim.atlas, material: anim.material, rect: null, ready: true, animated: true };
    }
    const atlas = this.cache.get(frame.atlas);
    if (atlas !== null) return held(frame.atlas, atlas) ?? { key: frame.atlas, material: atlas.material, rect: frame.rect, ready: true, animated: false };
    const sk = singleKey(frame.atlas, frame.px);
    const single = this.cache.get(sk);
    if (single !== null) return held(sk, single) ?? { key: sk, material: single.material, rect: [0, 0, 1, 1], ready: true, animated: false };
    return { key: this.cache.has(sk) ? sk : frame.atlas, material: this.neutral.material, rect: null, ready: false, animated: false };
  }

  /**
   * Perf round wave 2: compiles a detached keeper of rigged body `id` (the model material, a default per-object record,
   * the billboard layers) and keeps it, so the node builds and pipelines stay cached for every creature of that body.
   */
  private async compileModelKeeper(id: string, m: CreatureModel): Promise<void> {
    if (m.rig === undefined || this.compile === null || this.modelKeepers.has(id)) return;
    const keeper = new CreatureRigPlayer(m.rig, this.modelMaterial, rigUserData() as unknown as Record<string, unknown>, `keeper:${id}`, LAYERS.billboards, LAYERS.dynamicShadow);
    keeper.root.updateMatrixWorld(true);
    this.modelKeepers.set(id, keeper);
    try { await this.compile(keeper.root); } catch { /* the first frame builds it, as before */ }
  }

  /** Hitch round: true when `e`'s material may show on a battler; else starts its keeper's compile (once) and answers false. */
  private compiledOrStart(key: string, e: AtlasEntry): boolean {
    if (this.compile === null || e.compiled === true) return true;
    if (e.compiled === undefined) {
      const keeper = new Mesh(this.quadGeometry, e.material);
      keeper.userData = rigUserData() as unknown as Record<string, unknown>;
      keeper.castShadow = true;
      keeper.receiveShadow = true;
      keeper.layers.set(LAYERS.billboards);
      keeper.layers.enable(LAYERS.dynamicShadow);
      keeper.name = 'ewa:billboard-keeper';
      this.keepers.set(e.material, keeper);
      const done = (): void => { e.compiled = true; if (!this.disposed) this.resolveWaiting(key); };
      e.compiled = this.compile(keeper).then(done, done);
    }
    return false;
  }

  /** @internal */
  use(key: string): void { this.cache.use(key); }
  /** @internal */
  unuse(key: string): void { this.cache.unuse(key); }

  /** @internal */
  wait(key: string, b: CreatureBillboard): void {
    const list = this.waiting.get(key);
    if (list === undefined) this.waiting.set(key, [b]);
    else if (!list.includes(b)) list.push(b);
  }

  private async load(_key: string, p: Promise<AtlasTextures>): Promise<AtlasEntry> {
    const textures = await p;
    if (this.upload !== null) { this.upload(textures.albedo); this.upload(textures.normal); this.upload(textures.emissive); }
    // every loaded set reaches the cache's dispose callback exactly once (released, released in flight, or pool dispose)
    this.overcount += infoOvercountBytes(textures);
    return { textures, material: createBillboardMaterial(textures, this.uniforms, _key) };
  }

  private resolveWaiting(key: string): void {
    const list = this.waiting.get(key);
    if (list === undefined) return;
    this.waiting.delete(key);
    for (const b of list) b.rebind();
  }

  private makeRig(): Rig {
    const ud = rigUserData();
    const quad = new Mesh(this.quadGeometry, this.neutral.material);
    quad.userData = ud as unknown as Record<string, unknown>;
    quad.castShadow = true;
    quad.receiveShadow = true;
    quad.layers.set(LAYERS.billboards);
    quad.layers.enable(LAYERS.dynamicShadow);   // the sun's actor shadow map (lighting/sunShadow.ts)
    quad.name = 'ewa:billboard';
    const dud: DecalUserData = { shade: 1, ewaDecal: true };
    const decal = new Mesh(this.decalGeometry, this.decalMaterial);
    decal.userData = dud as unknown as Record<string, unknown>;
    decal.quaternion.copy(_qFlat);
    decal.renderOrder = B.decalRenderOrder;
    decal.layers.set(LAYERS.decals);
    decal.castShadow = false;
    decal.receiveShadow = false;
    decal.name = 'ewa:contact-decal';
    // the 3D body shares the card's per-object record, so the model material reads the same pose / palette / flash
    const bodyMesh = new Mesh(this.emptyGeometry, this.modelMaterial);
    bodyMesh.userData = ud as unknown as Record<string, unknown>;
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    bodyMesh.layers.set(LAYERS.billboards);
    bodyMesh.layers.enable(LAYERS.dynamicShadow);
    bodyMesh.matrixAutoUpdate = false;
    bodyMesh.name = 'ewa:creature-model';
    const body = new Group();
    body.name = 'ewa:creature-body';
    body.visible = false;
    body.add(bodyMesh);
    const group = new Group();
    group.name = 'ewa:creature';
    group.add(quad, decal, body);
    const r: Rig = { group, quad, body, bodyMesh, decal, ud, dud };
    this.all.push(r);
    return r;
  }
}

/** SPEC §10.4.2 factory name used by the host wiring. */
export function createSpritePool(o: BillboardPoolOptions = {}): BillboardPool {
  return new BillboardPool(o);
}

// ---- CreatureBillboard (§10.4.2 verbatim surface + documented extras) ------------------------------------------

const _pal: PaletteValues = { hueShift: 0, satMul: 1, lightMul: 1, alphaGlow: 0, scale: 1 };

export class CreatureBillboard {
  readonly id: string;
  readonly object: Group;                                  // quad + contact decal; add to the zone/arena root
  private readonly pool: BillboardPool;
  private readonly rig: Rig;
  private readonly d: SpriteDescriptor;
  private side: 'front' | 'back' = 'front';
  private key: string | null = null;
  private ready = false;
  private readonly dims: BillboardDims = { heightM: 1.6, widthM: 1.6, yMin: 0, yMax: 1.6, decalM: 1.1 };
  private readonly phase: number;
  private clockS = 0;
  private pose: BattlerPose = 'idle';
  private poseElapsed = 0;
  private poseMs = 0;
  private readonly sample: PoseSample = { forward: 0, lift: 0, scaleY: 1, dissolve: Number.NaN };
  private readonly base = new Vector3();
  private axisX = 0;
  private axisZ = 1;
  private dissolveBase = 0;
  private isAlpha: boolean;
  private sizeMul = 1;
  private isShiny: boolean;
  private shinyPalette: ShinyPalette | null;
  private disposed = false;
  /** The bound side's flipbook (null: static rect, or its anim atlas is not bound yet). */
  private anim: SpriteAnim | null = null;
  private animTotalMs = 0;
  private animPage = -1;
  /** Flipbook clock (ms × timeScale), held while fainted; the per-id phase spreads equal species apart. */
  private animClockMs = 0;
  private readonly animPhase01: number;
  /** `setFaint(p > 0)` holds the flipbook until an explicit pose or `setFaint(0)`. */
  private faintHold = false;
  /** `setFlipbook(false)`: the static frame even when the side's flipbook is bound (a far creature; client residency). */
  private flipbookOn = true;
  /** The sprite id of the 3D body (`SpriteDescriptor.model`); null = card only. */
  private readonly modelId: string | null;
  /** The loaded body while the pool's models are on; null = the card. */
  private body: CreatureModel | null = null;
  /** A rigged body's clone and clip player (creatureRig.ts); null for a static body or the card. */
  private player: CreatureRigPlayer | null = null;
  /** Metres the feet moved (xz) since the last update: a rigged body walks while it moves. */
  private moved = 0;
  /** `setHeading`: the body's yaw (walkers); null = the pose axis, else facing the camera. */
  private heading: number | null = null;
  /** `setRigAwake(false)`: a rigged body holds its pose (a far creature standing in the world: no mixer step). */
  private rigAwake = true;
  /** Whether `setPoseAxis` was called (the battle stage): the body faces along it. */
  private axisSet = false;
  private scope: ModelScope = 'world';

  constructor(pool: SpritePool, d: SpriteDescriptor) {
    if (!(pool instanceof BillboardPool)) throw new TypeError('@ewa/render: CreatureBillboard needs the renderer\'s SpritePool');
    this.pool = pool;
    this.d = d;
    this.id = d.id;
    this.phase = bobPhase(d.id);
    this.animPhase01 = flipbookPhase01(d.id);
    this.isAlpha = d.isAlpha;
    this.isShiny = d.isShiny === true;
    this.shinyPalette = d.shinyPalette ?? null;
    this.rig = pool.takeRig();
    this.object = this.rig.group;
    this.object.name = `ewa:creature:${d.id}`;
    this.rig.ud.hurt = 0; this.rig.ud.dissolve = 0; this.rig.ud.sharp = 0; this.rig.ud.lift = 0; this.rig.ud.scaleY = 1; this.rig.ud.bob = 0; this.rig.ud.glow = 0;
    this.object.position.set(0, 0, 0);
    this.setLook(d.isAlpha, this.isShiny);
    this.refreshTypeColor();
    this.modelId = d.model ?? null;
    this.bindSide();
    pool.addLive(this);
    this.refreshBody();
  }

  // ---- §10.4.2 -----------------------------------------------------------------------------------------------

  setPosition(x: number, y: number, z: number): void {
    const step = Math.hypot(x - this.base.x, z - this.base.z);
    if (step < 2) this.moved += step;   // a longer jump is a placement, not a walk
    this.base.set(x, y, z);
    this.applyTransform();
  }

  setFacing(side: 'front' | 'back'): void {
    if (side === this.side) return;
    this.side = side;
    this.bindSide();
  }

  setSharp(on: boolean): void { this.rig.ud.sharp = on ? 1 : 0; }

  setPose(p: BattlerPose, ms: number): void {
    const def = POSES[p] ?? POSES.idle;
    this.pose = p;
    this.faintHold = false;
    this.poseElapsed = 0;
    this.poseMs = poseDurationMs(p, ms);
    if (def.flash) this.setHurt(1);
    this.applyPose();
    this.player?.setPose(p, this.poseMs);
  }

  setHurt(strength: number): void {
    const s = Number.isFinite(strength) ? Math.min(1, Math.max(0, strength)) : 0;
    this.rig.ud.hurt = Math.max(this.rig.ud.hurt, s);
  }

  setFaint(progress: number): void {
    const p = Number.isFinite(progress) ? Math.min(1, Math.max(0, progress)) : 0;
    if (!Number.isNaN(this.sample.dissolve)) { this.pose = 'idle'; this.poseMs = 0; samplePose('idle', 1, this.sample); }
    this.dissolveBase = p;
    this.faintHold = p > 0;
    this.applyPose();
    this.player?.setFaint(p);
  }

  /** `isShiny` (Phase D4, optional) and `shinyPalette` (2026-10-26, optional) keep the current ones when omitted. */
  setLook(isAlpha: boolean, isShiny: boolean = this.isShiny, shinyPalette: ShinyPalette | null = this.shinyPalette): void {
    this.isAlpha = isAlpha;
    this.isShiny = isShiny;
    this.shinyPalette = shinyPalette;
    paletteFor(isAlpha, _pal, isShiny, shinyPalette);
    const ud = this.rig.ud;
    ud.hueShift = _pal.hueShift; ud.satMul = _pal.satMul; ud.lightMul = _pal.lightMul; ud.alphaGlow = _pal.alphaGlow;
    this.applyDims();
  }

  /** Idle bob, flash decay, pose tween, flipbook page — scalar writes only. The pool calls it every frame. */
  update(dtMs: number): void {
    if (this.disposed) return;
    const dt = Number.isFinite(dtMs) && dtMs > 0 ? dtMs : 0;
    this.clockS += dt / 1000;
    if (!this.animPaused) this.animClockMs += dt;
    if (this.anim !== null) this.applyAnimPage();
    const ud = this.rig.ud;
    ud.bob = bobOffset(this.dims.heightM, this.clockS, this.phase);
    ud.hurt = decayHurt(ud.hurt, dt);
    if (this.poseMs > 0) {
      this.poseElapsed += dt;
      if (this.poseElapsed >= this.poseMs) this.poseElapsed = this.poseMs;
      this.applyPose();
      if (this.poseElapsed >= this.poseMs) this.poseMs = 0;
    }
    if (this.player !== null && this.rigAwake) this.player.update(dt / 1000, this.moved);
    this.moved = 0;
    if (this.body !== null) this.applyBody();
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.dropPlayer();
    if (this.key !== null && this.ready) this.pool.unuse(this.key);
    this.pool.removeLive(this);
    this.pool.returnRig(this.rig);
  }

  // ---- extras (documented in IMPLEMENTATION-NOTES "Part 3") -----------------------------------------------------

  /** Unit xz direction toward the foe: lunges move along it, recoils against it. */
  setPoseAxis(x: number, z: number): void {
    const l = Math.hypot(x, z);
    if (l < 1e-6) return;
    this.axisX = x / l; this.axisZ = z / l;
    this.axisSet = true;
    this.applyTransform();
  }

  /**
   * The 3D body's heading (radians about +Y; 0 faces +Z, `atan2(dx, dz)` of a walk): a walker faces where it goes.
   * null = back to the pose axis, or to facing the camera. The card ignores it.
   */
  setHeading(yaw: number | null): void {
    this.heading = yaw !== null && Number.isFinite(yaw) ? yaw : null;
    if (this.body !== null) this.applyBody();
  }

  /** Which of the pool's 3D-bodies switches this creature follows (default 'world'; battlers set 'battle'). */
  setModelScope(s: ModelScope): void {
    if (s === this.scope) return;
    this.scope = s;
    this.refreshBody();
    // hitch round: a battler shows only a compiled material (the pool's `compile`): re-resolve the side already bound
    if (s === 'battle' && this.ready) this.bindSide();
  }

  get modelScope(): ModelScope { return this.scope; }

  /** @internal Re-reads the pool's models switch and this creature's body (a bind landed or the switch changed). */
  refreshBody(): void {
    if (this.disposed) return;
    const m = this.modelId === null ? null : this.pool.modelFor(this.modelId, this);
    if (m !== this.body) this.dropPlayer();
    this.body = m;
    if (m !== null) {
      if (m.rig !== undefined) {
        if (this.player === null) {
          this.player = new CreatureRigPlayer(m.rig, this.pool.modelMaterial, this.rig.ud as unknown as Record<string, unknown>, this.id, LAYERS.billboards, LAYERS.dynamicShadow);
          this.rig.body.add(this.player.root);
          if (this.pose !== 'idle' && this.poseMs > 0) this.player.setPose(this.pose, this.poseMs);
          if (this.faintHold) this.player.setFaint(this.dissolveBase);
        }
        this.rig.bodyMesh.visible = false;
      } else {
        this.rig.bodyMesh.geometry = m.geometry;
        this.rig.bodyMesh.matrix.copy(m.matrix);
        this.rig.bodyMesh.matrixWorldNeedsUpdate = true;
        this.rig.bodyMesh.visible = true;
      }
      this.applyBody();
    }
    this.applyVisibility();
  }

  /** The rigged body's clip player (null: a static body, the card, or no clips). */
  get rigPlayer(): CreatureRigPlayer | null { return this.player; }

  private dropPlayer(): void {
    if (this.player === null) return;
    this.player.dispose();
    this.player = null;
    this.rig.bodyMesh.visible = true;
  }

  /** Terrain normal under the feet (`TerrainCollider.normal`): the contact decal lies on it. */
  setGroundNormal(nx: number, ny: number, nz: number): void {
    _n.set(nx, ny, nz);
    if (_n.lengthSq() < 1e-8) _n.set(0, 1, 0);
    _n.normalize();
    this.rig.decal.quaternion.setFromUnitVectors(_up, _n).multiply(_qFlat);
  }

  refreshTypeColor(): void {
    hexToLinearInto(this.pool.typeColorHex(this.d.types[0]), this.rig.ud.typeColor);
  }

  /**
   * A battle-form aura's rim (stage/aura.ts): the rim light takes linear `r, g, b` (HDR; the rim term multiplies it by
   * 0.6 at the silhouette's edge) in place of the type colour. `refreshTypeColor` restores it. Scalar writes.
   */
  setRimColor(r: number, g: number, b: number): void {
    if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) this.rig.ud.typeColor.setRGB(r, g, b);
  }

  /** Evolution glow 0..1: a white silhouette of the card's own alpha (§10.7.5 evolution sequence). Scalar write. */
  setGlow(v: number): void { this.rig.ud.glow = Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0; }

  /**
   * Shows / hides the card and its contact decal without touching the pose or the bind (the evolution sequence's
   * silhouette swaps): a visibility flag, so no program, material or binding changes.
   */
  setShown(on: boolean): void { this.object.visible = on; }

  /**
   * Whether the shown side may play its flipbook (default true). `false` re-points the card to its static frame and stops
   * sampling (and waiting for) the flipbook atlas, so a released flipbook leaves the GPU while the card stays up — the
   * client's residency turns it off for a creature too far away to be on screen (client IMPLEMENTATION-NOTES "Creature
   * textures"). `true` plays it again once its atlas is bound (the same one still → flipbook re-point as a bind).
   */
  setFlipbook(on: boolean): void {
    if (on === this.flipbookOn) return;
    this.flipbookOn = on;
    if (!this.disposed) this.bindSide();
  }

  /**
   * Whether a rigged body steps its clips (default true). `false` holds the pose it stands in and skips the mixer, so a
   * creature standing far from the player (a trainer's partner, an ambient creature) costs no per-frame animation. The
   * card's flipbook is `setFlipbook`; the client turns both off together past its far distance.
   */
  setRigAwake(on: boolean): void { this.rigAwake = on; }
  /** Ewa Utopia's free flight: a rigged body loops its `fly` clip (its wings beat) while `on`. */
  setFlying(on: boolean): void { this.player?.setFlying(on); }

  /** Whether a rigged body steps its clips (`setRigAwake`). */
  get rigIsAwake(): boolean { return this.rigAwake; }

  /** Uniform scale of the card about its foot point (the evolution sequence's silhouette "pop"); 1 = the §10.4.3 size. */
  setSizeMul(k: number): void {
    const v = Number.isFinite(k) && k > 0 ? k : 1;
    if (v === this.sizeMul) return;
    this.sizeMul = v;
    this.applyDims();
  }

  get descriptor(): SpriteDescriptor { return this.d; }
  get heightM(): number { return this.dims.heightM; }
  /** Card width (m) at the §10.4.3 size (before `setSizeMul`). */
  get widthM(): number { return this.dims.widthM; }
  get facing(): 'front' | 'back' { return this.side; }
  get currentPose(): BattlerPose { return this.pose; }
  get isDisposed(): boolean { return this.disposed; }
  get dissolve(): number { return this.rig.ud.dissolve; }
  get userDataRecord(): Readonly<BillboardUserData> { return this.rig.ud; }
  /** Whether the atlas material is bound (false while the atlas bind is in flight; the card is hidden). */
  get bound(): boolean { return this.ready; }
  /** Whether the shown side plays its flipbook (its anim atlas is bound). */
  get animated(): boolean { return this.anim !== null; }
  /** Whether the 3D body is drawn in place of the card. */
  get hasBody(): boolean { return this.body !== null; }
  /** Whether the side may play its flipbook (`setFlipbook`). */
  get flipbookEnabled(): boolean { return this.flipbookOn; }
  /** The flipbook page shown (−1 when static). */
  get animFrame(): number { return this.anim !== null ? this.animPage : -1; }
  /** Whether the flipbook clock is held: the faint pose, or a `setFaint(p > 0)` not yet cleared by a pose or `setFaint(0)`. */
  get animPaused(): boolean { return this.pose === 'faint' || this.faintHold; }

  /** WORLD position of the top of the sprite (HUD bar anchor). Zero allocation. */
  topWorld(out: Vector3): Vector3 {
    this.object.getWorldPosition(out);
    out.y += (this.body !== null ? this.bodyHeightM() * this.rig.ud.scaleY : this.dims.yMax) + this.rig.ud.lift;
    return out;
  }

  /** Whether the billboard is in the scene and drawn: attached under a `Scene` with every ancestor visible. */
  isShown(): boolean {
    let o: Object3D | null = this.object;
    while (o !== null) {
      if (!o.visible) return false;
      if ((o as Object3D & { isScene?: boolean }).isScene === true) return true;
      o = o.parent;
    }
    return false;
  }

  /** WORLD position of the feet (the setPosition point in the parent's space, without pose offsets). */
  feet(out: Vector3): Vector3 {
    out.copy(this.base);
    const parent = this.object.parent;
    if (parent !== null) { parent.updateWorldMatrix(true, false); parent.localToWorld(out); }
    return out;
  }

  /** @internal re-point after an atlas bind landed. */
  rebind(): void { if (!this.disposed) this.bindSide(); }

  // ---- internals -----------------------------------------------------------------------------------------------

  private frame(): SpriteFrame { return this.side === 'front' ? this.d.front : this.d.back; }

  private bindSide(): void {
    const fr = this.frame();
    const r = this.pool.resolve(fr, this.flipbookOn, this.scope === 'battle');
    if (this.key !== null && this.ready) this.pool.unuse(this.key);
    this.key = r.key;
    this.ready = r.ready;
    this.rig.quad.material = r.material;
    const ud = this.rig.ud;
    this.anim = r.animated ? fr.anim! : null;
    this.animPage = -1;
    if (r.ready) {
      this.pool.use(r.key);
      if (this.anim !== null) {
        this.animTotalMs = flipbookTotalMs(this.anim.delaysMs);
        const r0 = this.anim.rects[0]!;
        ud.dissolveCells.set(B.dissolveCellsPerFrame / Math.max(1e-6, r0[2] - r0[0]), B.dissolveCellsPerFrame / Math.max(1e-6, r0[3] - r0[1]));
        this.applyAnimPage();
      } else {
        const rect = r.rect ?? fr.rect;
        ud.rect.set(rect[0], rect[1], rect[2], rect[3]);
        ud.dissolveCells.set(B.dissolveCells, B.dissolveCells);
        // the static frame shows until the flipbook's atlas lands, then the side re-points once
        if (fr.anim !== undefined && this.flipbookOn) this.pool.wait(fr.anim.atlas, this);
      }
    } else {
      this.pool.wait(r.key, this);
    }
    this.applyDims();
    this.applyVisibility();
  }

  /** The flipbook page for the current clock; writes the rect only when the page changes. Zero allocation. */
  private applyAnimPage(): void {
    const a = this.anim!;
    const page = flipbookFrame(a.delaysMs, this.animTotalMs, this.animClockMs + this.animPhase01 * this.animTotalMs);
    if (page === this.animPage) return;
    this.animPage = page;
    const r = a.rects[page]!;
    this.rig.ud.rect.set(r[0], r[1], r[2], r[3]);
  }

  private applyDims(): void {
    billboardDims(this.frame(), this.d.heightM, this.isAlpha, this.dims, cardBodyV(this.d.front, this.d.back, this.side, this.d.backFullHeight === true));
    const ud = this.rig.ud;
    ud.size.set(this.dims.widthM * this.sizeMul, this.dims.heightM * this.sizeMul);
    this.rig.quad.frustumCulled = this.dims.heightM * this.sizeMul * (this.isAlpha ? B.alphaScale : 1) <= B.cullMaxM;
    ud.footV = this.frame().footV;
    this.rig.decal.scale.set(this.dims.decalM, this.dims.decalM, 1);
  }

  private applyPose(): void {
    const t = this.poseMs > 0 ? this.poseElapsed / this.poseMs : 1;
    samplePose(this.pose, t, this.sample);
    const ud = this.rig.ud;
    ud.scaleY = this.sample.scaleY;
    ud.lift = this.sample.lift;
    if (!Number.isNaN(this.sample.dissolve)) this.dissolveBase = this.sample.dissolve;
    ud.dissolve = this.dissolveBase;
    this.rig.dud.shade = 1 - this.dissolveBase;
    this.applyTransform();
    this.applyVisibility();
  }

  private applyTransform(): void {
    const fw = this.sample.forward;
    this.object.position.set(this.base.x + this.axisX * fw, this.base.y, this.base.z + this.axisZ * fw);
  }

  private applyVisibility(): void {
    const shown = this.dissolveBase < 0.999;
    const body = this.body !== null;
    this.rig.quad.visible = !body && this.ready && shown;
    this.rig.body.visible = body && shown;
    this.rig.decal.visible = (body || this.ready) && shown;
  }

  /** The body stands the creature's height (× 1.12 for an alpha, × `setSizeMul`); the GLB is 1 m tall. */
  private bodyHeightM(): number {
    const m = Number.isFinite(this.d.heightM) && this.d.heightM > 0 ? this.d.heightM : 1;
    return m * (this.isAlpha ? B.alphaScale : 1) * this.sizeMul;
  }

  /** The body's pose (lift, squash, bob), size and heading. Scalar writes; per frame while a body is shown. */
  private applyBody(): void {
    const ud = this.rig.ud;
    const s = this.bodyHeightM();
    const b = this.rig.body;
    // a rigged body moves itself (its clips): the card's idle bob on top of them reads as shaking
    b.position.set(0, (this.player !== null ? 0 : ud.bob) + ud.lift, 0);
    b.scale.set(s, s * ud.scaleY, s);
    let yaw: number;
    if (this.heading !== null) yaw = this.heading;
    else if (this.axisSet) yaw = Math.atan2(this.axisX, this.axisZ);
    else {
      // face the camera (a front) or turn away from it (a back), with the sprites' three-quarter turn
      const toCam = this.pool.uniforms.cameraYaw.value;
      yaw = this.side === 'front' ? toCam + CREATURE_MODEL.frontTurn : toCam + Math.PI - CREATURE_MODEL.frontTurn;
    }
    b.rotation.y = yaw;
  }
}
