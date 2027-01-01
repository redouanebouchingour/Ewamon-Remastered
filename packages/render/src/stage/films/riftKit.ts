/**
 * The set pieces of Rift Collapse (films/rift.ts): a world that is only a painted pane, and what is behind it. The pane is a dome of glass
 * splinters round the arena, white as an empty page while it is whole; each splinter that comes loose is a window on another place. The same places
 * show in the splinters that hang in the air, in the floor and in the rift itself, and a card over the lens breaks the picture one is looking at.
 */
import type { Mesh} from 'three/webgpu';
import { BackSide, BufferAttribute, BufferGeometry, IcosahedronGeometry, PlaneGeometry, Vector3 } from 'three/webgpu';
import {
  Fn, If, abs, atan, attribute, cameraPosition, cos, dot, exp, float, floor, fract, length, max, min, mix, mx_noise_float, normalize, positionGeometry,
  pow, screenUV, sin, smoothstep, step, uv, varying, vec2, vec3, vec4, viewportSharedTexture,
} from 'three/tsl';
import { N, N3, f, overlay, piece, spun, v3 } from '../cinemaKit.js';
import { rng } from '../signatureKit.js';
import { TAU, crisp, dishMesh, fbm, hash1, hash2, lensRay, rgb, skyAlpha, starLayer } from './lensKit.js';
import type { F, V2, V3, V4 } from './lensKit.js';

/** The empty page: what the world is made of before anything is drawn on it. */
export const pageAt = (d: V3, time: F): V3 => N3(mix(rgb(0.5, 0.45, 0.74), rgb(0.23, 0.18, 0.47), smoothstep(0.02, 0.85, d.y)).add(rgb(0.16, 0.12, 0.13).mul(exp(abs(d.y).mul(-7)))).add(mx_noise_float(vec3(d.x.mul(2.2), d.y.mul(7), d.z.mul(2.2).add(time.mul(0.1)))).mul(0.05)));

