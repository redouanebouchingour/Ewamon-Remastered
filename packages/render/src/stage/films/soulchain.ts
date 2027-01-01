/**
 * The film of Soulchain, Necrion's signature move (films/film.ts: the clock every film shares): the river of the dead.
 *
 *   0     the cut-in band. Behind it the land goes under black water, and lights come up on it
 *   1100  the mask, close, bowed; it looks up, and a wheel of gold turns past the lens
 *   1480  low over the water: it hangs there with its own reflection under it, and four wheels begin to turn round it. They toll at 1500,
 *         1750, 2000 and 2250, and each toll sends a ring over the river that the lanterns ride
 *   2040  from straight above: the wheels inside one another, the rings running out between the lights
 *   2290  on the water before the foe: its reflection opens its back to the water, stands up, and is its soul
 *   2550  everything stops: both of them and both reflections, the wheels in one plane behind the king
 *   2700  the wheels lie down on the water round the foe, and out of each comes a chain
 *   2900  along a chain, close
 *   3050  the loops close round the soul; behind it the king, both hands out
 *   3200  they snap taut (the damage frame): the soul is caught in the crossing
 *   3340  from behind the king, hauling: the lights go out from the foe outwards, the soul is drawn under, and one light comes up
 *   4300  the lens goes home, there at 4900; the water goes down
 */
import { Matrix4, Object3D, Quaternion, Vector3 } from 'three/webgpu';
import type { InstancedMesh, Mesh } from 'three/webgpu';
import type { CinemaDeps, CinemaSet, Grade } from '../cinema.js';
import { PH, alphaOf, easeIn, easeOut, env, lerp, linInto, pulse, recipe, rng, seg } from '../signatureKit.js';
import type { SigUserData } from '../signatureKit.js';
import { FILM, Film, UP, smooth } from './film.js';
import type { Hit } from './film.js';
import { Double, Dye, bodyHeight, fitSky } from './crescentKit.js';
import { Ghosts, Gold, Lanterns, River, ghostData } from './soulchainKit.js';
import type { GhostData } from './soulchainKit.js';

const T = Object.freeze({
  faceMs: FILM.leadMs, riverMs: 1480, tollMs: 1500, everyMs: 250, aboveMs: 2040, soulMs: 2290, standMs: 2330, hushMs: 2550, castMs: FILM.releaseMs, alongMs: 2900, holdMs: 3050,
  snapMs: FILM.impactMs, haulMs: 3340, drownMs: 3560, lastMs: 3960, homeMs: FILM.homeMs, links: 40,
});
const WHEELS = 4;
/** How far over the arena's floor the water stands (m): over the ring's stone curb. */
const DEEP = 0.185;

const TOLL = recipe('film_soulchain_toll', [
  PH({ motion: 'ring', count: 70, color: '#ffc95a', color2: '#7ff0e4', shape: 'pixel', size: 0.045, sizeEnd: 0.2, lifeMs: 700, spreadMs: 20, speed: 3.2, drag: 1.2, gravity: 0.6, height: 0.08, radius: 0.5, intensity: 2.2 }),
], 0.3);
const SPLASH = recipe('film_soulchain_splash', [
  PH({ motion: 'burst', count: 120, color: '#3fe0e0', color2: '#d8ffff', shape: 'streak', size: 0.09, sizeEnd: 0.1, lifeMs: 620, spreadMs: 120, speed: 5, drag: 1.6, gravity: 8, height: 0.05, radius: 1.1, intensity: 2 }),
], 0.3);
const SNAP = recipe('film_soulchain_snap', [
  PH({ motion: 'burst', count: 150, color: '#ffc040', color2: '#fff0c0', shape: 'streak', size: 0.11, sizeEnd: 0.05, lifeMs: 520, spreadMs: 30, speed: 8, drag: 2.2, gravity: 5, height: 1.1, intensity: 3 }),
  PH({ motion: 'burst', count: 110, color: '#3fe8e0', color2: '#e8ffff', shape: 'disc', size: 0.07, sizeEnd: 0.1, lifeMs: 900, spreadMs: 60, speed: 3.4, drag: 2, gravity: -0.6, height: 1.1, intensity: 2.4 }),
], 1);

