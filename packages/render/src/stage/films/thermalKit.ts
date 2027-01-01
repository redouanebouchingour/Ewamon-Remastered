/**
 * The set pieces of Thermal Shock (films/thermal.ts): a world cut down the middle by one seam of light, fire on one side of it and ice on the
 * other; the weather of each, the two halves rising over the creature like waves, the helix along the seam, and the steam when they meet.
 * Every piece asks the same question of a point, on which side of the seam it lies (`Seam.of`).
 */
import { BackSide, BufferAttribute, BufferGeometry, CylinderGeometry, PlaneGeometry } from 'three/webgpu';
import type { Mesh, MeshBasicNodeMaterial } from 'three/webgpu';
import {
  Fn, If, abs, atan, attribute, cameraPosition, cos, cross, dot, exp, float, floor, fract, length, max, mix, mx_noise_float, normalize, positionGeometry, positionWorld,
  pow, sin, smoothstep, step, uv, varying, vec2, vec3, vec4,
} from 'three/tsl';
import { N, N3, f, overlay, piece, v3 } from '../cinemaKit.js';
import { rng } from '../signatureKit.js';
import { FILM } from './film.js';
import { TAU, crisp, dishMesh, fbm, hash2, rgb, skyAlpha, skyMesh } from './lensKit.js';
import type { F, V2, V3, V4 } from './lensKit.js';

const flameRamp = (k: F): V3 => N3(mix(mix(rgb(0.05, 0.007, 0.004), rgb(1.25, 0.17, 0.015), smoothstep(0.05, 0.5, k)), rgb(2.7, 1.25, 0.24), smoothstep(0.5, 1, k)));
/** Straight-edged peaks: 0..1. */
const peak = (x: F): F => N(float(1).sub(abs(fract(x).sub(0.5)).mul(2)));

/** Where the world is cut: an upright plane through `at` (x z, world), `to` the unit way to the side of the ice. Shared by every piece. */
export class Seam {
  readonly at = v3('ewaThSeamAt'); readonly to = v3('ewaThSeamTo'); readonly time = f('ewaThTime');
  /** how wide the light in it stands open (m), how bright */
  readonly gap = f('ewaThSeamGap', 0.05); readonly hot = f('ewaThSeamHot', 1);
  /** metres from the seam: below 0 the fire, above it the ice */
  of(p: V3): F { return N(dot(p.sub(N3(this.at)).xz, N3(this.to).xz)); }
  /** its light at `d` metres from it */
  light(d: F, wide = 1): V3 {
    const a = abs(d).div(this.gap.mul(wide).add(0.004));
    return N3(rgb(3.2, 2.6, 1.5).mul(smoothstep(1, 0.35, a)).add(rgb(1.5, 1.05, 0.5).mul(exp(a.mul(-0.5))).mul(0.8)).mul(this.hot));
  }
}

