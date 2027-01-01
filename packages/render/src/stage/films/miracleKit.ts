/**
 * The set pieces of Cosmic Miracle (films/miracle.ts): the deep before there was light and the sea under it, the dust that gathers, the
 * figure drawn in stars, the star that is born, the light that falls, and the shafts of the first morning.
 *
 * The sky is one function of a direction. The sea calls the same function with the direction its ripples throw the eye, so whatever
 * happens up there (a star born, a sun rising) lies on the water as well.
 */
import { BackSide, BufferAttribute, BufferGeometry, FrontSide, PlaneGeometry, SphereGeometry } from 'three/webgpu';
import type { Mesh, MeshBasicNodeMaterial, Node } from 'three/webgpu';
import {
  Fn, abs, acos, atan, attribute, cameraPosition, cos, cross, dot, exp, float, floor, fract, length, max, mix, mrt, mx_noise_float, normalize, positionGeometry, positionLocal,
  positionWorld, pow, sin, smoothstep, step, uv, varying, vec2, vec3, vec4,
} from 'three/tsl';
import { Flares, N, N3, f, overlay, piece, v3 } from '../cinemaKit.js';
import { rng } from '../signatureKit.js';

type F = Node<'float'>;
type V3 = Node<'vec3'>;
const TAU = Math.PI * 2;

/** An overlay the lens' blur leaves alone: a point of light must stay a point. */
export function crisp<T extends MeshBasicNodeMaterial>(m: T, sharp = 1): T { m.mrtNode = mrt({ normal: vec4(0, 0, 1, 1), mask: vec2(1, sharp) }); return m; }
/** The cinema's flares, out of the blur as well: a soft card over a sharp sky shows its square otherwise. */
export function crispFlares(): Flares { const q = new Flares(); crisp(q.material); return q; }

