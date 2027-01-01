/**
 * The set pieces of Kamehameha's film (films/kamehameha.ts): a sky and a sea of clouds that reach to the horizon, the peak the two
 * stand on, the ball of light between the hands, the light that is drawn into it, the beam, and the white of its own glare.
 *
 * The sky is worked out along the line of sight, not on the sphere it is drawn on, so it has a real horizon at the lens' own height
 * and the clouds slide by at their own distance. The beam goes on in it: past the sphere the same cylinder is drawn to the horizon.
 */
import { BackSide, BufferAttribute, BufferGeometry, FrontSide, PlaneGeometry, SphereGeometry } from 'three/webgpu';
import type { Mesh, Node } from 'three/webgpu';
import {
  Fn, modelWorldMatrixInverse, abs, atan, attribute, cameraPosition, cos, cross, dot, exp, float, floor, fract, length, log, max, mix, mx_noise_float, normalize, positionGeometry, positionWorld,
  pow, sin, smoothstep, sqrt, step, uv, varying, vec2, vec3, vec4,
} from 'three/tsl';
import { N, N3, f, overlay, piece, v3 } from '../cinemaKit.js';
import { rng } from '../signatureKit.js';
import { crisp } from './skinKit.js';

type F = Node<'float'>;
type V2 = Node<'vec2'>;
type V3 = Node<'vec3'>;
const TAU = Math.PI * 2;

/** The move's light, linear HDR. */
const HOT = [1.5, 2.2, 3.0] as const;
const BLUE = [0.05, 0.5, 2.3] as const;
const DEEP = [0.01, 0.1, 0.75] as const;
const rgb = (c: readonly [number, number, number]): V3 => vec3(c[0], c[1], c[2]) as unknown as V3;

// ---- the world -------------------------------------------------------------------------------------------------------------

/** The sky and the clouds under it, as a colour along a line of sight: the sphere and the ground past the peak's edge share it. */
export class Vista {
  readonly level = f('ewaKamLevel'); readonly time = f('ewaKamTime');
  /** 0 the dawn as it was … 1 all its light has gone into the ball; how hard the light runs there now */
  readonly drain = f('ewaKamDrain'); readonly pull = f('ewaKamPull');
  /** where the ball is, and how strongly it lights the clouds under it */
  readonly ball = v3('ewaKamBall'); readonly lamp = f('ewaKamLamp');
  /** the beam: where it starts, the way it goes, its radius (m), its strength */
  readonly from = v3('ewaKamFrom'); readonly way = v3('ewaKamWay'); readonly wide = f('ewaKamWide', 0.6); readonly beam = f('ewaKamBeam');
  /** how far its head has got (m) */
  readonly head = f('ewaKamVHead');
  /** how far along (0..1) the clouds under the beam have parted, and how wide */
  readonly part = f('ewaKamPart');
  /** 0..1: the line of light has run round the horizon; how bright it is */
  readonly run = f('ewaKamRun'); readonly line = f('ewaKamLine');
  /** the way to the sun (level) and 0..1 how far it is up */
  readonly sun = v3('ewaKamSun'); readonly day = f('ewaKamDay');
  /** how deep under the lens the clouds lie (m) */
  static readonly DEPTH = 7;