/** Another place, seen in direction `d0`: `own` (0..1) says which, and where one stands in it. 0 a world of lines, a field of stars, a cyan sea, and where nothing is, snow. */
export function placeAt(d0: V3, own: F, time: F): V3 {
  return N3(Fn(() => {
    const t1 = fract(own.mul(17.31)).mul(TAU); const c = cos(t1); const s = sin(t1);
    const d = normalize(vec3(d0.x.mul(c).sub(d0.z.mul(s)), d0.y.add(fract(own.mul(5.7)).sub(0.5).mul(0.35)), d0.x.mul(s).add(d0.z.mul(c)))).toVar();
    const out = vec3(0).toVar(); const kind = fract(own.mul(3.97));
    If(kind.lessThan(0.33), () => {
      // lines to the horizon under a cyan sun
      const g = d.xz.div(max(d.y.negate(), 0.02)).mul(0.8).add(vec2(0, time.mul(1.4))); const e = abs(fract(g).sub(0.5)); const w = float(0.035).div(max(d.y.negate(), 0.05)).clamp(0.02, 0.3);
      const line = max(smoothstep(float(0.5).sub(w), 0.5, e.x), smoothstep(float(0.5).sub(w), 0.5, e.y)).mul(step(d.y, -0.01)).mul(smoothstep(0, -0.12, d.y));
      const sun = smoothstep(0.33, 0.31, length(vec2(d.x, d.y.sub(0.16)))).mul(step(0, d.z)).mul(step(0.4, fract(d.y.mul(26)).add(smoothstep(0, 0.4, d.y))));
      out.assign(mix(rgb(0.05, 0.015, 0.13), rgb(0.2, 0.03, 0.34), exp(abs(d.y).mul(-6))).add(rgb(0.1, 1.7, 2.1).mul(line)).add(rgb(0.25, 1.5, 1.7).mul(sun)).add(rgb(0.15, 0.9, 1.3).mul(exp(abs(d.y).mul(-40)))));
    }).ElseIf(kind.lessThan(0.63), () => {
      const a = starLayer(N3(d), 11, 0.7, 0.085); const b = starLayer(N3(d), 26, 0.7, 0.11); const n = fbm(N3(d.mul(2.4)));
      out.assign(rgb(0.012, 0.004, 0.035).add(mix(rgb(0.45, 0.04, 0.6), rgb(0.04, 0.2, 0.7), smoothstep(-0.3, 0.4, n)).mul(smoothstep(-0.15, 0.7, n.add(mx_noise_float(d.mul(7)).mul(0.25))).mul(0.95))).add(rgb(1.5, 1.4, 1.8).mul(a.x.mul(1.6).add(b.x.mul(0.8)))));
    }).ElseIf(kind.lessThan(0.93), () => {
      // a sea, a low white sun and its road on the water
      const far = float(1).div(max(d.y.negate(), 0.03)); const wave = mx_noise_float(vec3(d.x.mul(far).mul(2.4), d.z.mul(far).mul(2.4).add(time.mul(1.2)), time.mul(0.7)));
      const glit = smoothstep(0.18, 0.5, wave.add(exp(abs(d.x).mul(-5)).mul(0.36))); const water = mix(rgb(0.0, 0.1, 0.17), rgb(0.02, 0.42, 0.5), wave.mul(0.5).add(0.5)).add(rgb(1.1, 1.7, 1.6).mul(glit.mul(exp(abs(d.x).mul(-3.2)))));
      const r = length(vec2(d.x, d.y.sub(0.12))); const air = mix(rgb(0.35, 0.95, 0.95), rgb(0.02, 0.24, 0.42), smoothstep(0, 0.6, d.y)).add(rgb(1.6, 1.6, 1.4).mul(smoothstep(0.115, 0.1, r).add(exp(r.mul(-7)).mul(0.5)).mul(step(0, d.z))));
      out.assign(mix(water, air, smoothstep(-0.008, 0.008, d.y)));
    }).Else(() => {
      const tick = floor(time.mul(22)); const snow = hash2(vec2(floor(atan(d.z, d.x).mul(70)).add(tick.mul(7.1)), floor(d.y.mul(120)).add(tick.mul(3.3))) as unknown as V2);
      const bar = smoothstep(0.35, 0, abs(fract(d.y.mul(1.3).add(time.mul(0.9))).sub(0.5))).mul(0.5).add(0.5);
      out.assign(mix(rgb(0.03, 0.01, 0.07), rgb(0.42, 0.5, 0.85), snow.mul(snow)).mul(bar));
    });
    return out;
  })());
}

// ---- the dome --------------------------------------------------------------------------------------------------------------------------

/**
 * The pane itself, one splinter per face of a shaken ball, a dark ball behind them. `broken` 0 whole ... 1 every splinter hangs loose; the cracks run
 * out from `from`. The splinters by `keep` stay out of place as long as `kept` says.
 */
export class Dome {
  readonly mesh: Mesh;
  readonly level = f('ewaRiftDomeLevel'); readonly time = f('ewaRiftDomeTime'); readonly broken = f('ewaRiftDomeBroken'); readonly from = v3('ewaRiftDomeFrom');
  /** 0..1: the loose ones are on their way inwards (to `to`, in sky radii from the middle) */
  readonly suck = f('ewaRiftDomeSuck'); readonly to = v3('ewaRiftDomeTo');
  readonly keep = v3('ewaRiftDomeKeep'); readonly kept = f('ewaRiftDomeKept');
  /** how bright the places are (1) */
  readonly glow = f('ewaRiftDomeGlow', 1);
  /** 0..1: the light in the cracks; the whole page flares white */
  readonly flare = f('ewaRiftDomeFlare');