/** The sky: a wall of flame against a polar night. `mist` 1: both gone in steam, warm on one side and cold on the other. */
export class TwoSkies {
  readonly mesh: Mesh; readonly level = f('ewaThSkyLevel'); readonly mist = f('ewaThSkyMist'); readonly flash = f('ewaThSkyFlash'); readonly centre = v3('ewaThSkyCentre'); readonly rage = f('ewaThSkyRage', 1);
  constructor(seam: Seam) {
    const { mesh, mat, dir } = skyMesh('thermal'); const t = seam.time;
    mat.colorNode = Fn(() => {
      const d = dir.toVar(); const y = d.y; const sd = seam.of(N3(d.mul(FILM.skyM).add(N3(this.centre)))).add(mx_noise_float(vec3(y.mul(5), t.mul(0.7), 1)).mul(0.14).mul(seam.gap.mul(6).clamp(0, 1))).toVar(); const col = vec3(0).toVar();
      If(sd.lessThan(0), () => {
        const w = fbm(N3(vec3(d.x.mul(1.8), y.mul(1.5).sub(t.mul(0.55)), d.z.mul(1.8)))); const n = mx_noise_float(vec3(d.x.mul(3.4).add(w), y.mul(2.6).sub(t.mul(1.25)), d.z.mul(3.4).add(w))).mul(0.62).add(mx_noise_float(vec3(d.x.mul(9).add(w.mul(2)), y.mul(6).sub(t.mul(2.3)), d.z.mul(9))).mul(0.3)).add(mx_noise_float(vec3(d.x.mul(24).add(w.mul(4)), y.mul(15).sub(t.mul(4)), d.z.mul(24))).mul(0.14));
        col.assign(flameRamp(N(n.mul(0.85).add(float(0.8).sub(y.max(0).mul(1.02))).mul(this.rage)))); col.addAssign(rgb(0.16, 0.035, 0.01).mul(smoothstep(-0.1, 0.6, w)));
      }).Else(() => {
        const a = atan(d.z, d.x); col.assign(mix(rgb(0.36, 0.66, 0.85), rgb(0.012, 0.045, 0.17), smoothstep(-0.02, 0.5, y)));
        const veil = sin(a.mul(5).add(mx_noise_float(vec3(a.mul(2.2), t.mul(0.16), 3)).mul(3.5))); const aur = exp(abs(y.sub(0.5).sub(veil.mul(0.07))).mul(-7)).mul(pow(mx_noise_float(vec3(a.mul(22), y.mul(1.2), t.mul(0.5))).mul(0.5).add(0.6), 2)); col.addAssign(mix(rgb(0.1, 0.9, 0.8), rgb(0.35, 0.4, 1.3), smoothstep(0.42, 0.7, y)).mul(aur.mul(0.6)));
        const s = a.mul(160); const id = vec2(floor(s), floor(y.mul(26))); col.addAssign(rgb(1, 1.1, 1.3).mul(step(0.978, hash2(id as unknown as V2)).mul(smoothstep(0.3, 0.5, y)).mul(smoothstep(0.35, 0.1, length(vec2(fract(s), fract(y.mul(26))).sub(0.5))))));
        for (const [i, k, h, c] of [[0, 3.2, 0.3, 0.5], [1, 2.3, 0.22, 0.75], [2, 4.1, 0.13, 1]] as const) {
          // glaciers: every peak has a lit flank and a dark one
          const x = a.mul(k).add(i * 0.37); const p1 = peak(N(x)); const p2 = peak(N(x.mul(2.63).add(0.2))); const top = p1.mul(0.62).add(p2.mul(0.38)).mul(h).add(0.005); const flank = step(0.5, fract(x)).mul(0.6).add(step(0.5, fract(x.mul(2.63).add(0.2))).mul(0.4));
          const ice = mix(rgb(0.07, 0.24, 0.46), rgb(0.62, 0.92, 1.08), flank.mul(0.8).add(y.div(h).mul(0.25))).mul(c).add(rgb(0.9, 1.1, 1.2).mul(smoothstep(0.014, 0.0, top.sub(y)).mul(0.6))); col.assign(mix(col, ice, smoothstep(0.003, -0.003, y.sub(top))));
        }
      });
      const puff = fbm(N3(d.mul(2.2).add(vec3(0, t.mul(-0.12), 0)))); const fog = mix(rgb(1.15, 0.42, 0.13), rgb(0.12, 0.42, 0.85), smoothstep(-2.2, 2.2, sd)).mul(puff.mul(0.55).add(0.72)).mul(smoothstep(0.9, 0, y).mul(0.8).add(0.2)).add(rgb(0.75, 0.72, 0.7).mul(exp(abs(sd).mul(-0.9))).mul(smoothstep(0.7, 0, y)));
      col.assign(mix(col.add(seam.light(sd, 1.9)), fog, this.mist)); return vec4(mix(col, rgb(1.45, 1.42, 1.4), this.flash), skyAlpha(this.level));
    })();
    this.mesh = mesh;
  }
}

