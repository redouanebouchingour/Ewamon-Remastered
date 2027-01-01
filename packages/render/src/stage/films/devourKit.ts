/**
 * The set pieces of Stellar Devour (films/devour.ts): a firmament whose stars can be drawn into one point, a black hole that is really worked out
 * (light rays bent step by step round it, the far side of its disc standing up over the top), the ground under it, and the threads it pulls.
 */
import { BufferAttribute, BufferGeometry, PlaneGeometry } from 'three/webgpu';
import {
  Break, Fn, If, Loop, abs, acos, atan, attribute, cameraPosition, cos, cross, dot, exp, float, length, max, mix, mx_noise_float, normalize, positionGeometry,
  pow, sin, smoothstep, step, uv, varying, vec2, vec3, vec4,
} from 'three/tsl';
import type { Node , Mesh} from 'three/webgpu';
import { N, N3, f, overlay, piece, spun, v3 } from '../cinemaKit.js';
import { rng } from '../signatureKit.js';
import { FILM } from './film.js';
import { TAU, crisp, dishMesh, fbm, hash1, lensRay, rgb, skyAlpha, skyMesh, skyWhere, starLayer } from './lensKit.js';
import type { F, V3 } from './lensKit.js';

/** The night. `fall` draws everything in it towards `sink`; what falls in is stretched thin, as it would be. */
export class Firmament {
  readonly mesh: Mesh;
  readonly level = f('ewaDevSkyLevel'); readonly time = f('ewaDevSkyTime');
  /** 0 nothing moves ... 1 the last star is gone */
  readonly fall = f('ewaDevSkyFall');
  /** where it all goes (unit, from the sky's middle) */
  readonly sink = v3('ewaDevSkySink');
  /** 0..1: how many of the stars are out; how bright the clouds between them are */
  readonly lit = f('ewaDevSkyLit', 1); readonly cloud = f('ewaDevSkyCloud', 1);
  readonly centre = v3('ewaDevSkyCentre');
  /** what the band of cloud across the sky turns about (unit) */
  readonly river = v3('ewaDevSkyRiver');
  /** the wave that lights the stars again: how far from `sink` it has come (radians; below 0 there is none) and how bright it is */
  readonly wave = f('ewaDevSkyWave', -1); readonly waveOn = f('ewaDevSkyWaveOn');

  constructor() {
    const { mesh, mat, dir } = skyMesh('devour');
    mat.colorNode = Fn(() => vec4(this.at(dir), skyAlpha(this.level)))();
    this.mesh = mesh;
  }

  /** The night in direction `d`, as it is now. */
  at(d: V3): V3 {
    const S = N3(this.sink); const c = dot(d, S).clamp(-1, 1); const th = acos(c).max(0.012);
    const from = pow(th.mul(th).mul(th).add(pow(this.fall, 3).mul(46)), 1 / 3);
    const side = normalize(d.sub(S.mul(c)).add(vec3(1e-5, 0, 0)));
    const turned = spun(N3(side), S, N(this.fall.mul(1.5).div(th.add(0.3))));
    const q = N3(S.mul(cos(from)).add(turned.mul(sin(from)))).toVar();
    const there = smoothstep(Math.PI, 2.7, from);
    const a = starLayer(q, 15, 0.5, 0.06); const b = starLayer(q, 34, 0.62, 0.085); const e = starLayer(q, 70, 0.62, 0.15);
    const past = mix(float(1), smoothstep(0, 0.12, this.wave.sub(th)), step(0, this.wave));
    const front = exp(abs(this.wave.sub(th)).mul(-9)).mul(this.waveOn);
    const on = (own: F): F => N(smoothstep(own.sub(0.06), own.add(0.02), this.lit.mul(1.08)).mul(past));
    const twinkle = N(sin(this.time.mul(5).add(a.y.mul(50))).mul(0.18).add(0.86));
    const tint = (own: F): V3 => N3(mix(rgb(1, 0.86, 0.72), rgb(0.72, 0.78, 1), own));
    // what is squeezed into the point burns brighter on its way
    const squeeze = this.fall.mul(3).mul(exp(th.mul(-1.6))).add(1);
    const stars = tint(N(a.y)).mul(a.x.mul(on(N(a.y))).mul(3.2).mul(twinkle)).add(tint(N(b.y)).mul(b.x.mul(on(N(b.y))).mul(1.5))).add(tint(N(e.y)).mul(e.x.mul(on(N(e.y))).mul(0.6)));
    // a band of cloud across the sky, dust in it, a second colour at its edges
    const band = dot(q, N3(this.river)); const n = fbm(N3(q.mul(2.6))); const n2 = fbm(N3(q.mul(6.2).add(n)));
    const n3 = mx_noise_float(q.mul(15).add(n2.mul(1.4)));
    const glow = exp(band.mul(band).mul(-9)).mul(n.mul(0.5).add(0.6)).clamp(0, 1); const dust = smoothstep(-0.08, 0.34, n2.mul(0.75).add(n3.mul(0.3))).mul(exp(band.mul(band).mul(-22)));
    const veil = smoothstep(0.02, 0.8, n2.mul(0.5).add(n.mul(0.6)));
    const hue = smoothstep(-0.45, 0.45, mx_noise_float(q.mul(1.7).add(7)));
    const neb = mix(rgb(0.045, 0.07, 0.3), rgb(0.3, 0.04, 0.34), hue).mul(glow.mul(1.15).add(veil.mul(0.4))).add(rgb(1.05, 0.55, 0.5).mul(pow(glow, 5).mul(n3.mul(0.5).add(0.8)))).mul(float(1).sub(dust.mul(0.9))).mul(this.cloud).mul(past);
    return N3(rgb(0.0035, 0.0025, 0.0085).add(stars.mul(front.mul(2.5).add(1)).add(neb).mul(there).mul(squeeze)).add(rgb(0.5, 0.2, 1.0).mul(front.mul(front).mul(0.55))));
  }
}

