/**
 * The film of Demon Lord's Descent, Astaroth's signature move (films/film.ts: the clock every film shares): a ruined cathedral at
 * midnight, and a throne.
 *
 *   0     the cut-in band. Behind it the nave rises out of the dark
 *   1100  close: it sits with its head bowed. It looks up, and its eyes light
 *   1480  from the far end of the nave, dead centre: the throne under the broken rose window. It stands, and its wings open
 *   1780  nearer: it folds itself into its wings and comes apart, black feathers and smoke
 *   2000  the same picture as before: the throne stands empty. Feathers sink. No sound
 *   2250  straight down on the foe: a clover draws itself on the floor under it, leaf by leaf; the fifth at 2490
 *   2550  from the floor, looking up: far above, against the rose, something opens its wings
 *   2700  it lets go; the lens falls with it, down the nave to the clover and the foe on it
 *   2960  from beside the foe: it comes down, both blades over its head
 *   3200  it lands (the damage frame): the picture is red, and two cuts of black light cross in it (the katana's 45 ms after)
 *   3340  from behind it, crouched on its blades with its wings wide: the window bursts and comes down in splinters
 *   4300  the lens goes home, there at 4900
 *
 * It never leaves its place along the ground: the clip lifts it under the vault and the cuts do the rest. One flash, red.
 */
import { Matrix4, Quaternion, Vector3 } from 'three/webgpu';
import type { Mesh, SkinnedMesh } from 'three/webgpu';
import type { CreatureBillboard } from '../../sprites/billboard.js';
import type { CinemaDeps, CinemaSet, Grade } from '../cinema.js';
import { PH, alphaOf, easeIn, easeOut, env, lerp, linInto, pulse, recipe, rng, seg } from '../signatureKit.js';
import type { SigUserData } from '../signatureKit.js';
import { FILM, Film, UP, smooth } from './film.js';
import type { Hit } from './film.js';
import { Dye, Mist, bodyHeight, breathe, overFloor } from './crescentKit.js';
import { Cross, Feathers, Glassfall, Hall, Marble, Shafts, Stones } from './descentKit.js';

const T = Object.freeze({
  faceMs: FILM.leadMs, lookMs: 1300, hallMs: 1480, foldMs: 1780, goneMs: 1950, emptyMs: 2000, sigilMs: 2250, leafMs: 50, fifthMs: 2490, upMs: 2550, fallMs: FILM.releaseMs, downMs: 2960,
  impactMs: FILM.impactMs, secondMs: 3245, wideMs: 3340, homeMs: FILM.homeMs,
});

const EMBERS = recipe('film_descent_embers', [
  PH({ motion: 'rise', count: 90, color: '#ff2a12', color2: '#ff8a4a', shape: 'pixel', size: 0.05, sizeEnd: 0.3, lifeMs: 900, spreadMs: 500, radius: 1.1, height: 0.1, gravity: -1.4, speed: 0.9, swirl: 1.2, intensity: 2.2 }),
], 0.1);
const LAND = recipe('film_descent_land', [
  PH({ motion: 'burst', count: 170, color: '#ff2410', color2: '#ffb08a', shape: 'streak', size: 0.12, sizeEnd: 0.05, lifeMs: 620, spreadMs: 40, speed: 9, drag: 2, gravity: 6, height: 0.3, intensity: 2.8 }),
  PH({ motion: 'rise', count: 90, color: '#ff2a14', color2: '#ff7a3a', shape: 'pixel', size: 0.06, sizeEnd: 0.3, lifeMs: 1300, spreadMs: 500, radius: 1.5, height: 0.05, gravity: -1.2, speed: 1, swirl: 1, intensity: 2 }),
], 1);

const _a = new Vector3(); const _b = new Vector3(); const _c = new Vector3(); const _d = new Vector3();
const _q = new Quaternion(); const _q2 = new Quaternion(); const _m = new Matrix4();
const SHAFTS = 6;
/** Half the nave's length (m): what stands in the zone beyond it stays outside. */
const HALF = 5.6;

