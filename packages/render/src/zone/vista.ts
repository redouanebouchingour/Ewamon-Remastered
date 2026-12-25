/**
 * The far land (SPEC §10.5.13, 2026-12-25): what stands behind everything the zone itself draws. The camera sees 220 m; Ewa Utopia is 768 m wide,
 * and from the back of a flier it ended in pale nothing. One mesh a zone, one draw: a coarse copy of the zone beyond the far plane, the land round
 * it, and the few things on the horizon that say where you are and where the road goes (`vistaPlaces.ts`).
 *
 * - It is a picture, not a place: no collider, no shadow, never in anybody's way. Everything the zone draws is in front of it, whatever the
 *   distance: the vertex stage folds its depth into the last ten-thousandth before the far plane, so the camera keeps its short range.
 * - Its own copy of the zone (`FarGeometry.zone`) is only drawn past `VISTA.fromM`, where the real one ends.
 * - Lit by the hour like the rest: `VistaLight` is written once a frame from the sun, the sky and the horizon. The zone's far copy lies in the scene's own
 *   haze; what stands beyond the zone in less of it and never quite gone, or no route could show where it leads.
 */
import { MeshBasicNodeMaterial, Mesh, Vector3 } from 'three/webgpu';
import type { BufferGeometry, Node, UniformNode } from 'three/webgpu';
import { Discard, Fn, If, attribute, cameraPosition, cameraProjectionMatrix, clamp, distance, dot, exp, float, fract, length, max, mix, modelViewMatrix, normalize, normalLocal, oneMinus, positionLocal, positionWorld, pow, screenCoordinate, sin, smoothstep, varying, vec2, vec3, vec4 } from 'three/tsl';
import { passUniform } from '../perPass.js';

export const VISTA = Object.freeze({
  /** The far copy of the zone begins here (m from the lens, over `blendM`): the zone itself is cut off at 220. */
  fromM: 188, blendM: 14,
  /** Clip depths it is folded into, over `reachM` (m). */
  depth: [0.99987, 0.99999] as const, reachM: 1500,
  /** Own light by day and at night. */
  glowDay: 0.35, glowNight: 1.5,
  /** The haze over what is beyond the zone: this share of the air's thickness, and at most so much. */
  beyond: 0.36, most: 0.64,
  /** ... and over a landmark, which has to be known for what it is from the far end of a road. */
  signBeyond: 0.2, signMost: 0.46,
  /** Weather over the hills: clouds' shadows (how dark, 1/m, m/s) and mist that lies low and drifts (how thick, up to which height in m, 1/m, m/s). */
  shadow: 0.34, shadowK: 0.011, shadowV: 9, mist: 0.62, mistM: 26, mistK: 0.0125, mistV: 5,
});

type V3 = Node<'vec3'>; type F1 = Node<'float'>;
const v3 = (x: number, y: number, z: number): UniformNode<'vec3', Vector3> => passUniform(new Vector3(x, y, z)) as unknown as UniformNode<'vec3', Vector3>;
const f1 = (x: number): UniformNode<'float', number> => passUniform(x) as unknown as UniformNode<'float', number>;

/** What lights the far land (linear; irradiance over pi, so albedo times it is what is seen). */
export const VistaLight = {
  sun: v3(1, 1, 1), sunDir: v3(0, 1, 0), sky: v3(0.4, 0.5, 0.6), ground: v3(0.2, 0.2, 0.15),
  /** what still water shows: the sky over the horizon, and right above */
  low: v3(0.6, 0.7, 0.8), high: v3(0.2, 0.4, 0.8),
  /** the haze: its thickness (1/m) and where it begins (m), and the sun's glow in it (`horizonToward`) */
  air: f1(0.0042), airFrom: f1(36), glow: v3(0.8, 0.8, 0.7), glowAmt: f1(0),
  /** 0 day … 1 night, the clock (s), a flash in the far storm 0..1 */
  night: f1(0), clock: f1(0), flash: f1(0),
};

/** 0..1, a slow uneven swell over the land: three sines that share no direction. */
const swell = (x: F1, z: F1, k: number): F1 => sin(x.mul(k).add(sin(z.mul(k * 0.7)).mul(1.4))).mul(0.42).add(sin(z.mul(k * 1.3).add(x.mul(k * 0.45))).mul(0.34)).add(sin(x.mul(k * 2.3).sub(z.mul(k * 1.9))).mul(0.24)).mul(0.5).add(0.5) as unknown as F1;

