/**
 * The film of Stellar Devour, Noxmyth's signature move (films/film.ts): the first night, and the thing that eats it.
 *
 *   0     the cut-in band. Behind it the arena is gone: a sky thick with stars, and she floats before it, folded like a bud
 *   1100  her face, close: the eyes open; behind her the first stars begin to run
 *   1500  from the ground: she opens all four arms and the whole sky pours into one point over her crown, which opens into a black hole
 *   2060  from behind her raised hands: the hole fills the picture, its disc stands up over its own top
 *   2550  everything stops. Two small figures under it, an empty black sky; the last star runs in and is out at 2660
 *   2700  over her shoulder: she gives it away; it drifts to the foe
 *   2960  from behind the foe, low: it comes down on us, light and stones torn up into threads
 *   3200  it swallows (the damage frame): the picture closes like a throat. Black
 *   3300  one violet ring runs out of the dark
 *   3420  over her shoulder: the foe in an empty night, and the stars come back one by one
 *   4300  the lens goes home, there at 4900
 *
 * No white flash at all.
 */
import { InstancedMesh, Matrix4, Object3D, Vector3 } from 'three/webgpu';
import type { Mesh, MeshBasicNodeMaterial } from 'three/webgpu';
import type { CinemaDeps, CinemaSet, Grade } from '../cinema.js';
import { FILM, Film, smooth } from './film.js';
import type { Hit } from './film.js';
import { Abyss, BlackHole, Firmament, Threads, Throat } from './devourKit.js';
import { holding, onLens, overLens, placeDish, placeSky, seenAgainst } from './lensKit.js';
import { PH, alphaOf, clamp01, easeIn, easeOut, env, lerp, linInto, pulse, recipe, rng, seg } from '../signatureKit.js';
import type { SigUserData } from '../signatureKit.js';

const T = Object.freeze({
  leadMs: FILM.leadMs, eyesMs: 1370, birthMs: 1540, heroMs: 1500, underMs: 2060, hushMs: 2550, lastMs: 2660, giveMs: FILM.releaseMs, foeMs: 2960,
  impactMs: FILM.impactMs, ringMs: 3300, wideMs: 3420, homeMs: FILM.homeMs, rocks: 46,
});

const GATHER = recipe('film_devour_gather', [
  PH({ motion: 'drain', count: 170, color: '#b88cff', color2: '#ffe6d0', shape: 'streak', size: 0.07, sizeEnd: 0.4, lifeMs: 460, spreadMs: 620, radius: 2.8, height: 0.5, drag: 0.001, speed: 0.2, intensity: 1.9 }),
], 0.2);
const DUST = recipe('film_devour_dust', [
  PH({ motion: 'rise', count: 90, color: '#7a4ad8', color2: '#e8d0ff', shape: 'pixel', size: 0.045, sizeEnd: 0.4, lifeMs: 900, spreadMs: 700, radius: 1.7, height: 0.02, gravity: -3.4, speed: 0.6, swirl: 2.2, intensity: 1.8 }),
], 0.3);
const HIT = { ...recipe('film_devour_hit', [
  PH({ motion: 'burst', count: 150, color: '#9a5aff', color2: '#f0dcff', shape: 'streak', size: 0.12, sizeEnd: 0.05, lifeMs: 900, spreadMs: 40, speed: 8, drag: 2, gravity: 1, height: 0.5, delay: 110, intensity: 2.6 }),
  PH({ motion: 'burst', count: 120, color: '#c8a0ff', color2: '#ffffff', shape: 'star', size: 0.09, sizeEnd: 0.2, lifeMs: 1700, spreadMs: 200, speed: 2.6, drag: 1.2, gravity: -0.3, height: 0.5, delay: 180, intensity: 2.2 }),
], 1), chroma: { amount: 0.016, ms: 300 } };

const ASH = recipe('film_devour_ash', [
  PH({ motion: 'rise', count: 130, color: '#8a4aff', color2: '#e6ccff', shape: 'pixel', size: 0.06, sizeEnd: 0.3, lifeMs: 1400, spreadMs: 700, radius: 0.9, height: 0.05, gravity: -1.6, speed: 0.7, swirl: 1.5, intensity: 2 }),
], 0.3);