/** The hole: a card before the sky in which every ray is followed round it. */
export class BlackHole {
  readonly mesh: Mesh;
  readonly level = f('ewaDevHoleLevel'); readonly time = f('ewaDevHoleTime');
  /** its middle (world) and its horizon's radius (m); the shadow one sees is 2.6 times that, the disc 7 */
  readonly at = v3('ewaDevHoleAt'); readonly size = f('ewaDevHoleSize', 0.2);
  /** the disc's axis (unit) and how bright it burns */
  readonly axis = v3('ewaDevHoleAxis'); readonly disc = f('ewaDevHoleDisc');
  /** the half-size of the card in horizons */
  static readonly REACH = 11;

  constructor(sky: Firmament) {
    const mat = crisp(overlay('devour-hole', false));
    this.axis.value.set(0, 1, 0);
    mat.colorNode = Fn(() => {
      const rd0 = lensRay().toVar(); const ro = cameraPosition.sub(N3(this.at)).div(this.size).toVar();
      const nearest = dot(ro, rd0).negate(); const miss = length(ro.add(rd0.mul(nearest))).toVar();
      const p = ro.add(rd0.mul(max(nearest.sub(9), 0))).toVar(); const v = rd0.toVar();
      const h2 = dot(cross(p, v), cross(p, v)).toVar();
      const A = N3(this.axis); const e1 = normalize(cross(A, vec3(0.31, 0.2, 0.93))); const e2 = cross(A, e1);
      const col = vec3(0).toVar(); const see = float(1).toVar(); const caught = float(0).toVar();
      Loop(44, () => {
        const r = length(p).toVar();
        If(r.lessThan(1.02), () => { caught.assign(1); Break(); });
        If(r.greaterThan(13), () => { Break(); });
        const dt = r.sub(0.75).mul(0.2).clamp(0.09, 1.1);
        const acc = p.mul(h2.mul(-1.5).div(pow(r, 5)));
        v.addAssign(acc.mul(dt)); const q = p.add(v.mul(dt)).toVar();
        const s0 = dot(p, A); const s1 = dot(q, A);
        If(s0.mul(s1).lessThan(0), () => {
          const c = mix(p, q, s0.div(s0.sub(s1))); const rc = length(c).toVar();
          If(rc.greaterThan(2.35).and(rc.lessThan(8.4)), () => {
            const x = dot(c, e1); const y = dot(c, e2);
            const w = this.time.mul(9).div(pow(rc, 1.5)); const cw = cos(w); const sw = sin(w);
            const ux = x.mul(cw).add(y.mul(sw)).div(rc); const uy = y.mul(cw).sub(x.mul(sw)).div(rc);
            const n = mx_noise_float(vec3(ux.mul(1.5), uy.mul(1.5), rc.mul(2.3))).mul(0.6).add(mx_noise_float(vec3(ux.mul(4), uy.mul(4), rc.mul(6.5))).mul(0.4));
            const k = rc.sub(2.35).div(6.05);
            const body = smoothstep(0, 0.08, k).mul(smoothstep(1, 0.35, k)).mul(n.mul(0.75).add(0.62)).clamp(0, 1);
            // the side that comes towards the lens is the brighter one
            const run = cross(A, c.div(rc)); const beam = pow(float(1).add(dot(run, v).mul(-0.42)), 3);
            const tone = mix(mix(rgb(3.6, 2.7, 2.1), rgb(1.9, 0.75, 1.5), smoothstep(0.02, 0.3, k)), rgb(0.42, 0.1, 1.05), smoothstep(0.25, 0.8, k));
            col.addAssign(tone.mul(body.mul(beam).mul(see).mul(this.disc)));
            see.mulAssign(float(1).sub(body.mul(0.85).mul(this.disc.clamp(0, 1))));
          });
        });
        p.assign(q);
      });
      // what is behind it, from where the bent ray really goes
      const bent = skyWhere(N3(N3(this.at).sub(N3(sky.centre)).div(FILM.skyM)), N3(normalize(v))); const straight = skyWhere(N3(cameraPosition.sub(N3(sky.centre)).div(FILM.skyM)), rd0);
      If(caught.lessThan(0.5), () => { col.addAssign(sky.at(N3(normalize(mix(bent, straight, smoothstep(4.5, 9.5, miss))))).mul(see)); });
      const ring = exp(abs(miss.sub(2.63)).mul(-17)).mul(this.disc.mul(0.9).add(0.25)).mul(mix(float(1), see, 0.55));
      col.addAssign(rgb(2.6, 2.0, 2.5).mul(ring));
      const haze = exp(max(miss.sub(2.6), 0).mul(-0.75)).mul(0.1).mul(this.disc).mul(step(2.6, miss));
      col.addAssign(rgb(0.7, 0.28, 1.2).mul(haze));
      const a = smoothstep(BlackHole.REACH * 0.93, 6, miss).mul(this.level);
      return vec4(col, a.clamp(0, 1));
    })();
    this.mesh = piece('devour-hole', new PlaneGeometry(2, 2), mat, 4);
  }
}

