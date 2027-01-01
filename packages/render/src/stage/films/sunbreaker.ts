/**
 * The film of the Sunbreaker Barrage, Sunjaw's signature move (films/film.ts: the clock every film shares):
 *
 *   0     the cut-in band. Behind it a white-hot desert comes up, an enormous sun low behind the brawler, the air trembling
 *   1100  the face, close: it laughs, the sun a halo round its mane
 *   1480  from the sand: it throws its arms wide before the whole sun
 *   1800  the knuckles meet. The light jumps, and the sun begins to come apart
 *   2060  before it: ropes of plasma are pulled out of the sun into its fists, and dusk falls over the desert
 *   2550  everything stops: over the foe's shoulder, two small suns burning in the dark
 *   2700  it goes: the lens rides along low behind it, the sand melting under the fists
 *   2850  round them both while five blows land (2900, 2960, 3020, 3080, 3140), a storm of fists made of light
 *   3150  into the last fist
 *   3200  it lands (the damage frame): the picture is nothing but gold strokes
 *   3270  over its shoulder: the dusk itself cracks like a pane of glass, 3480 falls out of its frame, and the sun rises behind it
 *   3700  it lands back in its own place; the foe black before the new morning, splinters of night still falling
 *   4300  the lens goes home, there at 4900
 *
 * One flash in all.
 */
import { Matrix4, Vector3 } from 'three/webgpu';
import type { Mesh, MeshBasicNodeMaterial } from 'three/webgpu';
import type { CinemaDeps, CinemaSet, Grade } from '../cinema.js';
import { PH, clamp01, easeIn, easeOut, env, lerp, linInto, pulse, recipe, seg, alphaOf } from '../signatureKit.js';
import type { SigUserData } from '../signatureKit.js';
import { FILM, Film, UP, smooth } from './film.js';
import type { Hit } from './film.js';
import { DesertSky, DustRing, FistStorm, LensLight, Mover, Plasma, Sand, SkyPane, SmallSuns, beforeLens, shine } from './sunbreakerKit.js';

const S = Object.freeze({
  heroMs: 1480, clashMs: 1800, drainMs: 2060, hushMs: 2550, goMs: FILM.releaseMs, roundMs: 2850, lastMs: 3150, hitMs: FILM.impactMs, paneMs: 3270, breakMs: 3480, homeMs: 3700,
  blows: [2900, 2960, 3020, 3080, 3140, 3200] as const,
});

const SPARKS = recipe('film_sunbreaker_clash', [
  PH({ motion: 'burst', count: 150, color: '#ff7a10', color2: '#fff0c0', shape: 'streak', size: 0.12, sizeEnd: 0.1, lifeMs: 620, spreadMs: 30, speed: 7, drag: 2, gravity: 5, intensity: 3 }),
], 0.6);
const HEAT = recipe('film_sunbreaker_heat', [
  PH({ motion: 'rise', count: 150, color: '#ff8a1a', color2: '#ffe08a', shape: 'pixel', size: 0.07, sizeEnd: 0.3, lifeMs: 900, spreadMs: 650, radius: 1.4, height: 0.05, gravity: -3, speed: 2, swirl: 1.5, intensity: 2.6 }),
], 0.3);
const SAND = recipe('film_sunbreaker_sand', [
  PH({ motion: 'rise', count: 170, color: '#ff9a3a', color2: '#5a2a18', shape: 'disc', size: 0.26, sizeEnd: 2.6, lifeMs: 700, spreadMs: 60, radius: 0.5, height: 0.03, gravity: 3, speed: 3.4, drag: 2.2, intensity: 0.5 }),
], 0.3);
const POP = recipe('film_sunbreaker_pop', [
  PH({ motion: 'burst', count: 46, color: '#ff9a2a', color2: '#fff2c8', shape: 'streak', size: 0.12, sizeEnd: 0.1, lifeMs: 330, spreadMs: 12, speed: 7.5, drag: 2.2, gravity: 2, intensity: 3 }),
], 0.5);
const BREAK = { ...recipe('film_sunbreaker_break', [
  PH({ motion: 'burst', count: 230, color: '#ff7a14', color2: '#fff2c8', shape: 'streak', size: 0.18, sizeEnd: 0.05, lifeMs: 850, spreadMs: 40, speed: 12, drag: 1.7, gravity: 5, height: 0.4, intensity: 3.2 }),
  PH({ motion: 'rise', count: 150, color: '#ff9a30', color2: '#ffe08a', shape: 'pixel', size: 0.08, sizeEnd: 0.3, lifeMs: 1700, spreadMs: 700, radius: 1.8, height: 0.05, gravity: -1.7, speed: 1.4, swirl: 1.8, intensity: 2.2 }),
], 1), chroma: { amount: 0.02, ms: 240 } };

