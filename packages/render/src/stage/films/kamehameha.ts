/**
 * The film of Kamehameha, Zenryu's signature move (films/film.ts: the clock every film shares).
 *
 * The idea: it does not make light, it takes it. All the light of a dawn above the clouds goes into the ball between its hands until
 * the world is black, and comes out again in one line that runs to the horizon and round it; then the sun comes up.
 *
 *   0     the cut-in band. Behind it: a peak over a sea of clouds, the hour before the sun
 *   1100  the eyes, close; the air starts to move
 *   1400  from the ground: the hands meet and sweep to the hip, stones leave the rock
 *   1760  at the hip: the ball catches, threads of light run into it
 *   2130  from far behind and above: the whole sky pours into two small hands, the dark closing in from the edge of the world
 *   2550  nothing left but the ball. Head on, from where the foe stands; no sound
 *   2700  the hands open towards the lens: white (the first flash)
 *   2800  close beside it: the roar over the hands, the beam going past the lens
 *   3010  behind the foe: the head of the beam comes on, as wide as the picture
 *   3200  it lands (the damage frame): white (the second flash), the foe a shadow in it
 *   3290  from the side: the beam from one edge of the picture to the other
 *   3480  over its shoulder: the beam to the edge of the world, the clouds thrown open under it
 *   3800  it thins to a thread; a line of light runs round the horizon, and the sun comes up where the beam went
 *   4300  the lens goes home, there at 4900
 */
import { IcosahedronGeometry, InstancedMesh, Matrix4, Object3D, Quaternion, Vector3 } from 'three/webgpu';
import type { Mesh } from 'three/webgpu';
import type { CinemaDeps, CinemaSet, Grade } from '../cinema.js';
import { PH, alphaOf, clamp01, easeIn, easeOut, env, lerp, pulse, recipe, rng, seg } from '../signatureKit.js';
import type { SigUserData } from '../signatureKit.js';
import { FILM, Film, UP, smooth } from './film.js';
import type { Hit } from './film.js';
import { Ball, Beam, CloudSky, Glare, Peak, Threads, Vista } from './kamehamehaKit.js';
import { Shade } from './skinKit.js';

const K = Object.freeze({
  leadMs: FILM.leadMs, lowMs: 1400, ballMs: 1760, skyMs: 2130, hushMs: 2550, fireMs: FILM.releaseMs, behindMs: 2800, foeMs: 3010, impactMs: FILM.impactMs, sideMs: 3290, lineMs: 3480, dawnMs: 3800, homeMs: FILM.homeMs,
  rocks: 46,
});

const LIFT = recipe('film_kamehameha_lift', [
  PH({ motion: 'rise', count: 150, color: '#ffd9b0', color2: '#8fc8ff', shape: 'pixel', size: 0.05, sizeEnd: 0.4, lifeMs: 1000, spreadMs: 900, radius: 1.5, height: 0.02, gravity: -2.4, speed: 1.1, swirl: 0.8, intensity: 1.5 }),
], 0.2);
const DRAIN = recipe('film_kamehameha_drain', [
  PH({ motion: 'drain', count: 170, color: '#6fc4ff', color2: '#ffffff', shape: 'streak', size: 0.07, sizeEnd: 0.4, lifeMs: 420, spreadMs: 620, radius: 2.2, height: 0.5, drag: 0.001, speed: 0.2, intensity: 2.2 }),
], 0.2);
const HIT = { ...recipe('film_kamehameha_hit', [
  PH({ motion: 'burst', count: 210, color: '#8fd4ff', color2: '#ffffff', shape: 'streak', size: 0.15, sizeEnd: 0.05, lifeMs: 760, spreadMs: 60, speed: 10, drag: 1.6, gravity: 2, height: 0.5, intensity: 3 }),
  PH({ motion: 'burst', count: 90, color: '#2a86ff', color2: '#bfe8ff', shape: 'disc', size: 0.22, sizeEnd: 0.1, lifeMs: 900, spreadMs: 90, speed: 6, drag: 2.2, height: 0.5, intensity: 2.2 }),
], 1), chroma: { amount: 0.02, ms: 260 } };
const MOTES = recipe('film_kamehameha_motes', [
  PH({ motion: 'rise', count: 130, color: '#ffd8a0', color2: '#ffffff', shape: 'disc', size: 0.05, sizeEnd: 0.5, lifeMs: 1100, spreadMs: 500, radius: 2.4, height: 0.05, gravity: -0.8, speed: 0.5, swirl: 0.6, intensity: 1.8 }),
], 0.2);

