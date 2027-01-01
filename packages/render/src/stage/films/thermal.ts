/**
 * The film of Thermal Shock, Kelvyre's signature move (films/film.ts): a world split down the middle, and it stands exactly in the seam.
 *
 *   0     the cut-in band. Behind it the picture comes apart along one upright line of light: embers on one side, snow on the other
 *   1100  its face, dead on, half of it in each world; one eye catches fire, then the other freezes over
 *   1490  from the ground, straight on: it opens its arms and holds the two worlds off
 *   2040  it presses them together: a wave of flame and a wave of ice rise on either side and bend in over it, faster and faster
 *   2550  everything stops, palms a hair apart; seen past the foe the seam is one hairline through the whole picture
 *   2700  from behind, down the seam: a helix of flame and ice round one white line leaves its hands
 *   2950  from beside the foe: the whole spiral comes down the seam and past the lens
 *   3200  it lands (the damage frame): half the foe burns, half of it stands in ice. 3390 the steam bursts out of it
 *   3620  nothing but steam, warm on one side, cold on the other; out of it walks the one who did it, one eye of fire, one of ice
 *   4300  the lens goes home, there at 4900
 *
 * One white flash.
 */
import { InstancedMesh, Matrix4, Object3D, Vector3 } from 'three/webgpu';
import type { Mesh, MeshBasicNodeMaterial } from 'three/webgpu';
import type { CinemaDeps, CinemaSet, Grade } from '../cinema.js';
import { FILM, Film, UP, smooth } from './film.js';
import type { Hit } from './film.js';
import { onLens, overLens, placeDish, placeSky } from './lensKit.js';
import { Helix, Line, Seam, Shock, Steam, Surge, TwoGrounds, TwoSkies, Weather } from './thermalKit.js';
import { PH, alphaOf, clamp01, easeIn, easeOut, easeOutBack, env, lerp, linInto, pulse, recipe, rng, seg } from '../signatureKit.js';
import type { SigUserData } from '../signatureKit.js';

const T = Object.freeze({
  leadMs: FILM.leadMs, hotMs: 1290, coldMs: 1385, armsMs: 1490, leanMs: 2040, hushMs: 2550, driveMs: FILM.releaseMs, runMs: 2950, impactMs: FILM.impactMs, steamMs: 3390, walkMs: 3620, homeMs: FILM.homeMs, spikes: 40,
});

const EMBERS = recipe('film_thermal_embers', [
  PH({ motion: 'rise', count: 110, color: '#ff6a1a', color2: '#ffd890', shape: 'pixel', size: 0.06, sizeEnd: 0.3, lifeMs: 900, spreadMs: 700, radius: 1.1, height: 0.05, gravity: -2.6, speed: 1.5, swirl: 1.2, intensity: 2.2 }),
], 0.3);
const LEAVE = recipe('film_thermal_leave', [
  PH({ motion: 'burst', count: 70, color: '#ff8a2a', color2: '#ffe4b0', shape: 'streak', size: 0.1, sizeEnd: 0.05, lifeMs: 420, spreadMs: 30, speed: 6, drag: 1.8, height: 0, intensity: 2.6 }),
  PH({ motion: 'burst', count: 70, color: '#9ad8ff', color2: '#ffffff', shape: 'star', size: 0.09, sizeEnd: 0.1, lifeMs: 460, spreadMs: 30, speed: 5.5, drag: 1.8, height: 0, intensity: 2.2 }),
], 0.5);
const HIT = { ...recipe('film_thermal_hit', [
  PH({ motion: 'burst', count: 140, color: '#ff6a1a', color2: '#ffe0a0', shape: 'streak', size: 0.15, sizeEnd: 0.05, lifeMs: 700, spreadMs: 40, speed: 9, drag: 1.7, gravity: 3, height: 0.5, intensity: 2.8 }),
  PH({ motion: 'burst', count: 130, color: '#bfe8ff', color2: '#ffffff', shape: 'pixel', size: 0.09, sizeEnd: 0.4, lifeMs: 1000, spreadMs: 60, speed: 7, drag: 1.5, gravity: 7, height: 0.5, intensity: 1.9 }),
], 1), chroma: { amount: 0.02, ms: 280 } };

