/**
 * The film of Chainbreaker, Titanox's signature move (films/film.ts: the clock every film shares):
 *
 *   0     the cut-in band. Behind it the floor falls out of the world: from above, a red giant hung in the middle of a web of golden chains
 *   1100  the heart, close: the diamond beats, and with every beat light runs out along the chains; up to the lowered face
 *   1480  from the floor: it hauls on them with everything it has, and is torn back (1820)
 *   1860  along a chain: link after link takes the strain and glows, towards the wrist
 *   2150  the face: it does not let go this time; faster and faster the heart
 *   2550  everything stops. One link fills the picture, and a crack runs through it (2590)
 *   2700  all of them burst at once; gold flies past the lens, slowly
 *   2960  what the foe sees: a ward of pale hexagons comes up, and through it the giant, and the fist
 *   3200  it lands (the damage frame): the walls red, the giant black before them, the ward in pieces
 *   3290  beside them: the floor goes, dust stands up, the links rain down
 *   3700  behind it, free, in the light that falls from above
 *   4300  the lens goes home, there at 4900
 *
 * One flash, and it is red.
 */
import { Matrix4, Quaternion, Vector3 } from 'three/webgpu';
import type { Mesh, MeshBasicNodeMaterial } from 'three/webgpu';
import type { CinemaDeps, CinemaSet, Grade } from '../cinema.js';
import { PH, alphaOf, clamp01, easeIn, easeOut, env, lerp, linInto, recipe, rng, seg } from '../signatureKit.js';
import type { SigUserData } from '../signatureKit.js';
import { Abyss, Haze, Links, Shaft, Slabs, Thrust, Ward } from './chainsKit.js';
import { FILM, Film, UP, smooth } from './film.js';
import type { Hit } from './film.js';
import { DustRing, Mover, beforeLens } from './sunbreakerKit.js';

const C = Object.freeze({
  heaveMs: 1480, tornMs: 1820, alongMs: 1860, faceMs: 2150, hushMs: 2550, crackMs: 2590, freeMs: FILM.releaseMs, foeMs: 2960, hitMs: FILM.impactMs, wideMs: 3290, standMs: 3700,
  beats: [420, 800, 1160, 1420, 1660, 1880, 2080, 2240, 2380, 2490] as const,
  /** chains on the body and the colossal ones behind it, and the links of each */
  held: 8, links: 18, giant: 6, giants: 9,
});
const COUNT = C.held * C.links + C.giant * C.giants;
/** The chain and the link that break first. */
const WEAK = { chain: 0, link: 5 };

const GRIT = recipe('film_chains_grit', [
  PH({ motion: 'fall', count: 90, color: '#c89a5a', color2: '#5a3018', shape: 'pixel', size: 0.06, sizeEnd: 0.7, lifeMs: 800, spreadMs: 260, radius: 1.7, height: 1.5, gravity: 7, speed: 1.2, drag: 0.4, intensity: 1.1 }),
], 0.2);
const BURST = recipe('film_chains_burst', [
  PH({ motion: 'burst', count: 210, color: '#ff8a1a', color2: '#ffe6a0', shape: 'streak', size: 0.13, sizeEnd: 0.1, lifeMs: 900, spreadMs: 30, speed: 9, drag: 1.5, gravity: 4, height: 0.6, intensity: 3 }),
  PH({ motion: 'rise', count: 90, color: '#ff3a12', color2: '#ffb050', shape: 'pixel', size: 0.07, sizeEnd: 0.3, lifeMs: 1100, spreadMs: 500, radius: 1.5, height: 0.1, gravity: -3, speed: 2, swirl: 1, intensity: 2.4 }),
], 0.8);
const BLOW = { ...recipe('film_chains_blow', [
  PH({ motion: 'burst', count: 220, color: '#ff3a14', color2: '#ffdca0', shape: 'streak', size: 0.18, sizeEnd: 0.05, lifeMs: 800, spreadMs: 40, speed: 12, drag: 1.7, gravity: 5, height: 0.45, intensity: 3.1 }),
  PH({ motion: 'rise', count: 120, color: '#8a5a34', color2: '#3a1c10', shape: 'disc', size: 0.34, sizeEnd: 2.4, lifeMs: 1300, spreadMs: 200, radius: 1.2, height: 0.05, gravity: 1, speed: 2.6, drag: 1.6, intensity: 0.4 }),
], 1), chroma: { amount: 0.022, ms: 280 } };

const _a = new Vector3(); const _b = new Vector3(); const _c = new Vector3(); const _o = new Vector3(); const _q = new Quaternion(); const _r = new Quaternion(); const _m = new Matrix4(); const _s = new Vector3(); const X = new Vector3(1, 0, 0); const _hide = new Matrix4().makeScale(0, 0, 0);