const _a = new Vector3(); const _b = new Vector3(); const _c = new Vector3(); const _q = new Quaternion(); const _r = new Quaternion(); const _o = new Object3D(); const _m = new Matrix4();
const _hide = new Matrix4().makeScale(0, 0, 0); const Z = new Vector3(0, 0, 1);

export class KamehamehaFilm extends Film {
  private readonly vista = new Vista(); private readonly sky = new CloudSky(this.vista); private readonly peak = new Peak(this.vista);
  private readonly ball = new Ball(); private readonly threads = new Threads(); private readonly beam = new Beam(); private readonly glare = new Glare(); private readonly shade = new Shade('kamehameha-shade');
  private readonly flare: Mesh; private readonly eyes: readonly Mesh[]; private readonly stone = new IcosahedronGeometry(1, 0); private readonly rocks: InstancedMesh;
  private readonly seeds: readonly (readonly [number, number, number, number])[];
  private readonly hands = new Vector3(); private readonly head = new Vector3(); private readonly mouth = new Vector3();
  /** how large the ball is now (m, its radius) */
  private size = 0.1;

  constructor(d: CinemaDeps, grade: Grade, set: CinemaSet) {
    super(d, grade, set, 'kamehameha');
    const k = d.kit;
    this.flare = set.flares.mesh('kamehameha-flare'); (this.flare.userData as unknown as SigUserData).sigColor.set(0.35, 1.1, 3);
    this.eyes = [0, 1].map((i) => { const m = set.flares.mesh(`kamehameha-eye${i}`); (m.userData as unknown as SigUserData).sigColor.set(2.4, 0.2, 0.06); return m; });
    // no two corners of a stone stand equally far out
    const at = this.stone.getAttribute('position'); for (let i = 0; i < at.count; i++) { const j = 0.78 + 0.34 * Math.abs(Math.sin(at.getX(i) * 7.1 + at.getY(i) * 13.3 + at.getZ(i) * 4.7)); at.setXYZ(i, at.getX(i) * j, at.getY(i) * j * 0.72, at.getZ(i) * j); } this.stone.computeVertexNormals();
    this.rocks = new InstancedMesh(this.stone, k.solid, K.rocks);
    this.rocks.name = 'ewa:cinema:kamehameha-rocks'; this.rocks.frustumCulled = false; this.rocks.visible = false; this.rocks.layers.mask = this.flare.layers.mask;
    this.rocks.userData = { sigColor: new Vector3(0.05, 0.045, 0.06), sigColor2: new Vector3(0.1, 0.3, 0.75), sigAlpha: 1, sigRim: 0 };
    const r = rng(0x6b61); this.seeds = Array.from({ length: K.rocks }, () => [r(), r(), r(), r()] as const);
    this.root.add(this.sky.mesh, this.peak.mesh, this.ball.mesh, this.threads.mesh, this.beam.mesh, this.flare, ...this.eyes, this.rocks, this.glare.mesh, this.shade.mesh);
    this.hideAll();
  }

  protected open(): void {
    const g = this.peak; const v = this.vista;
    this.sky.mesh.position.copy(this.d.center); this.sky.mesh.scale.setScalar(FILM.skyM);
    g.mesh.position.copy(this.d.center); g.mesh.position.y = Math.min(this.A.y, this.D.y) + 0.03; g.mesh.scale.set(Peak.HALF, 1, Peak.HALF);
    g.mid.value.copy(this.d.center); g.feet.value.copy(this.A);
    v.way.value.copy(this.fw); v.from.value.copy(this.A).setY(this.A.y + this.h * 0.45);
  }

  protected shoot(t: number, hit: Hit): void {
    this.aim(t);
    const f = t < K.hushMs ? t : t < K.fireMs ? K.hushMs : t - (K.fireMs - K.hushMs);
    this.world(t, f / 1000, hit); this.power(t, f / 1000, hit); this.strike(t, hit); this.debris(t); this.lens(t);
  }

