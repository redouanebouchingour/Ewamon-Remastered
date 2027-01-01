/**
 * The set pieces of Cosmic Convergence (films/convergence.ts): a world of four quarters, sea, fire, stone and wind, each with a sky, a ground and a
 * stuff of its own; the four ribbons that rise out of them, the sphere they make, and the flower it opens into.
 */
import { BufferAttribute, BufferGeometry, IcosahedronGeometry, PlaneGeometry } from 'three/webgpu';
import type { Mesh, Node } from 'three/webgpu';
import {
  Fn, If, abs, acos, atan, attribute, cameraPosition, cos, cross, dot, exp, float, floor, fract, length, log, max, min, mix, mx_noise_float, normalView, normalize, positionGeometry, positionViewDirection,
  pow, sin, smoothstep, sqrt, step, uv, varying, vec2, vec3, vec4,
} from 'three/tsl';
import { N, N3, f, overlay, piece, v3 } from '../cinemaKit.js';
import { rng } from '../signatureKit.js';
import { FILM } from './film.js';
import { TAU, crisp, dishMesh, fbm, hash1, hash2, rgb, skyAlpha, skyMesh } from './lensKit.js';
import type { F, V2, V3 } from './lensKit.js';

/** 0 water, 1 fire, 2 stone, 3 wind, going round. */
export const KINDS = 4;

/** Which quarter a place lies in as seen from the one in the middle (`q`: x z from it): x 0..4, y where in it (0..1). */
const quarter = (q: V2, turn: F): V2 => { const g = fract(atan(q.y, q.x).sub(turn).div(TAU).add(2)).mul(4); return vec2(floor(g).min(3), fract(g)) as unknown as V2; };
/** A ridge line: heights of hills over the horizon at bearing `x`. */
const ridge = (x: F, k: number, seed: number): F => N(mx_noise_float(vec3(x.mul(k), seed, 0)).mul(0.6).add(mx_noise_float(vec3(x.mul(k * 3.1), seed, 4)).mul(0.28)).add(mx_noise_float(vec3(x.mul(k * 9), seed, 9)).mul(0.1)));

/** The sky of the four quarters. `one` 1: they have run together into one morning. */
export class Quarters {
  readonly mesh: Mesh;
  readonly level = f('ewaConSkyLevel'); readonly time = f('ewaConSkyTime'); readonly turn = f('ewaConSkyTurn'); readonly one = f('ewaConSkyOne');
  /** where the morning begins (unit, from the sky's middle) */
  readonly dawn = v3('ewaConSkyDawn');
  /** the one in the middle, x z from the arena's (m); how alive the quarters are (0 asleep ... 1) */
  readonly axis = v3('ewaConSkyAxis'); readonly wake = f('ewaConSkyWake', 1);

