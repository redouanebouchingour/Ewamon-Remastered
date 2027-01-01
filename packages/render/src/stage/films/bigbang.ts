/**
 * The film of Big Bang, the signature move of Voidraxis' Tenjin Form (films/film.ts): its old skin is the sky, and the world begins again.
 *
 *   0     the cut-in band. Behind it the arena is gone: a sky of night plates with gold seams between them, like the skin it wore
 *   1100  its eye, close, gold; the seams of the sky run in it
 *   1460  from the ground: it rises with its wings spread, and over it the sky comes loose, plate after plate, and falls into its claws
 *   2030  before the claws: only the seams are left, a net of gold thread that draws together round one point, until it is a grain
 *   2550  everything stops. No sky, no ground, no sound: two figures and one grain of light
 *   2700  over its shoulder: it throws everything open, and the grain goes
 *   2960  low by the foe: the grain sinks down before it, smaller than its eye
 *   3200  it goes off (the damage frame): a poster, the foe black before a white disc with gold hairlines
 *   3300  inside it: the net comes out again, as large as the world, past the lens, and behind it the first sky
 *   3720  past the dragon: young galaxies over a dark glass, the foe small under them
 *   4300  the lens goes home, there at 4900; 4400 the last seam clicks shut
 *
 * One white flash.
 */
import { Vector3 } from 'three/webgpu';
import type { Mesh, MeshBasicNodeMaterial } from 'three/webgpu';
import type { CinemaDeps, CinemaSet, Grade } from '../cinema.js';
import { PH, alphaOf, easeIn, easeOut, env, lerp, linInto, pulse, recipe, seg } from '../signatureKit.js';
import type { SigUserData } from '../signatureKit.js';
import { Beyond, Blast, Floor, Net, Plates } from './bigbangKit.js';
import { FILM, Film, smooth } from './film.js';
import type { Hit } from './film.js';
import { holding, placeDish, placeSky } from './lensKit.js';
import { Shade } from './skinKit.js';

const T = Object.freeze({
  leadMs: FILM.leadMs, looseMs: 1460, netMs: 2030, hushMs: 2550, releaseMs: FILM.releaseMs, sinkMs: 2960, impactMs: FILM.impactMs, insideMs: 3300,
  wideMs: 3720, homeMs: FILM.homeMs, clickMs: 4400,
});

const INFALL = recipe('film_bigbang_infall', [
  PH({ motion: 'drain', count: 170, color: '#ffe7a0', color2: '#ffffff', shape: 'star', speed: 0, lifeMs: 520, spreadMs: 620, radius: 2.6, height: 0, size: 0.07, intensity: 2.4 }),
], 0.3);
const HIT = { ...recipe('film_bigbang_hit', [
  PH({ motion: 'burst', count: 230, color: '#ffffff', color2: '#ffc24a', shape: 'streak', size: 0.12, sizeEnd: 0.05, lifeMs: 760, spreadMs: 40, speed: 12, drag: 1.5, height: 0.6, intensity: 2.8 }),
  PH({ motion: 'burst', count: 170, color: '#ffe7a0', color2: '#8a78ff', shape: 'star', size: 0.1, sizeEnd: 0.5, lifeMs: 1500, spreadMs: 120, speed: 5, drag: 1.3, height: 0.6, intensity: 2.2 }),
], 1), chroma: { amount: 0.02, ms: 300 } };
const EMBERS = recipe('film_bigbang_embers', [
  PH({ motion: 'rise', count: 90, color: '#ffe7a0', color2: '#b8a8ff', shape: 'star', size: 0.07, lifeMs: 1100, spreadMs: 500, radius: 3.4, speed: 0.5, gravity: -0.4, intensity: 2 }),
], 0.3);

const _a = new Vector3(); const _b = new Vector3();

export class BigBangFilm extends Film {
  /** a dark without anything in it, and a body that is nearly white: the form's gold light has no place in either */
  protected override readonly aura = false;
  private readonly plates = new Plates(); private readonly net = new Net(); private readonly beyond = new Beyond(); private readonly floor = new Floor(); private readonly blast = new Blast();
  private readonly shade = new Shade('bigbang-shade');
  private readonly grain: Mesh; private readonly halo: Mesh; private readonly glint: Mesh;
  private readonly head = new Vector3(); private readonly eyeAt = new Vector3(); private readonly claws = new Vector3(); private readonly point = new Vector3(); private readonly left = new Vector3(); private readonly heart = new Vector3();

