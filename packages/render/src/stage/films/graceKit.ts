/**
 * The set pieces of Sparking Grace's film (films/grace.ts): an empty stage with a curtain of golden aurora, a floor of black glass
 * that gives all of it back and rings under every step, one shaft of light, two ribbons of lightning, the rose, and the gold leaf it
 * falls into. Ribbons, rose and leaf are each drawn twice by their own mesh, once as they are and once upside down in the floor.
 */
import { BackSide, BufferAttribute, BufferGeometry, CylinderGeometry, DoubleSide, FrontSide, PlaneGeometry, SphereGeometry, Vector4 } from 'three/webgpu';
import type { Mesh, Node } from 'three/webgpu';
import {
  Fn, abs, atan, attribute, cameraPosition, cos, cross, dot, exp, float, floor, fract, length, max, mix, mx_noise_float, normalFlat, normalize, positionGeometry, positionViewDirection, positionWorld,
  pow, reflect, sin, smoothstep, sqrt, step, uniform, varying, vec2, vec3, vec4,
} from 'three/tsl';
import { N, N3, f, overlay, ownProgram, piece, spun, v3 } from '../cinemaKit.js';
import type { UF } from '../cinemaKit.js';
import { rng } from '../signatureKit.js';
import { crisp } from './skinKit.js';

type F = Node<'float'>;
type V3 = Node<'vec3'>;
type V4 = Node<'vec4'>;
const TAU = Math.PI * 2;
const GOLD = vec3(2.1, 1.12, 0.2); const PINK = vec3(1.9, 0.32, 0.98); const PALE = vec3(2.6, 2.2, 1.5);

/** A point `high` over the floor as the floor shows it: mirrored, and drawn up its own line of sight to just over the glass, so the ground under it does not hide it. */
const inFloor = (p: V3, flr: F): V3 => { const C = N3(cameraPosition); const high = p.y.sub(flr).max(0); const under = vec3(p.x, flr.sub(high), p.z); const k = C.y.sub(flr).sub(0.02).div(C.y.sub(under.y).max(0.02)); return N3(C.add(under.sub(C).mul(k.mul(high.mul(0.002).add(1))))); };

// ---- the stage -----------------------------------------------------------------------------------------------------------------

/** The dark and its curtain, as a colour along a line of sight: the sky has it, and the floor has it again upside down. */
export class House {
  readonly level = f('ewaGraLevel'); readonly time = f('ewaGraTime');
  /** how bright the curtain hangs; 0..1 it blazes (the blow); how hard it is stirred; the way its middle lies (level) */
  readonly curtain = f('ewaGraCurtain'); readonly blaze = f('ewaGraBlaze'); readonly stir = f('ewaGraStir'); readonly mid = v3('ewaGraMid');
  /** the height of the floor (world) */
  readonly floor = f('ewaGraFloor');

  /** How much of itself the glass gives back along a line of sight `see`: nearly all of it far off, little under the lens. */
  static give(see: V3): F { return N(pow(float(1).sub(see.y.negate().clamp(0, 1)), 2.4).mul(0.72).add(0.12)); }