const _a = new Vector3(); const _b = new Vector3(); const _o = new Object3D(); const _m = new Matrix4(); const _hide = new Matrix4().makeScale(0, 0, 0); const _xy = { x: 0, y: 0 }; const _z = new Vector3(0, 0, 1);

export class ThermalShockFilm extends Film {
  private readonly seam = new Seam();
  private readonly sky = new TwoSkies(this.seam); private readonly ground = new TwoGrounds(this.seam); private readonly weather = new Weather(this.seam); private readonly surge = new Surge(this.seam);
  private readonly helix = new Helix(this.seam); private readonly shock = new Shock(this.seam); private readonly steam = new Steam(this.seam); private readonly line = new Line();
  private readonly eyeL: Mesh; private readonly eyeR: Mesh; private readonly spark: Mesh; private readonly spikes: InstancedMesh;
  private readonly seeds: readonly (readonly [number, number, number, number])[];
  private readonly head = new Vector3(); private readonly palms = new Vector3(); private readonly leftAt = new Vector3();

  constructor(d: CinemaDeps, grade: Grade, set: CinemaSet) {
    super(d, grade, set, 'thermal');
    this.eyeL = set.flares.mesh('thermal-eye-l'); this.eyeR = set.flares.mesh('thermal-eye-r'); this.spark = set.flares.mesh('thermal-spark');
    const paint = (m: Mesh, hex: string, gain: number): void => { linInto(hex, gain, (m.userData as unknown as SigUserData).sigColor); };
    paint(this.eyeL, '#8ad4ff', 1.6); paint(this.eyeR, '#ff8a1a', 1.9); paint(this.spark, '#ffe2a8', 1.8);
    this.spikes = new InstancedMesh(d.kit.cone, d.kit.solid, T.spikes); this.spikes.name = 'ewa:cinema:thermal-spikes'; this.spikes.frustumCulled = false; this.spikes.visible = false; this.spikes.layers.mask = this.spark.layers.mask;
    this.spikes.userData = { sigColor: new Vector3(0.16, 0.5, 0.78), sigColor2: new Vector3(1.0, 1.35, 1.5), sigAlpha: 1, sigRim: 0 };
    const r = rng(0x1ce5); this.seeds = Array.from({ length: T.spikes }, () => [r(), r(), r(), r()] as const);
    this.root.add(this.sky.mesh, this.ground.mesh, this.surge.mesh, this.weather.mesh, this.helix.mesh, this.shock.mesh, this.spikes, this.steam.mesh, this.eyeL, this.eyeR, this.spark, this.line.mesh);
    this.hideAll();
  }

  protected open(): void { const c = this.d.center; placeSky(this.sky.mesh, c); this.sky.centre.value.copy(c); placeDish(this.ground.mesh, c, Math.min(this.A.y, this.D.y)); this.weather.mid.value.copy(c).setY(this.A.y); }

  /** It walks out of the steam on its own legs; the lens goes back as fast as it comes. */
  protected override pose(s: number): boolean {
    const t = s * 1000 + FILM.leadMs; const p = this.user.rigPlayer;
    if (p !== null && p !== undefined && t >= T.walkMs - 30 && t < 4330) return p.drive('walk', ((t - T.walkMs + 30) / 1000 * 0.62) % 0.72);
    return super.pose(s);
  }

  protected shoot(t: number, hit: Hit): void {
    this.headAt(this.head); this.head.y += 0.1 * this.h;
    if (this.joint('handL', this.leftAt) && this.joint('handR', this.palms)) this.palms.add(this.leftAt).multiplyScalar(0.5); else this.at(0.3 * this.h, 0, 0.6 * this.h, this.palms);
    this.lens(t); this.cut(t); this.world(t, hit); this.halves(t); this.blow(t, hit); this.looks(t);
  }

  private flow(t: number): number { return (t < T.hushMs ? t : t < T.driveMs ? T.hushMs : t - (T.driveMs - T.hushMs)) / 1000; }

  // ---- the seam -----------------------------------------------------------------------------------------------------------------------------