export class DescentFilm extends Film {
  protected override readonly foeMs = T.sigilMs - 10;
  private readonly hall = new Hall();
  private readonly stones = new Stones();
  private readonly marble = new Marble();
  private readonly shafts = new Shafts();
  private readonly beams: readonly Mesh[];
  private readonly feathers = new Feathers();
  private readonly glassfall = new Glassfall();
  private readonly cross = new Cross();
  private readonly mist = new Mist();
  private readonly smoke: readonly Mesh[];
  private readonly eyes: readonly Mesh[];
  private readonly seeds: readonly (readonly [number, number, number, number])[];
  private readonly mine = new Dye(); private readonly its = new Dye();
  private readonly head = new Vector3(); private readonly chest = new Vector3(); private readonly windowAt = new Vector3();
  private fitted = false;
  /** the body while it is out of sight */
  private away: CreatureBillboard | null = null;
  /** its body, kept drawn while it hangs above its own bounds (they stay on the ground), and whether it was culled before */
  private held: SkinnedMesh | null = null; private culled = true;

  constructor(d: CinemaDeps, grade: Grade, set: CinemaSet) {
    super(d, grade, set, 'descent');
    this.beams = Array.from({ length: SHAFTS }, (_, i) => this.shafts.mesh(i));
    this.smoke = Array.from({ length: 7 }, (_, i) => this.mist.mesh(`descent-smoke${i}`, i * 5.1));
    this.eyes = [0, 1].map((i) => set.flares.mesh(`descent-eye${i}`));
    for (const e of this.eyes) linInto('#ff3a0c', 1.5, (e.userData as unknown as SigUserData).sigColor);
    const r = rng(0xa57a); this.seeds = Array.from({ length: 16 }, () => [r(), r(), r(), r()] as const);
    this.root.add(this.hall.mesh, this.marble.mesh, this.stones.nave, this.stones.throne, ...this.beams, this.feathers.mesh, ...this.smoke, this.glassfall.mesh, ...this.eyes, this.cross.wall, this.cross.mesh);
    this.hideAll();
  }

  protected open(): void {
    this.fitted = false;
    const y = Math.min(this.A.y, this.D.y) + 0.03; const turn = Math.atan2(-this.fw.z, this.fw.x);
    const hall = this.hall; hall.mesh.position.copy(this.d.center); hall.mesh.rotation.set(0, turn, 0); hall.mesh.scale.set(HALF, 12.6, 5.9); hall.floor.value = y;
    const nave = this.stones.nave; nave.position.copy(this.d.center).setY(y); nave.rotation.set(0, turn, 0); this.stones.floor.value = y;
    const g = this.marble.mesh; g.position.copy(this.d.center).setY(y); g.rotation.set(0, turn, 0); g.scale.set(Marble.R, 1, Marble.R);
    this.marble.me.value = _a.subVectors(this.A, this.d.center).dot(this.fw); this.marble.foe.value = this.marble.me.value + this.dist;
  }

  /** The body is measured once it is worn; until then the card's height stands in for it. */
  private fit(): void {
    const mesh = this.user.rigPlayer?.mesh;
    if (this.fitted || mesh === undefined) return;
    this.fitted = true;
    this.h = Math.max(1.1, bodyHeight(this.user, this.h)); this.dh = Math.max(0.5, bodyHeight(this.foe, this.dh)); this.onUser.height = this.h; this.onFoe.height = this.dh;
    if (this.held === null) { this.held = mesh; this.culled = mesh.frustumCulled; mesh.frustumCulled = false; }
    const q = this.stones.throne; q.position.copy(this.A).addScaledVector(this.fw, -0.06 * this.h).setY(this.stones.floor.value); q.rotation.set(0, Math.atan2(-this.fw.z, this.fw.x), 0); q.scale.setScalar(this.h);
    this.feathers.at.value.copy(this.A).setY(this.stones.floor.value); this.feathers.tall.value = this.h;
    this.marble.size.value = Math.min(2.6, Math.max(1.15, this.dh * 1.08));
  }