/** The floor of a film without stone: flat where they stand, a low round swell over the kerb of the ring (battleStage.ts STAGE: 3.5 to 3.85 m, 0.16 high), and up at the rim like a dish, over the grass. Metres, y 0 at the feet. */
export const BASIN = Object.freeze({ r: 8.5, swell: 0.235, from: 3.02, top: 3.42, back: 3.94, to: 4.5, dish: 4.5, rise: 0.24 });
export const basinAt = (r: number): number => {
  const s = (a: number, b: number): number => { const x = Math.min(1, Math.max(0, (r - a) / (b - a))); return x * x * (3 - 2 * x); };
  const B = BASIN; return B.swell * s(B.from, B.top) * (1 - 0.8 * s(B.back, B.to)) + Math.max(0, r - B.dish) * B.rise;
};
/** How high a lens must stay over it at `r` from the middle: from the swell outwards its near plane, half a metre off, would cut the floor open and show the stone and the grass. */
export const basinClear = (r: number): number => basinAt(r) + 0.14 + 0.38 * Math.min(1, Math.max(0, (r - 2.7) / 0.5));
export function basin(): BufferGeometry {
  const rs = [0, 0.6, 1.2, 1.8, 2.4, 2.8, 3.02, 3.12, 3.22, 3.32, 3.42, 3.6, 3.8, 3.94, 4.08, 4.22, 4.36, 4.5, 5, 5.7, 6.5, 7.5, BASIN.r]; const n = 72;
  const pos: number[] = []; const idx: number[] = [];
  rs.forEach((r, i) => { for (let j = 0; j <= n; j++) { const a = (j / n) * TAU; pos.push(Math.cos(a) * r, basinAt(r), Math.sin(a) * r); if (i > 0 && j < n) { const p = (i - 1) * (n + 1) + j; const q = p + n + 1; idx.push(p, p + 1, q, q, p + 1, q + 1); } } });
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

// ---- the sky and the sea ------------------------------------------------------------------------------------------------------

export class Firmament {
  readonly sky: Mesh; readonly sea: Mesh;
  readonly level = f('ewaMirLevel'); readonly time = f('ewaMirTime');
  /** 0..1: how many stars are out, how far the morning has come, how white the whole of it is */
  readonly stars = f('ewaMirStars'); readonly dawn = f('ewaMirDawn'); readonly flash = f('ewaMirFlash');
  /** where the new star stands (unit, from the sky's middle) and how much light it gives; where the sun is */
  readonly star = v3('ewaMirStar'); readonly shine = f('ewaMirShine'); readonly sun = v3('ewaMirSun');
  /** two rings running over the water: where from (x, z), how far (m) and how high */
  readonly ringA = v3('ewaMirRingA'); readonly ringB = v3('ewaMirRingB'); readonly farA = f('ewaMirFarA'); readonly highA = f('ewaMirHighA'); readonly farB = f('ewaMirFarB'); readonly highB = f('ewaMirHighB');
  /** the gold that lies on the water where the light fell (at ringB) */
  readonly gold = f('ewaMirGold');

  constructor() {
    const up = (d: V3, wet = false): V3 => {
      const h = max(d.y, -0.05); const S = N3(this.sun); const sd = dot(d, S); const a = atan(d.z, d.x);
      // the deep: blue that is nearly black, and a river of dust across it
      const q = d.mul(2.3); const mist = mx_noise_float(q.add(vec3(this.time.mul(0.03), 0, 3))).mul(0.6).add(mx_noise_float(q.mul(2.7).add(7)).mul(0.4));
      const river = exp(pow(dot(d, normalize(vec3(0.45, 0.74, -0.5))).add(mist.mul(0.22)), 2).mul(-9));
      const night = mix(vec3(0.022, 0.046, 0.15), vec3(0.0024, 0.0035, 0.02), pow(smoothstep(-0.05, 0.55, h), 0.6)).add(vec3(0.036, 0.042, 0.15).mul(river.mul(smoothstep(-0.25, 0.6, mist)))).add(vec3(0.05, 0.03, 0.075).mul(river.mul(smoothstep(0.1, 0.8, mist))));
      const cell = (n: number, rare: number): F => {
        const uvw = vec2(a.mul(n / TAU).mul(2), h.mul(n * 0.42)); const id = floor(uvw); const r = fract(sin(dot(id, vec2(127.1, 311.7))).mul(43758.5)); const r2 = fract(r.mul(57.31));
        const p = fract(uvw).sub(0.5).sub(vec2(r.sub(0.5), r2.sub(0.5)).mul(0.6));
        return N(exp(dot(p, p).mul(-420)).mul(step(rare, r2)).mul(sin(this.time.mul(2.4).add(r.mul(40))).mul(0.3).add(0.7)).mul(r.mul(0.8).add(0.3)));
      };
      const dots = cell(74, 0.5).add(cell(34, 0.74).mul(2.2)).mul(smoothstep(0.0, 0.25, h)).mul(this.stars);
      // the light of the new star in the haze round it
      const near = acos(dot(d, N3(this.star)).clamp(-1, 1)); const bloom = vec3(1.5, 0.78, 0.3).mul(exp(near.mul(-3.4)).mul(0.62)).add(vec3(0.16, 0.2, 0.62).mul(exp(near.mul(-0.9)).mul(0.5))).mul(this.shine);
      // the first morning: gold at the sea's edge, rose, and a blue that is still night at the top
      const facing = sd.mul(0.5).add(0.5);
      const low = mix(vec3(0.3, 0.1, 0.2), vec3(1.2, 0.4, 0.075), pow(facing, 3)); const midC = mix(vec3(0.075, 0.06, 0.24), vec3(0.58, 0.15, 0.16), pow(facing, 2.2)); const high = vec3(0.016, 0.034, 0.19);
      const sky = mix(mix(low, midC, smoothstep(0.0, 0.2, h)), high, smoothstep(0.1, 0.72, h));
      const bands = mx_noise_float(vec3(a.mul(3.1), h.mul(17), this.time.mul(0.05))).mul(0.65).add(mx_noise_float(vec3(a.mul(8), h.mul(38), 5)).mul(0.35));
      const cloud = smoothstep(0.06, 0.42, bands).mul(smoothstep(0.02, 0.07, h)).mul(smoothstep(0.5, 0.16, h));
      const lit = mix(vec3(0.17, 0.065, 0.19), vec3(1.7, 0.62, 0.16), pow(facing, 5));
      const su = acos(sd.clamp(-1, 1)); const disc = wet ? exp(su.mul(su).mul(-22)).mul(0.2) : smoothstep(0.172, 0.166, su); const glare = exp(su.sub(0.16).max(0).mul(-8)).mul(0.75).add(exp(su.mul(-2.4)).mul(0.3));
      const turned = atan(d.y.sub(S.y), dot(d, normalize(cross(S, vec3(0, 1, 0)))));
      const shaft = pow(mx_noise_float(vec3(cos(turned).mul(2.6), sin(turned).mul(2.6), this.time.mul(0.22))).mul(0.5).add(0.5), 2).mul(exp(su.mul(-1.5)));
      const morning = mix(sky, lit, cloud.mul(0.75)).add(vec3(1.4, 0.6, 0.16).mul(glare)).add(vec3(1.2, 0.5, 0.15).mul(shaft.mul(0.5))).add(vec3(2.6, 1.9, 0.95).mul(disc));
      const dark = night.add(vec3(1.1, 1.15, 1.5).mul(dots)).add(bloom);
      return N3(mix(dark, morning, this.dawn).add(vec3(2.7, 2.2, 1.5).mul(this.flash)));
    };
    const fade = (): F => N(float(1).sub(pow(float(1).sub(this.level.clamp(0, 1)), 5)));
    const sky = crisp(overlay('miracle-sky', false), 0.9); sky.side = BackSide;
    const vP = varying(positionLocal);
    sky.colorNode = Fn(() => vec4(up(N3(normalize(vP))), fade()))();
    this.sky = piece('miracle-sky', new SphereGeometry(1, 48, 28), sky, -5);

    const sea = crisp(overlay('miracle-sea', false), 0.6); sea.side = FrontSide; sea.polygonOffset = true; sea.polygonOffsetFactor = -4; sea.polygonOffsetUnits = -4;
    const vW = varying(N3(positionWorld)); const vG = varying(N3(positionGeometry));
    sea.colorNode = Fn(() => {
      const rd = normalize(vW.sub(cameraPosition)).toVar(); const p = vW.xz; const T = this.time;
      // long slow waves, a little shiver on them, and the rings
      const wave = (kx: number, kz: number, w: number, amp: number): Node<'vec2'> => vec2(kx, kz).mul(cos(p.x.mul(kx).add(p.y.mul(kz)).add(T.mul(w))).mul(amp)) as unknown as Node<'vec2'>;
      const shiver = mx_noise_float(vec3(p.x.mul(5), p.y.mul(5), T.mul(0.9)));
      const ring = (at: V3, far: F, high: F): Node<'vec2'> => {
        const o = p.sub(at.xz); const r = length(o).max(0.02);
        return o.div(r).mul(sin(r.sub(far).mul(11)).mul(exp(abs(r.sub(far)).mul(-1.5))).mul(smoothstep(far.add(0.4), far, r)).mul(high)) as unknown as Node<'vec2'>;
      };
      const r0 = length(vG.xz); const swell = smoothstep(3.0, 3.25, r0).mul(smoothstep(3.5, 3.25, r0)).sub(smoothstep(3.9, 4.15, r0).mul(smoothstep(4.5, 4.2, r0)).mul(0.8));
      const slope = wave(1.3, 0.5, 0.9, 0.008).add(wave(-0.7, 1.9, 1.3, 0.006)).add(wave(3.1, 2.3, 2.1, 0.0022)).add(wave(-4.3, 3.7, 2.6, 0.0016)).add(vec2(shiver, shiver.mul(-0.7)).mul(0.011))
        .add(ring(N3(this.ringA), this.farA, this.highA)).add(ring(N3(this.ringB), this.farB, this.highB)).sub(vG.xz.div(r0.max(0.1)).mul(swell.mul(0.16)));
      const n = normalize(vec3(slope.x.negate(), 1, slope.y.negate()));
      const into = vec3(rd.x, abs(rd.y).negate().sub(0.03), rd.z); const d = into.sub(n.mul(dot(into, n).mul(2)));
      const back = up(N3(normalize(vec3(d.x, abs(d.y).add(0.012), d.z))), true);
      // the sun lies on it as a road of small lights
      const road = exp(dot(normalize(vec2(rd.x, rd.z)), normalize(N3(this.sun).xz)).sub(1).mul(46)).mul(this.dawn); const spark = smoothstep(0.22, 0.6, mx_noise_float(vec3(p.x.mul(6), p.y.mul(6), T.mul(1.5))).add(shiver.mul(0.5)));
      const face = float(1).sub(abs(rd.y)); const mirror = float(0.3).add(pow(face, 3).mul(0.7));
      const deep = mix(vec3(0.001, 0.0025, 0.012), vec3(0.03, 0.06, 0.16), this.dawn);
      // gold lies round where the light fell, and glitters
      const o = length(p.sub(this.ringB.xz)); const pool = exp(o.mul(-0.85)).mul(this.gold); const glit = pow(shiver.mul(0.5).add(0.5), 6).mul(6).add(0.35);
      return vec4(deep.add(back.mul(mirror)).add(vec3(1.5, 0.8, 0.25).mul(pool.mul(glit))).add(vec3(2.4, 1.3, 0.45).mul(road.mul(spark.mul(1.1).add(0.07)))), fade());
    })();
    this.sea = piece('miracle-sea', basin(), sea, -4);
  }
}

// ---- the dust ---------------------------------------------------------------------------------------------------------------------

/** Motes of the first dust. They drift; they wind into a disc round a point and fall into it; at the end they come home as light. */
export class Dust {
  static readonly COUNT = 3600;
  readonly mesh: Mesh; readonly time = f('ewaMirDustTime'); readonly level = f('ewaMirDustLevel');
  /** 0 adrift … 1 in the disc; 0 wide … 1 fallen into the point */
  readonly gather = f('ewaMirGather'); readonly fall = f('ewaMirFall');
  /** the middle of the drift, the point, the disc's own two axes (unit) and how wide it is (m) */
  readonly home = v3('ewaMirHome'); readonly point = v3('ewaMirPoint'); readonly U = v3('ewaMirU'); readonly V = v3('ewaMirV'); readonly wide = f('ewaMirWide', 2.6);
  /** 0..1: the way back: from round `from` into `to` */
  readonly back = f('ewaMirBack'); readonly from = v3('ewaMirFrom'); readonly to = v3('ewaMirTo'); readonly size = f('ewaMirSize', 1);

  constructor() {
    const n = Dust.COUNT; const pos = new Float32Array(n * 12); const sd = new Float32Array(n * 16); const idx: number[] = []; const r = rng(0x1d57);
    for (let i = 0; i < n; i++) {
      const s = [r(), r(), r(), r()];
      for (let c = 0; c < 4; c++) { pos.set([c % 2 === 0 ? -1 : 1, c < 2 ? -1 : 1, 0], (i * 4 + c) * 3); sd.set(s, (i * 4 + c) * 4); }
      idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3);
    }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('seed', new BufferAttribute(sd, 4)); g.setIndex(idx);
    const mat = crisp(overlay('miracle-dust', true));
    const q = attribute('seed', 'vec4') as unknown as Node<'vec4'>; const p = N3(positionGeometry); const T = this.time; const H = N3(this.home); const P = N3(this.point);
    const drift = H.add(vec3(q.x.sub(0.5).mul(11), q.y.mul(q.y).mul(4.6).add(0.1), q.z.sub(0.5).mul(11))).add(vec3(sin(T.mul(0.5).add(q.w.mul(TAU))), sin(T.mul(0.7).add(q.x.mul(TAU))).mul(0.5), cos(T.mul(0.4).add(q.y.mul(TAU)))).mul(0.3));
    const k = smoothstep(q.w.mul(0.45), q.w.mul(0.45).add(0.55), this.gather); const r0 = pow(q.x, 0.62).mul(this.wide).add(0.06); const sink = pow(float(1).sub(this.fall), q.y.mul(1.4).add(0.8));
    const rad = r0.mul(sink).max(0.01); const arm = floor(q.z.mul(2)).mul(Math.PI).add(q.z.mul(2.1)); const th = arm.add(r0.mul(2.3)).add(T.mul(float(3.2).div(r0.add(0.45)))).add(this.fall.mul(5));
    const disc = P.add(N3(this.U).mul(cos(th).mul(rad))).add(N3(this.V).mul(sin(th).mul(rad))).add(cross(N3(this.U), N3(this.V)).mul(q.w.sub(0.5).mul(0.22).mul(rad)));
    const b = smoothstep(q.w.mul(0.42), q.w.mul(0.42).add(0.58), this.back); const turn = q.x.mul(TAU).add(b.mul(4.5)); const loose = sin(b.mul(Math.PI)).mul(0.34).add(float(1).sub(b).mul(q.y.mul(2.1).add(0.3)));
    const way = mix(N3(this.from), N3(this.to), b.mul(b).mul(0.45).add(b.mul(0.55))).add(vec3(cos(turn).mul(loose), sin(b.mul(Math.PI)).mul(q.y.mul(1.3).add(0.15)).add(float(1).sub(b).mul(q.z.mul(0.6))), sin(turn).mul(loose)));
    const at = mix(mix(drift, disc, k), way, step(0.0001, this.back)); const toCam = normalize(cameraPosition.sub(at)); const right = normalize(cross(vec3(0, 1, 0), toCam)); const upw = cross(toCam, right);
    const big = pow(q.y, 5).mul(0.02).add(0.0085).mul(this.size).mul(sin(T.mul(q.x.mul(4).add(1.5)).add(q.z.mul(40))).mul(0.25).add(0.85));
    mat.positionNode = at.add(right.mul(p.x).add(upw.mul(p.y)).mul(big));
    const vq = varying(q); const vp = varying(p); const vk = varying(k); const vb = varying(b); const hot = varying(smoothstep(0.9, 0.05, rad));
    mat.colorNode = Fn(() => {
      const d = dot(vp.xy, vp.xy); const soft = exp(d.mul(-3.4)).mul(smoothstep(1, 0.75, d));
      const cool = mix(vec3(0.6, 0.78, 1.9), vec3(1.9, 1.35, 0.7), step(0.55, fract(vq.z.mul(7.3)))); const warm = mix(mix(vec3(0.5, 0.6, 1.9), vec3(2.0, 1.0, 0.36), step(0.4, fract(vq.z.mul(7.3)))), vec3(2.9, 2.4, 1.7), hot);
      const ends = mix(float(1), smoothstep(0, 0.12, vb).mul(smoothstep(1, 0.86, vb)), step(0.0001, this.back));
      return vec4(mix(mix(cool, warm, vk), vec3(2.3, 1.45, 0.6), step(0.0001, this.back)), soft.mul(this.level).mul(ends).clamp(0, 1));
    })();
    this.mesh = piece('miracle-dust', g, mat, 6);
  }
}