  /** The cut runs from the lens through whoever the shot is about, so it always stands upright in the picture on them. The ice is on the side of its own left hand. */
  private cut(t: number): void {
    const c = this.d.rig.cine; const S = this.seam; const along = t >= T.driveMs && t < T.runMs; const who = t >= T.runMs && t < T.impactMs ? this.at(this.dist * 0.5, 0, 0, _b) : t >= T.impactMs && t < T.walkMs ? this.D : this.A;
    if (along) { S.at.value.copy(this.A); S.to.value.copy(this.rt).negate(); }
    else { S.at.value.copy(who); _a.subVectors(who, c.pos).setY(0); if (_a.lengthSq() < 1e-4) _a.copy(this.fw); _a.normalize(); S.to.value.set(-_a.z, 0, _a.x); if (S.to.value.dot(this.rt) > 0) S.to.value.negate(); }
    const still = t >= T.hushMs && t < T.driveMs; S.time.value = this.flow(t);
    S.gap.value = still ? lerp(0.05, 0.006, easeOut(seg(t, T.hushMs, T.hushMs + 70))) : t < T.leanMs ? 0.03 + 0.05 * seg(t, 300, T.leadMs) + 0.05 * Math.sin(t * 0.05) * seg(t, T.armsMs, T.leanMs) * 0.5 : t < T.hushMs ? lerp(0.09, 0.05, seg(t, T.leanMs, T.hushMs)) + 0.02 * Math.sin(t * 0.11) : 0.07;
    S.hot.value = env(t, 200, 800, T.homeMs, T.homeMs + 400) * (t >= T.walkMs ? 0.25 : 1) * (still ? 1.1 : 0.85 + 0.15 * Math.sin(t * 0.07));
  }

  private world(t: number, hit: Hit): void {
    const d = this.d; const S = this.sky; const G = this.ground; const W = this.weather; const cam = d.rig.camera; const still = t >= T.hushMs && t < T.driveMs ? 1 : 0; const land = t >= T.impactMs ? Math.exp(-(t - T.impactMs) / 260) : 0;
    S.level.value = env(t, 40, 320, T.homeMs + 60, T.homeMs + 480); S.mesh.visible = S.level.value > 0.002; G.level.value = S.level.value; G.mesh.visible = S.mesh.visible;
    const mist = t >= T.walkMs ? 0.92 - 0.25 * seg(t, 3800, 4400) : smooth(seg(t, T.steamMs, T.walkMs)) * 0.5; S.mist.value = mist; G.mist.value = mist;
    const flash = t >= T.impactMs + 10 ? 1 - smooth(seg(t, T.impactMs + 25, T.impactMs + 95)) : 0; S.flash.value = flash; G.flash.value = flash * 0.85;
    const press = seg(t, T.leanMs, T.hushMs); S.rage.value = 0.92 + 0.22 * press * (1 - still) - 0.25 * still; G.heat.value = 1 + 0.4 * press - 0.5 * still;
    W.level.value = env(t, 300, 700, T.homeMs - 100, T.homeMs + 250) * (t >= T.walkMs ? 0.35 : 1); W.mesh.visible = W.level.value > 0.01; W.storm.value = 1;
    W.right.value.setFromMatrixColumn(cam.matrixWorld, 0); W.up.value.setFromMatrixColumn(cam.matrixWorld, 1); this.steam.right.value.copy(W.right.value); this.steam.up.value.copy(W.up.value);
    if (hit(T.armsMs + 30)) { this.burst(EMBERS, 'user', 900); d.rig.shake(0.3, 260); }
    if (hit(T.leanMs)) d.rig.shake(0.2, 240);
    if (hit(T.leanMs + 240)) d.rig.shake(0.42, 250);
    if (hit(T.driveMs)) { this.burst(LEAVE, this.palms, 560); d.rig.shake(0.5, 340); }
    if (hit(T.impactMs)) this.burst(HIT, 'foe', 1000);
    if (hit(T.steamMs)) d.rig.shake(0.75, 560);
    const on = env(t, 200, 700, T.homeMs - 100, T.homeMs + 450); d.beacons(on, 1.1, 0.75, 0.5, 1 + on * (land * 1.4 - 0.85 * still));
    this.grade(env(t, 60, 420, T.homeMs - 40, T.homeMs + 520), lerp(0.84, 0.46, still) + land * 0.14 + (t >= T.walkMs ? 0.04 : 0), 0.46);
  }

