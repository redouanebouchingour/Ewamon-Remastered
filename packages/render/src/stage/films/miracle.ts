/**
 * The film of Cosmic Miracle, Lumyth's signature move (films/film.ts: the clock every film shares, the same beats in the sound
 * `film_miracle`). It is the memory of the first morning, and this is that morning: a sea without light, the birth of a star, and a sunrise.
 *
 *   0     the cut-in band. Behind it the world is gone: a black sea under a deep blue, dust adrift, and it asleep over the water
 *   1100  its face, close, the eyes shut; one mote of light goes by and is mirrored in it; at 1410 it wakes
 *   1480  from the water: it lifts its palms, and in the sky behind it its own figure draws itself from star to star
 *   2000  the dust winds into a disc behind it and begins to fall inwards; its hands close with it
 *   2540  everything has fallen into one point. Two small figures on a black sea, no sound
 *   2700  the first star is born behind it, and it is flung open like a flower (flash one)
 *   2890  from the water beside the foe: the star gives its light away, and the light comes down
 *   3080  across the water: the largest of them lands on the foe at 3200 (flash two)
 *   3290  over its shoulder: where the light fell the sun comes up; what it gave comes home to it across the water, and heals it
 *   4300  the lens goes home, there at 4900; over at 5000
 */
import { Matrix4, Quaternion, Vector3 } from 'three/webgpu';
import type { Mesh } from 'three/webgpu';
import type { CinemaDeps, CinemaSet, Grade } from '../cinema.js';
import { PH, alphaOf, easeIn, easeOut, env, lerp, linInto, pulse, recipe, rng, seg } from '../signatureKit.js';
import type { SigUserData } from '../signatureKit.js';
import { grow, growFlat } from '../signatures/parts.js';
import { FILM, Film, UP, smooth } from './film.js';
import type { Hit } from './film.js';
import { Dust, Figure, Firmament, NewStar, Shafts, Shower, Spiral, basinAt, basinClear, crispFlares, free } from './miracleKit.js';

export const MIRACLE = Object.freeze({
  leadMs: FILM.leadMs, wakeMs: 1410, figureMs: 1480, gatherMs: 2000, hushMs: 2540, bornMs: FILM.releaseMs, showerMs: 2890, acrossMs: 3080, impactMs: FILM.impactMs,
  morningMs: 3290, homeMs: FILM.homeMs, totalMs: FILM.totalMs, stars: 72,
});
const G = MIRACLE;

const SPLASH = recipe('film_miracle_splash', [
  PH({ motion: 'burst', count: 20, color: '#f4d27a', color2: '#fff6d8', shape: 'star', size: 0.09, sizeEnd: 0.2, lifeMs: 480, spreadMs: 20, speed: 2.8, gravity: 5, drag: 1.2, height: 0.02, intensity: 2.6 }),
], 0.1);
const IMPACT = { ...recipe('film_miracle_impact', [
  PH({ motion: 'burst', count: 220, color: '#ffce6a', color2: '#fff6d8', shape: 'star', size: 0.15, sizeEnd: 0.1, lifeMs: 1100, spreadMs: 50, speed: 8.5, gravity: 3.4, drag: 1.5, height: 0.35, intensity: 2.8 }),
  PH({ motion: 'ring', count: 130, color: '#ffce6a', color2: '#ffffff', shape: 'streak', size: 0.1, sizeEnd: 0.1, lifeMs: 620, spreadMs: 30, speed: 7.5, drag: 1.9, gravity: 1, height: 0.04, intensity: 2.6 }),
], 1), chroma: { amount: 0.012, ms: 240 } };
const BIRTH = recipe('film_miracle_birth', [
  PH({ motion: 'burst', count: 150, color: '#ffd890', color2: '#b0c4ff', shape: 'streak', size: 0.1, sizeEnd: 0.1, lifeMs: 700, spreadMs: 40, speed: 7, drag: 1.6, intensity: 2.6 }),
], 0.8);
const HEAL = recipe('film_miracle_heal', [
  PH({ motion: 'rise', count: 90, color: '#ffe6a0', color2: '#ffffff', shape: 'star', size: 0.07, sizeEnd: 0.2, lifeMs: 1100, spreadMs: 800, radius: 0.7, height: 0.1, gravity: -0.8, speed: 0.9, swirl: 1.6, intensity: 2.6 }),
], 0.3);
/** When a few of the small ones land (ms), so their splashes fall on the beat. */
const SPLASHES = [2950, 3010, 3070, 3130, 3175, 3260, 3330, 3420] as const;