const _a = new Vector3(); const _b = new Vector3(); const _c = new Vector3(); const _d = new Vector3(); const _o = new Vector3(); const _m = new Matrix4();

export class SunbreakerFilm extends Film {
  private readonly sky = new DesertSky();
  private readonly pane = new SkyPane();
  private readonly sand = new Sand();
  private readonly plasma = new Plasma();
  private readonly suns = new SmallSuns();
  private readonly storm = new FistStorm();
  private readonly light = new LensLight();
  private readonly dust = new DustRing('sunbreaker-dust', [0.34, 0.17, 0.09], [2.1, 0.95, 0.28]);
  /** round each fist: the shell and its corona; the flares of the blows, one after the other; the great one of the last */
  private readonly shells: readonly Mesh[]; private readonly coronas: readonly Mesh[]; private readonly blows: readonly Mesh[]; private readonly great: Mesh;
  private readonly glint: Mesh;
  private readonly me = new Mover(); private readonly it = new Mover();

  private readonly fist = [new Vector3(), new Vector3()] as const; private readonly fists = new Vector3(); private readonly head = new Vector3();
  /** where it stands now, and how far along the line it goes to strike (m) */
  private readonly here = new Vector3(); private reach = 4;
  private readonly target = new Vector3(); private readonly crackAt = new Vector3(0, 0, 1);

  constructor(d: CinemaDeps, grade: Grade, set: CinemaSet) {
    super(d, grade, set, 'sunbreaker');
    const U = this.suns;
    this.shells = [0, 1].map((i) => U.shell(`sunbreaker-shell${i}`, i * 7.3)); this.coronas = [0, 1].map((i) => U.corona(`sunbreaker-corona${i}`, i * 3.1));
    this.blows = [0, 1, 2].map((i) => U.corona(`sunbreaker-blow${i}`, 11 + i * 4.7)); this.great = U.corona('sunbreaker-great', 29);
    this.glint = set.flares.mesh('sunbreaker-glint'); linInto('#ffd890', 2, (this.glint.userData as unknown as SigUserData).sigColor);
    this.root.add(this.sky.mesh, this.pane.mesh, this.sand.mesh, this.plasma.mesh, this.dust.mesh, ...this.shells, ...this.coronas, ...this.blows, this.great, this.glint, this.storm.mesh, this.light.mesh);
    this.hideAll();
  }

  protected open(): void {
    const c = this.d.center;
    this.sky.mesh.position.copy(c); this.sky.mesh.scale.setScalar(FILM.skyM);
    const g = this.sand; g.mesh.position.copy(this.A).addScaledVector(this.fw, Sand.HALF * 0.3); g.mesh.position.y = Math.min(this.A.y, this.D.y) + 0.03;
    g.mesh.rotation.set(0, Math.atan2(-this.fw.z, this.fw.x), 0); g.mesh.scale.set(Sand.HALF, 1, Sand.HALF);
    g.foe.value = this.dist; g.wide.value = this.h * 0.24;
    this.reach = Math.max(this.dist * 0.35, this.dist - 0.44 * this.h - 0.22 * this.dh);
    this.target.copy(this.D); this.target.y += Math.max(this.dh * 0.55, Math.min(this.h * 0.4, this.dh * 0.9));
    this.me.begin(this.user, c); this.it.begin(this.foe, c);
  }

