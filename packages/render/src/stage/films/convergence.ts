/**
 * The film of Cosmic Convergence, Ravatar's signature move (films/film.ts): it stands where the four quarters of the world meet.
 *
 *   0     the cut-in band. Behind it the four come up round it, still asleep, grey: sea, fire, stone and wind
 *   1100  its face, close, the eyes shut. 1430 they open, white, and every colour comes on
 *   1570  once round it, through all four
 *   2140  from the ground: a wave, a river of fire, a string of stones and a rope of cloud rise and wind together over its hands
 *   2550  everything stops. Two small figures, one white sphere, two quarters of the world behind them
 *   2700  over its shoulder: it casts the sphere with its whole body
 *   2960  beside the sphere, on its way
 *   3200  it lands (the damage frame): a poster. Past its dark hand the foe, black, and the four meeting in it, sky, sea, rock and fire
 *   3290  a flower as large as the arena stands up behind the foe, petal after petal: a breaking wave, slabs of rock, a flame, a bank of cloud
 *   3880  they fall, and from the flower outwards the four quarters run together into one morning
 *   4300  the lens goes home, there at 4900
 *
 * No white flash.
 */
import { InstancedMesh, Matrix4, Object3D, Vector3 } from 'three/webgpu';
import type { Mesh, MeshBasicNodeMaterial } from 'three/webgpu';
import type { CinemaDeps, CinemaSet, Grade } from '../cinema.js';
import { Braid, Core, Flower, Grounds, Poster, Quarters } from './convergenceKit.js';
import { FILM, Film, smooth } from './film.js';
import type { Hit } from './film.js';
import { holding, onLens, overLens, placeDish, placeSky, seenAgainst } from './lensKit.js';
import { Shade } from './skinKit.js';
import { PH, alphaOf, easeIn, easeOut, env, lerp, linInto, pulse, recipe, rng, seg } from '../signatureKit.js';
import type { SigUserData } from '../signatureKit.js';

const T = Object.freeze({
  leadMs: FILM.leadMs, eyesMs: 1430, roundMs: 1570, riseMs: 2140, hushMs: 2550, castMs: FILM.releaseMs, besideMs: 2960, impactMs: FILM.impactMs, wideMs: 3290, oneMs: 3880, homeMs: FILM.homeMs, rocks: 60,
});

const WAKE = recipe('film_convergence_wake', [
  PH({ motion: 'burst', count: 90, color: '#bfe8ff', color2: '#ffffff', shape: 'streak', size: 0.07, sizeEnd: 0.1, lifeMs: 500, spreadMs: 30, speed: 5, drag: 1.6, height: 0.6, intensity: 2.2 }),
], 0.4);
const TRAIL = recipe('film_convergence_trail', [
  PH({ motion: 'burst', count: 70, color: '#e8f8ff', color2: '#ffffff', shape: 'star', size: 0.09, sizeEnd: 0.2, lifeMs: 700, spreadMs: 60, speed: 2.5, drag: 1.5, height: 0, intensity: 2.2 }),
], 0.3);
const HIT = { ...recipe('film_convergence_hit', [
  PH({ motion: 'burst', count: 110, color: '#ff7a2a', color2: '#ffd8a0', shape: 'pixel', size: 0.1, sizeEnd: 0.2, lifeMs: 1200, spreadMs: 60, speed: 7, drag: 1.6, gravity: 2, height: 0.5, intensity: 2.4 }),
  PH({ motion: 'burst', count: 110, color: '#4ab8ff', color2: '#dff6ff', shape: 'disc', size: 0.1, sizeEnd: 0.3, lifeMs: 1100, spreadMs: 60, speed: 7, drag: 1.4, gravity: 7, height: 0.5, intensity: 1.8 }),
  PH({ motion: 'burst', count: 90, color: '#ffffff', color2: '#d8fff0', shape: 'streak', size: 0.12, sizeEnd: 0.05, lifeMs: 700, spreadMs: 30, speed: 11, drag: 1.8, height: 0.5, intensity: 2.2 }),
], 1), chroma: { amount: 0.014, ms: 260 } };