  // ---- the two halves, rising ----------------------------------------------------------------------------------------------------------------

  private halves(t: number): void {
    const S = this.surge; const h = this.h; const up = smooth(seg(t, 1760, 2240)); const lean = easeIn(seg(t, T.leanMs, T.hushMs)) * 0.55 + 0.45 * seg(t, T.leanMs, T.hushMs); const k = t < T.driveMs ? 1 : 0;
    S.rise.value = up; S.lean.value = lean; S.level.value = 1; S.tall.value = Math.min(3.4, h * 1.35); S.wide.value = lerp(1.75, 1.18, smooth(lean)) * Math.min(2.6, h); S.mesh.visible = up > 0.01 && k > 0.01;
    S.mesh.position.copy(this.A); S.mesh.position.y = this.A.y - 0.05;
    // its own x to the side of the ice, its z down the seam as the lens sees it
    _a.copy(this.seam.to.value); _m.makeBasis(_a, UP as Vector3, _b.crossVectors(_a, UP as Vector3)); S.mesh.quaternion.setFromRotationMatrix(_m);
  }

  // ---- the blow --------------------------------------------------------------------------------------------------------------------------------

  private blow(t: number, hit: Hit): void {
    const H = this.helix; const h = this.h; const X = this.shock; const Z = this.steam; const k = seg(t, T.driveMs - 5, T.impactMs); const cam = this.d.rig.camera;
    H.from.value.copy(this.palms); H.to.value.copy(this.D); H.to.value.y += this.dh * 0.5; H.head.value = k <= 0 ? 0 : 0.15 + 0.87 * (0.7 * k + 0.3 * k * k); H.tail.value = smooth(seg(t, T.impactMs - 60, T.impactMs + 110)) * 1.05; H.wide.value = h * 0.19; H.thick.value = h * 0.02; H.mesh.visible = k > 0 && H.tail.value < 1;
    const on = env(t, T.impactMs - 10, T.impactMs + 60, 3520, 3640); X.level.value = on; X.mesh.visible = on > 0.01; X.mesh.position.copy(this.D); X.mesh.scale.set(Math.max(0.8, this.dh * 0.62), Math.max(2.1, this.dh * 1.7) * (0.4 + 0.6 * on), Math.max(0.8, this.dh * 0.62));
    // the ice: spikes out of the ground round the cold half of it
    const im = this.spikes; im.visible = t > T.impactMs - 20 && t < 3680;
    const cold = this.seam.to.value;
    if (im.visible) {
      for (let i = 0; i < T.spikes; i++) {
        const q = this.seeds[i]!; const out = easeOutBack(seg(t, T.impactMs - 20 + q[2] * 80, T.impactMs + 110 + q[2] * 90)); const a = (q[0] - 0.5) * 2.9; const r = Math.max(0.42, this.dh * 0.36) * (0.75 + q[1] * 1.15); let tall = (0.35 + 0.85 * q[3] * q[3]) * Math.max(0.8, this.dh * 0.72) * out;
        if (tall < 0.01) { im.setMatrixAt(i, _hide); continue; }
        _a.copy(cold).multiplyScalar(Math.cos(a)); _a.x += -cold.z * Math.sin(a); _a.z += cold.x * Math.sin(a); _b.subVectors(this.d.rig.cine.pos, this.D).setY(0).normalize(); tall *= 1 - 0.72 * smooth(seg(_a.dot(_b), 0.05, 0.6)); _o.position.copy(this.D).addScaledVector(_a, r); _o.position.y -= 0.05; _b.copy(_a).multiplyScalar(0.25 + 0.5 * q[1]).add(UP as Vector3).normalize(); _o.quaternion.setFromUnitVectors(_z, _b); _o.scale.set(0.07 + 0.08 * q[2], 0.06 + 0.07 * q[1], tall); _o.updateMatrix(); im.setMatrixAt(i, _o.matrix);
      }
      im.instanceMatrix.needsUpdate = true;
    }
    // the steam: out of the foe first, then the whole ground stands in it
    const late = t >= T.walkMs - 20; Z.mesh.visible = t > T.steamMs - 20 && t < T.homeMs + 500; Z.at.value.copy(late ? this.A : this.D);
    if (late) { Z.at.value.addScaledVector(this.fw, -0.2); Z.grow.value = 1; Z.wide.value = 3.1; Z.high.value = Math.max(2.2, h * 0.95); Z.size.value = 1.15; Z.clear.value = lerp(1.1, 3.1, smooth(seg(t, T.walkMs, 3960))); } else { Z.grow.value = easeOut(seg(t, T.steamMs - 20, T.walkMs + 60)); Z.wide.value = Math.max(2.4, this.dh * 1.3); Z.high.value = Math.max(2.6, this.dh * 1.3); Z.size.value = Math.max(0.85, this.dh * 0.5); Z.clear.value = 0.8; }
    Z.level.value = late ? 1 - smooth(seg(t, 3950, T.homeMs + 450)) * 0.95 : env(t, T.steamMs - 20, T.steamMs + 90, 9e3, 9e3 + 1);
    const hush = pulse(t, T.hushMs + 30, T.driveMs); const at = clamp01(hush); this.spark.position.copy(this.palms); this.spark.quaternion.copy(cam.quaternion); this.spark.scale.setScalar(h * (0.12 + 0.3 * at)); alphaOf(this.spark, at * 0.9);
    if (t > T.driveMs && t < T.impactMs) { this.spark.position.lerpVectors(H.from.value, H.to.value, Math.min(1, H.head.value)); this.spark.scale.setScalar(h * 0.5); alphaOf(this.spark, 0.85); }
    if (hit(T.walkMs)) this.d.rig.shake(0.1, 300);
  }