const _a = new Vector3(); const _b = new Vector3(); const _c = new Vector3(); const _d = new Vector3(); const _e = new Vector3(); const _f = new Vector3();
const _q = new Quaternion(); const _q2 = new Quaternion(); const _m = new Matrix4(); const _o = new Object3D();
const _hide = new Matrix4().makeScale(0, 0, 0);
const _z = new Vector3(0, 0, 1); const _x = new Vector3(1, 0, 0);

export class SoulchainFilm extends Film {
  protected override readonly foeMs = T.soulMs - 10;
  private readonly river = new River();
  private readonly lanterns = new Lanterns(this.river);
  private readonly gold = new Gold();
  private readonly ghosts = new Ghosts(this.river);
  private readonly wheels: readonly Mesh[];
  private readonly chains: InstancedMesh;
  private readonly mirror = new Double(this.root, 'soulchain-mirror', this.ghosts.material, 2, () => ghostData(1) as unknown as Record<string, unknown>);
  private readonly below = new Double(this.root, 'soulchain-below', this.ghosts.material, 2, () => ghostData(0.6) as unknown as Record<string, unknown>);
  private readonly soul = new Double(this.root, 'soulchain-soul', this.ghosts.material, 7, () => ghostData(0) as unknown as Record<string, unknown>);
  /** the core's flare, the flash where the chains cross, and a soul for a foe that is a flat card */
  private readonly heart: Mesh; private readonly knot: Mesh; private readonly orb: Mesh;
  private readonly seeds: readonly (readonly [number, number, number, number])[];
  private readonly mine = new Dye(); private readonly its = new Dye();
  private readonly core = new Vector3(); private readonly head = new Vector3(); private readonly soulAt = new Vector3(); private readonly gates: readonly Vector3[] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
  private readonly spins: readonly Quaternion[] = [new Quaternion(), new Quaternion(), new Quaternion(), new Quaternion()];
  /** the soul's height: a small foe's is larger than itself */
  private w = 1.2;
  /** how long the chain last asked for is (m) */
  private long = 1;
  private fitted = false; private water = 0;

  constructor(d: CinemaDeps, grade: Grade, set: CinemaSet) {
    super(d, grade, set, 'soulchain');
    this.wheels = Array.from({ length: WHEELS }, (_, i) => this.gold.ring(i));
    this.chains = this.gold.chain(WHEELS * T.links); this.chains.layers.mask = this.wheels[0]!.layers.mask;
    this.heart = set.flares.mesh('soulchain-heart'); this.knot = set.flares.mesh('soulchain-knot'); this.orb = set.flares.mesh('soulchain-orb');
    for (const m of [this.heart, this.orb]) linInto('#3fe0e0', 1.3, (m.userData as unknown as SigUserData).sigColor);
    linInto('#ffcf70', 1.6, (this.knot.userData as unknown as SigUserData).sigColor);
    const r = rng(0x50c1); this.seeds = Array.from({ length: WHEELS }, () => [r(), r(), r(), r()] as const);
    this.root.add(this.river.far, this.river.near, this.lanterns.mesh, ...this.wheels, this.chains, this.heart, this.knot, this.orb);
    this.hideAll();
  }

  protected open(): void {
    this.fitted = false;
    this.water = Math.min(this.A.y, this.D.y) + DEEP;
    const r = this.river; r.top.value = this.water; r.bell.value.copy(this.A).setY(this.water); r.knot.value.copy(this.D).setY(this.water);
    r.near.position.copy(this.d.center).setY(this.water); r.near.scale.set(8.6, 1, 8.6);
    const l = this.lanterns; l.at.value.copy(this.d.center).setY(this.water); l.knot.value.copy(r.knot.value); l.across.value.copy(this.rt);
  }

  private fit(): void {
    if (this.fitted || this.user.rigPlayer == null) return;
    this.fitted = true; this.h = Math.max(1.1, bodyHeight(this.user, this.h)); this.dh = Math.max(0.5, bodyHeight(this.foe, this.dh)); this.onUser.height = this.h; this.onFoe.height = this.dh;
    this.w = Math.max(1.15, this.dh);
  }

  protected shoot(t: number, hit: Hit): void {
    this.fit();
    if (!this.joint('core', this.core)) this.core.copy(this.A).setY(this.A.y + this.h * 0.56);
    this.headAt(this.head);
    this.lens(t);
    this.world(t, hit);
    this.figures(t);
    this.turn(t);
    this.bind(t);
  }