  protected shoot(t: number, hit: Hit): void {
    this.fit();
    this.headAt(this.head); if (!this.joint('chest', this.chest)) this.chest.copy(this.A).setY(this.A.y + this.h * 0.55);
    this.lens(t);
    // never through the end wall
    const c = this.d.rig.cine.pos; const x = _a.subVectors(c, this.d.center).dot(this.fw); const most = HALF - 0.42; if (Math.abs(x) > most) c.addScaledVector(this.fw, Math.sign(x) * most - x);
    overFloor(c, this.d.center, this.marble.mesh.position.y, 0.9);
    this.world(t, hit);
    this.body(t, hit);
    this.air(t);
  }

  // ---- the nave and its light ----------------------------------------------------------------------------------------------------------

  /** Hangs the rose `up` radians above and `aside` of the line from the lens to what it looks at, `size` = tan of half its angle; its light falls from there. */
  private hang(up: number, aside: number, size: number): void {
    const c = this.d.rig.cine; const r = this.hall;
    _a.subVectors(c.look, c.pos).normalize(); _b.crossVectors(_a, UP); if (_b.lengthSq() < 1e-4) _b.copy(this.rt); _b.normalize(); _c.crossVectors(_b, _a);
    r.rose.value.copy(_a).addScaledVector(_b, Math.tan(aside)).addScaledVector(_c, Math.tan(up)).normalize();
    r.roseR.value.crossVectors(r.rose.value, UP); if (r.roseR.value.lengthSq() < 1e-3) r.roseR.value.copy(_b); r.roseR.value.normalize();
    r.size.value = size; this.windowAt.copy(c.pos).addScaledVector(r.rose.value, 9.5); this.stones.lamp.value.copy(this.windowAt);
  }