const _a = new Vector3(); const _b = new Vector3(); const _o = new Object3D(); const _hide = new Matrix4().makeScale(0, 0, 0); const _xy = { x: 0, y: 0 };

export class ConvergenceFilm extends Film {
  private readonly sky = new Quarters(); private readonly ground = new Grounds(); private readonly braid = new Braid(); private readonly core = new Core(); private readonly flower = new Flower(); private readonly poster = new Poster(); private readonly foeShade = new Shade('convergence-shade-foe'); private readonly handShade = new Shade('convergence-shade');
  private readonly eyeL: Mesh; private readonly eyeR: Mesh; private readonly halo: Mesh; private readonly rocks: InstancedMesh;
  private readonly seeds: readonly (readonly [number, number, number, number])[];
  private readonly head = new Vector3(); private readonly over = new Vector3(); private readonly ball = new Vector3(); private readonly hand = new Vector3();
  private turn = 0;

  constructor(d: CinemaDeps, grade: Grade, set: CinemaSet) {
    super(d, grade, set, 'convergence');
    for (const x of [this.foeShade, this.handShade]) { x.dark.value.set(0.008, 0.007, 0.014); x.burn.value.set(0.2, 0.12, 0.07); }
    this.eyeL = set.flares.mesh('convergence-eye-l'); this.eyeR = set.flares.mesh('convergence-eye-r'); this.halo = set.flares.mesh('convergence-halo');
    for (const m of [this.eyeL, this.eyeR, this.halo]) linInto('#bfe8ff', 1.7, (m.userData as unknown as SigUserData).sigColor);
    this.rocks = new InstancedMesh(d.kit.gem, d.kit.solid, T.rocks); this.rocks.name = 'ewa:cinema:convergence-rocks'; this.rocks.frustumCulled = false; this.rocks.visible = false; this.rocks.layers.mask = this.halo.layers.mask;
    this.rocks.userData = { sigColor: new Vector3(0.3, 0.18, 0.09), sigColor2: new Vector3(0.95, 0.62, 0.3), sigAlpha: 1, sigRim: 0 };
    const r = rng(0xc04e); this.seeds = Array.from({ length: T.rocks }, () => [r(), r(), r(), r()] as const);
    this.root.add(this.sky.mesh, this.ground.mesh, this.braid.mesh, this.core.mesh, this.flower.mesh, this.poster.mesh, this.foeShade.mesh, this.handShade.mesh, this.rocks, this.eyeL, this.eyeR, this.halo);
    this.hideAll();
  }

  protected open(): void {
    this.near = null;
    const c = this.d.center; placeSky(this.sky.mesh, c); placeDish(this.ground.mesh, c, Math.min(this.A.y, this.D.y));
    // the seams run along the line to the foe and across it: every shot down either of them has two quarters in it
    this.turn = Math.atan2(this.fw.z, this.fw.x); for (const x of [this.sky.turn, this.ground.turn, this.braid.turn]) x.value = this.turn;
    for (const x of [this.sky.axis, this.ground.axis]) x.value.set(this.A.x - c.x, 0, this.A.z - c.z);
    this.ground.hit.value.set(this.D.x - c.x, 0, this.D.z - c.z);
  }

  protected shoot(t: number, hit: Hit): void {
    this.headAt(this.head); this.head.y += 0.07 * this.h; this.head.addScaledVector(this.fw, 0.04 * this.h);
    // the sphere stands over both hands
    this.at(0.05 * this.h, 0, 1.3 * this.h, _b); if (this.joint('handL', _a)) { _b.copy(_a); if (this.joint('handR', _a)) _b.add(_a).multiplyScalar(0.5); _b.y += 0.3 * this.h; }
    if (t < T.castMs) this.over.copy(_b);
    const k = this.flight(t); _a.copy(this.D); _a.y += this.dh * 0.5; this.ball.copy(this.over).lerp(_a, k); this.ball.y -= Math.sin(k * Math.PI) * 0.1 * this.h;
    this.world(t, hit); this.four(t, hit); this.stones(t); this.lens(t);
    for (const [m, n] of [[this.eyeL, 'eyeL'], [this.eyeR, 'eyeR']] as const) this.shine(m, n, t);
  }

