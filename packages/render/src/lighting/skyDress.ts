/**
 * The painted sky's graph (IMPLEMENTATION-NOTES "The painted sky"; it replaces three's `SkyMesh`): a gradient in the hour's and
 * the zone's colours (`skyPaint.ts`), a sun with its glow, heaped clouds standing over the horizon, thin high cloud above
 * them, stars, a moon, and the drained sky of a harvested zone. The visible sky and the one the PMREM is baked from share the
 * graph and the program; only uniforms differ (the environment's has no disc and a darker floor).
 *
 * The fog reads the same horizon colours (`horizonToward`), so the far land dissolves into the sky behind it.
 */
import { Vector3 } from 'three/webgpu';
import type { Node, Texture, UniformNode } from 'three/webgpu';
import {
  Fn, If, abs, atan, cameraPosition, cross, distance, dot, exp, float, floor, fract, length, luminance, max, mix, normalize, positionWorld, pow, select, sign,
  smoothstep, texture, uniform, vec2, vec3, vec4,
} from 'three/tsl';
import { passUniform } from '../perPass.js';
import { DRAIN_TINT } from '../materials/harvest.js';
import { SKY_STOPS } from './skyPaint.js';

export const SKY_DRESS = Object.freeze({
  /** Stars and moon come out between these sun elevations (degrees). */
  nightFromDeg: -4, nightFullDeg: -13,
  /** They go behind the clouds between these covers (the clear sky has 0.35). */
  cloudFrom: 0.5, cloudFull: 0.85,
  /** Star cells along a cube face's edge, the share of cells with a star, a faint star's radius (rad). */
  cells: 46, density: 0.42, starRad: 0.0015,
  starGain: 1.5,
  /** The moon's disc (rad): about four times the real one, so it reads in a wide shot. */
  moonRad: 0.034, moonColor: [0.92, 0.95, 1] as const, moonGain: 2.4,
  /** The sun's disc: cosines of its edge, its light. */
  sunCos: [0.99962, 0.99976] as const, sunGain: 3.6,
  /** Heaped clouds: tiles round the horizon, tiles per unit of height, the band they stand in (sin elevation), drift (tiles/s). */
  bankTiles: 5, bankRise: 0.92, bankFrom: 0.012, bankTop: [0.1, 0.42] as const, bankDrift: 0.0011,
  /** High cloud: tiles per unit on its plane, drift (tiles/s). */
  highScale: 0.2, highDrift: 0.0016,
  /** A drained sky keeps this much of its light. */
  drainLight: 0.62,
});

/** What the sky and the fog share: one set of nodes, so the far haze is the horizon's own colour. */
export interface HorizonUniforms {
  readonly horizon: UniformNode<'vec3', Vector3>;
  readonly glow: UniformNode<'vec3', Vector3>;
  readonly glowAmt: UniformNode<'float', number>;
  /** toward the sun, flat (unit xz in x, z) */
  readonly sunFlat: UniformNode<'vec3', Vector3>;
  /** 0..1: the harvested sky's grey. */
  readonly drain: UniformNode<'float', number>;
}
export function createHorizonUniforms(): HorizonUniforms {
  return {
    horizon: passUniform(new Vector3(0.4, 0.6, 0.8)), glow: passUniform(new Vector3(0.8, 0.8, 0.7)), glowAmt: passUniform(0), sunFlat: passUniform(new Vector3(1, 0, 0)), drain: passUniform(0),
  };
}