  constructor() {
    const mat = crisp(overlay('rift-dome', false)); mat.side = BackSide;
    const p = N3(positionGeometry); const c = attribute('centre', 'vec3') as unknown as V3; const sd = attribute('seed', 'vec4') as unknown as V4; const b = attribute('bary', 'vec3') as unknown as V3;
    const own = N(step(0.5, sd.w)); const out = N3(normalize(c.add(vec3(0, 1e-4, 0))));
    const near = smoothstep(0.968, 0.984, dot(out, N3(this.keep))).mul(this.kept);
    const order = float(1).sub(dot(out, N3(this.from))).mul(0.5).mul(0.72).add(sd.x.mul(0.22));
    const crack = max(smoothstep(0, 0.05, this.broken.mul(1.25).sub(order)), near); const loose = max(smoothstep(0.06, 0.3, this.broken.mul(1.25).sub(order)), near).toVar();
    const axis = N3(normalize(vec3(sd.x.sub(0.5), sd.y.sub(0.5), sd.z.sub(0.5)).add(vec3(0.02, 0.01, 0))));
    const float01 = sin(this.time.mul(sd.y.mul(0.8).add(0.5)).add(sd.z.mul(TAU))); const go = smoothstep(sd.x.mul(0.55), sd.x.mul(0.55).add(0.45), this.suck).mul(loose);
    const turned = spun(N3(p.sub(c)), axis, N(loose.mul(float(1).sub(near.mul(0.75))).mul(sd.y.mul(0.5).add(0.18).add(float01.mul(0.06))).add(go.mul(5))));
    const place = mix(c.mul(float(1).sub(loose.mul(sd.z.mul(0.13).add(0.02)))), N3(this.to), go);
    mat.positionNode = mix(p, place.add(turned.mul(float(1).sub(loose.mul(0.12))).mul(float(1).sub(go))), own);
    const vB = varying(b); const vO = varying(own); const vS = varying(sd); const vC = varying(crack); const vL = varying(loose); const vP = varying(p);
    mat.colorNode = Fn(() => {
      const rd = lensRay(); const edge = min(min(vB.x, vB.y), vB.z);
      const page = pageAt(N3(normalize(vP)), this.time);
      const there = placeAt(rd, N(vS.x.mul(0.77).add(vS.y.mul(0.13))), this.time);
      const sheen = pow(mx_noise_float(vec3(vP.x.mul(3).add(vP.y.mul(9)), vS.x.mul(9), 1)).mul(0.5).add(0.5), 4).mul(0.5);
      const glass = there.mul(0.92).add(rgb(0.5, 0.5, 0.75).mul(sheen)).mul(this.glow).add(rgb(0.5, 1.15, 1.5).mul(smoothstep(0.022, 0.008, edge).mul(0.85)));
      const line = smoothstep(float(0.017).mul(vC), 0, edge).mul(step(0.01, vC));
      const whole = mix(page, rgb(0.05, 0.0, 0.12).add(rgb(0.5, 2.2, 2.6).mul(this.flare)), line);
      const behind = rgb(0.006, 0.002, 0.018).add(rgb(0.16, 0.05, 0.3).mul(exp(abs(rd.y).mul(-5)).mul(0.5)));
      const col = mix(behind, mix(whole, glass, smoothstep(0.25, 0.7, vL)), vO);
      return vec4(col.add(rgb(0.8, 0.8, 1).mul(this.flare.mul(0.15))), skyAlpha(this.level));
    })();
    this.mesh = piece('rift-dome', Dome.geometry(), mat, -5);
  }

