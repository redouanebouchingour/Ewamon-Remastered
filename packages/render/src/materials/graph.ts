/**
 * SPEC §10.2.4 — the one material graph, `buildSurfaceGraph(def, maps, params, u)`, plus the §10.5.6
 * water variant (class 'water' is a library material too: builders never construct materials,
 * §10.0.3 rule 3).
 *
 * Deviations from the SPEC's TSL block, each recorded in IMPLEMENTATION-NOTES.md:
 *
 * 1. Per-surface numbers are UNIFORMS, not constants. three 0.186 dedupes GPU programs by WGSL source
 *    (`Pipelines.programs.{vertex,fragment}` keyed by shader text) and TSL inlines constants into the
 *    text, so `color(def.albedo)` / `float(def.roughness)` would compile one program per surface
 *    (83 + shadow variants > the 96-program cap, §50.2.2). With uniforms, surfaces of the same
 *    *structure* (class × triplanar × wind × wetness × alphaTest × clearcoat × emissive) share code.
 * 2. `colorNode` is `vec4(rgb, alb.a)`, not a vec3: alpha testing reads `diffuseColor.a` and the shadow
 *    pass multiplies by `colorNode.a` (`Renderer._getShadowNodes`), so cards need the albedo alpha.
 * 3. The level-2 normal is `normalView` (view space), not `normalGeometry` (object space):
 *    `normalMap()` returns a view-space normal and `NodeMaterial.normalNode` is consumed in view space.
 * 4. Albedo / roughness / metalness are `map × scale + bias` with per-material uniforms. While the
 *    neutral placeholder is bound the scale is 0 and the bias is the SurfaceDef value (the placeholder
 *    renders as the surface's base colour/roughness); once the baked set is bound the scale is 1 and
 *    the bias 0 (the bake writes absolute values, §40.3.6). The SPEC's `alb × color(def.albedo)` and
 *    `orm.g × def.roughness × 2` would double-apply the base values to baked maps. Re-binding writes
 *    uniforms only: no new program.
 * 5. UV tiling: the builder emits UVs in metres (cards: 0..1 over the card, metres = 1); the shader
 *    multiplies by `tileScale = 1 / metres` from the manifest, which makes UV tiling world-constant like
 *    the triplanar path (§40.3.2 "repeat is world-constant in the shader").
 * 6. Cheap feature flags are uniforms too (wetness response, emissive / emissive-from-albedo, forced
 *    harvest level, clearcoat values, card wind amplitude, card back-face tint), so the program set is
 *    one per `surfaceStructure()` — {standard, card, water} × triplanar × trunk wind — not one
 *    per feature combination. Measured in the sandbox: this halves the library's programs.
 * 7. No clearcoat lobe (2026-10-25, performance; IMPLEMENTATION-NOTES "Cheaper shadows and reflections"): the
 *    `physical` class and every `clearcoat` def render on the standard graph. The coat's gloss folds into the base
 *    roughness instead, `rough → mix(rough, coat.roughness, sat(coat amount × COAT_GLOSS))` with the coat amount `mix(base, wet, wetness)`
 *    (uniforms; zeros for every other surface). The physical program ran a second BRDF for the sun, the environment
 *    and every looped local light on every cobble and roof fragment; its two structures (`physical`, `physical+tri`)
 *    are gone. Water stays a `MeshPhysicalNodeMaterial`.
 */
import { Color, DoubleSide, FrontSide, MeshPhysicalNodeMaterial, MeshStandardNodeMaterial, Vector3, Vector4 } from 'three/webgpu';
import type { Node, TextureNode, UniformNode } from 'three/webgpu';
import {
  attribute, bool, cameraPosition, distance, exp, float, frontFacing, luminance, max, mix, normalMap, normalView, oneMinus, positionLocal, positionWorld, smoothstep, uniform, uv, vec2, vec3, vec4, vertexColor,
} from 'three/tsl';
import { harvestBlend, harvestDrain, type SharedUniforms } from './harvest.js';
import { cloudShade } from './clouds.js';
import { WEATHER_SURFACE, weatherSurface } from './weatherSurface.js';
import { waterLife } from './waterLife.js';
import { waterBackdropColor } from './waterBackdrop.js';
import { addDepthTwin } from './depthTwin.js';
import { dimMoonEdge } from './moonEdge.js';
import { occlusionKeep } from './occlusion.js';
import type { SurfaceDef, SurfaceExtras } from './surfaces.js';
import { terrainEdgeKeep, terrainEdgeShade } from './terrainEdge.js';
import { surfaceUniform } from '../perPass.js';
import { mapAt, triplanarSample } from './triplanar.js';
import { WINDOW_LOOK, paneFalloff, windowGlowOf, windowNode } from './windows.js';
import { mirrorLight } from './waterMirror.js';
import { gustField, windDisplace, type WindParams } from './wind.js';

