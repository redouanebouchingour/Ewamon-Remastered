/**
 * The stage an egg hatches on (stage/hatch.ts): a night sky with nothing else in it, a dark glass floor whose rings fill with light
 * strike by strike, the shafts that break out of the shell and the tail of the falling star. Each is one mesh moved by a few
 * uniforms, built hidden and compiled before it is seen; a frame allocates nothing.
 */
import { BackSide, BufferAttribute, BufferGeometry, CircleGeometry, SphereGeometry } from 'three/webgpu';
import type { Material, Mesh, Node } from 'three/webgpu';
import {
  Fn, abs, atan, attribute, cameraPosition, cos, cross, dot, exp, float, floor, fract, length, max, min, mix, mx_noise_float, normalize, positionGeometry,
  positionWorld, pow, sin, smoothstep, step, uv, varying, vec2, vec3, vec4,
} from 'three/tsl';
import { N, N3, f, overlay, piece, v3 } from './cinemaKit.js';
import type { UF, UV3 } from './cinemaKit.js';
import { rng } from './signatureKit.js';

type F = Node<'float'>;
type V2 = Node<'vec2'>;
type V3 = Node<'vec3'>;
type V4 = Node<'vec4'>;
const TAU = Math.PI * 2;
/** A colour round the wheel, `h` in turns: soft, never grey. */
const wheel = (h: F): V3 => N3(vec3(cos(h.mul(TAU)), cos(h.sub(1 / 3).mul(TAU)), cos(h.sub(2 / 3).mul(TAU))).mul(0.5).add(0.55));
const hash2 = (q: V2): F => N(fract(sin(dot(q, vec2(127.1, 311.7))).mul(43758.5453)));

/** The sky, seen from inside. `axis`: from the lens to the subject; the rays and the rushing lines are centred on it. */
export class HatchSky {
  static readonly RADIUS = 46;
  readonly mesh: Mesh;
  readonly time: UF = f('ewaHatchSkyTime');
  readonly axis: UV3 = v3('ewaHatchSkyAxis');
  readonly accent: UV3 = v3('ewaHatchSkyAccent'); readonly hot: UV3 = v3('ewaHatchSkyHot'); readonly deep: UV3 = v3('ewaHatchSkyDeep');
  /** a second colour on one half of the rays, and how much of it */
  readonly accent2: UV3 = v3('ewaHatchSkyAccent2'); readonly split: UF = f('ewaHatchSkySplit');
  /** the rays behind the subject, the lines rushing past the lens, the colours of the whole wheel: 0..1 */
  readonly rays: UF = f('ewaHatchSkyRays'); readonly rush: UF = f('ewaHatchSkyRush'); readonly prism: UF = f('ewaHatchSkyPrism');
  /** 0..1: how much light there is in it at all */
  readonly level: UF = f('ewaHatchSkyLevel', 1);

