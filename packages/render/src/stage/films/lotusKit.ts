/**
 * The set pieces of Crimson Lotus Prison (films/lotus.ts): a polar night with an aurora, the black ice of a lake, frost that grows in
 * ferns (over the ice, and over the lens itself), the lotus, the snow, and the breath that freezes all of it.
 *
 * The ferns are grown once, branch by branch, into two small textures that hold for every point how bright it is and when it was reached:
 * the shader only asks whether that moment has come. The same ferns in red are the veins that race through the ice at the blow.
 */
import {
  BackSide, BufferAttribute, BufferGeometry, ClampToEdgeWrapping, CylinderGeometry, DataTexture, DoubleSide, FrontSide, LinearFilter, LinearMipmapLinearFilter, PlaneGeometry, RGFormat, SphereGeometry, UnsignedByteType,
} from 'three/webgpu';
import type { Mesh, Node } from 'three/webgpu';
import {
  Fn, Loop, abs, atan, attribute, cameraPosition, cos, cross, dot, exp, float, floor, fract, length, max, min, mix, modelWorldMatrix, mx_noise_float, normalFlat, normalView, normalize, positionGeometry, positionLocal,
  positionViewDirection, positionWorld, pow, sin, smoothstep, step, texture, uv, varying, vec2, vec3, vec4,
} from 'three/tsl';
import { N, N3, f, overlay, piece, spun, v3 } from '../cinemaKit.js';
import { rng } from '../signatureKit.js';
import { basin, crisp } from './miracleKit.js';

type F = Node<'float'>;
type V2 = Node<'vec2'>;
type V3 = Node<'vec3'>;
const TAU = Math.PI * 2;

// ---- ferns ---------------------------------------------------------------------------------------------------------------------

/** A picture of frost: red how thick it is, green when it was reached (0..1). */
class Ferns {
  readonly data: Uint8Array; private readonly late: Float32Array; private readonly r = rng(0xf3057);
  constructor(readonly w: number, readonly h: number) { this.data = new Uint8Array(w * h * 2); this.late = new Float32Array(w * h).fill(1); }

  /** One stem from (x, y) along `dir`, `len` pixels, born at `t0`, growing `rate` of the whole time a pixel; twigs at sixty degrees, and twigs on those. */
  stem(x: number, y: number, dir: number, len: number, t0: number, rate: number, thick: number, depth: number): void {
    const gap = Math.max(5, len * 0.062); let next = gap * (0.6 + this.r() * 0.5); let side = this.r() < 0.5 ? 1 : -1; let bend = (this.r() - 0.5) * 0.004;
    for (let s = 0; s < len; s += 1.3) {
      const k = s / len; this.dot(x, y, thick * (1 - 0.72 * k), t0 + s * rate); bend += (this.r() - 0.5) * 0.0013; dir += bend * 1.3; x += Math.cos(dir) * 1.3; y += Math.sin(dir) * 1.3;
      if (x < -20 || y < -20 || x > this.w + 20 || y > this.h + 20) return;
      if (depth > 0 && s > next && k < 0.95) {
        const reach = (len - s) * (depth === 3 ? 0.44 : 0.5) * (0.75 + this.r() * 0.4) * Math.min(1, 0.35 + k * 3);
        for (const q of depth === 3 ? [side, -side] : [side]) if (reach > 4) this.stem(x, y, dir + q * (1.02 + (this.r() - 0.5) * 0.16), reach, t0 + s * rate, rate * 1.5, thick * 0.66, depth - 1);
        side = -side; next = s + gap * (0.75 + this.r() * 0.5);
      }
    }
  }
  private dot(x: number, y: number, thick: number, t: number): void {
    const R = thick < 0.6 ? 1 : 2; const x0 = Math.round(x); const y0 = Math.round(y); const { w, h, data, late } = this;
    for (let py = Math.max(0, y0 - R); py <= Math.min(h - 1, y0 + R); py++) for (let px = Math.max(0, x0 - R); px <= Math.min(w - 1, x0 + R); px++) {
      const dx = px - x; const dy = py - y; const v = Math.max(0, Math.min(1, thick + 0.6 - Math.sqrt(dx * dx + dy * dy))) * 255; const at = py * w + px;
      if (v > data[at * 2]!) data[at * 2] = v;
      if (t < late[at]!) late[at] = t;   // a pixel beyond its edge as well: the smoothed edge is born with the twig
    }
  }
  map(): DataTexture {
    const { w, h, late, data } = this;
    for (let i = 0; i < late.length; i++) data[i * 2 + 1] = Math.min(1, late[i]!) * 255;
    const t = new DataTexture(data, w, h, RGFormat, UnsignedByteType); t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.wrapS = t.wrapT = ClampToEdgeWrapping; t.needsUpdate = true;
    return t;
  }
  /** From the middle outwards, in all directions. */
  static star(size: number, arms: number): DataTexture {
    const q = new Ferns(size, size); const r = rng(0x1ce); const c = size / 2;
    for (let i = 0; i < arms; i++) { const len = c * (0.8 + r() * 0.2); q.stem(c, c, ((i + (r() - 0.5) * 0.4) / arms) * TAU, len, 0, 0.9 / len, 1.15, 3); }
    return q.map();
  }
  /** From the four edges of a picture inwards. */
  static pane(w: number, h: number): DataTexture {
    const q = new Ferns(w, h); const r = rng(0x9a4e); const n = 30;
    for (let i = 0; i < n; i++) {
      const s = ((i + r() * 0.8) / n) * 2 * (w + h); let x = 0; let y = 0; if (s < w) x = s; else if (s < w + h) { x = w; y = s - w; } else if (s < 2 * w + h) { x = 2 * w + h - s; y = h; } else y = 2 * (w + h) - s;
      const dir = Math.atan2(h * 0.5 - y, w * 0.5 - x) + (r() - 0.5) * 0.9; const len = h * (0.36 + r() * 0.34); q.stem(x, y, dir, len, r() * 0.22, 0.75 / len, 2.1, 3);
    }
    return q.map();
  }
}