/** The floor under it: black glass that shows the light above it, dust running in in spirals, the ring that runs out at the end. */
export class Abyss {
  readonly mesh: Mesh;
  readonly level = f('ewaDevFloorLevel'); readonly time = f('ewaDevFloorTime');
  /** where the hole stands over the floor (m from the arena's middle, x z in `under.x/z`, how high in `under.y`) and how much of it falls there */
  readonly under = v3('ewaDevFloorUnder'); readonly glow = f('ewaDevFloorGlow'); readonly pull = f('ewaDevFloorPull');
  /** the ring that runs out from `from` (x z), its radius (m) and strength */
  readonly from = v3('ewaDevFloorFrom'); readonly wave = f('ewaDevFloorWave'); readonly waveOn = f('ewaDevFloorWaveOn');

  constructor() {
    const { mesh, mat, p, edge } = dishMesh('devour');
    mat.colorNode = Fn(() => {
      const q = p.sub(N3(this.under).xz); const r = length(q); const a = atan(q.y, q.x);
      const h = N3(this.under).y.max(0.3); const light = h.mul(h).div(r.mul(r).add(h.mul(h)));
      // slabs of black glass, their joints catching the light
      const cell = vec3(p.mul(0.9), 2); const grain = mx_noise_float(cell).mul(0.5).add(0.5);
      const arm = sin(a.mul(3).add(pow(r.add(0.15), 0.55).mul(9)).add(this.time.mul(7)).add(mx_noise_float(vec3(q.mul(1.7), 1)).mul(2.2)));
      const dust = pow(arm.mul(0.5).add(0.5), 5).mul(exp(r.mul(-0.42))).mul(this.pull).mul(mx_noise_float(vec3(cos(a.add(this.time.mul(2))).mul(3), sin(a.add(this.time.mul(2))).mul(3), r.mul(5))).mul(0.4).add(0.6));
      const lit = light.mul(light).mul(this.glow).mul(grain.mul(0.6).add(0.5));
      const w = length(p.sub(N3(this.from).xz)); const d = w.sub(this.wave);
      const ring = exp(abs(d).mul(-9)).add(exp(max(d.negate(), 0).mul(-1.3)).mul(step(d, 0)).mul(0.28)).mul(this.waveOn);
      const col = rgb(0.004, 0.003, 0.008).add(rgb(0.34, 0.14, 0.62).mul(lit)).add(rgb(0.85, 0.5, 1.15).mul(dust.mul(0.75))).add(rgb(1.3, 0.4, 2.6).mul(ring));
      return vec4(col, this.level.mul(edge));
    })();
    this.mesh = mesh;
  }
}

/** Threads of light drawn off the ground and off whoever stands there, up into the hole. */
export class Threads {
  readonly mesh: Mesh;
  readonly level = f('ewaDevThrLevel'); readonly time = f('ewaDevThrTime');
  readonly foot = v3('ewaDevThrFoot'); readonly to = v3('ewaDevThrTo');
  /** the ring they rise from (m) and how high on it they may start */
  readonly wide = f('ewaDevThrWide', 1); readonly high = f('ewaDevThrHigh', 1);
  private static readonly COUNT = 64; private static readonly SEGS = 26;