  constructor() {
    const { mesh, mat, dir } = skyMesh('convergence');
    mat.colorNode = Fn(() => {
      const d = dir.toVar(); const q = quarter(d.xz.mul(FILM.skyM).sub(N3(this.axis).xz) as unknown as V2, this.turn).toVar(); const x = q.y.sub(0.5).mul(TAU / 4).toVar(); const y = d.y; const t = this.time; const col = vec3(0).toVar();
      If(q.x.lessThan(0.5), () => {
        // the sea: a storm sky, rain, three lines of swell with foam on them
        const cloud = fbm(N3(vec3(x.mul(2.2).add(t.mul(0.12)), y.mul(5), t.mul(0.1)))); col.assign(mix(rgb(0.06, 0.4, 0.5), rgb(0.005, 0.05, 0.12), smoothstep(0, 0.6, y.add(cloud.mul(0.16)))).add(rgb(0.35, 0.75, 0.8).mul(smoothstep(0.25, 0.8, cloud).mul(0.28))));
        const rain = pow(mx_noise_float(vec3(x.mul(46).add(y.mul(7)), y.mul(2.6).add(t.mul(7)), 2)).mul(0.5).add(0.5), 5); col.addAssign(rgb(0.5, 0.95, 1.1).mul(rain.mul(0.5)));
        for (const [i, k, h] of [[0, 3.1, 0.15], [1, 2.3, 0.085], [2, 1.7, 0.02]] as const) {
          const top = ridge(N(x.add(t.mul(0.1 + 0.07 * i))), k, 3 + i).mul(0.13).add(h).add(sin(x.mul(7 + i * 2).sub(t.mul(1.7))).mul(0.018)); const in0 = smoothstep(0.004, -0.004, y.sub(top)); const foam = exp(abs(y.sub(top)).mul(-60)).add(smoothstep(0.15, 0.6, mx_noise_float(vec3(x.mul(16), y.mul(40), t))).mul(exp(top.sub(y).mul(-22))).mul(0.8));
          col.assign(mix(col, mix(rgb(0.0, 0.13, 0.22), rgb(0.02, 0.36, 0.46), float(i / 2).mul(0.6).add(exp(top.sub(y).mul(-9)).mul(0.5))).add(rgb(0.6, 1.0, 1.05).mul(foam.mul(0.75))), in0));
        }
      }).ElseIf(q.x.lessThan(1.5), () => {
        // the fire: smoke lit from below and a mountain with its veins open
        const smoke = fbm(N3(vec3(x.mul(2.4), y.mul(4).sub(t.mul(0.5)), t.mul(0.16)))); const heat = smoothstep(0.75, -0.05, y.add(smoke.mul(0.28)));
        col.assign(mix(rgb(0.05, 0.007, 0.006), rgb(1.25, 0.3, 0.035), pow(heat, 2.2)).add(rgb(1.9, 0.95, 0.2).mul(exp(abs(y).mul(-9)).mul(0.75))));
        const top = float(0.5).sub(abs(x.add(0.05)).mul(0.95)).clamp(0.02, 0.36).add(ridge(x, 4, 21).mul(0.05)); const in0 = smoothstep(0.004, -0.004, y.sub(top)); const vein = smoothstep(0.035, 0.0, abs(mx_noise_float(vec3(x.mul(9).add(mx_noise_float(vec3(x.mul(20), y.mul(20), 2)).mul(0.5)), y.mul(7).add(t.mul(0.25)), 6)))).mul(smoothstep(0.0, 0.3, y).mul(0.7).add(0.35));
        col.assign(mix(col, rgb(0.03, 0.008, 0.007).add(rgb(2.6, 0.6, 0.06).mul(vein)), in0)); col.addAssign(rgb(2.4, 0.9, 0.15).mul(exp(length(vec2(x.add(0.05), y.sub(0.37))).mul(-9)).mul(0.9)));
        const ex = x.mul(23).add(sin(y.mul(9).add(t)).mul(0.9)); const lane = hash2(vec2(floor(ex), 3) as unknown as V2); const e = vec2(ex, y.mul(lane.mul(5).add(7)).sub(t.mul(lane.mul(2.4).add(1.4))).add(lane.mul(37))); const r = hash2(floor(e) as unknown as V2); col.addAssign(rgb(3, 1.2, 0.2).mul(smoothstep(0.13, 0, length(fract(e).sub(vec2(fract(r.mul(7.3)).mul(0.6).add(0.2), fract(r.mul(3.1)).mul(0.6).add(0.2))).mul(vec2(1, 0.7)))).mul(step(0.66, r))));
      }).ElseIf(q.x.lessThan(2.5), () => {
        // the stone: dust in a late sun, tables of rock one behind the other
        const dust = fbm(N3(vec3(x.mul(1.6).add(t.mul(0.07)), y.mul(3.5), 5))); const sun = length(vec2(x.sub(0.12), y.sub(0.3))); const shaft = pow(mx_noise_float(vec3(atan(y.sub(0.3), x.sub(0.12)).mul(5), t.mul(0.2), 2)).mul(0.5).add(0.5), 2); col.assign(mix(rgb(1.0, 0.5, 0.17), rgb(0.2, 0.075, 0.05), smoothstep(0, 0.7, y.add(dust.mul(0.2)))).add(rgb(1.0, 0.55, 0.2).mul(exp(sun.mul(-3.4)).mul(shaft.add(0.45)))).add(rgb(1.6, 1.15, 0.6).mul(smoothstep(0.088, 0.078, sun))));
        for (const [i, k, h] of [[0, 2.2, 0.2], [1, 1.7, 0.11], [2, 2.6, 0.035]] as const) {
          const n = ridge(N(x.add(i * 0.37)), k, 40 + i * 5); const top = smoothstep(-0.05, 0.02, n).mul(0.14 - i * 0.03).add(smoothstep(0.16, 0.2, n).mul(0.09)).add(h - 0.06).add(n.mul(0.02)); const in0 = smoothstep(0.003, -0.003, y.sub(top)); const band = mx_noise_float(vec3(1, y.mul(46), x.mul(1.5))).mul(0.5).add(0.5);
          col.assign(mix(col, mix(rgb(0.62, 0.27, 0.11), rgb(0.075, 0.032, 0.022), float((i + 0.6) / 2.6)).mul(band.mul(0.45).add(0.75)), in0));
        }
      }).Else(() => {
        // the wind: a high bright day, towers of cloud and streaks drawn out across it
        const puff = fbm(N3(vec3(x.mul(2.8).add(t.mul(0.35)), y.mul(4.2), t.mul(0.12)))).add(fbm(N3(vec3(x.mul(8).add(t.mul(0.5)), y.mul(11), 3))).mul(0.3)); const c0 = smoothstep(-0.02, 0.34, puff.add(float(0.34).sub(y).mul(0.75)));
        col.assign(mix(rgb(0.34, 0.6, 0.78), rgb(0.05, 0.2, 0.52), smoothstep(0, 0.7, y))); col.assign(mix(col, mix(rgb(0.34, 0.48, 0.63), rgb(0.86, 0.89, 0.9), smoothstep(-0.1, 0.5, puff)), c0.mul(0.94)));
        const over = d.xz.div(max(y, 0).add(0.22)); const wisp = mx_noise_float(vec3(over.mul(0.7).add(vec2(t.mul(0.5), 0)), 4)); const streak = pow(mx_noise_float(vec3(over.x.mul(1.1).add(wisp).add(t.mul(0.9)), over.y.mul(6).add(wisp.mul(3)), 8)).mul(0.5).add(0.5), 3).mul(smoothstep(-0.25, 0.4, wisp)).mul(smoothstep(0.1, 0.3, y)); col.addAssign(rgb(0.9, 1, 1).mul(streak.mul(1.5)));
      });
      const lum = dot(col, vec3(0.3, 0.55, 0.15)); col.assign(mix(mix(vec3(lum), col, 0.35).mul(0.28), col, this.wake));
      const seam = min(q.y, float(1).sub(q.y)); col.addAssign(rgb(1.1, 1.25, 1.35).mul(exp(seam.mul(-90)).add(exp(seam.mul(-16)).mul(0.25))).mul(float(1).sub(this.one)).mul(this.wake.mul(0.8).add(0.2)).mul(smoothstep(0.95, 0.5, y)));
      // afterwards: one morning, with a thread of each of them in it
      const veil = mx_noise_float(vec3(d.x.mul(2.1), y.mul(2).add(t.mul(0.06)), d.z.mul(2.1))); const wave = y.add(veil.mul(0.14)); const thread = (at: number, c: V3): V3 => N3(c.mul(exp(abs(wave.sub(at)).mul(-21)).mul(0.55)));
      const fine = pow(mx_noise_float(vec3(d.x.mul(15), y.mul(1.4), d.z.mul(15).add(t.mul(0.4)))).mul(0.5).add(0.7), 2);
      const dawn = mix(rgb(0.95, 0.5, 0.3), rgb(0.03, 0.08, 0.27), smoothstep(-0.03, 0.5, y)).add(thread(0.24, rgb(0.95, 0.5, 0.12)).add(thread(0.35, rgb(1.5, 0.22, 0.05))).add(thread(0.46, rgb(0.0, 0.6, 1.3))).add(thread(0.57, rgb(0.5, 1.15, 0.95))).mul(fine.mul(1.5)));
      const off = acos(dot(d, N3(this.dawn)).clamp(-1, 1)).add(mx_noise_float(d.mul(3.1).add(vec3(0, t.mul(0.4), 0))).mul(0.16)); const a = smoothstep(0, 0.34, this.one.mul(3.7).sub(off)); col.addAssign(rgb(1.3, 1.05, 0.75).mul(a.mul(float(1).sub(a)).mul(2.6)));
      return vec4(mix(col, dawn, a), skyAlpha(this.level));
    })();
    this.mesh = mesh;
  }
}