  // ---- the river and its lights ------------------------------------------------------------------------------------------------------------

  private world(t: number, hit: Hit): void {
    const d = this.d; const r = this.river; const l = this.lanterns; const s = t / 1000;
    const here = env(t, 60, 400, T.homeMs + 40, T.homeMs + 480);
    r.level.value = this.gold.level.value = here; r.far.visible = r.near.visible = here > 0.002; fitSky(r.far, d.center, d.rig.cine.pos, 4.75);
    // the held breath: the river stands still
    const flow = t < T.hushMs ? s : t < T.castMs ? T.hushMs / 1000 : s; r.time.value = l.time.value = this.ghosts.time.value = flow;
    let glow = 0;
    for (let i = 0; i < WHEELS; i++) {
      const at = T.tollMs + i * T.everyMs; r.toll[i]!.value = t < at || t >= T.hushMs ? 0 : 0.35 + ((t - at) / 1000) * 5.2; if (t >= at) glow += Math.exp(-(t - at) / 130);
      if (hit(at)) { this.burst(TOLL, 'user', 500); d.rig.shake(0.16, 190); }
    }
    r.glow.value = Math.min(1, glow) * 0.8;
    const since = t - T.snapMs; r.shock.value = since < 0 ? 0 : 0.3 + (since / 1000) * 6.5;
    r.pull.value = (0.5 * env(t, T.soulMs, T.hushMs, T.homeMs - 100, T.homeMs + 200) + 1.1 * pulse(t, T.castMs, T.alongMs + 200) + (since > 0 ? 0.6 * Math.exp(-since / 260) : 0)) * (1 - 0.7 * seg(t, T.lastMs, T.homeMs));
    // they go out, from the foe outwards
    const out = seg(t, T.haulMs + 60, T.drownMs + 420); l.out.value = t < T.haulMs ? 0 : lerp(0.4, 50, out * out * out) * (out > 0 ? 1 : 0); l.level.value = here; l.mesh.visible = here > 0.01; r.souls.value = 1 - 0.8 * smooth(out);
    l.last.value.copy(this.D).addScaledVector(this.fw, -0.5 * this.w).addScaledVector(this.rt, this.s * 0.8 * this.w).setY(this.water); l.lastOn.value = smooth(seg(t, T.lastMs, T.lastMs + 240)) * (1 - seg(t, T.homeMs + 150, T.homeMs + 500));
    if (hit(T.castMs + 20)) { this.burst(SPLASH, 'foe', 700); d.rig.shake(0.35, 420); }
    if (hit(T.snapMs)) { _a.copy(this.D).setY(this.D.y); this.burst(SNAP, _a, 800); d.rig.shake(0.9, 620); }
    if (hit(T.haulMs)) d.rig.shake(0.3, 900);

    const blow = since >= 0 ? Math.exp(-since / 240) : 0; const hot = env(t, 200, 600, T.homeMs - 100, T.homeMs + 450);
    d.beacons(hot, 0.25, 1.15, 1.05, 1 + hot * (-0.25 + blow * 1.2 - 0.5 * smooth(out)));
    this.grade(env(t, 60, 420, T.homeMs - 40, T.homeMs + 520), 0.82 + 0.3 * blow - 0.14 * smooth(out), 0.5);
  }

  // ---- the two of them, under the water and over it ------------------------------------------------------------------------------------------