const _a = new Vector3(); const _b = new Vector3(); const _m = new Matrix4(); const _q = new Quaternion(); const _r = new Quaternion();
const Z = new Vector3(0, 0, 1);

export class CosmicMiracleFilm extends Film {
  private readonly world = new Firmament(); private readonly dust = new Dust(); private readonly figure = new Figure(); private readonly spiral = new Spiral(); private readonly star = new NewStar(); private readonly shafts = new Shafts();
  private readonly shower: Shower;
  private readonly lights = crispFlares(); private readonly seed: Mesh; private readonly mote: Mesh; private readonly head: Mesh; private readonly wake: Mesh;
  private readonly shell: Mesh; private readonly wave: Mesh;
  private readonly dice: readonly (readonly [number, number, number, number, number])[];
  /** where the star is born; where the small ones fall; the foe's middle; where the largest comes from; its own heart */
  private readonly P = new Vector3(); private readonly falls: readonly Vector3[] = SPLASHES.map(() => new Vector3()); private readonly F = new Vector3(); private readonly high = new Vector3(); private readonly heart = new Vector3();

  constructor(d: CinemaDeps, grade: Grade, set: CinemaSet) {
    super(d, grade, set, 'miracle');
    const k = d.kit; const r = rng(0x51a7);
    this.dice = Array.from({ length: G.stars }, () => [r(), r(), r(), r(), r()] as const);
    this.shower = new Shower(this.dice.map((q, i) => i === 0 ? { landS: (G.impactMs - G.bornMs) / 1000, fallS: 0.34, thick: 0.42 }
      : i <= SPLASHES.length ? { landS: (SPLASHES[i - 1]! - G.bornMs) / 1000, fallS: 0.3, thick: 0.095 } : { landS: 0.24 + q[3] * 0.62, fallS: 0.26 + q[4] * 0.14, thick: 0.03 + q[2] * 0.055 }));
    this.seed = this.lights.mesh('miracle-seed'); this.mote = this.lights.mesh('miracle-mote'); this.head = this.lights.mesh('miracle-head'); this.wake = this.lights.mesh('miracle-wake');
    for (const m of [this.seed, this.mote, this.head, this.wake]) linInto('#ffdf9a', 1.9, (m.userData as unknown as SigUserData).sigColor);
    this.shell = k.glowMesh(k.ringThin, 'ewa:cinema:miracle-shell', '#ffe2a0', 2, 0); this.wave = k.glowMesh(k.ringThin, 'ewa:cinema:miracle-wave', '#ffd27a', 1.8, 0);
    this.wave.rotation.x = -Math.PI / 2;
    this.root.add(this.world.sky, this.world.sea, this.figure.mesh, this.spiral.mesh, this.star.mesh, this.dust.mesh, this.shower.mesh, this.shell, this.wave, this.seed, this.mote, this.head, this.wake, this.shafts.mesh);
    this.hideAll();
  }

