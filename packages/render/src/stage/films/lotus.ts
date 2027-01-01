/**
 * The film of Crimson Lotus Prison, Hyoryu's signature move (films/film.ts: the clock every film shares, the same beats in the sound
 * `film_lotus`). Absolute zero: a frozen lake under an aurora, and a flower of ice that opens, shuts, turns red and bursts.
 *
 *   0     the cut-in band. Behind it the polar night comes up, snow falling, the dragon on the black ice
 *   1100  its eye, close; its breath goes over the lens, and frost grows in from the edges of the picture
 *   1480  from the ice: it rears before the aurora and roars the cold out; the frost races over the lake in ferns
 *   2080  straight down on the foe: a lotus as wide as the ring opens under it, petal by petal, like a flower filmed for a week
 *   2500  nothing moves. The snow hangs still; the foe stands in the open flower, the dragon behind it holds it between its claws
 *   2700  the claws close: from inside, the petals shut over the lens and take the sky away
 *   2950  the bud stands on the ice like a cathedral. Silence
 *   3200  the heart of it turns red (the damage frame), the crimson climbs through every petal and the veins race out through the ice
 *   3470  over the dragon's shoulder: it bursts, and comes down as a snow of red and white petals
 *   4300  the lens goes home, there at 4900; over at 5000
 *
 * No white flash: the impact frame is a red one.
 */
import { Matrix4, Quaternion, Vector3 } from 'three/webgpu';
import type { Mesh, MeshBasicNodeMaterial } from 'three/webgpu';
import type { CinemaDeps, CinemaSet, Grade } from '../cinema.js';
import { PH, alphaOf, easeIn, easeOut, env, lerp, linInto, pulse, recipe, seg } from '../signatureKit.js';
import type { SigUserData } from '../signatureKit.js';
import { growFlat } from '../signatures/parts.js';
import { FILM, Film, UP, smooth } from './film.js';
import type { Hit } from './film.js';
import { Breath, Lotus, Pane, Polar, Snow } from './lotusKit.js';
import { basinClear, crispFlares } from './miracleKit.js';

export const LOTUS = Object.freeze({
  leadMs: FILM.leadMs, rearMs: 1480, aboveMs: 2080, hushMs: 2500, closeMs: FILM.releaseMs, budMs: 2950, impactMs: FILM.impactMs, burstMs: 3470, homeMs: FILM.homeMs, totalMs: FILM.totalMs,
});
const G = LOTUS;

const ROAR = recipe('film_lotus_roar', [
  PH({ motion: 'rise', count: 110, color: '#bff2ff', color2: '#ffffff', shape: 'star', size: 0.07, sizeEnd: 0.3, lifeMs: 900, spreadMs: 700, radius: 1.6, height: 0.05, gravity: -1.6, speed: 2, swirl: 1.1, intensity: 2 }),
], 0.2);
const SHUT = recipe('film_lotus_shut', [
  PH({ motion: 'ring', count: 90, color: '#bff2ff', color2: '#ffffff', shape: 'streak', size: 0.09, sizeEnd: 0.2, lifeMs: 480, spreadMs: 30, speed: 5.5, drag: 2.4, height: 0.05, intensity: 2.2 }),
], 0.4);
const HEART = { ...recipe('film_lotus_heart', [
  PH({ motion: 'rise', count: 120, color: '#ff2a1c', color2: '#ff8a5a', shape: 'pixel', size: 0.06, sizeEnd: 0.2, lifeMs: 900, spreadMs: 260, radius: 1.3, height: 0.05, gravity: -2, speed: 1.8, swirl: 0.8, intensity: 2.6 }),
], 1), chroma: { amount: 0.02, ms: 260 } };
const BURST = { ...recipe('film_lotus_burst', [
  PH({ motion: 'burst', count: 200, color: '#e8fbff', color2: '#ff5a4a', shape: 'star', size: 0.1, sizeEnd: 0.3, lifeMs: 1500, spreadMs: 50, speed: 7, drag: 1.8, gravity: 1.2, height: 0.6, intensity: 2.2 }),
  PH({ motion: 'burst', count: 120, color: '#ff3020', color2: '#ffb09a', shape: 'streak', size: 0.13, sizeEnd: 0.05, lifeMs: 520, spreadMs: 30, speed: 11, drag: 2.2, height: 0.5, intensity: 2.8 }),
], 1), chroma: { amount: 0.016, ms: 260 } };