  protected shoot(t: number, hit: Hit): void {
    const s = t / 1000;
    this.move(t);
    this.aim();
    this.lens(t);            // first: the sky and the pane stand where the shot sees them
    this.world(t, s, hit);
    this.burning(t, s, hit);
    this.strike(t, s, hit);
  }

  // ---- the bodies ----------------------------------------------------------------------------------------------------------

  /** It runs to the foe, strikes there, and is back in its own place after the cut; the foe is shaken by every blow. */
  private move(t: number): void {
    let k = 0; let up = 0;
    if (t >= S.goMs && t < S.homeMs) { const q = seg(t, S.goMs, S.roundMs + 10); k = this.reach * (0.25 * q + 0.75 * q * q * (3 - 2 * q)); up = Math.sin(q * Math.PI) * 0.1 * this.h; }
    else if (t >= S.homeMs) { const q = easeOut(seg(t, S.homeMs - 60, S.homeMs + 420)); k = (1 - q) * 0.75 * this.h; }
    this.here.copy(this.A).addScaledVector(this.fw, k); this.here.y += up;
    this.me.by(_o.copy(this.fw).multiplyScalar(k).setY(up));
    let j = 0; let w = 0;
    for (let i = 0; i < 6; i++) { const b = S.blows[i]!; if (t < b) break; const e = Math.exp(-(t - b) / 60); j += e * (i === 5 ? 0.16 : 0.07); w += e * (i % 2 === 0 ? 0.05 : -0.05); }
    if (t > S.homeMs) { j = 0; w = 0; }
    if (t >= S.lastMs && t < S.hitMs) j = 3 / this.dh;       // the lens stands in its place for this one shot
    this.it.by(_o.copy(this.fw).multiplyScalar(j * this.dh).addScaledVector(this.rt, w * this.dh));
  }

  private aim(): void {
    const h = this.h;
    for (let i = 0; i < 2; i++) {
      const p = this.fist[i]!; const n = i === 0 ? 'L' : 'R';
      if (this.joint(`hand${n}`, p) && this.joint(`fore${n}`, _a)) p.addScaledVector(_a.subVectors(p, _a), 0.55);
      else p.copy(this.here).addScaledVector(this.fw, 0.28 * h).addScaledVector(this.rt, (i === 0 ? -0.2 : 0.2) * h).setY(this.here.y + 0.52 * h);
    }
    this.fists.copy(this.fist[0]).lerp(this.fist[1], 0.5);
    if (!this.joint('head', this.head)) this.head.copy(this.here).setY(this.here.y + 0.7 * h);
    this.head.y += 0.06 * h;
  }

  // ---- the desert ----------------------------------------------------------------------------------------------------------

  /** The way (unit, from the sky's middle) to where the ray from `from` through `look`, turned aside and up (radians), leaves the sky; returns how far that is. */
  private skyBehind(from: Vector3, look: Vector3, aside: number, up: number, out: Vector3): number {
    _a.subVectors(look, from).normalize(); _b.crossVectors(_a, UP).normalize(); _c.crossVectors(_b, _a);
    _a.addScaledVector(_b, Math.tan(aside)).addScaledVector(_c, Math.tan(up)).normalize();
    _d.subVectors(from, this.sky.mesh.position).divideScalar(FILM.skyM);
    const b = _d.dot(_a); const far = -b + Math.sqrt(Math.max(0, b * b - _d.lengthSq() + 1));
    out.copy(_d).addScaledVector(_a, far).normalize();
    return far;
  }
  private sunBehind(from: Vector3, look: Vector3, aside: number, up: number, size: number): void {
    const n = this.sky; const far = this.skyBehind(from, look, aside, up, n.sun.value);
    n.sunR.value.crossVectors(_a, UP).normalize(); n.sunR.value.addScaledVector(n.sun.value, -n.sunR.value.dot(n.sun.value)).normalize();
    n.size.value = size * far;
    const g = this.sand; _b.copy(n.sun.value).setY(0).normalize(); g.fromX.value = _b.dot(this.fw); g.fromZ.value = _b.dot(this.rt);
  }

