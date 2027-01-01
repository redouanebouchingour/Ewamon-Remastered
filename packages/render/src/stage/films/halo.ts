/**
 * The film of Fourfold Halo, Vespera's signature move (films/film.ts: the clock every film shares, the same beats in the sound
 * `film_halo`). It happens inside its mind: an endless building of gates and stairs, violet and gold, that turns like the works of a clock.
 *
 *   0     the cut-in band. Behind it the world is gone and the building is there, its slabs turning
 *   1100  the face, close: it bows its head, its eyes narrow, and at 1380 the eye on its brow opens
 *   1480  from the floor: it rises, legs drawn up, the four hands going round it like the hands of a dial; the building ticks with them
 *   2080  straight down from above, turning: the drawing of gold spreads over the glass, and under the glass the building goes on for ever
 *   2550  everything has lined up. One hall, perfectly even, to the end of the world; two figures in it, and no sound
 *   2700  from behind its shoulder: the four hands open, the halos leave them
 *   2880  low by the foe: they lock round it one after another, each with a click, and a violet light opens in each
 *   3120  four colossal hands of light, one blow a hit (3200, 3420, 3640, 3860), each from another side and in a shot of its own; the last is an
 *         open hand, larger than all of them, from the far side towards the lens
 *   3990  over its shoulder: the building folds shut to one point of light, and that goes out at 4340
 *   4300  the lens goes home, there at 4900; over at 5000
 *
 * Two pale impact frames, 660 ms apart (the first and the last blow).
 */
import { Matrix4, Vector3 } from 'three/webgpu';
import type { Mesh } from 'three/webgpu';
import type { CinemaDeps, CinemaSet, Grade } from '../cinema.js';
import { PH, alphaOf, clamp01, easeIn, easeOut, easeOutBack, env, lerp, linInto, pulse, recipe, seg } from '../signatureKit.js';
import type { SigUserData } from '../signatureKit.js';
import { grow } from '../signatures/parts.js';
import { FILM, Film, UP, smooth } from './film.js';
import type { Hit } from './film.js';
import { Dial, Hands, Mind, Rings, ringOf } from './haloKit.js';
import type { HandData } from './haloKit.js';
import { crispFlares } from './miracleKit.js';

export const HALO = Object.freeze({
  leadMs: FILM.leadMs, eyeMs: 1380, riseMs: 1480, aboveMs: 2080, hushMs: 2550, flingMs: FILM.releaseMs, lockMs: 2880, blowsMs: 3110,
  hits: [FILM.impactMs, FILM.impactMs + 220, FILM.impactMs + 440, FILM.impactMs + 660] as const,
  foldMs: 3990, shutMs: 4340, homeMs: FILM.homeMs, totalMs: FILM.totalMs,
});
const G = HALO;

const EYE = recipe('film_halo_eye', [
  PH({ motion: 'ring', count: 70, color: '#ffd45a', color2: '#fff8e0', shape: 'streak', size: 0.07, sizeEnd: 0.1, lifeMs: 420, spreadMs: 30, speed: 3.4, drag: 2.4, radius: 0.1, intensity: 3 }),
], 0.2);
const DUST = recipe('film_halo_dust', [
  PH({ motion: 'rise', count: 90, color: '#ffd45a', color2: '#b48aff', shape: 'star', size: 0.05, sizeEnd: 0.4, lifeMs: 1300, spreadMs: 1200, radius: 2.4, height: 0.02, gravity: -0.5, speed: 0.6, swirl: 0.7, intensity: 2.2 }),
], 0.1);
const CLICK = recipe('film_halo_click', [
  PH({ motion: 'burst', count: 26, color: '#ffd45a', color2: '#ffffff', shape: 'streak', size: 0.07, sizeEnd: 0.1, lifeMs: 260, spreadMs: 20, speed: 4, drag: 3, intensity: 3 }),
], 0.2);
const BLOW = { ...recipe('film_halo_blow', [
  PH({ motion: 'burst', count: 110, color: '#8a4dff', color2: '#e8d0ff', shape: 'streak', size: 0.14, sizeEnd: 0.05, lifeMs: 420, spreadMs: 30, speed: 9, drag: 2.4, height: 0.5, intensity: 3 }),
  PH({ motion: 'burst', count: 40, color: '#ffd45a', color2: '#fff8e0', shape: 'star', size: 0.12, sizeEnd: 0.2, lifeMs: 620, spreadMs: 40, speed: 5, drag: 2, gravity: 4, height: 0.5, intensity: 3 }),
], 0.8), chroma: { amount: 0.012, ms: 160 } };
const LAST = { ...recipe('film_halo_last', [
  PH({ motion: 'burst', count: 240, color: '#a060ff', color2: '#fff0c8', shape: 'streak', size: 0.18, sizeEnd: 0.05, lifeMs: 800, spreadMs: 40, speed: 12, drag: 1.9, gravity: 2, height: 0.3, intensity: 3.2 }),
  PH({ motion: 'ring', count: 160, color: '#ffd45a', color2: '#ffffff', shape: 'star', size: 0.12, sizeEnd: 0.2, lifeMs: 900, spreadMs: 60, speed: 8, drag: 1.6, height: 0.03, intensity: 3 }),
], 1), chroma: { amount: 0.024, ms: 280 } };