const _a = new Vector3(); const _b = new Vector3(); const _c = new Vector3(); const _m = new Matrix4(); const _q = new Quaternion(); const _r = new Quaternion();
const Z = new Vector3(0, 0, 1);

export class CrimsonLotusFilm extends Film {
  protected override readonly foeMs = G.aboveMs - 20;
  private readonly world = new Polar(); private readonly lotus = new Lotus(); private readonly snow = new Snow(); private readonly breath = new Breath(); private readonly pane = new Pane();
  private readonly lights = crispFlares(); private readonly heart: Mesh; private readonly glint: Mesh; private readonly ring: Mesh;
  /** how long the longest petal is (m), and the middle of the shut bud */
  private L = 3; private readonly M = new Vector3();

  constructor(d: CinemaDeps, grade: Grade, set: CinemaSet) {
    super(d, grade, set, 'lotus');
    const k = d.kit;
    this.heart = this.lights.mesh('lotus-heart'); this.glint = this.lights.mesh('lotus-glint'); linInto('#ff2a16', 2.4, (this.heart.userData as unknown as SigUserData).sigColor); linInto('#bff2ff', 1.8, (this.glint.userData as unknown as SigUserData).sigColor);
    this.ring = k.glowMesh(k.ringThin, 'ewa:cinema:lotus-ring', '#ff3a24', 2, 0);
    this.ring.rotation.x = -Math.PI / 2;
    this.root.add(this.world.sky, this.world.ice, this.lotus.mesh, this.snow.mesh, this.breath.mesh, this.ring, this.heart, this.glint, this.pane.mesh);
    this.hideAll();
  }

  protected open(): void {
    const w = this.world; const y = Math.min(this.A.y, this.D.y);
    w.sky.position.copy(this.d.center); w.sky.scale.setScalar(FILM.skyM); w.ice.position.copy(this.d.center).setY(y + 0.025);
    w.from.value.copy(this.A).addScaledVector(this.fw, this.h * 0.2); w.heart.value.copy(this.D); this.snow.home.value.copy(this.d.center).setY(y);
    this.L = Math.min(4.1, Math.max(2.9, 1.55 * this.dh)); this.M.copy(this.D); this.M.y += this.L * 0.42;
    this.lotus.root.value = Math.min(0.25, Math.max(0.1, (0.28 * this.dh) / this.L));
    this.lotus.mesh.position.copy(this.D).setY(y + 0.04); this.lotus.mesh.scale.setScalar(this.L); this.lotus.mesh.rotation.y = Math.atan2(-this.fw.z, this.fw.x);
  }

  protected shoot(t: number, hit: Hit): void {
    const s = t / 1000; const still = t >= G.hushMs && t < G.closeMs;
    // time stands still twice: while it holds the open flower, and when the bud has shut
    const held = (t < G.hushMs ? t : still ? G.hushMs : t < G.budMs ? t - (G.closeMs - G.hushMs) : t < G.impactMs ? G.budMs - (G.closeMs - G.hushMs) : t - (G.closeMs - G.hushMs) - (G.impactMs - G.budMs)) / 1000;
    this.lens(t);
    this.night(t, s, held, hit);
    this.freeze(t, s, hit);
    this.flower(t, s, hit);
  }

  // ---- the night, the ice, the light ------------------------------------------------------------------------------------------------