  colour(d: V3): V3 {
    const T = this.time; const W = N3(this.way); const O = N3(this.from); const cam = N3(cameraPosition);
    const flat = normalize(vec2(d.x, d.z)); const aim = normalize(vec2(W.x, W.z)) as unknown as V2; const aimAt = dot(flat, aim);
    const turn = atan(flat.x.mul(aim.y).sub(flat.y.mul(aim.x)), aimAt);
    // the edge of the world bends away to both sides
    const h = d.y.add(turn.mul(turn).mul(0.022)).add(0.015).toVar();
    const sunward = dot(flat, normalize(vec2(this.sun.x, this.sun.z))).mul(0.5).add(0.5).toVar();
    // the hour before the sun: indigo over a band of ember, brightest where the sun waits
    const ember = mix(vec3(0.2, 0.13, 0.3), vec3(1.5, 0.52, 0.17), pow(sunward, 3));
    const night = mix(vec3(0.05, 0.085, 0.26), vec3(0.008, 0.014, 0.06), smoothstep(0.02, 0.75, h));
    const dawn = night.add(ember.mul(exp(abs(h).mul(-9)).mul(pow(sunward, 1.5).mul(0.85).add(0.12))));
    // the sun is back: a clear pale gold morning
    const noon = mix(vec3(0.1, 0.17, 0.42), vec3(0.008, 0.035, 0.18), smoothstep(0, 0.6, h)).add(vec3(1.5, 0.5, 0.09).mul(exp(abs(h).mul(-8)).mul(pow(sunward, 9)))).add(vec3(0.75, 0.24, 0.12).mul(exp(abs(h).mul(-13)).mul(pow(sunward, 2))));
    const sd = length(vec2(acosish(sunward), h.sub(0.055)));
    const disc = smoothstep(0.075, 0.068, sd).mul(3.2).add(exp(sd.mul(-7)).mul(0.9)).mul(this.day);
    const rays = pow(mx_noise_float(vec3(atan(h.sub(0.05), acosish(sunward).mul(sin(turn).sign())).mul(3.2), 3.3, T.mul(0.12))).mul(0.5).add(0.5), 3).mul(exp(sd.mul(-2.6))).mul(this.day);
    const cell = vec2(turn.mul(26), h.mul(34)); const id = floor(cell); const fr = fract(cell).sub(0.5); const rnd = fract(sin(dot(id, vec2(127.1, 311.7))).mul(43758.5));
    const star = smoothstep(0.085, 0, length(fr.add(vec2(rnd.sub(0.5), fract(rnd.mul(7.3)).sub(0.5)).mul(0.6)))).mul(step(0.9, rnd)).mul(fract(rnd.mul(91.7)).mul(0.85).add(0.1)).mul(smoothstep(0.08, 0.4, h)).mul(float(1).sub(this.day));
    // a few long bars of cloud over the horizon
    const bar = smoothstep(0.12, 0.62, mx_noise_float(vec3(cos(turn).mul(1.8), h.mul(17), sin(turn).mul(1.8).add(T.mul(0.05))))).mul(smoothstep(0.02, 0.09, h)).mul(smoothstep(0.42, 0.14, h));
    const sky = mix(dawn, noon, this.day).toVar();
    sky.assign(mix(sky, sky.mul(0.35).add(ember.mul(pow(sunward, 2).mul(0.5))).add(vec3(0.55, 0.2, 0.12).mul(this.day).mul(sunward)), bar.mul(0.75)));
    sky.addAssign(vec3(0.9, 0.95, 1.1).mul(star.mul(0.9))); sky.addAssign(vec3(1.5, 1.12, 0.62).mul(disc)); sky.addAssign(vec3(1.1, 0.72, 0.34).mul(rays.mul(0.8)));

    // the clouds: a sea of them, far down, seen along its own surface
    const t = float(Vista.DEPTH).add(cam.y.sub(O.y)).div(h.negate().max(0.004)); const p = vec2(cam.x, cam.z).add(vec2(d.x, d.z).mul(t)).toVar();
    const billow = (q: V2): F => N(float(1).sub(abs(mx_noise_float(vec3(q.mul(0.085), T.mul(0.05))))).mul(0.58).add(float(1).sub(abs(mx_noise_float(vec3(q.mul(0.24), T.mul(0.09).add(7))))).mul(0.3)).add(float(1).sub(abs(mx_noise_float(vec3(q.mul(0.75), T.mul(0.12).add(3))))).mul(0.12)));
    const rel = p.sub(vec2(O.x, O.z)); const along = dot(rel, aim); const across = rel.x.mul(aim.y).sub(rel.y.mul(aim.x)).toVar();
    // under the beam they are thrown apart: a valley with bright walls that runs to the horizon
    const reach = this.part.mul(230); const valley = smoothstep(reach, reach.mul(0.75).sub(4), along).mul(smoothstep(-6, 3, along)).mul(step(0.001, this.part));
    const gap = this.part.sqrt().mul(7.5).add(along.max(0).mul(0.02)); const jag = mx_noise_float(vec3(p.mul(0.3), 3)).mul(1.4);
    const open = smoothstep(gap.add(1.2), gap.sub(0.8), abs(across).add(jag)).mul(valley).toVar(); const wall = exp(abs(abs(across).add(jag).sub(gap)).mul(-0.42)).mul(valley);
    const toSun = normalize(vec2(this.sun.x, this.sun.z)) as unknown as V2;
    const b0 = billow(p as unknown as V2).toVar(); const lit = b0.sub(billow(p.add(toSun.mul(1.5)) as unknown as V2)).mul(4.2).add(0.36).clamp(0, 1).toVar();
    const crest = smoothstep(0.55, 0.96, b0);
    const cloudDawn = mix(vec3(0.016, 0.024, 0.075), vec3(0.46, 0.28, 0.32), lit.mul(crest.mul(0.6).add(0.4))); const cloudDay = mix(vec3(0.05, 0.075, 0.2), vec3(1.05, 0.6, 0.4), lit.mul(crest.mul(0.45).add(0.55)));
    const sea = mix(vec3(0.004, 0.012, 0.04), vec3(0.012, 0.05, 0.16).add(vec3(1.3, 0.6, 0.2).mul(exp(abs(across).mul(-0.5)))), this.day);
    const clouds = mix(mix(cloudDawn, cloudDay, this.day), sea, open).add(mix(vec3(0), vec3(0.9, 0.6, 0.36), wall.mul(this.day).mul(0.5))).toVar();
    const haze = exp(t.mul(-0.011)); const under = smoothstep(0.004, -0.004, h);
    const world = mix(sky, mix(sky, clouds, haze), under).toVar();

    // the ball drinks the light: first what is farthest from it, last what is round it
    const B = N3(this.ball).sub(cam); const bd = normalize(B); const near = dot(d, bd); const off = sqrt(max(float(1).sub(near.mul(near)), 0)).add(step(near, 0).mul(1.2)).toVar();
    const gone = smoothstep(0, 1, this.drain.mul(2.1).sub(float(1.15).sub(off.mul(0.7)).clamp(0, 1.1))).toVar();
    world.mulAssign(float(1).sub(gone.mul(0.985)));
    const bu = normalize(cross(bd, vec3(0.001, 1, 0))); const bv = cross(bu, bd); const phi = atan(dot(d, bv), dot(d, bu)); const deep = log(off.add(0.03)).toVar();
    const spin = phi.add(deep.mul(0.5)); const ring = (k: number, up: number, sp: number): F => N(mx_noise_float(vec3(cos(spin).mul(k), sin(spin).mul(k), deep.mul(up).add(T.mul(sp)))));
    const stream = smoothstep(0.16, 0.7, ring(5.5, 1.1, 2.6)).mul(0.7).add(smoothstep(0.3, 0.75, ring(15, 0.8, 4.2))).mul(smoothstep(0, 0.12, off)).mul(smoothstep(1.7, 0.15, off));
    const carried = mix(vec3(0.16, 0.5, 1.5), vec3(1.25, 0.62, 0.3), smoothstep(0.25, 0.9, off).mul(float(1).sub(gone)));
    world.addAssign(carried.mul(stream.mul(this.pull)).mul(exp(off.mul(-1.3)).mul(1.5).add(0.12)));
    // its own light on the clouds round the peak
    const bp = p.sub(vec2(this.ball.x, this.ball.z)); world.addAssign(vec3(0.05, 0.28, 0.95).mul(exp(length(bp).mul(-0.13)).mul(this.lamp).mul(under).mul(lit.add(0.25))));

    // the beam, on and on: the cylinder of the mesh, seen from here
    const r = cam.sub(O); const bF = dot(d, W); const rd = dot(r, d); const rF = dot(r, W); const den = float(1).sub(bF.mul(bF)).max(1e-5);
    const tb = bF.mul(rF).sub(rd).div(den); const s = rF.sub(bF.mul(rd)).div(den); const gapB = length(r.add(d.mul(tb)).sub(W.mul(s))).div(this.wide); const seen = step(0, tb).mul(smoothstep(4.5, 9, s)).mul(smoothstep(this.head, this.head.sub(2), s));
    const core = smoothstep(1.05, 0.55, gapB); const shell = exp(gapB.sub(0.8).max(0).mul(-1.5));
    world.addAssign(rgb(HOT).mul(core.mul(1.15)).add(rgb(BLUE).mul(shell.mul(0.9))).mul(seen).mul(this.beam));
    // the whole sky and the clouds stand in its light
    const glowSea = exp(abs(across).mul(-0.11)).mul(smoothstep(-14, 6, along)); const lift = float(1).sub(open.mul(0.8));
    world.addAssign(vec3(0.2, 0.78, 2.1).mul(glowSea.mul(lit.mul(crest.mul(1.3).add(0.9)).add(0.06)).mul(lift).add(wall.mul(lit.add(0.35)).mul(0.9))).mul(under).mul(haze.mul(0.8).add(0.2)).mul(this.beam));
    const toEnd = exp(float(1).sub(bF).max(0).sqrt().mul(-4.2)); world.addAssign(vec3(0.12, 0.55, 1.5).mul(toEnd.mul(this.beam).mul(1.1)));
    world.addAssign(vec3(0.05, 0.24, 0.8).mul(exp(abs(h).mul(-3.2))).mul(smoothstep(-0.4, 1, aimAt).mul(0.55).add(0.12)).mul(this.beam).mul(float(1).sub(under)));

    // the line round the horizon
    const a = abs(turn).div(Math.PI); const upTo = smoothstep(this.run, this.run.sub(0.05), a).mul(step(0.001, this.run)); const tip = exp(abs(a.sub(this.run)).mul(-26)).mul(smoothstep(1, 0.8, this.run));
    const thin = exp(abs(h).mul(-240)).mul(2.6).add(exp(abs(h).mul(-34)).mul(0.5));
    world.addAssign(vec3(1.25, 2.1, 3.2).mul(thin.mul(upTo.add(tip.mul(1.4))).add(exp(length(vec2(a.sub(this.run).mul(3), h)).mul(-14)).mul(tip).mul(1.2))).mul(this.line));
    return N3(world);
  }
}
/** acos for a cosine carried in 0..1 (0 = behind, 1 = ahead), good near 1 where the sun is. */
const acosish = (k: F): F => N(sqrt(float(1).sub(k).max(0)).mul(2));