  colour(d: V3): V3 {
    const T = this.time; const h = d.y; const flat = normalize(vec2(d.x, d.z)); const aim = vec2(this.mid.x, this.mid.z); const a = atan(flat.x.mul(aim.y).sub(flat.y.mul(aim.x)), dot(flat, aim));
    const sheet = (o: number, folds: number, hem: number, tall: number): V3 => {
      const sway = mx_noise_float(vec3(cos(a).mul(1.7), sin(a).mul(1.7), T.mul(0.16).add(o))).mul(0.34).add(mx_noise_float(vec3(cos(a).mul(5), sin(a).mul(5), T.mul(0.3).add(o))).mul(0.1).mul(this.stir.add(1)));
      const x = a.add(sway).add(h.mul(0.14)); const fold = sin(x.mul(folds)).mul(0.5).add(0.5); const lap = pow(fold, 2.4).add(pow(sin(x.mul(folds * 2.7).add(o)).mul(0.5).add(0.5), 5).mul(0.5));
      const fine = mx_noise_float(vec3(x.mul(30), h.mul(0.9).sub(T.mul(0.22)), o)).mul(0.5).add(0.6); const edge = float(hem).add(sin(x.mul(folds)).mul(0.014)).add(sin(x.mul(folds * 2.7).add(o)).mul(0.006));
      const up = h.sub(edge); const fall = smoothstep(0, 0.014, up).mul(exp(up.max(0).mul(-tall))); const seam = exp(abs(up.sub(0.012)).mul(-120)).mul(lap);
      return N3(mix(PINK.mul(0.8), GOLD, exp(up.max(0).mul(-1.5)).mul(0.9).add(fine.mul(0.1)).clamp(0, 1)).mul(fall.mul(lap.mul(fine)).mul(0.58)).add(PALE.mul(seam.mul(0.34))));
    };
    const wide = exp(a.mul(a).mul(-0.5)).mul(0.93).add(0.07).mul(smoothstep(1.02, 0.72, h)); const back = sheet(3, 13, -0.06, 1.7).mul(0.34); const front = sheet(8, 8, -0.05, 1.25);
    const dust = pow(mx_noise_float(vec3(flat.x.mul(2.2), h.mul(2.6).sub(T.mul(0.03)), flat.y.mul(2.2))).mul(0.5).add(0.5), 3);
    return N3(back.add(front).mul(wide).mul(this.curtain.mul(1.35).add(this.blaze.mul(1.9))).add(vec3(0.05, 0.02, 0.035).mul(dust).mul(this.curtain)).add(vec3(0.5, 0.2, 0.12).mul(exp(abs(h).mul(-7)).mul(wide).mul(this.blaze).mul(0.6))).add(vec3(0.0035, 0.002, 0.004)));
  }
}

export class Curtain {
  readonly mesh: Mesh;
  constructor(s: House) {
    const mat = crisp(overlay('grace-curtain', false)); mat.side = BackSide; mat.depthWrite = true;
    // under the horizon, past the edge of the glass, it is the glass' picture of it
    mat.colorNode = Fn(() => { const d = normalize(positionWorld.sub(cameraPosition)).toVar(); return vec4(s.colour(N3(vec3(d.x, abs(d.y), d.z))).mul(mix(House.give(N3(d)), float(1), step(0, d.y))), float(1).sub(pow(float(1).sub(s.level.clamp(0, 1)), 5))); })();
    this.mesh = piece('grace-curtain', new SphereGeometry(1, 48, 28), mat, -5);
  }
}