  constructor() {
    const n = Threads.COUNT; const m = Threads.SEGS + 1; const a = new Float32Array(n * m * 2 * 3); const s = new Float32Array(n * m * 2 * 4); const idx: number[] = []; const r = rng(0xde70); let o = 0;
    for (let i = 0; i < n; i++) {
      const sd = [r(), r(), r(), r()];
      for (let j = 0; j < m; j++) { for (const side of [-1, 1]) { a.set([j / Threads.SEGS, side, i / n], o * 3); s.set(sd, o * 4); o++; } if (j > 0) { const b = o - 4; idx.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); } }
    }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(a, 3)); g.setAttribute('seed', new BufferAttribute(s, 4)); g.setIndex(idx);
    const mat = overlay('devour-threads', true);
    const p = N3(positionGeometry); const sd = attribute('seed', 'vec4') as unknown as Node<'vec4'>;
    const curve = (u: F): V3 => {
      const th = sd.y.mul(TAU).add(u.mul(u).mul(sd.z.mul(2.4).add(2.6))); const rr = this.wide.mul(pow(sd.x, 0.6).mul(1.25).add(0.12)).mul(pow(float(1).sub(u), 0.85));
      const start = N3(this.foot).add(vec3(0, sd.w.mul(sd.w).mul(this.high), 0)); const flat = mix(start, N3(this.to), pow(u, 0.8)); const y = mix(start.y, N3(this.to).y, pow(u, sd.z.mul(1.3).add(1.5)));
      return N3(vec3(flat.x.add(cos(th).mul(rr)), y, flat.z.add(sin(th).mul(rr))));
    };
    const u = p.x; const at = curve(u); const ahead = curve(N(u.add(0.02)));
    const across = normalize(cross(normalize(ahead.sub(at).add(vec3(0, 1e-4, 0))), normalize(cameraPosition.sub(at))));
    mat.positionNode = at.add(across.mul(p.y).mul(sd.w.mul(0.014).add(0.006)).mul(float(1.25).sub(u)));
    const vu = varying(u); const vv = varying(p.y); const vs = varying(sd);
    mat.colorNode = Fn(() => {
      const run = pow(sin(vu.mul(4).sub(this.time.mul(vs.z.mul(8).add(13))).add(vs.y.mul(TAU))).mul(0.5).add(0.5), 3);
      const core = exp(vv.mul(vv).mul(-5));
      const s = core.mul(run.mul(0.85).add(0.1)).mul(smoothstep(0, 0.12, vu)).mul(smoothstep(1, 0.9, vu)).mul(this.level).mul(step(hash1(N(vs.x)), this.level.mul(1.2)));
      return vec4(mix(rgb(1.1, 0.55, 2.0), rgb(2.4, 2.0, 2.3), vu.mul(vu)), s.clamp(0, 1));
    })();
    this.mesh = piece('devour-threads', g, mat, 6);
  }
}

/** Black over the whole lens, closing from the rim to `mid` (picture heights from the middle), as a throat closes. */
export class Throat {
  readonly mesh: Mesh;
  /** 0 open ... 1 shut; what is left of the light round its edge */
  readonly shut = f('ewaDevThroatShut'); readonly rim = f('ewaDevThroatRim'); readonly alpha = f('ewaDevThroatAlpha', 1);
  readonly mx = f('ewaDevThroatX'); readonly my = f('ewaDevThroatY'); readonly aspect = f('ewaDevThroatAspect', 1.78);

  constructor() {
    const mat = overlay('devour-throat', false); mat.depthTest = false;
    mat.colorNode = Fn(() => {
      const q = vec2(uv().x.sub(0.5).mul(this.aspect), uv().y.sub(0.5)).sub(vec2(this.mx, this.my));
      const r = length(q); const a = atan(q.y, q.x); const open = float(1).sub(this.shut).mul(1.78).sub(0.08);
      const lip = r.sub(open).add(mx_noise_float(vec3(cos(a).mul(2.4), sin(a).mul(2.4), this.shut.mul(4))).mul(0.05));
      const dark = smoothstep(-0.02, 0.03, lip); const glow = exp(abs(lip).mul(-22)).mul(this.rim);
      return vec4(rgb(1.7, 0.75, 2.8).mul(glow), max(dark, glow).mul(this.alpha).clamp(0, 1));
    })();
    this.mesh = piece('devour-throat', new PlaneGeometry(1, 1), mat, 40);
  }
}