/** The ground: embers under a black crust, and ice with the cold light going down into it. */
export class TwoGrounds {
  readonly mesh: Mesh; readonly level = f('ewaThGndLevel'); readonly mist = f('ewaThGndMist'); readonly flash = f('ewaThGndFlash'); readonly heat = f('ewaThGndHeat', 1);
  constructor(seam: Seam) {
    const { mesh, mat, p, edge } = dishMesh('thermal'); const t = seam.time;
    mat.colorNode = Fn(() => {
      const sd = seam.of(N3(positionWorld)).add(mx_noise_float(vec3(p.mul(2.2), 1)).mul(0.1)).toVar(); const col = vec3(0).toVar();
      If(sd.lessThan(0), () => {
        const n = mx_noise_float(vec3(p.mul(1.25), t.mul(0.1))).add(mx_noise_float(vec3(p.mul(3.6), 3)).mul(0.4)); const vein = smoothstep(0.16, 0, abs(n)); const beat = mx_noise_float(vec3(p.mul(0.8), t.mul(1.6))).mul(0.3).add(0.8);
        col.assign(rgb(0.03, 0.01, 0.008).add(rgb(0.5, 0.06, 0.008).mul(smoothstep(0.6, 0, abs(n)).mul(0.55))).add(rgb(2.9, 0.75, 0.07).mul(vein.mul(vein).mul(beat))).mul(this.heat));
      }).Else(() => {
        const n = mx_noise_float(vec3(p.mul(0.9), 7)); const c1 = smoothstep(0.022, 0, abs(mx_noise_float(vec3(p.mul(0.95).add(n.mul(0.5)), 2)))); const c2 = smoothstep(0.03, 0, abs(mx_noise_float(vec3(p.mul(2.3).add(n), 5)))).mul(0.5); const frost = smoothstep(0.1, 0.55, fbm(N3(vec3(p.mul(1.7), 9))));
        const rd = normalize(positionWorld.sub(cameraPosition)); const deep = pow(float(1).sub(abs(rd.y)), 3); col.assign(mix(rgb(0.025, 0.14, 0.26), rgb(0.3, 0.58, 0.74), deep).add(rgb(0.5, 0.66, 0.72).mul(frost.mul(0.55))).add(rgb(0.75, 1.0, 1.1).mul(max(c1, c2).mul(0.75))));
      });
      col.addAssign(rgb(0.9, 0.32, 0.05).mul(exp(sd.max(0).mul(-1.4))).mul(step(0, sd)).mul(0.22)); const fog = mix(rgb(0.72, 0.26, 0.09), rgb(0.1, 0.33, 0.62), smoothstep(-1.6, 1.6, sd)).add(rgb(0.4, 0.4, 0.4).mul(exp(abs(sd).mul(-1.2))));
      col.assign(mix(col.add(seam.light(sd)), fog, this.mist.mul(0.9))); return vec4(mix(col, rgb(1.35, 1.32, 1.3), this.flash), this.level.mul(edge).mul(0.985));
    })();
    this.mesh = mesh;
  }
}