const _a = new Vector3(); const _b = new Vector3(); const _o = new Object3D(); const _hide = new Matrix4().makeScale(0, 0, 0); const _xy = { x: 0, y: 0 };

export class StellarDevourFilm extends Film {
  private readonly sky = new Firmament();
  private readonly hole = new BlackHole(this.sky);
  private readonly floor = new Abyss();
  private readonly threads = new Threads();
  private readonly throat = new Throat();
  private readonly eyeL: Mesh; private readonly eyeR: Mesh; private readonly last1: Mesh; private readonly seedStar: Mesh;
  private readonly rings: readonly Mesh[];
  private readonly rocks: InstancedMesh;
  private readonly seeds: readonly (readonly [number, number, number, number])[];
  private readonly head = new Vector3();
  /** over her crown, and where the hole is now */
  private readonly high = new Vector3(); private readonly at0 = new Vector3();
  private size = 0;

  constructor(d: CinemaDeps, grade: Grade, set: CinemaSet) {
    super(d, grade, set, 'devour');
    const k = d.kit;
    this.eyeL = set.flares.mesh('devour-eye-l'); this.eyeR = set.flares.mesh('devour-eye-r'); this.last1 = set.flares.mesh('devour-last-star'); this.seedStar = set.flares.mesh('devour-seed');
    const paint = (m: Mesh, hex: string, gain: number): void => { linInto(hex, gain, (m.userData as unknown as SigUserData).sigColor); };
    paint(this.eyeL, '#a050ff', 1.6); paint(this.eyeR, '#a050ff', 1.6); paint(this.last1, '#fff0dc', 1.8); paint(this.seedStar, '#e8c8ff', 1.8);
    this.rings = [0, 1].map((i) => { const m = k.glowMesh(k.ringThin, `ewa:cinema:devour-ring${i}`, i === 0 ? '#a868ff' : '#7030e0', i === 0 ? 3.2 : 2.2, 0); m.renderOrder = 41; return m; });
    this.rocks = new InstancedMesh(k.gem, k.solid, T.rocks);
    this.rocks.name = 'ewa:cinema:devour-rocks'; this.rocks.frustumCulled = false; this.rocks.visible = false; this.rocks.layers.mask = this.rings[0]!.layers.mask;
    this.rocks.userData = { sigColor: new Vector3(0.012, 0.009, 0.02), sigColor2: new Vector3(0.75, 0.32, 1.5), sigAlpha: 1, sigRim: 0 };
    const r = rng(0xd5c0); this.seeds = Array.from({ length: T.rocks }, () => [r(), r(), r(), r()] as const);
    this.root.add(this.sky.mesh, this.floor.mesh, this.hole.mesh, this.threads.mesh, this.rocks, this.eyeL, this.eyeR, this.last1, this.seedStar, ...this.rings, this.throat.mesh);
    this.hideAll();
  }

  protected open(): void {
    placeSky(this.sky.mesh, this.d.center); this.sky.centre.value.copy(this.d.center);
    this.sky.river.value.copy(this.rt).multiplyScalar(0.8 * this.s).setY(0.62).addScaledVector(this.fw, 0.1).normalize();
    placeDish(this.floor.mesh, this.d.center, Math.min(this.A.y, this.D.y));
    this.at(-0.2 * this.h, 0, 1.5 * this.h, this.high);
    this.floor.from.value.set(this.D.x - this.d.center.x, 0, this.D.z - this.d.center.z);
  }

  protected shoot(t: number, hit: Hit): void {
    this.headAt(this.head); this.head.y += this.h * 0.1;
    this.lens(t);
    this.hang(t);
    this.world(t, hit);
    this.things(t, hit);
    this.debris(t);
  }

  /** 0 over her crown ... 1 at the foe: it goes slowly, as heavy things do, then falls. */
  private drift(t: number): number { const k = seg(t, T.giveMs + 20, T.impactMs); return 0.22 * k + 0.78 * k * k * k; }