  /** Between the two fists: the middle of them, a hand's breadth along the forearms; on a card, where a body of its height would hold it. */
  private aim(t: number): void {
    const h = this.h; const h2 = this.hands.set(0, 0, 0); let n = 0;
    for (const s of ['L', 'R']) if (this.joint(`hand${s}`, _a) && this.joint(`fore${s}`, _b)) { h2.add(_a).addScaledVector(_b.subVectors(_a, _b).normalize(), h * 0.085); n++; }
    if (n === 2) h2.multiplyScalar(0.5); else this.at(t < K.fireMs ? 0.12 * h : 0.4 * h, t < K.fireMs ? 0.3 * h * this.s : 0, 0.45 * h, h2);
    if (t >= K.fireMs) h2.addScaledVector(this.fw, h * 0.05);
    this.headAt(this.head); if (!this.joint('jaw', this.mouth)) this.mouth.copy(this.head);
  }

  // ---- the sky and the rock -----------------------------------------------------------------------------------------------------

  private world(t: number, flow: number, hit: Hit): void {
    const d = this.d; const v = this.vista; const g = this.peak;
    const still = seg(t, K.hushMs, K.hushMs + 40) * (1 - seg(t, K.fireMs - 10, K.fireMs));
    v.time.value = flow; v.level.value = env(t, 40, 330, K.homeMs + 60, K.homeMs + 480); this.sky.mesh.visible = g.mesh.visible = v.level.value > 0.002;
    // the light goes; it comes back with the sun
    const taken = 0.1 * seg(t, K.ballMs, K.skyMs) + 0.9 * smooth(seg(t, K.skyMs - 60, K.hushMs - 20)); const back = smooth(seg(t, K.dawnMs + 20, K.dawnMs + 470));
    v.drain.value = taken * (1 - back); v.pull.value = env(t, K.ballMs - 60, K.ballMs + 200, K.hushMs - 90, K.hushMs - 10) * lerp(0.35, 1, seg(t, K.ballMs, K.skyMs + 150));
    v.ball.value.copy(this.hands);
    const land = t >= K.impactMs ? Math.exp(-(t - K.impactMs) / 300) : 0;
    const on = env(t, K.fireMs + 40, K.fireMs + 130, K.dawnMs - 40, K.dawnMs + 220);
    v.lamp.value = Math.max(env(t, K.ballMs, K.ballMs + 200, K.fireMs, K.fireMs + 200) * (0.6 + 0.5 * taken) * (1 - 0.45 * still), on * 0.9);
    v.beam.value = on * (1 + 0.5 * land); v.from.value.copy(this.hands).addScaledVector(this.fw, 0.1); v.way.value.copy(this.fw);
    v.wide.value = this.beam.wide.value; v.head.value = this.reach(t) * lerp(1, 40, easeIn(seg(t, K.impactMs, K.impactMs + 160)));
    v.part.value = easeOut(seg(t, K.impactMs, K.dawnMs + 500)); v.day.value = back; v.sun.value.copy(this.sunAt);
    v.run.value = 1.05 * smooth(seg(t, K.dawnMs - 40, K.dawnMs + 460)); v.line.value = env(t, K.dawnMs - 40, K.dawnMs + 40, K.dawnMs + 420, K.homeMs + 300);
    g.crack.value = easeOut(seg(t, K.lowMs + 120, K.hushMs)) * (1 - seg(t, K.dawnMs, K.dawnMs + 600)) * (0.75 + 0.25 * Math.sin(flow * 24)) * (1 - 0.6 * still);
    g.head.value = this.reach(t); g.furrow.value = env(t, K.fireMs, K.fireMs + 60, K.dawnMs, K.dawnMs + 420);
    if (hit(K.lowMs + 40)) this.burst(LIFT, 'user', 1100);
    if (hit(K.lowMs + 120)) d.rig.shake(0.1, K.skyMs - K.lowMs - 120);
    if (hit(K.behindMs)) d.rig.shake(0.55, 400);
    if (hit(K.sideMs)) d.rig.shake(0.5, 420);
    if (hit(K.dawnMs + 60)) this.burst(MOTES, 'user', 1100);
    // the lamps of the ring go out with the rest of the light
    const blow = t >= K.fireMs ? Math.exp(-(t - K.fireMs) / 260) : 0; const hot = env(t, 200, 700, K.homeMs - 100, K.homeMs + 450);
    d.beacons(hot, 0.3, 0.75, 1.5, lerp(1, 0.25 + 1.2 * v.lamp.value * (1 - taken * 0.6) + blow + land, hot));
    const dark = env(t, 60, 420, K.homeMs - 60, K.homeMs + 520);
    this.grade(dark, (lerp(0.72, 0.4, taken) + 0.12 * on - 0.12 * still) * (1 - back) + 0.56 * back + (t >= K.impactMs - 12 && t < K.sideMs ? 0.55 : 0), 0.5);
    this.user.setGlow(0);
  }
  private readonly sunAt = new Vector3(1, 0, 0);
  /** How far the head of the beam is from the hands (m). */
  private reach(t: number): number { const k = seg(t, K.fireMs + 20, K.impactMs); return t < K.fireMs ? 0 : lerp(this.h * 0.2, this.dist, 0.55 * k + 0.45 * k * k) + easeOut(seg(t, K.impactMs, K.impactMs + 200)) * 8; }