/** Embers that rise on the one side, snow that falls on the other: small cards round `mid`. */
export class Weather {
  readonly mesh: Mesh; readonly level = f('ewaThWeaLevel'); readonly mid = v3('ewaThWeaMid'); readonly storm = f('ewaThWeaStorm', 1);
  /** the lens' right and up */
  readonly right = v3('ewaThWeaRight'); readonly up = v3('ewaThWeaUp');
  private static readonly COUNT = 620;
  constructor(seam: Seam) {
    const pos: number[] = []; const sd: number[] = []; const idx: number[] = []; const r = rng(0x7e44);
    for (let i = 0; i < Weather.COUNT; i++) { const s = [r(), r(), r(), r()]; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) { pos.push(x, y, 0); sd.push(...s); } const o = i * 4; idx.push(o, o + 1, o + 2, o, o + 2, o + 3); }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('seed', new BufferAttribute(new Float32Array(sd), 4)); g.setIndex(idx);
    const mat = overlay('thermal-weather', false); const p = N3(positionGeometry); const q = attribute('seed', 'vec4') as unknown as V4; const t = seam.time;
    const home = vec3(q.x.sub(0.5).mul(13), 0, q.y.sub(0.5).mul(13)).add(N3(this.mid)); const cold = step(0, seam.of(N3(home)));
    const pace = q.w.mul(0.8).add(0.6); const y = mix(fract(q.z.add(t.mul(pace).mul(0.3).mul(this.storm))), float(1).sub(fract(q.z.add(t.mul(pace).mul(0.17).mul(this.storm)))), cold);
    const sway = vec3(sin(t.mul(2.2).add(q.z.mul(30))), 0, cos(t.mul(1.8).add(q.w.mul(30)))).mul(mix(float(0.16), float(0.28), cold)); const big = mix(q.w.mul(0.014).add(0.008), q.w.mul(0.02).add(0.011), cold);
    const c0 = home.add(vec3(0, y.mul(6.2), 0)).add(sway); const near = smoothstep(0.5, 1.3, length(c0.sub(cameraPosition)));
    mat.positionNode = c0.add(N3(this.right).mul(p.x).add(N3(this.up).mul(p.y.mul(mix(float(1.9), float(1), cold)))).mul(big).mul(near)); const vC = varying(cold); const vP = varying(p); const vQ = varying(q); const vY = varying(y);
    mat.colorNode = Fn(() => { const r0 = length(vP.xy); const a = smoothstep(1, mix(float(0.25), float(0.1), vC), r0); const wink = sin(t.mul(17).add(vQ.x.mul(60))).mul(0.3).add(0.75); return vec4(mix(mix(rgb(3.4, 1.5, 0.3), rgb(2.2, 0.35, 0.03), vY).mul(wink), rgb(0.95, 1.05, 1.15), vC), a.mul(this.level).mul(smoothstep(0, 0.06, vY)).mul(smoothstep(1, 0.85, vY))); })();
    this.mesh = piece('thermal-weather', g, mat, 9);
  }
}