export class ChainbreakerFilm extends Film {
  private readonly abyss = new Abyss(); private readonly slabs = new Slabs(); private readonly chains = new Links(COUNT); private readonly shaft = new Shaft();
  private readonly ward = new Ward(); private readonly thrust = new Thrust(); private readonly haze = new Haze(); private readonly dust = new DustRing('chains-dust', [0.1, 0.045, 0.03], [0.8, 0.26, 0.1], 1.2);
  private readonly core: Mesh; private readonly spark: Mesh;
  private readonly me = new Mover(); private readonly it = new Mover();
  /** every link where it hung when the chains burst: place, turn, size; and the way it flies, how it tumbles */
  private readonly at0 = new Float32Array(COUNT * 3); private readonly turn0 = new Float32Array(COUNT * 4); private readonly size0 = new Float32Array(COUNT); private readonly seeds: Float32Array;
  private readonly far = Array.from({ length: C.held }, () => new Vector3()); private readonly near = Array.from({ length: C.held }, () => new Vector3());
  private readonly heartAt = new Vector3(); private readonly head = new Vector3(); private readonly fist = new Vector3(); private readonly here = new Vector3(); private readonly weakAt = new Vector3(); private readonly weakDir = new Vector3(1, 0, 0);
  private reach = 3; private weakSize = 0.5;

  constructor(d: CinemaDeps, grade: Grade, set: CinemaSet) {
    super(d, grade, set, 'chains');
    const r = rng(0xc4a1); this.seeds = Float32Array.from({ length: COUNT * 4 }, () => r());
    this.core = set.flares.mesh('chains-core'); this.spark = set.flares.mesh('chains-spark');
    linInto('#ff3a10', 2.6, (this.core.userData as unknown as SigUserData).sigColor); linInto('#ffb050', 2.4, (this.spark.userData as unknown as SigUserData).sigColor);
    this.root.add(this.abyss.mesh, this.slabs.mesh, this.chains.mesh, this.chains.fine, this.shaft.mesh, this.ward.mesh, this.thrust.mesh, this.dust.mesh, this.core, this.spark, this.haze.mesh);
    this.hideAll();
  }

  protected open(): void {
    const c = this.d.center; const g = this.slabs;
    this.abyss.mesh.position.copy(c); this.abyss.mesh.scale.setScalar(FILM.skyM);
    g.mesh.position.copy(this.A).addScaledVector(this.fw, Slabs.HALF * 0.3); g.mesh.position.y = Math.min(this.A.y, this.D.y) + 0.03; g.mesh.rotation.set(0, Math.atan2(-this.fw.z, this.fw.x), 0); g.mesh.scale.set(Slabs.HALF, 1, Slabs.HALF);
    g.foe.value = this.dist; g.reach.value = this.h * 1.15;
    this.shaft.mesh.position.copy(this.A); this.shaft.mesh.scale.set(this.h * 0.95, 12, this.h * 0.95);
    this.reach = Math.max(this.dist * 0.3, this.dist - 0.5 * this.h - 0.16 * this.dh);
    // where the held chains come from: wrists out to the sides and up, or back and high; ankles out along the floor
    const F = this.far; const R = 7.6;
    for (let i = 0; i < 2; i++) {
      // 0 is the lens' side
      const e = i === 0 ? 1 : -1; const y = this.A.y;
      this.at(0.9, 6.9 * e, 0, F[i]!).setY(y + this.h * 0.62 + 2.6); this.at(-5.2, 3.6 * e, 0, F[i + 2]!).setY(y + this.h * 0.62 + 4.4);
      this.at(-1.8, 6.2 * e, 0, F[i + 4]!).setY(y + 0.35); this.at(-5.6, 1.6 * e, 0, F[i + 6]!).setY(y + this.h * 0.6 + 1.6);
    }
    for (const p of F) { _a.subVectors(p, c); const l = _a.length(); if (l > R) p.copy(c).addScaledVector(_a, R / l); }
    this.me.begin(this.user, c); this.it.begin(this.foe, c);
  }

  protected shoot(t: number, hit: Hit): void {
    const s = t / 1000;
    this.move(t); this.aim(); this.hang(t, s); this.lens(t); this.world(t, s, hit); this.strike(t, s, hit);
  }

  // ---- the bodies ----------------------------------------------------------------------------------------------------------