  private world(t: number, hit: Hit): void {
    const d = this.d; const h = this.hall; const g = this.marble; const s = t / 1000;
    const here = env(t, 60, 380, T.homeMs + 40, T.homeMs + 480);
    h.level.value = g.level.value = this.stones.level.value = here; this.stones.part.value = seg(t, T.homeMs - 60, T.homeMs + 140);
    for (const m of [h.mesh, g.mesh, this.stones.nave]) m.visible = here > 0.002;
    // the throne is where the lens stands once it has come down
    this.stones.throne.visible = here > 0.002 && t < T.sigilMs;
    h.time.value = g.time.value = this.shafts.time.value = s;
    const empty = t >= T.emptyMs && t < T.sigilMs ? 1 : 0; const burst = t >= T.impactMs ? Math.exp(-(t - T.impactMs) / 520) : 0;
    h.blaze.value = (empty === 1 ? 0.8 : t >= T.sigilMs && t < T.upMs ? 0.5 : 1) * (1 + 1.1 * burst); h.broken.value = t < T.wideMs ? 0 : easeOut(seg(t, T.wideMs, T.wideMs + 260));
    this.stones.glow.value = (empty === 1 ? 0.8 : 1) * (1 + 1.2 * burst);
    g.leaves.value = t < T.sigilMs ? 0 : Math.min(4, Math.max(0, (t - T.sigilMs - 20) / T.leafMs)) + seg(t, T.fifthMs - 8, T.fifthMs + 34);
    g.heat.value = t < T.sigilMs ? 0 : (0.55 + 0.6 * pulse(t, T.fifthMs, T.fifthMs + 110) + 0.3 * seg(t, T.fallMs, T.impactMs)) * (1 - 0.85 * seg(t, T.wideMs + 300, T.homeMs));
    g.poolX.value = t < T.sigilMs ? g.me.value + 0.5 : g.foe.value; g.poolR.value = t < T.sigilMs ? this.h * 1.05 : Math.max(2, this.dh * 1.7); g.pool.value = (empty === 1 ? 0.5 : t >= T.sigilMs && t < T.fallMs ? 0.3 : 0.9) * (1 + 1.4 * burst);
    g.crack.value = t < T.impactMs ? 0 : Math.max(1.3, this.dh) * 2.1 * easeOut(seg(t, T.impactMs, T.impactMs + 260));
    for (let i = 0; i < 5; i++) if (hit(T.sigilMs + 20 + i * T.leafMs)) d.rig.shake(i === 4 ? 0.22 : 0.07, 90);
    if (hit(T.fallMs)) d.rig.shake(0.3, T.impactMs - T.fallMs);
    if (hit(T.wideMs)) d.rig.shake(0.9, 820);
    if (hit(T.lookMs)) this.burst(EMBERS, 'user', 700);
    if (hit(T.impactMs)) this.burst(LAND, 'foe', 900);

    // blades of light from the window to the floor, each to its own place
    const on = empty === 1 ? 0.5 : t >= T.sigilMs && t < T.upMs ? 0 : t >= T.upMs && t < T.fallMs ? 0.35 : t >= T.fallMs && t < T.impactMs ? 0.5 : 1 + 0.9 * burst;
    for (let i = 0; i < SHAFTS; i++) {
      const m = this.beams[i]!; const q = this.seeds[i]!; const lv = on * here * (0.1 + 0.13 * q[2]);
      (m.userData as { shaftLevel: number }).shaftLevel = lv; m.visible = lv > 0.004;
      if (!m.visible) continue;
      _d.copy(t < T.sigilMs ? this.A : this.D).addScaledVector(this.fw, (q[0] - 0.5) * 3.6).addScaledVector(this.rt, ((i + 0.5) / SHAFTS - 0.5) * 5.6); _d.y = g.mesh.position.y;
      _b.copy(this.windowAt).addScaledVector(h.roseR.value, ((i + 0.5) / SHAFTS - 0.5) * 2.4);
      _a.subVectors(_d, _b); const len = _a.length(); _a.divideScalar(len); _c.subVectors(d.rig.cine.pos, _b); _c.addScaledVector(_a, -_c.dot(_a)); if (_c.lengthSq() < 1e-4) _c.copy(this.rt); _c.normalize();
      _b.crossVectors(_c, _a); _m.makeBasis(_a, _b, _c); m.quaternion.setFromRotationMatrix(_m); m.position.copy(_d).addScaledVector(_a, -len); m.scale.set(len, 0.55 + 1.1 * q[3], 1);
    }
    const hot = env(t, 200, 600, T.homeMs - 100, T.homeMs + 450);
    d.beacons(hot, 1.5, 0.1, 0.05, 1 + hot * ((empty === 1 ? -0.7 : t >= T.upMs && t < T.impactMs ? -0.45 : -0.2) + 1.4 * burst));
    this.grade(env(t, 60, 420, T.homeMs - 40, T.homeMs + 520), (t >= T.impactMs && t < T.wideMs ? 0.6 : empty === 1 ? 0.78 : 0.82) + 0.2 * burst, 0.55);
  }

  // ---- the demon ------------------------------------------------------------------------------------------------------------------------