// ---- the polar night and the lake -------------------------------------------------------------------------------------------------

export class Polar {
  readonly sky: Mesh; readonly ice: Mesh; readonly ferns = Ferns.star(1024, 11);
  readonly level = f('ewaLotLevel'); readonly time = f('ewaLotTime'); readonly glow = f('ewaLotAurora', 1);
  /** an impact frame: everything deep crimson; 0..1 how red the aurora has turned */
  readonly flash = f('ewaLotFlash'); readonly red = f('ewaLotRed');
  /** the frost on the lake: where it starts, how far it has come (0..1); the veins in it: where from, how far, how hot */
  readonly from = v3('ewaLotFrom'); readonly grown = f('ewaLotGrown'); readonly heart = v3('ewaLotHeart'); readonly veins = f('ewaLotVeins'); readonly hot = f('ewaLotHot');
  /** the light of the lotus on the ice round it (0..1) */
  readonly bloom = f('ewaLotBloom');
  /** half the size of the field of ferns (m) */
  static readonly FIELD = 8;

  constructor() {
    const above = (d: V3, n: number): V3 => {
      const h = d.y; const a = atan(d.z, d.x); const T = this.time;
      // the curtains: a winding line on the floor of the sky, seen through layer after layer on its way up
      const sum = vec3(0).toVar(); const hy = max(h, 0.0).mul(1.7).add(0.2);
      Loop(n, ({ i }) => {
        const k = float(i).div(n); const p = d.xz.mul(float(0.75).add(k.mul(0.55)).div(hy)).toVar();
        const w = mx_noise_float(vec3(p.x.mul(0.62).add(T.mul(0.05)), p.y.mul(0.3), T.mul(0.06))).toVar(); const w2 = mx_noise_float(vec3(p.x.mul(0.5).sub(3.1), p.y.mul(0.55).add(T.mul(0.06)), 7));
        const ray = sin(p.x.mul(17).add(p.y.mul(9)).add(w.mul(26))).mul(0.28).add(0.72);
        const s = exp(abs(w.sub(0.04)).mul(-27)).mul(1.35).mul(ray).add(exp(abs(w2.add(0.12)).mul(-32)).mul(0.6));
        const c = mix(mix(vec3(0.05, 1.15, 0.55), vec3(0.06, 0.45, 1.15), smoothstep(0.08, 0.45, k)), vec3(0.62, 0.1, 1.05), smoothstep(0.35, 0.85, k));
        sum.addAssign(mix(c, vec3(0.5, 0.004, 0.007).mul(float(1).sub(k.mul(0.5))), this.red).mul(s.mul(pow(float(1).sub(k), 1.15)).mul(smoothstep(0, 0.12, k).mul(0.5).add(0.5))));
      });
      const aurora = sum.div(n).mul(4.6).mul(smoothstep(0.03, 0.3, h)).mul(smoothstep(1.02, 0.55, h).mul(0.6).add(0.4)).mul(this.glow);
      const base = mix(vec3(0.011, 0.034, 0.06), vec3(0.0022, 0.005, 0.016), smoothstep(-0.02, 0.5, h));
      const cell = vec2(a.mul(25), h.mul(32)); const id = floor(cell); const r = fract(sin(dot(id, vec2(127.1, 311.7))).mul(43758.5)); const o = fract(cell).sub(0.5).sub(vec2(r.sub(0.5), fract(r.mul(31.7)).sub(0.5)).mul(0.6));
      const star = exp(dot(o, o).mul(-420)).mul(step(0.6, fract(r.mul(57.3)))).mul(1.4).mul(smoothstep(0.08, 0.3, h));
      return N3(base.add(aurora).add(vec3(0.8, 0.95, 1.1).mul(star.mul(0.8))));
    };
    const fade = (): F => N(float(1).sub(pow(float(1).sub(this.level.clamp(0, 1)), 5)));
    const sky = crisp(overlay('lotus-sky', false), 0.85); sky.side = BackSide; const vP = varying(positionLocal);
    sky.colorNode = Fn(() => {
      const d = normalize(vP).toVar(); const a = atan(d.z, d.x);
      const ridge = (k: number, high: number, seed: number): F => N(abs(mx_noise_float(vec3(cos(a).mul(k), sin(a).mul(k), seed))).mul(-high).add(high).add(mx_noise_float(vec3(cos(a).mul(k * 5), sin(a).mul(k * 5), seed)).mul(high * 0.16)));
      const col = above(N3(d), 13).toVar();
      // two ranges of white mountains under it
      const far = ridge(2.3, 0.17, 3); const near = ridge(3.4, 0.1, 9);
      const face = (top: F, seed: number): F => N(smoothstep(-0.2, 0.5, mx_noise_float(vec3(a.mul(26), d.y.sub(top).mul(40), seed))).mul(smoothstep(-0.12, 0, d.y.sub(top))));
      const lit = mix(vec3(0.09, 0.3, 0.33), vec3(0.3, 0.03, 0.03), this.red);
      col.assign(mix(col, vec3(0.012, 0.035, 0.06).add(lit.mul(face(far, 1).mul(0.55))), smoothstep(0.004, -0.004, d.y.sub(far))));
      col.assign(mix(col, vec3(0.005, 0.015, 0.03).add(lit.mul(face(near, 5).mul(0.4))), smoothstep(0.003, -0.003, d.y.sub(near))));
      return vec4(mix(col, vec3(0.5, 0.004, 0.003).add(col.mul(vec3(1.4, 0.08, 0.04))), this.flash), fade());
    })();
    this.sky = piece('lotus-sky', new SphereGeometry(1, 48, 28), sky, -5);

    const ice = crisp(overlay('lotus-ice', false), 0.6); ice.side = FrontSide; ice.polygonOffset = true; ice.polygonOffsetFactor = -4; ice.polygonOffsetUnits = -4;
    const vW = varying(N3(positionWorld)); const vG = varying(N3(positionGeometry));
    ice.colorNode = Fn(() => {
      const rd = normalize(vW.sub(cameraPosition)).toVar(); const p = vW.xz;
      const fern = (at: V3, turn: number): V2 => { const q = p.sub(at.xz); const c = Math.cos(turn); const s = Math.sin(turn); return texture(this.ferns, vec2(q.x.mul(c).sub(q.y.mul(s)), q.x.mul(s).add(q.y.mul(c))).div(Polar.FIELD * 2).add(0.5)).rg as unknown as V2; };
      // the white cracks, at three depths in the black ice
      const crack = (deep: number, k: number): F => { const q = p.add(rd.xz.div(max(abs(rd.y), 0.16)).mul(deep)).mul(k); const w = mx_noise_float(vec3(q, deep * 9)).add(mx_noise_float(vec3(q.mul(2.7), deep * 5)).mul(0.28)); return N(smoothstep(0.02, 0.0, abs(w))); };
      const cracks = crack(0, 0.62).mul(0.55).add(crack(0.22, 0.9).mul(0.3)).add(crack(0.6, 0.55).mul(0.2)); const cloud = smoothstep(-0.1, 0.9, mx_noise_float(vec3(p.mul(0.8).add(rd.xz.div(max(abs(rd.y), 0.16)).mul(0.5)), 2)));
      const grit = mx_noise_float(vec3(p.mul(7), 1)); const face = pow(float(1).sub(abs(rd.y)), 4);
      const back = above(N3(normalize(vec3(rd.x.add(grit.mul(0.03)), abs(rd.y).add(0.035), rd.z.add(grit.mul(0.03))))), 6);
      const t = fern(N3(this.from), 0); const age = this.grown.sub(t.y); const on = smoothstep(-0.004, 0.02, age).mul(t.x); const tip = exp(age.max(0).mul(-26)).mul(t.x).mul(step(0, age));
      const hoar = smoothstep(0.02, 0.5, this.grown.sub(length(p.sub(N3(this.from).xz)).div(Polar.FIELD))).mul(grit.mul(0.35).add(0.6));
      const v = fern(N3(this.heart), 0.7); const ran = this.veins.sub(v.y); const vein = smoothstep(-0.004, 0.02, ran).mul(v.x); const head = exp(ran.max(0).mul(-15)).mul(v.x).mul(step(0, ran));
      const r = length(p.sub(N3(this.heart).xz)); const pool = exp(r.mul(-0.75)).mul(this.bloom);
      const r0 = length(vG.xz); const bank = smoothstep(3.0, 3.4, r0).mul(smoothstep(4.5, 3.9, r0));
      const snow = bank.mul(0.85).add(smoothstep(4.3, 6.5, r0).mul(0.55)).mul(grit.mul(0.3).add(0.85)).clamp(0, 1);
      const body = vec3(0.0035, 0.014, 0.027).add(vec3(0.02, 0.07, 0.1).mul(cloud.mul(0.5))).add(back.mul(face.mul(0.75).add(0.13))).add(vec3(0.2, 0.48, 0.56).mul(cracks.mul(0.5)));
      const white = mix(body, vec3(0.085, 0.2, 0.26).add(back.mul(0.1)).mul(grit.mul(0.2).add(0.9)), snow.mul(0.8).add(hoar.mul(0.3)).clamp(0, 1));
      const frosted = white.add(vec3(0.3, 0.78, 1).mul(on.mul(0.75))).add(vec3(0.9, 1.9, 2.2).mul(tip));
      const tinted = frosted.mul(mix(vec3(1), vec3(0.3, 0.055, 0.07), this.red.mul(0.92))).add(vec3(0.3, 0.8, 1).mul(pool.mul(0.22).mul(float(1).sub(this.hot)))).add(vec3(1.5, 0.03, 0.015).mul(pool.mul(this.hot).mul(0.34)))
        .add(vec3(2.2, 0.06, 0.025).mul(vein.mul(this.hot))).add(vec3(3, 0.7, 0.3).mul(head.mul(this.hot)));
      return vec4(mix(tinted, vec3(0.42, 0.004, 0.002).add(tinted.mul(vec3(0.9, 0.05, 0.05))), this.flash), fade());
    })();
    this.ice = piece('lotus-ice', basin(), ice, -4);
  }
}