/** Where each blow comes from, seen from the foe: along the way to it, towards the lens, up. The hand strikes the opposite way. */
const FROM: readonly (readonly [number, number, number])[] = [[-0.84, 0.12, 0.52], [0.93, 0.28, 0.12], [0.1, -0.12, 1], [-0.1, -0.97, 0.2]];

/** The open hand of the last blow, in fists. */
const PALM = 1.7;
/** When a wave of gold leaves the middle of the building, and when a blow lights it. */
const WAVES: readonly number[] = [G.eyeMs, 1740, 2030, G.lockMs, ...G.hits];
const BLOWN: readonly number[] = [G.flingMs, ...G.hits];

const _a = new Vector3(); const _b = new Vector3(); const _c = new Vector3(); const _m = new Matrix4();
const JOINTS = ['haloUL', 'haloLR', 'haloUR', 'haloLL'] as const;

export class FourfoldHaloFilm extends Film {
  protected override readonly foeMs = G.aboveMs + 120;
  private readonly mind = new Mind(); private readonly dial = new Dial(); private readonly rings = new Rings(); private readonly hands = new Hands();
  private readonly kerb: Mesh; private readonly gates: readonly Mesh[]; private readonly fists: readonly Mesh[];
  private readonly lights = crispFlares(); private readonly eye: Mesh; private readonly spark: Mesh; private readonly last1: Mesh; private readonly shocks: readonly Mesh[]; private readonly clicks: readonly Mesh[];
  /** the foe's middle, how large a fist is (m), where each gate locks and the way each hand strikes */
  private readonly F = new Vector3(); private k = 1;
  private readonly spots = FROM.map(() => new Vector3()); private readonly ways = FROM.map(() => new Vector3());

  constructor(d: CinemaDeps, grade: Grade, set: CinemaSet) {
    super(d, grade, set, 'halo');
    const k = d.kit;
    this.kerb = this.rings.mesh('halo-kerb', Rings.kerb());
    this.gates = FROM.map((_, i) => this.rings.mesh(`halo-gate${i}`));
    this.fists = FROM.map((_, i) => this.hands.mesh(`halo-hand${i}`, i === 3));
    this.eye = this.lights.mesh('halo-eye'); this.spark = this.lights.mesh('halo-spark'); this.last1 = this.lights.mesh('halo-point');
    for (const m of [this.eye, this.spark, this.last1]) linInto('#ffc24a', 1.7, (m.userData as unknown as SigUserData).sigColor);
    this.shocks = FROM.map((_, i) => k.glowMesh(k.ringThin, `ewa:cinema:halo-shock${i}`, i === 3 ? '#ffc04a' : '#a070ff', 1.8, 0));
    this.clicks = FROM.map((_, i) => k.glowMesh(k.ringThin, `ewa:cinema:halo-click${i}`, '#ffe9a8', 2.4, 0));
    this.root.add(this.mind.sky, this.mind.floor, this.dial.mesh, this.kerb, ...this.gates, ...this.fists, ...this.shocks, ...this.clicks, this.eye, this.spark, this.last1);
    this.hideAll();
  }