  protected open(): void {
    const w = this.world; const y = Math.min(this.A.y, this.D.y); const d = this.dust;
    w.sky.position.copy(this.d.center); w.sky.scale.setScalar(FILM.skyM); w.sea.position.copy(this.d.center).setY(y + 0.025);
    this.at(-1.75, -0.15, this.h * 0.62 + 0.75, this.P); this.F.copy(this.D).setY(this.D.y + this.dh * 0.5);
    w.star.value.copy(this.P).sub(this.d.center).normalize();
    w.ringA.value.copy(this.A); w.ringB.value.copy(this.D);
    d.home.value.copy(this.mid).addScaledVector(this.fw, -this.dist * 0.2); d.point.value.copy(this.P); d.from.value.copy(this.F); d.wide.value = 2.7;
    // the disc leans towards the lens, and the gas lies in it
    d.U.value.copy(this.fw).multiplyScalar(0.82).addScaledVector(this.rt, -0.52 * this.s).addScaledVector(UP, 0.24).normalize();
    d.V.value.copy(UP).multiplyScalar(0.62).addScaledVector(this.rt, 0.62 * this.s).addScaledVector(this.fw, 0.2); d.V.value.addScaledVector(d.U.value, -d.V.value.dot(d.U.value)).normalize();
    _a.crossVectors(d.U.value, d.V.value); this.spiral.mesh.quaternion.setFromRotationMatrix(_m.makeBasis(d.U.value, d.V.value, _a)); this.spiral.mesh.position.copy(this.P);
    for (let i = 0; i < G.stars; i++) {
      const q = this.dice[i]!; const a = q[0] * Math.PI * 2; const far = i === 0 ? 0 : 0.5 + this.dh * 0.3 + q[1] * 2.3;
      _b.copy(this.D).addScaledVector(this.fw, Math.cos(a) * far - (i === 0 ? 0 : 0.3)).addScaledVector(this.rt, Math.sin(a) * far);
      _b.y = y + 0.05 + basinAt(Math.hypot(_b.x - this.d.center.x, _b.z - this.d.center.z)); if (i === 0) _b.copy(this.F);
      // all down one slant, out of the height the star has gone up into
      _a.copy(_b).addScaledVector(this.fw, -3.5 + (q[2] - 0.5) * 0.7).addScaledVector(this.rt, (q[3] - 0.5) * 0.9).setY(y + 6.9); if (i === 0) this.high.copy(_a);
      this.shower.place(i, _a, _b); if (i >= 1 && i <= SPLASHES.length) this.falls[i - 1]!.copy(_b);
    }
    this.shower.placed();
  }

  protected shoot(t: number, hit: Hit): void {
    const s = t / 1000;
    if (!this.joint('chest', this.heart)) this.heart.copy(this.A).setY(this.A.y + this.h * 0.56);
    this.lens(t);
    this.light(t, s, hit);
    this.gather(t, s);
    this.birth(t, s, hit);
    this.rain(t, hit);
  }

  // ---- the sky, the sea, the world's light ---------------------------------------------------------------------------------------