  constructor(d: CinemaDeps, grade: Grade, set: CinemaSet) {
    super(d, grade, set, 'bigbang');
    this.grain = set.flares.mesh('bigbang-grain'); this.halo = set.flares.mesh('bigbang-halo'); this.glint = set.flares.mesh('bigbang-glint');
    linInto('#fff6e0', 3, (this.grain.userData as unknown as SigUserData).sigColor); linInto('#ffc85a', 1.3, (this.halo.userData as unknown as SigUserData).sigColor); linInto('#ffe7a0', 1.8, (this.glint.userData as unknown as SigUserData).sigColor);
    this.root.add(this.beyond.mesh, this.plates.mesh, this.floor.mesh, this.blast.mesh, this.net.mesh, this.halo, this.grain, this.glint, this.shade.mesh);
    this.hideAll();
  }

  protected open(): void {
    const c = this.d.center;
    placeSky(this.beyond.mesh, c); placeSky(this.plates.mesh, c); this.plates.mesh.scale.multiplyScalar(0.985); placeDish(this.floor.mesh, c, Math.min(this.A.y, this.D.y));
    // the first plates come loose over its head, a little behind it, as the lens on the ground sees them
    this.plates.from.value.copy(this.fw).multiplyScalar(-0.55).addScaledVector(this.rt, -0.3 * this.s).setY(0.75).normalize();
    this.heart.copy(this.D).setY(this.D.y + Math.max(0.55, this.dh * 0.55));
    this.beyond.at.value.subVectors(this.heart, c).divideScalar(FILM.skyM).addScaledVector(this.fw, 0.7).normalize();
    this.floor.hitAt.value.set(this.D.x - c.x, 0, this.D.z - c.z);
    this.left.copy(this.A).addScaledVector(this.fw, 0.2 * this.h).setY(this.A.y + 0.5 * this.h);
  }

  protected shoot(t: number, hit: Hit): void {
    const h = this.h;
    this.headAt(this.head);
    if (!this.joint(this.s > 0 ? 'eyeR' : 'eyeL', this.eyeAt)) this.eyeAt.copy(this.head);
    _a.copy(this.eyeAt);
    if (this.joint(this.s > 0 ? 'eyeL' : 'eyeR', _b) && _b.sub(this.head).dot(this.rt) * this.s > _a.sub(this.head).dot(this.rt) * this.s) this.joint(this.s > 0 ? 'eyeL' : 'eyeR', this.eyeAt);
    if (!this.joint('spark', this.claws)) this.claws.copy(this.A).addScaledVector(this.fw, 0.22 * h).setY(this.A.y + 0.46 * h);
    // the grain: between the claws until it is let go, then over to the foe and down before it
    if (t < T.releaseMs) { this.point.copy(this.claws); this.left.copy(this.claws); } else {
      const k = easeOut(seg(t, T.releaseMs, 3060)) * 0.9 + 0.1 * smooth(seg(t, 3000, T.impactMs));
      _a.copy(this.heart).addScaledVector(this.fw, -0.55 * this.dh - 0.15); _a.y += 0.25 * this.dh * (1 - smooth(seg(t, 2940, T.impactMs)));
      this.point.copy(this.left).lerp(_a, k); this.point.y += Math.sin(k * Math.PI) * 0.35;
    }
    this.lens(t);
    this.world(t, hit);
    this.things(t, hit);
  }

  /** Time in the film's world (s): it stands still in the held breath. */
  private flow(t: number): number { return (t < T.hushMs ? t : t < T.releaseMs ? T.hushMs : t - (T.releaseMs - T.hushMs)) / 1000; }

  // ---- the sky, the net, the floor -------------------------------------------------------------------------------------------------------