  // ---- the light in its hands ---------------------------------------------------------------------------------------------------

  private power(t: number, flow: number, hit: Hit): void {
    const h = this.h; const cam = this.d.rig.camera; const b = this.ball; const still = seg(t, K.hushMs, K.hushMs + 50) * (1 - seg(t, K.fireMs - 30, K.fireMs));
    const grow = easeOut(seg(t, K.ballMs - 20, K.ballMs + 260)) * 0.55 + 0.45 * seg(t, K.ballMs + 200, K.hushMs); const go = seg(t, K.fireMs - 15, K.fireMs + 75);
    // it swells with what it has drunk, draws in for the held breath, and bursts open at the lens
    this.size = h * (0.1 * grow + 0.006 * Math.sin(flow * 60) * grow) * (1 - 0.42 * still) * (1 + (t < K.behindMs ? 2.6 : 0.35) * easeIn(go));
    const lv = t < K.fireMs + 110 ? seg(t, K.ballMs - 20, K.ballMs + 70) : env(t, K.fireMs, K.fireMs + 1, K.dawnMs - 60, K.dawnMs + 120) * 0.45;
    b.time.value = flow; b.full.value = lerp(0.25, 1, seg(t, K.ballMs, K.hushMs)); b.rays.value = lerp(0.5, 1.3, seg(t, K.ballMs, K.hushMs)) * (1 - 0.85 * still) + 1.2 * go; b.level.value = lv;
    b.mesh.visible = lv > 0.002; b.mesh.position.copy(this.hands); b.mesh.quaternion.copy(cam.quaternion); b.mesh.scale.setScalar(Math.max(1e-3, this.size * 4));
    const th = this.threads; th.time.value = flow; th.ball.value.copy(this.hands); th.reach.value = h * lerp(1.0, 2.1, seg(t, K.ballMs, K.skyMs)); th.width.value = h * 0.011;
    th.level.value = env(t, K.ballMs - 40, K.ballMs + 160, K.hushMs - 80, K.hushMs); th.mesh.visible = th.level.value > 0.002;
    if (hit(K.ballMs)) { this.burst(DRAIN, this.hands, 620); this.d.rig.shake(0.2, 200); }
    // the first spark, and the last point of light of the held breath
    const spark = pulse(t, K.ballMs - 50, K.ballMs + 210); const lone = still * 0.75;
    this.flare.position.copy(this.hands).addScaledVector(_a.subVectors(cam.position, this.hands).normalize(), this.size * 1.1); this.flare.quaternion.copy(cam.quaternion);
    this.flare.scale.setScalar(h * (0.15 + 0.4 * spark + 0.4 * lone)); alphaOf(this.flare, Math.max(spark * 0.6, lone * 0.8));
    // its eyes, when nothing else is lit: red, the Majin's green
    const green = this.joint('flame', _a);
    for (let i = 0; i < 2; i++) { const e = this.eyes[i]!; if (!this.joint(i === 0 ? 'eyeL' : 'eyeR', _a)) { alphaOf(e, 0); continue; } (e.userData as unknown as SigUserData).sigColor.set(green ? 0.25 : 2.4, green ? 2.1 : 0.2, green ? 1.3 : 0.06); e.position.copy(_a).addScaledVector(_b.subVectors(cam.position, _a).normalize(), h * 0.035); e.quaternion.copy(cam.quaternion); const open = Math.max(0.9 * still, 0.55 * pulse(t, K.leadMs + 90, K.lowMs + 60)); e.scale.setScalar(h * lerp(0.05, 0.1, open)); alphaOf(e, open * 0.7); }
  }

  // ---- the beam -----------------------------------------------------------------------------------------------------------------