  private move(t: number): void {
    let k = 0; let up = 0;
    if (t > 2870 && t < C.standMs) { const q = seg(t, 2870, C.hitMs - 6); k = this.reach * q * q * (1.6 - 0.6 * q); up = Math.sin(Math.min(1, q) * Math.PI) * 0.09 * this.h; }
    this.here.copy(this.A).addScaledVector(this.fw, k); this.here.y += up;
    this.me.by(_o.copy(this.fw).multiplyScalar(k).setY(up));
    // the lens stands where the foe does until the fist is there; then the blow pushes it over the floor
    let j = t >= C.hushMs - 60 && t < C.hitMs ? 7 : 0;
    if (t >= C.hitMs && t < C.standMs) j = Math.min(0.5 * this.dh, 0.9) * easeOut(seg(t, C.hitMs, C.hitMs + 260));
    this.it.by(_o.copy(this.fw).multiplyScalar(j));
  }

  private aim(): void {
    const h = this.h; const y = this.here.y; const N0 = this.near;
    if (!this.joint('core', this.heartAt)) this.heartAt.copy(this.here).addScaledVector(this.fw, 0.16 * h).setY(y + 0.62 * h);
    if (!this.joint('head', this.head)) this.head.copy(this.here).addScaledVector(this.fw, 0.1 * h).setY(y + 0.82 * h); else this.head.addScaledVector(this.fw, 0.09 * h);
    if (this.joint('handR', this.fist) && this.joint('foreR', _a)) this.fist.addScaledVector(_a.subVectors(this.fist, _a), 0.45); else this.fist.copy(this.here).addScaledVector(this.fw, 0.45 * h).setY(y + 0.5 * h);
    // which of its hands is on the lens' side: its right is along rt
    const side = this.s > 0 ? 'R' : 'L'; const other = this.s > 0 ? 'L' : 'R';
    for (let i = 0; i < 2; i++) {
      const n = i === 0 ? side : other; const e = i === 0 ? 1 : -1;
      if (!this.joint(`hand${n}`, N0[i]!)) this.at(0.1 * h, 0.45 * h * e, 0.62 * h, N0[i]!);
      N0[i + 2]!.copy(N0[i]!);
      if (!this.joint(`foot${n}`, N0[i + 4]!)) this.at(0, 0.22 * h * e, 0.1 * h, N0[i + 4]!);
      if (!this.joint('chest', N0[i + 6]!)) this.at(0, 0, 0.6 * h, N0[i + 6]!);
      N0[i + 6]!.addScaledVector(this.fw, -0.1 * h).addScaledVector(this.rt, 0.14 * h * e * this.s); N0[i + 6]!.y += 0.12 * h;
    }
  }

  // ---- the chains ----------------------------------------------------------------------------------------------------------

  /** How hard it pulls: 0 slack … 1. */
  private strain(t: number): number { return t >= C.freeMs ? 0 : Math.max(0.75 * env(t, C.heaveMs, 1700, C.tornMs - 20, C.tornMs + 40), 0.1 * env(t, 300, 700, 1400, 1480), easeIn(seg(t, 1960, 2500)) * 0.75 + 0.25 * seg(t, 1960, 2100)); }
  /** What is left of the light of each beat at `u` links from the heart. */
  private pulseAt(t: number, u: number): number {
    let k = 0;
    for (const b of C.beats) { const q = (t - b) / 1000; if (q < 0 || q > 0.55) continue; const x = (q * 44 - u) / 1.5; k = Math.max(k, Math.exp(-x * x) * (1 - q / 0.55)); }
    return k;
  }