  private world(t: number, s: number, hit: Hit): void {
    const d = this.d; const n = this.sky; const g = this.sand; const p = this.pane;
    const still = seg(t, S.hushMs, S.hushMs + 40) * (1 - seg(t, S.goMs - 10, S.goMs)); const flow = t < S.hushMs ? s : t < S.goMs ? S.hushMs / 1000 : s;
    for (const u of [n.time, g.time, p.time, this.plasma.time, this.suns.time, this.dust.time]) u.value = flow;
    this.light.time.value = s;
    const level = env(t, 40, 340, FILM.homeMs + 40, FILM.homeMs + 470);
    const drain = smooth(seg(t, S.clashMs + 120, 2500)); const dawn = t >= S.breakMs ? 1 : 0;
    n.level.value = level; n.mesh.visible = level > 0.002; n.drain.value = drain; n.dawn.value = dawn; n.flash.value = t >= S.hitMs && t < S.paneMs ? 1 : 0;
    g.level.value = level; g.mesh.visible = n.mesh.visible; g.dark.value = drain; g.dawn.value = smooth(seg(t, S.breakMs + 40, S.breakMs + 340)); g.flash.value = n.flash.value;
    g.me.value = t < S.homeMs && t > S.goMs ? this.reach : 0; if (t > S.goMs && t < S.roundMs) g.me.value = _a.subVectors(this.here, this.A).dot(this.fw);
    const power = this.power(t);
    g.lamp.value = _a.subVectors(this.fists, this.A).dot(this.fw); g.lit.value = power * (0.75 + 0.15 * Math.sin(flow * 21)) * (1 - 0.35 * still);
    g.track.value = t < S.goMs ? 0 : _a.subVectors(this.here, this.A).dot(this.fw) * (t < S.homeMs ? 1 : 0) + (t >= S.homeMs ? this.dist : 0); g.heat.value = env(t, S.goMs, S.goMs + 40, S.breakMs, FILM.homeMs + 200);
    g.burst.value = easeOut(seg(t, S.hitMs, S.hitMs + 340)) * Math.max(2.2, this.h * 1.1);

    // the dusk as a pane of glass, round the point the last blow went to
    p.level.value = t >= S.paneMs && t < FILM.homeMs + 200 ? 1 : 0; p.mesh.visible = p.level.value > 0;
    p.crack.value = 1.75 * (0.35 * easeOut(seg(t, S.paneMs, S.paneMs + 70)) + 0.65 * easeIn(seg(t, S.paneMs + 90, S.breakMs)));
    p.fall.value = Math.max(0, (t - S.breakMs) / 1000) * 1.15;
    if (p.mesh.visible) {
      // its own frame: +z to the point, y as near upright as may be
      p.az.value.copy(this.crackAt); p.ax.value.crossVectors(UP, p.az.value).normalize(); p.ay.value.crossVectors(p.az.value, p.ax.value);
      p.mesh.quaternion.setFromRotationMatrix(_m.makeBasis(p.ax.value, p.ay.value, p.az.value)); p.mesh.position.copy(this.sky.mesh.position); p.mesh.scale.setScalar(FILM.skyM * 0.975);
    }

    if (hit(S.clashMs)) { this.burst(SPARKS, this.fists, 620); d.rig.shake(0.4, 300); }
    if (hit(S.clashMs + 120)) { this.burst(HEAT, 'user', 900); d.rig.shake(0.13, S.hushMs - S.clashMs - 160); }
    if (hit(S.goMs)) { this.burst(SAND, 'user', 700); d.rig.shake(0.35, 200); }
    if (hit(S.paneMs)) d.rig.shake(0.35, 200);
    if (hit(S.breakMs)) d.rig.shake(0.55, 700);
    if (hit(S.homeMs)) { this.burst(SAND, 'user', 700); d.rig.shake(0.22, 220); }

    const clash = t >= S.clashMs ? Math.exp(-(t - S.clashMs) / 120) : 0; const land = t >= S.hitMs ? Math.exp(-(t - S.hitMs) / 300) : 0;
    const k = env(t, 60, 420, FILM.homeMs - 40, FILM.homeMs + 520); const dim = drain * (1 - dawn);
    d.beacons(env(t, 200, 700, FILM.homeMs - 100, FILM.homeMs + 450), 1.5, 0.75, 0.25, lerp(1, 0.4, dim) + clash);
    // the blow's own frame is a print: gold as it was, and both of them nearly black before it (the hitstop holds it)
    if (n.flash.value > 0) this.grade(1, 0.17, 0.2);
    else this.grade(k, lerp(lerp(lerp(0.8, 0.66, dawn), 0.42, dim), 0.34, still) + 0.3 * clash + 0.15 * land * (1 - dawn), 0.45);
  }