  protected open(): void {
    const m = this.mind; const y = Math.min(this.A.y, this.D.y);
    m.sky.position.copy(this.d.center); m.sky.scale.setScalar(FILM.skyM);
    m.floor.position.copy(this.d.center).setY(y + 0.03); m.floor.scale.set(Mind.HALF, 1, Mind.HALF);
    m.centre.value.copy(this.mid).setY(y); m.along.value.copy(this.fw); m.hall.value.copy(this.rt).multiplyScalar(this.s); m.axis.value = 1.7;
    this.kerb.position.copy(this.d.center).setY(y);
    this.dial.mesh.rotation.set(0, Math.atan2(-this.fw.z, this.fw.x), 0);
    this.F.copy(this.D).setY(this.D.y + this.dh * 0.52);
    this.k = Math.max(1.05, 0.55 + 0.55 * this.dh);
    for (let i = 0; i < FROM.length; i++) {
      const [x, z, up] = FROM[i]!; const w = this.ways[i]!;
      w.set(0, 0, 0).addScaledVector(this.fw, -x).addScaledVector(this.rt, -z * this.s); w.y = -up; w.normalize();
      const far = this.dh * 0.34 + (i === 3 ? 1.75 * this.k * PALM : 2.05 * this.k);
      const p = this.spots[i]!.copy(this.F).addScaledVector(w, -far);
      p.y = Math.max(p.y, this.D.y + this.k * 0.72);
    }
  }

  protected shoot(t: number, hit: Hit): void {
    const s = t / 1000;
    this.world(t, s, hit);
    this.body(t, hit);
    this.locks(t, s, hit);
    this.blows(t, hit);
    this.lens(t);
  }

  // ---- the building ---------------------------------------------------------------------------------------------------------------

  /** The clock the building goes by, in quarter turns: it drifts, ticks with the hands, and comes to rest on a whole number. */
  private clock(t: number): number {
    const tick = (a: number, b: number): number => { const k = seg(t, a, b); return smooth(k) + (k > 0 && k < 1 ? Math.sin(k * Math.PI * 3) * 0.02 * k : 0); };
    return 0.34 + 0.34 * smooth(seg(t, 0, 1480)) + 0.32 * tick(1480, 1660) + tick(1720, 1940) + tick(2010, 2300) + tick(2300, G.hushMs - 30) + tick(G.hits[0], G.hits[0] + 150) + tick(G.hits[1], G.hits[1] + 150) + tick(G.hits[2], G.hits[2] + 150) + tick(G.hits[3], G.hits[3] + 240);
  }