  private hang(t: number, s: number): void {
    const im = this.chains.mesh; const level = seg(t, 60, 300); im.visible = level > 0.01 && t < FILM.homeMs + 420;
    const fine = this.chains.fine; fine.visible = im.visible && t >= C.hushMs && t < C.freeMs;
    if (!im.visible) return;
    const heat = this.chains.heat; const pull = this.strain(t); const h = this.h; let n = 0;
    if (t < C.freeMs) {
      const still = t >= C.hushMs;
      for (let c = 0; c < C.held; c++) {
        const a = this.near[c]!; const b = this.far[c]!; const len = a.distanceTo(b); const step = len / (C.links - 0.5); const size = step / 0.66; const sag = len * (0.075 * (1 - pull) + 0.006);
        for (let i = 0; i < C.links; i++, n++) {
          const u = (i + 0.35) / C.links; const shake = still ? 0 : pull * 0.018 * h * Math.sin(u * Math.PI) * Math.sin(s * 88 + i * 1.9 + c); const q = n * 4;
          _a.copy(a).lerp(b, u); _a.y += -4 * sag * u * (1 - u) + shake;
          _b.subVectors(b, a); _b.y += -4 * sag * (1 - 2 * u); _b.normalize();
          if (c === WEAK.chain) {
            // the lens comes close to this one: its links lie by turns on edge and broadside to it, whichever side it is on
            _c.copy(this.fw).addScaledVector(_b, -this.fw.dot(_b)).normalize(); if (i % 2 === WEAK.link % 2) { _o.crossVectors(_b, _c); if (_o.y < 0) _o.negate(); _c.copy(_o); }
            _q.setFromRotationMatrix(_m.makeBasis(_b, _o.crossVectors(_c, _b), _c)).multiply(_r.setFromAxisAngle(X, 0.2));
          } else { _q.setFromUnitVectors(X, _b); _q.multiply(_r.setFromAxisAngle(X, (i % 2) * (Math.PI / 2) + 0.25 * Math.sin(i * 1.7 + c))); }
          const close = c === WEAK.chain ? i - WEAK.link + 2 : -1; const own = fine.visible && close >= 0 && close < Links.FINE;
          this.put(n, _a, _q, size); if (own) { fine.setMatrixAt(close, _m); im.setMatrixAt(n, _hide); }
          let hot = this.pulseAt(t, i) * 0.72 + clamp01((pull - 0.25 - 0.6 * this.seeds[q]!) * 2.2) * 0.7 * (1 - 0.55 * u) * (still ? 0.5 : 1);
          if (c === WEAK.chain && i === WEAK.link) { this.weakAt.copy(_a); this.weakDir.copy(_b); this.weakSize = size; if (t > C.hushMs - 20) hot = 2 + 0.35 * seg(t, C.crackMs, C.freeMs); }
          heat.setX(n, hot); if (own) this.chains.fineHeat.setX(close, hot);
        }
      }
      if (fine.visible) { fine.instanceMatrix.needsUpdate = true; this.chains.fineHeat.needsUpdate = true; }
      // the colossal ones: across the dark behind it and over it, never on the lens' side
      for (let c = 0; c < C.giant; c++) {
        const e = this.seeds[c * 4 + 1]!; const w = 1.25 + 0.5 * e;
        // round its back from one side to the other: each leans out of the floor and is lost overhead
        const g = (c / (C.giant - 1)) * 2 - 1; const ang = g * 1.35 + 0.35; const out = 5.2 + 1.5 * (c % 2); const lean = (g < 0 ? -1 : 1) * (0.55 + 0.35 * e);
        _c.copy(this.fw).multiplyScalar(-Math.cos(ang)).addScaledVector(this.rt, -this.s * Math.sin(ang)); _o.copy(this.fw).multiplyScalar(Math.sin(ang)).addScaledVector(this.rt, -this.s * Math.cos(ang));
        for (let i = 0; i < C.giants; i++, n++) {
          const along = (i - 1.5) * w * 0.9;
          _a.copy(this.d.center).addScaledVector(_c, out - 0.05 * along * along * 0.4).addScaledVector(_o, lean * along * 0.75 - lean * 1.2).setY(this.A.y + 0.4 + along * 0.8);
          _s.copy(_o).multiplyScalar(lean * 0.75).addScaledVector(_c, -0.04 * along).setY(0.8).normalize();
          _q.setFromUnitVectors(X, _s); _q.multiply(_r.setFromAxisAngle(X, (i % 2) * (Math.PI / 2) + e)); this.put(n, _a, _q, w * 1.35);
          heat.setX(n, this.pulseAt(t, 14 + Math.abs(i - 4) * 2) * 0.2);
        }
      }
    } else {
      // free: thrown out of the middle; fast, then nearly still for the lens, then on
      const q = (t - C.freeMs) / 1000; const slow = q < 0.05 ? q * 3.4 : q < 0.25 ? 0.17 + (q - 0.05) * 0.22 : 0.214 + (q - 0.25) * 1.05; const floor = this.A.y + 0.06;
      for (; n < COUNT; n++) {
        const i = n * 4; const big = n >= C.held * C.links; const s0 = this.seeds[i]!; const s1 = this.seeds[i + 1]!; const s2 = this.seeds[i + 2]!; const s3 = this.seeds[i + 3]!; const size = this.size0[n]!;
        _a.set(this.at0[n * 3]!, this.at0[n * 3 + 1]!, this.at0[n * 3 + 2]!); _b.copy(_a).sub(this.A); _b.y -= 0.6 * h; const r = Math.max(0.5, _b.length()); _b.divideScalar(r);
        if (big && t >= C.standMs) { im.setMatrixAt(n, _hide); continue; }     // by then they lie in the dark behind the lens
        const v = big ? 1.5 + 1.2 * s0 : (7.5 * (0.45 + s0)) / (0.6 + 0.2 * r); const lag = big ? Math.max(0, slow - 0.15 - 0.3 * s1) : slow;
        _b.multiplyScalar(v).addScaledVector(this.fw, big ? (s1 - 0.25) * 0.7 : s1 > 0.66 ? 9 + 10 * s0 : (s1 - 0.25) * 3.4).addScaledVector(this.rt, big ? -1.4 * s2 * this.s : (s2 - 0.5) * 2.8); _b.y += (big ? -0.3 : 1.8 + 2.2 * s3);
        _a.addScaledVector(_b, lag * (1 - 0.18 * Math.min(1, lag))); _a.y -= 4.6 * lag * lag;
        let spin = lag * (4 + 9 * s2); const low = floor + size * 0.09;
        if (_a.y < low) { const over = low - _a.y; _a.y = low + Math.abs(Math.sin(Math.min(Math.PI, over * 2.4))) * 0.12 * size * Math.exp(-over); spin = spin * 0.4 + 2; }
        if (big && t >= C.wideMs && _o.subVectors(_a, this.d.center).dot(this.rt) * this.s > 1.5) { im.setMatrixAt(n, _hide); continue; }     // nor between the lens and the blow
        _q.set(this.turn0[i]!, this.turn0[i + 1]!, this.turn0[i + 2]!, this.turn0[i + 3]!); _s.set(s0 - 0.5, s1 - 0.5, s3 - 0.5).normalize(); _r.setFromAxisAngle(_s, spin); _q.premultiply(_r);
        const gone = 1 - seg(t, FILM.homeMs - 150 + 300 * s1, FILM.homeMs + 120 + 300 * s1);
        _m.compose(_a, _q, _s.setScalar(size * Math.max(1e-4, gone))); im.setMatrixAt(n, _m);
        heat.setX(n, (big ? 0.15 : 0.9) * Math.exp(-q / 0.32) * (0.4 + 0.6 * s3));
      }
    }
    im.instanceMatrix.needsUpdate = true; heat.needsUpdate = true;
  }
  private put(n: number, at: Vector3, q: Quaternion, size: number): void {
    _m.compose(at, q, _s.setScalar(size)); this.chains.mesh.setMatrixAt(n, _m);
    at.toArray(this.at0, n * 3); q.toArray(this.turn0, n * 4); this.size0[n] = size;
  }