// ---- the figure in the stars ----------------------------------------------------------------------------------------------------------

type P2 = readonly [number, number];
/** Its own shape in lines from star to star, in the order they are drawn: the crown, the body to the curl of its end, a wing and the other. */
const WING: readonly P2[] = [[0.15, 0.36], [0.5, 0.66], [1.06, 1.0], [0.8, 0.56], [1.12, 0.46], [0.74, 0.24], [0.9, 0.0], [0.36, 0.1], [0.15, 0.36]];
const LINES: readonly (readonly P2[])[] = [
  [[-0.24, 0.9], [-0.1, 1.0], [0.1, 1.0], [0.24, 0.9], [0.0, 0.84], [-0.24, 0.9]],
  [[0.0, 0.84], [-0.17, 0.66], [0, 0.46], [0.17, 0.66], [0.0, 0.84]],
  [[0, 0.46], [0.15, 0.36], [0.07, 0.02], [-0.1, -0.32], [0.14, -0.62], [0.05, -0.92], [-0.2, -0.98], [-0.3, -0.78], [-0.14, -0.7]],
  [[0, 0.46], [-0.15, 0.36], [0.07, 0.02]], WING, WING.map(([x, y]) => [-x, y] as const),
];

export class Figure {
  readonly mesh: Mesh; readonly drawn = f('ewaMirDrawn'); readonly level = f('ewaMirFigLevel'); readonly time = f('ewaMirFigTime');
  constructor() {
    // position: in the plane; `mark`: (how far along the drawing, across or along the quad -1..1, star 1 or line 0, a dice)
    const pos: number[] = []; const mark: number[] = []; const idx: number[] = []; const total = LINES.reduce((n, l) => n + l.length - 1, 0); let done = 0; const r = rng(0x57a2); const seen = new Set<string>();
    const quad = (c: readonly P2[], m: readonly (readonly [number, number, number, number, number])[]): void => { const b = pos.length / 3; c.forEach(([x, y]) => pos.push(x, y, 0)); m.forEach((v) => mark.push(...v)); idx.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); };
    for (const l of LINES) for (let i = 0; i < l.length; i++) {
      const [x, y] = l[i]!; const at = done / total; const key = `${x},${y}`;
      if (!seen.has(key)) { seen.add(key); const s = 0.075 + r() * 0.06; const d = r(); quad([[x - s, y - s], [x + s, y - s], [x - s, y + s], [x + s, y + s]], [[at, -1, -1, 1, d], [at, 1, -1, 1, d], [at, -1, 1, 1, d], [at, 1, 1, 1, d]]); }
      if (i === l.length - 1) continue;
      const [x1, y1] = l[i + 1]!; const len = Math.hypot(x1 - x, y1 - y); const gap = 0.035 / len; const nx = (-(y1 - y) / len) * 0.0065; const ny = ((x1 - x) / len) * 0.0065;
      const a: P2 = [x + (x1 - x) * gap, y + (y1 - y) * gap]; const b: P2 = [x1 - (x1 - x) * gap, y1 - (y1 - y) * gap]; done++; const t1 = done / total;
      quad([[a[0] - nx, a[1] - ny], [a[0] + nx, a[1] + ny], [b[0] - nx, b[1] - ny], [b[0] + nx, b[1] + ny]], [[at, -1, 0, 0, 0], [at, 1, 0, 0, 0], [t1, -1, 0, 0, 0], [t1, 1, 0, 0, 0]]);
    }
    const g = new BufferGeometry(); const m = new Float32Array(mark); const n = m.length / 5; const A = new Float32Array(n * 4); const B = new Float32Array(n);
    for (let i = 0; i < n; i++) { A.set(m.subarray(i * 5, i * 5 + 4), i * 4); B[i] = m[i * 5 + 4]!; }
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('mark', new BufferAttribute(A, 4)); g.setAttribute('dice', new BufferAttribute(B, 1)); g.setIndex(idx);
    const mat = crisp(overlay('miracle-figure', true));
    const vM = varying(attribute('mark', 'vec4') as unknown as Node<'vec4'>); const vD = varying(attribute('dice', 'float') as unknown as F);
    mat.colorNode = Fn(() => {
      const on = smoothstep(vM.x.sub(0.002), vM.x.add(0.02), this.drawn); const fresh = exp(this.drawn.sub(vM.x).max(0).mul(-16)).mul(step(this.drawn, 1.3));
      const line = smoothstep(1, 0.3, abs(vM.y)).mul(0.95); const d = length(vM.yz);
      const star = exp(d.mul(d).mul(-44)).mul(1.4).add(exp(abs(vM.y).mul(-30)).add(exp(abs(vM.z).mul(-30))).mul(pow(float(1).sub(d).clamp(0, 1), 2)).mul(0.9)).add(pow(float(1).sub(d).clamp(0, 1), 3).mul(0.22)).mul(sin(this.time.mul(5).add(vD.mul(40))).mul(0.2).add(0.9));
      const s = mix(line, star, vM.w).mul(on).mul(fresh.mul(1.1).add(0.75)).mul(this.level);
      return vec4(mix(vec3(0.9, 1.15, 2.3), vec3(3, 2.4, 1.5), fresh.add(vM.w.mul(0.5)).clamp(0, 1)), s.clamp(0, 1));
    })();
    this.mesh = piece('miracle-figure', g, mat, -2);
  }
}