  // ---- the hole -------------------------------------------------------------------------------------------------------------------

  private hang(t: number): void {
    const h = this.h; const H = this.hole; const cam = this.d.rig.cine;
    const k = this.drift(t); const born = easeOut(seg(t, T.birthMs, 2120));
    _a.copy(this.D); _a.y += this.dh * 0.55;
    this.at0.copy(this.high).lerp(_a, k); this.at0.y += Math.sin(k * Math.PI) * 0.12 * h;
    const over = Math.min(0.42, Math.max(0.12, this.dh * 0.16));
    this.size = lerp(0.135 * h * Math.min(1, 2.6 / h), over, smooth(seg(t, 2820, T.impactMs))) * (0.03 + 0.97 * born) * (1 - easeIn(seg(t, T.impactMs - 10, T.impactMs + 60)));
    const on = t >= T.birthMs && t < T.impactMs + 60;
    H.mesh.visible = on; H.level.value = on ? 1 : 0;
    if (!on) return;
    H.at.value.copy(this.at0); H.size.value = Math.max(0.004, this.size); H.disc.value = env(t, T.birthMs + 60, 2150, T.impactMs, T.impactMs + 60) * (t >= T.hushMs && t < T.giveMs ? 0.8 : 1);
    H.time.value = this.flow(t);
    // the disc leans towards the lens, a little differently in every shot, so that its far side stands up over the top
    _b.subVectors(cam.pos, this.at0).normalize();
    H.axis.value.set(0, 1, 0).addScaledVector(_b, 0.12 - _b.y).addScaledVector(this.rt, 0.14 * this.s).normalize();
    H.mesh.position.copy(this.at0); H.mesh.scale.setScalar(this.size * BlackHole.REACH * 1.02);
    H.mesh.quaternion.copy(this.d.rig.camera.quaternion);
    _o.position.copy(this.at0); _o.lookAt(cam.pos); H.mesh.quaternion.copy(_o.quaternion);
  }

  /** The clock of everything that turns: it stands still in the held breath. */
  private flow(t: number): number { return (t < T.hushMs ? t : t < T.giveMs ? T.hushMs : t - (T.giveMs - T.hushMs)) / 1000; }

  // ---- the night, the floor, the light -------------------------------------------------------------------------------------------