/** The sky: a sphere round the arena, seen from inside. It writes its depth, so what is laid over it may bloom. */
export class CloudSky {
  readonly mesh: Mesh;
  constructor(v: Vista) {
    const mat = crisp(overlay('kamehameha-sky', false));
    mat.side = BackSide; mat.depthWrite = true;
    mat.colorNode = Fn(() => vec4(v.colour(N3(normalize(positionWorld.sub(cameraPosition)))), float(1).sub(pow(float(1).sub(v.level.clamp(0, 1)), 5))))();
    this.mesh = piece('kamehameha-sky', new SphereGeometry(1, 48, 28), mat, -5);
  }
}

/** The top of the peak: dark weathered rock, cracked under the one who gathers the light; past its edge there is only the vista. */
export class Peak {
  readonly mesh: Mesh;
  /** the middle of the arena (world), how far out the rock goes (m) */
  readonly mid = v3('ewaKamMid'); readonly rim = f('ewaKamRim', 4.5);
  /** the feet of the user (world); 0..1 the cracks round it; 0..1 the furrow under the beam; how far (m) it has got */
  readonly feet = v3('ewaKamFeet'); readonly crack = f('ewaKamCrack'); readonly furrow = f('ewaKamFurrow'); readonly head = f('ewaKamHead');
  static readonly HALF = 8.2;