// ---- the disc ------------------------------------------------------------------------------------------------------------------------------

/** The gas the dust winds up in: two bright arms on a flat disc (XY, radius 1), faster towards the middle, with dark lanes in it. */
export class Spiral {
  readonly mesh: Mesh; readonly time = f('ewaMirSpiralTime'); readonly level = f('ewaMirSpiral'); readonly heat = f('ewaMirSpiralHeat');
  constructor() {
    const mat = crisp(overlay('miracle-spiral', true));
    mat.colorNode = Fn(() => {
      const q = uv().sub(0.5).mul(2); const r = length(q).max(0.004); const a = atan(q.y, q.x); const T = this.time; const wind = a.add(pow(r, 0.45).mul(6.5)).add(T.mul(0.9));
      const c = vec3(cos(wind).mul(1.5), sin(wind).mul(1.5), r.mul(3).sub(T.mul(0.25))); const n = mx_noise_float(c).mul(0.6).add(mx_noise_float(c.mul(3.1)).mul(0.4)); const fine = mx_noise_float(vec3(cos(wind).mul(4), sin(wind).mul(4), r.mul(22)));
      const arm = pow(cos(wind.mul(2)).mul(0.5).add(0.5), 1.6); const gas = smoothstep(-0.35, 0.75, n).mul(arm.mul(0.85).add(0.15)).mul(smoothstep(-0.9, 0.5, fine).mul(0.5).add(0.5));
      const body = gas.mul(smoothstep(1, 0.35, r)).mul(exp(r.mul(-1.3)).mul(1.7)); const core = exp(r.mul(r).mul(-60)).add(exp(r.mul(-7)).mul(0.5));
      const col = mix(mix(vec3(0.16, 0.2, 1.05), vec3(1.15, 0.42, 0.6), smoothstep(0.85, 0.4, r)), vec3(2.3, 1.35, 0.5), smoothstep(0.5, 0.08, r).add(this.heat.mul(0.5)).clamp(0, 1));
      return vec4(mix(col, vec3(3, 2.6, 1.9), core.clamp(0, 1)), body.add(core.mul(this.heat.mul(0.6).add(0.4))).mul(this.level).clamp(0, 1));
    })();
    this.mesh = piece('miracle-spiral', new PlaneGeometry(2, 2), mat, -2);
  }
}