  private flight(t: number): number { const k = seg(t, T.castMs - 10, T.impactMs); return 0.45 * k + 0.55 * k * k; }
  private flow(t: number): number { return (t < T.hushMs ? t : t < T.castMs ? T.hushMs : t - (T.castMs - T.hushMs)) / 1000; }

  private shine(m: Mesh, joint: string, t: number): void {
    const c = this.d.rig.cine; const on = env(t, T.eyesMs, T.eyesMs + 90, T.hushMs, T.castMs) * (t < T.roundMs ? 1 : 0.55); const pop = pulse(t, T.eyesMs, T.eyesMs + 220);
    if (!this.joint(joint, m.position)) m.position.copy(this.head); m.position.addScaledVector(_a.subVectors(c.pos, m.position).normalize(), 0.05 * this.h); m.quaternion.copy(this.d.rig.camera.quaternion); m.scale.setScalar(this.h * (0.07 + 0.08 * pop)); alphaOf(m, on * (0.34 + 0.16 * pop));
  }

  private world(t: number, hit: Hit): void {
    const d = this.d; const S = this.sky; const G = this.ground; const flow = this.flow(t); const still = t >= T.hushMs && t < T.castMs ? 1 : 0; const land = t >= T.impactMs ? Math.exp(-(t - T.impactMs) / 260) : 0;
    S.level.value = env(t, 40, 320, T.homeMs + 60, T.homeMs + 480); S.mesh.visible = S.level.value > 0.002; G.level.value = S.level.value; G.mesh.visible = S.mesh.visible;
    const wake = smooth(seg(t, T.eyesMs, T.eyesMs + 160)); S.wake.value = wake; G.wake.value = wake; S.time.value = flow; G.time.value = flow;
    const one = seg(t, T.oneMs, 4330); S.one.value = smooth(one); G.one.value = one; _a.copy(this.D); _a.y += this.dh * 0.6; if (t >= T.wideMs) seenAgainst(d.rig.cine.pos, _a, d.center, S.dawn);
    const run = seg(t, T.impactMs + 50, 4100); G.wave.value = easeOut(run) * 8; G.waveOn.value = run > 0 ? Math.pow(1 - run, 2) : 0;
    if (hit(T.eyesMs)) { this.burst(WAKE, 'user', 500); d.rig.shake(0.35, 260); }
    if (hit(T.riseMs - 100)) d.rig.shake(0.18, T.hushMs - T.riseMs + 60);
    if (hit(T.castMs)) { this.burst(TRAIL, this.over, 700); d.rig.shake(0.45, 320); }
    if (hit(T.besideMs)) this.burst(TRAIL, this.ball, 600);
    if (hit(T.impactMs)) this.burst(HIT, 'foe', 1200);
    if (hit(T.wideMs)) d.rig.shake(0.7, 700);
    const on = env(t, 200, 700, T.homeMs - 100, T.homeMs + 450); d.beacons(on, 0.9, 1.0, 1.15, 1 + on * (land * 0.5 - 0.6 * still));
    this.grade(env(t, 60, 420, T.homeMs - 40, T.homeMs + 520), lerp(lerp(0.62, 0.82, wake), 0.72, still) + land * 0.04, 0.4);
  }