export const RINGS = 6;
/** Black glass. Each step leaves a ring on it (x, z, how far it has run, how high it stands) that bends what it shows. */
export class BlackGlass {
  readonly mesh: Mesh; readonly mid = v3('ewaGraGlassMid'); readonly rings = Array.from({ length: RINGS }, (_, i) => uniform(new Vector4()).setName(`ewaGraRing${i}`));
  /** the light that falls on it: where (world), how wide (m), how strong; the light of the rose: where, how strong */
  readonly pool = v3('ewaGraPool'); readonly wide = f('ewaGraPoolWide', 1.6); readonly lamp = f('ewaGraPoolLamp'); readonly rose = v3('ewaGraRoseAt'); readonly bloom = f('ewaGraRoseLamp');
  static readonly HALF = 8.2;
  constructor(s: House) {
    const mat = overlay('grace-glass', false); mat.polygonOffset = true; mat.polygonOffsetFactor = -4; mat.polygonOffsetUnits = -4; mat.side = FrontSide;
    mat.colorNode = Fn(() => {
      const w = N3(positionWorld); const see = N3(normalize(w.sub(cameraPosition))).toVar(); const r = length(vec2(w.x.sub(this.mid.x), w.z.sub(this.mid.z)));
      const ground = vec2(cameraPosition.x, cameraPosition.z).add(vec2(see.x, see.z).mul(cameraPosition.y.sub(s.floor).div(see.y.negate().max(0.006)))); const at = mix(vec2(w.x, w.z), ground, step(4.9, r)).toVar();
      let bend: Node<'vec2'> = vec2(0, 0); let line = N(float(0));
      for (const q of this.rings) {
        const v = q as unknown as V4; const to = at.sub(vec2(v.x, v.y)); const d = length(to); const off = d.sub(v.z); const wave = exp(off.mul(off).mul(-26)).mul(v.w); const inner = exp(pow(off.add(0.3), 2).mul(-40)).mul(v.w).mul(0.5);
        bend = bend.add(normalize(to.add(1e-4)).mul(sin(off.mul(19)).mul(wave.add(inner)).mul(0.2))) as unknown as Node<'vec2'>; line = N(line.add(exp(abs(off).mul(-60)).mul(v.w)).add(exp(abs(off).mul(-9)).mul(v.w).mul(0.16)).add(exp(abs(off.add(0.3)).mul(-80)).mul(v.w).mul(0.35)));
      }
      const back = N3(reflect(see, normalize(vec3(bend.x, 1, bend.y)))); const fres = House.give(see);
      const fine = mx_noise_float(vec3(at.mul(2.4), 1)).mul(0.5).add(0.5); const pd = length(at.sub(vec2(this.pool.x, this.pool.z))).div(this.wide); const disc = smoothstep(1.04, 0.9, pd).mul(float(1).sub(pd.clamp(0, 1).mul(0.35))).add(exp(pd.sub(1).max(0).mul(-3)).mul(0.14));
      const rd = length(at.sub(vec2(this.rose.x, this.rose.z))); const glowR = exp(rd.mul(-0.62)).mul(this.bloom);
      const col = s.colour(N3(normalize(vec3(back.x, back.y.max(0.004), back.z)))).mul(fres).add(vec3(0.34, 0.24, 0.17).mul(disc.mul(this.lamp).mul(fine.mul(0.25).add(0.8)).mul(0.5))).add(mix(GOLD, PALE, 0.4).mul(line.mul(0.55))).add(mix(PINK, GOLD, exp(rd.mul(-1.4))).mul(glowR.mul(0.3)));
      return vec4(mix(col, s.colour(see), smoothstep(-0.008, 0.002, see.y)), s.level.mul(smoothstep(BlackGlass.HALF, BlackGlass.HALF * 0.99, r)).mul(0.992));
    })();
    const g = new PlaneGeometry(2, 2, 48, 48); g.rotateX(-Math.PI / 2); const at = g.getAttribute('position');
    for (let i = 0; i < at.count; i++) { const r = Math.hypot(at.getX(i), at.getZ(i)); at.setY(i, Math.max(0, r - 0.6) * 0.9 + Math.max(0, Math.min(1, r) - 0.935) * 26); }
    this.mesh = piece('grace-glass', g, mat, -4);
  }
}

/** The shaft of the one lamp: a soft cone with dust turning in it, from y 1 (the lamp) down to y 0. */
export class Shaft {
  readonly mesh: Mesh; readonly level = f('ewaGraShaft'); readonly time = f('ewaGraShaftTime');
  constructor() {
    const mat = crisp(overlay('grace-shaft', true)); const g = new CylinderGeometry(0.16, 1, 1, 56, 1, true); g.translate(0, 0.5, 0); const vP = varying(N3(positionWorld)); const vY = varying(positionGeometry.y); const vN = varying(vec3(positionGeometry.x, 0, positionGeometry.z));
    mat.colorNode = Fn(() => {
      const see = normalize(vP.sub(cameraPosition)); const n = normalize(vN); const flat = normalize(vec3(see.x, 0, see.z)); const thick = pow(abs(dot(n, flat)), 2.4); const dust = mx_noise_float(vec3(vP.x.mul(1.5), vP.y.mul(0.7).add(this.time.mul(0.16)), vP.z.mul(1.5))).mul(0.5).add(0.65); const mote = smoothstep(0.62, 0.78, mx_noise_float(vec3(vP.x.mul(17), vP.y.mul(17).add(this.time.mul(0.9)), vP.z.mul(17)))).mul(1.4);
      return vec4(vec3(1, 0.8, 0.56), thick.mul(dust.add(mote)).mul(smoothstep(0, 0.28, vY).mul(0.55).add(0.45)).mul(pow(vY, 0.7).mul(0.9).add(0.25)).mul(this.level).mul(0.13).clamp(0, 1));
    })();
    this.mesh = piece('grace-shaft', g, mat, 9);
  }
}