  /** How strongly the fists burn. */
  private power(t: number): number { return seg(t, S.clashMs, 2500) * (1 - seg(t, S.hitMs + 60, S.hitMs + 260)) + 0.4 * env(t, S.homeMs, S.homeMs + 60, 4000, 4600); }

  // ---- the sun in its fists ------------------------------------------------------------------------------------------------

  private burning(t: number, s: number, hit: Hit): void {
    const h = this.h; const cam = this.d.rig.camera; const power = this.power(t); const clash = pulse(t, S.clashMs - 10, S.clashMs + 260);
    const pl = this.plasma;
    pl.level.value = env(t, S.drainMs - 110, S.drainMs - 70, 2440, 2530); pl.mesh.visible = pl.level.value > 0.004;
    if (pl.mesh.visible) {
      pl.from.value.copy(this.sky.sun.value).multiplyScalar(FILM.skyM * 0.93).add(this.sky.mesh.position); pl.to.value.copy(this.fist[0]); pl.to2.value.copy(this.fist[1]);
      pl.head.value = lerp(0.05, 1.45, easeOut(seg(t, S.drainMs - 110, 2260))); pl.tail.value = lerp(-0.3, 1.3, easeIn(seg(t, 2240, 2530)));
      pl.width.value = h * 0.3; pl.face.value = FILM.skyM * this.sky.size.value * 0.62; pl.belly.value = h * 0.17;
    }
    const beat = 1 + 0.06 * Math.sin(s * 34);
    for (let i = 0; i < 2; i++) {
      const at = this.fist[i]!; const sh = this.shells[i]!; const co = this.coronas[i]!;
      sh.position.copy(at); sh.scale.setScalar(h * lerp(0.12, 0.165, power) * beat); shine(sh, power * 0.62);
      co.position.copy(at).addScaledVector(_a.subVectors(cam.position, at).normalize(), h * 0.02); co.quaternion.copy(cam.quaternion);
      co.scale.setScalar(h * (lerp(0.2, 0.42, power) + 0.35 * clash) * beat); shine(co, Math.max(power * lerp(0.75, 0.5, seg(t, S.roundMs, S.roundMs + 40)), 0) + 0.25 * clash);
    }
    const g = this.glint; const gl = pulse(t, S.hushMs + 40, S.goMs - 10); g.position.copy(this.head).addScaledVector(this.fw, 0.1 * h); g.quaternion.copy(cam.quaternion); g.scale.setScalar(h * 0.3 * gl + 1e-3); alphaOf(g, gl * 0.8);
    if (hit(2380)) this.burst(HEAT, 'user', 500);
  }

  // ---- the blows -----------------------------------------------------------------------------------------------------------