  private four(t: number, hit: Hit): void {
    const h = this.h; const B = this.braid; const C = this.core; const F = this.flower; const flow = this.flow(t); const cam = this.d.rig.camera;
    // they come up in the turn round it, and are gone into the sphere just before the held breath
    B.time.value = flow; B.head.value = smooth(seg(t, 1660, 2330)) * 1.05; B.tail.value = easeIn(seg(t, 2290, T.hushMs - 10)) * 1.03;
    B.foot.value.copy(this.A); B.to.value.copy(this.over); B.trail.value = 0;
    // once it is cast the four stream out behind it again
    if (t >= T.castMs && t < T.impactMs + 90) { const back = this.flight(t); B.trail.value = 1; B.head.value = 1.05; B.tail.value = lerp(0.08, 0.34, back); B.foot.value.copy(this.over).lerp(this.ball, Math.max(0, back - 0.62) / Math.max(0.05, back)); B.to.value.copy(this.ball); }
    B.mesh.visible = B.head.value > 0.01 && B.tail.value < 1; B.wide.value = Math.min(2.1, h * 0.86); B.thick.value = h * 0.03;
    const size = h * 0.19 * (easeOut(seg(t, 2220, 2500)) + 0.16 * pulse(t, 2440, T.hushMs)) * lerp(1, 1.15, this.flight(t)) * (1 - easeIn(seg(t, T.impactMs + 20, T.impactMs + 90)));
    C.time.value = flow; C.level.value = 1; C.mesh.visible = size > 0.002; C.mesh.position.copy(this.ball); C.mesh.scale.setScalar(Math.max(1e-3, size)); C.mesh.rotation.set(0, flow * 2.4, flow * 1.1);
    this.halo.position.copy(this.ball); this.halo.quaternion.copy(cam.quaternion); this.halo.scale.setScalar(Math.max(1e-3, size * 5)); if (size <= 0.002 && t > T.impactMs) { this.halo.position.copy(F.at.value); this.halo.scale.setScalar(Math.max(2.2, this.dh * 1.5)); }
    alphaOf(this.halo, size <= 0.002 && t > T.impactMs ? 0.3 * (1 - seg(t, 3450, 4000)) : size > 0.002 ? 0.34 * (t >= T.hushMs && t < T.castMs ? 0.6 : 1) : 0);
    F.time.value = flow; F.age.value = Math.max(0, t - T.wideMs) / 1000; F.fall.value = smooth(seg(t, T.oneMs, 4420)); F.long.value = Math.min(6.2, Math.max(4.8, this.dh * 1.8)); F.side.value = this.s; F.mesh.visible = t > T.wideMs && t < 4430;
    _b.subVectors(this.d.rig.cine.pos, this.D).setY(0).normalize(); F.face.value.copy(_b); F.right.value.set(_b.z, 0, -_b.x); F.at.value.copy(this.D).addScaledVector(_b, -Math.max(0.5, this.dh * 0.4)); F.at.value.y += Math.max(0.35, this.dh * 0.3);
    if (hit(2330)) this.burst(WAKE, this.over, 400);
  }

  /** The stones of the one that is made of them: along its strand, round the sphere in the held breath, and on its petal. */
  private stones(t: number): void {
    const im = this.rocks; im.visible = t > 1660 && t < 4400 && (t < T.impactMs || t >= T.wideMs); if (!im.visible) return;
    const flow = this.flow(t); const B = this.braid; const F = this.flower; const h = this.h; const petal = t >= T.wideMs;
    for (let i = 0; i < T.rocks; i++) {
      const q = this.seeds[i]!; let size = (0.025 + q[2] * q[2] * 0.065) * Math.min(1.3, h * 0.55);
      if (petal) {
        // thrown up along the petals of stone as they break out, and falling with them
        const a = Flower.STONE[i % 2]! * F.side.value + (q[1] - 0.5) * 0.75; const born = easeOut(seg(t, T.wideMs + 60, T.wideMs + 420)); const r = F.long.value * (0.25 + 0.85 * q[0]) * born; const fell = F.fall.value; size *= 2.1 * born * (1 - fell);
        _o.position.copy(F.at.value).addScaledVector(F.right.value, Math.sin(a) * r).addScaledVector(F.face.value, (0.15 + q[3] * 0.5) * born); _o.position.y = Math.max(this.D.y + 0.05, _o.position.y + Math.cos(a) * r - fell * fell * 4);
      } else if (i % 3 !== 0) {
        const u = (q[0] + flow * 0.35) % 1; if (u > B.head.value || u < B.tail.value) { im.setMatrixAt(i, _hide); continue; }
        const up = Braid.curve(u, 2, flow, this.turn, B.wide.value, _xy); _o.position.copy(this.A).lerp(this.over, smooth(seg(u, 0.3, 1))); _o.position.y = lerp(this.A.y, this.over.y, up) + (q[1] - 0.5) * 0.26 * h * (1 - u); _o.position.x += _xy.x * (0.9 + q[3] * 0.25); _o.position.z += _xy.y * (0.9 + q[3] * 0.25); size *= 1.5 - u;
      } else {
        // the small ring that turns about the sphere
        const a = q[0] * Math.PI * 2 + flow * (2.2 + q[1]); const r = h * (0.3 + 0.1 * q[3]); _o.position.copy(this.ball).addScaledVector(this.fw, Math.cos(a) * r).addScaledVector(this.rt, Math.sin(a) * r); _o.position.y += Math.sin(a + 0.8) * r * 0.35; size *= 0.62 * seg(t, 2260, 2480);
      }
      if (size < 0.003) { im.setMatrixAt(i, _hide); continue; }
      _o.rotation.set(flow * (1 + 3 * q[0]), flow * (1 + 2 * q[1]), q[2] * 6); _o.scale.set(size, size * (0.7 + q[1] * 0.7), size * 0.85); _o.updateMatrix(); im.setMatrixAt(i, _o.matrix);
    }
    im.instanceMatrix.needsUpdate = true;
  }