// ---- the lotus -------------------------------------------------------------------------------------------------------------------------

/** Petals a ring has, how long they are (of the longest), how they stand when open (radians from upright, at the root and at the tip) and when shut. */
const RINGS: readonly { n: number; l: number; o: readonly [number, number]; c: readonly [number, number]; w: number }[] = [
  { n: 5, l: 0.56, o: [0.62, 0.12], c: [0.62, -0.95], w: 0.2 }, { n: 7, l: 0.7, o: [0.95, 0.42], c: [0.72, -0.85], w: 0.2 }, { n: 8, l: 0.83, o: [1.2, 0.72], c: [0.82, -0.66], w: 0.21 },
  { n: 10, l: 0.94, o: [1.38, 1.0], c: [0.9, -0.68], w: 0.205 }, { n: 12, l: 1.05, o: [1.5, 1.2], c: [0.98, -0.7], w: 0.195 },
];
const PU = 6; const PV = 11;

/** A lotus of ice. In the mesh's own frame it stands on y 0 and its longest petal is about 1. Every cell of a petal is a splinter of its own. */
export class Lotus {
  readonly mesh: Mesh; readonly time = f('ewaLotusTime');
  /** 0 not there … 1 full size; 0 shut … 1 open, petal by petal from the outside in; 0..1 how far the crimson has climbed; seconds since it burst */
  readonly size = f('ewaLotusSize'); readonly open = f('ewaLotusOpen'); readonly blood = f('ewaLotusBlood'); readonly burst = f('ewaLotusBurst'); readonly pulse = f('ewaLotusPulse'); readonly level = f('ewaLotusLevel', 1);
  /** how much of the sky's light still falls on it (shut, it is dark inside) */
  readonly dim = f('ewaLotusDim', 1);
  /** how far from the middle the petals stand (of the longest): wide enough for the feet of the foe */
  readonly root = f('ewaLotusRoot', 0.1);
  readonly triangles: number;