  constructor() {
    const mat = overlay('hatch-sky', false);
    mat.side = BackSide;
    mat.colorNode = Fn(() => {
      const d = normalize(positionWorld.sub(cameraPosition)).toVar();
      const ax = normalize(N3(this.axis)); const right = normalize(cross(ax, vec3(0, 1, 0.001))); const up = cross(right, ax);
      const q = vec2(dot(d, right), dot(d, up)); const r = length(q).toVar(); const ang = atan(q.y, q.x).toVar();
      const ahead = smoothstep(-0.2, 0.25, dot(d, ax));
      const other = smoothstep(-0.12, 0.12, q.x.add(q.y.mul(0.35))).mul(this.split);
      const tint = mix(N3(this.accent), N3(this.accent2), other);
      const colour = N3(mix(tint, wheel(N(ang.div(TAU).add(r.mul(0.35)).sub(this.time.mul(0.11)))).mul(1.7), this.prism)).toVar();
      // the night: darker overhead, a bank of cloud in the stage's colour, turning slowly
      const drift = vec3(d.x.mul(2.1).add(this.time.mul(0.03)), d.y.mul(2.6).sub(this.time.mul(0.02)), d.z.mul(2.1));
      const cloud = smoothstep(-0.1, 0.75, mx_noise_float(drift).mul(0.65).add(mx_noise_float(drift.mul(2.7).add(4)).mul(0.35)));
      const night = N3(this.deep).mul(smoothstep(0.9, -0.5, d.y).mul(0.9).add(0.35)).add(colour.mul(pow(cloud, 2).mul(0.085)));
      // two sheets of stars
      const sheet = (cells: number, keep: number, size: number): F => {
        const g = vec2(atan(d.z, d.x).mul(cells / TAU), d.y.mul(cells * 0.42)); const id = floor(g); const rnd = hash2(N3(id) as unknown as V2);
        const off = vec2(hash2(id.add(7.3) as unknown as V2), hash2(id.add(3.1) as unknown as V2)).sub(0.5).mul(0.6);
        const twinkle = sin(this.time.mul(rnd.mul(2.5).add(1)).add(rnd.mul(80))).mul(0.4).add(0.6);
        return N(smoothstep(size, 0, length(fract(g).sub(0.5).sub(off))).mul(step(keep, rnd)).mul(twinkle));
      };
      const stars = sheet(150, 0.86, 0.13).mul(0.9).add(sheet(64, 0.93, 0.085).mul(1.7)).mul(smoothstep(0.96, 0.7, abs(d.y)));
      // the rays: two wheels turning against each other, strongest near the subject
      const fan = (count: number, speed: number, sharp: number): F => N(smoothstep(sharp, 1, sin(ang.mul(count).add(this.time.mul(speed))).mul(0.5).add(0.5)));
      const wide = fan(9, 0.42, 0.35).mul(0.7).add(fan(14, -0.3, 0.5).mul(0.5));
      const beams = wide.mul(exp(r.mul(-2.1))).mul(smoothstep(0.02, 0.2, r).mul(0.6).add(0.4));
      const glow = exp(r.mul(r).mul(-9)).mul(0.34).add(exp(r.mul(-3.4)).mul(0.2));
      const lit = beams.mul(0.7).add(glow).mul(this.rays).mul(ahead);
      // the lines: thin, uneven, running out of the middle
      const lane = floor(ang.mul(130 / TAU)); const own = hash2(vec2(lane, 3.7)); const across = abs(fract(ang.mul(130 / TAU)).sub(0.5)).mul(2);
      const run = fract(r.mul(0.9).sub(this.time.mul(own.mul(1.5).add(1.6))).add(own.mul(9)));
      const lines = smoothstep(0.75, 0.05, across).mul(step(0.55, own)).mul(smoothstep(0, 0.5, run)).mul(smoothstep(1, 0.72, run)).mul(smoothstep(0.12, 0.6, r)).mul(this.rush).mul(ahead);
      const col = night.add(N3(this.hot).mul(stars.mul(0.4))).add(colour.mul(lit)).add(N3(this.hot).mul(exp(r.mul(r).mul(-30)).mul(this.rays).mul(0.25).mul(ahead))).add(mix(colour, N3(this.hot), 0.45).mul(lines.mul(0.75)));
      return vec4(col.mul(this.level), 1);
    })();
    this.mesh = piece('hatch-sky', new SphereGeometry(HatchSky.RADIUS, 48, 28), mat, -6);
  }
}

/** The floor: dark glass, three rings that light up one by one, a rosette, and a wave that runs out over it. */
export class HatchFloor {
  static readonly RADIUS = 7;
  readonly mesh: Mesh;
  readonly time: UF = f('ewaHatchFloorTime');
  readonly accent: UV3 = v3('ewaHatchFloorAccent'); readonly hot: UV3 = v3('ewaHatchFloorHot'); readonly deep: UV3 = v3('ewaHatchFloorDeep');
  /** 0..3: how many rings burn */
  readonly charge: UF = f('ewaHatchFloorCharge');
  /** metres the wave has run (0 = none), and how bright it still is */
  readonly wave: UF = f('ewaHatchFloorWave'); readonly waveLevel: UF = f('ewaHatchFloorWaveLevel');
  /** the pool of light under the subject, and the shadow it throws */
  readonly pool: UF = f('ewaHatchFloorPool'); readonly shade: UF = f('ewaHatchFloorShade');
  readonly level: UF = f('ewaHatchFloorLevel', 1);