export interface SkyDress extends HorizonUniforms {
  readonly zenith: UniformNode<'vec3', Vector3>;
  readonly mid: UniformNode<'vec3', Vector3>;
  readonly cloudLit: UniformNode<'vec3', Vector3>;
  readonly cloudShade: UniformNode<'vec3', Vector3>;
  readonly sunDir: UniformNode<'vec3', Vector3>;
  readonly moonDir: UniformNode<'vec3', Vector3>;
  /** what lights the clouds: the sun, or the moon by night */
  readonly keyDir: UniformNode<'vec3', Vector3>;
  /** cloud cover 0..1 */
  readonly cover: UniformNode<'float', number>;
  /** the cloud clock (s) */
  readonly clock: UniformNode<'float', number>;
  /** 0..1: the sun's disc and its near glow (0 in the environment sky: the directional light is the sun) */
  readonly disc: UniformNode<'float', number>;
  /** 0..1: stars and moon. */
  readonly night: UniformNode<'float', number>;
  /** 0..1: how many of the stars are left. */
  readonly stars: UniformNode<'float', number>;
  /** the light under the horizon, a share of the horizon's (1 = the haze itself) */
  readonly under: UniformNode<'float', number>;
}

export function createSkyDress(shared: HorizonUniforms = createHorizonUniforms()): SkyDress {
  const v = (x: number, y: number, z: number): UniformNode<'vec3', Vector3> => uniform(new Vector3(x, y, z));
  return {
    ...shared,
    zenith: v(0.05, 0.2, 0.7), mid: v(0.12, 0.4, 0.95), cloudLit: v(1, 1, 1), cloudShade: v(0.5, 0.6, 0.8),
    sunDir: v(0, 1, 0), moonDir: v(0, 1, 0), keyDir: v(0, 1, 0),
    cover: uniform(0.35), clock: uniform(0), disc: uniform(1), night: uniform(0), stars: uniform(1), under: uniform(1),
  };
}

const ramp = (a: number, b: number, x: number): number => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

/** How clearly stars and moon show: by night, behind fewer clouds. Pure. */
export function nightShare(sunElevationDeg: number, cloudCoverage: number): number {
  return ramp(SKY_DRESS.nightFromDeg, SKY_DRESS.nightFullDeg, sunElevationDeg) * (1 - ramp(SKY_DRESS.cloudFrom, SKY_DRESS.cloudFull, cloudCoverage));
}

type V3 = Node<'vec3'>;
type F1 = Node<'float'>;

/** The horizon's colour toward `dir`: the haze, and the sun's glow on its side of the sky. Used by the sky and by the fog. */
export function horizonToward(dir: V3, u: HorizonUniforms): V3 {
  const flat = normalize(vec3(dir.x, 0, dir.z).add(vec3(1e-5, 0, 0)));
  const side = dot(flat, u.sunFlat).mul(0.5).add(0.5);
  return mix(u.horizon, u.glow, side.mul(side).mul(side).mul(u.glowAmt)) as V3;
}

/** Sky light with the harvest's grey on it. */
export function drained(c: V3, u: HorizonUniforms): V3 {
  return mix(c, vec3(...DRAIN_TINT).mul(luminance(c)).mul(SKY_DRESS.drainLight), u.drain) as V3;
}

/** Light of the stars toward `dir`: one per cell at most on the six faces of a cube round the viewer. */
function starLight(dir: V3, share: F1, clock: F1): V3 {
  const D = SKY_DRESS;
  const a = abs(dir);
  const m = max(a.x, max(a.y, a.z));
  const onX = a.x.greaterThanEqual(m); const onY = a.y.greaterThanEqual(m);
  const at = (select(onX, dir.yz, select(onY, dir.xz, dir.xy)) as Node<'vec2'>).div(m).mul(D.cells);
  const face = select(onX, sign(dir.x).add(11), select(onY, float(17), sign(dir.z).add(23))) as F1;
  const id = floor(at);
  // a sinless hash, so every GPU has the same sky
  const p = fract(vec3(id, face).mul(vec3(0.1031, 0.103, 0.0973))).toVar();
  p.addAssign(dot(p, p.yzx.add(33.33)));
  const r = fract(p.xxy.add(p.yzz).mul(p.zyx)).toVar();
  const rank = r.z.div(D.density);                                                  // under 1: this cell has a star; the highest go out first
  const lit = smoothstep(0, 0.06, share.sub(rank));
  const big = fract(r.x.mul(57.31).add(r.y.mul(31.73))).pow(4);                      // a few bright ones among many faint
  const d = length(fract(at).sub(r.xy.mul(0.6).add(0.2))).div(D.cells);
  const rad = big.mul(0.9).add(1).mul(D.starRad);
  const dot1 = smoothstep(rad, rad.mul(0.25), d);
  const twinkle = clock.mul(r.x.mul(1.7).add(0.6)).add(r.y.mul(40)).sin().mul(0.22).add(0.78);
  const hue = mix(vec3(1, 0.9, 0.8), vec3(0.72, 0.85, 1.15), fract(r.x.mul(91.7)));
  return hue.mul(dot1).mul(lit).mul(big.mul(0.78).add(0.22)).mul(twinkle).mul(D.starGain) as V3;
}