  constructor() {
    const pos: number[] = []; const petal: number[] = []; const stand: number[] = []; const sd: number[] = []; const r = rng(0x107a5); let at = 0; const all = RINGS.reduce((n, q) => n + q.n, 0);
    RINGS.slice().reverse().forEach((q, ri) => {
      for (let i = 0; i < q.n; i++) {
        const ang = ((i + (ri % 2) * 0.5) / q.n) * TAU + (r() - 0.5) * 0.1; const order = (at + r() * 2) / all; at++; const l = q.l * (0.95 + r() * 0.1); const tilt = (r() - 0.5) * 0.12;
        for (let v = 0; v < PV; v++) for (let u = 0; u < PU; u++) {
          const c = [(u + 0.5) / PU * 2 - 1, (v + 0.5) / PV]; const s = [r(), r(), r(), r()];
          for (const [du, dv] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]] as const) { pos.push((u + du) / PU * 2 - 1, (v + dv) / PV, 0); petal.push(ang, l, order, q.w); stand.push(q.o[0] + tilt, q.o[1] + tilt, q.c[0], q.c[1]); sd.push(c[0]!, c[1]!, s[0]!, s[1]!); }
        }
      }
    });
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    for (const [n, a] of [['petal', petal], ['stand', stand], ['cell', sd]] as const) g.setAttribute(n, new BufferAttribute(new Float32Array(a), 4));
    this.triangles = pos.length / 9;
    const mat = overlay('lotus-petals', false); mat.depthWrite = true; mat.side = DoubleSide;
    const p = N3(positionGeometry); const P = attribute('petal', 'vec4') as unknown as Node<'vec4'>; const S = attribute('stand', 'vec4') as unknown as Node<'vec4'>; const C = attribute('cell', 'vec4') as unknown as Node<'vec4'>;
    const o = smoothstep(0, 1, this.open.mul(1.55).sub(P.z.mul(0.55)).clamp(0, 1)); const born = smoothstep(0, 1, this.size.mul(1.3).sub(P.z.mul(0.3)).clamp(0, 1));
    const swing = sin(o.mul(Math.PI)).mul(0.16);
    const a0 = mix(S.z, S.x.add(swing), o); const a1 = mix(S.w, S.y.add(swing), o); const b = a1.sub(a0);
    /** A point of the petal: `u` across, `v` along, in the lotus' frame. */
    const on = (u: F, v: F): V3 => {
      const L = P.y.mul(born); const th = a0.add(b.mul(v)); const k = b.add(step(abs(b), 0.02).mul(0.04));
      const rr = cos(a0).sub(cos(th)).div(k).mul(L).add(born.mul(this.root)); const yy = sin(th).sub(sin(a0)).div(k).mul(L);
      const wide = pow(sin(pow(v.clamp(0.0001, 1), 0.72).mul(Math.PI)).max(0), 0.72).mul(P.w).mul(born).mul(mix(float(1.28), float(1), o)).add(float(1).sub(v).mul(0.012));
      const cup = u.mul(u).mul(wide).mul(mix(float(0.62), float(0.4), o)); const keel = exp(abs(u).mul(-7)).mul(-0.012); const inw = cup.add(keel);
      const R = rr.sub(cos(th).mul(inw)); const Y = yy.add(sin(th).mul(inw)); const x = u.mul(wide);
      return N3(vec3(cos(P.x).mul(R).sub(sin(P.x).mul(x)), Y, sin(P.x).mul(R).add(cos(P.x).mul(x))));
    };
    const here = on(N(p.x), N(p.y)); const mid = on(N(C.x), N(C.y)); const B = this.burst; const broken = step(0.0001, B);
    // the burst: out fast, soon slow; then it drifts down like snow, turning over and over
    const away = normalize(vec3(mid.x, mid.y.mul(0.7).sub(0.1), mid.z).add(vec3(0.001, 0.05, 0.002))); const go = float(1).sub(exp(B.mul(-3.1))).mul(C.z.mul(2).add(0.45)); const sway = vec3(sin(B.mul(2.2).add(C.w.mul(TAU))), 0, cos(B.mul(1.9).add(C.z.mul(TAU)))).mul(B.mul(0.12).min(0.16));
    const axis = normalize(vec3(C.z.sub(0.5), C.w.sub(0.3), C.z.mul(C.w).sub(0.25)).add(vec3(0.01, 0.02, 0.003))); const small = mix(float(1), C.w.mul(0.75).add(0.5), smoothstep(0, 0.25, B)).mul(smoothstep(1.5, 0.9, B.sub(C.z.mul(0.35))));
    const loose = mid.add(away.mul(go)).add(vec3(0, 1, 0).mul(B.mul(0.12).sub(B.mul(B).mul(0.22)).mul(C.w.add(0.4)))).add(sway).add(spun(N3(here.sub(mid).mul(small)), N3(axis), N(B.mul(C.z.mul(8).add(3)))));
    const near = smoothstep(1.5, 3.1, length(cameraPosition.sub(N3(modelWorldMatrix.mul(vec4(mid.add(away.mul(go)), 1)).xyz))));   // none of them flat on the lens
    mat.positionNode = mix(here, mix(mid, loose, near), broken);
    // a splinter as it falls is a small petal itself: pointed at both ends
    const vL = varying(vec2(p.x.sub(C.x).mul(PU), p.y.sub(C.y).mul(PV * 2)));
    const vU = varying(p.x); const vV = varying(p.y); const vC = varying(C); const vB = varying(B); const vP = varying(P); const vO = varying(o);
    mat.colorNode = Fn(() => {
      const n = normalize(N3(normalFlat)); const f1 = abs(dot(n, N3(positionViewDirection))).clamp(0, 1); const rim = pow(float(1).sub(f1), 2.4); const up = abs(n.y); const spec = pow(max(dot(n, normalize(vec3(-0.25, 0.75, 0.6))), 0), 26);
      // veins run from the root to the tip and fan out between
      const fan = vU.mul(float(1).add(vV.mul(0.3))); const w = mx_noise_float(vec3(vU.mul(3), vV.mul(4), vP.x.mul(3))); const rib = exp(abs(vU).mul(-26)); const side = smoothstep(0.1, 0.0, abs(fract(vV.mul(8).sub(abs(fan).mul(3.1)).add(w.mul(0.2))).sub(0.5))).mul(smoothstep(0.02, 0.2, abs(vU)));
      const vein = rib.add(side.mul(0.55)).clamp(0, 1); const edge = smoothstep(0.8, 1.0, abs(vU)).add(smoothstep(0.9, 1, vV)).clamp(0, 1);
      const cold = mix(mix(vec3(0.003, 0.03, 0.085), vec3(0.12, 0.5, 0.74), pow(vV, 1.5)), vec3(0.3, 0.26, 0.75), smoothstep(0.35, 0.95, abs(n.x)).mul(0.3).mul(vV)).mul(up.mul(0.75).add(0.35)).mul(w.mul(0.35).add(0.95));
      const iceC = cold.add(vec3(0.5, 1.15, 1.45).mul(rim.mul(0.45).add(edge.mul(0.6)))).add(vec3(0.35, 0.95, 1.2).mul(vein.mul(0.3))).add(vec3(1.6, 1.9, 2).mul(spec.mul(0.7))).mul(this.dim);
      // the crimson climbs: dark in the flesh of it, burning in the veins, hottest where it has just come
      const climb = this.blood.mul(1.25).sub(vV.add(w.mul(0.1)).add(vC.w.mul(0.05))); const got = smoothstep(0, 0.12, climb); const front = exp(abs(climb).mul(-13)).mul(step(0.001, this.blood));
      const redC = mix(vec3(0.16, 0.002, 0.004), vec3(0.72, 0.012, 0.012), pow(vV, 0.9)).mul(up.mul(0.5).add(0.55)).add(vec3(2.3, 0.14, 0.05).mul(vein.mul(this.pulse.mul(0.9).add(0.35)))).add(vec3(1.5, 0.32, 0.26).mul(rim.mul(0.5).add(edge.mul(0.5)))).add(vec3(1.6, 1.1, 1).mul(spec.mul(0.5)));
      // half of what bursts has gone white again
      const pale = step(0.52, vC.z).mul(smoothstep(0.05, 0.3, vB)); const snowy = mix(vec3(0.1, 0.28, 0.42), vec3(0.6, 0.85, 0.95), smoothstep(-1, 0.9, vL.y)).mul(up.mul(0.6).add(0.4)).mul(float(1).sub(exp(abs(vL.x).mul(-22)).mul(0.35))).add(vec3(0.4, 0.5, 0.55).mul(rim));
      const col = mix(mix(iceC, redC, got), snowy, pale.mul(0.92)).add(vec3(2.6, 0.5, 0.25).mul(front.mul(smoothstep(0.1, 0, vB))));
      const shape = smoothstep(0.0, 0.06, float(1).sub(vL.y.mul(vL.y)).mul(0.78).sub(abs(vL.x)));
      const glass = mix(float(0.86), float(0.94), vO).add(rim.mul(0.2));
      return vec4(col, mix(glass, shape, smoothstep(0, 0.05, vB)).mul(this.level).clamp(0, 1));
    })();
    this.mesh = piece('lotus-petals', g, mat, 1);
  }
}