  private static geometry(): BufferGeometry {
    const pos: number[] = []; const cen: number[] = []; const sd: number[] = []; const bar: number[] = []; const r = rng(0x21f7);
    const back = new IcosahedronGeometry(1, 2); const B = back.getAttribute('position');
    for (let i = 0; i < B.count; i++) { pos.push(B.getX(i), B.getY(i), B.getZ(i)); cen.push(0, 1, 0); sd.push(0, 0, 0, 0); bar.push(1, 1, 1); }
    back.dispose();
    const ico = new IcosahedronGeometry(0.985, 3); const P = ico.getAttribute('position'); const jit = new Map<string, Vector3>();
    const at = (i: number): Vector3 => {
      const v = new Vector3().fromBufferAttribute(P, i); const k = `${v.x.toFixed(3)},${v.y.toFixed(3)},${v.z.toFixed(3)}`; let w = jit.get(k);
      if (w === undefined) { const l = v.length(); w = v.clone().add(new Vector3(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(0.27)).normalize().multiplyScalar(l); jit.set(k, w); }
      return w;
    };
    for (let t = 0; t < P.count; t += 3) {
      const v = [at(t), at(t + 1), at(t + 2)]; const c = v[0]!.clone().add(v[1]!).add(v[2]!).divideScalar(3); const s = [r(), r(), r(), 1];
      v.forEach((q, i) => { pos.push(q.x, q.y, q.z); cen.push(c.x, c.y, c.z); sd.push(...s); bar.push(i === 0 ? 1 : 0, i === 1 ? 1 : 0, i === 2 ? 1 : 0); });
    }
    ico.dispose();
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('centre', new BufferAttribute(new Float32Array(cen), 3));
    g.setAttribute('seed', new BufferAttribute(new Float32Array(sd), 4)); g.setAttribute('bary', new BufferAttribute(new Float32Array(bar), 3));
    return g;
  }
}

// ---- splinters in the air ----------------------------------------------------------------------------------------------------------------

/** Panes of glass hanging round `centre` (within `wide` m, up to `high` m), each a window on a place of its own; `suck` draws them edge first into the upright line through `to`. */
export class Splinters {
  readonly mesh: Mesh;
  readonly time = f('ewaRiftSplTime'); readonly out = f('ewaRiftSplOut'); readonly suck = f('ewaRiftSplSuck');
  readonly centre = v3('ewaRiftSplCentre'); readonly to = v3('ewaRiftSplTo'); readonly wide = f('ewaRiftSplWide', 2); readonly high = f('ewaRiftSplHigh', 3); readonly size = f('ewaRiftSplSize', 0.4);
  private static readonly COUNT = 64;