let shared: MeshBasicNodeMaterial | null = null;
/** One material for every zone's far land (like the cloud sea's: never disposed with a zone). */
export function vistaMaterial(): MeshBasicNodeMaterial {
  if (shared !== null) return shared;
  const m = new MeshBasicNodeMaterial(); const L = VistaLight;
  m.name = 'ewa:vista';
  const how = attribute('ewaFar', 'vec3') as unknown as V3;
  // the depth: always behind the zone, and in order among itself
  m.vertexNode = Fn(() => {
    const view = modelViewMatrix.mul(vec4(positionLocal, 1)).toVar(); const clip = cameraProjectionMatrix.mul(view).toVar();
    const k = clamp(length(view.xyz).div(VISTA.reachM), 0, 1);
    return vec4(clip.xy, clip.w.mul(mix(float(VISTA.depth[0]), float(VISTA.depth[1]), k)), clip.w);
  })() as unknown as Node<'vec4'>;
  // everything the land shows is worked out at its corners: from this far nothing changes within a triangle, and it fills half the picture of whoever flies
  const lit = varying(Fn(() => {
    const n = normalize(normalLocal);
    const shade = smoothstep(0.45, 0.8, swell(positionWorld.x.sub(L.clock.mul(VISTA.shadowV)), positionWorld.z.add(L.clock.mul(VISTA.shadowV * 0.3)), VISTA.shadowK)).mul(VISTA.shadow);
    const sun = L.sun.mul(max(dot(n, L.sunDir), 0)).mul(oneMinus(shade)); const hemi = mix(L.ground, L.sky, n.y.mul(0.38).add(0.62));
    return (attribute('color', 'vec3') as unknown as V3).mul(sun.add(hemi));
  })()) as unknown as V3;
  /** x: water, y: the zone's own far copy, z: how much of it the haze takes */
  const kind = varying(Fn(() => {
    const d = distance(positionWorld.xz, cameraPosition.xz); const sign = max(how.z.negate(), 0); const own = max(how.z, 0);
    const thick = L.air.mul(mix(mix(float(VISTA.beyond), float(VISTA.signBeyond), sign), float(1), own));
    const haze = oneMinus(exp(max(d.sub(L.airFrom), 0).mul(thick).negate())).min(mix(mix(float(VISTA.most), float(VISTA.signMost), sign), float(1), own));
    // mist in the hollows, in banks that go by; a landmark stands with its foot in it
    const bank = swell(positionWorld.x.sub(L.clock.mul(VISTA.mistV)), positionWorld.z, VISTA.mistK);
    const mist = exp(max(positionWorld.y, 0).div(VISTA.mistM).negate()).mul(smoothstep(0.35, 0.85, bank)).mul(VISTA.mist).mul(oneMinus(own.mul(0.6)));
    return vec3(how.y, how.z, max(haze, haze.add(oneMinus(haze).mul(mist))));
  })()) as unknown as V3;
  const seen = varying(Fn(() => {
    const c = lit.add((attribute('color', 'vec3') as unknown as V3).mul(max(how.x, 0)).mul(mix(float(VISTA.glowDay), float(VISTA.glowNight), L.night))).toVar();
    c.addAssign(vec3(0.75, 0.85, 1).mul(max(how.x.negate(), 0)).mul(L.flash));
    const to = positionWorld.xz.sub(cameraPosition.xz);
    const side = dot(normalize(to.add(vec2(1e-5, 0))), normalize(vec2(L.sunDir.x, L.sunDir.z).add(vec2(1e-5, 0)))).mul(0.5).add(0.5);
    return mix(c, mix(L.low, L.glow, side.mul(side).mul(side).mul(L.glowAmt)), kind.z);
  })()) as unknown as V3;
  m.colorNode = Fn(() => {
    // the zone's own far copy gives way where the zone itself is drawn, in the grain the leaves use, so no line runs round the player
    const grain = fract(float(52.9829189).mul(fract(dot(screenCoordinate.xy, vec2(0.06711056, 0.00583715)))));
    Discard(kind.y.greaterThan(0.5).and(distance(positionWorld.xz, cameraPosition.xz).lessThan(grain.mul(VISTA.blendM).add(VISTA.fromM))));
    const c = seen.toVar();
    // water: the sky it lies under, brighter the flatter it is seen, with the sun's road on it
    If(kind.x.greaterThan(0.004), () => {
      const eye = normalize(cameraPosition.sub(positionWorld)).toVar(); const flat = oneMinus(clamp(eye.y, 0, 1)).toVar();
      const wave = sin(positionWorld.x.mul(0.19).add(L.clock.mul(0.9))).mul(sin(positionWorld.z.mul(0.23).sub(L.clock.mul(0.7)))).mul(0.045).toVar();
      const mirror = mix(lit.mul(1.1), mix(L.high, L.low, pow(flat, 3)), pow(flat, 5).mul(mix(float(0.88), float(0.42), max(kind.y, 0))).add(0.03));
      const glint = pow(max(dot(normalize(vec3(eye.x.negate().add(wave), eye.y, eye.z.negate().add(wave))), L.sunDir), 0), 60);
      c.addAssign(mirror.add(L.sun.mul(glint).mul(1.6)).sub(lit).mul(kind.x).mul(oneMinus(kind.z)));
    });
    return vec4(c, 1);
  })() as unknown as Node<'vec4'>;
  m.fog = false;
  shared = m;
  return m;
}

/** The far land's mesh: drawn after the zone (what it hides is never shaded) and never culled, for it stands all round. */
export function vistaMesh(g: BufferGeometry): Mesh {
  const m = new Mesh(g, vistaMaterial());
  m.name = 'ewa:vista'; m.frustumCulled = false; m.castShadow = false; m.receiveShadow = false; m.renderOrder = 6;
  m.userData = { ewaVista: true };
  m.matrixAutoUpdate = false;
  return m;
}

/** Lightning in the far storm, `t` s in: two or three flashes every so often, 0 in between. Pure. */
export function stormFlash(t: number): number {
  const slot = Math.floor(t / 7); const r = Math.sin(slot * 91.7 + 3.1) * 43758.5453; const f = r - Math.floor(r);
  if (f > 0.55) return 0;
  const x = t - slot * 7 - f * 8;
  const beat = (at: number): number => (x >= at && x < at + 0.35 ? Math.exp(-(x - at) * 14) : 0);
  return Math.min(1, beat(0) + 0.7 * beat(0.16) + 0.5 * beat(0.42));
}