// ---- snow --------------------------------------------------------------------------------------------------------------------------------

/** Falling snow: six-armed flakes that hang in the air when their clock stops. */
export class Snow {
  static readonly COUNT = 1100; readonly mesh: Mesh; readonly time = f('ewaLotSnowTime'); readonly level = f('ewaLotSnowLevel'); readonly home = v3('ewaLotSnowHome');
  constructor() {
    const n = Snow.COUNT; const pos = new Float32Array(n * 12); const sd = new Float32Array(n * 16); const idx: number[] = []; const r = rng(0x5110);
    for (let i = 0; i < n; i++) { const s = [r(), r(), r(), r()]; for (let c = 0; c < 4; c++) { pos.set([c % 2 === 0 ? -1 : 1, c < 2 ? -1 : 1, 0], (i * 4 + c) * 3); sd.set(s, (i * 4 + c) * 4); } idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3); }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('seed', new BufferAttribute(sd, 4)); g.setIndex(idx);
    const mat = overlay('lotus-snow', false); const q = attribute('seed', 'vec4') as unknown as Node<'vec4'>; const p = N3(positionGeometry); const T = this.time;
    const fall = fract(q.y.sub(T.mul(q.w.mul(0.05).add(0.06)))); const at = N3(this.home).add(vec3(q.x.sub(0.5).mul(13).add(sin(T.mul(0.9).add(q.z.mul(TAU))).mul(0.3)), fall.mul(7.5), q.z.sub(0.5).mul(13).add(cos(T.mul(0.7).add(q.x.mul(TAU))).mul(0.3))));
    const to = normalize(cameraPosition.sub(at)); const right = normalize(cross(vec3(0, 1, 0), to)); const upw = cross(to, right); const spin = q.w.mul(TAU).add(T.mul(q.x.sub(0.5).mul(2))); const big = pow(q.w, 6).mul(0.034).add(0.011);
    const x = p.x.mul(cos(spin)).sub(p.y.mul(sin(spin))); const y = p.x.mul(sin(spin)).add(p.y.mul(cos(spin))); const flat = sin(T.mul(1.3).add(q.y.mul(40))).mul(0.3).add(0.7);
    mat.positionNode = at.add(right.mul(x.mul(flat)).add(upw.mul(y)).mul(big)); const vp = varying(p); const vf = varying(smoothstep(0, 0.05, fall).mul(smoothstep(1, 0.9, fall))); const vq = varying(q);
    mat.colorNode = Fn(() => {
      const d = length(vp.xy); const a = atan(vp.y, vp.x); const six = abs(fract(a.div(TAU).mul(6)).sub(0.5)).mul(2); const arm = smoothstep(0.34, 0.1, float(1).sub(six).mul(d).mul(1.3)).mul(smoothstep(1, 0.86, d)); const twig = smoothstep(0.1, 0.03, abs(fract(d.mul(3.1).sub(float(1).sub(six).mul(0.9))).sub(0.5))).mul(smoothstep(0.95, 0.6, d)).mul(smoothstep(0.55, 0.9, six));
      const fine = arm.add(twig.mul(0.6)).add(exp(d.mul(d).mul(-9)).mul(0.5)).clamp(0, 1); const soft = exp(d.mul(d).mul(-4)).mul(0.9);
      return vec4(vec3(0.62, 0.92, 1.08), mix(soft, fine, step(0.72, vq.w)).mul(vf).mul(this.level).clamp(0, 1));
    })();
    this.mesh = piece('lotus-snow', g, mat, 8);
  }
}