export type SurfaceMaterial = MeshStandardNodeMaterial | MeshPhysicalNodeMaterial;

/** The material's three base texture nodes; the library re-points them by assigning `.value`. */
export interface SurfaceMaps {
  readonly albedo: TextureNode;
  readonly orm: TextureNode;
  readonly normal: TextureNode;
}

/** Per-material uniforms (see deviations 1, 4 and 6 in the header). */
export interface SurfaceParams {
  readonly albedoScale: UniformNode<'vec3', Vector3>;
  readonly albedoBias: UniformNode<'vec3', Vector3>;
  readonly roughScale: UniformNode<'float', number>;
  readonly roughBias: UniformNode<'float', number>;
  readonly metalScale: UniformNode<'float', number>;
  readonly metalBias: UniformNode<'float', number>;
  readonly tileScale: UniformNode<'float', number>;
  /** Linear emissive colour × intensity; (0,0,0) for non-emissive surfaces. */
  readonly emissive: UniformNode<'vec3', Vector3>;
  /** 1 → emissive is `albedo × emissive` (stained glass per-texel mask); 0 → constant emissive. */
  readonly emissiveFromAlbedo: UniformNode<'float', number>;
  /** What shines behind a pane of this glass when its window is lit (linear × intensity, `windows.ts`); 0 for everything else. */
  readonly windowGlow: UniformNode<'vec3', Vector3>;
  /** Light from a lit window on what stands before it (the sill): shares of its own colour; 0 for glass. */
  readonly windowSpill: UniformNode<'vec3', Vector3>;
  /** 1 when the surface responds to weather wetness (`SurfaceDef.wetness`), else 0. */
  readonly wetResponse: UniformNode<'float', number>;
  /** 1 → always render at harvest level 2 (`unmade_stone`), else 0. */
  readonly forceHarvest: UniformNode<'float', number>;
  /** Clearcoat base / wet / roughness, folded into the base roughness (deviation 7; zeros when the def has no clearcoat). */
  readonly clearcoat: { readonly base: UniformNode<'float', number>; readonly wet: UniformNode<'float', number>; readonly roughness: UniformNode<'float', number> };
  /** Cards always carry wind (amplitude 0 when the def has none); standard surfaces only when the def has trunk wind. */
  readonly wind: WindParams | null;
  readonly transmission: UniformNode<'float', number> | null;
  /** §10.7.8 water life (water graph only): shore foam and caustics strengths (`SurfaceExtras.foam` / `.caustics`) */
  readonly foam: UniformNode<'float', number> | null;
  readonly caustics: UniformNode<'float', number> | null;
  /** Card back-face multiplier; (1,1,1) = no tint. */
  readonly backTint: UniformNode<'vec3', Vector3>;
  /**
   * M3 review fixes (art): a per-zone re-tone of a card surface — rgb = the target colour divided by the surface's
   * base luminance (so a texel of mean luminance lands on the target), w = the blend (0 = the baked albedo). The grass
   * card (tufts, tall grass, grass clumps) reads straw on salt sand, ash-brown on cinder, frosted on snow
   * (`Palette.grassTone`, set by the zone system with the palette). A uniform: no program changes.
   */
  readonly tone: UniformNode<'vec4', Vector4>;
  /** The same for a stone (`applyTone`): what its albedo scale and bias are multiplied by. No uniform of its own. */
  readonly dye: Vector3;
  /** The surface's own albedo (linear): a vertex colour that differs from it is paint (`zone/geo.ts` `Parts.paint`). */
  readonly own: UniformNode<'vec3', Vector3>;
  /** How far the baked occlusion is lifted, with the colour (`SurfaceExtras.albedoSoft`). */
  readonly aoSoft: UniformNode<'float', number>;
}

/** `physical` is no longer produced (deviation 7); kept so an old structure key still reads. */
export type GraphKind = 'standard' | 'physical' | 'card' | 'water';