  private figures(t: number): void {
    const back = smooth(seg(t, T.homeMs - 100, T.homeMs + 500)); const here = env(t, 200, 600, T.homeMs, T.homeMs + 350); const cam = this.d.rig.camera; const h = this.h;
    this.mine.set(this.user, 1, lerp(0.72, 1, back), lerp(1.2, 1, back)); if (this.foe !== null) this.its.set(this.foe, lerp(t < T.standMs ? 0.8 : 0.45, 1, back), lerp(t < T.standMs ? 0.55 : t < T.haulMs ? 0.34 : 0.6, 1, back), lerp(1.4, 1, back));
    if (this.mirror.wear(this.user, here > 0.01)) { const g = this.mirror.mesh!.userData as unknown as GhostData; g.ghostOn = here * 0.85; g.ghostStand = 0; g.ghostFoot.copy(this.A); }
    const met = t >= T.soulMs && here > 0.01; const up = smooth(seg(t, T.standMs, T.hushMs - 20));
    if (this.below.wear(this.foe, met && up < 1)) { const g = this.below.mesh!.userData as unknown as GhostData; g.ghostOn = here * 0.8 * (1 - up); g.ghostStand = 0; g.ghostFoot.copy(this.D); }
    // the soul: lies there as the reflection, stands up over its body, is caught, is pulled under
    const caught = t >= T.snapMs ? 1 : 0; const since = Math.max(0, t - T.snapMs) / 1000; const jerk = caught * Math.exp(-since * 7) * Math.sin(since * 46); const strain = caught * (1 - seg(t, T.drownMs, T.lastMs));
    const down = easeIn(seg(t, T.drownMs, T.lastMs)); const big = Math.min(2.1, Math.max(1.18, 1.35 / this.dh)); const w = this.w;
    const lift = up * (0.42 * this.dh + 0.25) + (t >= T.castMs ? 0.12 * w * Math.sin(Math.min(1, seg(t, T.castMs, T.snapMs)) * Math.PI) : 0) - caught * 0.1 * w - down * (this.dh * big * 1.5 + 0.7); const size = lerp(1, big, up) * (1 - 0.35 * down);
    const fade = here * (t >= T.lastMs ? 0 : 1);
    this.soulAt.copy(this.D); this.soulAt.y += lift + this.dh * 0.55 * size;
    const worn = this.soul.wear(this.foe, met && fade > 0.01);
    if (worn) {
      const g = this.soul.mesh!.userData as unknown as GhostData; g.ghostOn = fade * (0.55 + 0.45 * up) * (this.dh > 1.4 ? 0.7 : 1.7) * (1 + 0.5 * pulse(t, T.snapMs, T.snapMs + 260)); g.ghostStand = up; g.ghostLift = lift; g.ghostSize = size; g.ghostPull = up * 0.5 * w; g.ghostFoot.copy(this.D);
      g.ghostShift.copy(this.rt).multiplyScalar((0.05 * jerk + 0.012 * strain * Math.sin(t * 0.09)) * w).addScaledVector(this.fw, -0.06 * w * jerk);
    }
    const o = !worn && met ? fade * up : 0; this.orb.position.copy(this.soulAt); this.orb.quaternion.copy(cam.quaternion); this.orb.scale.setScalar(w * 0.55); alphaOf(this.orb, o * 0.8);
    // the core: it beats with the tolls, burns as it casts, and takes the soul at the end
    let beat = 0; for (let i = 0; i < WHEELS; i++) { const at = T.tollMs + i * T.everyMs; if (t >= at) beat += Math.exp(-(t - at) / 110); }
    const on = t < T.faceMs ? 0 : (0.16 + 0.5 * Math.min(1, beat) + 0.6 * pulse(t, T.castMs - 30, T.alongMs) + 0.3 * env(t, T.holdMs, T.snapMs, T.drownMs, T.homeMs)) * here;
    this.heart.position.copy(this.core).addScaledVector(_b.subVectors(cam.position, this.core).normalize(), 0.06 * h); this.heart.quaternion.copy(cam.quaternion); this.heart.scale.setScalar(h * (0.16 + 0.12 * Math.min(1, beat))); alphaOf(this.heart, t < T.riverMs ? on * 0.5 : on);
    this.gold.core.value.copy(t >= T.castMs ? this.soulAt : this.core); this.gold.cold.value = 1 + Math.min(1, beat);
    const fl = t >= T.snapMs ? Math.exp(-(t - T.snapMs) / 110) : 0; this.knot.position.copy(this.soulAt); this.knot.quaternion.copy(cam.quaternion); this.knot.scale.setScalar(w * (0.7 + 0.9 * (1 - fl))); alphaOf(this.knot, fl * 0.5);
  }

  // ---- the wheels ------------------------------------------------------------------------------------------------------------------------------

  /** The gates: where the four wheels lie down on the water round the foe. */
  private gate(i: number, out: Vector3): Vector3 {
    const a = Math.PI / 4 + (i * Math.PI) / 2; const r = Math.max(1.35, this.w * 1.25);
    return out.copy(this.D).addScaledVector(this.fw, Math.cos(a) * r).addScaledVector(this.rt, Math.sin(a) * r).setY(this.water + 0.02);
  }