  // ---- the dark ------------------------------------------------------------------------------------------------------------

  private world(t: number, s: number, hit: Hit): void {
    const d = this.d; const a = this.abyss; const g = this.slabs; const k = this.chains; const z = this.haze;
    const still = seg(t, C.hushMs, C.hushMs + 30) * (1 - seg(t, C.freeMs - 8, C.freeMs)); const flow = t < C.hushMs ? s : t < C.freeMs ? C.hushMs / 1000 : s;
    for (const u of [a.time, g.time, k.time, this.shaft.time, this.ward.time, this.thrust.time, this.dust.time, z.time]) u.value = flow;
    const level = env(t, 40, 340, FILM.homeMs + 40, FILM.homeMs + 470);
    // the heart: a quick rise and a slow fall with every beat
    let beat = 0; let since = 9; for (const b of C.beats) if (t >= b) { const q = (t - b) / 1000; beat = Math.exp(-q / 0.13) * Math.min(1, q / 0.02) * (b < 1100 ? 0.6 : b < 1700 ? 1 : 0.38); since = q; }     // the late, quick ones glow on rather than flash
    const free = t >= C.freeMs ? Math.exp(-(t - C.freeMs) / 420) : 0; const flare = t >= C.freeMs ? Math.exp(-(t - C.freeMs) / 45) : 0; const land = t >= C.hitMs ? Math.exp(-(t - C.hitMs) / 380) : 0; const pull = this.strain(t);
    const heart = (0.16 + 0.75 * beat + 0.45 * pull) * (1 - 0.8 * still) * (t < C.freeMs ? 1 : 0) + (t >= C.freeMs ? 0.35 + 1.1 * free + 0.8 * land : 0);
    a.level.value = level; a.mesh.visible = level > 0.002; a.heart.value = heart; a.open.value = 0.35 + 0.65 * smooth(seg(t, C.wideMs, C.standMs + 200)); a.flash.value = t >= C.hitMs && t < C.wideMs - 20 ? 1 : 0;
    g.level.value = level; g.mesh.visible = a.mesh.visible; g.heart.value = heart; g.shaft.value = (0.6 + 0.6 * smooth(seg(t, C.wideMs, C.standMs + 200))) * (1 - 0.4 * still); g.flash.value = a.flash.value; g.me.value = _a.subVectors(this.here, this.A).dot(this.fw);
    g.press.value = Math.max(0.55 * env(t, C.heaveMs, C.tornMs, 9e3, 9e3), easeOut(seg(t, 2000, 2500))); g.heat.value = env(t, C.freeMs, C.freeMs + 40, C.standMs, FILM.homeMs + 200); g.burst.value = easeOut(seg(t, C.hitMs, C.hitMs + 260)) * Math.max(2.6, this.h * 1.05);
    g.pulse.value = since * 9; g.beat.value = t < C.freeMs ? Math.exp(-since / 0.22) : 0;
    k.heartAt.value.copy(this.heartAt); k.heart.value = heart * 1.3; k.key.value = (1 - 0.45 * still) * (t < C.freeMs ? 1 : 1.25); k.crack.value = easeOut(seg(t, C.crackMs, C.crackMs + 90));
    this.shaft.level.value = level * (1 - a.flash.value) * (0.2 + 0.4 * smooth(seg(t, C.wideMs + 100, C.standMs + 200))) * (1 - 0.5 * still); this.shaft.mesh.visible = this.shaft.level.value > 0.004;

    const cam = d.rig.camera; const f = this.core; f.position.copy(this.heartAt).addScaledVector(_a.subVectors(cam.position, this.heartAt).normalize(), 0.03 * this.h); f.quaternion.copy(cam.quaternion);
    f.scale.setScalar(this.h * (0.13 + 0.2 * beat + 0.1 * pull + 0.12 * free + 0.7 * flare)); alphaOf(f, level * (1 - still) * (0.22 + (t < C.heaveMs ? 0.22 : 0.45) * beat + 0.2 * pull + 0.35 * free + 0.6 * flare) * (t > C.hitMs ? 0.35 : 1));
    const p = this.spark; p.position.copy(this.weakAt).addScaledVector(_a.subVectors(cam.position, this.weakAt).normalize(), this.weakSize * 0.2); p.quaternion.copy(cam.quaternion); const sp = t >= C.crackMs && t < C.freeMs ? Math.exp(-(t - C.crackMs) / 45) : 0; p.scale.setScalar(this.weakSize * (0.2 + 0.9 * sp)); alphaOf(p, sp * 0.9);

    for (const b of C.beats) if (hit(b) && b > 1100) d.rig.shake(0.05 + 0.1 * seg(b, 1100, 2500), 90);
    if (hit(C.heaveMs + 120)) { this.burst(GRIT, 'user', 900); d.rig.shake(0.16, 300); }
    if (hit(C.tornMs)) { this.burst(GRIT, 'user', 700); d.rig.shake(0.5, 220); }
    if (hit(2160)) { this.burst(GRIT, 'user', 900); d.rig.shake(0.24, 380); }
    if (hit(C.freeMs)) { this.burst(BURST, 'user', 900); d.rig.shake(0.95, 420); }

    const dark = env(t, 60, 420, FILM.homeMs - 60, FILM.homeMs + 520);
    d.beacons(env(t, 200, 700, FILM.homeMs - 100, FILM.homeMs + 450), 1.4, 0.3, 0.06, 0.25 + 1.2 * beat * (t < C.freeMs ? 1 : 0) + 1.6 * free + land);
    if (a.flash.value > 0) this.grade(1, 0.22, 0.25); else this.grade(dark, lerp(0.6, 0.3, still) + 0.1 * beat + 0.28 * free + 0.2 * land + 0.14 * seg(t, C.wideMs, C.standMs + 200), 0.6);
    z.close.value = (0.5 * beat * (t < C.freeMs ? 1 : 0) + 0.3 * pull) * (1 - still); z.level.value = 0.75 * env(t, C.wideMs - 10, C.wideMs + 120, 3450, 3900);
  }