  private light(t: number, s: number, hit: Hit): void {
    const d = this.d; const w = this.world; const still = seg(t, G.hushMs - 30, G.hushMs) * (1 - seg(t, G.bornMs, G.bornMs + 30)); const flow = t < G.hushMs ? s : t < G.bornMs ? G.hushMs / 1000 : s;
    w.time.value = flow; w.level.value = env(t, 40, 320, G.homeMs + 60, G.homeMs + 470); w.sky.visible = w.sea.visible = w.level.value > 0.002;
    w.stars.value = env(t, 300, 1500, G.gatherMs, G.hushMs) * 0.9 + 0.1 + 0.45 * seg(t, G.bornMs + 150, G.showerMs);
    const born = t >= G.bornMs ? 1 : 0; const given = easeOut(seg(t, G.showerMs - 30, G.impactMs)); const morning = smooth(seg(t, G.impactMs + 30, 3980));
    w.shine.value = born * (1 - 0.75 * given) * (1 + 0.8 * Math.exp(-Math.max(0, t - G.bornMs) / 90)); w.dawn.value = morning;
    w.flash.value = born * Math.exp(-(t - G.bornMs) / 26) + (t >= G.impactMs && t < G.impactMs + 44 ? 1 : 0);
    w.sun.value.copy(this.fw).addScaledVector(this.rt, 0.44 * this.s).addScaledVector(UP, lerp(-0.16, 0.2, easeOut(seg(t, G.impactMs + 60, 4250)))).normalize();
    // rings on the water: under it as it wakes and as the star is born, and out from the blow
    const first = t < G.bornMs ? G.wakeMs : G.bornMs; const ka = seg(t, first, first + 900); w.farA.value = 0.3 + 6.5 * ka; w.highA.value = t >= first ? (1 - ka) * (first === G.bornMs ? 0.11 : 0.05) : 0;
    const kb = seg(t, G.impactMs, G.impactMs + 1100); w.farB.value = 0.3 + 7.5 * easeOut(kb); w.highB.value = t >= G.impactMs ? (1 - kb) * 0.17 : 0;
    w.gold.value = env(t, G.showerMs + 40, G.impactMs, 3400, 4200) * 0.3 + (t >= G.impactMs ? 0.8 * Math.exp(-(t - G.impactMs) / 200) : 0);
    const blow = t >= G.impactMs ? Math.exp(-(t - G.impactMs) / 260) : 0; const birth = born * Math.exp(-(t - G.bornMs) / 200);
    if (hit(G.bornMs)) d.rig.shake(0.35, 420); if (hit(G.impactMs)) d.rig.shake(0.75, 620);
    const hot = env(t, 200, 700, G.homeMs - 100, G.homeMs + 450); d.beacons(hot, 1.15, 0.8, 0.42, 1 + hot * (-0.7 + 0.5 * seg(t, G.leadMs, G.hushMs) - 0.25 * still + (birth + blow) * 1.6 + morning * 0.8));
    const dark = env(t, 60, 420, G.homeMs - 40, G.homeMs + 520);
    this.grade(dark, lerp(0.5 + 0.1 * seg(t, G.gatherMs, 2400), 0.22, still) + birth * 0.12 + blow * 0.1 + morning * 0.1, 0.5 - 0.25 * morning);
  }

  // ---- the dust and the figure ------------------------------------------------------------------------------------------------------

  private gather(t: number, s: number): void {
    const u = this.dust; const g = this.figure; const back = seg(t, 3380, 4330);
    u.time.value = t < G.hushMs ? s : G.hushMs / 1000 + Math.max(0, t - G.bornMs) / 1000; u.gather.value = smooth(seg(t, G.gatherMs - 260, 2330)); u.fall.value = easeIn(seg(t, 2230, G.hushMs)) * 0.998; u.back.value = back;
    u.to.value.copy(this.heart); u.size.value = back > 0 ? 1.7 : 1;
    u.level.value = t < G.hushMs + 20 ? env(t, 120, 900, G.hushMs - 20, G.hushMs + 20) * (0.55 + 0.45 * u.gather.value) : back > 0 && back < 1 ? 0.95 : 0; u.mesh.visible = u.level.value > 0.002;
    const q = this.spiral; q.time.value = u.time.value; q.level.value = t >= G.hushMs + 10 ? 0 : env(t, G.gatherMs - 120, 2280, G.hushMs - 30, G.hushMs + 10); q.heat.value = seg(t, 2150, 2480); q.mesh.scale.setScalar(Math.max(1e-3, 2.9 * lerp(0.75, 1, easeOut(seg(t, G.gatherMs - 120, 2280))) * (1 - u.fall.value))); q.mesh.visible = q.level.value > 0.002;
    g.time.value = s; g.drawn.value = seg(t, G.figureMs - 30, 1930) * 1.02; g.level.value = env(t, G.figureMs - 20, G.figureMs + 60, G.gatherMs - 20, G.gatherMs + 60); g.mesh.visible = g.level.value > 0.002;
    if (g.mesh.visible) { this.at(-3.4, -0.3, this.h * 0.6 + 1.05, g.mesh.position); g.mesh.scale.setScalar(2.9); g.mesh.lookAt(this.d.rig.cine.pos); }
  }

  // ---- the star ----------------------------------------------------------------------------------------------------------------------------