// ---- the ribbons ---------------------------------------------------------------------------------------------------------------

/**
 * Ribbons of lightning, flat like silk and twisting as they run: round the dancer (`wrap`), streaming from its hand in the leap
 * (`stream`), across to the foe and round it (`cross`). The three are weights; the ribbon is always somewhere between them.
 */
export class Ribbons {
  static readonly COUNT = 3; private static readonly SEGS = 230;
  readonly mesh: Mesh; readonly time = f('ewaGraRibTime'); readonly level = f('ewaGraRibLevel');
  readonly stream = f('ewaGraRibStream'); readonly across = f('ewaGraRibCross');
  /** how much of it there is: from `tail` to `head` along it (0..1) */
  readonly head = f('ewaGraRibHead'); readonly tail = f('ewaGraRibTail');
  /** the dancer's feet, its hand, the foe's feet (world), the way to the foe; their heights (m); turns already danced; the floor */
  readonly feet = v3('ewaGraRibFeet'); readonly hand = v3('ewaGraRibHand'); readonly foe = v3('ewaGraRibFoe'); readonly way = v3('ewaGraRibWay'); readonly tall = f('ewaGraRibTall', 2); readonly foeTall = f('ewaGraRibFoeTall', 1.6); readonly turn = f('ewaGraRibTurn'); readonly floor: UF;
  constructor(s: House) {
    this.floor = s.floor; const n = Ribbons.COUNT * 2; const m = Ribbons.SEGS + 1; const pos = new Float32Array(n * m * 2 * 3); const sd = new Float32Array(n * m * 2 * 2); const idx: number[] = []; let o = 0;
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { for (const side of [-1, 1]) { pos.set([j / Ribbons.SEGS, side, 0], o * 3); sd.set([i % Ribbons.COUNT, i < Ribbons.COUNT ? 0 : 1], o * 2); o++; } if (j > 0) { const b = o - 4; idx.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); } }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('seed', new BufferAttribute(sd, 2)); g.setIndex(idx);
    const mat = crisp(overlay('grace-ribbon', true)); const p = N3(positionGeometry); const q = attribute('seed', 'vec2') as unknown as Node<'vec2'>; const lane = q.x; const T = this.time; const W = N3(this.way); const side = vec3(W.z.negate(), 0, W.x); const H = this.tall;
    const curve = (u: F): V3 => {
      const ph = lane.mul(TAU / Ribbons.COUNT); const wave = sin(u.mul(11).sub(T.mul(7)).add(ph)).mul(0.07).mul(H);
      const a = u.mul(TAU * 2.4).add(ph).add(this.turn); const r = H.mul(sin(u.mul(Math.PI).mul(0.86).add(0.25)).mul(0.34).add(0.2)); const wrap = N3(this.feet).add(vec3(cos(a).mul(r), u.mul(1.16).add(0.04).mul(H).add(wave.mul(0.6)), sin(a).mul(r)));
      // behind it in the leap: long waves that fall slowly
      const away = float(1).sub(u); const fly = N3(this.hand).sub(W.mul(away.mul(1.9).mul(H))).add(side.mul(sin(away.mul(5.2).add(ph).sub(T.mul(2.2))).mul(0.34).mul(H).mul(away))).add(vec3(0, 1, 0).mul(sin(away.mul(6.4).add(ph.mul(1.3)).sub(T.mul(2.6))).mul(0.26).sub(away.mul(0.34)).mul(H).mul(away)));
      // to the foe in one long swing, then round and round it, upwards
      const k = smoothstep(0, 0.58, u); const w = u.sub(0.58).max(0).div(0.42); const b = w.mul(TAU * 2).add(ph); const fr = this.foeTall.mul(0.58).add(0.22); const on = smoothstep(0.46, 0.66, u); const belly = sin(u.div(0.6).clamp(0, 1).mul(Math.PI));
      const line = mix(N3(this.hand), N3(this.foe).add(vec3(0, 1, 0).mul(this.foeTall.mul(0.3))), k).add(side.mul(sin(u.mul(8).add(ph).sub(T.mul(5))).mul(belly).mul(0.34))).add(vec3(0, 1, 0).mul(sin(u.mul(6).add(ph.mul(2)).sub(T.mul(4))).mul(belly).mul(0.3).add(belly.mul(0.25)))); const coil = N3(this.foe).add(vec3(cos(b).mul(fr), w.mul(this.foeTall).mul(1.15).add(0.06), sin(b).mul(fr)));
      const go = mix(line, coil, on); return N3(mix(mix(wrap, fly, this.stream), go, this.across));
    };
    const u = p.x; const at = curve(u); const ahead = curve(N(u.add(0.006))); const along = normalize(ahead.sub(at).add(vec3(1e-5, 0, 0))); const flatSide = normalize(cross(along, vec3(0.02, 1, 0.01))); const across = spun(N3(flatSide), N3(along), N(u.mul(9).add(lane.mul(2.1)).sub(T.mul(3.2)).add(Math.PI / 2)));
    const wide = H.mul(0.05).mul(lane.mul(-0.2).add(1)).mul(sin(u.mul(Math.PI)).mul(0.75).add(0.25)); const spot = N3(at.add(across.mul(p.y).mul(wide)));
    mat.positionNode = mix(spot, inFloor(spot, N(this.floor)), q.y);
    const vu = varying(u); const vv = varying(p.y); const vl = varying(lane); const vm = varying(q.y); const face = varying(abs(dot(normalize(cross(N3(along), N3(across))), normalize(cameraPosition.sub(at))))); const vh = varying(spot.y.sub(this.floor));
    mat.colorNode = Fn(() => {
      const on = smoothstep(this.head, this.head.sub(0.04), vu).mul(smoothstep(this.tail, this.tail.add(0.05), vu)); const tip = exp(abs(vu.sub(this.head)).mul(-24));
      const beat = floor(T.mul(22)); const jag = mx_noise_float(vec3(vu.mul(26).add(vl.mul(9)), beat.mul(3.7), vl)).mul(0.62).add(mx_noise_float(vec3(vu.mul(70), beat.mul(2.3), vl.add(4))).mul(0.3)); const bolt = exp(abs(vv.sub(jag)).mul(-15)); const silk = mx_noise_float(vec3(vu.mul(18).sub(T.mul(2)), vv.mul(1.6), vl.mul(3))).mul(0.3).add(0.6);
      const hem = smoothstep(0.8, 0.98, abs(vv)); const body = mix(mix(GOLD, PINK, step(0.5, vl).mul(step(vl, 1.5))), PALE, step(1.5, vl).mul(0.5));
      const col = body.mul(silk.mul(face.mul(0.3).add(0.12)).add(hem.mul(0.55))).add(PALE.mul(bolt.mul(0.95).add(tip.mul(0.9)))); const fade = mix(float(1), smoothstep(2.6, 0, vh).mul(0.38), vm);
      return vec4(col, on.mul(this.level).mul(fade).clamp(0, 1));
    })();
    this.mesh = piece('grace-ribbon', g, mat, 10);
  }
}