// ---- the star -----------------------------------------------------------------------------------------------------------------------------

/** The newborn star on a card turned to the camera: a boiling face, a rim of fire, a crown of streamers. The card is four radii wide. */
export class NewStar {
  readonly mesh: Mesh; readonly time = f('ewaMirStarTime'); readonly level = f('ewaMirStarLevel'); readonly crown = f('ewaMirCrown', 1);
  constructor() {
    const mat = crisp(overlay('miracle-star', false));
    mat.colorNode = Fn(() => {
      const q = uv().sub(0.5).mul(4); const r = length(q); const a = atan(q.y, q.x); const T = this.time;
      const z = pow(float(1).sub(r.mul(r)).max(0), 0.5); const s = vec3(q.x, q.y, z);
      const boil = mx_noise_float(s.mul(2.6).add(vec3(T.mul(0.5), 0, T.mul(0.7)))).mul(0.55).add(mx_noise_float(s.mul(7).add(vec3(0, T.mul(1.1), 4))).mul(0.45));
      const grain = smoothstep(-0.5, 0.6, boil); const limb = pow(float(1).sub(z), 2);
      const face = mix(vec3(1.25, 0.36, 0.045), vec3(2.5, 1.55, 0.6), grain).add(vec3(1.2, 0.8, 0.4).mul(limb));
      const on = smoothstep(1.005, 0.985, r);
      const ray = mx_noise_float(vec3(cos(a).mul(2.4), sin(a).mul(2.4), r.mul(0.8).sub(T.mul(1.2)))).mul(0.5).add(0.5); const fine = mx_noise_float(vec3(cos(a).mul(9), sin(a).mul(9), r.mul(0.6).sub(T.mul(1.9)))).mul(0.5).add(0.5);
      const out = r.sub(1).max(0); const crown = exp(out.mul(-9)).mul(0.85).add(exp(out.mul(-2.3)).mul(ray.mul(fine).mul(1.25))).mul(smoothstep(2, 1.25, r)).mul(this.crown).clamp(0, 1);
      return vec4(mix(vec3(1.9, 0.95, 0.32), face, on), mix(crown, float(1), on).mul(this.level).clamp(0, 1));
    })();
    this.mesh = piece('miracle-star', new PlaneGeometry(4, 4), mat, -1);
  }
}