  private birth(t: number, s: number, hit: Hit): void {
    const cine = this.d.rig.cine; const cam = this.d.rig.camera; const h = this.h;
    // one mote of light goes past the sleeping face
    const go = seg(t, G.leadMs - 60, G.figureMs); this.headAt(_a); _a.y += h * 0.1; this.mote.quaternion.copy(cam.quaternion);
    this.mote.position.copy(_a).addScaledVector(this.fw, h * 0.26).addScaledVector(this.rt, lerp(0.42, -0.34, go) * h * this.s); this.mote.position.y += h * (0.1 - 0.3 * go + 0.16 * go * go + 0.02 * Math.sin(go * 9));
    this.mote.scale.setScalar(h * 0.1); alphaOf(this.mote, go > 0 && go < 1 ? pulse(t, G.leadMs - 60, G.figureMs) * 0.38 : 0);
    // the seed: the heart of the disc, then the one point that is left
    const heat = seg(t, 2150, G.hushMs); const alone = t >= G.hushMs && t < G.bornMs; this.seed.position.copy(this.P); this.seed.quaternion.copy(cam.quaternion);
    this.seed.scale.setScalar(alone ? 0.5 + 0.06 * Math.sin(s * 30) : 0.3 + 1.5 * heat * heat); alphaOf(this.seed, t < 2150 || t >= G.bornMs + 20 ? 0 : alone ? 0.9 : heat * 0.9);
    const k = this.star; const age = t - G.bornMs; const open = easeOut(seg(age, -6, 190)); const given = seg(t, G.showerMs - 10, G.impactMs - 30);
    k.time.value = s * 1.3; k.level.value = age >= 0 ? 1 - easeIn(given) : 0; k.mesh.visible = k.level.value > 0.002; k.crown.value = 0.85 + 0.5 * Math.exp(-Math.max(0, age) / 120);
    k.mesh.position.copy(this.P); k.mesh.position.y += 3.4 * smooth(given); k.mesh.position.addScaledVector(this.fw, 1.6 * smooth(given));
    k.mesh.scale.setScalar(Math.max(1e-3, (1.45 + 0.55 * h) * lerp(0.05, 1, open) * (1 + 0.03 * Math.sin(s * 9)) * lerp(1, 0.25, given))); k.mesh.lookAt(cine.pos);
    this.shell.position.copy(this.P); this.shell.quaternion.copy(k.mesh.quaternion); grow(this.shell, t, G.bornMs, G.showerMs - 20, 0.8, 7.5, 0.45);
    if (hit(G.bornMs)) this.burst(BIRTH, this.P, 700);
  }

  // ---- what falls, what comes home ---------------------------------------------------------------------------------------------------

  private rain(t: number, hit: Hit): void {
    const sh = this.shower; const cam = this.d.rig.camera; sh.time.value = (t - G.bornMs) / 1000; sh.mesh.visible = t > G.bornMs && t < 3700;
    for (let i = 0; i < SPLASHES.length; i++) if (hit(SPLASHES[i]!)) this.burst(SPLASH, this.falls[i]!, 300);
    // the largest: a light on its head all the way down, and then where it lands
    const k = seg(t, G.impactMs - 340, G.impactMs);
    this.head.position.copy(this.high).lerp(this.F, k); this.head.quaternion.copy(cam.quaternion); this.head.scale.setScalar(0.5 + 1.3 * k); alphaOf(this.head, k > 0 && k < 1 ? 0.35 + 0.6 * k : 0);
    const land = seg(t, G.impactMs, G.impactMs + 520); const size = 1 + this.dh * 0.5;
    this.wake.position.copy(this.F); this.wake.quaternion.copy(cam.quaternion); this.wake.scale.setScalar(size * lerp(1.6, 2.6, easeOut(land))); alphaOf(this.wake, land > 0 && land < 1 ? (1 - land) * (1 - land) * 0.9 : 0);
    this.wave.position.copy(this.D); this.wave.position.y += 0.1; growFlat(this.wave, t, G.impactMs, G.impactMs + 620, 0.5, 5.6, 0.8);
    // a straight pillar of morning stands on the place for a moment
    const p = this.set.pillar; const on = env(t, G.impactMs + 20, G.impactMs + 60, 3320, 3620); p.mesh.position.copy(this.D); p.mesh.scale.set(size * lerp(0.5, 0.16, easeOut(land)), 15, size * lerp(0.5, 0.16, easeOut(land)));
    p.level.value = on * 0.5; p.porcelain.value = 1; p.time.value = t / 1000; p.accent.value.set(1.5, 0.85, 0.32); p.hot.value.set(2.3, 1.9, 1.3); p.mesh.visible = on > 0.002;
    if (hit(G.impactMs)) this.burst(IMPACT, 'foe', 1100);
    if (hit(3800)) this.burst(HEAL, 'user', 900);
  }