  private night(t: number, s: number, held: number, hit: Hit): void {
    const d = this.d; const w = this.world; const red = seg(t, G.impactMs, G.impactMs + 260) * (1 - smooth(seg(t, G.burstMs + 250, 4250))) * 0.85;
    w.time.value = held * 1.6; w.level.value = env(t, 40, 320, G.homeMs + 60, G.homeMs + 470); w.sky.visible = w.ice.visible = w.level.value > 0.002;
    w.red.value = red; w.flash.value = t >= G.impactMs && t < G.impactMs + 48 ? 1 : 0;
    w.glow.value = lerp(0.75, 1.15, seg(t, G.rearMs, 1800)) * (t >= G.budMs && t < G.impactMs ? 0.55 : 1);
    w.grown.value = t < G.rearMs ? 0.16 * easeOut(seg(t, G.leadMs + 150, G.rearMs)) : lerp(0.16, 1.02, easeIn(seg(t, G.rearMs, 2450)) * 0.4 + 0.6 * seg(t, G.rearMs + 120, 2450));
    w.veins.value = easeOut(seg(t, G.impactMs - 10, G.impactMs + 620)) * 1.02; w.hot.value = env(t, G.impactMs - 5, G.impactMs, G.burstMs + 300, 4250) * (0.75 + 0.25 * Math.sin(s * 21));
    w.bloom.value = env(t, G.aboveMs, G.hushMs, G.burstMs + 100, 4100);
    const beat = t >= G.impactMs ? Math.exp(-(t - G.impactMs) / 240) : 0; const crack = t >= G.burstMs ? Math.exp(-(t - G.burstMs) / 260) : 0;
    if (hit(1700)) d.rig.shake(0.28, 380); if (hit(G.closeMs + 20)) d.rig.shake(0.2, 200); if (hit(2925)) d.rig.shake(0.5, 130); if (hit(G.impactMs)) d.rig.shake(0.6, 300); if (hit(G.burstMs)) d.rig.shake(0.85, 620);
    const sn = this.snow; sn.time.value = held; sn.level.value = env(t, 200, 900, G.homeMs, G.homeMs + 400) * 0.9; sn.mesh.visible = sn.level.value > 0.002;
    const hot = env(t, 200, 700, G.homeMs - 100, G.homeMs + 450);
    d.beacons(hot, lerp(0.35, 1.5, red), lerp(0.85, 0.1, red), lerp(1.1, 0.06, red), 1 + hot * (-0.25 - (t >= G.hushMs && t < G.closeMs ? 0.25 : 0) + beat * 1.5 + crack * 1.2));
    this.grade(env(t, 60, 420, G.homeMs - 40, G.homeMs + 520), 0.66 + beat * 0.1 + crack * 0.2 - (t >= G.budMs && t < G.impactMs ? 0.14 : 0), 0.5);
  }

  // ---- its breath, the frost --------------------------------------------------------------------------------------------------------------

  private freeze(t: number, s: number, hit: Hit): void {
    const h = this.h; const b = this.breath; b.time.value = s;
    // out of the jaws: over the lens, then up over the lake
    this.headAt(_a); if (this.joint('jaw', _b)) _a.copy(_b); _a.addScaledVector(this.fw, h * 0.13);
    b.level.value = Math.max(env(t, 1180, 1260, 1420, G.rearMs), env(t, 1680, 1760, 2010, G.aboveMs)); b.head.value = t < G.rearMs ? 1.25 : lerp(0.1, 1.25, seg(t, 1680, 1860)); b.mesh.visible = b.level.value > 0.002;
    if (b.mesh.visible) {
      if (t < G.rearMs) _b.copy(this.d.rig.cine.pos).addScaledVector(UP, -h * 0.05); else this.at(h * 1.7, h * 0.25, h * 1.35, _b);
      _b.sub(_a); const len = _b.length(); _b.divideScalar(Math.max(0.01, len)); b.mesh.position.copy(_a); b.mesh.quaternion.setFromUnitVectors(UP, _b); const wide = h * (t < G.rearMs ? 0.24 : 0.42); b.mesh.scale.set(wide, len * 1.1, wide);
    }
    if (hit(1700)) this.burst(ROAR, 'user', 900);
    const p = this.pane; p.grown.value = t < G.rearMs ? easeOut(seg(t, 1200, G.rearMs)) * 0.74 : 0.6; p.level.value = t < G.rearMs ? seg(t, 1200, 1260) : 0.75 * (1 - seg(t, G.rearMs, 1680)); p.mesh.visible = p.level.value > 0.002;
  }

  // ---- the lotus ------------------------------------------------------------------------------------------------------------------------------