// ---- the light that falls ------------------------------------------------------------------------------------------------------------------

/** One falling star: where from, where to (m, world), when it lands (s on the shower's own clock), how long it falls, how thick it is. */
export interface FallingStar { readonly landS: number; readonly fallS: number; readonly thick: number }

/** The shower. Each star is a ribbon turned to the camera: a white head, a long tail. Their places are set once per play. */
export class Shower {
  readonly mesh: Mesh; readonly time = f('ewaMirShowerTime', -9); readonly stars: readonly FallingStar[];
  private readonly a: BufferAttribute; private readonly b: BufferAttribute;
  static readonly SEGS = 10;

  constructor(stars: readonly FallingStar[]) {
    this.stars = stars;
    const m = Shower.SEGS + 1; const n = stars.length; const pos = new Float32Array(n * m * 6); const t = new Float32Array(n * m * 6); const idx: number[] = []; let o = 0;
    for (const s of stars) for (let j = 0; j < m; j++) { for (const side of [-1, 1]) { pos.set([j / Shower.SEGS, side, 0], o * 3); t.set([s.landS, s.fallS, s.thick], o * 3); o++; } if (j > 0) idx.push(o - 4, o - 3, o - 2, o - 2, o - 3, o - 1); }
    const g = new BufferGeometry(); this.a = new BufferAttribute(new Float32Array(n * m * 6), 3); this.b = new BufferAttribute(new Float32Array(n * m * 6), 3);
    g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('when', new BufferAttribute(t, 3)); g.setAttribute('start', this.a); g.setAttribute('land', this.b); g.setIndex(idx);
    const mat = crisp(overlay('miracle-shower', true));
    const p = N3(positionGeometry); const A = attribute('start', 'vec3') as unknown as V3; const B = attribute('land', 'vec3') as unknown as V3; const w = attribute('when', 'vec3') as unknown as V3;
    const k = this.time.sub(w.x).div(w.y).add(1); const len = float(0.42); const head = k.min(1); const at = mix(A, B, head.sub(p.x.mul(len).mul(smoothstep(0, 0.35, k))).max(0)); const dir = normalize(B.sub(A));
    const across = normalize(cross(dir, normalize(cameraPosition.sub(at)))); const taper = pow(float(1).sub(p.x), 1.3).mul(smoothstep(0, 0.06, p.x).mul(0.45).add(0.55));
    mat.positionNode = at.add(across.mul(p.y).mul(w.z).mul(taper)).sub(dir.mul(w.z).mul(smoothstep(0.1, 0, p.x).mul(-0.6)));
    const vx = varying(p.x); const vy = varying(p.y); const vk = varying(k); const vw = varying(w.z);
    mat.colorNode = Fn(() => {
      const core = exp(vy.mul(vy).mul(-9)); const halo = pow(float(1).sub(abs(vy)), 2).mul(0.35); const tail = pow(float(1).sub(vx), 1.7);
      const torn = mx_noise_float(vec3(vy.mul(2), vx.mul(9).add(vk.mul(7)), vw.mul(90))).mul(0.5).add(0.75);
      const live = step(0, vk).mul(smoothstep(1.28, 1, vk)).mul(smoothstep(0, 0.12, vk));
      const col = mix(vec3(0.85, 0.5, 1.3), mix(vec3(1.9, 0.95, 0.3), vec3(3.2, 2.7, 2), core.mul(tail)), smoothstep(0.95, 0.3, vx));
      return vec4(col, core.add(halo).mul(tail).mul(torn).mul(live).clamp(0, 1));
    })();
    this.mesh = piece('miracle-shower', g, mat, 9);
  }