  private turn(t: number): void {
    const h = this.h; const rise = easeOut(seg(t, 500, 1250)); const home = seg(t, T.lastMs - 120, T.lastMs + 260);
    for (let i = 0; i < WHEELS; i++) {
      const m = this.wheels[i]!; const q = this.seeds[i]!; const at = T.tollMs + i * T.everyMs; const own = this.spins[i]!;
      // each runs on by itself and jumps a tooth at every toll; for the held breath they swing into one plane behind it
      let teeth = 0; for (let k = 0; k < WHEELS; k++) teeth += easeOut(seg(t, T.tollMs + k * T.everyMs, T.tollMs + k * T.everyMs + 170));
      const a = Math.min(t, T.hushMs) * 0.0011 * (i % 2 === 0 ? 1 : -1) * (1 + 0.35 * i) + teeth * 0.52 * (i % 2 === 0 ? 1 : -1) + q[0] * 6;
      _a.set(Math.sin(i * 1.9 + 0.4), 0.35 + 0.5 * q[1], Math.cos(i * 1.9 + 0.4)).normalize();
      own.setFromUnitVectors(_z, _a).premultiply(_q.setFromAxisAngle(UP, a)).multiply(_q.setFromAxisAngle(_z, a * 1.7));
      const line = smooth(seg(t, T.hushMs - 190, T.hushMs - 20)); _q2.setFromUnitVectors(_z, this.fw).multiply(_q.setFromAxisAngle(_z, (i * Math.PI) / 8)); own.slerp(_q2, line);
      const r0 = h * (0.5 + 0.105 * i) * lerp(0.4, 1, rise);
      _b.copy(this.core).addScaledVector(this.fw, -line * h * (0.2 + 0.05 * i)); _b.y += 0.02 * h;
      // thrown: they cross to the foe and lie down round it
      const go = smooth(seg(t, T.castMs - 10 + i * 12, T.castMs + 130 + i * 14)); this.gate(i, this.gates[i]!);
      _b.lerp(this.gates[i]!, go); _b.y += Math.sin(go * Math.PI) * 0.7; own.slerp(_q2.setFromUnitVectors(_z, UP), go);
      const r = lerp(r0, Math.max(0.42, this.dh * 0.34), go);
      m.position.copy(_b); m.quaternion.copy(own); m.scale.setScalar(Math.max(1e-3, r)); if (go >= 1) m.rotateZ(t * 0.004);
      const ring = t >= at && t < T.hushMs ? Math.exp(-(t - at) / 150) : 0; (m.userData as { goldHeat: number }).goldHeat = 0.85 * ring + 0.5 * pulse(t, T.castMs, T.alongMs) + 0.14 * line * (1 - go) + (t >= T.snapMs ? 0.22 * Math.exp(-(t - T.snapMs) / 160) : 0);
      m.position.y -= home * 1.2; m.visible = t > 480 && home < 1 && !(t >= T.soulMs && t < T.hushMs);
    }
  }

  // ---- the chains -------------------------------------------------------------------------------------------------------------------------------

  /** A point `u` (0 at the gate .. 1 round the soul) of chain `i`. `taut` 0 it swings .. 1 it is a line. */
  private chainAt(i: number, u: number, taut: number, t: number, out: Vector3): Vector3 {
    const g = this.gates[i]!; const s = this.soulAt; const w = this.w; const a0 = Math.PI / 4 + (i * Math.PI) / 2; const loop = 0.31 * w * lerp(1.7, 1, taut); const level = [-0.34, 0.02, -0.16, 0.2][i]! * w; const lean = (i % 2 === 0 ? 0.5 : -0.5) * loop;
    // where it meets the loop round the soul
    _e.copy(s).addScaledVector(this.fw, Math.cos(a0) * loop).addScaledVector(this.rt, Math.sin(a0) * loop); _e.y += level + Math.cos(a0) * lean;
    // the links lie as close on the loop as on the way there
    const line = g.distanceTo(_e) * (1 + 0.45 * (1 - taut)); const round = loop * Math.PI * 1.75; const split = line / (line + round); this.long = line + round;
    if (u < split) {
      const k = u / split; const slack = 1 - taut;
      out.copy(g).lerp(_e, k); out.y += Math.sin(k * Math.PI) * slack * (1.1 + 0.35 * i) * w * 0.8;
      _f.subVectors(_e, g).cross(UP).normalize(); const ring = t >= T.snapMs ? Math.exp(-(t - T.snapMs) / 130) * 0.06 * Math.sin((t - T.snapMs) * 0.11 + i) * Math.sin(k * Math.PI * 2) : 0;
      return out.addScaledVector(_f, Math.sin(k * 7 - t * 0.021 + i * 1.7) * 0.34 * slack * k * (1.2 - k) * 2 + ring).addScaledVector(UP, ring);
    }
    const k = (u - split) / (1 - split); const a = a0 + k * Math.PI * 1.75 * (i % 2 === 0 ? 1 : -1);
    return out.copy(s).addScaledVector(this.fw, Math.cos(a) * loop).addScaledVector(this.rt, Math.sin(a) * loop).addScaledVector(UP, level + Math.cos(a) * lean + k * 0.1 * w);
  }