  private strike(t: number, s: number, hit: Hit): void {
    const h = this.h; const cam = this.d.rig.camera; const st = this.storm;
    st.mesh.visible = t > S.roundMs - 60 && t < S.hitMs + 60 && (t < S.lastMs || t >= S.hitMs);
    if (st.mesh.visible) {
      st.clock.value = t; st.t0.value = S.roundMs - 40; st.t1.value = S.hitMs - 75;
      st.from.value.copy(this.here).addScaledVector(this.fw, 0.12 * h).setY(this.here.y + 0.44 * h); st.to.value.copy(this.target).addScaledVector(this.fw, -0.1 * this.dh);
      st.fw.value.copy(st.to.value).sub(st.from.value).normalize(); st.rt.value.crossVectors(st.fw.value, UP).normalize();
      st.size.value = 0.19 * h; st.spread.value = 0.36 * h; st.land.value = Math.min(0.24 * h, 0.4 * this.dh);
    }
    for (let i = 0; i < 6; i++) {
      const b = S.blows[i]!;
      if (hit(b)) {
        this.scatter(i, _b);
        if (i < 5) { this.burst(POP, _b, 330); this.d.rig.shake(0.16 + 0.04 * i, 90); } else { this.burst(BREAK, 'foe', 900); this.d.rig.shake(0.95, 420); }
      }
    }
    // three flares take the first five blows in turn; the last has its own
    for (let k = 0; k < 3; k++) {
      let i = k; if (t >= S.blows[Math.min(4, k + 3)]! && k + 3 < 5) i = k + 3;
      const q = seg(t, S.blows[i]!, S.blows[i]! + 150); const m = this.blows[k]!;
      this.scatter(i, m.position); m.quaternion.copy(cam.quaternion); m.rotateZ(i * 1.3); m.scale.setScalar(h * lerp(0.2, 0.62, easeOut(q)));
      shine(m, t >= S.blows[i]! && (t < S.lastMs || t >= S.hitMs) ? (1 - q) * 0.85 : 0);
    }
    const q = t - S.hitMs; const m = this.great; m.position.copy(this.target); m.quaternion.copy(cam.quaternion); m.scale.setScalar(h * lerp(0.6, 2.1, easeOut(seg(q, 0, 260)))); shine(m, q >= 0 ? 0.9 * Math.exp(-q / 110) * (1 - seg(q, 240, 300)) : 0);
    const run = seg(t, S.hitMs + 20, S.hitMs + 820); const r = this.dust; r.mesh.position.copy(this.D); const w = 0.5 + easeOut(run) * 6.2; r.mesh.scale.set(w, lerp(0.7, 0.42, run) * Math.min(2.2, h * 0.7), w); r.level.value = run > 0 ? 1 - run : 0; r.mesh.visible = run > 0 && run < 1;
    void s;
  }
  /** Where blow `i` lands on the foe. */
  private scatter(i: number, out: Vector3): Vector3 {
    const a = i * 2.4; const w = Math.min(0.2 * this.h, 0.32 * this.dh) * (i === 5 ? 0 : 1);
    return out.copy(this.target).addScaledVector(this.fw, -0.18 * this.dh).addScaledVector(this.rt, Math.cos(a) * w).setY(this.target.y + Math.sin(a) * w);
  }

  // ---- the lens ------------------------------------------------------------------------------------------------------------