/** The painted sky's rgba. `clouds`: `createCloudTexture`. */
export function paintedSky(u: SkyDress, clouds: Texture): Node<'vec4'> {
  const D = SKY_DRESS;
  const S = SKY_STOPS;
  const tex = (uv: Node<'vec2'>): Node<'vec4'> => texture(clouds, uv).level(float(0)) as unknown as Node<'vec4'>;   // no derivative: the azimuth's seam has none, and no mips are kept
  return Fn(() => {
    const dir = normalize(positionWorld.sub(cameraPosition)).toVar() as unknown as V3;
    const y = dir.y;
    const hz = horizonToward(dir, u).toVar();
    const c = mix(hz, u.mid, smoothstep(S.midFrom, S.midTo, y)).toVar();
    c.assign(mix(c, u.zenith, smoothstep(S.zenithFrom, S.zenithTo, y)));
    const toSun = max(dot(dir, u.sunDir), 0).toVar();
    // the sun's glow: a wide warm wash in the low hours, a tight one always
    c.addAssign(u.glow.mul(pow(toSun, 9).mul(0.22).mul(u.glowAmt).add(pow(toSun, 120).mul(0.42).mul(u.disc))));

    If(y.greaterThan(0), () => {
      const cloud = float(0).toVar();                                                 // what hides the stars
      const t = u.clock;
      If(u.night.greaterThan(0), () => {
        const up = smoothstep(0.0, 0.16, y);
        // a faint band of far stars across the sky, in the high cloud's own texture
        const band = exp(pow(dot(dir, vec3(0.52, 0.41, -0.75)).mul(3.2), 2).negate()).mul(tex(dir.xz.mul(0.35).add(0.31)).g).mul(up);
        c.addAssign(vec3(0.034, 0.042, 0.082).mul(band).mul(u.night));
        c.addAssign(starLight(dir, u.stars, t).mul(up).mul(u.night));
      });
      // high cloud: thin, drawn out, lighter toward the light
      const plane = dir.xz.div(y.add(0.16)).mul(D.highScale).toVar();
      const h1 = tex(plane.add(vec2(t.mul(D.highDrift), t.mul(D.highDrift * 0.35))));
      const h2 = tex(plane.mul(2.7).add(vec2(t.mul(D.highDrift * 1.9), 0.37)));
      const hv = h1.g.mul(0.68).add(h2.g.mul(0.32));
      const hEdge = float(1).sub(u.cover.mul(0.72)).toVar();
      const high = smoothstep(hEdge, hEdge.add(0.34), hv).mul(smoothstep(0.1, 0.34, y)).mul(0.72).toVar();
      const key = max(dot(dir, u.keyDir), 0).toVar();
      const highCol = mix(u.cloudShade, u.cloudLit, key.mul(0.35).add(0.62));
      c.assign(mix(c, highCol, high));
      cloud.assign(high);
      // heaped cloud: a band standing over the horizon, each heap lit from the light's side and dark underneath
      const az = atan(dir.x, dir.z).div(Math.PI * 2).toVar();
      const q = vec2(az.mul(D.bankTiles).add(t.mul(D.bankDrift)), y.mul(D.bankRise)).toVar();
      const b1 = tex(q).toVar();
      const b2 = tex(q.mul(vec2(3, 3)).add(vec2(t.mul(D.bankDrift * 1.4), 0.53)));
      const heap = b1.r.mul(0.76).add(b2.r.mul(0.24)).toVar();
      const stand = smoothstep(D.bankFrom, D.bankFrom + 0.05, y).mul(float(1).sub(smoothstep(D.bankTop[0], D.bankTop[1], y).mul(float(1).sub(u.cover.sub(0.5).max(0)))));
      const bEdge = float(1).sub(u.cover.mul(1.15).mul(stand)).toVar();
      const bank = smoothstep(bEdge, bEdge.add(0.11), heap).mul(smoothstep(0, 0.02, stand)).toVar();
      const slope = vec2(b1.b, b1.a).add(vec2(b2.b, b2.a).mul(0.45)).sub(0.725).mul(2);
      const right = vec3(dir.z, 0, dir.x.negate());
      const lx = dot(u.keyDir, right).toVar();
      const lit = slope.x.mul(lx).add(slope.y.mul(u.keyDir.y.mul(0.6).add(0.55))).mul(1.7).add(0.5).add(key.mul(0.14));
      const deep = smoothstep(bEdge.add(0.08), bEdge.add(0.5), heap);                  // the thick of it is darker than its rim
      const bankCol = mix(u.cloudShade, u.cloudLit, lit.sub(deep.mul(0.16)).clamp(0, 1)).toVar();
      const rim = bank.mul(float(1).sub(bank)).mul(4).mul(pow(toSun, 6)).mul(u.glowAmt.add(0.25));
      bankCol.addAssign(u.glow.mul(rim).mul(0.6));
      bankCol.assign(mix(bankCol, hz, smoothstep(0.2, 0.0, y).mul(0.62)));              // far cloud takes the haze
      c.assign(mix(c, bankCol, bank.mul(0.96)));
      cloud.assign(max(cloud, bank));

      const disc = smoothstep(D.sunCos[0], D.sunCos[1], toSun).mul(u.disc).mul(float(1).sub(cloud.mul(0.93)));
      c.addAssign(u.glow.mul(disc).mul(D.sunGain));

      If(u.night.greaterThan(0), () => {
        const off = distance(dir, u.moonDir).toVar();
        const risen = smoothstep(-0.01, 0.08, u.moonDir.y);
        const moon = smoothstep(D.moonRad, D.moonRad * 0.94, off).mul(risen).mul(u.night).mul(float(1).sub(cloud.mul(0.85))).toVar();
        const mr = normalize(cross(vec3(0, 1, 0), u.moonDir));
        const mq = vec2(dot(dir, mr), dot(dir, cross(u.moonDir, mr))).div(D.moonRad);
        const sea = smoothstep(0.5, 0.2, distance(mq, vec2(-0.35, 0.3))).add(smoothstep(0.42, 0.15, distance(mq, vec2(0.22, 0.38))))
          .add(smoothstep(0.38, 0.12, distance(mq, vec2(-0.1, -0.3)))).min(1);
        const face = vec3(...D.moonColor).mul(float(D.moonGain).mul(float(1).sub(sea.mul(0.45))));
        const halo = exp(off.mul(-15)).mul(0.16).add(exp(off.mul(-4.5)).mul(0.05)).mul(risen).mul(u.night);
        c.addAssign(vec3(0.5, 0.68, 1).mul(halo));
        c.assign(mix(c, face, moon));
      });
    }).Else(() => {
      c.assign(hz.mul(mix(float(1), u.under, smoothstep(0, -0.12, y))));
    });
    return vec4(drained(c, u), 1);
  })() as unknown as Node<'vec4'>;
}