  private bind(t: number): void {
    const im = this.chains; im.visible = t > T.castMs + 60 && t < T.lastMs; if (!im.visible) return;
    const taut = t >= T.snapMs ? 1 : 0.55 * smooth(seg(t, T.holdMs, T.snapMs)); const n = T.links;
    (im.userData as { goldHeat: number }).goldHeat = (t >= T.snapMs ? 0.2 * Math.exp(-(t - T.snapMs) / 120) : 0) + 0.03;
    for (let i = 0; i < WHEELS; i++) {
      const grown = easeOut(seg(t, T.castMs + 70 + i * 28, T.snapMs - 60)) * 1.02; this.chainAt(i, 0, taut, t, _a); const size = this.long / n / 1.68;
      for (let j = 0; j < n; j++) {
        // the chain is paid out of the water: its first link leads, the others follow up out of the gate
        const u = grown - (n - 1 - j) / n; const id = i * n + j;
        if (u < 0) { im.setMatrixAt(id, _hide); continue; }
        this.chainAt(i, u, taut, t, _a); this.chainAt(i, Math.min(1.05, u + 0.02), taut, t, _b); _c.subVectors(_b, _a); if (_c.lengthSq() < 1e-8) _c.set(0, 1, 0); _c.normalize();
        _o.position.copy(_a); _o.quaternion.setFromUnitVectors(_x, _c).multiply(_q.setFromAxisAngle(_x, j % 2 === 0 ? 0.25 : Math.PI / 2 + 0.25)); _o.scale.setScalar(size); _o.updateMatrix(); im.setMatrixAt(id, _o.matrix);
      }
    }
    im.instanceMatrix.needsUpdate = true;
  }

  // ---- the lens --------------------------------------------------------------------------------------------------------------------------------------