  constructor() {
    const pos: number[] = []; const sd: number[] = []; const rim: number[] = []; const r = rng(0x77a1);
    for (let i = 0; i < Splinters.COUNT; i++) {
      const s = [r(), r(), r(), r()]; const n = 3 + Math.floor(r() * 3); const ring = Array.from({ length: n }, (_, j) => { const a = ((j + r() * 0.6) / n) * Math.PI * 2; const q = 0.45 + r() * 0.6; return [Math.cos(a) * q * 0.6, Math.sin(a) * q, 0] as const; });
      for (let j = 0; j < n; j++) { const a = ring[j]!; const b = ring[(j + 1) % n]!; pos.push(0, 0, 0, ...a, ...b); rim.push(0, 1, 1); for (let k = 0; k < 3; k++) sd.push(...s); }
    }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('seed', new BufferAttribute(new Float32Array(sd), 4)); g.setAttribute('rim', new BufferAttribute(new Float32Array(rim), 1));
    const mat = crisp(overlay('rift-splinters', false)); mat.depthWrite = true;
    const p = N3(positionGeometry); const q = attribute('seed', 'vec4') as unknown as V4; const e = attribute('rim', 'float') as unknown as F;
    const a = q.x.mul(TAU).add(this.time.mul(q.y.mul(0.25).add(0.08))); const rr = this.wide.mul(pow(q.y, 0.6).mul(0.85).add(0.3));
    const home = N3(this.centre).add(vec3(cos(a).mul(rr), q.z.mul(this.high).add(0.15).add(sin(this.time.mul(0.8).add(q.w.mul(TAU))).mul(0.06)), sin(a).mul(rr)));
    const go = smoothstep(q.w.mul(0.5), q.w.mul(0.5).add(0.5), this.suck); const goal = vec3(N3(this.to).x, mix(home.y, N3(this.to).y, 0.6), N3(this.to).z);
    const born = smoothstep(q.z.mul(0.5), q.z.mul(0.5).add(0.5), this.out); const big = this.size.mul(q.w.mul(q.w).mul(1.5).add(0.35)).mul(born).mul(float(1).sub(go.mul(0.85)));
    const t1 = N(this.time.mul(q.x.mul(0.9).add(0.3)).add(q.y.mul(9)).add(go.mul(7)));
    const shape = spun(spun(N3(p.mul(big)), N3(vec3(0, 1, 0)), t1), N3(normalize(vec3(q.x.sub(0.5), 0.2, q.z.sub(0.5)))), N(q.w.mul(1.2).add(t1.mul(0.35))));
    mat.positionNode = mix(home.sub(vec3(0, float(1).sub(born).mul(0.5), 0)), goal, go.mul(go)).add(shape.mul(smoothstep(1.5, 2.9, length(home.sub(cameraPosition)))));
    const vE = varying(e); const vS = varying(q); const vQ = varying(p); const vI = varying(go);
    mat.colorNode = Fn(() => {
      const there = placeAt(lensRay(), N(vS.x.mul(0.61).add(vS.w.mul(0.31))), this.time);
      const sheen = smoothstep(0.1, 0, abs(fract(vQ.x.add(vQ.y.mul(0.6)).mul(1.1).add(vS.y)).sub(0.5))).mul(0.18);
      const line = smoothstep(0.945, 0.975, vE);
      // the glass itself: a ground edge, hairline cracks run in from it, scratches, a breath of violet and cyan where it is thick
      const own = vec3(vQ.xy.mul(3.1), vS.x.mul(40)); const hair = smoothstep(0.018, 0.002, abs(mx_noise_float(own))).mul(smoothstep(0.35, 0.9, vE)); const scratch = pow(mx_noise_float(vec3(vQ.x.mul(3).add(vQ.y.mul(2)), vQ.y.mul(60).sub(vQ.x.mul(40)), vS.y.mul(9))).mul(0.5).add(0.5), 6).mul(0.5);
      const ground = smoothstep(0.84, 0.95, vE).mul(mx_noise_float(vec3(vQ.xy.mul(26), vS.z.mul(7))).mul(0.35).add(0.5)); const split = mix(rgb(0.75, 0.2, 1.5), rgb(0.1, 0.9, 1.2), step(0, vQ.x.add(vQ.y.mul(0.4))));
      const glass = there.mul(ground.mul(-0.35).add(1)).add(rgb(0.7, 0.8, 1).mul(sheen.add(scratch))).add(split.mul(ground.mul(0.5))).add(rgb(0.7, 1.5, 1.8).mul(hair.mul(0.8)));
      return vec4(glass.add(rgb(0.9, 1.9, 2.3).mul(line.mul(vI.mul(1.4).add(0.75)))), 1);
    })();
    this.mesh = piece('rift-splinters', g, mat, 1);
  }
}

// ---- the floor -------------------------------------------------------------------------------------------------------------------------------

/** The page goes on underfoot, and breaks there too: plates with light in their joints; a loose one is a hole into a place. */
export class Page {
  readonly mesh: Mesh;
  readonly level = f('ewaRiftFloorLevel'); readonly time = f('ewaRiftFloorTime');
  /** two places the cracks run out from (x z from the middle), how far (m) */
  readonly a = v3('ewaRiftFloorA'); readonly ra = f('ewaRiftFloorRa'); readonly b = v3('ewaRiftFloorB'); readonly rb = f('ewaRiftFloorRb');
  /** 0..1: how many of the plates inside the cracks are gone; the light in the joints */
  readonly gone = f('ewaRiftFloorGone'); readonly hot = f('ewaRiftFloorHot');