  private flower(t: number, s: number, hit: Hit): void {
    const f = this.lotus; const cam = this.d.rig.camera; const L = this.L;
    f.time.value = s; f.size.value = easeOut(seg(t, G.aboveMs - 60, 2330)); f.open.value = t < G.closeMs ? smooth(seg(t, G.aboveMs + 10, G.hushMs - 10)) : 1 - smooth(seg(t, G.closeMs + 10, 2930));
    f.blood.value = seg(t, G.impactMs - 4, G.impactMs + 210); f.pulse.value = t < G.impactMs ? 0 : 0.5 + 0.5 * Math.cos((t - G.impactMs) / 42); f.burst.value = Math.max(0, t - G.burstMs) / 1000; f.level.value = 1 - seg(t, G.homeMs + 150, G.homeMs + 500);
    f.dim.value = t < G.closeMs ? 1 : lerp(1, 0.4, seg(t, G.closeMs, 2880)) + 0.25 * seg(t, G.budMs - 1, G.budMs);
    f.mesh.visible = t > G.aboveMs - 60 && f.level.value > 0.01;
    // the heart: it shines through the petals, so its light lies just before them
    const skin = (f.root.value + 0.34) * L;
    const beat = t < G.impactMs ? 0 : Math.exp(-((t - G.impactMs) % 135) / 60); const on = t >= G.impactMs ? 1 - seg(t, G.burstMs - 10, G.burstMs + 160) : 0;
    this.heart.position.copy(this.M).addScaledVector(_b.subVectors(cam.position, this.M).normalize(), skin); this.heart.quaternion.copy(cam.quaternion); this.heart.scale.setScalar(L * (0.26 + 0.26 * beat + 0.5 * pulse(t, G.burstMs - 60, G.burstMs + 160))); alphaOf(this.heart, on * (0.22 + 0.4 * beat));
    this.ring.position.copy(this.D); this.ring.position.y += 0.12; growFlat(this.ring, t, G.impactMs, G.impactMs + 300, L * 0.4, 6, 0.4);
    // a glint runs up the shut bud, in the silence
    const g = pulse(t, G.budMs + 70, G.impactMs - 20); _c.copy(this.D); _c.y += L * lerp(0.35, 0.9, seg(t, G.budMs + 70, G.impactMs - 20)); this.glint.position.copy(_c).addScaledVector(_b.subVectors(cam.position, _c).normalize(), skin * 0.92); this.glint.quaternion.copy(cam.quaternion); this.glint.scale.setScalar(L * 0.16 * (0.4 + g)); alphaOf(this.glint, g * 0.7);
    if (hit(2925)) this.burst(SHUT, 'foe', 420);
    if (hit(G.impactMs)) this.burst(HEART, 'foe', 500);
    if (hit(G.burstMs)) this.burst(BURST, 'foe', 1000);
  }

  // ---- the lens -------------------------------------------------------------------------------------------------------------------------------

  /** A place in the foe's own terms: `along` the way the user looks, `side` towards the lens' side, `up` off its feet (m). */
  private by(along: number, side: number, up: number, out: Vector3): Vector3 {
    return out.copy(this.D).addScaledVector(this.fw, along).addScaledVector(this.rt, side * this.s).setY(this.D.y + up);
  }

  private lens(t: number): void {
    this.shot(t);
    const c = this.d.rig.cine; const r = Math.hypot(c.pos.x - this.d.center.x, c.pos.z - this.d.center.z);
    c.pos.y = Math.max(c.pos.y, this.world.ice.position.y + basinClear(r));
  }