  constructor() {
    const mat = overlay('hatch-floor', false, false);
    const q = uv().sub(0.5).mul(2 * HatchFloor.RADIUS);
    mat.colorNode = Fn(() => {
      const r = length(q).toVar(); const a = atan(q.y, q.x).toVar();
      const px = max(r.mul(0.004), 0.006);
      const ring = (at: number, w: number): F => N(smoothstep(px.add(w), w * 0.4, abs(r.sub(at))));
      const turn = (n: number, speed: number): F => N(fract(a.div(TAU).mul(n).add(this.time.mul(speed))));
      const on = (i: number): F => N(smoothstep(i, i + 0.35, this.charge));
      const dash = (at: number, half: number, n: number, speed: number, fill: number): F => N(smoothstep(half, half * 0.8, abs(r.sub(at))).mul(smoothstep(fill, fill - 0.04, abs(turn(n, speed).sub(0.5)).mul(2))));
      // ring by ring, inside out
      const first = ring(0.95, 0.014).add(dash(1.08, 0.05, 24, 0.16, 0.55));
      const second = ring(1.55, 0.012).add(ring(1.95, 0.02)).add(dash(1.75, 0.085, 12, -0.1, 0.34));
      const petal = smoothstep(px.mul(2).add(0.01), 0.004, abs(r.sub(sin(a.mul(8).add(this.time.mul(0.3))).mul(0.16).add(2.5))));
      const third = petal.add(smoothstep(px.mul(2).add(0.01), 0.004, abs(r.sub(sin(a.mul(8).add(this.time.mul(0.3))).mul(-0.16).add(2.5))))).add(ring(2.95, 0.025)).add(dash(3.15, 0.07, 48, 0.05, 0.4));
      const lines = first.mul(on(0).mul(0.9).add(0.1)).add(second.mul(on(1).mul(0.9).add(0.07))).add(third.mul(on(2).mul(0.9).add(0.05)));
      const wave = exp(pow(r.sub(this.wave), 2).mul(-22)).mul(this.waveLevel).add(exp(pow(r.sub(this.wave.mul(0.72)), 2).mul(-60)).mul(this.waveLevel).mul(0.5));
      const pool = exp(r.mul(r).mul(-0.75)).mul(this.pool);
      const sheen = mx_noise_float(vec3(q.mul(0.9), this.time.mul(0.05))).mul(0.5).add(0.5).mul(0.05);
      const glass = N3(this.deep).mul(0.55).add(N3(this.accent).mul(sheen.mul(exp(r.mul(-0.35)))));
      const light = N3(this.accent).mul(lines.mul(0.8).add(wave.mul(1.1)).add(pool.mul(0.45))).add(N3(this.hot).mul(wave.mul(0.45).add(pow(pool, 2).mul(0.35)).add(lines.mul(0.12))));
      const under = float(1).sub(smoothstep(0.5, 0.05, r).mul(this.shade).mul(0.75));
      const seen = smoothstep(HatchFloor.RADIUS, 2.6, r);
      return vec4(glass.mul(under).add(light.mul(under)).mul(this.level), seen.mul(0.94));
    })();
    const g = new CircleGeometry(HatchFloor.RADIUS, 72); g.rotateX(-Math.PI / 2);
    this.mesh = piece('hatch-floor', g, mat, -5);
  }
}

/** Shafts of light standing out of a point in every direction, turned to the lens; they come one after another as `level` rises. */
export class Shafts {
  static readonly COUNT = 34;
  readonly mesh: Mesh;
  readonly centre: UV3 = v3('ewaShaftCentre');
  readonly time: UF = f('ewaShaftTime'); readonly level: UF = f('ewaShaftLevel'); readonly length: UF = f('ewaShaftLength', 3); readonly from: UF = f('ewaShaftFrom', 0.2);
  readonly width: UF = f('ewaShaftWidth', 0.3); readonly spin: UF = f('ewaShaftSpin');
  readonly accent: UV3 = v3('ewaShaftAccent'); readonly hot: UV3 = v3('ewaShaftHot'); readonly accent2: UV3 = v3('ewaShaftAccent2'); readonly split: UF = f('ewaShaftSplit');
  readonly prism: UF = f('ewaShaftPrism');