/** The only surface properties that change the generated program (everything else is a uniform). */
export interface SurfaceStructure { readonly kind: GraphKind; readonly triplanar: boolean; readonly trunkWind: boolean }

export function surfaceStructure(def: SurfaceDef): SurfaceStructure {
  const kind: GraphKind = def.cls === 'water' ? 'water' : def.cls === 'card' ? 'card' : 'standard';   // no clearcoat lobe (deviation 7)
  const solid = kind === 'standard';
  return {
    kind,
    triplanar: solid && def.triplanar,
    trunkWind: solid && def.wind !== null && !def.wind.stiffnessFromUv,
  };
}

export function structureKey(s: SurfaceStructure): string {
  return `${s.kind}${s.triplanar ? '+tri' : ''}${s.trunkWind ? '+wind' : ''}`;
}

/** Default tile size in metres when the manifest does not (yet) provide `metres` (§40.3.6 values). */
export function defaultMetres(def: SurfaceDef): number {
  if (def.triplanar) return 3;
  if (def.cls === 'card' || def.cls === 'emissive') return 1;
  if (def.cls === 'water') return 4;
  return 2;
}

const _c = new Color();

/** sRGB hex → linear working-space RGB (ColorManagement converts on `setStyle`). */
export function linearRgb(hex: string, out: Vector3 = new Vector3()): Vector3 {
  _c.set(hex);
  return out.set(_c.r, _c.g, _c.b);
}

export function createSurfaceParams(def: SurfaceDef, extras: SurfaceExtras): SurfaceParams {
  const s = surfaceStructure(def);
  const emissiveColor = def.emissive
    ? (extras.emissiveFromAlbedo
      ? new Vector3(def.emissive.intensity, def.emissive.intensity, def.emissive.intensity)
      : linearRgb(def.emissive.color).multiplyScalar(def.emissive.intensity))
    : new Vector3(0, 0, 0);
  const glow = windowGlowOf(def.id);
  const cc = def.clearcoat ?? { base: 0, wet: 0, roughness: 0 };
  const wind: WindParams | null = s.kind === 'card'
    ? { amplitude: surfaceUniform(def.wind?.amplitude ?? 0), frequency: surfaceUniform(def.wind?.frequency ?? 1.9), stiffnessFromUv: true, push: surfaceUniform(extras.pushable === true ? 1 : 0) }
    : s.trunkWind && def.wind
      ? { amplitude: surfaceUniform(def.wind.amplitude), frequency: surfaceUniform(def.wind.frequency), stiffnessFromUv: false }
      : null;
  return {
    albedoScale: surfaceUniform(new Vector3(0, 0, 0)),
    albedoBias: surfaceUniform(linearRgb(def.albedo)),
    roughScale: surfaceUniform(0),
    roughBias: surfaceUniform(def.roughness),
    metalScale: surfaceUniform(0),
    metalBias: surfaceUniform(def.metalness),
    tileScale: surfaceUniform(1 / defaultMetres(def)),
    emissive: surfaceUniform(emissiveColor),
    emissiveFromAlbedo: surfaceUniform(extras.emissiveFromAlbedo ? 1 : 0),
    windowGlow: surfaceUniform(new Vector3(...(glow ?? [0, 0, 0]))),
    windowSpill: surfaceUniform(new Vector3(...(glow !== null || def.cls === 'emissive' ? [0, 0, 0] as const : WINDOW_LOOK.spill))),
    wetResponse: surfaceUniform(def.wetness ? 1 : 0),
    forceHarvest: surfaceUniform(extras.alwaysHarvested ? 1 : 0),
    clearcoat: { base: surfaceUniform(cc.base), wet: surfaceUniform(cc.wet), roughness: surfaceUniform(cc.roughness) },
    wind,
    transmission: s.kind === 'water' ? surfaceUniform(extras.transmission ?? 0.6) : null,
    foam: s.kind === 'water' ? surfaceUniform(extras.foam ?? 0.6) : null,
    caustics: s.kind === 'water' ? surfaceUniform(extras.caustics ?? 0.6) : null,
    backTint: surfaceUniform(extras.backfaceTint && def.doubleSide ? linearRgb(extras.backfaceTint).multiplyScalar(2.2) : new Vector3(1, 1, 1)),
    tone: surfaceUniform(new Vector4(1, 1, 1, 0)),
    dye: new Vector3(1, 1, 1),
    own: surfaceUniform(linearRgb(def.albedo)),
    aoSoft: surfaceUniform(extras.albedoSoft ?? 0),
  };
}