  private lens(t: number): void {
    const c = this.d.rig.cine; const h = this.h; const L = this.dist; const s = this.s;
    if (t < T.leadMs) {
      const k = seg(t, 0, T.leadMs); this.at(lerp(2.0, 1.75, k) * h, 0.55 * h, 0.35 * h, c.pos); this.at(0, 0, 0.56 * h, c.look); c.fov = lerp(44, 38, k);
    } else if (t < T.roundMs) {
      const k = easeOut(seg(t, T.leadMs, T.roundMs)); c.pos.copy(this.head).addScaledVector(this.fw, lerp(0.72, 0.58, k) * h).addScaledVector(this.rt, lerp(0.28, 0.14, k) * h * s); c.pos.y -= lerp(0.1, 0.02, k) * h; c.look.copy(this.head); c.fov = lerp(36, 32, k); c.roll = lerp(0.1, 0.02, k) * s;
    } else if (t < T.riseMs) {
      // once round, from the front over the far side and back to the near one
      const k = smooth(seg(t, T.roundMs, T.riseMs)); const a = lerp(0.35, Math.PI * 2 + 0.15, k); const r = lerp(1.35, 1.65, Math.sin(k * Math.PI)) * h; this.at(Math.cos(a) * r, Math.sin(a) * r, lerp(0.35, 0.16, k) * h, c.pos); this.at(0, 0, lerp(0.62, 0.72, k) * h, c.look); c.fov = lerp(52, 60, k); c.roll = 0.09 * s * Math.sin(k * Math.PI);
    } else if (t < T.hushMs) {
      const k = seg(t, T.riseMs, T.hushMs); this.at(lerp(1.65, 1.5, k) * h, lerp(0.25, 0.62, smooth(k)) * h, lerp(0.12, 0.2, k) * h, c.pos); this.at(0, 0, lerp(0.84, 1.0, smooth(k)) * h, c.look); c.fov = lerp(66, 56, k); c.roll = lerp(0.04, -0.04, k) * s;
    } else if (t < T.castMs) {
      const wide = Math.min(6.9, Math.max(5.6, L * 1.15)); c.pos.copy(this.mid).addScaledVector(this.rt, wide * s).addScaledVector(this.fw, -0.4); c.pos.y = this.mid.y + 0.5; c.look.copy(this.mid); c.look.y += h * 0.75; c.fov = holding(h * 1.6, wide);
    } else if (t < T.besideMs) {
      const k = easeOut(seg(t, T.castMs, T.besideMs)); this.at(lerp(-0.85, -1.08, k) * h, lerp(0.9, 1.08, k) * h, lerp(0.42, 0.5, k) * h, c.pos); this.at(L * 0.6, 0, lerp(0.85, 0.62, k) * h, c.look); c.fov = lerp(62, 54, k); c.roll = 0.07 * s * (1 - k);
    } else if (t < T.impactMs) {
      const k = seg(t, T.besideMs, T.impactMs); _a.copy(this.ball); const x = _a.sub(this.A).dot(this.fw); this.at(lerp(x + 1.5, L - 0.3, k), lerp(2.9, 3.5, k), 0.45, c.pos); this.at(lerp(x + 0.25, L - 0.35, k), 0, Math.max(0.8, this.ball.y - this.A.y), c.look); c.fov = lerp(56, 52, k); c.roll = lerp(-0.07, 0.04, k) * s;
    } else if (t < T.wideMs) {
      // the poster: past its near hand, which stands dark at the edge, straight at the foe
      if (!this.joint(this.nearHand(), this.hand)) this.at(0.55 * h, 0.2 * h, 0.55 * h, this.hand);
      _b.copy(this.D); _b.y += this.dh * 0.5; const way = _a.subVectors(_b, this.hand).setY(0).length() + 0.42 * h; const tall = Math.min(0.56, Math.max(0.36, this.dh / (0.92 * way)));
      c.pos.copy(this.hand).addScaledVector(this.fw, -0.42 * h).addScaledVector(this.rt, (0.94 + 0.5 * Math.min(1, Math.max(0, (0.33 * way) / this.dh - 1))) * this.d.rig.camera.aspect * tall * 0.42 * h * s); c.pos.y += 0.1 * h; c.look.copy(_b); c.fov = (360 / Math.PI) * Math.atan(tall); c.roll = -0.07 * s;
    } else {
      const k = seg(t, T.wideMs, T.homeMs + 300); const kick = easeOut(seg(t, T.wideMs, T.wideMs + 280)); this.at(lerp(0.12, -0.16, kick) * h - 0.12 * k * h, lerp(1.35, 1.66, kick) * h, lerp(0.3, 0.42, k) * h, c.pos); this.at(L * 0.8, 0.05 * h, lerp(0.78, 0.9, k) * h, c.look); c.fov = lerp(52, 62, kick) - 2 * k; c.roll = 0.05 * s * Math.sin(kick * Math.PI);
    }
  }