/** The ground of the four quarters: open water, a crust over lava, slabs of stone, the tops of clouds. */
export class Grounds {
  readonly mesh: Mesh;
  readonly level = f('ewaConGndLevel'); readonly time = f('ewaConGndTime'); readonly turn = f('ewaConGndTurn'); readonly one = f('ewaConGndOne'); readonly wake = f('ewaConGndWake', 1);
  readonly axis = v3('ewaConGndAxis');
  /** a wave of light running out from `hit` (x z), how far (m) */
  readonly hit = v3('ewaConGndHit'); readonly wave = f('ewaConGndWave'); readonly waveOn = f('ewaConGndWaveOn');

  constructor() {
    const { mesh, mat, p, edge } = dishMesh('convergence');
    mat.colorNode = Fn(() => {
      const from = p.sub(N3(this.axis).xz); const q = quarter(from as unknown as V2, this.turn).toVar(); const r = length(from); const t = this.time; const col = vec3(0).toVar();
      If(q.x.lessThan(0.5), () => {
        const a = mx_noise_float(vec3(p.mul(1.4).add(vec2(t.mul(0.5), 0)), t.mul(0.6))); const b = mx_noise_float(vec3(p.mul(3.7).sub(vec2(0, t.mul(0.8))), t)); const ring = sin(r.mul(8).sub(t.mul(7))).mul(exp(r.mul(-0.5))); const h = a.mul(0.6).add(b.mul(0.3)).add(ring.mul(0.28));
        col.assign(mix(rgb(0.0, 0.06, 0.11), rgb(0.03, 0.34, 0.42), h.mul(0.6).add(0.45).clamp(0, 1)).add(rgb(0.75, 1.15, 1.2).mul(smoothstep(0.34, 0.52, h).mul(0.8))));
      }).ElseIf(q.x.lessThan(1.5), () => {
        const n = mx_noise_float(vec3(p.mul(1.5), t.mul(0.12))).add(mx_noise_float(vec3(p.mul(4.2), 3)).mul(0.35)); const crack = smoothstep(0.13, 0.0, abs(n)); const pool = smoothstep(0.34, 0.6, n);
        col.assign(rgb(0.022, 0.008, 0.007).add(rgb(2.6, 0.55, 0.05).mul(crack.mul(crack).mul(sin(t.mul(3).add(r.mul(2))).mul(0.15).add(0.85)))).add(rgb(2.8, 1.0, 0.12).mul(pool)));
      }).ElseIf(q.x.lessThan(2.5), () => {
        const g = p.mul(0.85).add(mx_noise_float(vec3(p.mul(0.9), 5)).mul(0.5)); const e = abs(fract(g).sub(0.5)); const joint = smoothstep(0.455, 0.49, max(e.x, e.y)); const tone = hash2(floor(g) as unknown as V2); const grit = fbm(N3(vec3(p.mul(5), 1)));
        col.assign(mix(rgb(0.27, 0.14, 0.075), rgb(0.55, 0.31, 0.16), tone).mul(grit.mul(0.3).add(0.85)).mul(float(1).sub(joint.mul(0.75))));
      }).Else(() => {
        const a = fbm(N3(vec3(p.mul(0.8).add(vec2(t.mul(0.7), t.mul(0.2))), t.mul(0.2)))); const b = mx_noise_float(vec3(p.mul(3).add(vec2(t.mul(1.1), 0)), 4)); const h = a.add(b.mul(0.25));
        col.assign(mix(rgb(0.18, 0.37, 0.58), rgb(0.78, 0.83, 0.87), smoothstep(-0.28, 0.3, h)));
      });
      const lum = dot(col, vec3(0.3, 0.55, 0.15)); col.assign(mix(mix(vec3(lum), col, 0.35).mul(0.28), col, this.wake));
      const ang = min(q.y, float(1).sub(q.y)).mul(TAU / 4).mul(r); const seam = exp(ang.mul(-16)).add(exp(ang.mul(-3.4)).mul(0.22)).mul(smoothstep(0.1, 0.6, r)); col.addAssign(rgb(1.1, 1.25, 1.35).mul(seam).mul(float(1).sub(this.one)).mul(this.wake.mul(0.8).add(0.2)));
      const calm = mix(rgb(0.13, 0.14, 0.25), rgb(0.5, 0.3, 0.26), smoothstep(1, 8, length(p))).add(mx_noise_float(vec3(p.mul(1.2), t.mul(0.3))).mul(0.05)); const away = length(p.sub(N3(this.hit).xz)); col.assign(mix(col, calm, smoothstep(0, 1, this.one.mul(11).sub(away))));
      const w = away.sub(this.wave); col.addAssign(rgb(1.2, 1.35, 1.5).mul(exp(abs(w).mul(-7)).add(exp(max(w.negate(), 0).mul(-1.6)).mul(step(w, 0)).mul(0.3))).mul(this.waveOn));
      return vec4(col, this.level.mul(edge));
    })();
    this.mesh = mesh;
  }
}

/** What a strand of each kind is made of, `u` along it, `v` round it (radians): rgb and how much of it is there. */
function stuff(kind: F, u: F, v: F, time: F, edge: F): Node<'vec4'> {
  return Fn(() => {
    const out = vec4(0).toVar(); const c = cos(v); const s = sin(v);
    If(kind.lessThan(0.5), () => {
      const n = mx_noise_float(vec3(c.mul(1.4), u.mul(13).sub(time.mul(5)), s.mul(1.4))); const m = mx_noise_float(vec3(c.mul(3), u.mul(30).sub(time.mul(9)), s.mul(3)));
      const foam = smoothstep(0.18, 0.5, n.mul(0.7).add(m.mul(0.5))); out.assign(vec4(mix(rgb(0.0, 0.2, 0.42), rgb(0.06, 0.75, 1.05), n.mul(0.5).add(0.5).add(edge.mul(0.5))).add(rgb(0.9, 1.25, 1.3).mul(foam.add(pow(edge, 3).mul(0.6)))), 0.96));
    }).ElseIf(kind.lessThan(1.5), () => {
      const n = mx_noise_float(vec3(c.mul(1.5), u.mul(10).sub(time.mul(6.5)), s.mul(1.5))).mul(0.6).add(mx_noise_float(vec3(c.mul(3.6), u.mul(26).sub(time.mul(11)), s.mul(3.6))).mul(0.4));
      const k = n.add(0.5).sub(edge.mul(0.5)); out.assign(vec4(mix(rgb(1.3, 0.12, 0.01), rgb(3.2, 1.5, 0.3), smoothstep(0.2, 0.9, k)), smoothstep(0.02, 0.2, k)));
    }).ElseIf(kind.lessThan(2.5), () => {
      const n = mx_noise_float(vec3(c.mul(2.2), u.mul(22).sub(time.mul(1.2)), s.mul(2.2))); const g = mx_noise_float(vec3(c.mul(6), u.mul(70), s.mul(6)));
      out.assign(vec4(mix(rgb(0.2, 0.12, 0.06), rgb(0.85, 0.56, 0.26), n.mul(0.5).add(0.45).add(g.mul(0.3)).clamp(0, 1)), smoothstep(0.08, 0.22, n.mul(0.6).add(g.mul(0.9))).mul(0.95)));
    }).Else(() => {
      // threads of cloud, drawn out along it
      const w = mx_noise_float(vec3(c.mul(1.2), u.mul(7).sub(time.mul(3.2)), s.mul(1.2))); const thread = pow(abs(sin(v.mul(2.5).add(w.mul(3.4)).add(u.mul(5)))), 5); const puff = smoothstep(0.1, 0.55, mx_noise_float(vec3(c.mul(1.8), u.mul(13).sub(time.mul(5)), s.mul(1.8))));
      out.assign(vec4(rgb(1.15, 1.24, 1.25), thread.mul(0.62).add(puff.mul(0.55)).mul(float(1).sub(edge.clamp(0, 1).mul(0.75))).clamp(0, 0.9)));
    });
    return out;
  })() as unknown as Node<'vec4'>;
}