  constructor() {
    const { mesh, mat, p, edge } = dishMesh('rift');
    mat.colorNode = Fn(() => {
      const q = p.mul(1.15); const cell = floor(q); const fr = fract(q); const d1 = float(9).toVar(); const d2 = float(9).toVar(); const own = float(0).toVar();
      for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) {
        const id = cell.add(vec2(x, y)); const h = hash2(id as unknown as V2); const o = vec2(x, y).add(vec2(h, fract(h.mul(31.7)))).sub(fr); const l = abs(o.x).mul(0.45).add(length(o).mul(0.7)).toVar();
        If(l.lessThan(d1), () => { d2.assign(d1); d1.assign(l); own.assign(h); }).ElseIf(l.lessThan(d2), () => { d2.assign(l); });
      }
      const w = mx_noise_float(vec3(p.mul(1.3), 2)).mul(0.5);
      const na = length(p.sub(N3(this.a).xz)).add(w); const nb = length(p.sub(N3(this.b).xz)).add(w);
      const inside = max(smoothstep(this.ra, this.ra.sub(0.4), na), smoothstep(this.rb, this.rb.sub(0.4), nb));
      const joint = smoothstep(0.045, 0.012, d2.sub(d1)).mul(inside);
      const rd = lensRay(); const d = N3(normalize(vec3(p.x, -0.6, p.y)));
      const page = pageAt(N3(vec3(d.x, 0.03, d.z)), this.time).mul(0.82).sub(rgb(0.1, 0.1, 0.08).mul(smoothstep(4, 0, length(p))));
      const hole = step(fract(own.mul(7.77)), this.gone).mul(inside).mul(smoothstep(0.03, 0.07, d2.sub(d1)));
      const col = mix(page, placeAt(rd, own, this.time).mul(0.85), hole);
      const ink = mix(col, rgb(0.05, 0.0, 0.12), joint.mul(0.9)).add(rgb(0.5, 1.9, 2.5).mul(joint.mul(this.hot))).add(rgb(0.6, 0.2, 1.3).mul(exp(nb.mul(-1.1)).mul(this.hot).mul(0.5)));
      return vec4(ink, this.level.mul(edge));
    })();
    this.mesh = mesh;
  }
}

// ---- the rift --------------------------------------------------------------------------------------------------------------------------------

/** An upright wound in the air on a card that faces the lens: inside it deep night and falling light, violet and cyan along its torn lips. Unit: half width 1, height 0..1. */
export class Wound {
  readonly mesh: Mesh;
  readonly open = f('ewaRiftWoundOpen'); readonly level = f('ewaRiftWoundLevel'); readonly time = f('ewaRiftWoundTime');
  /** the card's width over its height */
  readonly shape = f('ewaRiftWoundShape', 0.6);

  constructor() {
    const mat = crisp(overlay('rift-wound', false));
    mat.colorNode = Fn(() => {
      const x = uv().x.sub(0.5).mul(2); const y = uv().y;
      const jag = tooth(N(y.mul(5.3))).mul(0.16).add(tooth(N(y.mul(13.1).add(0.37))).mul(0.07)).add(mx_noise_float(vec3(y.mul(9), this.time.mul(1.6), 2)).mul(0.03).add(tooth(N(y.mul(41.3).add(0.11))).mul(0.028)).add(tooth(N(y.mul(97).add(0.3))).mul(0.012)));
      const lean = tooth(N(y.mul(2.3).add(0.2))).mul(0.13);
      const belly = pow(sin(y.mul(Math.PI).clamp(0, Math.PI)), 0.55); const w = belly.mul(0.55).mul(this.open).mul(jag.mul(1.3).add(1)).add(belly.mul(0.008));
      const off = abs(x.sub(lean.mul(belly)).add(jag.mul(0.25))).sub(w);
      const inside = smoothstep(0.006, -0.006, off); const rd = lensRay();
      const a = starLayer(rd, 15, 0.7, 0.07); const b = starLayer(rd, 33, 0.7, 0.11); const fallIn = mx_noise_float(vec3(off.mul(7).add(this.time.mul(3)), y.mul(3), this.time.mul(0.8)));
      const deep = rgb(0.006, 0.001, 0.02).add(rgb(0.35, 0.06, 0.8).mul(smoothstep(-0.35, 0, off).mul(fallIn.mul(0.6).add(0.6)))).add(rgb(0.03, 0.25, 0.45).mul(smoothstep(0.1, 0.7, fbm(N3(rd.mul(3))))).mul(0.7)).add(rgb(1.7, 1.6, 2.2).mul(a.x.add(b.x.mul(0.6))));
      // threads torn across the lips, drawn inwards
      const fray = pow(mx_noise_float(vec3(y.mul(46), off.mul(5).add(this.time.mul(2.2)), 3)).mul(0.5).add(0.5), 4).mul(exp(abs(off).mul(-11))).mul(belly).mul(1.3);
      const lip = exp(abs(off).mul(-60)).add(fray); const halo = exp(max(off, 0).mul(-9)).mul(0.55).mul(belly);
      const col = mix(rgb(0.75, 0.16, 1.9), deep, inside).add(mix(rgb(1.6, 0.5, 3.0), rgb(0.5, 2.7, 3.3), step(0, x)).mul(lip));
      return vec4(col, max(inside, max(lip, halo)).mul(this.level).mul(smoothstep(0, 0.02, y)).clamp(0, 1));
    })();
    this.mesh = piece('rift-wound', new PlaneGeometry(1, 1, 1, 1).translate(0, 0.5, 0), mat, 2);
  }
}
/** A saw: -0.5..0.5, straight lines and sharp turns. */
const tooth = (x: F): F => N(abs(fract(x).sub(0.5)).mul(2).sub(0.5));