/** Rec. 709 luminance of a linear colour. */
export function luminanceOf(v: Vector3): number {
  return 0.2126 * v.x + 0.7152 * v.y + 0.0722 * v.z;
}

/**
 * Writes `tone` (see `SurfaceParams.tone`): `hex` null (or amount 0) restores the baked albedo. The target is divided by
 * the surface's base luminance, so the re-toned texture keeps its own light / dark structure around the target colour.
 * Only a card's shader reads it. Any other surface is dyed through its albedo's scale and bias: its base colour becomes `hex`, and
 * what differs from the base (a joint, a patch of lichen) goes the same way.
 */
export function applyTone(p: SurfaceParams, def: SurfaceDef, hex: string | null, amount = 1): void {
  if (def.cls !== 'card') {
    const own = linearRgb(def.albedo); const to = hex === null || amount <= 0 ? own : linearRgb(hex); const k = Math.min(1, Math.max(0, amount));
    p.albedoScale.value.divide(p.dye); p.albedoBias.value.divide(p.dye);
    p.dye.set(1 + (to.x / Math.max(1e-3, own.x) - 1) * k, 1 + (to.y / Math.max(1e-3, own.y) - 1) * k, 1 + (to.z / Math.max(1e-3, own.z) - 1) * k);
    p.albedoScale.value.multiply(p.dye); p.albedoBias.value.multiply(p.dye);
    return;
  }
  if (hex === null || amount <= 0) { p.tone.value.set(1, 1, 1, 0); return; }
  const ref = Math.max(1e-3, luminanceOf(linearRgb(def.albedo)));
  const t = linearRgb(hex);
  p.tone.value.set(t.x / ref, t.y / ref, t.z / ref, Math.min(1, amount));
}

/** Uniform values while the neutral placeholder set is bound (deviation 4). */
export function applyPlaceholderParams(p: SurfaceParams, def: SurfaceDef): void {
  p.albedoScale.value.set(0, 0, 0);
  linearRgb(def.albedo, p.albedoBias.value).multiply(p.dye);
  p.roughScale.value = 0; p.roughBias.value = def.roughness;
  p.metalScale.value = 0; p.metalBias.value = def.metalness;
}

/** What `SurfaceExtras.matte` draws the roughness to. */
const MATTE_ROUGH = 0.9;

/** Uniform values once the baked set is bound (deviation 4); `metres` from the manifest entry. */
export function applyBakedParams(p: SurfaceParams, def: SurfaceDef, metres: number, albedoCal: number | readonly [number, number, number] = 1, albedoSoft = 0, matte = 0): void {
  if (typeof albedoCal === 'number') p.albedoScale.value.set(albedoCal, albedoCal, albedoCal); else p.albedoScale.value.set(...albedoCal);   // M3 review fixes: high-albedo calibration (SurfaceExtras.albedoCal)
  linearRgb(def.albedo, p.albedoBias.value).multiply(p.albedoScale.value).multiplyScalar(albedoSoft);   // SurfaceExtras.albedoSoft
  p.albedoScale.value.multiplyScalar(1 - albedoSoft).multiply(p.dye);
  p.albedoBias.value.multiply(p.dye);
  p.roughScale.value = 1 - matte; p.roughBias.value = matte * MATTE_ROUGH;   // SurfaceExtras.matte
  p.metalScale.value = def.metalness > 0 ? 1 - matte : 0; p.metalBias.value = 0;   // §10.2.4: orm.b × (metal > 0 ? 1 : 0)
  p.tileScale.value = 1 / (metres > 0 ? metres : defaultMetres(def));
}

/**
 * Deviation 7: how strongly the coat amount pulls the base roughness to the coat's. Above 1 because the lost lobe was a
 * second highlight on top of the base, not a blend: a wet cobble (coat 0.25) lands at ~0.22, a soaked roof at its 0.18.
 */
export const COAT_GLOSS = 3;