  private strike(t: number, hit: Hit): void {
    const h = this.h; const b = this.beam; const s = t / 1000; const thin = seg(t, K.dawnMs - 100, K.dawnMs + 200);
    const wide = Math.min(1.5, Math.max(h * 0.34, this.dh * 0.42)) * lerp(0.7, 1, easeOut(seg(t, K.fireMs, K.impactMs))) * (1 + 0.3 * seg(t, K.impactMs, K.lineMs)) * (1 - 0.94 * easeOut(thin));
    b.wide.value = Math.max(0.02, wide); b.head.value = this.reach(t); b.time.value = s; b.bulb.value = 1 - seg(t, K.impactMs, K.impactMs + 200);
    b.level.value = env(t, K.fireMs + 15, K.fireMs + 45, K.dawnMs + 40, K.dawnMs + 210); b.mesh.visible = b.level.value > 0.002;
    b.mesh.position.copy(this.hands); b.mesh.quaternion.copy(_q.setFromUnitVectors(Z, this.fw));
    if (hit(K.sideMs - 20)) this.burst(HIT, 'foe', 900);   // not in the frame the blow is held on
  }

  /** Stones that forget their weight, hang, and are blown away over the edge. */
  private debris(t: number): void {
    const im = this.rocks; const h = this.h; im.visible = t > K.lowMs && t < 3760; if (!im.visible) return;
    const lift = seg(t, K.lowMs + 40, K.hushMs); const off = Math.max(0, t - K.fireMs) / 1000; const turn = Math.min(t, K.hushMs) / 1000 + off * 5;
    for (let i = 0; i < K.rocks; i++) {
      const q = this.seeds[i]!; const k = clamp01(lift * 1.8 - q[3] * 0.8); const a = q[0] * Math.PI * 2 + turn * 0.12; const r = h * (0.55 + q[1] * 1.5);
      const x = Math.cos(a) * r - off * off * (6 + 9 * q[2]) - off * 2; const z = Math.sin(a) * r * (1 + off * 1.6); const y = smooth(k) * h * (0.1 + q[3] * 1.15) + off * (1.5 * q[1] + 0.4);
      const size = (0.022 + q[2] * q[2] * 0.1) * h * 0.55 * easeOut(clamp01(k * 3)) * (1 - seg(off, 0.55, 0.95)); if (size < 0.004) { im.setMatrixAt(i, _hide); continue; }
      _o.position.copy(this.A).addScaledVector(this.fw, x).addScaledVector(this.rt, z); _o.position.y += Math.max(0.02, y); _o.rotation.set(turn * (0.6 + q[0]), turn * (0.4 + q[1]), q[2] * 6); _o.scale.set(size, size * (0.7 + q[1] * 0.8), size * 0.8);
      _o.updateMatrix(); im.setMatrixAt(i, _o.matrix);
    }
    im.instanceMatrix.needsUpdate = true;
  }

  // ---- the lens -----------------------------------------------------------------------------------------------------------------