  private world(t: number, s: number, hit: Hit): void {
    const d = this.d; const m = this.mind;
    m.level.value = env(t, 40, 320, G.shutMs + 40, G.shutMs + 420);
    m.sky.visible = m.floor.visible = m.level.value > 0.002;
    ringOf(this.kerb, m.level.value, 0, 0);
    m.turn.value = this.clock(t);
    const hush = seg(t, G.hushMs - 40, G.hushMs) * (1 - seg(t, G.flingMs, G.flingMs + 120));
    m.light.value = lerp(0.25, 1, hush) * (1 - seg(t, G.foldMs, G.foldMs + 200)); m.gold.value = env(t, 60, 900, G.shutMs, G.shutMs + 60) * (t < G.aboveMs ? 0.55 : 0.8 + 0.3 * hush);
    m.sharp.value = t < G.riseMs ? 0 : t < G.aboveMs ? 0.35 : t < G.flingMs ? 1 : 0.5;
    m.bright.value = t < G.aboveMs ? 0.5 : t < G.flingMs ? 1 : 0.82;
    m.flash.value = (t >= G.hits[0] && t < G.hits[0] + 42) || (t >= G.hits[3] && t < G.hits[3] + 50) ? 1 : 0;
    // gold runs outwards through it: when the eye opens, at every tick, at every blow
    let from = -1; let far = 14; let w = 0;
    for (const x of WAVES) if (t >= x) from = x;
    if (from >= 0) { const k = seg(t, from, from + 520); far = 4 + 34 * k; w = (1 - k) * (from >= G.hits[0] ? 1.3 : 0.75); }
    m.wave.value = far; m.waveLevel.value = w;
    // it folds shut, to a point beyond the foe
    const fo = seg(t, G.foldMs, G.shutMs); m.scale.value = Math.max(0.0035, Math.pow(1 - easeOut(fo) * 0.35 - 0.65 * fo * fo, 2.2)); m.reach.value = t < G.foldMs ? 900 : lerp(70, 24, smooth(fo));
    m.point.value.set(this.dist * 0.5 + 15, 2.6, -this.s * 0.4);

    const dl = this.dial; const y = this.D.y + 0.045;
    const spread = easeOut(seg(t, G.aboveMs - 60, G.hushMs - 60));
    dl.mesh.position.copy(this.A).lerp(this.mid, smooth(seg(t, G.aboveMs - 100, 2360))).setY(y);
    if (t >= G.flingMs) dl.mesh.position.lerp(_a.copy(this.D).setY(y), easeOut(seg(t, G.flingMs, G.lockMs)));
    const size = lerp(this.h * 0.9, 6.6, smooth(seg(t, G.aboveMs - 100, 2360))); dl.mesh.scale.setScalar(t < G.flingMs ? size : lerp(6.6, 4.4, easeOut(seg(t, G.flingMs, G.lockMs))));
    dl.grow.value = Math.max(easeOut(seg(t, G.riseMs, 1900)) * (t < G.aboveMs - 60 ? 1.05 : 0), t < G.aboveMs - 60 ? 0 : lerp(0.35, 1.06, spread));
    dl.turn.value = this.clock(t) * 0.8; dl.level.value = env(t, G.riseMs, G.riseMs + 120, G.foldMs, G.foldMs + 180) * (0.7 + 0.5 * w); dl.heat.value = clamp01(w);
    dl.mesh.visible = dl.level.value > 0.002;
    this.rings.time.value = s; this.hands.time.value = s;

    if (hit(300)) this.burst(DUST, 'user', 1500);
    for (const x of [1500, 1740, 2030] as const) if (hit(x)) d.rig.shake(0.1, 160);
    let blow = 0; for (const x of BLOWN) if (t >= x) blow = Math.exp(-(t - x) / 130);
    const hot = env(t, 200, 700, G.homeMs - 100, G.homeMs + 450);
    d.beacons(hot, 0.55, 0.22, 1.5, 1 + hot * (0.4 + blow * 1.4));
    this.grade(env(t, 60, 420, G.homeMs - 20, G.homeMs + 500), 0.66 + blow * 0.18, 0.5);
  }

  // ---- the body, its eye, what it lets go -------------------------------------------------------------------------------------------

  private body(t: number, hit: Hit): void {
    const h = this.h; const cam = this.d.rig.camera;
    if (!this.joint('sigil', _a)) this.headAt(_a).addScaledVector(this.fw, h * 0.09).setY(_a.y + h * 0.06);
    const open = easeOutBack(seg(t, G.eyeMs - 40, G.eyeMs + 90)) * (1 - 0.72 * seg(t, G.eyeMs + 100, 1700)) * (1 - seg(t, G.foldMs, G.shutMs));
    this.eye.position.copy(_a).addScaledVector(_b.subVectors(cam.position, _a).normalize(), h * 0.04); this.eye.quaternion.copy(cam.quaternion);
    this.eye.scale.setScalar(h * (0.05 + 0.19 * open)); alphaOf(this.eye, t < G.eyeMs - 40 ? 0 : open * 0.3);
    if (hit(G.eyeMs)) { this.burst(EYE, _a, 420); this.d.rig.shake(0.16, 200); }
    // the held breath: one glint runs along the hall
    const gl = pulse(t, G.hushMs + 30, G.flingMs - 10);
    this.spark.position.copy(_a); this.spark.quaternion.copy(cam.quaternion); this.spark.scale.setScalar(h * (0.1 + 0.4 * gl)); alphaOf(this.spark, gl * 0.9);
    // the point it folds into
    const p = seg(t, G.shutMs - 110, G.shutMs); const out = seg(t, G.shutMs, G.shutMs + 160);
    _b.copy(this.mind.centre.value).addScaledVector(this.fw, this.mind.point.value.x).addScaledVector(this.mind.hall.value, this.mind.point.value.z); _b.y += this.mind.axis.value + this.mind.point.value.y;
    _b.sub(cam.position).normalize(); this.last1.position.copy(cam.position).addScaledVector(_b, 5); this.last1.quaternion.copy(cam.quaternion);
    this.last1.scale.setScalar(lerp(0.3, 1.5, easeOut(p)) * (1 - easeIn(out))); alphaOf(this.last1, p * (1 - out));
  }