// ---- the rose ------------------------------------------------------------------------------------------------------------------

/** Three rows of petals: how many, how long (of the rose's size), how far they stand from the middle, how wide, how far they lean when open (radians). */
const ROWS = [{ n: 5, l: 0.7, r: 0.2, w: 0.34, lean: 0.34 }, { n: 7, l: 0.9, r: 0.25, w: 0.4, lean: 0.78 }, { n: 9, l: 1.1, r: 0.3, w: 0.43, lean: 1.2 }] as const;
export const PETALS = ROWS.reduce((s, r) => s + r.n, 0);
/** A rose of lightning round the foe: petals of lit glass with the charge running in their veins. It opens petal by petal and is eaten into gold. */
export class Rose {
  readonly mesh: Mesh; readonly time = f('ewaGraRoseTime'); readonly level = f('ewaGraRoseLevel');
  /** its middle (world), the way it faces (unit) and two that stand across that; its size (m) */
  readonly at = v3('ewaGraRoseMid'); readonly axis = v3('ewaGraRoseAxis'); readonly x = v3('ewaGraRoseX'); readonly y = v3('ewaGraRoseY'); readonly size = f('ewaGraRoseSize', 2);
  /** 0 a bud … 1 open; 0..1 how much is gone; how bright its heart is */
  readonly open = f('ewaGraRoseOpen'); readonly gone = f('ewaGraRoseGone'); readonly heart = f('ewaGraRoseHeart');
  constructor(s: House) {
    const U = 12; const V = 24; const pos: number[] = []; const row: number[] = []; const own: number[] = []; const idx: number[] = []; const r = rng(0x2053); let k = 0;
    for (const [j, R] of ROWS.entries()) for (let i = 0; i < R.n; i++, k++) {
      const turn = (i / R.n) * TAU + j * 0.42 + (r() - 0.5) * 0.14; const seed = r();
      for (const mir of [0, 1]) { const b = pos.length / 3; for (let v = 0; v <= V; v++) for (let u = 0; u <= U; u++) { pos.push((u / U) * 2 - 1, v / V, mir); row.push(R.l, R.r + 0.004 * i, R.w, R.lean); own.push(turn, seed, j / 2, k / PETALS); if (u < U && v < V) { const q = b + v * (U + 1) + u; idx.push(q, q + 1, q + U + 1, q + U + 1, q + 1, q + U + 2); } } }
    }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('row', new BufferAttribute(new Float32Array(row), 4)); g.setAttribute('own', new BufferAttribute(new Float32Array(own), 4)); g.setIndex(idx);
    const mat = crisp(overlay('grace-rose', false)); mat.side = DoubleSide; mat.depthWrite = true; ownProgram(mat); const p = N3(positionGeometry); const R = attribute('row', 'vec4') as unknown as V4; const O = attribute('own', 'vec4') as unknown as V4; const T = this.time;
    // the outer ones first, each on its own beat, a little too far and back
    const beat = this.open.mul(1.75).sub(float(1).sub(O.z).mul(0.42)).sub(fract(O.w.mul(7.3)).mul(0.3)).clamp(0, 1); const op = beat.mul(beat).mul(float(3).sub(beat.mul(2))).add(sin(beat.mul(Math.PI)).mul(0.1)).toVar(); const breath = sin(T.mul(5).add(O.y.mul(TAU))).mul(0.02);
    const shape = (u: F, v: F): V3 => {
      const lean = mix(float(-0.16), R.w, op).add(breath); const roll = mix(float(-0.28), float(0.3), op).mul(O.z.mul(0.7).add(0.5)); const th = lean.add(roll.mul(v).mul(v).mul(1.3)); const th0 = lean.mul(0.6);
      // a heart's outline: narrow at the foot, full, a dip in the middle of its edge
      const w = R.z.mul(pow(sin(pow(v, 0.72).mul(2.55)).max(0), 0.75).mul(0.95).add(0.06)).mul(mix(float(1.25), float(1), op)); const len = v.mul(float(1).sub(u.mul(u).mul(v).mul(v).mul(0.16)).sub(exp(u.mul(u).mul(-22)).mul(v.mul(v).mul(v)).mul(0.07))).mul(R.x);
      const cup = u.mul(u).mul(w).mul(mix(float(0.95), float(0.55), op)); const wavy = sin(u.mul(7).add(O.y.mul(9))).mul(v.mul(v)).mul(0.03).mul(op);
      const out = R.y.mul(mix(float(0.7), float(1), op)).add(len.mul(sin(mix(th0, th, v)))).sub(cup.mul(cos(th))).add(wavy); const up = len.mul(cos(mix(th0, th, v))).add(cup.mul(sin(th))).add(wavy); const c = cos(O.x); const sn = sin(O.x); const sideways = u.mul(w);
      const x = out.mul(c).sub(sideways.mul(sn)); const y = out.mul(sn).add(sideways.mul(c)); return N3(N3(this.at).add(N3(this.x).mul(x).add(N3(this.y).mul(y)).add(N3(this.axis).mul(up)).mul(this.size)));
    };
    const spot = shape(N(p.x), N(p.y)); mat.positionNode = mix(spot, inFloor(spot, N(s.floor)), p.z);
    const vu = varying(p.x); const vv = varying(p.y); const vo = varying(O); const vm = varying(p.z); const vh = varying(spot.y.sub(s.floor)); const vop = varying(op);
    mat.colorNode = Fn(() => {
      const n = N3(normalFlat); const to = N3(positionViewDirection); const edge = float(1).sub(abs(dot(n, to)).clamp(0, 1)); const key = abs(dot(n, normalize(vec3(-0.3, 0.8, 0.45))));
      // veins: a midrib and forks off it, the charge running outwards
      const j = mx_noise_float(vec3(vu.mul(2.3).add(vo.y.mul(9)), vv.mul(3.1), vo.w.mul(17))).mul(0.2); const fan = abs(fract(vu.div(vv.mul(0.9).add(0.34)).mul(2.6).add(j.mul(3.2)).add(vv.mul(0.5))).sub(0.5)); const vein = smoothstep(0.1, 0.01, fan).mul(smoothstep(0.02, 0.25, vv)); const run = pow(sin(vv.mul(8).sub(T.mul(13)).add(vo.y.mul(TAU))).mul(0.5).add(0.5), 4);
      const rimD = max(abs(vu), smoothstep(0.8, 1, vv)); const hem = smoothstep(0.86, 1, rimD);
      const base = mix(mix(vec3(0.34, 0.03, 0.13), vec3(1.0, 0.16, 0.42), vv), vec3(1.25, 0.56, 0.1), smoothstep(0.62, 1, vv).mul(0.8)).mul(key.mul(0.55).add(0.28)).add(vec3(1.1, 0.4, 0.55).mul(pow(edge, 2.5).mul(0.4)));
      const inside = exp(vv.mul(-4.2)).mul(this.heart); const col = base.add(mix(PINK, PALE, run).mul(vein.mul(run.mul(0.85).add(0.16)))).add(GOLD.mul(hem.mul(0.85))).add(PALE.mul(inside.mul(1.1)));
      // it goes to gold at the edges of what is gone
      const bit = mx_noise_float(vec3(vu.mul(3.4).add(vo.y.mul(7)), vv.mul(4), vo.w.mul(23))).mul(0.5).add(0.5).mul(0.72).add(float(1).sub(vv).mul(0.28)); const left = bit.sub(this.gone.mul(1.12)).add(0.04).toVar(); const here = smoothstep(0, 0.012, left); const fire = smoothstep(0.035, 0, left).mul(step(0.002, this.gone));
      const fade = mix(float(1), smoothstep(1.8, 0, vh).mul(0.3), vm); return vec4(mix(col, mix(GOLD, PALE, 0.4), fire), here.mul(fade).mul(this.level).mul(smoothstep(0.02, 0.1, vop.add(0.1))));
    })();
    this.mesh = piece('grace-rose', g, mat, 1);
  }
}