  private looks(t: number): void {
    const c = this.d.rig.cine; const q = this.d.rig.camera.quaternion; const h = this.h; const out = env(t, 3680, 3820, 4250, T.homeMs + 150);
    for (const [m, n, ms] of [[this.eyeR, 'eyeR', T.hotMs], [this.eyeL, 'eyeL', T.coldMs]] as const) {
      const pop = t < T.armsMs ? pulse(t, ms - 20, ms + 260) : 0; const on = t < T.armsMs ? seg(t, ms - 20, ms + 30) * 0.2 + pop * 0.3 : out * 0.45;
      if (!this.joint(n, m.position)) m.position.copy(this.head); m.position.addScaledVector(_a.subVectors(c.pos, m.position).normalize(), 0.04 * h); m.quaternion.copy(q); m.scale.setScalar(h * (t < T.armsMs ? 0.06 + 0.12 * pop : 0.15)); alphaOf(m, on);
    }
  }

  // ---- the lens --------------------------------------------------------------------------------------------------------------------------------

  private lens(t: number): void {
    const c = this.d.rig.cine; const h = this.h; const L = this.dist; const s = this.s;
    if (t < T.leadMs) {
      const k = smooth(seg(t, 0, T.leadMs)); this.at(lerp(2.0, 1.75, k) * h, lerp(0.8, 0.12, k) * h, 0.42 * h, c.pos); this.at(0, 0, 0.58 * h, c.look); c.fov = lerp(44, 38, k);
    } else if (t < T.armsMs) {
      const k = easeOut(seg(t, T.leadMs, T.armsMs)); c.pos.copy(this.head).addScaledVector(this.fw, lerp(0.95, 0.72, k) * h); c.pos.y += lerp(-0.1, -0.02, k) * h; c.look.copy(this.head); c.look.y -= 0.01 * h; c.fov = lerp(34, 30, k); c.roll = lerp(0.05, 0, k) * s;
    } else if (t < T.leanMs) {
      const k = easeOut(seg(t, T.armsMs, T.leanMs)); this.at(lerp(1.0, 1.42, k) * h, 0.02 * h, lerp(0.18, 0.1, k) * h, c.pos); this.at(0, 0, lerp(0.66, 0.68, k) * h, c.look); c.fov = lerp(54, 60, k);
    } else if (t < T.hushMs) {
      const k = seg(t, T.leanMs, T.hushMs); this.at(lerp(1.42, 1.1, smooth(k)) * h, 0.02 * h, lerp(0.14, 0.4, k) * h, c.pos); this.at(0, 0, lerp(0.74, 0.66, k) * h, c.look); c.fov = lerp(62, 52, easeIn(k)); c.roll = Math.sin(t * 0.045) * 0.03 * k;
    } else if (t < T.driveMs) {
      const f = this.dh; this.at(L + 0.9 + f * 0.35, lerp(0.95, 0.88, seg(t, T.hushMs, T.driveMs)) + 0.75 * f, 0.4 + f * 0.2, c.pos); this.at(0, 0, 0.62 * h, c.look); c.fov = 42;
    } else if (t < T.runMs) {
      const k = easeOut(seg(t, T.driveMs, T.runMs)); this.at(lerp(-0.45, -0.72, k) * h, lerp(0.78, 0.72, k) * h, lerp(1.05, 1.3, k) * h, c.pos); this.at(L * 0.62, 0, lerp(0.42, 0.24, k) * h, c.look); c.fov = lerp(66, 56, k); c.roll = 0.05 * s * (1 - k);
    } else if (t < T.impactMs) {
      const k = seg(t, T.runMs, T.impactMs); this.at(L - 0.1 - 0.5 * k, 2.15 - 0.45 * k, lerp(0.62, 0.5, k), c.pos); this.at(L * lerp(0.36, 0.56, k), 0, 0.5 * h, c.look); c.fov = lerp(56, 60, k); c.roll = lerp(-0.08, 0.02, k) * s;
    } else if (t < T.walkMs) {
      const k = seg(t, T.impactMs, T.walkMs); const f = Math.max(1, this.dh); this.at(L - 0.7 - 0.2 * easeOut(k), 1.15 + 0.95 * f + 0.35 * easeOut(k), 0.26 + 0.08 * f, c.pos); this.at(L, 0, 0.56 * f + 0.12, c.look); c.fov = lerp(48, 56, easeOut(k)); c.roll = 0.05 * s * (1 - easeOut(seg(t, T.impactMs, T.impactMs + 200)));
    } else {
      const k = seg(t, T.walkMs, T.homeMs + 200); const x = Math.min(lerp(1.35, 1.75, k) * h, L - 0.9 - 0.42 * this.dh); this.at(x, 0.05 * h, lerp(0.24, 0.34, k) * h, c.pos); this.at(0, 0, 0.6 * h, c.look); c.fov = Math.min(74, (360 / Math.PI) * Math.atan((0.62 * h) / x));
    }
  }

