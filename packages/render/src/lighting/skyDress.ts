/**
 * What the visible sky shows on top of `SkyMesh`'s atmosphere (SPEC §10.3.3, eye-level round): a noon that is not a white
 * sheet, a night with stars and a moon, and the drained sky of a harvested zone. The same graph runs on the environment
 * sky with every strength at 0, which returns the atmosphere untouched: one program for both skies, the PMREM bake and
 * the scene's light as they were.
 *
 * No texture and no extra pass. Each part sits behind an `If` on its strength, so a day pays nothing for the stars.
 */
import { Vector3 } from 'three/webgpu';
import type { Node, UniformNode } from 'three/webgpu';
import {
  Fn, If, abs, cameraPosition, cross, distance, dot, exp, float, floor, fract, length, luminance, max, min, mix, normalize, positionWorld, select, sign,
  smoothstep, uniform, vec2, vec3, vec4,
} from 'three/tsl';
import { DRAIN_TINT } from '../materials/harvest.js';

export const SKY_DRESS = Object.freeze({
  /** The noon sky's own light above `knee` (scene-linear luminance) is squeezed under `ceil`: a pale sky, not a white one. */
  knee: 0.24, ceil: 0.54,
  /** Share of the zone palette's sky colour in it. */
  tint: 0.7,
  /** A cloud in the squeezed sky: its white, and how much brighter than the sky round it. */
  cloudColor: [0.98, 1, 1.03] as const, cloudGain: 0.55,
  /** The squeeze and the tint come in between these sun elevations (degrees): dusk and dawn keep the atmosphere's colours. */
  noonFromDeg: 24, noonFullDeg: 46,
  /** Luminance of the sun's glare that stays as it is. */
  glareFrom: 14, glareFull: 60,
  /** Stars and moon come out between these sun elevations. */
  nightFromDeg: -3, nightFullDeg: -14,
  /** They go behind the clouds between these covers (the clear sky has 0.35). */
  cloudFrom: 0.5, cloudFull: 0.85,
  /** Star cells along a cube face's edge, the share of cells with a star, a faint star's radius (rad). */
  cells: 46, density: 0.3, starRad: 0.0014,
  starGain: 1.3,
  /** The moon's disc (rad): about three times the real one, so it reads in a wide shot. */
  moonRad: 0.026, moonColor: [0.86, 0.9, 1] as const, moonGain: 0.95,
  /** A drained sky keeps this much of its light. */
  drainLight: 0.62,
});

export interface SkyDress {
  /** Linear RGB of the palette's sky, overhead and at the horizon. */
  readonly zenith: UniformNode<'vec3', Vector3>;
  readonly horizon: UniformNode<'vec3', Vector3>;
  /** 0..1: the noon squeeze. */
  readonly noon: UniformNode<'float', number>;
  /** 0..1: the palette's share in it. */
  readonly tint: UniformNode<'float', number>;
  /** 0..1: stars and moon. */
  readonly night: UniformNode<'float', number>;
  /** 0..1: how many of the stars are left. */
  readonly stars: UniformNode<'float', number>;
  readonly moonDir: UniformNode<'vec3', Vector3>;
  /** 0..1: the harvested sky's grey. */
  readonly drain: UniformNode<'float', number>;
}

export function createSkyDress(): SkyDress {
  return {
    zenith: uniform(new Vector3(0.27, 0.45, 0.73)), horizon: uniform(new Vector3(0.74, 0.79, 0.67)), noon: uniform(0), tint: uniform(SKY_DRESS.tint),
    night: uniform(0), stars: uniform(1), moonDir: uniform(new Vector3(0, 1, 0)), drain: uniform(0),
  };
}

const ramp = (a: number, b: number, x: number): number => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

/** How much of the noon squeeze a sun at this elevation gets. Pure. */
export function noonShare(sunElevationDeg: number): number { return ramp(SKY_DRESS.noonFromDeg, SKY_DRESS.noonFullDeg, sunElevationDeg); }

/** How clearly stars and moon show: by night, behind fewer clouds. Pure. */
export function nightShare(sunElevationDeg: number, cloudCoverage: number): number {
  return ramp(SKY_DRESS.nightFromDeg, SKY_DRESS.nightFullDeg, sunElevationDeg) * (1 - ramp(SKY_DRESS.cloudFrom, SKY_DRESS.cloudFull, cloudCoverage));
}

/** CPU mirror of the squeeze: what luminance `l` becomes. */
export function squeezed(l: number): number {
  const { knee, ceil } = SKY_DRESS;
  return Math.min(l, knee) + (ceil - knee) * (1 - Math.exp(-Math.max(0, l - knee) / (ceil - knee)));
}

type V3 = Node<'vec3'>;
type F1 = Node<'float'>;