// ---- the breath -----------------------------------------------------------------------------------------------------------------------------

/** Freezing breath: a tube of mist, narrow at y 0, wide at y 1, streaming along itself. */
export class Breath {
  readonly mesh: Mesh; readonly time = f('ewaLotBreathTime'); readonly level = f('ewaLotBreath'); readonly head = f('ewaLotBreathHead', 1);
  constructor() {
    const g = new CylinderGeometry(1, 0.1, 1, 40, 18, true); g.translate(0, 0.5, 0); const mat = overlay('lotus-breath', true); const p = N3(positionGeometry); const a = atan(p.z, p.x); const T = this.time;
    const push = mx_noise_float(vec3(cos(a).mul(1.4), p.y.mul(2.4).sub(T.mul(3.4)), sin(a).mul(1.4))).mul(0.75).mul(p.y).add(1); mat.positionNode = vec3(p.x.mul(push), p.y, p.z.mul(push)); const vA = varying(a); const vY = varying(p.y);
    mat.colorNode = Fn(() => {
      const c = vec3(cos(vA), 0, sin(vA)); const n = mx_noise_float(vec3(c.x.mul(1.9), vY.mul(6).sub(T.mul(7)), c.z.mul(1.9))).mul(0.6).add(mx_noise_float(vec3(c.x.mul(4.6), vY.mul(17).sub(T.mul(15)), c.z.mul(4.6))).mul(0.4));
      const glint = smoothstep(0.62, 0.8, mx_noise_float(vec3(c.x.mul(13), vY.mul(22).sub(T.mul(16)), c.z.mul(13)))); const s = smoothstep(-0.12, 0.62, n).mul(smoothstep(0, 0.05, vY)).mul(smoothstep(1, 0.45, vY)).mul(smoothstep(this.head, this.head.sub(0.25), vY));
      return vec4(mix(vec3(0.3, 0.85, 1.2), vec3(1.5, 2.1, 2.3), smoothstep(0.4, 0, vY).add(glint).clamp(0, 1)), s.mul(0.6).mul(pow(abs(dot(normalize(normalView), positionViewDirection)).clamp(0, 1), 2.6)).add(glint.mul(0.5).mul(smoothstep(1, 0.4, vY))).mul(this.level).clamp(0, 1));
    })();
    this.mesh = piece('lotus-breath', g, mat, 7);
  }
}