  protected override last(t: number): void {
    const l = this.line; const c = this.d.rig.cine; const still = t >= T.hushMs && t < T.driveMs;
    l.level.value = still ? 1 : 0; l.wide.value = 0.0024; l.mesh.visible = l.level.value > 0.01;
    if (!l.mesh.visible) return;
    overLens(l.mesh, c, this.d.rig.camera); l.aspect.value = this.d.rig.camera.aspect; _a.copy(this.A).setY(this.A.y + this.h * 0.6); onLens(_a, c, _xy); l.x.value = _xy.x;
  }

  protected hideAll(): void {
    for (const m of [this.sky.mesh, this.ground.mesh, this.surge.mesh, this.weather.mesh, this.helix.mesh, this.shock.mesh, this.spikes, this.steam.mesh, this.line.mesh]) m.visible = false;
    for (const m of [this.eyeL, this.eyeR, this.spark]) alphaOf(m, 0);
  }

  dispose(): void {
    for (const m of [this.sky.mesh, this.ground.mesh, this.surge.mesh, this.weather.mesh, this.helix.mesh, this.shock.mesh, this.steam.mesh, this.line.mesh]) { m.geometry.dispose(); (m.material as MeshBasicNodeMaterial).dispose(); }
    this.spikes.dispose();
  }
}