  private world(t: number, hit: Hit): void {
    const d = this.d; const S = this.sky; const G = this.floor; const c = d.rig.cine; const flow = this.flow(t);
    const still = t >= T.hushMs && t < T.giveMs ? 1 : 0;
    S.level.value = env(t, 40, 330, T.homeMs + 60, T.homeMs + 480); S.mesh.visible = S.level.value > 0.002; S.time.value = flow;
    const after = t >= T.impactMs + 100;
    S.fall.value = after ? 0 : lerp(0, 0.16, seg(t, 1180, T.heroMs)) + 0.84 * Math.pow(seg(t, T.heroMs, T.hushMs), 1.25);
    // after it has eaten the sky is empty, and one star after the other comes back
    S.lit.value = after ? 0.25 + 0.75 * smooth(seg(t, T.wideMs, T.homeMs + 80)) : 1; S.cloud.value = after ? 0.25 + 0.75 * seg(t, T.wideMs, 4300) : 1;
    S.wave.value = after ? lerp(-0.05, 3.3, seg(t, T.wideMs - 40, 4240)) : -1; S.waveOn.value = after ? env(t, T.wideMs - 40, T.wideMs + 60, 3900, 4240) : 0;
    if (after) { _a.copy(this.D); _a.y += this.dh * 0.5; } else _a.copy(t < T.birthMs ? this.high : this.at0);
    seenAgainst(c.pos, _a, d.center, S.sink);
    const glow = this.hole.mesh.visible ? this.hole.disc.value : 0;
    G.level.value = S.level.value; G.mesh.visible = G.level.value > 0.002; G.time.value = flow;
    G.under.value.set(this.at0.x - d.center.x, this.at0.y - this.A.y, this.at0.z - d.center.z);
    G.glow.value = glow * (1 - 0.55 * still) + env(t, 60, 500, 1500, 1700) * 0.25; G.pull.value = env(t, 1650, 2300, T.hushMs - 20, T.hushMs + 20) + env(t, 2760, 2980, T.impactMs, T.impactMs + 30);
    const run = seg(t, T.ringMs + 40, 4250); G.wave.value = 0.2 + easeOut(run) * 7; G.waveOn.value = run > 0 ? Math.pow(1 - run, 2.6) : 0;
    if (hit(T.heroMs + 60)) this.burst(DUST, 'user', 1000);
    if (hit(T.birthMs)) d.rig.shake(0.12, 900);
    if (hit(T.giveMs)) d.rig.shake(0.35, 380);
    if (hit(T.foeMs)) { this.burst(DUST, 'foe', 500); d.rig.shake(0.3, 230); }
    if (hit(T.impactMs)) this.burst(HIT, 'foe', 1200);
    if (hit(T.ringMs)) d.rig.shake(0.5, 700);
    if (hit(T.wideMs + 40)) this.burst(ASH, 'foe', 1300);
    const k = env(t, 200, 700, T.homeMs - 100, T.homeMs + 450); const land = t >= T.ringMs ? Math.exp(-(t - T.ringMs) / 420) : 0;
    d.beacons(k, 0.55, 0.22, 1.35, 1 + k * (glow * 0.5 + land * 1.6 - 0.9 * still));
    const dark = env(t, 60, 420, T.homeMs - 40, T.homeMs + 520);
    this.grade(dark, lerp(0.72, 0.42, still) + glow * 0.12 * (1 - still) + land * 0.3, 0.5);
  }

  // ---- lights, threads, rings ----------------------------------------------------------------------------------------------------

  private things(t: number, hit: Hit): void {
    const h = this.h; const cam = this.d.rig.camera; const c = this.d.rig.cine;
    // the eyes that open in the close shot
    const lit = pulse(t, T.eyesMs - 40, T.heroMs + 200) * (t < T.heroMs ? 1 : 0);
    for (const [m, n] of [[this.eyeL, 'eyeL'], [this.eyeR, 'eyeR']] as const) {
      if (!this.joint(n, m.position)) m.position.copy(this.head).addScaledVector(this.fw, h * 0.12);
      m.position.addScaledVector(_a.subVectors(c.pos, m.position).normalize(), 0.06 * h); m.quaternion.copy(cam.quaternion); m.scale.setScalar(h * (0.05 + 0.13 * lit)); alphaOf(m, lit * 0.3);
    }
    // the first light where the hole will be, and the last star that runs into it
    const seed = pulse(t, T.birthMs - 120, T.birthMs + 200);
    this.seedStar.position.copy(this.at0); this.seedStar.quaternion.copy(cam.quaternion); this.seedStar.scale.setScalar(h * (0.15 + 0.7 * seed)); alphaOf(this.seedStar, seed);
    const go = seg(t, T.hushMs + 10, T.lastMs); const on = go > 0 && go < 1;
    _b.copy(this.mid).addScaledVector(this.fw, 1.9).addScaledVector(this.rt, -2.6 * this.s); _b.y = this.A.y + Math.max(3.5, h * 2);
    this.last1.position.copy(_b).lerp(this.at0, go * go * go); this.last1.quaternion.copy(cam.quaternion); this.last1.scale.setScalar(0.75 * (1 - 0.5 * go * go)); alphaOf(this.last1, on ? Math.min(1, go * 8) : 0);
    // the threads: off the ground round her while she gathers, then off the foe
    const mine = env(t, 1650, 2050, T.hushMs - 30, T.hushMs); const its = env(t, 2860, 3020, T.impactMs, T.impactMs + 20);
    const thr = this.threads; const foe = t >= T.giveMs;
    thr.level.value = Math.max(mine * 0.8, its); thr.time.value = this.flow(t); thr.mesh.visible = thr.level.value > 0.01;
    thr.foot.value.copy(foe ? this.D : this.A); thr.to.value.copy(this.at0); thr.wide.value = foe ? Math.max(0.8, this.dh * 0.6) : h * 0.85; thr.high.value = foe ? this.dh * 0.8 : h * 0.25;
    if (hit(1700)) this.burst(GATHER, this.at0, 760);
    // the ring out of the dark: round the foe, over the black
    this.rings.forEach((m, i) => {
      const k = seg(t, T.ringMs + i * 70, T.ringMs + 620 + i * 90); const r = lerp(0.15, 6.4, easeOut(k)) * (1 - 0.12 * i);
      m.position.copy(this.D); m.position.y += Math.min(0.3, this.dh * 0.45); m.rotation.set(-Math.PI / 2 + 0.05 * this.s, 0.07 * i, 0); m.scale.set(r, r, 0.35 + 0.4 * (1 - k)); alphaOf(m, k > 0 && k < 1 ? Math.pow(1 - k, 1.2) : 0);
    });
  }