  private world(t: number, hit: Hit): void {
    const d = this.d; const P = this.plates; const B = this.beyond; const G = this.floor; const c = d.center; const flow = this.flow(t);
    const level = env(t, 40, 320, T.homeMs + 60, T.homeMs + 480); const still = t >= T.hushMs && t < T.releaseMs ? 1 : 0; const land = t >= T.impactMs ? Math.exp(-(t - T.impactMs) / 260) : 0;
    P.level.value = level; P.time.value = flow; P.fall.value = seg(t, T.looseMs, 2110); P.to.value.subVectors(this.claws, c).divideScalar(FILM.skyM * 0.985); P.hot.value = lerp(0.8, 1.5, seg(t, T.leadMs, T.looseMs));
    P.mesh.visible = level > 0.002 && t < 2130;
    B.level.value = level; B.time.value = flow; B.front.value = t < T.impactMs + 60 ? 0 : 2.9 * easeOut(seg(t, T.impactMs + 60, 4050)); B.mesh.visible = level > 0.002;
    G.level.value = level; G.mesh.visible = level > 0.002; G.time.value = flow; G.gone.value = seg(t, 1620, 2330);
    G.lampAt.value.set(this.point.x - c.x, 0, this.point.z - c.z); const near = Math.exp(-Math.max(0, this.point.y - this.A.y) * 0.5);
    G.lamp.value = (t < T.impactMs ? lerp(0.25, 0.9, smooth(seg(t, 1500, 2300))) * (still ? 0.55 : 1) * (0.35 + near) : 0) * seg(t, 1200, 1600);
    G.ring.value = 11 * easeOut(seg(t, T.impactMs, 3900)); G.ringHot.value = t < T.impactMs ? 0 : 1 - seg(t, 3300, 3850); G.sky.value = seg(t, T.impactMs, T.impactMs + 80);

    // the net: the seams of the sky, then a ball between its claws, then a grain; and out again
    const N = this.net; N.time.value = flow;
    if (t < T.impactMs) {
      const k = seg(t, 1700, T.hushMs - 30); const shrink = smooth(seg(t, 1700, 2180)) * 0.86 + 0.14 * easeIn(seg(t, 2120, T.hushMs - 20));
      const r = lerp(FILM.skyM * 0.965, 0.02 * this.h, shrink); const pull = smooth(seg(t, 1700, 2120));
      N.mesh.position.copy(c).lerp(this.claws, pull); N.mesh.scale.setScalar(Math.max(1e-3, r)); N.mesh.rotation.y = 2.4 * k * k; N.mesh.rotation.x = 0.9 * k * k;
      N.tangle.value = Math.sin(k * Math.PI) * 0.45; N.thick.value = lerp(0.005, 0.017, easeIn(shrink)); N.hot.value = k * k; N.share.value = lerp(1, 0.6, shrink);
      N.level.value = env(t, 1540, 1760, T.hushMs - 60, T.hushMs) * level; N.mesh.visible = t > 1540 && t < T.hushMs;
    } else {
      const k = easeOut(seg(t, T.impactMs + 50, 3980)); N.mesh.position.copy(this.heart).lerp(c, k); N.mesh.scale.setScalar(Math.max(1e-3, FILM.skyM * 0.955 * k)); N.mesh.rotation.set(0.5 * (1 - k), 1.1 * (1 - k), 0);
      N.tangle.value = 0.5 * (1 - k); N.thick.value = lerp(0.016, 0.0038, k); N.hot.value = 1 - seg(t, 3350, 3900); N.share.value = 1;
      N.level.value = (1 - 0.72 * smooth(seg(t, 3500, 4150))) * level; N.mesh.visible = t > T.impactMs + 50 && level > 0.002;
    }
    N.mesh.updateMatrixWorld(true); N.eye.value.copy(N.mesh.worldToLocal(_a.copy(d.rig.cine.pos)));

    if (hit(T.looseMs)) d.rig.shake(0.3, 260);
    if (hit(1520)) this.burst(INFALL, this.claws, 1000);
    if (hit(1740)) d.rig.shake(0.35, 420);
    if (hit(T.releaseMs)) d.rig.shake(0.4, 260);
    if (hit(T.impactMs)) { this.burst(HIT, 'foe', 1100); d.rig.shake(0.9, 700); }
    if (hit(T.wideMs - 60)) this.burst(EMBERS, 'foe', 1100);
    const on = env(t, 200, 700, T.homeMs - 100, T.homeMs + 450); d.beacons(on, 1.3, 0.85, 0.35, t < T.impactMs ? 1 - on * (0.55 + 0.4 * seg(t, 1700, T.hushMs)) : 1 + on * (1.3 * land - 0.5));
    const dark = env(t, 60, 420, T.homeMs - 40, T.homeMs + 520);
    // the light goes with the sky, and comes back all at once
    const lit = t < T.impactMs ? lerp(0.92, 0.36, smooth(seg(t, 1600, T.hushMs))) + 0.14 * seg(t, T.releaseMs, T.sinkMs) : lerp(1.12, 0.86, seg(t, T.impactMs, T.wideMs));
    this.grade(dark, lit, lerp(0.42, 0.62, still));
  }

  // ---- the grain, the blast, the shape before it ---------------------------------------------------------------------------------------------