  private lens(t: number): void {
    const c = this.d.rig.cine; const h = this.h; const L = this.dist; const w = this.w; const sea = this.water - this.A.y;
    if (t < T.faceMs) {
      const k = seg(t, 0, T.faceMs);
      this.at(lerp(1.7, 1.45, k) * h, lerp(0.9, 0.7, k) * h, 0.3 * h, c.pos); this.at(0, 0, 0.48 * h, c.look); c.fov = 44;
    } else if (t < T.riverMs) {
      // the mask
      const k = easeOut(seg(t, T.faceMs, T.riverMs));
      c.pos.copy(this.head).addScaledVector(this.fw, lerp(0.72, 0.6, k) * h).addScaledVector(this.rt, lerp(0.34, 0.22, k) * h * this.s); c.pos.y += lerp(-0.1, -0.04, k) * h;
      c.look.copy(this.head); c.look.y += 0.07 * h; c.fov = lerp(40, 35, k); c.roll = lerp(0.1, 0.02, k) * this.s;
    } else if (t < T.aboveMs) {
      // low over the river, king and reflection
      const k = seg(t, T.riverMs, T.aboveMs);
      this.at(lerp(1.72, 1.55, k) * h, lerp(0.5, 0.2, smooth(k)) * h, sea + lerp(0.24, 0.42, k), c.pos); this.at(0, 0, sea + lerp(0.36, 0.33, k) * h, c.look); c.fov = 62; c.roll = lerp(-0.03, 0, k) * this.s;
    } else if (t < T.soulMs) {
      // from straight above
      const k = seg(t, T.aboveMs, T.soulMs);
      this.at(0.5 - 0.3 * k, 0.05, h + lerp(3.3, 3.9, k), c.pos); this.at(0.45, 0, 0, c.look); c.fov = 66; c.roll = lerp(0.5, 0.2, k) * this.s;
    } else if (t < T.hushMs) {
      // on the water before the foe: its reflection, then its soul
      const k = smooth(seg(t, T.soulMs, T.hushMs));
      this.at(L - lerp(1.35, 1.75, k) * w, lerp(1.45, 1.75, k) * w, sea + lerp(0.36, 0.3, k) * w, c.pos); this.at(L, 0, sea + lerp(0.02, 0.72, k) * this.dh, c.look); c.fov = lerp(46, 54, k); c.roll = lerp(0.1, 0, k) * this.s;
    } else if (t < T.castMs) {
      // nothing moves
      c.pos.copy(this.mid).addScaledVector(this.rt, Math.min(6.6, Math.max(5.6, L * 1.4)) * this.s); c.pos.y = this.water + 0.55; c.look.copy(this.mid).addScaledVector(this.fw, -0.3); c.look.y = this.water + 0.85; c.fov = 62;
    } else if (t < T.alongMs) {
      // the gates open round it
      const k = easeOut(seg(t, T.castMs, T.alongMs));
      this.at(L + lerp(0.6, 0.9, k) * w, lerp(2.5, 2.25, k) * w, sea + lerp(0.5, 0.28, k) * w, c.pos); c.look.copy(this.D); c.look.y += lerp(0.5, 0.95, k) * w; c.fov = lerp(64, 72, k); c.roll = lerp(-0.1, 0.04, k) * this.s;
    } else if (t < T.holdMs) {
      // along one of them
      const k = seg(t, T.alongMs, T.holdMs); const i = this.s > 0 ? 0 : 3; this.gate(i, _a);
      this.chainAt(i, lerp(0.02, 0.3, k), 0.2, t, _b); _c.subVectors(_a, this.D).setY(0).normalize(); c.pos.copy(_b).addScaledVector(_c, 0.78).addScaledVector(this.rt, 0.3 * this.s).addScaledVector(UP, 0.3); this.chainAt(i, 0.62, 0.2, t, c.look); c.fov = lerp(58, 66, k); c.roll = lerp(0.25, 0.1, k) * this.s;
    } else if (t < T.snapMs) {
      // the loops close round the soul, the king behind it with both hands out
      const k = seg(t, T.holdMs, T.snapMs);
      this.at(L + lerp(1.75, 1.5, k) * w, lerp(0.95, 0.8, k) * w, sea + lerp(0.5, 0.62, k) * w, c.pos); c.look.copy(this.soulAt); c.look.y -= 0.05 * w; c.fov = lerp(50, 44, k); c.roll = -0.07 * this.s;
    } else if (t < T.haulMs) {
      // caught
      const k = easeOut(seg(t, T.snapMs, T.haulMs));
      this.at(L - lerp(0.9, 1.05, k) * w, lerp(1.9, 2.15, k) * w, sea + 0.42 * w, c.pos); c.look.copy(this.soulAt); c.look.y -= 0.12 * w; c.fov = lerp(50, 58, k); c.roll = 0.1 * this.s * (1 - k);
    } else {
      const k = seg(t, T.haulMs, T.homeMs + 300); const kick = easeOut(seg(t, T.haulMs, T.haulMs + 320));
      this.at(lerp(-0.5, -0.84, kick) * h - 0.06 * k * h, lerp(1.0, 1.16, kick) * h, sea + lerp(0.3, 0.2, k) * h, c.pos); this.at(L * 0.66, 0.1 * h, sea + lerp(0.42, 0.34, k) * h, c.look); c.fov = lerp(46, 54, kick) - 5 * k; c.roll = 0.04 * this.s * Math.sin(kick * Math.PI);
    }
    c.pos.y = Math.max(c.pos.y, this.water + 0.12);
  }

  protected hideAll(): void {
    for (const m of [this.river.far, this.river.near, this.lanterns.mesh, ...this.wheels, this.chains]) m.visible = false;
    for (const m of [this.heart, this.knot, this.orb]) alphaOf(m, 0);
    for (const g of [this.mirror, this.below, this.soul]) g.release();
    this.mine.release(); this.its.release();
  }

  dispose(): void {
    this.river.dispose(); this.gold.dispose(); this.ghosts.dispose(); this.chains.dispose(); this.lanterns.mesh.geometry.dispose(); (this.lanterns.mesh.material as { dispose(): void }).dispose();
  }
}