  /** The hand on the lens' side. */
  private nearHand(): string { this.near ??= this.joint('handL', _a) && this.joint('handR', _b) && _a.sub(_b).dot(this.rt) * this.s > 0 ? 'handL' : 'handR'; return this.near; }
  private near: string | null = null;

  protected override last(t: number): void {
    const p = this.poster; const on = t >= T.impactMs && t < T.wideMs; p.mesh.visible = on; const c = this.d.rig.cine; const cam = this.d.rig.camera;
    for (const own of [true, false]) {
      const x = own ? this.handShade : this.foeShade; const h = own ? this.h : this.dh;
      x.time.value = t / 1000; x.eaten.value = 0; x.middle.value.copy(own ? this.A : this.D); x.middle.value.y += h * 0.5; x.size.value = h; x.from.value.copy(this.D).addScaledVector(this.fw, 2); x.from.value.y += 3; x.follow(own ? this.user : this.foe, on ? 1 : 0);
    }
    if (!on) return;
    const tall = overLens(p.mesh, c, cam); _a.copy(this.D); _a.y += this.dh * 0.5; p.mesh.scale.x *= Poster.OVER; p.mesh.scale.y *= Poster.OVER; onLens(_a, c, _xy); p.x.value = _xy.x; p.y.value = _xy.y; p.aspect.value = cam.aspect; p.side.value = this.s; p.time.value = (t - T.impactMs) / 1000; p.body.value = Math.min(0.5, (this.dh * 0.62) / (_a.distanceTo(c.pos) * tall));
  }

  protected hideAll(): void {
    this.foeShade.drop(); this.handShade.drop();
    for (const m of [this.sky.mesh, this.ground.mesh, this.braid.mesh, this.core.mesh, this.flower.mesh, this.poster.mesh, this.rocks]) m.visible = false;
    for (const m of [this.eyeL, this.eyeR, this.halo]) alphaOf(m, 0);
  }

  dispose(): void {
    for (const m of [this.sky.mesh, this.ground.mesh, this.braid.mesh, this.core.mesh, this.flower.mesh, this.poster.mesh]) { m.geometry.dispose(); (m.material as MeshBasicNodeMaterial).dispose(); }
    this.rocks.dispose(); this.foeShade.dispose(); this.handShade.dispose();
  }
}