// ---- the gold leaf ---------------------------------------------------------------------------------------------------------------

/** Gold leaf: thrown up when the rose goes, then hanging, turning over and over, and coming down for as long as it is watched. */
export class GoldLeaf {
  static readonly COUNT = 900;
  readonly mesh: Mesh; readonly level = f('ewaGraLeafLevel'); readonly time = f('ewaGraLeafTime'); readonly at = v3('ewaGraLeafAt'); readonly size = f('ewaGraLeafSize', 2); readonly lamp = v3('ewaGraLeafLamp');
  constructor(s: House) {
    const n = GoldLeaf.COUNT; const pos: number[] = []; const sd: number[] = []; const idx: number[] = []; const r = rng(0x901d);
    for (let i = 0; i < n * 2; i++) { const mir = i < n ? 0 : 1; const e = i < n ? [r(), r(), r(), r()] : sd.slice((i - n) * 16, (i - n) * 16 + 4); for (const [x, y] of [[-1, -0.6], [0.8, -1], [-0.7, 1], [1, 0.5]]) { pos.push(x!, y!, mir); sd.push(...e); } const b = i * 4; idx.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('seed', new BufferAttribute(new Float32Array(sd), 4)); g.setIndex(idx);
    const mat = crisp(overlay('grace-leaf', false)); mat.side = DoubleSide; const p = N3(positionGeometry); const e = attribute('seed', 'vec4') as unknown as V4; const T = this.time.max(0);
    const a = e.x.mul(TAU); const up = e.y.mul(1.15).sub(0.1); const flat = sqrt(max(float(1).sub(up.mul(up)), 0.05)); const far = float(1).sub(exp(T.mul(-3.2))).mul(e.z.mul(1.5).add(0.5)).mul(this.size); const drift = vec3(sin(T.mul(1.9).add(e.w.mul(TAU))), 0, cos(T.mul(1.5).add(e.x.mul(9)))).mul(0.16).mul(T);
    const mid = N3(this.at).add(vec3(cos(a).mul(flat), up.mul(1.15).add(0.3), sin(a).mul(flat)).mul(far)).add(drift).sub(vec3(0, T.mul(T).mul(0.28).add(T.mul(0.12)).mul(e.w.mul(0.7).add(0.5)), 0)); const sunk = vec3(mid.x, max(mid.y, s.floor.add(0.015)), mid.z); const landed = smoothstep(0.05, 0, mid.y.sub(s.floor));
    const axis = normalize(vec3(e.x.sub(0.5), e.y.sub(0.3), e.z.sub(0.5)).add(vec3(0.01, 0.02, 0))); const tw = T.mul(e.w.mul(7).add(4)).mul(float(1).sub(landed.mul(0.98))).add(e.y.mul(TAU)); const big = e.w.mul(e.w).mul(0.05).add(0.02).mul(smoothstep(0, 0.07, T));
    const leaf = mix(spun(N3(vec3(p.x, p.y, 0).mul(big)), N3(axis), N(tw)), vec3(p.x, 0, p.y).mul(big), landed); const nrm = mix(spun(N3(vec3(0, 0, 1)), N3(axis), N(tw)), vec3(0, 1, 0), landed); const spot = N3(sunk.add(leaf)); mat.positionNode = mix(spot, inFloor(spot, N(s.floor)), p.z);
    const vN = varying(nrm); const vW = varying(spot); const vm = varying(p.z); const ve = varying(e.z);
    mat.colorNode = Fn(() => {
      const nn = normalize(vN); const see = normalize(vW.sub(cameraPosition)); const to = normalize(N3(this.lamp).sub(vW)); const glint = pow(abs(dot(reflect(see, nn), to)), 14); const key = abs(dot(nn, to)).mul(0.5).add(0.12);
      return vec4(mix(vec3(1.9, 1.0, 0.2), vec3(1.9, 0.7, 0.5), step(0.75, ve)).mul(key).add(vec3(5, 3.5, 1.5).mul(glint)).mul(mix(float(1), float(0.4), vm)), this.level);
    })();
    this.mesh = piece('grace-leaf', g, mat, 8);
  }
}