  /** Stones: they lift round her and circle in under the hole, hang in the held breath, and at the foe the ground itself is taken. */
  private debris(t: number): void {
    const im = this.rocks; const h = this.h; const foe = t >= T.foeMs - 20;
    im.visible = t > 1700 && t < T.impactMs + 40;
    if (!im.visible) return;
    const time = this.flow(t); const lift = foe ? seg(t, T.foeMs - 20, T.impactMs) : seg(t, 1700, T.hushMs); const wide = foe ? Math.max(1.1, this.dh * 0.75) : h * 0.95; const from = foe ? this.D : this.A;
    for (let i = 0; i < T.rocks; i++) {
      const q = this.seeds[i]!; const k = clamp01(lift * 1.5 - q[3] * (foe ? 0.5 : 0.7)); const u = foe ? k * k : k * k * (0.35 + 0.6 * q[0]); const a = q[0] * Math.PI * 2 + u * (3 + 3 * q[1]) + time * 0.5;
      const r = wide * (0.55 + q[1] * 0.9) * (1 - 0.92 * u); const size = (0.026 + q[2] * q[2] * (foe ? 0.05 : 0.1)) * Math.min(1, h * 0.6) * Math.min(1, k * 6) * (1 - 0.8 * easeIn(u));
      if (size < 0.004 || u > 0.985) { im.setMatrixAt(i, _hide); continue; }
      _o.position.copy(from).lerp(this.at0, u); _o.position.y = lerp(from.y + 0.03, this.at0.y, u); _o.position.addScaledVector(this.fw, Math.cos(a) * r).addScaledVector(this.rt, Math.sin(a) * r);
      _o.rotation.set(time * (1 + 3 * q[0]), time * (1 + 2 * q[1]), q[2] * 6); _o.scale.set(size * (1 - 0.5 * u), size * (1 + 2.4 * u), size * (1 - 0.5 * u)); _o.updateMatrix(); im.setMatrixAt(i, _o.matrix);
    }
    im.instanceMatrix.needsUpdate = true;
  }

  // ---- the lens ------------------------------------------------------------------------------------------------------------------