/** Four kinds of tube, `each` of every kind, `segs` along and `sides` round: position = (along 0..1, angle round it, which; the share after the whole number tells those of a kind apart). */
function strands(segs: number, sides: number, each = 1): BufferGeometry {
  const pos: number[] = []; const idx: number[] = [];
  for (let k = 0; k < KINDS * each; k++) for (let i = 0; i <= segs; i++) for (let j = 0; j <= sides; j++) { const o = pos.length / 3; pos.push(i / segs, (j / sides) * Math.PI * 2, k / each); if (i < segs && j < sides) idx.push(o, o + 1, o + sides + 1, o + sides + 1, o + 1, o + sides + 2); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx); return g;
}

/** The four rising out of their quarters and winding together into the sphere at `to`. Seen from `head` back to `tail` (0 the ground ... 1 the sphere). */
export class Braid {
  readonly mesh: Mesh;
  readonly time = f('ewaConBraidTime'); readonly head = f('ewaConBraidHead'); readonly tail = f('ewaConBraidTail'); readonly turn = f('ewaConBraidTurn');
  /** 1: no longer rising round `foot` but drawn out behind the sphere, from `foot` to `to` */
  readonly trail = f('ewaConBraidTrail'); readonly foot = v3('ewaConBraidFoot'); readonly to = v3('ewaConBraidTo'); readonly wide = f('ewaConBraidWide', 2); readonly thick = f('ewaConBraidThick', 0.12);
  /** the same curve for whatever rides along it (the stones): out = the place at `u` of strand `k` */
  static curve(u: number, k: number, time: number, turn: number, wide: number, out: { x: number; y: number }): number {
    const q = Math.min(1, Math.max(0, (u - 0.84) / 0.16)); const a = turn + 0.96 + k * 1.454 + u * 0.35 + 3.6 * q * q * (3 - 2 * q) + time * 0.1; const r = wide * (1 - Math.pow(u, 2.4)); out.x = Math.cos(a) * r; out.y = Math.sin(a) * r; return Math.pow(u, 1.1);
  }

  constructor() {
    const mat = overlay('convergence-braid', false); mat.depthWrite = true; const p = N3(positionGeometry); const kind = floor(p.z.add(0.01)); const mine = p.z.sub(kind); const t = this.time;
    const curve = (u: F): V3 => {
      const a = this.turn.add(0.96).add(kind.mul(1.454)).add(u.mul(0.35)).add(smoothstep(0.84, 1, u).mul(3.6)).add(t.mul(0.1)).add(mine.sub(0.4).mul(float(1).sub(u)).mul(0.5)); const r = this.wide.mul(float(1).sub(pow(u, 2.4))).mul(mine.sub(0.4).mul(0.22).add(1));
      const y = mix(N3(this.foot).y, N3(this.to).y, pow(u, 1.1)); const c = mix(N3(this.foot), N3(this.to), smoothstep(0.3, 1, u)); const w = u.mul(17).add(mine.mul(TAU)).sub(t.mul(3)); const loose = this.thick.mul(1.9).mul(sin(u.mul(Math.PI)).add(0.15));
      const rise = vec3(c.x.add(cos(a).mul(r.add(cos(w).mul(loose)))), y.add(sin(w).mul(loose)), c.z.add(sin(a).mul(r.add(cos(w).mul(loose)))));
      // the tail: all sixteen wound loosely about the way it came, close behind the sphere and frayed at the far end
      const way = normalize(N3(this.to).sub(N3(this.foot)).add(vec3(0, 1e-4, 0))); const sx = normalize(cross(way, vec3(0, 1, 0))); const sy = cross(sx, way); const e = p.z.mul(Math.PI * 0.5).add(u.mul(7)).sub(t.mul(6)); const q = this.wide.mul(float(1).sub(u).mul(0.16).add(mine.mul(0.1)).add(0.05)).mul(mx_noise_float(vec3(u.mul(4).sub(t.mul(3)), p.z.mul(3), 2)).mul(0.6).add(1));
      return N3(mix(rise, mix(N3(this.foot), N3(this.to), u).add(sx.mul(cos(e).mul(q))).add(sy.mul(sin(e).mul(q))), this.trail));
    };
    const u = N(p.x.mul(0.985).add(0.002)); const at = curve(u); const dir = normalize(curve(N(u.add(0.01))).sub(at)); const s = normalize(cross(dir, vec3(0.02, 1, 0.05))); const up = cross(s, dir);
    const swell = mx_noise_float(vec3(u.mul(9).sub(t.mul(3)), p.z.mul(7), cos(p.y))).mul(0.5).add(1); const fat = mix(float(1.35), float(0.4), u).mul(smoothstep(0, 0.16, this.head.sub(u))).mul(smoothstep(0, 0.1, u.sub(this.tail).add(0.02))).mul(swell).mul(this.thick).mul(mine.mul(-0.7).add(1.1)).mul(mix(float(1), float(0.6), step(2.5, kind)));
    const out = s.mul(cos(p.y)).add(up.mul(sin(p.y))); mat.positionNode = at.add(out.mul(fat)); const vU = varying(u); const vV = varying(p.y); const vK = varying(kind); const vN = varying(out); const vP = varying(at); const vM = varying(mine);
    mat.colorNode = Fn(() => {
      const edge = float(1).sub(abs(dot(normalize(vN), normalize(cameraPosition.sub(vP)))).clamp(0, 1)); const m = stuff(N(floor(vK.add(0.5))), N(vU.add(vM)), N(vV), t, N(edge)).toVar(); const near = smoothstep(0.72, 1, vU);
      const seen = step(vU, this.head).mul(step(this.tail, vU)); return vec4(mix(m.xyz, rgb(2.2, 2.3, 2.4), near.mul(near)), m.w.mul(seen));
    })();
    this.mesh = piece('convergence-braid', strands(80, 7, 4), mat, 5);
  }
}