  private shot(t: number): void {
    const c = this.d.rig.cine; const h = this.h; const D = this.dist; const L = this.L;
    if (t < G.leadMs) {
      const k = smooth(seg(t, 0, G.leadMs));
      this.at(lerp(1.35, 0.98, k) * h, lerp(0.85, 0.55, k) * h, lerp(0.12, 0.24, k) * h, c.pos); this.at(0, 0, 0.56 * h, c.look); c.fov = lerp(50, 42, k);
    } else if (t < G.rearMs) {
      // the eye on the lens' side, and the jaw under it
      const k = easeOut(seg(t, G.leadMs, G.rearMs)); this.headAt(_a); if (this.joint(this.near(), _b)) _a.copy(_b); else _a.addScaledVector(this.fw, h * 0.08);
      c.pos.copy(_a).addScaledVector(this.fw, lerp(0.27, 0.4, k) * h).addScaledVector(this.rt, lerp(0.24, 0.24, k) * h * this.s); c.pos.y += lerp(0.03, -0.02, k) * h;
      c.look.copy(_a).addScaledVector(this.fw, h * 0.04); c.look.y -= h * lerp(0.0, 0.025, k); c.fov = lerp(26, 33, k); c.roll = lerp(-0.1, -0.03, k) * this.s;
    } else if (t < G.aboveMs) {
      const k = seg(t, G.rearMs, G.aboveMs); const e = smooth(k);
      this.at(lerp(0.66, 0.86, e) * h, lerp(0.34, 0.2, e) * h, lerp(0.07, 0.08, e) * h, c.pos); this.at(0, 0, lerp(0.44, 0.56, e) * h, c.look); c.fov = lerp(60, 66, k); c.roll = lerp(0.1, -0.03, e) * this.s;
    } else if (t < G.hushMs) {
      // straight down into the opening flower, turning with it
      const k = seg(t, G.aboveMs, G.hushMs); const e = smooth(k);
      c.look.copy(this.D); c.pos.copy(this.D).addScaledVector(this.fw, -0.03).setY(this.D.y + Math.min(7.3, lerp(1.35, 1.75, e) * L + 0.4)); c.fov = lerp(54, 66, e); c.roll = lerp(0.7, 0.15, easeOut(k)) * this.s;
    } else if (t < G.closeMs) {
      // over the petals: the foe in the flower, the dragon behind it
      const k = seg(t, G.hushMs, G.closeMs); const w = Math.min(4.3, 1.3 * L);
      this.by(0.6 * w, 0.66 * w, 0.66 * L, c.pos); this.by(-1.6, -0.25, 0.1 * L + 0.2 * h, c.look); c.fov = lerp(63, 61, k); c.roll = 0.02 * this.s;
    } else if (t < G.budMs) {
      // from inside, up: the petals take the sky away
      const k = seg(t, G.closeMs, G.budMs); const r = this.lotus.root.value * L * 0.72;
      this.by(-r, r * 0.8, 0.1 * L, c.pos); this.by(0.02, 0, L * 0.95, c.look); c.fov = lerp(84, 78, k); c.roll = lerp(-0.35, 0.1, k) * this.s;
    } else if (t < G.impactMs) {
      const k = seg(t, G.budMs, G.impactMs); const w = Math.min(4.6, 1.16 * L);
      this.by(-0.5 * w, lerp(0.95, 0.9, k) * w, 0.07 * L, c.pos); this.by(0, 0, 0.5 * L, c.look); c.fov = 62;
    } else if (t < G.burstMs) {
      const k = easeOut(seg(t, G.impactMs, G.burstMs)); const w = Math.min(4.3, 1.15 * L);
      this.by(lerp(-0.42, -0.5, k) * w, lerp(0.72, 0.84, k) * w, lerp(0.16, 0.2, k) * L, c.pos); this.by(0, 0, 0.38 * L, c.look); c.fov = lerp(50, 60, k); c.roll = lerp(0.07, 0.02, k) * this.s;
    } else {
      const k = easeOut(seg(t, G.burstMs, G.homeMs + 200));
      this.at(lerp(-0.62, -0.85, k) * h, lerp(0.75, 0.92, k) * h, lerp(0.3, 0.46, k) * h, c.pos); this.at(D * 0.9, -0.05 * h, lerp(0.42, 0.34, k) * h, c.look); c.fov = lerp(64, 56, k); c.roll = 0.05 * this.s * (1 - k);
    }
  }

  /** The joint of the eye that is on the lens' side. */
  private near(): string {
    if (!this.joint('eyeL', _b) || !this.joint('eyeR', _c)) return 'eyeL';
    return _b.sub(_c).dot(this.rt) * this.s > 0 ? 'eyeL' : 'eyeR';
  }

  protected override last(): void {
    const k = this.pane; if (!k.mesh.visible) return;
    const c = this.d.rig.cine; const cam = this.d.rig.camera; _m.lookAt(c.pos, c.look, UP); _q.setFromRotationMatrix(_m); if (c.roll !== 0) _q.multiply(_r.setFromAxisAngle(Z, c.roll));
    const z = 1.1; const tall = 2 * z * Math.tan((c.fov * Math.PI) / 360) * 1.08; k.mesh.quaternion.copy(_q); k.mesh.position.copy(c.pos).addScaledVector(_a.set(0, 0, -1).applyQuaternion(_q), z); k.mesh.scale.set(tall * cam.aspect, tall, 1);
  }

  protected hideAll(): void {
    for (const m of [this.world.sky, this.world.ice, this.lotus.mesh, this.snow.mesh, this.breath.mesh, this.pane.mesh]) m.visible = false;
    for (const m of [this.heart, this.glint, this.ring]) alphaOf(m, 0);
  }

  dispose(): void {
    for (const m of [this.world.sky, this.world.ice, this.lotus.mesh, this.snow.mesh, this.breath.mesh, this.pane.mesh]) { m.geometry.dispose(); (m.material as MeshBasicNodeMaterial).dispose(); }
    this.world.ferns.dispose(); this.pane.map.dispose(); this.lights.dispose();
  }
}