  private lens(t: number): void {
    const c = this.d.rig.cine; const h = this.h; const L = this.dist;
    if (t < FILM.leadMs) {
      const k = smooth(seg(t, 0, FILM.leadMs));
      this.at(lerp(2.1, 1.55, k) * h, lerp(1.15, 0.8, k) * h, 0.12 * h, c.pos); this.at(0, 0, lerp(0.6, 0.55, k) * h, c.look); c.fov = lerp(48, 42, k);
      this.sunBehind(c.pos, c.look, 0.06, 0.05, 0.36);
    } else if (t < S.heroMs) {
      const k = easeOut(seg(t, FILM.leadMs, S.heroMs));
      c.pos.copy(this.head).addScaledVector(this.fw, lerp(0.66, 0.56, k) * h).addScaledVector(this.rt, lerp(0.42, 0.3, k) * h * this.s); c.pos.y -= 0.07 * h;
      c.look.copy(this.head).addScaledVector(this.fw, 0.04 * h); c.look.y += 0.02 * h; c.fov = lerp(38, 33, k); c.roll = lerp(-0.12, -0.05, k) * this.s;
      this.sunBehind(c.pos, c.look, 0.1, 0.06, 0.4);
    } else if (t < S.clashMs) {
      const k = easeOut(seg(t, S.heroMs, S.clashMs));
      this.at(lerp(1.25, 1.12, k) * h, lerp(0.5, 0.36, k) * h, 0.05 * h, c.pos); this.at(0, 0, lerp(0.5, 0.6, k) * h, c.look); c.fov = lerp(58, 64, k);
      this.sunBehind(c.pos, c.look, 0, 0.06, 0.56);
    } else if (t < S.drainMs) {
      const k = easeOut(seg(t, S.clashMs, S.drainMs));
      c.pos.copy(this.fists).addScaledVector(this.fw, lerp(0.5, 0.78, k) * h).addScaledVector(this.rt, lerp(0.34, 0.42, k) * h * this.s); c.pos.y += lerp(-0.2, -0.24, k) * h;
      c.look.copy(this.fists); c.look.y += lerp(0.04, 0.12, k) * h; c.fov = lerp(44, 50, k); c.roll = 0.09 * this.s * (1 - k);
      this.sunBehind(c.pos, c.look, 0.3, 0.12, 0.42);
    } else if (t < S.hushMs) {
      const k = seg(t, S.drainMs, S.hushMs); const e = smooth(k);
      this.at(lerp(1.3, 1.15, e) * h, lerp(0.85, 0.35, e) * h, lerp(0.16, 0.34, e) * h, c.pos); this.at(0, 0.1 * h * (1 - e), lerp(0.82, 0.52, e) * h, c.look); c.fov = lerp(64, 48, easeIn(k)); c.roll = lerp(0.05, -0.04, e) * this.s;
      // the sun high to one side: what is pulled out of it crosses the whole picture
      this.sunBehind(c.pos, c.look, lerp(0.6, 0.5, e) * this.s, lerp(0.24, 0.4, e), 0.3);
    } else if (t < S.goMs) {
      // what the foe sees
      const far = Math.max(0.9, this.dh * 0.75);
      this.at(Math.min(L + far, L * 0.5 + 6.9), Math.max(0.5, 0.68 * this.dh), Math.max(0.75, this.dh * 0.72), c.pos); this.at(0, -0.1 * h, 0.46 * h, c.look); c.fov = 34 - 2 * seg(t, S.hushMs, S.goMs);
      this.sunBehind(c.pos, c.look, 0, 0.1, 0.3);
    } else if (t < S.roundMs) {
      const k = seg(t, S.goMs, S.roundMs);
      c.pos.copy(this.here).addScaledVector(this.fw, lerp(-0.75, -0.95, k) * h).addScaledVector(this.rt, lerp(0.62, 0.7, k) * h * this.s).setY(this.A.y + lerp(0.1, 0.26, k) * h);
      c.look.copy(this.target).lerp(this.here, 0.3); c.look.y = this.A.y + lerp(0.62, 0.5, k) * h; c.fov = lerp(66, 74, k); c.roll = lerp(0.12, 0.03, k) * this.s;
    } else if (t < S.lastMs) {
      // round them while the blows land
      const k = seg(t, S.roundMs, S.lastMs); const a = lerp(2.35, 0.85, 0.35 * k + 0.65 * smooth(k)); const r = Math.max(2.1, (this.dist - this.reach) * 0.5 + lerp(0.98, 0.82, k) * h);
      _a.copy(this.here).lerp(this.D, 0.52); c.pos.copy(_a).addScaledVector(this.fw, Math.cos(a) * r).addScaledVector(this.rt, Math.sin(a) * r * this.s).setY(this.A.y + lerp(0.3, 0.12, k) * h);
      c.look.copy(_a).setY(this.A.y + 0.47 * h); c.fov = lerp(58, 54, k); c.roll = lerp(-0.1, 0.14, k) * this.s;
    } else if (t < S.paneMs) {
      // into the last fist
      const k = easeIn(seg(t, S.lastMs, S.hitMs));
      if (t < S.hitMs) {
        // the fist comes straight at the lens, which stands where the foe does
        c.pos.copy(this.here).addScaledVector(this.fw, lerp(1.0, 0.86, k) * h).addScaledVector(this.rt, 0.12 * h * this.s).setY(this.A.y + 0.3 * h); c.look.copy(this.here).setY(this.A.y + 0.56 * h); c.fov = 72; c.roll = -0.16 * this.s;
      } else {
        // both of them black on gold
        _o.copy(this.here).lerp(this.D, 0.55); c.pos.copy(_o).addScaledVector(this.rt, Math.max(4, 1.55 * h) * this.s).setY(this.A.y + 0.12 * h); c.look.copy(_o).setY(this.A.y + 0.52 * h); c.fov = 42; c.roll = -0.09 * this.s;
        this.sunBehind(c.pos, this.target, 0, 0, 0.13);
      }
    } else if (t < S.homeMs) {
      const k = seg(t, S.paneMs, S.homeMs); const back = easeOut(seg(t, S.breakMs, S.breakMs + 200));
      c.pos.copy(this.here).addScaledVector(this.fw, -(0.62 + 0.14 * k + 0.12 * back) * h).addScaledVector(this.rt, (0.98 + 0.06 * k) * h * this.s).setY(this.A.y + lerp(0.34, 0.28, k) * h);
      _o.copy(this.D).setY(this.A.y + 0.72 * h); c.look.copy(_o); c.fov = lerp(62, 66, k); c.roll = 0.04 * this.s * (1 - k);
      if (t < S.breakMs) this.skyBehind(c.pos, this.target, 0, 0.1, this.crackAt);
      this.sunBehind(c.pos, this.target, 0.02, lerp(-0.02, 0.16, easeOut(seg(t, S.breakMs - 40, S.homeMs + 200))), 0.36);
    } else {
      const k = seg(t, S.homeMs, FILM.homeMs + 300);
      this.at(lerp(-0.92, -1.12, k) * h, lerp(0.86, 0.98, k) * h, lerp(0.14, 0.3, k) * h, c.pos); this.at(L * 0.8, 0.04 * h, 0.62 * h, c.look); c.fov = lerp(52, 47, k); c.roll = 0.03 * this.s * (1 - k);
      _o.copy(this.D).setY(this.A.y + 0.5 * h);
      this.sunBehind(c.pos, _o, 0.02, lerp(0.06, 0.14, k), 0.38);
    }
  }