/** The sphere: white, with the four of them still turning in it. */
export class Core {
  readonly mesh: Mesh; readonly time = f('ewaConCoreTime'); readonly level = f('ewaConCoreLevel');
  constructor() {
    const mat = crisp(overlay('convergence-core', false)); mat.depthWrite = true; const p = N3(positionGeometry); const vP = varying(p);
    mat.positionNode = p.mul(mx_noise_float(p.mul(1.7).add(this.time.mul(1.4))).mul(0.07).add(mx_noise_float(p.mul(6).add(this.time.mul(2.4))).mul(0.025)).add(1));
    mat.colorNode = Fn(() => {
      const d = normalize(vP); const w = vec3(mx_noise_float(d.mul(1.6).add(this.time.mul(0.7))), mx_noise_float(d.mul(1.6).add(9).sub(this.time.mul(0.6))), mx_noise_float(d.mul(1.6).add(23))).mul(1.5);
      const lane = (at: number, c: V3): V3 => N3(c.mul(smoothstep(0.1, 0.0, abs(mx_noise_float(d.mul(1.35).add(w).add(at)))).add(smoothstep(0.07, 0.0, abs(mx_noise_float(d.mul(4.1).add(w.mul(1.8)).add(at).sub(this.time.mul(0.5))))).mul(0.55)))); const edge = float(1).sub(abs(dot(normalView, positionViewDirection)).clamp(0, 1));
      const grain = mx_noise_float(d.mul(9).add(w.mul(2.2)).add(this.time.mul(0.8))).mul(0.5).add(mx_noise_float(d.mul(23).add(w.mul(3)).sub(this.time)).mul(0.3)); const spark = smoothstep(0.45, 0.7, mx_noise_float(d.mul(31).add(w.mul(2))));
      const col = rgb(0.58, 0.65, 0.76).mul(grain.mul(0.5).add(1)).add(rgb(1.3, 1.3, 1.2).mul(spark)).add(lane(0, rgb(-0.8, -0.1, 0.55))).add(lane(31, rgb(1.5, -0.3, -0.85))).add(lane(62, rgb(-0.1, -0.4, -0.75))).add(rgb(0.8, 1.1, 1.3).mul(pow(edge, 2.2).mul(1.8)));
      return vec4(col.max(0).mul(1.25), this.level);
    })();
    this.mesh = piece('convergence-core', new IcosahedronGeometry(1, 16), mat, 3);
  }
}

/** Cells scattered over a plane: x how far to the nearest heart, y how far to the next one, z where one is over (1) or under (-1) that heart, w the cell's own number. */
function cells(p: V2): Node<'vec4'> {
  return Fn(() => {
    const c = floor(p); const fr = fract(p); const d1 = float(9).toVar(); const d2 = float(9).toVar(); const up = float(0).toVar(); const own = float(0).toVar();
    for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) {
      const h = hash2(c.add(vec2(x, y)) as unknown as V2); const o = vec2(x, y).add(vec2(h, fract(h.mul(31.7))).mul(0.8).add(0.1)).sub(fr); const l = length(o).toVar();
      If(l.lessThan(d1), () => { d2.assign(d1); d1.assign(l); up.assign(o.y.negate()); own.assign(h); }).ElseIf(l.lessThan(d2), () => { d2.assign(l); });
    }
    return vec4(d1, d2, up, own);
  })() as unknown as Node<'vec4'>;
}

/** The petals, left to right as the lens sees them (mirrored with the side it stands on): the angle from upright, which stuff, in which ring (0 the near one). */
const PETALS = [[-1.2, 0, 0], [-0.4, 1, 0], [0.42, 3, 0], [1.24, 2, 0], [-0.8, 0, 1], [0.02, 1, 1], [0.84, 3, 1], [1.62, 2, 1]] as const;
/** In which order they open: sea, stone, fire, cloud, this many seconds apart. */
const RANK = [0, 2, 1, 3] as const;
export const PETAL_GAP = 0.07;

/**
 * The flower: a crown of eight petals that stands up behind whoever it opens over, its face to the lens, each petal a piece of its own quarter: a
 * wave that breaks at the tip, slabs of cracked rock, a tongue of flame, a bank of cloud. `long` the length of a petal (m).
 */
export class Flower {
  readonly mesh: Mesh;
  readonly time = f('ewaConFlwTime'); readonly long = f('ewaConFlwLong', 4);
  /** seconds since the first began to open; 0..1 how far they have fallen */
  readonly age = f('ewaConFlwAge'); readonly fall = f('ewaConFlwFall');
  /** its heart, the way to the lens (level, unit), the lens' right, and -1 or 1: on which side the lens stands */
  readonly at = v3('ewaConFlwAt'); readonly face = v3('ewaConFlwFace'); readonly right = v3('ewaConFlwRight'); readonly side = f('ewaConFlwSide', 1);
  /** For the stones that ride on the petals of stone: the angle (from upright) of the first and the second of them. */
  static readonly STONE = [1.24, 1.5] as const;