  // ---- the lens ------------------------------------------------------------------------------------------------------------------------

  /** A place in the foe's own terms: `along` the way the user looks, `side` towards the lens' side, `up` off its feet (m). */
  private by(along: number, side: number, up: number, out: Vector3): Vector3 {
    return out.copy(this.D).addScaledVector(this.fw, along).addScaledVector(this.rt, side * this.s).setY(this.D.y + up);
  }

  private lens(t: number): void {
    this.shot(t);
    const c = this.d.rig.cine; const r = Math.hypot(c.pos.x - this.d.center.x, c.pos.z - this.d.center.z);
    c.pos.y = Math.max(c.pos.y, this.world.sea.position.y + basinClear(r));
  }

  private shot(t: number): void {
    const c = this.d.rig.cine; const h = this.h; const L = this.dist;
    if (t < G.leadMs) {
      const k = smooth(seg(t, 0, G.leadMs));
      this.at(lerp(2.2, 1.55, k) * h, lerp(1.3, 0.8, k) * h, lerp(0.42, 0.36, k) * h, c.pos); this.at(0, 0, 0.56 * h, c.look); c.fov = lerp(44, 38, k);
    } else if (t < G.figureMs) {
      const k = easeOut(seg(t, G.leadMs, G.figureMs)); this.headAt(_a); _a.y += h * 0.07;
      c.pos.copy(_a).addScaledVector(this.fw, lerp(0.86, 0.74, k) * h).addScaledVector(this.rt, lerp(-0.1, 0.16, k) * h * this.s); c.pos.y += lerp(-0.12, 0.0, k) * h;
      c.look.copy(_a); c.fov = lerp(36, 31, k); c.roll = lerp(-0.05, 0.02, k) * this.s;
    } else if (t < G.gatherMs) {
      const k = seg(t, G.figureMs, G.gatherMs); const e = smooth(k);
      this.at(lerp(1.0, 1.25, e) * h, lerp(0.3, 0.14, e) * h, lerp(0.14, 0.2, e) * h, c.pos); this.at(-0.2 * h, 0, lerp(0.8, 1.02, e) * h, c.look); c.fov = lerp(56, 66, k);
    } else if (t < G.hushMs) {
      // round to its side while the disc winds up behind it
      const k = seg(t, G.gatherMs, G.hushMs); const e = smooth(k);
      this.at(lerp(1.5, 1.05, e) * h, lerp(0.45, 1.3, e) * h, lerp(0.42, 0.34, e) * h, c.pos); this.at(-0.75, 0, lerp(0.95, 1.0, e) * h, c.look); c.fov = lerp(62, 50, easeIn(k) * 0.5 + k * 0.5); c.roll = lerp(-0.08, 0.03, e) * this.s;
    } else if (t < G.bornMs) {
      const wide = 6.6; c.pos.copy(this.mid).addScaledVector(this.fw, -0.5).addScaledVector(this.rt, wide * this.s); c.pos.y = this.mid.y + 0.75; c.look.copy(this.mid).addScaledVector(this.fw, -0.35); c.look.y += 1.15; c.fov = 47;
    } else if (t < G.showerMs) {
      const k = easeOut(seg(t, G.bornMs, G.showerMs));
      this.at(lerp(1.05, 1.5, k) * h, lerp(0.08, 0.2, k) * h, lerp(0.2, 0.26, k) * h, c.pos); this.at(0, 0, lerp(0.72, 0.82, k) * h, c.look); c.fov = lerp(54, 66, k); c.roll = 0.05 * this.s * (1 - k);
    } else if (t < G.acrossMs) {
      // from the water beside the foe, up at what is coming
      const k = seg(t, G.showerMs, G.acrossMs); const b = Math.max(0.9, this.dh);
      this.by(lerp(1.35, 1.45, k) * b + 0.6, lerp(0.35, 0.45, k) * b + 0.2, 0.16, c.pos); this.by(-1.9, -0.1, lerp(3.1, 2.8, k), c.look); c.fov = lerp(76, 72, k); c.roll = lerp(0.1, 0.04, k) * this.s;
    } else if (t < G.morningMs) {
      const k = seg(t, G.acrossMs, G.morningMs); const b = 1 + this.dh * 0.5;
      this.by(-1.35 * b, lerp(2.3, 2.1, k) * b, 0.45, c.pos); this.by(-0.5, 0, lerp(0.95, 0.7, k) * b, c.look); c.fov = lerp(66, 58, k); c.roll = -0.06 * this.s;
    } else {
      // over its shoulder into the first morning
      const k = smooth(seg(t, G.morningMs, G.homeMs + 300));
      this.at(lerp(-1.05, -1.45, k) * h, lerp(0.85, 0.7, k) * h, lerp(0.55, 0.72, k) * h, c.pos); this.at(L * 0.8, lerp(0.1, 0.55, k) * h, lerp(0.72, 0.86, k) * h, c.look); c.fov = lerp(54, 50, k);
    }
  }