/** The two halves rising from either side and bending in over the one in the middle. In its own frame: x across the seam (the ice at +x), z along it, metres. */
export class Surge {
  readonly mesh: Mesh; readonly rise = f('ewaThSurRise'); readonly lean = f('ewaThSurLean'); readonly wide = f('ewaThSurWide', 2.4); readonly tall = f('ewaThSurTall', 3); readonly level = f('ewaThSurLevel');
  constructor(seam: Seam) {
    const pos: number[] = []; const idx: number[] = []; const n = 48; const m = 26;
    for (const side of [-1, 1]) for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const o = pos.length / 3; pos.push(side, j / m, (i / n) * 2 - 1); if (i < n && j < m) idx.push(o, o + 1, o + m + 1, o + m + 1, o + 1, o + m + 2); }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx);
    const mat = overlay('thermal-surge', false); mat.depthWrite = true; const p = N3(positionGeometry); const t = seam.time; const cold = step(0, p.x);
    const lump = mix(mx_noise_float(vec3(p.y.mul(2.6).sub(t.mul(1.6)), p.z.mul(4), 2)).mul(0.3), peak(N(p.z.mul(4.3).add(p.y.mul(1.1)))).sub(0.5).mul(0.34).add(peak(N(p.z.mul(9.7).sub(p.y.mul(2)))).mul(0.12)), cold);
    const phi = p.y.mul(mix(float(0.5), float(1.72), this.lean)); const r = this.tall.mul(this.rise); const crest = mix(float(1), mix(mx_noise_float(vec3(p.z.mul(3), t.mul(0.9), 5)).mul(0.25).add(1), peak(N(p.z.mul(3.7).add(0.3))).mul(0.4).add(0.78), cold), p.y);
    const x = this.wide.sub(r.mul(float(1).sub(cos(phi))).mul(0.92)).add(lump.mul(0.75)); const y = sin(phi).mul(r).mul(crest); mat.positionNode = vec3(x.max(0.03).mul(p.x), y, p.z.mul(5.2)); const vP = varying(p);
    mat.colorNode = Fn(() => {
      const z = vP.z; const y0 = vP.y; const out = vec4(0).toVar();
      If(vP.x.lessThan(0), () => {
        const n1 = mx_noise_float(vec3(z.mul(5.5), y0.mul(2.8).sub(t.mul(2.6)), 1)).mul(0.6).add(mx_noise_float(vec3(z.mul(14), y0.mul(6).sub(t.mul(4.4)), 4)).mul(0.3)); const k = n1.add(float(1.02).sub(y0.mul(0.85))); out.assign(vec4(flameRamp(N(k.mul(0.95))), smoothstep(0.12, 0.3, k)));
      }).Else(() => {
        const a = z.mul(4.3).add(y0.mul(1.1)); const b = z.mul(9.7).sub(y0.mul(2)); const flank = step(0.5, fract(a)).mul(0.55).add(step(0.5, fract(b)).mul(0.45)); const rib = max(smoothstep(0.03, 0, abs(fract(a).sub(0.5))), smoothstep(0.05, 0, abs(fract(b).sub(0.5))).mul(0.6)); const tip = smoothstep(0.75, 1, y0);
        out.assign(vec4(mix(rgb(0.045, 0.22, 0.42), rgb(0.42, 0.78, 0.95), flank.mul(0.75).add(y0.mul(0.25))).add(rgb(0.9, 1.15, 1.25).mul(rib.mul(0.6).add(tip.mul(0.8)))), 0.98));
      });
      return vec4(out.xyz, out.w.mul(this.level).mul(smoothstep(1, 0.86, abs(z))));
    })();
    this.mesh = piece('thermal-surge', g, mat, 2);
  }
}

/**
 * Three tongues of flame and three ropes of ice wound round one white line, from `from` to `to`; seen between `tail` and `head` (0..1). The lens
 * passes close to it, so the strands are thin, torn along their edges and streaked along their length, and each runs out to a point of its own.
 */