  constructor() {
    const n = 52; const m = 26; const pos: number[] = []; const own: number[] = []; const puffs: number[] = []; const idx: number[] = []; const rnd = rng(0xc10d);
    PETALS.forEach(([a, kind, ring], k) => {
      if (kind === 3) {
        // the cloud is no sheet but heaps: round puffs on cards, the large ones in its middle and behind, small ones along its edge and before them
        for (let i = 0; i < 84; i++) {
          const far = i / 84; const pu = 0.34 + 0.64 * Math.pow(rnd(), 0.9); const at = Math.sin(Math.pow(pu, 0.8) * Math.PI) ** 0.55; const pv = (rnd() * 2 - 1) * (0.5 + 0.5 * far); const size = (0.2 - 0.125 * far) * (0.75 + 0.5 * rnd()) * (0.55 + 0.45 * at); const o = pos.length / 3; const seed = rnd();
          for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) { pos.push(pu, pv * at, k); own.push(a, kind, ring, RANK[kind]!); puffs.push(x, y, size, far + seed * 0.02); } idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
        }
        return;
      }
      for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const o = pos.length / 3; pos.push(i / n, (j / m) * 2 - 1, k); own.push(a, kind, ring, RANK[kind]!); puffs.push(0, 0, 0, 0); if (i < n && j < m) idx.push(o, o + 1, o + m + 1, o + m + 1, o + 1, o + m + 2); }
    });
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('own', new BufferAttribute(new Float32Array(own), 4)); g.setAttribute('puff', new BufferAttribute(new Float32Array(puffs), 4)); g.setIndex(idx); const pf = attribute('puff', 'vec4') as unknown as Node<'vec4'>;
    const mat = crisp(overlay('convergence-flower', false)); mat.depthWrite = true; const p = N3(positionGeometry); const q = attribute('own', 'vec4') as unknown as Node<'vec4'>; const u = p.x; const v = p.y; const t = this.time; const ring = q.z;
    const is = (k: number): F => N(smoothstep(0.5, 0.4, abs(q.y.sub(k)))); const sea = is(0); const fire = is(1); const stone = is(2); const cloud = is(3);
    const k0 = this.age.sub(q.w.mul(PETAL_GAP)).sub(ring.mul(0.05)).div(0.34).clamp(0, 1); const k1 = k0.sub(1); const open = k1.mul(k1).mul(k1).mul(2.3).add(k1.mul(k1).mul(1.3)).add(1).max(0);
    const drop = smoothstep(0, 1, this.fall.mul(1.3).sub(q.w.mul(0.1)).clamp(0, 1)); const a = q.x.mul(this.side).mul(mix(float(0.3), float(1), open)).mul(drop.mul(0.3).add(1)); const len = this.long.mul(mix(float(1), float(1.16), ring)).mul(open);
    const D = N3(vec3(0, 1, 0).mul(cos(a)).add(N3(this.right).mul(sin(a)))); const S = N3(N3(this.right).mul(cos(a)).sub(vec3(0, 1, 0).mul(sin(a)))); const Z = N3(this.face);
    // how wide it is: a wave keeps its shoulders, a flame runs to a point, a cloud swells in heaps, rock is broken off in steps
    const leaf = pow(sin(pow(u, 0.66).mul(Math.PI).clamp(1e-4, Math.PI)), 0.75); const hook = smoothstep(0, 0.35, u).mul(pow(float(1).sub(u).clamp(0, 1), 0.55)).mul(1.25); const chip = floor(mx_noise_float(vec3(floor(u.mul(9)).mul(1.7), v.sign().mul(5), p.z)).mul(4)).div(4).mul(0.34).add(0.95);
    const wide = sea.mul(hook.mul(0.38)).add(fire.mul(leaf.mul(0.36).mul(float(1.1).sub(u.mul(0.4))))).add(stone.mul(leaf.mul(0.36).mul(chip))).add(cloud.mul(0.34));
    // its bow: back from the heart, then forward; the wave's crest rolls over towards the lens
    const roll = smoothstep(0.6, 1, u).mul(sea).mul(1.9); const crest = float(0.12); const claw = sea.mul(pow(u, 2.6)).mul(0.5); const bow = sin(u.mul(Math.PI).mul(0.85)).mul(-0.2).add(u.mul(u).mul(0.16)); const along = u.sub(sea.mul(pow(u, 3)).mul(0.2)).add(sea.mul(crest).mul(sin(roll))); const out = bow.add(sea.mul(crest).mul(float(1).sub(cos(roll))));
    const swell = mx_noise_float(vec3(u.mul(3.4).sub(t.mul(1.5)), v.mul(1.7), p.z.mul(3))); const slab = hash2(vec2(floor(u.mul(8)), floor(v.mul(2).add(hash1(N(floor(u.mul(8)))))).add(p.z.mul(7))) as unknown as V2);
    const relief = sea.mul(swell.mul(0.05)).add(fire.mul(swell.mul(0.11).mul(u))).add(stone.mul(slab.sub(0.5).mul(0.07))).add(cloud.mul(pf.w.mul(0.14))).add(v.mul(v).mul(0.06)); const lick = fire.mul(mx_noise_float(vec3(u.mul(4).sub(t.mul(3.2)), p.z, t)).mul(0.17).mul(u));
    mat.positionNode = N3(this.at).add(D.mul(along.mul(len))).add(S.mul(v.mul(wide).add(lick).add(claw.mul(this.side)).mul(len))).add(Z.mul(out.add(relief).sub(ring.mul(0.09)).add(fire.mul(0.04)).sub(cloud.mul(0.05)).sub(drop.mul(u).mul(0.5)).mul(len))).sub(vec3(0, 1, 0).mul(drop.mul(drop).mul(u.mul(0.5).add(0.12)).mul(len))).add(N3(this.right).mul(pf.x).add(vec3(0, 1, 0).mul(pf.y)).mul(pf.z.mul(sin(t.mul(1.3).add(pf.w.mul(40))).mul(0.05).add(1)).mul(drop.mul(0.6).add(1)).mul(len)));
    const vU = varying(u); const vV = varying(v); const vO = varying(q); const vI = varying(p.z); const vD = varying(drop); const vP = varying(pf); const vW = varying(wide);
    mat.colorNode = Fn(() => {
      const c = vec4(0).toVar(); const kind = floor(vO.y.add(0.5)); const e = abs(vV);
      If(kind.lessThan(0.5), () => {
        // water drawn up into a wall and bending over: deep below, lit through where it is thin, its lines running up it, the back of it and the tip all foam
        const pull = mx_noise_float(vec3(vV.mul(3).add(vI), vU.mul(3.2).sub(t.mul(1.5)), 1)).mul(0.6).add(mx_noise_float(vec3(vV.mul(11), vU.mul(5).sub(t.mul(2.6)), 4)).mul(0.4)); const lines = smoothstep(0.3, 0.46, abs(fract(vV.mul(3.6).add(pull.mul(0.9)).add(vU.mul(1.6))).sub(0.5))).mul(smoothstep(0.1, 0.5, vU));
        const back = vV.mul(this.side).negate(); const f0 = cells(vec2(vV.mul(6), vU.mul(13).sub(t.mul(0.9))) as unknown as V2); const fingers = mx_noise_float(vec3(vU.mul(17).sub(t.mul(1.2)), vI, 8)).mul(0.34); const white = smoothstep(-0.03, 0.05, back.add(vU.mul(0.95)).sub(1.02).add(fingers).add(f0.x.mul(-0.3)).add(0.1)); const specks = smoothstep(0.2, 0.13, f0.x).mul(smoothstep(0.35, 0.7, back.add(vU.mul(0.8)).add(pull.mul(0.4)).sub(0.2)));
        c.assign(vec4(mix(mix(rgb(0.002, 0.03, 0.12), rgb(0.006, 0.21, 0.46), smoothstep(0.0, 0.6, vU.add(pull.mul(0.35)))), rgb(0.03, 0.58, 0.72), smoothstep(0.45, 0.85, vU.add(pull.mul(0.3)))), 1)); c.xyz.assign(mix(c.xyz, rgb(0.2, 0.75, 0.9), lines.mul(0.45))); c.xyz.assign(mix(c.xyz, mix(rgb(0.42, 0.68, 0.84), rgb(1.1, 1.18, 1.18), smoothstep(0.75, 0.2, f0.x).mul(0.7).add(f0.z.mul(0.5)).add(0.15).clamp(0, 1)), max(white, specks)));
        c.w.assign(smoothstep(1, 0.94, e.add(f0.x.mul(0.2).mul(white))));
      }).ElseIf(kind.lessThan(1.5), () => {
        // one tongue of flame: dark at its edge, gold at the heart, its own tongues torn off it
        const w = mx_noise_float(vec3(vV.mul(2.6).add(vI), vU.mul(2.4).sub(t.mul(2.4)), 1)); const n = w.mul(0.5).add(mx_noise_float(vec3(vV.mul(6.5).add(w.mul(1.3)), vU.mul(4.4).sub(t.mul(4.6)), 3)).mul(0.38)).add(mx_noise_float(vec3(vV.mul(17).add(w.mul(2)), vU.mul(9).sub(t.mul(7.5)), 6)).mul(0.2)); const split = smoothstep(0.25, 1, vU).mul(abs(sin(vV.mul(5.2).add(w.mul(1.6)).add(vI)))).mul(0.55); const k = n.add(float(1.18).sub(pow(e, 2.2).mul(1.0)).sub(pow(vU, 2.4).mul(0.55)).sub(split));
        c.assign(vec4(mix(mix(rgb(0.5, 0.025, 0.004), rgb(1.7, 0.27, 0.02), smoothstep(0.12, 0.5, k)), rgb(2.7, 1.45, 0.3), smoothstep(0.55, 1.15, k)), smoothstep(0.14, 0.2, k)));
      }).ElseIf(kind.lessThan(2.5), () => {
        // slabs: broken faces, each with its own flat light, black joints, chipped edges, hairline cracks
        const q0 = vec2(vV.mul(vW).mul(7).add(vI.mul(9)), vU.mul(7)); const s0 = cells(q0.add(mx_noise_float(vec3(q0.mul(2.3), 3)).mul(0.13)) as unknown as V2); const gap = s0.y.sub(s0.x); const joint = smoothstep(0.1, 0.05, gap); const bevel = smoothstep(0.22, 0.13, gap).mul(float(1).sub(joint)); const tone = s0.w; const slant = s0.z.mul(0.5).add(tone.sub(0.5).mul(0.7));
        const grit = mx_noise_float(vec3(q0.mul(6), 5)).mul(0.5).add(mx_noise_float(vec3(q0.mul(2.2), 2)).mul(0.5)); const s1 = cells(q0.mul(2.6).add(4) as unknown as V2); const crack = smoothstep(0.05, 0.02, s1.y.sub(s1.x)).mul(step(0.5, fract(s1.w.mul(5.3)))).mul(0.7);
        c.assign(vec4(mix(rgb(0.115, 0.062, 0.042), rgb(0.66, 0.4, 0.21), slant.add(0.45).clamp(0, 1)).mul(grit.mul(0.45).add(1)).add(rgb(0.55, 0.36, 0.18).mul(bevel.mul(s0.z.mul(0.9).add(0.45).clamp(0, 1)))), 1)); c.xyz.mulAssign(float(1).sub(max(joint, crack).mul(0.93))); c.w.assign(float(1).sub(joint.mul(smoothstep(0.5, 0.85, vU))).mul(step(e.add(tone.mul(0.34)).mul(smoothstep(0, 0.35, vU)), 1.04)));
      }).Else(() => {
        // one round puff of the bank: lit from above like a ball, blue underneath, its edge curdled
        const q0 = vec3(vP.xy.mul(1.5).add(vec2(vP.w.mul(71), vP.w.mul(37))), t.mul(0.3).add(vI)); const curl = mx_noise_float(q0).mul(0.6).add(mx_noise_float(q0.mul(2.6)).mul(0.32)).add(mx_noise_float(q0.mul(6.5)).mul(0.14)); const d = length(vP.xy).add(curl.mul(0.3)); const ball = sqrt(float(1).sub(d.mul(d)).max(0));
        const lit = vP.y.mul(0.48).add(ball.mul(0.34)).add(curl.mul(0.34)).add(vP.w.mul(0.16)).add(0.24); c.assign(vec4(mix(mix(rgb(0.11, 0.25, 0.49), rgb(0.44, 0.65, 0.86), smoothstep(-0.05, 0.3, lit)), rgb(1.0, 1.04, 1.06), smoothstep(0.26, 0.66, lit)), smoothstep(0.86, 0.76, d)));
      });
      const heart = exp(vU.mul(-8)); const gone = mx_noise_float(vec3(vU.mul(5), vV.mul(3), vI)).mul(0.35).add(0.5).sub(vU.mul(0.3)); return vec4(c.xyz.mul(vO.z.mul(-0.32).add(1)).add(rgb(2, 1.8, 1.4).mul(heart.mul(0.22).mul(float(1).sub(step(2.5, kind))))), c.w.mul(smoothstep(0, 0.16, gone.add(0.12).sub(vD.mul(1.15)))));
    })();
    this.mesh = piece('convergence-flower', g, mat, 2);
  }
}