  private body(t: number, hit: Hit): void {
    const h = this.h; const cam = this.d.rig.camera; const bb = this.user; const ms = T.goneMs - T.foldMs - 40;
    // it comes apart from 1810, is gone from 1950, and hangs under the vault from 2550
    const gone = t < T.foldMs ? 0 : t < T.goneMs ? seg(t, T.foldMs + 30, T.foldMs + 30 + ms) : 0;
    const back = smooth(seg(t, T.homeMs - 100, T.homeMs + 500)); const aloft = t >= T.upMs && t < T.fallMs;
    this.mine.set(bb, 1, lerp(t >= T.impactMs && t < T.wideMs ? 0 : aloft ? 0.25 : 0.95, 1, back), lerp(t >= T.impactMs && t < T.wideMs ? 0 : aloft ? 3 : 1.5, 1, back), t < T.goneMs ? gone : 0);
    if (bb.hasBody) { if (hit(T.goneMs)) { bb.setShown(false); this.away = bb; } if (hit(T.upMs - 20)) { bb.setShown(true); this.away = null; } }
    if (this.foe !== null) this.its.set(this.foe, 1, lerp(t >= T.impactMs && t < T.wideMs ? 0 : t < T.wideMs ? 0.6 : 0.8, 1, back), lerp(t >= T.impactMs && t < T.wideMs ? 0 : 1, 1, back));
    for (let i = 0; i < 2; i++) {
      const m = this.eyes[i]!; const on = (t < T.lookMs - 30 ? 0 : t < T.goneMs ? 0.75 + 0.5 * pulse(t, T.lookMs - 30, T.lookMs + 170) : t < T.upMs + 60 ? 0 : t < T.impactMs ? 1 : 0) * (1 - gone);
      if (on <= 0 || !this.joint(i === 0 ? 'eyeL' : 'eyeR', m.position)) { alphaOf(m, 0); continue; }
      m.position.addScaledVector(_b.subVectors(cam.position, m.position).normalize(), 0.035 * h); m.quaternion.copy(cam.quaternion);
      m.scale.setScalar(h * (t < T.hallMs ? 0.09 : t < T.goneMs ? 0.15 : 0.2)); alphaOf(m, on * 0.38);
    }
  }

  // ---- feathers, smoke, glass -------------------------------------------------------------------------------------------------------------

  private air(t: number): void {
    const h = this.h; const f = this.feathers;
    f.age.value = Math.max(0, (t - T.foldMs - 20) / 1000); f.level.value = (t < T.foldMs ? 0 : 1) * (1 - seg(t, T.homeMs, T.homeMs + 420)); f.mesh.visible = f.level.value > 0.01;
    for (let i = 0; i < this.smoke.length; i++) {
      const m = this.smoke[i]!; const q = this.seeds[i + 6]!; const born = T.foldMs + 20 + i * 18; const age = seg(t, born, born + 420);
      if (t < born || age >= 1 || t >= T.emptyMs) { breathe(m, 0, 1); continue; }
      m.position.copy(this.A).addScaledVector(this.rt, (q[0] - 0.5) * h * (0.4 + 0.9 * easeOut(age))).addScaledVector(this.fw, (q[1] - 0.3) * h * 0.4); m.position.y += h * (0.1 + 0.75 * q[2] + 0.5 * easeOut(age) * q[3]);
      m.quaternion.copy(this.d.rig.camera.quaternion); m.scale.setScalar(h * lerp(0.16, 0.6, easeOut(age))); breathe(m, 1, age);
    }
    const g = this.glassfall; g.age.value = (t - T.wideMs) / 1000; g.mesh.visible = t >= T.wideMs && t < T.homeMs + 400;
    if (g.mesh.visible) { g.at.value.copy(this.D).setY(this.marble.mesh.position.y); g.way.value.copy(this.hall.rose.value).setY(0).normalize(); g.high.value = 6.2; }
  }

  // ---- the lens ---------------------------------------------------------------------------------------------------------------------------