  private things(t: number, hit: Hit): void {
    const cam = this.d.rig.camera; const c = this.d.rig.cine; const h = this.h; const still = t >= T.hushMs && t < T.releaseMs;
    const on = t < T.impactMs ? seg(t, 1500, 1620) : 0; const tight = smooth(seg(t, 1700, T.hushMs)); const beat = still ? 0 : Math.sin(t * 0.03) * 0.05;
    for (const m of [this.grain, this.halo]) { m.position.copy(this.point); m.quaternion.copy(cam.quaternion); }
    const away = Math.max(0.6, this.point.distanceTo(c.pos));
    this.grain.scale.setScalar(away * (still ? 0.085 : lerp(0.06, 0.045, tight)) * (1 + beat)); alphaOf(this.grain, on);
    this.halo.scale.setScalar(lerp(h * (still ? 0.3 : lerp(0.34, 0.2, tight)), Math.min(0.2 * h, 0.5 * this.dh + 0.1), seg(t, T.releaseMs, T.sinkMs)) * (1 + beat)); alphaOf(this.halo, on * lerp(0.26, 0.34, tight));
    // the last seam clicks shut, over the foe
    const k = pulse(t, T.clickMs - 30, T.clickMs + 300); this.glint.position.copy(this.D).addScaledVector(this.fw, 0.9).addScaledVector(this.rt, -0.8 * this.s).setY(this.D.y + Math.max(2.4, this.dh + 1.2)); this.glint.quaternion.copy(cam.quaternion); this.glint.scale.setScalar(0.3 + 0.9 * k); alphaOf(this.glint, 0.7 * k);

    // the disc stands at the damage frame itself: the hitstop holds that picture
    const X = this.blast; const lit = T.impactMs - 45; const g = t < lit ? 0 : 0.24 * easeOut(seg(t, lit, T.impactMs)) + 0.92 * easeIn(seg(t, T.impactMs + 15, T.insideMs));
    X.grow.value = g; X.time.value = t / 1000; X.level.value = t < lit ? 0 : 1 - smooth(seg(t, T.insideMs, T.insideMs + 130)); X.mesh.visible = X.level.value > 0.002;
    _a.subVectors(this.heart, c.pos).normalize(); X.mesh.position.copy(this.heart).addScaledVector(_a, Math.max(0.6, this.dh * 0.6)); X.mesh.quaternion.copy(cam.quaternion); X.mesh.scale.setScalar(Math.max(2.7, 3.4 * this.dh));
    const S = this.shade; const black = t >= lit && t < T.insideMs + 60 ? 1 - seg(t, T.insideMs - 20, T.insideMs + 60) : 0;
    S.time.value = t / 1000; S.middle.value.copy(this.heart); S.from.value.copy(this.heart).addScaledVector(_a, 4); S.size.value = Math.max(0.6, this.dh); S.eaten.value = 0.5 * seg(t, T.impactMs + 50, T.insideMs + 40); S.dark.value.set(0.012, 0.006, 0.035); S.burn.value.set(2.6, 1.5, 0.45);
    S.follow(this.foe, black);
    if (hit(T.clickMs)) this.d.rig.shake(0.12, 120);
  }

  // ---- the lens ----------------------------------------------------------------------------------------------------------------------------------