  /** The shafts of the new sun and the streaks of the rush, from this frame's own shot. */
  protected override last(t: number): void {
    const k = this.light; const c = this.d.rig.cine; const cam = this.d.rig.camera;
    const dawn = env(t, S.breakMs, S.breakMs + 260, FILM.homeMs - 200, FILM.homeMs + 250);
    const noon = env(t, 300, 700, S.clashMs, S.drainMs) * 0.1;
    k.rush.value = Math.max(env(t, S.goMs, S.goMs + 50, S.roundMs - 20, S.roundMs + 60) * 0.6, env(t, S.roundMs, S.roundMs + 30, S.lastMs, S.hitMs) * 0.22);
    k.flood.value = Math.max(dawn * 0.16, noon, pulse(t, S.clashMs, S.clashMs + 240) * 0.5);
    k.mesh.visible = k.flood.value > 0.004 || k.rush.value > 0.004;
    if (!k.mesh.visible) return;
    if (t >= S.goMs && t < S.breakMs) _o.copy(this.target); else if (t >= S.clashMs && t < S.goMs) _o.copy(this.fists); else _o.copy(this.sky.sun.value).multiplyScalar(FILM.skyM).add(this.sky.mesh.position);
    beforeLens(k.mesh, c, cam, _o, _a);
    k.aspect.value = cam.aspect; k.fx.value = clamp01(_a.x * 0.25 + 0.5) * 4 - 2; k.fy.value = clamp01(_a.y * 0.25 + 0.5) * 4 - 2;
  }

  override end(): void { this.me.back(); this.it.back(); super.end(); }

  protected hideAll(): void {
    for (const m of [this.sky.mesh, this.pane.mesh, this.sand.mesh, this.plasma.mesh, this.dust.mesh, this.storm.mesh, this.light.mesh]) m.visible = false;
    for (const m of [...this.shells, ...this.coronas, ...this.blows, this.great]) shine(m, 0);
    alphaOf(this.glint, 0);
  }

  dispose(): void {
    for (const m of [this.sky.mesh, this.pane.mesh, this.sand.mesh, this.plasma.mesh, this.storm.mesh, this.light.mesh]) { m.geometry.dispose(); (m.material as MeshBasicNodeMaterial).dispose(); }
    this.dust.dispose(); this.suns.dispose();
  }
}