/** §10.2.4, the one graph for classes standard / physical / card / emissive. */
export function buildSurfaceGraph(def: SurfaceDef, _extras: SurfaceExtras, maps: SurfaceMaps, p: SurfaceParams, u: SharedUniforms): SurfaceMaterial {
  const st = surfaceStructure(def);
  if (st.kind === 'water') return buildWaterGraph(def, maps, p, u);

  const m: SurfaceMaterial = new MeshStandardNodeMaterial();

  const h: Node<'float'> = max(harvestBlend(u) as Node<'float'>, p.forceHarvest);
  const uvN = uv().mul(p.tileScale);
  const sample = (base: TextureNode): Node<'vec4'> => (st.triplanar ? triplanarSample(base, p.tileScale) : mapAt(base, uvN)) as Node<'vec4'>;
  const alb = sample(maps.albedo);
  const orm = sample(maps.orm);
  const nrm = sample(maps.normal);

  // Pillar 2 vs harvested: the SAME graph, blended by one uniform.
  let rgb: Node<'vec3'> = alb.rgb.mul(p.albedoScale).add(p.albedoBias);
  // paint (zone/geo.ts `Parts.paint`): the vertex colour is the surface's own albedo unless a builder painted it
  // (paint takes the texture's light and dark, not its hue: a blue door is blue whatever the wood was)
  let tint: Node<'vec3'> | null = null;
  if (!def.triplanar) {
    const off = vertexColor().rgb.sub(p.own).abs();
    const painted = off.x.add(off.y).add(off.z).greaterThan(0.004).select(float(1), float(0));
    rgb = mix(rgb, vertexColor().rgb.mul(luminance(rgb).div(luminance(p.own))), painted) as Node<'vec3'>;
    if (def.cls === 'emissive') tint = mix(vec3(1, 1, 1), vertexColor().rgb.div(p.own.max(0.001)), painted) as Node<'vec3'>;   // painted glass colours the light in it
  }
  if (st.kind === 'card') {
    rgb = mix(rgb, vec3(luminance(rgb)).mul(p.tone.xyz), p.tone.w) as Node<'vec3'>;                 // per-zone re-tone (M3 review fixes)
    rgb = frontFacing.select(rgb, rgb.mul(p.backTint)) as Node<'vec3'>;                             // leaf subsurface tint (§10.2.2)
  }
  // §10.7.8 weather on the ground: wet darkening and puddles (flat, wet-responding surfaces), frost under hail
  const ws = weatherSurface(u, st.kind === 'card' ? float(0) : p.wetResponse, h);
  const lit = harvestDrain(mix(rgb, vertexColor().rgb, h) as Node<'vec3'>, h).mul(cloudShade(u, h)).mul(ws.dark);   // level 2 = flat vertex colour, drained; §10.7.8 cloud shadows
  const win = st.kind === 'standard' ? windowNode(uv().x as Node<'float'>, u.timeOfDay) : null;
  const face = mix(lit, ws.frostColor, ws.frost).mul(def.triplanar ? terrainEdgeShade() : vec3(1, 1, 1));
  // a lit pane is its lamp, not what falls on it (only glass has a glow, so only glass gives way)
  m.colorNode = vec4(win === null ? face : face.mul(oneMinus(max(win.x.mul(1 - WINDOW_LOOK.dark), win.y.mul(1 - WINDOW_LOOK.own)).mul(p.windowGlow.x.min(1)).saturate())), alb.a);
  m.normalNode = mix(mix(tangentNormal(nrm.rgb, float(1)), normalView, h), normalView, ws.puddle).normalize();   // level 2 / a puddle = geometry normal
  const rough = mix(orm.g.mul(p.roughScale).add(p.roughBias), float(0.95), h);                    // level 2 = flat rough
  const wetRough = rough.mul(mix(float(1), float(0.45), u.wetness.mul(p.wetResponse)));            // wet → × 0.45
  // deviation 7: the coat's gloss as base roughness (a coat amount of 0 leaves `wetRough` as it is)
  const coat = mix(p.clearcoat.base, p.clearcoat.wet, u.wetness).mul(oneMinus(h));
  const coated = mix(wetRough, p.clearcoat.roughness, coat.mul(COAT_GLOSS).saturate());
  m.roughnessNode = mix(mix(coated, float(WEATHER_SURFACE.puddleRough), ws.puddle), float(0.85), ws.frost);
  m.metalnessNode = mix(orm.b.mul(p.metalScale).add(p.metalBias), float(0), h);
  m.aoNode = mix(orm.r, float(1), max(h, p.aoSoft));
  // a window's pane follows the hours (windows.ts); level 2: no light sources (Pillar 4 off)
  const glow = mix(p.emissive, alb.rgb.mul(p.emissive), p.emissiveFromAlbedo);
  const own = tint === null ? glow : glow.mul(tint);
  if (win !== null) {
    m.emissiveNode = own.mul(mix(float(1), win.y, win.x)).add(p.windowGlow.mul(paneFalloff(uv() as Node<'vec2'>)).add(rgb.mul(p.windowSpill)).mul(win.y)).mul(oneMinus(h));
  } else m.emissiveNode = own.mul(oneMinus(h));
  if (p.wind !== null) m.positionNode = windDisplace(positionLocal, p.wind, u);                      // §10.2.5
  if (st.kind === 'card' || def.triplanar) dimMoonEdge(m, u.timeOfDay);   // leaves, and the ground between the blades
  if (st.kind === 'card') {
    m.alphaTest = def.alphaTest ?? 0.5;
    m.maskShadowNode = alb.a.greaterThan(def.alphaTest ?? 0.5);
  }
  // M2-spawn-noon-9: everything above the ground can be dithered out between the diorama camera and the player
  if (u.occlusion !== undefined && !def.triplanar) {
    m.maskNode = occlusionKeep(u.occlusion, st.kind === 'card' ? 'leaf' : st.trunkWind ? 'bark' : def.cls === 'emissive' ? 'glow' : false);
    // the shadow pass uses `maskShadowNode || maskNode`: shadows never fade, so solids get a constant mask there and
    // their shadow programs stay independent of the fade graph (cards keep their alpha mask)
    if (m.maskShadowNode === null) m.maskShadowNode = bool(true);
  }
  // terrain: the layers overlap and every pixel keeps one (terrainEdge.ts); shadows never ask
  if (def.triplanar) { m.maskNode = terrainEdgeKeep(u.occlusion, def.id === 'snow'); if (m.maskShadowNode === null) m.maskShadowNode = bool(true); }
  m.side = def.doubleSide ? DoubleSide : FrontSide;
  m.transparent = false;
  m.depthWrite = true;
  if (st.kind === 'card') {
    const leaf = alb.a.greaterThan(def.alphaTest ?? 0.5) as Node<'bool'>;
    addDepthTwin(m, m.maskNode === null ? leaf : (leaf.and(m.maskNode as Node<'bool'>) as unknown as Node<'bool'>));
  }
  return m;
}