  private lens(t: number): void {
    const c = this.d.rig.cine; const h = this.h; const L = this.dist;
    if (t < T.faceMs) {
      const k = seg(t, 0, T.faceMs);
      this.at(lerp(1.5, 1.3, k) * h, lerp(0.8, 0.5, k) * h, 0.34 * h, c.pos); this.at(0, 0, 0.55 * h, c.look); c.fov = 46; this.hang(0.3, -0.2, 0.3);
    } else if (t < T.hallMs) {
      // its face, from below
      const k = easeOut(seg(t, T.faceMs, T.hallMs)); const lift = smooth(seg(t, T.lookMs - 60, T.lookMs + 130));
      c.pos.copy(this.head).addScaledVector(this.fw, lerp(0.74, 0.62, k) * h).addScaledVector(this.rt, lerp(0.3, 0.2, k) * h * this.s); c.pos.y = this.A.y + lerp(0.38, 0.44, k) * h;
      c.look.copy(this.head).addScaledVector(this.fw, 0.1 * h); c.look.y += lerp(-0.02, 0.06, lift) * h; c.fov = lerp(38, 33, k); c.roll = 0.05 * this.s * (1 - k); this.hang(0.26, 0.42 * this.s, 0.3);
    } else if (t < T.foldMs || (t >= T.emptyMs && t < T.sigilMs)) {
      // dead centre: the nave, the throne, the rose over it. The second time nobody sits there
      const k = t < T.foldMs ? seg(t, T.hallMs, T.foldMs) * 0.5 : 0.5 + 0.5 * seg(t, T.emptyMs, T.sigilMs);
      this.at(lerp(5.6, 5.2, k), 0, 0.72, c.pos); this.at(0, 0, lerp(2.15, 2.2, k), c.look); c.fov = 62; this.hang(0.4, 0, 0.42);
    } else if (t < T.emptyMs) {
      const k = seg(t, T.foldMs, T.emptyMs);
      this.at(lerp(1.25, 1.1, k) * h, lerp(0.5, 0.58, k) * h, 0.3 * h, c.pos); this.at(0, 0, 0.5 * h, c.look); c.fov = lerp(54, 50, k); c.roll = 0.05 * this.s * k; this.hang(0.42, 0.12 * this.s, 0.4);
    } else if (t < T.upMs) {
      // straight down on it
      const k = easeOut(seg(t, T.sigilMs, T.upMs)); const r = this.marble.size.value;
      this.at(L - 0.22 * r, 0.1 * r, this.dh * 0.6 + lerp(2.75, 2.45, k) * r, c.pos); this.at(L, 0, 0.1, c.look); c.fov = 54; c.roll = lerp(0.24, 0.05, k) * this.s; this.hang(0, 1.3, 0.3);
    } else if (t < T.fallMs) {
      // from the clover, up: the vault, the rose, and somebody in it
      const k = seg(t, T.upMs, T.fallMs);
      this.at(Math.min(L - 0.5, 0.95 * h), 0.24 * h, 0.12, c.pos); c.look.copy(this.chest); c.look.y += 0.1 * h; c.fov = lerp(58, 52, k); c.roll = lerp(0.14, 0.05, k) * this.s; this.hang(0, 0, 0.56);
    } else if (t < T.downMs) {
      // falling with it: over its back, down at the foe
      const k = seg(t, T.fallMs, T.downMs);
      c.pos.copy(this.chest).addScaledVector(this.fw, -lerp(0.34, 0.62, k) * h).addScaledVector(this.rt, lerp(0.5, 0.34, k) * h * this.s); c.pos.y += lerp(0.42, 0.66, k) * h;
      c.look.copy(this.D); c.look.y += lerp(1.9, 0.6, k); c.look.addScaledVector(this.fw, -0.6 * (1 - k)); c.fov = lerp(64, 78, k); c.roll = lerp(-0.16, 0.08, k) * this.s; this.hang(0.9, 0.2, 0.3);
    } else if (t < T.impactMs) {
      // from the floor beside the foe
      const k = seg(t, T.downMs, T.impactMs); const w = Math.max(0.8, this.dh); const tall = Math.min(1, Math.max(0, (this.dh - 1) / 1.1));   // a tall foe stands to one side of it
      this.at(L + lerp(1.05 * w, 1.35, tall), lerp(0.72 * w, 2.0, tall), lerp(0.14 * w, 0.3, tall), c.pos); _a.copy(this.chest); this.at(L * 0.5, 0, 0.5 * h, c.look); c.look.lerp(_a, lerp(0.85, 0.35, smooth(k))); c.fov = lerp(64, 60, k); c.roll = lerp(0.1, -0.06, k) * this.s; this.hang(0.2, 0.1, 0.5);
    } else if (t < T.wideMs) {
      // the two of them from the side, black on the red
      const w = Math.max(1.9, L * 0.62);
      c.pos.copy(this.mid).addScaledVector(this.fw, 0.3).addScaledVector(this.rt, Math.min(3.9, 1.55 * w) * this.s); c.pos.y = this.mid.y + 0.35; c.look.copy(this.mid).addScaledVector(this.fw, 0.35); c.look.y += 1.05; c.fov = 64; c.roll = -0.08 * this.s; this.hang(0.2, 0.1, 0.5);
    } else {
      // behind it: what it did
      const k = seg(t, T.wideMs, T.homeMs + 300); const kick = easeOut(seg(t, T.wideMs, T.wideMs + 320));
      this.at(lerp(-0.6, -0.92, kick) * h - 0.08 * k * h, lerp(0.84, 0.98, kick) * h, lerp(0.42, 0.52, k) * h, c.pos); this.at(L * 0.72, 0, lerp(0.66, 0.56, k) * h, c.look); c.fov = lerp(50, 60, kick) - 3 * k; c.roll = 0.05 * this.s * Math.sin(kick * Math.PI); this.hang(0.3, 0.07 * this.s, 0.34);
    }
  }