  // ---- the blow ------------------------------------------------------------------------------------------------------------

  private strike(t: number, s: number, hit: Hit): void {
    const h = this.h; const w = this.ward; const dh = this.dh;
    w.level.value = t >= C.foeMs && t < C.standMs ? 1 : 0; w.mesh.visible = w.level.value > 0;
    if (w.mesh.visible) {
      // its middle stands round the foe and it looks at the titan
      const r = Math.max(0.95, 0.62 * dh); w.mesh.position.copy(this.D).addScaledVector(this.fw, 1.25 * r - 0.2 * dh - 0.03 * h); w.mesh.position.y += Math.max(0.55 * dh, 0.34 * h); _m.lookAt(this.here, w.mesh.position, UP); w.mesh.quaternion.setFromRotationMatrix(_m);
      w.mesh.scale.setScalar(r * 1.25); w.grow.value = easeOut(seg(t, C.foeMs, C.foeMs + 150)); w.strain.value = easeIn(seg(t, 3110, C.hitMs)); w.burst.value = Math.max(0, (t - C.hitMs + 6) / 1000) * (t < C.wideMs ? 1 : 1.2);
    }
    const th = this.thrust; th.level.value = env(t, 3010, 3090, C.hitMs + 30, C.wideMs + 120) * 0.85; th.mesh.visible = th.level.value > 0.004;
    if (th.mesh.visible) { _a.copy(this.fw); th.mesh.position.copy(this.fist).addScaledVector(_a, 0.12 * h); _m.lookAt(_a, _b.set(0, 0, 0), UP); th.mesh.quaternion.setFromRotationMatrix(_m); th.mesh.scale.set(0.24 * h, 0.24 * h, 1.15 * h); }
    if (hit(C.hitMs)) { this.burst(BLOW, 'foe', 900); this.d.rig.shake(1.0, 460); }
    if (hit(C.wideMs)) this.d.rig.shake(0.6, 700);
    const run = seg(t, C.hitMs + 10, C.hitMs + 820); const r = this.dust; r.mesh.position.copy(this.D); const wide = 0.5 + easeOut(run) * 6.6; r.mesh.scale.set(wide, lerp(1.1, 0.6, run) * Math.min(2, h * 0.5), wide); r.level.value = run > 0 ? 1 - run : 0; r.mesh.visible = run > 0 && run < 1;
    void s;
  }