export class Helix {
  readonly mesh: Mesh; readonly from = v3('ewaThHelFrom'); readonly to = v3('ewaThHelTo'); readonly head = f('ewaThHelHead'); readonly tail = f('ewaThHelTail'); readonly wide = f('ewaThHelWide', 0.4); readonly thick = f('ewaThHelThick', 0.12);
  constructor(seam: Seam) {
    // position = (along 0..1, angle round it, which: 0..2 flame, 3..5 ice, 6 the line)
    const pos: number[] = []; const idx: number[] = []; const n = 170; const m = 12;
    for (let k = 0; k < 7; k++) for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const o = pos.length / 3; pos.push(i / n, (j / m) * Math.PI * 2, k); if (i < n && j < m) idx.push(o, o + 1, o + m + 1, o + m + 1, o + 1, o + m + 2); }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx);
    const mat = crisp(overlay('thermal-helix', false)); mat.depthWrite = true; const p = N3(positionGeometry); const t = seam.time; const dir = normalize(N3(this.to).sub(N3(this.from)).add(vec3(0, 1e-4, 0))); const s = normalize(cross(dir, vec3(0, 1, 0))); const up = cross(s, dir);
    const line = step(5.5, p.z); const cold = step(2.5, p.z).mul(float(1).sub(line)); const mine = p.z.sub(cold.mul(3)).mul(float(1).sub(line)); const rag = float(1).sub(line);
    const head = this.head.sub(mine.mul(mine).mul(0.022).add(mine.mul(0.02)));
    const curve = (u: F): V3 => {
      const sway = mx_noise_float(vec3(u.mul(9).sub(t.mul(4)), p.z.mul(3.7), 1)).mul(rag); const a = u.mul(TAU * 3.6).sub(t.mul(14)).add(cold.mul(Math.PI)).add(mine.sub(1).mul(0.52)).add(sway.mul(0.3));
      const r = this.wide.mul(smoothstep(0, 0.2, u).mul(0.85).add(0.15)).mul(rag).mul(smoothstep(0, 0.16, head.sub(u)).mul(0.8).add(0.2)).mul(mine.sub(1).mul(0.16).add(1).add(sway.mul(0.22)));
      return N3(mix(N3(this.from), N3(this.to), u).add(s.mul(cos(a).mul(r))).add(up.mul(sin(a).mul(r))));
    };
    const u = p.x; const at = curve(u); const d1 = normalize(curve(N(u.add(0.003))).sub(at)); const s1 = normalize(cross(d1, vec3(0.03, 1, 0.02))); const u1 = cross(s1, d1); const out = s1.mul(cos(p.y)).add(u1.mul(sin(p.y)));
    // flame licks outwards in tongues, ice stands off in splinters
    const lick = mx_noise_float(vec3(u.mul(46).sub(t.mul(13)), cos(p.y).mul(1.3).add(p.z), sin(p.y).mul(1.3))).mul(1.5).add(mx_noise_float(vec3(u.mul(110).sub(t.mul(24)), cos(p.y).mul(2).add(p.z), sin(p.y).mul(2))).mul(0.6)).add(1.1).max(0.25); const spike = pow(peak(N(u.mul(58).add(p.y.mul(0.95)).add(p.z.mul(0.37)))), 3).mul(1.5).add(pow(peak(N(u.mul(131).sub(p.y.mul(1.27)))), 4).mul(0.9)).add(0.42);
    const fat = this.thick.mul(mix(mix(lick, spike, cold), float(0.42), line)).mul(mix(float(1).sub(mine.mul(0.22)), float(1), line)).mul(smoothstep(0, 0.2, head.sub(u)).mul(0.96).add(0.04)).mul(smoothstep(0, 0.14, u.sub(this.tail).add(0.01)));
    mat.positionNode = at.add(out.mul(fat)); const vU = varying(u); const vV = varying(p.y); const vK = varying(p.z); const vN = varying(out); const vP = varying(at); const vH = varying(head);
    mat.colorNode = Fn(() => {
      const edge = float(1).sub(abs(dot(normalize(vN), normalize(cameraPosition.sub(vP)))).clamp(0, 1)); const c = vec4(0).toVar(); const k0 = floor(vK.add(0.5)); const cv = cos(vV); const sv = sin(vV); const tip = smoothstep(0.24, 0, vH.sub(vU));
      If(k0.lessThan(2.5), () => {
        // streaks along the strand, torn through where it is thin
        const n = mx_noise_float(vec3(cv.mul(1.7).add(k0.mul(5)), vU.mul(15).sub(t.mul(8)), sv.mul(1.7))).mul(0.45).add(mx_noise_float(vec3(cv.mul(5.5), vU.mul(26).sub(t.mul(14)).add(k0), sv.mul(5.5))).mul(0.4)).add(mx_noise_float(vec3(cv.mul(14), vU.mul(52).sub(t.mul(22)), sv.mul(14))).mul(0.25));
        const k = n.mul(1.2).add(0.6).sub(pow(edge, 2).mul(0.5)).sub(tip.mul(0.12)); c.assign(vec4(flameRamp(N(k.mul(1.08))).mul(1.15).add(rgb(1.5, 0.8, 0.25).mul(smoothstep(0.04, 0, abs(n.sub(0.12))).mul(0.5))), smoothstep(0.2, 0.36, k)));
      }).ElseIf(k0.lessThan(5.5), () => {
        // facets as small as gravel, white threads frozen along it, light in the thin edges
        const q = vec2(vU.mul(74).add(vV.mul(0.95)), vV.mul(1.9).sub(vU.mul(38))); const tone = hash2(floor(q) as unknown as V2); const bevel = max(smoothstep(0.43, 0.5, abs(fract(q.x).sub(0.5))), smoothstep(0.43, 0.5, abs(fract(q.y).sub(0.5))));
        const thread = smoothstep(0.07, 0, abs(mx_noise_float(vec3(cv.mul(5), vU.mul(9).add(k0), sv.mul(5))))); const frost = smoothstep(0.1, 0.5, mx_noise_float(vec3(cv.mul(11), vU.mul(60), sv.mul(11))));
        c.assign(vec4(mix(rgb(0.035, 0.2, 0.46), rgb(0.5, 0.95, 1.2), tone.mul(0.6).add(edge.mul(0.5)).clamp(0, 1)).add(rgb(0.7, 1.0, 1.15).mul(bevel.mul(0.3).add(thread.mul(0.55)).add(frost.mul(0.3)).add(pow(edge, 3).mul(0.9)))), float(1).sub(step(0.9, tone).mul(tip))));
      }).Else(() => { const beat = mx_noise_float(vec3(vU.mul(40).sub(t.mul(30)), 1, 1)).mul(0.3).add(1); c.assign(vec4(rgb(3.4, 2.9, 2.2).mul(beat), 1)); });
      return vec4(c.xyz, c.w.mul(step(vU, vH)).mul(step(this.tail, vU)));
    })();
    this.mesh = piece('thermal-helix', g, mat, 6);
  }
}