  private lens(t: number): void {
    const c = this.d.rig.cine; const h = this.h; const L = this.dist; const own = this.s;   // `own` x own = its own right, where the hands gather
    const sun = this.sunAt.copy(this.fw);
    if (t < K.leadMs) {
      const k = smooth(seg(t, 0, K.leadMs));
      this.at(lerp(2.1, 1.5, k) * h, lerp(1.35, 0.95, k) * h, lerp(0.5, 0.4, k) * h, c.pos); this.at(0, -0.12 * h, 0.56 * h, c.look); c.fov = lerp(48, 42, k);
      sun.copy(this.fw).multiplyScalar(-1).addScaledVector(this.rt, this.s * 0.15);
    } else if (t < K.lowMs) {
      // the eyes
      const k = easeOut(seg(t, K.leadMs, K.lowMs));
      c.look.copy(this.head).addScaledVector(this.fw, 0.13 * h); c.look.y += 0.035 * h;
      c.pos.copy(this.head).addScaledVector(this.fw, lerp(0.66, 0.56, k) * h).addScaledVector(this.rt, lerp(0.3, 0.2, k) * h * own); c.pos.y += lerp(-0.02, 0.02, k) * h; c.fov = lerp(36, 29, k); c.roll = lerp(-0.12, -0.05, k) * own;
      sun.copy(this.fw).multiplyScalar(-1).addScaledVector(this.rt, -own * 0.5);
    } else if (t < K.ballMs) {
      // from the ground, on the side of its hands
      const k = smooth(seg(t, K.lowMs, K.ballMs));
      this.at(lerp(0.84, 0.96, k) * h, lerp(0.62, 0.5, k) * h * own, lerp(0.05, 0.08, k) * h, c.pos); this.at(0, 0.03 * h, lerp(0.42, 0.55, k) * h, c.look); c.fov = lerp(58, 64, k); c.roll = lerp(0.1, 0.02, k) * own;
      sun.copy(this.A).sub(c.pos).setY(0).normalize();
    } else if (t < K.skyMs) {
      // the hip: the ball, and the face over it
      const k = seg(t, K.ballMs, K.skyMs); const e = easeOut(k);
      c.look.copy(this.hands).lerp(this.head, lerp(0.12, 0.34, smooth(k)));
      c.pos.copy(this.hands).addScaledVector(this.fw, lerp(0.42, 0.62, e) * h).addScaledVector(this.rt, lerp(0.5, 0.72, e) * h * own); c.pos.y += lerp(-0.1, 0.02, k) * h; c.fov = lerp(38, 46, e); c.roll = lerp(-0.1, 0, e) * own;
      sun.copy(this.fw).multiplyScalar(-1).addScaledVector(this.rt, -own * 0.9);
    } else if (t < K.hushMs) {
      // far behind and above it
      const k = seg(t, K.skyMs, K.hushMs);
      this.at(lerp(-4.2, -4.7, k), lerp(2.0, 1.5, k) * own, lerp(2.7, 1.9, k) + 0.2 * h, c.pos); this.at(L * 0.55, 0.05 * L * own, 0.85 * h, c.look); c.fov = lerp(74, 68, smooth(k));
    } else if (t < K.behindMs) {
      // head on, from where the foe stands: the ball, two eyes, and then the light
      const k = seg(t, K.hushMs, K.fireMs); const go = easeOut(seg(t, K.fireMs - 20, K.behindMs));
      this.at(Math.min(lerp(1.75, 1.6, k) * h, L * 0.72), 0.42 * h * own * (1 - 0.6 * go), 0.42 * h, c.pos); _a.copy(this.hands).lerp(this.head, 0.45); c.look.copy(_a); c.fov = lerp(40, 38, k) + 10 * go;
      sun.copy(this.fw).multiplyScalar(-1);
    } else if (t < K.foeMs) {
      // beside the beam, close: the roar over the hands, the light going past the lens
      const k = easeOut(seg(t, K.behindMs, K.foeMs));
      this.at(lerp(0.78, 0.98, k) * h, lerp(0.72, 0.86, k) * h, lerp(0.2, 0.26, k) * h, c.pos); _a.copy(this.hands).lerp(this.head, 0.5).addScaledVector(this.fw, 0.1 * h); c.look.copy(_a); c.fov = lerp(64, 58, k); c.roll = -0.14 * this.s * (1 - 0.6 * k);
      sun.copy(this.fw).multiplyScalar(-1);
    } else if (t < K.sideMs) {
      // behind the foe, low
      const k = seg(t, K.foeMs, K.impactMs); const e = this.dh;
      const far = Math.max(0.85, e * 0.95); this.at(L + lerp(1.25, 1.1, k) * far, lerp(0.62, 0.5, k) * far, Math.max(0.3, lerp(0.16, 0.2, k) * e + 0.06), c.pos); this.at(L - 0.4 * far, -0.1 * far, lerp(0.5, 0.56, k) * e, c.look); c.fov = lerp(56, 62, k); c.roll = -0.07 * this.s * (1 - k);
    } else if (t < K.lineMs) {
      const k = seg(t, K.sideMs, K.lineMs); const wide = Math.min(7.2, Math.max(5.6, L * 1.2));
      c.pos.copy(this.mid).addScaledVector(this.rt, wide * this.s).addScaledVector(this.fw, lerp(0.1, 0.5, k)); c.pos.y = this.mid.y + lerp(0.4, 0.55, k); c.look.copy(this.mid).addScaledVector(this.fw, 0.3); c.look.y += h * 0.56; c.fov = 58; c.roll = 0.03 * this.s * (1 - k);
      sun.copy(this.rt).multiplyScalar(-this.s);
    } else {
      // behind it and a little over it: the beam to the edge of the world, and what it leaves there
      const k = seg(t, K.lineMs, K.homeMs + 300); const e = easeOut(k); const kick = Math.exp(-(t - K.lineMs) / 110);
      this.at(lerp(-1.0, -1.5, e) * h, lerp(1.0, 1.15, e) * h, lerp(1.0, 1.12, e) * h, c.pos); this.at(L * 2.6, -0.1 * h, lerp(0.2, 0.34, e) * h, c.look); c.look.lerp(c.pos, 0.58); c.fov = lerp(64, 60, e) + 5 * kick; c.roll = 0.05 * this.s * kick;
    }
  }