  // ---- the lens ------------------------------------------------------------------------------------------------------------

  private lens(t: number): void {
    const c = this.d.rig.cine; const h = this.h; const L = this.dist;
    if (t < FILM.leadMs) {
      const k = smooth(seg(t, 0, FILM.leadMs));
      this.at(lerp(0.95, 1.2, k) * h, lerp(0.75, 0.9, k) * h, Math.min(6.6, lerp(1.6, 1.0, k) * h), c.pos); this.at(0, 0, lerp(0.42, 0.55, k) * h, c.look); c.fov = lerp(60, 50, k); c.roll = lerp(0.16, 0.02, k) * this.s;
    } else if (t < C.heaveMs) {
      const k = smooth(seg(t, FILM.leadMs + 120, C.heaveMs));
      c.pos.copy(this.heartAt).addScaledVector(this.fw, lerp(0.3, 0.44, k) * h).addScaledVector(this.rt, lerp(0.05, 0.16, k) * h * this.s); c.pos.y += lerp(0.0, -0.05, k) * h;
      c.look.copy(this.heartAt).lerp(this.head, k * 0.86); c.fov = lerp(30, 42, k); c.roll = 0.05 * this.s * (1 - k);
    } else if (t < C.alongMs) {
      const k = easeOut(seg(t, C.heaveMs, C.tornMs)); const torn = easeOut(seg(t, C.tornMs - 10, C.alongMs));
      this.at(lerp(1.15, 1.0, k) * h + 0.16 * torn * h, 0.34 * h, 0.05 * h, c.pos); this.at(0, 0, lerp(0.6, 0.66, k) * h, c.look); c.fov = lerp(66, 74, k); c.roll = lerp(-0.05, 0.02, k) * this.s + 0.06 * torn * this.s;
    } else if (t < C.faceMs) {
      // along the chain on the lens' side, towards the wrist
      const k = seg(t, C.alongMs, C.faceMs); const a = this.near[0]!; const b = this.far[0]!;
      c.pos.copy(a).lerp(b, lerp(0.62, 0.44, k)).addScaledVector(this.fw, 0.17 * h); c.pos.y += 0.07 * h; c.look.copy(a).lerp(this.head, 0.25 + 0.25 * k); c.fov = lerp(50, 44, k); c.roll = lerp(0.1, -0.02, k) * this.s;
    } else if (t < C.hushMs) {
      const k = seg(t, C.faceMs, C.hushMs); const e = smooth(k);
      c.pos.copy(this.head).addScaledVector(this.fw, lerp(0.66, 0.42, easeIn(k) * 0.5 + 0.5 * k) * h).addScaledVector(this.rt, lerp(0.36, 0.1, e) * h * this.s); c.pos.y += lerp(-0.16, -0.05, e) * h; c.look.copy(this.head).lerp(this.heartAt, lerp(0.3, 0.02, e)); c.fov = lerp(50, 38, k); c.roll = lerp(-0.1, 0.05, e) * this.s;
    } else if (t < C.freeMs) {
      // one link
      const k = seg(t, C.hushMs, C.freeMs); const l = this.weakSize; _a.copy(this.weakDir); _b.copy(this.fw).addScaledVector(_a, -this.fw.dot(_a)).normalize(); _c.crossVectors(_a, _b); if (_c.y < 0) _c.negate();
      c.pos.copy(this.weakAt).addScaledVector(_b, lerp(1.55, 1.4, k) * l).addScaledVector(_c, 0.35 * l).addScaledVector(_a, 0.35 * l); c.look.copy(this.weakAt).addScaledVector(_a, -0.1 * l); c.fov = lerp(44, 40, k); c.roll = 0.12 * this.s;
    } else if (t < C.foeMs) {
      const k = seg(t, C.freeMs, C.foeMs); const e = easeOut(k);
      this.at(lerp(0.95, 1.5, e) * h, lerp(0.3, 0.42, e) * h, lerp(0.34, 0.26, e) * h, c.pos); this.at(0, 0, lerp(0.64, 0.56, e) * h, c.look); c.fov = lerp(70, 58, e); c.roll = lerp(-0.1, 0.03, e) * this.s;
    } else if (t < C.hitMs) {
      // what the foe sees
      const k = seg(t, C.foeMs, C.hitMs);
      c.pos.copy(this.D).addScaledVector(this.fw, 0.1 * this.dh + 0.3 * h).addScaledVector(this.rt, 0.12 * h * this.s).setY(this.A.y + Math.max(0.3 * h, 0.5 * this.dh)); c.look.copy(this.here).lerp(this.fist, easeIn(k)).setY(lerp(this.A.y + 0.56 * h, this.fist.y, easeIn(k))); c.fov = lerp(54, 72, easeIn(k)); c.roll = lerp(0.02, -0.14, k) * this.s;
    } else if (t < C.wideMs) {
      // the print the hitstop holds: the giant over the foe, the ward going
      this.at(L - 0.06 * h, Math.max(0.92 * h, 0.5 * this.dh + 0.55 * h), 0.06 * h, c.pos); _o.copy(this.here).lerp(this.D, 0.42); c.look.copy(_o).setY(this.A.y + 0.45 * h); c.fov = 68; c.roll = -0.13 * this.s;
      _a.copy(this.D).setY(this.A.y + Math.max(0.5 * this.dh, 0.34 * h)).sub(c.pos).normalize(); this.toSky(c.pos, _a, this.abyss.at.value);
    } else if (t < C.standMs) {
      const k = seg(t, C.wideMs, C.standMs); const e = easeOut(k); _o.copy(this.here).lerp(this.D, 0.5);
      c.pos.copy(_o).addScaledVector(this.rt, Math.max(3.2, lerp(1.05, 1.3, e) * h) * this.s).addScaledVector(this.fw, lerp(-0.1, -0.5, e) * h).setY(this.A.y + lerp(0.1, 0.22, e) * h); c.look.copy(_o).setY(this.A.y + 0.42 * h); c.fov = lerp(64, 58, e); c.roll = lerp(0.1, 0, e) * this.s;
    } else {
      const k = seg(t, C.standMs, FILM.homeMs + 300);
      this.at(lerp(-0.72, -0.95, k) * h, lerp(0.86, 1.0, k) * h, lerp(0.07, 0.2, k) * h, c.pos); this.at(L * 0.5, 0, lerp(0.76, 0.56, smooth(k)) * h, c.look); c.fov = lerp(60, 52, k); c.roll = -0.03 * this.s * (1 - k);
    }
  }
  /** Where a ray leaves the sphere of the dark (unit, from its middle). */
  private toSky(from: Vector3, dir: Vector3, out: Vector3): void { _b.subVectors(from, this.abyss.mesh.position).divideScalar(FILM.skyM); const b = _b.dot(dir); out.copy(_b).addScaledVector(dir, -b + Math.sqrt(Math.max(0, b * b - _b.lengthSq() + 1))).normalize(); }