  constructor(v: Vista) {
    const mat = overlay('kamehameha-peak', false);
    mat.polygonOffset = true; mat.polygonOffsetFactor = -4; mat.polygonOffsetUnits = -4; mat.side = FrontSide;
    mat.colorNode = Fn(() => {
      const w = N3(positionWorld); const q = vec2(w.x.sub(this.mid.x), w.z.sub(this.mid.z)); const r = length(q); const a = atan(q.y, q.x);
      const edge = this.rim.add(mx_noise_float(vec3(cos(a).mul(2.6), sin(a).mul(2.6), 1)).mul(0.5)).add(mx_noise_float(vec3(cos(a).mul(9), sin(a).mul(9), 4)).mul(0.16));
      const on = smoothstep(edge, edge.sub(0.05), r); const far = v.colour(N3(normalize(w.sub(cameraPosition))));
      const grain = mx_noise_float(vec3(w.x.mul(1.1), w.z.mul(1.1), 2)).mul(0.6).add(mx_noise_float(vec3(w.x.mul(4.7), w.z.mul(4.7), 5)).mul(0.4));
      const vein = smoothstep(0.05, 0, abs(mx_noise_float(vec3(w.x.mul(0.8), w.z.mul(0.8), 9)).add(grain.mul(0.12))));
      const sunny = vec3(0.13, 0.075, 0.06).mul(v.day).add(vec3(0.045, 0.045, 0.075).mul(float(1).sub(v.drain.mul(0.9))));
      const rock = sunny.mul(grain.mul(0.75).add(0.8)).mul(float(1).sub(vein.mul(0.6)));
      // the light of the ball and of the beam on it, and out of the cracks
      const f0 = vec2(w.x.sub(this.feet.x), w.z.sub(this.feet.z)); const fr = length(f0); const fa = atan(f0.y, f0.x);
      const bl = length(vec2(w.x.sub(v.ball.x), w.z.sub(v.ball.z))); const pool = exp(bl.mul(bl).mul(-0.42)).mul(v.lamp).mul(0.7);
      const j = mx_noise_float(vec3(f0.mul(2.3), 1)).mul(0.6).add(mx_noise_float(vec3(f0.mul(6.1), 4)).mul(0.22)); const spoke = abs(fract(fa.div(TAU).mul(9).add(j.mul(0.6))).sub(0.5));
      const web = smoothstep(fr.mul(0.016).add(0.035), 0, spoke.mul(fr.add(0.12))).mul(smoothstep(this.crack.mul(2.6), this.crack.mul(1.4), fr)).mul(step(0.01, this.crack));
      const rel = vec2(w.x.sub(v.from.x), w.z.sub(v.from.z)); const aim = vec2(v.way.x, v.way.z); const along = dot(rel, aim); const across = rel.x.mul(aim.y).sub(rel.y.mul(aim.x)).add(grain.mul(0.12));
      const born = smoothstep(this.head, this.head.sub(0.6), along).mul(smoothstep(0.1, 0.8, along)); const wide = v.wide.mul(0.5); const pit = smoothstep(wide, wide.mul(0.5), abs(across)).mul(born);
      const lip = exp(abs(abs(across).sub(wide)).mul(-7)).mul(born); const wash = exp(abs(across).mul(-0.75)).mul(smoothstep(this.head.add(0.8), this.head.sub(0.4), along)).mul(smoothstep(-0.7, 0.6, along)).mul(v.beam);
      const light = vec3(0.1, 0.42, 1.3).mul(pool.add(web.mul(1.3)).add(wash.mul(grain.mul(0.5).add(0.6)))).add(vec3(0.7, 1.5, 2.6).mul(lip.add(pit.mul(0.7)).mul(this.furrow))).add(vec3(0.35, 0.8, 1.6).mul(smoothstep(0.16, 0, edge.sub(r)).mul(on).mul(v.beam.mul(0.8).add(v.lamp.mul(0.2)))));
      const col = mix(far, rock.add(light), on);
      const a0 = v.level.mul(smoothstep(Peak.HALF, Peak.HALF * 0.99, r)).mul(mix(float(1), float(0.96), on));
      return vec4(col, a0);
    })();
    const g = new PlaneGeometry(2, 2, 48, 48); g.rotateX(-Math.PI / 2);
    const at = g.getAttribute('position');
    for (let i = 0; i < at.count; i++) { const r = Math.hypot(at.getX(i), at.getZ(i)); at.setY(i, Math.max(0, r - 0.6) * 0.9 + Math.max(0, Math.min(1, r) - 0.935) * 26); }
    this.mesh = piece('kamehameha-peak', g, mat, -4);
  }
}