/**
 * Water from a low lens (the adventure view, IMPLEMENTATION-NOTES "The ground comes alive"). The index of refraction is
 * above water's own 1.333: at the angles this camera sees a pond under, real water shows a quarter of the sky, and that read
 * as a flat blue plane. At 1.75 the sky takes over from the bank outward, as it does to the eye at a lake.
 */
export const WATER_LOOK = Object.freeze({
  ior: 1.75,
  /** normal scale: calm, in a gust, and the share left 70 m away */
  rippleCalm: 0.3, rippleGust: 0.75, rippleFar: 0.3,
  /** the bed's colour (linear), how fast it sinks away (1 / m) and its most */
  bed: [0.17, 0.145, 0.085] as const, bedFade: 3.2, bedMix: 1.25,
});

/** Name of the per-vertex attribute holding the terrain depth below the water surface (§10.5.6). */
export const WATER_DEPTH_ATTRIBUTE = 'depthBelow';

/**
 * §10.5.6 water: `MeshPhysicalNodeMaterial`, two scrolling normal samples, a depth tint from a build-time vertex
 * attribute (no depth-buffer read), flattened at harvest level 2. The backdrop seen through it comes from
 * `waterBackdrop.ts` instead of three's transmission (deviation, IMPLEMENTATION-NOTES).
 */