  protected override last(t: number): void {
    const z = this.haze; const c = this.d.rig.cine; const cam = this.d.rig.camera; z.mesh.visible = (z.level.value > 0.004 || z.close.value > 0.004) && t < FILM.homeMs + 300;
    if (!z.mesh.visible) return;
    beforeLens(z.mesh, c, cam, t < C.standMs ? this.D : this.here, _a); z.aspect.value = cam.aspect; z.fx.value = Math.max(-2, Math.min(2, _a.x)); z.fy.value = Math.max(-2, Math.min(2, _a.y));
  }

  override end(): void { this.me.back(); this.it.back(); super.end(); }

  protected hideAll(): void {
    for (const m of [this.abyss.mesh, this.slabs.mesh, this.chains.mesh, this.chains.fine, this.shaft.mesh, this.ward.mesh, this.thrust.mesh, this.dust.mesh, this.haze.mesh]) m.visible = false;
    alphaOf(this.core, 0); alphaOf(this.spark, 0);
  }

  dispose(): void {
    for (const m of [this.abyss.mesh, this.slabs.mesh, this.shaft.mesh, this.ward.mesh, this.thrust.mesh, this.haze.mesh]) { m.geometry.dispose(); (m.material as MeshBasicNodeMaterial).dispose(); }
    this.chains.dispose(); this.dust.dispose();
  }
}