  /** The shafts over the lens: out of the newborn star, and out of the sun. */
  protected override last(t: number): void {
    const k = this.shafts; const c = this.d.rig.cine; const cam = this.d.rig.camera; const sun = t >= G.impactMs; k.time.value = t / 1000; k.cool.value = sun ? 0 : 0.5;
    const star = t >= G.bornMs && t < G.showerMs ? 0.4 : 0; k.level.value = sun ? smooth(seg(t, G.morningMs + 30, 3900)) * (1 - seg(t, G.homeMs, G.homeMs + 380)) * 0.22 : star; k.mesh.visible = k.level.value > 0.002;
    if (!k.mesh.visible) return;
    _m.lookAt(c.pos, c.look, UP); _q.setFromRotationMatrix(_m); if (c.roll !== 0) _q.multiply(_r.setFromAxisAngle(Z, c.roll));
    const z = 1.1; const tall = 2 * z * Math.tan((c.fov * Math.PI) / 360) * 1.08; k.aspect.value = cam.aspect;
    k.mesh.quaternion.copy(_q); k.mesh.position.copy(c.pos).addScaledVector(_a.set(0, 0, -1).applyQuaternion(_q), z); k.mesh.scale.set(tall * cam.aspect, tall, 1);
    if (sun) _b.copy(this.world.sun.value).multiplyScalar(FILM.skyM).add(this.d.center).sub(c.pos); else _b.copy(this.P).sub(c.pos);
    _b.applyQuaternion(_r.copy(_q).invert()); const f = z / Math.max(0.2, -_b.z); k.fx.value = (_b.x * f) / tall; k.fy.value = (_b.y * f) / tall;
  }

  protected hideAll(): void {
    for (const m of [this.world.sky, this.world.sea, this.dust.mesh, this.figure.mesh, this.spiral.mesh, this.star.mesh, this.shower.mesh, this.shafts.mesh, this.set.pillar.mesh]) m.visible = false;
    for (const m of [this.seed, this.mote, this.head, this.wake, this.shell, this.wave]) alphaOf(m, 0);
  }

  dispose(): void { for (const m of [this.world.sky, this.world.sea, this.dust.mesh, this.figure.mesh, this.spiral.mesh, this.star.mesh, this.shower.mesh, this.shafts.mesh]) free(m); this.lights.dispose(); }
}