function buildWaterGraph(def: SurfaceDef, maps: SurfaceMaps, p: SurfaceParams, u: SharedUniforms): MeshPhysicalNodeMaterial {
  const m = new MeshPhysicalNodeMaterial();
  const h = harvestBlend(u) as Node<'float'>;
  const t = u.windTime;
  const uv0 = uv().mul(p.tileScale);
  // each set of ripples lies at its own angle: the baked map runs along its axes, and two sets on the same axes weave a cloth
  const ripples = (scale: number, angle: number, drift: Node<'vec2'>): Node<'vec3'> => {
    const c = Math.cos(angle); const s = Math.sin(angle);
    const p2 = uv0.mul(scale);
    const n = mapAt(maps.normal, vec2(p2.x.mul(c).add(p2.y.mul(s)), p2.y.mul(c).sub(p2.x.mul(s))).add(drift)).rgb.sub(0.5);
    return vec3(n.x.mul(c).sub(n.y.mul(s)), n.x.mul(s).add(n.y.mul(c)), n.z) as Node<'vec3'>;
  };
  const n1 = ripples(1, 0.45, vec2(t.mul(0.012), t.mul(0.007)));
  const n2 = ripples(1.7, 2.05, vec2(u.windDir.x, u.windDir.y).mul(t.mul(-0.045)) as Node<'vec2'>);
  // the finer set runs with the wind; the gusts that cross the meadow (`gustField`) roughen the water in bands, and the
  // ripples lie down with distance, where they would only shimmer
  const nrm = n1.mul(0.56).add(n2.mul(0.44)).mul(vec3(1.2, 1.2, 1)).add(0.5);
  const away = smoothstep(10, 70, distance(positionWorld, cameraPosition));
  const ripple = mix(float(WATER_LOOK.rippleCalm), float(WATER_LOOK.rippleGust), gustField(positionWorld.xz as Node<'vec2'>, u)).mul(mix(float(1), float(WATER_LOOK.rippleFar), away));
  const alb = mapAt(maps.albedo, uv0);
  const base = alb.rgb.mul(p.albedoScale).add(p.albedoBias);
  const depth = attribute(WATER_DEPTH_ATTRIBUTE, 'float') as Node<'float'>;
  const open = mix(base.mul(1.35), base.mul(0.55), depth.div(2.5).saturate());
  // without the backdrop copy (`medium` / `low`) the bed shows as a colour that sinks away over the first metre
  const unseen = u.waterBackdrop === undefined ? float(1) : oneMinus(u.waterBackdrop.weight);
  const tint = mix(open, vec3(...WATER_LOOK.bed), exp(depth.mul(-WATER_LOOK.bedFade)).mul(WATER_LOOK.bedMix).mul(unseen).mul(p.transmission ?? float(0.6)));
  // §10.7.8 water life: foam at the bank, caustics over the shallow bed
  const life = waterLife(depth, t, p.foam ?? uniform(0), p.caustics ?? uniform(0), h);
  const water = harvestDrain(mix(tint, vertexColor().rgb, h) as Node<'vec3'>, h).add(life.caustics);
  m.colorNode = vec4(mix(water, life.foamColor, life.foam).mul(cloudShade(u, h)), 1);
  m.normalNode = mix(mix(tangentNormal(nrm, ripple as Node<'float'>), normalView, h), normalView, life.foam).normalize();
  m.roughnessNode = mix(mix(p.roughBias, float(0.95), h), float(0.7), life.foam);   // §10.5.6 roughness 0.05 (the def value); foam is matte
  m.metalnessNode = float(0);
  // the horizon in it (waterMirror.ts): where one stands in the reflection, the sky does not
  const mirror = mirrorLight(nrm.xy.sub(0.5).mul(ripple) as unknown as Node<'vec2'>).mul(oneMinus(life.foam).mul(oneMinus(h))).toVar();
  m.emissiveNode = mirror.rgb;
  m.specularIntensityNode = oneMinus(mirror.a);
  // The backdrop (what shows through) is three's backdrop hook on one shared copy, not three's transmission
  // (IMPLEMENTATION-NOTES "Water backdrop without transmission"): `transmission` stays 0. Same weight as before.
  const tr = p.transmission ?? uniform(0.6);
  if (u.waterBackdrop !== undefined) {
    m.backdropNode = waterBackdropColor(u.waterBackdrop, depth);
    m.backdropAlphaNode = tr.mul(oneMinus(h)).mul(oneMinus(life.foam)).mul(u.waterBackdrop.weight);
  }
  m.ior = WATER_LOOK.ior;
  m.side = def.doubleSide ? DoubleSide : FrontSide;
  m.transparent = false;
  return m;
}

/** `normalMap()` typed as the view-space vec3 it produces (the `@types/three` return type is `NormalMapNode`). */
function tangentNormal(n: Node<'vec3'>, scale: Node<'float'>): Node<'vec3'> {
  return normalMap(n, scale) as unknown as Node<'vec3'>;
}