/** Round the foe: flames up the one side of it, a breath of frost up the other. A tube on y 0..1, only its far wall: whoever stands in it stays in the picture. */
export class Shock {
  readonly mesh: Mesh; readonly level = f('ewaThShoLevel');
  constructor(seam: Seam) {
    const mat = overlay('thermal-shock', false); mat.side = BackSide; const g = new CylinderGeometry(1, 1, 1, 48, 20, true); g.translate(0, 0.5, 0); const p = N3(positionGeometry); const t = seam.time; const a = atan(p.z, p.x); const y = p.y;
    const swell = mx_noise_float(vec3(cos(a).mul(1.8), y.mul(2.2).sub(t.mul(3)), sin(a).mul(1.8))).mul(0.32).mul(y.add(0.2)).add(float(1.15).sub(y.mul(0.35))); mat.positionNode = vec3(p.x.mul(swell), y, p.z.mul(swell)); const vP = varying(p); const vW = varying(N3(positionWorld));
    mat.colorNode = Fn(() => {
      const c = normalize(vP.xz.add(1e-4)); const sd = seam.of(N3(vW)); const n = mx_noise_float(vec3(c.x.mul(2.6), vP.y.mul(2.6).sub(t.mul(3.4)), c.y.mul(2.6))).mul(0.6).add(mx_noise_float(vec3(c.x.mul(7), vP.y.mul(6).sub(t.mul(5.6)), c.y.mul(7))).mul(0.34)); const k = n.add(float(0.95).sub(vP.y.mul(1.35))).sub(float(1).sub(this.level).mul(1.4));
      const hot = vec4(flameRamp(N(k.mul(1.05))), smoothstep(0.05, 0.26, k)); const ice = vec4(rgb(0.72, 0.98, 1.12), smoothstep(0.1, 0.95, k).mul(0.6)); return mix(hot, ice, smoothstep(-0.06, 0.06, sd));
    })();
    this.mesh = piece('thermal-shock', g, mat, 7);
  }
}