  // ---- the halos lock ---------------------------------------------------------------------------------------------------------------

  private locks(t: number, s: number, hit: Hit): void {
    const k = this.k;
    for (let i = 0; i < 4; i++) {
      const m = this.gates[i]!; const at = G.lockMs + i * 52; const go = smooth(seg(t, G.flingMs + 20 + i * 12, at)); const tHit = G.hits[i]!;
      const big = i === 3 ? 1.3 * PALM : 1.0; const gone = seg(t, tHit + 150, tHit + 330);
      if (t < G.flingMs + 20 || gone >= 1) { ringOf(m, 0, 0, 0); alphaOf(this.clicks[i]!, 0); continue; }
      if (!this.joint(JOINTS[i]!, _a)) _a.copy(this.A).setY(this.A.y + this.h * 0.6);
      const spot = this.spots[i]!; const w = this.ways[i]!;
      m.position.copy(_a).lerp(spot, go); m.position.y += Math.sin(go * Math.PI) * 0.5 * (i % 2 === 0 ? 1 : 0.3);
      m.lookAt(_b.copy(m.position).add(w));
      // it comes tumbling and stops dead, a quarter turn past and back
      const spin = (1 - go) * 5; m.rotateY(spin); m.rotateZ(spin * 0.7 + (1 - easeOutBack(seg(t, at, at + 130))) * 0.7 + s * 0.3);
      const snap = t >= at ? Math.exp(-(t - at) / 90) : 0; const push = pulse(t, tHit - 90, tHit + 120);
      m.scale.setScalar(k * big * lerp(0.22, 1, easeOut(go)) * (1 + 0.07 * snap + 0.05 * push) * (1 - 0.6 * easeIn(gone)));
      ringOf(m, 1 - gone, Math.max(snap * 0.55, push * 0.7), easeOut(seg(t, at + 20, at + 150)) * (1 - gone));
      const c = this.clicks[i]!; c.position.copy(spot); c.quaternion.copy(m.quaternion); grow(c, t, at, at + 260, k * big, k * big * 1.55, 0.42);
      if (hit(at)) { this.burst(CLICK, spot, 260); this.d.rig.shake(0.12, 90); }
    }
  }

  // ---- the blows --------------------------------------------------------------------------------------------------------------------

  private blows(t: number, hit: Hit): void {
    for (let i = 0; i < 4; i++) {
      const m = this.fists[i]!; const at = G.hits[i]!; const u = m.userData as unknown as HandData; const last = i === 3; const size = this.k * (last ? PALM : 1);
      const lead = last ? 150 : 95; const out = last ? 60 : 105; const on = t >= at - lead && t < at + out + 130;
      const sh = this.shocks[i]!;
      if (!on) { m.visible = false; u.handLevel = 0; alphaOf(sh, 0); } else {
        const w = this.ways[i]!; const spot = this.spots[i]!;
        const reach = last ? 0.3 * size : 0.56 * size; const touch = _a.copy(this.F).addScaledVector(w, -(this.dh * 0.16) - reach);
        if (last) touch.y = Math.max(touch.y, this.D.y + 0.62 * size);
        const come = easeIn(seg(t, at - lead, at)); const press = easeOut(seg(t, at, at + 90)) * 0.12 * size; const back = smooth(seg(t, at + out, at + out + 130));
        _b.copy(spot).addScaledVector(w, -reach * 1.2);
        m.position.lerpVectors(_b, touch, come).addScaledVector(w, press - back * size * 0.9);
        _c.copy(i === 2 ? this.fw : UP); _c.addScaledVector(w, -_c.dot(w)).normalize();
        _m.makeBasis(w, _c, _b.crossVectors(w, _c)); m.quaternion.setFromRotationMatrix(_m);
        const squash = 1 - 0.12 * Math.exp(-Math.max(0, t - at) / 45) * (t >= at ? 1 : 0); m.scale.set(size * squash, size * (2 - squash), size * (2 - squash));
        u.handLevel = 1 - back; u.handHeat = t >= at ? Math.exp(-(t - at) / 110) * 1.1 : 0.15; u.handGate.copy(spot); u.handWay.copy(w); m.visible = back < 1;
        sh.position.copy(touch).addScaledVector(w, reach); sh.lookAt(_a.copy(sh.position).add(w));
        grow(sh, t, at, at + (last ? 300 : 190), size * 0.5, size * (last ? 3 : 1.8), 0.6);
      }
      if (hit(at)) { this.burst(last ? LAST : BLOW, 'foe', last ? 900 : 420); this.d.rig.shake(last ? 0.9 : 0.45, last ? 520 : 170); }
    }
  }