  constructor() {
    const n = Shafts.COUNT; const r = rng(0x5af7);
    const a = new Float32Array(n * 4 * 3); const s = new Float32Array(n * 4 * 4); const d = new Float32Array(n * 4 * 3); const idx: number[] = [];
    for (let i = 0; i < n; i++) {
      const y = -0.25 + 1.2 * ((i * 0.618034) % 1); const th = i * 2.399963; const q = Math.sqrt(Math.max(0.05, 1 - Math.min(0.98, y * y)));
      const sd = [i / n, r(), r(), r()];
      for (let k = 0; k < 4; k++) { a.set([k >> 1, (k & 1) * 2 - 1, 0], (i * 4 + k) * 3); s.set(sd, (i * 4 + k) * 4); d.set([Math.cos(th) * q, y, Math.sin(th) * q], (i * 4 + k) * 3); }
      idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(a, 3)); g.setAttribute('seed', new BufferAttribute(s, 4)); g.setAttribute('way', new BufferAttribute(d, 3)); g.setIndex(idx);
    const mat = overlay('hatch-shafts', true);
    const p = N3(positionGeometry); const sd = attribute('seed', 'vec4') as unknown as V4; const way = attribute('way', 'vec3') as unknown as V3;
    const w = this.spin.mul(sd.y.mul(0.5).add(0.75));
    const dir = normalize(vec3(way.x.mul(cos(w)).sub(way.z.mul(sin(w))), way.y, way.x.mul(sin(w)).add(way.z.mul(cos(w)))));
    const far = this.from.add(this.length.mul(sd.z.mul(0.8).add(0.6)));
    const at = N3(this.centre).add(dir.mul(mix(this.from, far, p.x)));
    const across = normalize(cross(dir, normalize(cameraPosition.sub(at))).add(vec3(0.0001, 0, 0)));
    mat.positionNode = at.add(across.mul(p.y).mul(this.width).mul(p.x.mul(0.85).add(0.15)).mul(sd.w.mul(0.9).add(0.45)));
    const vu = varying(p.x); const vv = varying(p.y); const vs = varying(sd);
    mat.colorNode = Fn(() => {
      const here = smoothstep(vs.x.mul(0.8), vs.x.mul(0.8).add(0.2), this.level);
      const flick = sin(this.time.mul(vs.y.mul(5).add(4)).add(vs.z.mul(TAU))).mul(0.18).add(0.82);
      const soft = pow(float(1).sub(vv.mul(vv)), 2); const fade = pow(float(1).sub(vu), 1.5).mul(smoothstep(0, 0.06, vu));
      const own = mix(N3(this.accent), N3(this.accent2), step(0.5, vs.w).mul(this.split));
      const col = mix(own, wheel(N(vs.x.mul(3).add(this.time.mul(0.15)))).mul(1.9), this.prism);
      return vec4(mix(N3(this.hot), col, smoothstep(0, 0.35, vu)), soft.mul(fade).mul(here).mul(flick).mul(0.46).clamp(0, 1));
    })();
    this.mesh = piece('hatch-shafts', g, mat, 11);
  }
}

/** A star's tail: from its head back along the way it came, hot in the middle and torn at the end. */
export class Tail {
  private static readonly SEGS = 28;
  readonly mesh: Mesh;
  readonly head: UV3 = v3('ewaTailHead'); readonly end: UV3 = v3('ewaTailEnd');
  readonly width: UF = f('ewaTailWidth', 0.5); readonly level: UF = f('ewaTailLevel'); readonly time: UF = f('ewaTailTime');
  readonly accent: UV3 = v3('ewaTailAccent'); readonly hot: UV3 = v3('ewaTailHot');

  constructor() {
    const n = Tail.SEGS + 1; const a = new Float32Array(n * 2 * 3); const idx: number[] = [];
    for (let i = 0; i < n; i++) { a.set([i / Tail.SEGS, -1, 0, i / Tail.SEGS, 1, 0], i * 6); if (i > 0) { const b = i * 2 - 2; idx.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); } }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(a, 3)); g.setIndex(idx);
    const mat = overlay('hatch-tail', true);
    const p = N3(positionGeometry); const at = mix(N3(this.head), N3(this.end), p.x);
    const way = normalize(N3(this.end).sub(N3(this.head)).add(vec3(0, 0.0001, 0)));
    const across = normalize(cross(way, normalize(cameraPosition.sub(at))));
    mat.positionNode = at.add(across.mul(p.y).mul(this.width).mul(float(1).sub(p.x.mul(0.72))).mul(smoothstep(-0.03, 0.04, p.x)));
    const vu = varying(p.x); const vv = varying(p.y);
    mat.colorNode = Fn(() => {
      const torn = mx_noise_float(vec3(vv.mul(3.2), vu.mul(7).sub(this.time.mul(9)), 2)).mul(0.5).add(0.5);
      const core = exp(vv.mul(vv).mul(-26)).mul(float(1).sub(vu)); const veil = pow(float(1).sub(abs(vv)), 1.6).mul(torn).mul(pow(float(1).sub(vu), 1.4));
      return vec4(mix(N3(this.accent), N3(this.hot), core), min(core.add(veil.mul(0.8)).mul(this.level), 1));
    })();
    this.mesh = piece('hatch-tail', g, mat, 12);
  }
}

export function disposePiece(m: Mesh): void { m.geometry.dispose(); (m.material as Material).dispose(); }