// ---- the ball ----------------------------------------------------------------------------------------------------------------

/** A card turned to the lens: a boiling white-blue sun with a skin of plasma, a corona and rays that turn. Its body has radius 0.25 of the card. */
export class Ball {
  readonly mesh: Mesh; readonly level = f('ewaKamBallLevel'); readonly time = f('ewaKamBallTime');
  /** 0..1: how full of light it is; the corona and the rays */
  readonly full = f('ewaKamBallFull'); readonly rays = f('ewaKamBallRays');
  constructor() {
    const mat = crisp(overlay('kamehameha-ball', true));
    mat.colorNode = Fn(() => {
      const q = uv().sub(0.5).mul(2).toVar(); const r = length(q).mul(4).toVar(); const a = atan(q.y, q.x);
      // inside, the card is bent into a sphere
      const z = sqrt(max(float(1).sub(r.mul(r)), 0)); const s = vec3(q.x.mul(4), q.y.mul(4), z); const ta = this.time.mul(1.1); const turned = vec3(s.x.mul(cos(ta)).add(s.z.mul(sin(ta))), s.y, s.z.mul(cos(ta)).sub(s.x.mul(sin(ta))));
      const boil = mx_noise_float(turned.mul(2.1).add(vec3(0, this.time.mul(-1.3), 0))).mul(0.6).add(mx_noise_float(turned.mul(5.2).add(vec3(0, this.time.mul(-2.6), 3))).mul(0.4));
      const inside = smoothstep(1, 0.94, r); const vein = smoothstep(0.11, 0, abs(boil)); const rim = pow(float(1).sub(z), 2.2);
      const body = mix(rgb(DEEP).mul(0.8), rgb(BLUE), smoothstep(-0.4, 0.5, boil)).add(rgb(HOT).mul(vein.mul(0.6).add(rim.mul(0.35)).add(this.full.mul(this.full).mul(pow(z, 3).mul(0.9)))));
      const tongue = mx_noise_float(vec3(cos(a).mul(2.4), sin(a).mul(2.4), r.mul(0.9).sub(this.time.mul(2.4)))).mul(0.5).add(0.6);
      const corona = exp(r.sub(1).max(0).mul(-2.1)).mul(tongue).mul(smoothstep(4, 2.2, r)).mul(float(1).sub(inside.mul(0.8)));
      const spoke = pow(mx_noise_float(vec3(cos(a.add(this.time.mul(0.35))).mul(6), sin(a.add(this.time.mul(0.35))).mul(6), this.time.mul(0.8))).mul(0.5).add(0.5), 5).mul(exp(r.mul(-0.75))).mul(2.4).mul(this.rays).mul(smoothstep(4, 3, r));
      const col = body.mul(inside).add(rgb(BLUE).mul(corona.mul(0.5))).add(mix(rgb(BLUE), rgb(HOT), 0.4).mul(spoke));
      return vec4(col, this.level.mul(smoothstep(4, 3.6, r)));
    })();
    this.mesh = piece('kamehameha-ball', new PlaneGeometry(2, 2), mat, 13);
  }
}