  private lens(t: number): void {
    const c = this.d.rig.cine; const h = this.h; const L = this.dist; const s = this.s; const f = Math.max(0.8, this.dh);
    if (t < T.leadMs) {
      const k = seg(t, 0, T.leadMs);
      this.at(lerp(1.02, 0.86, k) * h, lerp(0.62, 0.52, k) * h, 0.3 * h, c.pos); this.at(0, 0, 0.48 * h, c.look); c.fov = lerp(54, 48, k);
    } else if (t < T.looseMs) {
      const k = easeOut(seg(t, T.leadMs, T.looseMs));
      c.pos.copy(this.eyeAt).addScaledVector(this.fw, lerp(0.3, 0.235, k) * h).addScaledVector(this.rt, lerp(0.2, 0.15, k) * h * s); c.pos.y += 0.012 * h;
      c.look.copy(this.eyeAt).addScaledVector(this.rt, -0.02 * h * s); c.look.y -= 0.004 * h; c.fov = lerp(30, 24, k); c.roll = lerp(0.09, 0.02, k) * s;
    } else if (t < T.netMs) {
      const k = seg(t, T.looseMs, T.netMs);
      this.at(lerp(0.66, 0.8, easeOut(k)) * h, lerp(0.34, 0.46, k) * h, 0.05 * h, c.pos); this.at(0, 0, lerp(0.56, 0.66, smooth(k)) * h, c.look); c.fov = lerp(66, 76, k); c.roll = lerp(-0.08, 0.04, k) * s;
    } else if (t < T.hushMs) {
      const k = smooth(seg(t, T.netMs, T.hushMs));
      c.pos.copy(this.claws).addScaledVector(this.fw, lerp(0.56, 0.34, k) * h).addScaledVector(this.rt, lerp(0.16, 0.07, k) * h * s); c.pos.y += lerp(-0.1, -0.035, k) * h;
      c.look.copy(this.claws); c.look.y += lerp(0.05, 0.03, k) * h; c.fov = lerp(52, 40, k); c.roll = lerp(-0.05, 0, k) * s;
    } else if (t < T.releaseMs) {
// two small figures, however far apart they stand (a battle of two against two): the lens looks between them and opens until it holds both
      c.pos.copy(this.mid).addScaledVector(this.rt, 6.3 * s).addScaledVector(this.fw, 2.0); c.pos.y = this.mid.y + 0.55;
      _a.subVectors(this.A, c.pos).setY(0).normalize(); _b.subVectors(this.D, c.pos).setY(0).normalize(); const half = Math.acos(Math.min(1, _a.dot(_b))) / 2 + 0.17;
      c.look.copy(_a).add(_b).normalize().multiplyScalar(6).add(c.pos); c.look.y = this.mid.y + h * 0.42; c.fov = Math.min(74, Math.max(holding(h * 1.1, 7.2), (360 / Math.PI) * Math.atan(Math.tan(half) / this.d.rig.camera.aspect)));
    } else if (t < T.sinkMs) {
      const k = easeOut(seg(t, T.releaseMs, T.sinkMs));
      this.at(lerp(-0.3, -0.4, k) * h, lerp(0.66, 0.74, k) * h, lerp(0.2, 0.25, k) * h, c.pos); this.at(L * 0.62, 0, lerp(0.46, 0.38, k) * h, c.look); c.fov = lerp(66, 60, k); c.roll = 0.06 * s * (1 - k);
    } else if (t < T.insideMs) {
      // by the foe, low; the same shot holds the blow
      const k = seg(t, T.sinkMs, T.impactMs); const b = t < T.impactMs ? 0 : seg(t, T.impactMs, T.insideMs);
      c.pos.copy(this.D).addScaledVector(this.fw, -Math.min(0.42 * L, lerp(1.05, 0.9, k) * f + 0.9)).addScaledVector(this.rt, lerp(1.35, 1.2, k) * f * s + 0.35 * s); c.pos.y = this.D.y + 0.22 * f + 0.08; c.look.copy(this.heart); c.look.y += 0.04 * f;
      c.fov = lerp(50, 44, k) + 9 * easeOut(b); c.roll = lerp(0.05, 0, k) * s;
    } else if (t < T.wideMs) {
      const k = easeOut(seg(t, T.insideMs, T.wideMs));
      this.at(lerp(0.72, 0.42, k) * L, lerp(0.9, 1.9, k), lerp(0.5, 1.15, k), c.pos); this.at(L, -0.4, lerp(0.45 + 0.35 * f, 1.0 + 0.6 * f, k), c.look); c.fov = lerp(82, 70, k); c.roll = lerp(-0.14, 0.02, k) * s;
    } else {
      const k = seg(t, T.wideMs, T.homeMs + 300);
      this.at(lerp(-0.46, -0.56, k) * h, lerp(0.62, 0.7, k) * h, lerp(0.3, 0.36, k) * h, c.pos); this.at(L * 0.72, 0, lerp(0.5, 0.56, k) * h, c.look); c.fov = lerp(66, 62, k);
    }
  }

  protected hideAll(): void {
    for (const m of [this.plates.mesh, this.net.mesh, this.beyond.mesh, this.floor.mesh, this.blast.mesh]) m.visible = false;
    for (const m of [this.grain, this.halo, this.glint]) alphaOf(m, 0);
    this.shade.drop();
  }

  dispose(): void {
    for (const m of [this.plates.mesh, this.net.mesh, this.beyond.mesh, this.floor.mesh, this.blast.mesh]) { m.geometry.dispose(); (m.material as MeshBasicNodeMaterial).dispose(); }
    this.shade.dispose();
  }
}