  /** Sets star `i` on its way (the attribute is uploaded once, by `placed`). */
  place(i: number, from: { readonly x: number; readonly y: number; readonly z: number }, to: { readonly x: number; readonly y: number; readonly z: number }): void {
    const m = (Shower.SEGS + 1) * 2;
    for (let v = i * m; v < (i + 1) * m; v++) { this.a.setXYZ(v, from.x, from.y, from.z); this.b.setXYZ(v, to.x, to.y, to.z); }
  }
  placed(): void { this.a.needsUpdate = true; this.b.needsUpdate = true; }
}

// ---- the shafts ------------------------------------------------------------------------------------------------------------------------------

/** Shafts of light over the whole lens, out of the place a light stands in the picture: they lie before whoever stands in it. */
export class Shafts {
  readonly mesh: Mesh; readonly level = f('ewaMirShafts'); readonly time = f('ewaMirShaftTime');
  /** where the light stands, in picture heights from the middle of the picture; the picture's width in heights */
  readonly fx = f('ewaMirShaftX'); readonly fy = f('ewaMirShaftY'); readonly aspect = f('ewaMirShaftAspect', 1.78); readonly cool = f('ewaMirShaftCool');
  constructor() {
    const mat = crisp(overlay('miracle-shafts', true)); mat.depthTest = false;
    mat.colorNode = Fn(() => {
      const p = vec2(uv().x.sub(0.5).mul(this.aspect), uv().y.sub(0.5)).sub(vec2(this.fx, this.fy)); const r = length(p); const a = atan(p.y, p.x); const T = this.time;
      const n = mx_noise_float(vec3(cos(a).mul(3.3), sin(a).mul(3.3), T.mul(0.35))).mul(0.6).add(mx_noise_float(vec3(cos(a).mul(9), sin(a).mul(9), T.mul(0.5).add(4))).mul(0.4));
      const s = smoothstep(-0.05, 0.65, n).mul(exp(r.mul(-1.25))).mul(smoothstep(0.0, 0.16, r).mul(0.8).add(0.2)).add(exp(r.mul(-5)).mul(0.35));
      return vec4(mix(vec3(1.6, 0.92, 0.38), vec3(1.5, 1.3, 1.1), this.cool), s.mul(this.level).clamp(0, 1));
    })();
    this.mesh = piece('miracle-shafts', new PlaneGeometry(1, 1), mat, 38);
  }
}

export function free(m: Mesh): void { m.geometry.dispose(); (m.material as MeshBasicNodeMaterial).dispose(); }