// ---- the light on its way in -------------------------------------------------------------------------------------------------

/** Threads of light that come out of the air all round, wind once and run into the ball. */
export class Threads {
  static readonly COUNT = 72; private static readonly SEGS = 26;
  readonly mesh: Mesh; readonly ball = v3('ewaKamThrBall'); readonly level = f('ewaKamThrLevel'); readonly time = f('ewaKamThrTime'); readonly reach = f('ewaKamThrReach', 3); readonly width = f('ewaKamThrWidth', 0.02);
  constructor() {
    const n = Threads.COUNT; const m = Threads.SEGS + 1; const pos = new Float32Array(n * m * 2 * 3); const sd = new Float32Array(n * m * 2 * 4); const idx: number[] = []; const r = rng(0x4a3e); let o = 0;
    for (let i = 0; i < n; i++) { const s = [r(), r(), r(), r()]; for (let j = 0; j < m; j++) { for (const side of [-1, 1]) { pos.set([j / Threads.SEGS, side, 0], o * 3); sd.set(s, o * 4); o++; } if (j > 0) { const b = o - 4; idx.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); } } }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('seed', new BufferAttribute(sd, 4)); g.setIndex(idx);
    const mat = crisp(overlay('kamehameha-threads', true)); const p = N3(positionGeometry); const s = attribute('seed', 'vec4') as unknown as Node<'vec4'>;
    const beat = this.time.mul(s.w.mul(0.9).add(1.1)).add(s.x.mul(7)); const k = fract(beat);
    const dirY = s.y.mul(1.35).sub(0.3); const lon = s.x.mul(TAU).add(floor(beat).mul(2.4)); const flat = sqrt(max(float(1).sub(dirY.mul(dirY)), 0.02));
    const curve = (u: F): V3 => { const away = float(1).sub(u); const rr = pow(away, 1.5).mul(this.reach).mul(s.z.mul(0.5).add(0.65)); const w = lon.add(away.mul(1.5)); return N3(N3(this.ball).add(vec3(cos(w).mul(flat).mul(rr), dirY.mul(rr), sin(w).mul(flat).mul(rr)))); };
    // a comet of a third of the way, its head running in
    const u = N(k.mul(1.35).sub(float(1).sub(p.x).mul(0.36)).clamp(0, 1)); const at = curve(u); const ahead = curve(N(u.add(0.015))); const across = normalize(cross(normalize(ahead.sub(at).add(vec3(1e-5, 0, 0))), normalize(cameraPosition.sub(at))));
    mat.positionNode = at.add(across.mul(p.y).mul(this.width).mul(s.w.mul(1.2).add(0.5)).mul(p.x.mul(0.85).add(0.15)));
    const vx = varying(p.x); const vv = varying(p.y); const vu = varying(u); const vs = varying(s.z); const vd = varying(length(cameraPosition.sub(at)));
    mat.colorNode = Fn(() => { const core = exp(vv.mul(vv).mul(-9)).add(float(1).sub(abs(vv)).mul(0.25)); const a = core.mul(pow(vx, 1.6)).mul(smoothstep(0.02, 0.2, vu)).mul(this.level).mul(smoothstep(1, 0.96, vu)).mul(smoothstep(0.7, 2.1, vd)); return vec4(mix(mix(vec3(1.9, 0.95, 0.42), vec3(0.3, 1.0, 2.8), smoothstep(0.1, 0.62, vu.add(vs.mul(0.2)))), rgb(HOT), pow(vx, 6)), a.clamp(0, 1)); })();
    this.mesh = piece('kamehameha-threads', g, mat, 12);
  }
}