/** Steam: soft heaps of white that swell out of `at` and hang, lit warm from the one side and cold from the other. */
export class Steam {
  readonly mesh: Mesh; readonly mat: MeshBasicNodeMaterial; readonly grow = f('ewaThSteGrow'); readonly level = f('ewaThSteLevel'); readonly at = v3('ewaThSteAt'); readonly wide = f('ewaThSteWide', 3); readonly high = f('ewaThSteHigh', 2.4); readonly size = f('ewaThSteSize', 1); readonly right = v3('ewaThSteRight'); readonly up = v3('ewaThSteUp');
  /** nothing of it between the lens and this far (m) */
  readonly clear = f('ewaThSteClear', 1);
  private static readonly COUNT = 54;
  constructor(seam: Seam) {
    const pos: number[] = []; const sd: number[] = []; const idx: number[] = []; const r = rng(0x57ea);
    for (let i = 0; i < Steam.COUNT; i++) { const s = [r(), r(), r(), r()]; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) { pos.push(x, y, 0); sd.push(...s); } const o = i * 4; idx.push(o, o + 1, o + 2, o, o + 2, o + 3); }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('seed', new BufferAttribute(new Float32Array(sd), 4)); g.setIndex(idx);
    const mat = this.mat = overlay('thermal-steam', false); const p = N3(positionGeometry); const q = attribute('seed', 'vec4') as unknown as V4; const t = seam.time; const a = q.x.mul(TAU); const rr = pow(q.y, 0.55).mul(this.wide).mul(this.grow);
    const c0 = N3(this.at).add(vec3(cos(a).mul(rr), q.z.mul(q.z).mul(this.high).mul(this.grow).add(0.12).add(t.mul(0.12).mul(q.w)), sin(a).mul(rr))); const big = this.size.mul(q.w.mul(0.75).add(0.55)).mul(this.grow.mul(0.75).add(0.25)); const turn = q.w.mul(TAU).add(t.mul(q.x.sub(0.5)).mul(0.5));
    const cx = p.x.mul(cos(turn)).sub(p.y.mul(sin(turn))); const cy = p.x.mul(sin(turn)).add(p.y.mul(cos(turn))); mat.positionNode = c0.add(N3(this.right).mul(cx).add(N3(this.up).mul(cy)).mul(big)); const vC = varying(c0); const vQ = varying(q); const vXY = varying(vec2(cx, cy)); const vF = varying(length(c0.sub(cameraPosition)));
    mat.colorNode = Fn(() => {
      const u0 = uv0(p); const r0 = length(u0); const n = fbm(N3(vec3(u0.mul(1.5).add(vQ.xy.mul(20)), t.mul(0.35)))); const body = smoothstep(1, 0.2, r0.add(n.mul(0.42))); const light = vXY.y.mul(0.5).add(0.5).add(n.mul(0.3)).clamp(0, 1); const sd = seam.of(N3(vC)).add(vXY.x.mul(0.4));
      const tint = mix(rgb(1.25, 0.5, 0.17), rgb(0.2, 0.52, 0.98), smoothstep(-1.1, 1.1, sd)); return vec4(mix(tint.mul(0.42), mix(rgb(1.12, 1.1, 1.08), tint, 0.3), light), body.mul(this.level).mul(0.62).mul(smoothstep(this.clear.mul(0.55), this.clear, vF)).clamp(0, 1));
    })();
    this.mesh = piece('thermal-steam', g, mat, 8);
  }
}
/** A card's own place, -1..1, carried to the fragment. */
const uv0 = (p: V3): V2 => varying(p.xy) as unknown as V2;
/** A card over the lens: one upright line of light over the whole picture, `x` picture heights from the middle. */
export class Line {
  readonly mesh: Mesh; readonly x = f('ewaThLineX'); readonly wide = f('ewaThLineWide'); readonly level = f('ewaThLineLevel'); readonly aspect = f('ewaThLineAspect', 1.78);
  constructor() {
    const mat = crisp(overlay('thermal-line', false)); mat.depthTest = false; mat.colorNode = Fn(() => { const d = abs(uv().x.sub(0.5).mul(this.aspect).sub(this.x)); const core = smoothstep(this.wide, this.wide.mul(0.3), d); const halo = exp(d.mul(-30)).mul(0.22); const a = max(core, halo).mul(this.level); return vec4(mix(rgb(1.9, 1.35, 0.7), rgb(3.4, 3.1, 2.5), core), a.clamp(0, 1)); })();
    this.mesh = piece('thermal-line', new PlaneGeometry(1, 1), mat, 40);
  }
}