// ---- frost on the lens -----------------------------------------------------------------------------------------------------------------------

/** A card over the whole lens: frost creeps in from its edges; `red` turns what is left of it to veins. */
export class Pane {
  readonly mesh: Mesh; readonly map = Ferns.pane(1024, 576); readonly grown = f('ewaLotPane'); readonly level = f('ewaLotPaneLevel');
  constructor() {
    const mat = crisp(overlay('lotus-pane', false)); mat.depthTest = false;
    mat.colorNode = Fn(() => {
      const q = uv(); const t = texture(this.map, q).rg as unknown as V2; const age = this.grown.sub(t.y); const on = smoothstep(-0.005, 0.03, age).mul(t.x); const tip = exp(age.max(0).mul(-24)).mul(step(0, age)).mul(t.x);
      const e = min(min(q.x, float(1).sub(q.x)).mul(1.78), min(q.y, float(1).sub(q.y))); const n = mx_noise_float(vec3(q.x.mul(21), q.y.mul(12), 2)).mul(0.5).add(mx_noise_float(vec3(q.x.mul(66), q.y.mul(38), 5)).mul(0.3));
      const hoar = smoothstep(this.grown.mul(0.3), 0, e.add(n.mul(0.07))).mul(n.mul(0.4).add(0.6));
      const a = max(hoar.mul(0.72), on.mul(0.85)).mul(this.level);
      return vec4(vec3(0.3, 0.56, 0.68).add(vec3(0.5, 0.75, 0.8).mul(on)).add(vec3(0.7, 1.2, 1.4).mul(tip)), a.clamp(0, 1));
    })();
    this.mesh = piece('lotus-pane', new PlaneGeometry(1, 1), mat, 39);
  }
}