// ---- the beam ----------------------------------------------------------------------------------------------------------------

/**
 * Two tubes, one in the other, along +z from 0 (the hands) to 1 (`length` m away): narrow at the hands, full a step farther, a round
 * swollen head. Radii are in units of the beam's radius, set by the mesh's own x / y scale.
 */
export class Beam {
  readonly mesh: Mesh; readonly level = f('ewaKamBeamLevel'); readonly time = f('ewaKamBeamTime');
  /** how far the head is (m), how long the mesh is (m), its radius (m); 0..1 thin at the end; 1: the head is still in the picture */
  readonly head = f('ewaKamBeamHead'); readonly span = f('ewaKamBeamSpan', 12); readonly wide = f('ewaKamBeamWide', 0.6); readonly bulb = f('ewaKamBeamBulb', 1);
  constructor() {
    const R = 40; const S = 72; const pos: number[] = []; const idx: number[] = [];
    for (const lane of [0, 1]) { const b = pos.length / 3; for (let i = 0; i <= S; i++) for (let j = 0; j <= R; j++) { pos.push(j / R, lane, i / S); if (i < S && j < R) { const q = b + i * (R + 1) + j; idx.push(q, q + 1, q + R + 1, q + R + 1, q + 1, q + R + 2); } } }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx);
    const mat = crisp(overlay('kamehameha-beam', true)); const p = N3(positionGeometry); const a = p.x.mul(TAU); const lane = p.y;
    // most of the rings stand at the two ends, where the shape turns
    const z = p.z.mul(p.z).mul(float(3).sub(p.z.mul(2))).mul(this.head); const back = this.head.sub(z);
    const root = float(1).sub(exp(z.mul(-2.6).div(this.wide.max(0.1)))).mul(0.86).add(0.14);
    const cap = sqrt(float(1).sub(pow(float(1).sub(back.div(this.wide.mul(1.7)).clamp(0, 1)), 2)).max(0)); const swell = exp(back.mul(-0.9).div(this.wide)).mul(0.95).mul(this.bulb).add(1);
    const wob = mx_noise_float(vec3(cos(a).mul(1.4), sin(a).mul(1.4), z.mul(1.1).sub(this.time.mul(13)))).mul(mix(float(0.07), float(0.17), lane));
    const rad = root.mul(cap).mul(swell).mul(wob.add(1)).mul(mix(float(0.56), float(1), lane)).mul(this.wide);
    mat.positionNode = vec3(cos(a).mul(rad), sin(a).mul(rad), z);
    // how squarely its skin looks at the lens: the core is thick in the middle, the sheath at its rim
    const eye = modelWorldMatrixInverse.mul(vec4(cameraPosition, 1)).xyz; const vV = varying(vec3(cos(a).mul(rad), sin(a).mul(rad), z).sub(eye));
    const vA = varying(a); const vL = varying(lane); const vZ = varying(z); const vB = varying(back);
    mat.colorNode = Fn(() => {
      const T = this.time; const around = vec2(cos(vA), sin(vA));
      const flow = mx_noise_float(vec3(around.mul(2.2), vZ.mul(0.9).sub(T.mul(17)))).mul(0.6).add(mx_noise_float(vec3(around.mul(6), vZ.mul(1.7).sub(T.mul(26)))).mul(0.4));
      const coil = pow(sin(vA.mul(2).add(vZ.mul(3.2)).sub(T.mul(31))).mul(0.5).add(0.5), 14); const coil2 = pow(sin(vA.mul(3).sub(vZ.mul(2.1)).add(T.mul(24))).mul(0.5).add(0.5), 20);
      const face = abs(dot(normalize(vec3(vV.x, vV.y, 0)), vec3(cos(vA), sin(vA), 0))).toVar();
      const nose = exp(vB.mul(-1.3).div(this.wide));
      const inner = mix(rgb(BLUE), rgb(HOT), smoothstep(-0.35, 0.25, flow)).mul(0.62); const outer = mix(rgb(DEEP), rgb(BLUE), smoothstep(-0.35, 0.45, flow)).mul(0.8).add(rgb(BLUE).mul(coil.mul(1.4))).add(rgb(HOT).mul(coil2.mul(0.35).add(smoothstep(0.3, 0.6, flow).mul(0.35))));
      const col = mix(mix(rgb(BLUE), inner, smoothstep(0.1, 0.75, face)), outer, vL).add(rgb(HOT).mul(nose.mul(0.5)));
      const s = mix(smoothstep(0, 0.6, face).mul(0.6), smoothstep(-0.45, 0.4, flow).mul(0.45).add(0.05).add(coil.mul(0.35)).mul(float(1.35).sub(face.mul(0.8))), vL).mul(this.level);
      return vec4(col, s.clamp(0, 1));
    })();
    this.mesh = piece('kamehameha-beam', g, mat, 11);
  }
}