  /** The two cuts, placed from this frame's own shot on the foe. */
  protected override last(t: number): void {
    const k = this.cross; const c = this.d.rig.cine; const cam = this.d.rig.camera;
    k.mesh.visible = t >= T.impactMs && t < T.homeMs - 100; const card = t < T.wideMs; k.wall.visible = k.mesh.visible && card;
    if (!k.mesh.visible) return;
    k.one.value = seg(t, T.impactMs - 20, T.impactMs + 24); k.two.value = seg(t, T.secondMs, T.secondMs + 40); k.fade.value = card ? 0 : easeIn(seg(t, T.wideMs + 150, T.homeMs - 100)); k.flip.value = this.s;
    _m.lookAt(c.pos, c.look, UP); _q.setFromRotationMatrix(_m); if (c.roll !== 0) _q.multiply(_q2.setFromAxisAngle(_a.set(0, 0, 1), c.roll));
    const z = 0.6; const tall = 2 * z * Math.tan((c.fov * Math.PI) / 360) * 1.08; k.aspect.value = cam.aspect;
    k.mesh.quaternion.copy(_q); k.mesh.position.copy(c.pos).addScaledVector(_a.set(0, 0, -1).applyQuaternion(_q), z); k.mesh.scale.set(tall * cam.aspect, tall, 1);
    _b.copy(this.D); _b.y += card ? this.dh * 0.5 : Math.max(0.9, this.dh * 0.6); _b.sub(c.pos);
    if (card) { const far = 11; k.wall.quaternion.copy(_q); k.wall.position.copy(c.pos).addScaledVector(_a.set(0, 0, -1).applyQuaternion(_q), far); k.wall.scale.set((tall * cam.aspect * far) / z, (tall * far) / z, 1); }
    _b.applyQuaternion(_q.invert()); const far = Math.max(0.2, -_b.z); const f = z / far;
    k.fx.value = (_b.x * f) / tall; k.fy.value = (_b.y * f) / tall; k.thick.value = card ? 1 : 1.9; k.long.value = card ? 1.35 : (Math.max(2.1, this.dh * 1.6) * f) / tall;
  }

  protected hideAll(): void {
    for (const m of [this.hall.mesh, this.stones.nave, this.stones.throne, this.marble.mesh, ...this.beams, this.feathers.mesh, ...this.smoke, this.glassfall.mesh, this.cross.mesh, this.cross.wall]) m.visible = false;
    for (const e of this.eyes) alphaOf(e, 0);
    this.mine.release(); this.its.release();
    if (this.held !== null) { this.held.frustumCulled = this.culled; this.held = null; }
  }

  override end(): void {
    super.end();
    // cut short while it was out of sight
    if (this.away !== null) { if (!this.away.isDisposed) this.away.setShown(true); this.away = null; }
  }

  dispose(): void {
    for (const m of [this.hall.mesh, this.marble.mesh, this.feathers.mesh, this.glassfall.mesh, this.cross.mesh]) { m.geometry.dispose(); (m.material as { dispose(): void }).dispose(); }
    this.stones.dispose(); this.shafts.dispose(); this.mist.dispose();
  }
}