  // ---- the lens ---------------------------------------------------------------------------------------------------------------------

  /** A place in the foe's own terms: `along` the way the user looks, `side` towards the lens' side, `up` off its feet (m). */
  private by(along: number, side: number, up: number, out: Vector3): Vector3 {
    return out.copy(this.D).addScaledVector(this.fw, along).addScaledVector(this.rt, side * this.s).setY(this.D.y + up);
  }

  private lens(t: number): void {
    this.shot(t);
    // the floor of glass turns up at its rim: never under it, nor so near that the lens cuts it open and the grass shows
    const c = this.d.rig.cine; const r = Math.hypot(c.pos.x - this.d.center.x, c.pos.z - this.d.center.z);
    c.pos.y = Math.max(c.pos.y, this.mind.floor.position.y + 0.1 + Math.max(0, r / Mind.HALF - 0.5) * 1.9 + 0.45 * Math.min(1, Math.max(0, (r - 2.7) / 0.5)));
  }

  private shot(t: number): void {
    const c = this.d.rig.cine; const h = this.h; const L = this.dist; const R = this.k + this.dh * 0.5;
    if (t < G.leadMs) {
      const k = smooth(seg(t, 0, G.leadMs));
      this.at(lerp(1.7, 1.2, k) * h, lerp(0.8, 0.45, k) * h, lerp(0.2, 0.36, k) * h, c.pos); this.at(0, 0, 0.5 * h, c.look);
      c.fov = lerp(52, 40, k); c.roll = lerp(-0.1, 0, k) * this.s;
    } else if (t < G.riseMs) {
      // the face, and the eye on its brow
      const k = easeOut(seg(t, G.leadMs, G.riseMs)); const kick = pulse(t, G.eyeMs - 20, G.eyeMs + 160);
      this.headAt(_a); _a.y += h * 0.05;
      c.pos.copy(_a).addScaledVector(this.fw, lerp(0.78, 0.56, k) * h).addScaledVector(this.rt, lerp(0.24, 0.05, k) * h * this.s); c.pos.y += lerp(0.05, 0.02, k) * h;
      c.look.copy(_a).setY(_a.y + h * lerp(0.0, 0.045, k)); c.fov = lerp(33, 27, k) + kick * 3; c.roll = lerp(0.1, 0, k) * this.s;
    } else if (t < G.aboveMs) {
      // from the floor: the hands of the dial go round it
      const k = seg(t, G.riseMs, G.aboveMs); const e = smooth(k);
      this.at(lerp(0.95, 1.12, e) * h, lerp(0.34, 0.1, e) * h, lerp(0.08, 0.1, e) * h, c.pos); this.at(0, 0, lerp(0.45, 0.62, e) * h, c.look);
      c.fov = lerp(56, 63, k); c.roll = lerp(-0.16, 0.05, e) * this.s;
    } else if (t < G.hushMs) {
      // straight down on them, turning: the drawing, and the depth under it
      const k = seg(t, G.aboveMs, G.hushMs); const e = smooth(k);
      _a.copy(this.A).lerp(this.mid, smooth(seg(t, G.aboveMs, 2420)));
      c.look.copy(_a).setY(this.A.y); const up = lerp(h * 1.9 + 1, 7.3, e);
      c.pos.copy(_a).addScaledVector(this.fw, lerp(0.1, 0.02, e)).setY(this.A.y + up);
      c.fov = lerp(54, 60, e); c.roll = lerp(-1.15, 0, easeOut(k)) * this.s;
    } else if (t < G.flingMs) {
      // the held breath: one even hall
      c.pos.copy(this.mid).addScaledVector(this.rt, 7.1 * this.s); c.pos.y = this.mind.centre.value.y + this.mind.axis.value;
      c.look.copy(this.mid).setY(c.pos.y); c.fov = 58;
    } else if (t < G.lockMs) {
      // behind its shoulder: the four hands open and the halos go
      const k = easeOut(seg(t, G.flingMs, G.lockMs));
      this.at(lerp(-1.15, -1.35, k) * h, lerp(0.62, 0.82, k) * h, lerp(0.42, 0.55, k) * h, c.pos); this.at(L * 0.7, 0, 0.5 * h, c.look);
      c.fov = lerp(64, 52, k); c.roll = lerp(0.12, 0.03, k) * this.s;
    } else if (t < G.blowsMs) {
      // low by the foe, looking up into the rings
      const k = seg(t, G.lockMs, G.blowsMs);
      this.by(lerp(-1.5, -1.9, k) * R, lerp(1.75, 2.1, k) * R, 0.12 * R, c.pos); this.by(0, 0, lerp(0.75, 0.85, k) * R, c.look);
      c.fov = 66; c.roll = lerp(-0.14, -0.04, k) * this.s;
    } else if (t < G.hits[1] - 90) {
      const k = seg(t, G.blowsMs, G.hits[1] - 90);
      this.by(lerp(-0.35, -0.1, k) * R, lerp(2.5, 2.35, k) * R, 0.55 * R, c.pos); this.by(-0.35 * R, 0, 0.62 * R, c.look); c.fov = 56; c.roll = 0.13 * this.s;
    } else if (t < G.hits[2] - 90) {
      const k = seg(t, G.hits[1] - 90, G.hits[2] - 90);
      this.by(lerp(-1.3, -1.15, k) * R, lerp(1.75, 1.6, k) * R, 0.2 * R, c.pos); this.by(0.45 * R, 0, 0.62 * R, c.look); c.fov = 60; c.roll = -0.16 * this.s;
    } else if (t < G.hits[3] - 130) {
      const k = seg(t, G.hits[2] - 90, G.hits[3] - 130);
      this.by(lerp(0.9, 0.75, k) * R, lerp(1.75, 1.95, k) * R, 0.22 * R, c.pos); this.by(0, 0, lerp(1.0, 0.75, k) * R, c.look); c.fov = 62; c.roll = 0.08 * this.s;
    } else if (t < G.foldMs) {
      // the last: small before an open hand
      const k = seg(t, G.hits[3] - 130, G.foldMs); const wide = Math.min(6.2, 3 * R);
      this.by(-0.42 * wide, 0.9 * wide, 0.2 * R, c.pos); this.by(-0.05 * R, 0, lerp(1.05, 0.95, k) * R, c.look); c.fov = lerp(58, 63, k); c.roll = -0.05 * this.s;
    } else {
      const k = easeOut(seg(t, G.foldMs, G.homeMs + 200));
      this.at(lerp(-0.95, -1.2, k) * h, lerp(0.8, 0.95, k) * h, lerp(0.42, 0.5, k) * h, c.pos); this.at(L * 0.9, -0.1 * h, lerp(0.75, 0.9, k) * h, c.look);
      c.fov = lerp(60, 54, k); c.roll = 0.04 * this.s * (1 - k);
    }
  }

  protected hideAll(): void {
    this.mind.sky.visible = this.mind.floor.visible = this.dial.mesh.visible = false;
    for (const m of [this.kerb, ...this.gates, ...this.fists]) m.visible = false;
    for (const m of [this.eye, this.spark, this.last1, ...this.shocks, ...this.clicks]) alphaOf(m, 0);
  }

  dispose(): void {
    for (const m of [this.mind.sky, this.dial.mesh]) { m.geometry.dispose(); (m.material as { dispose(): void }).dispose(); }
    this.mind.floor.geometry.dispose(); this.kerb.geometry.dispose(); this.rings.dispose(); this.hands.dispose(); this.lights.dispose();
  }
}