// ---- the glare ---------------------------------------------------------------------------------------------------------------

/** A card over the lens: its white, falling away to blue from a point in the picture, and lines of speed that run out of that point. */
export class Glare {
  readonly mesh: Mesh; readonly white = f('ewaKamGlareWhite'); readonly speed = f('ewaKamGlareSpeed'); readonly time = f('ewaKamGlareTime'); readonly dark = f('ewaKamGlareDark');
  /** 1: the picture of the blow: pale all over, drawn in strokes of blue that run out of the point */
  readonly poster = f('ewaKamGlarePoster');
  /** the point, in picture heights from the middle; the picture's width in heights */
  readonly fx = f('ewaKamGlareX'); readonly fy = f('ewaKamGlareY'); readonly aspect = f('ewaKamGlareAspect', 1.78);
  constructor() {
    const mat = crisp(overlay('kamehameha-glare', false)); mat.depthTest = false;
    mat.colorNode = Fn(() => {
      const q = vec2(uv().x.sub(0.5).mul(this.aspect), uv().y.sub(0.5)); const p = q.sub(vec2(this.fx, this.fy)); const r = length(p); const a = atan(p.y, p.x);
      const n = mx_noise_float(vec3(cos(a).mul(17), sin(a).mul(17), r.mul(0.7).sub(this.time.mul(9)))); const ray = smoothstep(0.28, 0.6, n).mul(smoothstep(0.22, 0.8, r)).mul(this.speed);
      const w = smoothstep(this.white.mul(2.4), this.white.mul(2.4).sub(1.1), r).mul(step(0.001, this.white)); const col = mix(vec3(0.35, 1.0, 2.4), vec3(2.5, 2.7, 2.9), max(w, 0));
      const vig = this.dark.mul(smoothstep(0.2, 0.95, r)); const alpha = max(max(w.mul(0.97), ray.mul(0.65)), vig);
      const k = mx_noise_float(vec3(cos(a).mul(9), sin(a).mul(9), r.mul(0.25))).mul(0.6).add(mx_noise_float(vec3(cos(a).mul(31), sin(a).mul(31), r.mul(0.4).add(5))).mul(0.5)); const stroke = smoothstep(0.02, 0.4, k.add(r.mul(0.62)).sub(0.36)); const torn = smoothstep(0.3, 0.55, mx_noise_float(vec3(cos(a).mul(24), sin(a).mul(24), 3)).add(r.mul(0.28))).mul(smoothstep(0.3, 0.8, r));
      const blow = mix(mix(mix(vec3(1.06, 1.12, 1.14), vec3(0.3, 0.68, 1.08), smoothstep(0.1, 0.52, r)), vec3(0.035, 0.2, 0.72), stroke.mul(smoothstep(0.12, 0.6, r))), vec3(0.002, 0.014, 0.1), torn);
      const base = vec4(mix(vec3(0), col, max(w, ray).div(max(alpha, 1e-3)).clamp(0, 1)), alpha.clamp(0, 1)); 
      return mix(base, vec4(blow, 1), this.poster);
    })();
    this.mesh = piece('kamehameha-glare', new PlaneGeometry(1, 1), mat, 40);
  }
}