  private lens(t: number): void {
    const c = this.d.rig.cine; const h = this.h; const L = this.dist; const s = this.s;
    if (t < T.leadMs) {
      const k = seg(t, 0, T.leadMs);
      this.at(lerp(2.0, 1.6, k) * h, 0.95 * h, 0.3 * h, c.pos); this.at(0, 0, 0.66 * h, c.look); c.fov = lerp(42, 36, k);
    } else if (t < T.heroMs) {
      const k = easeOut(seg(t, T.leadMs, T.heroMs));
      c.pos.copy(this.head).addScaledVector(this.fw, lerp(0.92, 0.74, k) * h).addScaledVector(this.rt, lerp(0.34, 0.2, k) * h * s); c.pos.y += lerp(-0.12, -0.03, k) * h;
      c.look.copy(this.head); c.look.y += 0.02 * h; c.fov = lerp(36, 31, k); c.roll = lerp(-0.12, -0.03, k) * s;
    } else if (t < T.underMs) {
      const k = seg(t, T.heroMs, T.underMs);
      this.at(lerp(1.05, 1.3, easeOut(k)) * h, lerp(0.35, 0.62, k) * h, 0.12 * h, c.pos); this.at(0, 0, lerp(0.86, 1.1, smooth(k)) * h, c.look);
      c.fov = lerp(60, 70, k); c.roll = lerp(0.05, -0.02, k) * s;
    } else if (t < T.hushMs) {
      const k = smooth(seg(t, T.underMs, T.hushMs));
      this.at(lerp(-1.75, -1.5, k) * h, lerp(0.7, 0.3, k) * h, lerp(0.5, 0.7, k) * h, c.pos); this.at(0, 0, lerp(1.06, 1.2, k) * h, c.look);
      c.fov = lerp(60, 52, k); c.roll = lerp(-0.14, 0.03, k) * s;
    } else if (t < T.giveMs) {
      const wide = Math.min(6.9, Math.max(5.4, L * 1.15));
      c.pos.copy(this.mid).addScaledVector(this.rt, wide * s); c.pos.y = this.mid.y + 0.4; c.look.copy(this.mid); c.look.y += h * 0.94; c.fov = holding(h * 2, wide);
    } else if (t < T.foeMs) {
      const k = easeOut(seg(t, T.giveMs, T.foeMs));
      this.at(lerp(-1.0, -1.18, k) * h, lerp(0.9, 1.06, k) * h, lerp(0.42, 0.5, k) * h, c.pos); this.at(L * 0.5, 0, lerp(1.2, 1.02, k) * h, c.look);
      c.fov = lerp(64, 58, k); c.roll = 0.06 * s * (1 - k);
    } else if (t < T.impactMs + 100) {
      const k = seg(t, T.foeMs, T.impactMs); const f = this.dh;
      this.at(L + Math.max(1.5, 1.25 * f), lerp(0.85, 0.65, k) * Math.max(1, f * 0.8), 0.14 + 0.06 * f, c.pos); _a.copy(this.D); _a.y += f * 0.62; c.look.copy(_a).lerp(this.at0, 0.35);
      c.fov = lerp(58, 50, k); c.roll = lerp(0.07, -0.05, k) * s;
    } else {
      const k = seg(t, T.wideMs - 60, T.homeMs + 300);
      this.at(lerp(-0.85, -1.1, k) * h, lerp(0.95, 1.08, k) * h, lerp(0.2, 0.3, k) * h, c.pos); this.at(L * 0.8, 0, lerp(0.85, 1.12, k) * h, c.look); c.fov = lerp(52, 58, k);
    }
  }

  protected override last(t: number): void {
    const c = this.d.rig.cine; const k = this.throat;
    k.shut.value = easeIn(seg(t, T.impactMs - 100, T.impactMs + 14)); k.rim.value = env(t, T.impactMs - 60, T.impactMs - 20, T.impactMs + 5, T.impactMs + 25); k.alpha.value = 1 - seg(t, T.wideMs, T.wideMs + 220);
    k.mesh.visible = t >= T.impactMs - 100 && t < T.wideMs + 220;
    if (!k.mesh.visible) return;
    overLens(k.mesh, c, this.d.rig.camera); onLens(this.at0, c, _xy); k.mx.value = _xy.x; k.my.value = _xy.y; k.aspect.value = this.d.rig.camera.aspect;
  }

  protected hideAll(): void {
    for (const m of [this.sky.mesh, this.hole.mesh, this.floor.mesh, this.threads.mesh, this.throat.mesh, this.rocks]) m.visible = false;
    for (const m of [this.eyeL, this.eyeR, this.last1, this.seedStar, ...this.rings]) alphaOf(m, 0);
  }

  dispose(): void {
    for (const m of [this.sky.mesh, this.hole.mesh, this.floor.mesh, this.threads.mesh, this.throat.mesh]) { m.geometry.dispose(); (m.material as MeshBasicNodeMaterial).dispose(); }
    this.rocks.dispose();
  }
}