// ---- the blow as a poster ------------------------------------------------------------------------------------------------------------------

/** The picture of the blow: a card over the whole lens in four wedges that meet in the one who is struck, each in bold flat strokes of its own stuff. */
export class Poster {
  readonly mesh: Mesh;
  readonly x = f('ewaConPosX'); readonly y = f('ewaConPosY'); readonly aspect = f('ewaConPosAspect', 1.78); readonly time = f('ewaConPosTime');
  /** how much larger than the picture the card is: the blow shakes the lens hard */
  static readonly OVER = 1.35;
  /** how large the one in the middle stands (picture heights); -1 or 1: on which side the sea is */
  readonly body = f('ewaConPosBody', 0.4); readonly side = f('ewaConPosSide', 1);

  constructor() {
    const mat = crisp(overlay('convergence-poster', false)); mat.depthTest = false; const t = this.time;
    mat.colorNode = Fn(() => {
      const q = vec2(uv().x.sub(0.5).mul(this.aspect).mul(Poster.OVER).sub(this.x).mul(this.side), uv().y.sub(0.5).mul(Poster.OVER).sub(this.y)).toVar(); const r = length(q).max(1e-3).toVar(); const a = atan(q.y, q.x).toVar(); const lr = log(r.add(0.03)).toVar();
      // the borders: brush strokes that widen outwards
      const wob = mx_noise_float(vec3(lr.mul(2.4), 1, 1)).mul(0.1).add(mx_noise_float(vec3(r.mul(21), a.mul(3), 2)).mul(0.018)); const w = a.add(wob).sub(Math.PI / 4).div(Math.PI / 2).add(4).toVar(); const id = floor(w).mod(4).toVar(); const near = abs(fract(w).sub(0.5)).negate().add(0.5).mul(r).mul(Math.PI / 2); const col = vec3(0).toVar();
      const tones = (k: F, dark: V3, mid: V3, lit: V3, x1: number, x2: number): V3 => N3(mix(mix(dark, mid, smoothstep(x1 - 0.012, x1 + 0.012, k)), lit, smoothstep(x2 - 0.012, x2 + 0.012, k)));
      If(id.lessThan(0.5), () => {
        // above: wind, great strokes of white over blue, rushing out of the middle
        const n = mx_noise_float(vec3(a.mul(7), lr.mul(0.9).sub(t), 3)).mul(0.6).add(mx_noise_float(vec3(a.mul(22), lr.mul(1.5).sub(t), 5)).mul(0.3)).add(float(1).sub(abs(mx_noise_float(vec3(q.mul(5), 8))).mul(2)).mul(0.22)); col.assign(tones(N(n), rgb(0.06, 0.3, 0.68), rgb(0.42, 0.72, 0.95), rgb(1.12, 1.16, 1.16), 0.02, 0.24));
      }).ElseIf(id.lessThan(1.5), () => {
        // one side: the sea, wave behind wave, each with its white lip and fingers of foam
        const b = atan(q.y, q.x.negate()); const lift = mx_noise_float(vec3(b.mul(3.2), lr.mul(1.2), 1)).mul(0.9); const g = r.mul(7.5).add(lift).sub(t.mul(0.8)); const c = fract(g); const claw = mx_noise_float(vec3(b.mul(26), floor(g).mul(3.7), 2)).mul(0.5).add(0.5); const foam = smoothstep(0.76, 0.79, c.add(claw.mul(0.2).sub(0.1))); const line = smoothstep(0.05, 0.03, abs(fract(c.mul(4).add(mx_noise_float(vec3(b.mul(9), r.mul(5), 4)).mul(0.5))).sub(0.5)));
        col.assign(mix(mix(rgb(0.006, 0.05, 0.19), rgb(0.015, 0.26, 0.58), c), rgb(0.1, 0.62, 0.86), line.mul(0.75))); col.assign(mix(col, rgb(1.08, 1.16, 1.16), foam));
      }).ElseIf(id.lessThan(2.5), () => {
        // below: rock, split outwards into slabs, a flat light on every face and black in the cracks
        const q0 = vec2(a.mul(2.7), pow(r, 0.55).mul(6.5)); const s0 = cells(q0.add(mx_noise_float(vec3(q.mul(9), 2)).mul(0.1)) as unknown as V2); const cut = smoothstep(0.1, 0.075, s0.y.sub(s0.x)); const shade = step(0.0, s0.z.add(mx_noise_float(vec3(q.mul(24), 3)).mul(0.12)).add(s0.w.sub(0.5).mul(0.3))); const s1 = cells(q0.mul(2.3).add(5) as unknown as V2); const hair = smoothstep(0.05, 0.03, s1.y.sub(s1.x)).mul(step(0.62, fract(s1.w.mul(5.3)))).mul(0.8);
        col.assign(mix(rgb(0.4, 0.17, 0.05), rgb(1.02, 0.6, 0.2), s0.w).mul(shade.mul(0.45).add(0.62)).mul(float(1).sub(max(cut, hair).mul(0.95))));
      }).Else(() => {
        // the other side: fire, long tongues licking away from the middle
        const s0 = mx_noise_float(vec3(a.mul(4), lr.mul(1.1).sub(t), 7)); const n = mx_noise_float(vec3(a.mul(9).add(s0), lr.mul(1.7).sub(t.mul(1.5)), 9)).mul(0.62).add(mx_noise_float(vec3(a.mul(24).add(s0.mul(3)), lr.mul(3).sub(t.mul(2)), 4)).mul(0.33)).sub(r.mul(0.24)).add(0.1); col.assign(tones(N(n), rgb(0.3, 0.012, 0.004), rgb(1.55, 0.24, 0.015), rgb(2.1, 1.15, 0.2), -0.08, 0.16));
      });
      const ink = smoothstep(float(0.006).add(r.mul(0.03)), float(0.002).add(r.mul(0.018)), near.add(mx_noise_float(vec3(r.mul(40), a.mul(8), 1)).mul(0.008).mul(r))); col.assign(mix(col, rgb(1.25, 1.2, 1.1), ink));
      // the light behind the one in the middle: a ragged star
      const star = this.body.mul(mx_noise_float(vec3(cos(a).mul(4.5), sin(a).mul(4.5), 2)).mul(0.34).add(pow(mx_noise_float(vec3(cos(a).mul(13), sin(a).mul(13), 5)).mul(0.5).add(0.5), 3).mul(0.9)).add(0.56)); col.assign(mix(col, rgb(1.5, 1.42, 1.25), smoothstep(star.add(0.012), star.sub(0.012), r)));
      return vec4(col.mul(smoothstep(1.35, 0.5, r).mul(0.35).add(0.65)), 1);
    })();
    this.mesh = piece('convergence-poster', new PlaneGeometry(1, 1), mat, 40);
  }
}