// ---- the lens --------------------------------------------------------------------------------------------------------------------------------

/**
 * The picture itself, broken. Everything here moves pieces of what has been drawn (the frame as it stands), so what cracks is the shot.
 * `split` a crack across it, its halves shifted; `slit` only a torn upright gap is left to look through; `web` splinters round a blow; `seam` one white line.
 */
export class Lens {
  readonly mesh: Mesh;
  readonly aspect = f('ewaRiftLensAspect', 1.78); readonly time = f('ewaRiftLensTime');
  readonly ran = f('ewaRiftLensRan'); readonly split = f('ewaRiftLensSplit');
  readonly slitOn = f('ewaRiftLensSlitOn'); readonly slit = f('ewaRiftLensSlit');
  readonly web = f('ewaRiftLensWeb'); readonly webLine = f('ewaRiftLensWebLine'); readonly fx = f('ewaRiftLensX'); readonly fy = f('ewaRiftLensY');
  readonly seam = f('ewaRiftLensSeam'); readonly white = f('ewaRiftLensWhite');

  constructor() {
    const mat = crisp(overlay('rift-lens', false)); mat.depthTest = false;
    const shot = (o: V2): V3 => N3((viewportSharedTexture(screenUV.add(vec2(o.x.div(this.aspect), o.y.negate())).abs().oneMinus().abs().oneMinus().clamp(0.001, 0.999)) as unknown as V4).xyz);
    mat.colorNode = Fn(() => {
      const q = vec2(uv().x.sub(0.5).mul(this.aspect), uv().y.sub(0.5)).toVar(); const move = vec2(0).toVar(); const line = float(0).toVar(); const ink = float(0).toVar();
      // the crack that runs across
      const cy = q.y.sub(q.x.mul(0.33)).sub(tooth(N(q.x.mul(1.7).add(0.3))).mul(0.13)).sub(tooth(N(q.x.mul(5.9))).mul(0.035)); const got = smoothstep(this.ran.mul(2.2).sub(1.1), this.ran.mul(2.2).sub(1.16), q.x);
      const side = step(0, cy).mul(2).sub(1); 
      move.addAssign(vec2(0.95, 0.32).mul(side.mul(this.split).mul(got).mul(0.055)));
      line.addAssign(smoothstep(0.0045, 0.001, abs(cy)).mul(got).mul(step(0.001, this.ran))); ink.addAssign(smoothstep(0.016, 0.005, abs(cy.add(0.007))).mul(got).mul(step(0.001, this.ran)));
      const fork = q.y.add(q.x.mul(0.9)).sub(0.12).sub(tooth(N(q.y.mul(4.1))).mul(0.06)); line.addAssign(smoothstep(0.003, 0.0006, abs(fork)).mul(step(0, cy)).mul(got).mul(step(0.001, this.ran)).mul(0.7));
      // the splinters round a blow
      const p = q.sub(vec2(this.fx, this.fy)); const r = length(p).max(1e-3); const a = atan(p.y, p.x).div(TAU).add(0.5).mul(11).add(tooth(N(r.mul(3.1))).mul(0.5)); const ia = floor(a);
      const flat = r.mul(cos(fract(a).sub(0.5).mul(TAU / 11))); const ring = pow(flat, 0.55).mul(4.2).add(hash1(N(ia.add(3))).mul(0.9)); const ir = floor(ring); const own = hash2(vec2(ia, ir) as unknown as V2); const own2 = fract(own.mul(37.7));
      const webOn = step(0.001, this.web.add(this.webLine)); const put = this.web.mul(smoothstep(0, 0.35, this.web.mul(1.5).sub(own.mul(0.5)).add(0.02)));
      move.addAssign(vec2(own.sub(0.5), own2.sub(0.5)).mul(put.mul(0.2)).add(p.mul(own2.sub(0.35).mul(put).mul(0.35))));
      const wa = abs(fract(a).sub(0.5)).negate().add(0.5).mul(r).mul(TAU / 11); const wr = abs(fract(ring).sub(0.5)).negate().add(0.5).mul(pow(r, 0.45).mul(0.43)); const we = min(wa, wr);
      line.addAssign(smoothstep(0.0032, 0.0008, we).mul(webOn).mul(max(this.webLine, put.clamp(0, 1)))); ink.addAssign(smoothstep(0.01, 0.003, we).mul(webOn).mul(0.6).mul(max(this.webLine, put.clamp(0, 1))));
      // looking out through the gap
      const gap = pow(cos(q.y.mul(1.9).clamp(-1.5, 1.5)), 0.8).mul(this.slit).mul(tooth(N(q.y.mul(3.7).add(0.1))).mul(0.3).add(1)).add(tooth(N(q.y.mul(11.3))).mul(0.018));
      const out = abs(q.x.add(tooth(N(q.y.mul(1.9).add(0.55))).mul(0.07))).sub(gap); const shut = smoothstep(-0.002, 0.002, out).mul(this.slitOn);
      const lip = exp(abs(out).mul(-60)).add(exp(out.mul(-9)).mul(0.11).mul(step(0, out))).mul(this.slitOn);
      const scene = shot(move as unknown as V2).toVar();
      const dark = rgb(0.006, 0.002, 0.02).add(placeAt(N3(normalize(vec3(q.x, q.y, 1.1))), float(0.34) as unknown as F, this.time).mul(0.55)).mul(smoothstep(0.02, 0.5, out).mul(0.9).add(0.1));
      const s0 = scene.add(rgb(0.1, 0.1, 0.18).mul(own.sub(0.5)).mul(put.mul(1.6).clamp(0, 1))); const s1 = mix(s0, rgb(0.03, 0, 0.08), ink.clamp(0, 1).mul(0.85)).add(rgb(0.9, 2.3, 2.8).mul(line.clamp(0, 1)));
      const s2 = mix(s1, dark, shut).add(mix(rgb(1.5, 0.45, 2.9), rgb(0.5, 2.5, 3.0), step(0, q.x)).mul(lip));
      const sx = abs(q.x.sub(this.fx)); const st = smoothstep(float(0.006), 0.001, sx.sub(this.seam.mul(0.006))).mul(step(0.001, this.seam)); const sg = exp(sx.mul(-16)).mul(this.seam);
      const col = mix(s2.add(rgb(1.5, 1.0, 2.6).mul(sg)).add(rgb(3.2, 3.1, 3.4).mul(st)), rgb(1.5, 1.45, 1.6), this.white);
      return vec4(col, 1);
    })();
    this.mesh = piece('rift-lens', new PlaneGeometry(1, 1), mat, 40);
  }
}