/** Light of the stars toward `dir`: one per cell at most on the six faces of a cube round the viewer. */
function starLight(dir: V3, share: F1): V3 {
  const D = SKY_DRESS;
  const a = abs(dir);
  const m = max(a.x, max(a.y, a.z));
  const onX = a.x.greaterThanEqual(m); const onY = a.y.greaterThanEqual(m);
  const at = (select(onX, dir.yz, select(onY, dir.xz, dir.xy)) as Node<'vec2'>).div(m).mul(D.cells);
  const face = select(onX, sign(dir.x).add(11), select(onY, float(17), sign(dir.z).add(23))) as F1;
  const id = floor(at);
  // the sinless hash the clouds use, so every GPU has the same sky
  const p = fract(vec3(id, face).mul(vec3(0.1031, 0.103, 0.0973))).toVar();
  p.addAssign(dot(p, p.yzx.add(33.33)));
  const r = fract(p.xxy.add(p.yzz).mul(p.zyx)).toVar();
  const rank = r.z.div(D.density);                                                  // under 1: this cell has a star; the highest go out first
  const lit = smoothstep(0, 0.06, share.sub(rank));
  const big = fract(r.x.mul(57.31).add(r.y.mul(31.73))).pow(4);                      // a few bright ones among many faint
  const d = length(fract(at).sub(r.xy.mul(0.6).add(0.2))).div(D.cells);
  const rad = big.mul(0.9).add(1).mul(D.starRad);
  const dot1 = smoothstep(rad, rad.mul(0.25), d);
  const hue = mix(vec3(1, 0.92, 0.86), vec3(0.72, 0.85, 1.1), fract(r.x.mul(91.7)));
  return hue.mul(dot1).mul(lit).mul(big.mul(0.78).add(0.22)).mul(D.starGain) as V3;
}

/** `sky` (the atmosphere's rgba) with noon, night and drain on it. */
export function dressSky(sky: Node<'vec4'>, u: SkyDress): Node<'vec4'> {
  const D = SKY_DRESS;
  return Fn(() => {
    const c = sky.rgb.toVar();
    const dir = normalize(positionWorld.sub(cameraPosition)).toVar() as unknown as V3;
    If(u.noon.greaterThan(0), () => {
      const l = max(luminance(c), 1e-5).toVar();
      const room = D.ceil - D.knee;
      const low = min(l, D.knee).add(float(1).sub(exp(max(l.sub(D.knee), 0).div(-room))).mul(room)).toVar();
      const pal = mix(u.horizon, u.zenith, smoothstep(0, 0.5, dir.y)).toVar();
      // where the light has no blue in it, above the horizon's own white, there is cloud: it stays white and a little brighter
      const cloud = smoothstep(0.3, 0.02, c.b.sub(c.r).div(l)).mul(smoothstep(0.06, 0.3, dir.y)).toVar();
      const own = mix(c.div(l), vec3(...D.cloudColor), cloud.mul(0.85).add(0.15)).mul(low);
      const painted = pal.mul(low.div(max(luminance(pal), 1e-3)));
      const glare = smoothstep(D.glareFrom, D.glareFull, l);
      const dressed = mix(own, painted, u.tint.mul(float(1).sub(cloud.mul(0.75)))).mul(cloud.mul(D.cloudGain).add(1));
      c.assign(mix(c, dressed, u.noon.mul(float(1).sub(glare))));
    });
    If(u.night.greaterThan(0).and(dir.y.greaterThan(0)), () => {
      const high = smoothstep(0.02, 0.22, dir.y);
      const off = distance(dir, u.moonDir).toVar();
      const up = smoothstep(-0.01, 0.08, u.moonDir.y);
      const disc = smoothstep(D.moonRad, D.moonRad * 0.93, off).mul(up).toVar();
      c.addAssign(starLight(dir, u.stars).mul(high).mul(u.night).mul(float(1).sub(disc)));
      const right = normalize(cross(vec3(0, 1, 0), u.moonDir));
      const q = vec2(dot(dir, right), dot(dir, cross(u.moonDir, right))).div(D.moonRad);
      const sea = smoothstep(0.5, 0.2, distance(q, vec2(-0.35, 0.3))).add(smoothstep(0.42, 0.15, distance(q, vec2(0.22, 0.38))))
        .add(smoothstep(0.38, 0.12, distance(q, vec2(-0.1, -0.3)))).min(1);
      const face = vec3(...D.moonColor).mul(float(D.moonGain).sub(sea.mul(0.3)));
      const halo = exp(off.mul(-9)).mul(0.03).mul(up);
      c.addAssign(vec3(...D.moonColor).mul(halo).mul(u.night));
      c.assign(mix(c, face, disc.mul(u.night)));
    });
    c.assign(mix(c, vec3(...DRAIN_TINT).mul(luminance(c)).mul(D.drainLight), u.drain));
    return vec4(c, sky.a);
  })() as unknown as Node<'vec4'>;
}