  protected override last(t: number): void {
    const g = this.glare; const c = this.d.rig.cine; const cam = this.d.rig.camera;
    const first = env(t, K.fireMs + 10, K.fireMs + 75, K.behindMs - 25, K.behindMs + 45); const blow = t >= K.impactMs - 12 && t < K.sideMs; const second = t >= K.sideMs ? 0.5 * (1 - seg(t, K.sideMs, K.sideMs + 45)) : 0;
    g.white.value = Math.max(first, second); g.poster.value = blow ? 1 : 0;
    // the foe against it, a dark shape the light eats into: the frame the blow is held on
    const s = this.shade; s.time.value = t / 1000; s.eaten.value = lerp(0.1, 0.62, easeIn(seg(t, K.impactMs, K.sideMs + 20))); s.size.value = this.dh; s.middle.value.copy(this.D).setY(this.D.y + this.dh * 0.5); s.from.value.copy(this.hands);
    s.dark.value.set(0.004, 0.012, 0.06); s.burn.value.set(0.9, 2.2, 3.6); s.follow(this.foe, blow ? 1 : 0); if (blow && !s.mesh.visible) g.poster.value = 0.55; g.time.value = t / 1000; g.dark.value = 0.8 * seg(t, K.hushMs, K.hushMs + 30) * (1 - seg(t, K.fireMs, K.fireMs + 30));
    g.speed.value = Math.max(env(t, K.lineMs, K.lineMs + 50, K.dawnMs - 120, K.dawnMs - 20), env(t, K.foeMs + 40, K.impactMs - 40, K.impactMs, K.impactMs + 20)) * 0.4;
    g.mesh.visible = blow || g.white.value > 0.002 || g.speed.value > 0.002 || g.dark.value > 0.002; if (!g.mesh.visible) return;
    _m.lookAt(c.pos, c.look, UP); _q.setFromRotationMatrix(_m); if (c.roll !== 0) _q.multiply(_r.setFromAxisAngle(_a.set(0, 0, 1), c.roll));
    const z = 1.2; const tall = 2 * z * Math.tan((c.fov * Math.PI) / 360) * 1.08; g.aspect.value = cam.aspect;
    g.mesh.quaternion.copy(_q); g.mesh.position.copy(c.pos).addScaledVector(_a.set(0, 0, -1).applyQuaternion(_q), z); g.mesh.scale.set(tall * cam.aspect, tall, 1);
    // it comes from the ball, or from where the beam meets the horizon, or from the foe
    if (t < K.behindMs) _b.copy(this.hands); else if (t >= K.lineMs) _b.copy(this.hands).addScaledVector(this.fw, 60); else if (t < K.impactMs - 40) _b.copy(this.hands).addScaledVector(this.fw, this.reach(t)); else _b.copy(this.D).setY(this.D.y + this.dh * 0.5);
    _b.sub(c.pos).applyQuaternion(_q.invert()); const f = z / Math.max(0.2, -_b.z); g.fx.value = (_b.x * f) / tall; g.fy.value = (_b.y * f) / tall; _c.copy(_b);
  }

  protected hideAll(): void {
    for (const m of [this.sky.mesh, this.peak.mesh, this.ball.mesh, this.threads.mesh, this.beam.mesh, this.rocks, this.glare.mesh]) m.visible = false;
    this.shade.drop(); alphaOf(this.flare, 0); for (const m of this.eyes) alphaOf(m, 0);
  }

  dispose(): void {
    for (const m of [this.sky.mesh, this.peak.mesh, this.ball.mesh, this.threads.mesh, this.beam.mesh, this.glare.mesh]) { m.geometry.dispose(); (m.material as { dispose(): void }).dispose(); }
    this.rocks.dispose(); this.stone.dispose(); this.shade.dispose();
  }
}
