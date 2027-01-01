/**
 * The film of Sparking Grace, Voltaura's signature move (films/film.ts: the clock every film shares).
 *
 * The idea: a ballet, and nothing but the ballet. An empty black stage, one lamp, a curtain of golden aurora, and a floor of black
 * glass in which a second dancer does everything upside down.
 *
 *   0     the cut-in band. Behind it: the dark, and one lamp that finds a small figure on its own picture
 *   1100  the bowed head, close; the eyes open
 *   1420  at the floor: a foot comes down on its point, and a ring runs out over the glass; the other foot (1440, 1640)
 *   1760  the pirouette, the lens going round against it; two ribbons of lightning climb
 *   2020  from straight above: the turns draw circles on the floor
 *   2270  the leap, from the glass, the curtain behind it
 *   2550  it hangs in the air. The dancer and the dancer in the floor, and the foe; no sound
 *   2700  the hand opens: from behind it, the ribbon crosses
 *   2920  with the ribbon's end, low over the glass
 *   3130  before the foe: the rose opens behind it like a window
 *   3200  (the damage frame) the foe a dark shape in the heart of the rose
 *   3290  over the rose: petal after petal round the foe
 *   3760  it goes to gold leaf; before it, in its lamp, the dancer bows
 *   4300  the lens goes home, there at 4900
 */
import { Vector3 } from 'three/webgpu';
import type { Mesh , Vector4 } from 'three/webgpu';
import type { CinemaDeps, CinemaSet, Grade } from '../cinema.js';
import type { CreatureBillboard } from '../../sprites/billboard.js';
import { PH, alphaOf, easeOut, env, lerp, pulse, recipe, rng, seg } from '../signatureKit.js';
import type { SigUserData } from '../signatureKit.js';
import { Bolt } from '../signatures/parts.js';
import { FILM, Film, UP, smooth } from './film.js';
import type { Hit } from './film.js';
import { BlackGlass, Curtain, GoldLeaf, House, RINGS, Ribbons, Rose, Shaft } from './graceKit.js';
import { Mirror, Shade } from './skinKit.js';

const V = Object.freeze({
  leadMs: FILM.leadMs, feetMs: 1420, turnMs: 1760, aboveMs: 2020, leapMs: 2270, hushMs: 2550, castMs: FILM.releaseMs, flyMs: 2920, windowMs: 3130, impactMs: FILM.impactMs, roseMs: 3290, leafMs: 3760, homeMs: FILM.homeMs,
});
/** What rings on the glass: when, and under which foot (the clip `signature` in rigs/voltaura.mjs holds the same beats). */
const STEPS: readonly (readonly [number, 'footL' | 'footR' | 'foe'])[] = [[1440, 'footL'], [1640, 'footR'], [1800, 'footL'], [1950, 'footL'], [2100, 'footL'], [2290, 'footR'], [2345, 'footL'], [3130, 'footL'], [3200, 'foe'], [3420, 'foe'], [3770, 'foe']];

const SPARK = recipe('film_grace_spark', [PH({ motion: 'burst', count: 26, color: '#ffd23a', color2: '#fff3b0', shape: 'star', size: 0.05, sizeEnd: 0.2, lifeMs: 420, spreadMs: 30, speed: 1.9, drag: 2.4, gravity: 2, radius: 0.06, intensity: 2.6 })], 0.1);
const TWIRL = recipe('film_grace_twirl', [PH({ motion: 'orbit', count: 90, color: '#ffd23a', color2: '#ff8ad8', shape: 'star', swirl: 6, radius: 0.9, speed: 1.4, drag: 0.001, lifeMs: 620, spreadMs: 420, height: 0.35, size: 0.06, sizeEnd: 0.2, intensity: 2.2 })], 0.2);
const HIT = { ...recipe('film_grace_hit', [
  PH({ motion: 'burst', count: 190, color: '#ffd23a', color2: '#fff6d8', shape: 'streak', size: 0.12, sizeEnd: 0.05, lifeMs: 720, spreadMs: 50, speed: 9, drag: 1.9, gravity: 3, height: 0.5, intensity: 3 }),
  PH({ motion: 'burst', count: 90, color: '#ff8ad8', color2: '#fff3b0', shape: 'star', size: 0.11, sizeEnd: 0.1, lifeMs: 1000, spreadMs: 120, speed: 4.4, drag: 2, gravity: 1.4, height: 0.5, intensity: 2.4 }),
], 1), chroma: { amount: 0.016, ms: 240 } };
const FALL = recipe('film_grace_fall', [PH({ motion: 'rise', count: 120, color: '#ffc85a', color2: '#ffffff', shape: 'star', size: 0.05, sizeEnd: 0.4, lifeMs: 1100, spreadMs: 500, radius: 1.8, height: 0.3, gravity: 0.9, speed: 1.2, swirl: 0.6, intensity: 2 })], 0.4);

const _a = new Vector3(); const _b = new Vector3(); const _c = new Vector3(); const _d = new Vector3();

export class SparkingGraceFilm extends Film {
  private readonly house = new House(); private readonly curtain = new Curtain(this.house); private readonly glass = new BlackGlass(this.house); private readonly shaft = new Shaft(); private readonly ribbons = new Ribbons(this.house); private readonly rose = new Rose(this.house); private readonly leaf = new GoldLeaf(this.house);
  private readonly mirror = new Mirror('grace-mirror'); private readonly mirror2 = new Mirror('grace-mirror-foe'); private readonly shade = new Shade('grace-shade'); private readonly flare: Mesh; private readonly heart: Mesh; private readonly bolts: readonly Bolt[];
  private readonly steps = STEPS.map(() => new Vector3()); private readonly head = new Vector3(); private readonly chest = new Vector3(); private readonly hand = new Vector3(); private readonly seeds: readonly number[]; private hidden: CreatureBillboard | null = null;

  constructor(d: CinemaDeps, grade: Grade, set: CinemaSet) {
    super(d, grade, set, 'grace');
    this.flare = set.flares.mesh('grace-flare'); this.heart = set.flares.mesh('grace-heart'); (this.flare.userData as unknown as SigUserData).sigColor.set(2.6, 1.5, 0.35); (this.heart.userData as unknown as SigUserData).sigColor.set(2.6, 1.3, 0.7);
    this.bolts = Array.from({ length: 5 }, (_, i) => new Bolt(d.kit, `ewa:cinema:grace-bolt${i}`, i % 2 === 0 ? '#ffe08a' : '#ff9ad8', 3, 6)); const r = rng(0x67a3); this.seeds = Array.from({ length: 10 }, () => r());
    this.root.add(this.curtain.mesh, this.glass.mesh, this.mirror.mesh, this.mirror2.mesh, this.shaft.mesh, this.ribbons.mesh, this.rose.mesh, this.leaf.mesh, this.flare, this.heart, ...this.bolts.flatMap((b) => b.segs), this.shade.mesh);
    this.hideAll();
  }

  protected open(): void {
    const floor = Math.min(this.A.y, this.D.y) + 0.03; const c = this.d.center; const s = this.house; const g = this.glass;
    this.curtain.mesh.position.copy(c); this.curtain.mesh.scale.setScalar(FILM.skyM); g.mesh.position.copy(c).setY(floor); g.mesh.scale.set(BlackGlass.HALF, 1, BlackGlass.HALF); g.mid.value.copy(c).setY(floor); s.floor.value = floor; this.mirror.floor.value = floor; this.mirror2.floor.value = floor;
    for (const [i, [, who]] of STEPS.entries()) this.steps[i]!.copy(who === 'foe' ? this.D : this.A);
    const R = this.ribbons; R.feet.value.copy(this.A).setY(floor); R.foe.value.copy(this.D).setY(floor); R.way.value.copy(this.fw); R.tall.value = this.h; R.foeTall.value = this.dh; g.rose.value.copy(this.D).setY(floor);
  }

  protected shoot(t: number, hit: Hit): void {
    const flow = (t < V.hushMs ? t : t < V.castMs ? V.hushMs + (t - V.hushMs) * 0.08 : t - 138) / 1000;
    this.headAt(this.head); if (!this.joint('chest', this.chest)) this.chest.copy(this.A).setY(this.A.y + 0.5 * this.h); if (!this.joint('orb', this.hand)) this.at(0.25 * this.h, 0.2 * this.h * this.s, 0.7 * this.h, this.hand);
    // it stands between the lens and the window: for that shot it is not there
    const off = t >= V.windowMs && t < V.roseMs; if (off !== (this.hidden !== null)) { if (off) { this.hidden = this.user; this.user.setShown(false); } else { this.hidden?.setShown(true); this.hidden = null; } }
    this.stage(t, flow, hit); this.dance(t, flow, hit); this.flower(t, flow, hit); this.lens(t);
  }

  // ---- the stage ------------------------------------------------------------------------------------------------------------------

  private stage(t: number, flow: number, hit: Hit): void {
    const d = this.d; const s = this.house; const g = this.glass; const h = this.h;
    s.time.value = flow; s.level.value = env(t, 40, 330, V.homeMs + 60, V.homeMs + 480); this.curtain.mesh.visible = g.mesh.visible = s.level.value > 0.002;
    const since = t - V.impactMs; const blow = since >= 0 ? Math.exp(-since / 420) : 0; const still = env(t, V.hushMs - 40, V.hushMs + 20, V.castMs - 20, V.castMs + 30);
    // the lamp is struck, the curtain only breathes; it lights up with the dance, sinks for the held breath and blazes with the rose
    const lamp = env(t, 290, 340, V.castMs + 60, V.castMs + 240) * (0.92 + 0.08 * Math.sin(t * 0.09)) + env(t, V.leafMs - 30, V.leafMs + 40, V.homeMs + 60, V.homeMs + 480) * 0.85;
    s.curtain.value = (0.16 + 0.34 * smooth(seg(t, V.feetMs, V.turnMs)) + 0.5 * smooth(seg(t, V.aboveMs, V.leapMs + 120))) * (1 - 0.2 * still) * (1 - 0.3 * seg(t, V.leafMs, V.homeMs)); s.blaze.value = 0.25 * env(t, V.castMs, V.castMs + 120, V.windowMs, V.impactMs) + blow * 0.75 + 0.22 * env(t, V.leafMs, V.leafMs + 90, V.homeMs, V.homeMs + 400); s.stir.value = 0.4 + 1.6 * blow;
    this.mirror.time.value = flow;
    for (let i = 0; i < RINGS; i++) (g.rings[i]!.value as Vector4).w = 0;
    let newest = -1;
    for (let i = 0; i < STEPS.length; i++) {
      const [ms, who] = STEPS[i]!; if (hit(ms)) { if (who !== 'foe') { if (this.joint(who, _a)) this.steps[i]!.copy(_a); this.burst(SPARK, _b.copy(this.steps[i]!).setY(s.floor.value + 0.04), 420); } d.rig.shake(who === 'foe' ? 0 : 0.04, 60); }
      const age = (t - ms) / 1000; if (age < 0 || age > 1.7) continue; newest = i; const v = g.rings[i % RINGS]!.value as Vector4; const p = this.steps[i]!; v.set(p.x, p.z, age * (who === 'foe' ? 3.4 : 2.1), Math.exp(-age / (who === 'foe' ? 0.6 : 0.5)) * (who === 'foe' ? 1.5 : 1));
    }
    const m = this.mirror; if (newest >= 0) { const v = g.rings[newest % RINGS]!.value as Vector4; m.ringAt.value.set(v.x, s.floor.value, v.y); m.ringR.value = v.z; m.ring.value = v.w * 0.35; } else m.ring.value = 0;
    m.tremble.value = 0.006; m.clear.value = h * 2.1; m.light.value.set(0.62, 0.5, 0.42).multiplyScalar(0.6 + 1.3 * Math.min(1, lamp)); m.edge.value.set(1.1, 0.55, 0.3).multiplyScalar(0.3 + 0.9 * s.curtain.value); m.from.value.copy(this.A).setY(s.floor.value + 7); m.follow(this.hidden === null ? this.user : null, s.level.value);
    const w = this.mirror2; w.time.value = flow; w.tremble.value = 0.006; w.clear.value = Math.max(1.6, this.dh); w.light.value.copy(m.light.value).multiplyScalar(1.1); w.edge.value.copy(m.edge.value); w.from.value.copy(this.D).setY(s.floor.value + 7); w.ringAt.value.copy(m.ringAt.value); w.ringR.value = m.ringR.value; w.ring.value = m.ring.value; w.follow(this.foe, t > V.hushMs && t < V.windowMs || t > V.leafMs ? s.level.value : 0);
    const after = t > V.castMs + 240 && t < V.leafMs - 40; g.lamp.value = lamp; g.wide.value = h * 0.78; g.pool.value.copy(after ? this.D : this.A); g.bloom.value = env(t, V.windowMs, V.impactMs, V.leafMs + 100, V.leafMs + 700) * (0.9 + blow);
    const S = this.shaft; S.time.value = flow; S.level.value = lamp * (t < V.leadMs ? 1 : t >= V.aboveMs && t < V.leapMs ? 0.08 : 0.8); S.mesh.visible = S.level.value > 0.004; S.mesh.position.copy(this.A).setY(s.floor.value); S.mesh.scale.set(h * 0.8, 7.2, h * 0.8);
    if (hit(V.turnMs + 40)) this.burst(TWIRL, 'user', 700);
    if (hit(V.castMs)) d.rig.shake(0.25, 200);
    if (hit(V.roseMs)) d.rig.shake(0.4, 400);
    const hot = env(t, 200, 700, V.homeMs - 100, V.homeMs + 450); d.beacons(hot, 1.4, 0.75, 0.35, lerp(1, 0.12 + 0.5 * s.curtain.value + blow * 0.9, hot));
    const dark = env(t, 60, 420, V.homeMs - 60, V.homeMs + 520); this.grade(dark, lerp(0.2, 0.5, seg(t, 290, 360)) * (1 - 0.18 * still) + blow * 0.14, 0.62);
  }

  // ---- the dance ------------------------------------------------------------------------------------------------------------------

  private dance(t: number, flow: number, hit: Hit): void {
    const h = this.h; const cam = this.d.rig.camera; const R = this.ribbons; const leap = smooth(seg(t, V.leapMs + 10, V.leapMs + 170)); const thrown = t >= V.castMs;
    R.time.value = flow; R.hand.value.copy(this.hand); R.turn.value = 1.5 * Math.PI * 2 * smooth(seg(t, V.turnMs, V.leapMs)); R.stream.value = leap; R.across.value = thrown ? 1 : 0;
    R.head.value = thrown ? 1.05 * lerp(seg(t, V.castMs + 10, V.impactMs - 20), easeOut(seg(t, V.castMs + 10, V.impactMs - 20)), 0.35) : 1.05 * easeOut(seg(t, V.turnMs - 30, V.aboveMs + 120)); R.tail.value = thrown ? 0.62 * seg(t, V.flyMs + 60, V.impactMs + 120) - 0.06 : -0.06;
    R.level.value = thrown ? env(t, V.castMs, V.castMs + 10, V.roseMs + 20, V.roseMs + 220) : env(t, V.turnMs - 30, V.turnMs + 60, V.castMs + 200, V.castMs + 300); R.mesh.visible = R.level.value > 0.003;
    // the light it carries: a spark at every step, held high in the leap, given away with the ribbon
    const held = env(t, 340, 700, V.castMs + 20, V.castMs + 140); const high = env(t, V.leapMs + 60, V.hushMs, V.castMs, V.castMs + 90); const give = pulse(t, V.castMs - 30, V.castMs + 190);
    this.flare.position.copy(this.hand).addScaledVector(_a.subVectors(cam.position, this.hand).normalize(), h * 0.09); this.flare.quaternion.copy(cam.quaternion); this.flare.scale.setScalar(h * (0.2 + 0.28 * high + 0.2 * give)); alphaOf(this.flare, Math.max(held * (t > V.leadMs && t < V.feetMs ? 0.08 : 0.25), high * 0.75, give * 0.7));
    // little lightning off the light in its hand
    const beat = Math.floor(t / 50); _c.setFromMatrixColumn(cam.matrixWorld, 0); _d.setFromMatrixColumn(cam.matrixWorld, 1);
    for (let i = 0; i < 2; i++) { const a = beat * 2.4 + i * 3.1; _b.copy(this.hand).addScaledVector(_c, Math.cos(a) * h * 0.24).addScaledVector(_d, Math.sin(a) * h * 0.24); const on = (beat + i) % 3 !== 0 ? env(t, V.turnMs, V.turnMs + 80, V.castMs + 20, V.castMs + 90) : 0; this.bolts[i]!.set(this.hand, _b, _c, _d, beat * 0.31 + i, 0.05 * h, 0.0045 * h, on * 0.9); }
    if (hit(V.leapMs + 90)) this.burst(SPARK, _b.copy(this.A).setY(this.house.floor.value + 0.05), 420);
  }

  // ---- the rose -------------------------------------------------------------------------------------------------------------------

  private flower(t: number, flow: number, hit: Hit): void {
    const e = this.dh; const r = this.rose; const cam = this.d.rig.camera; const floor = this.house.floor.value; const since = t - V.impactMs; const window = t < V.roseMs;
    r.time.value = flow; r.level.value = t > V.windowMs - 10 && t < V.leafMs + 420 ? 1 : 0; r.mesh.visible = r.level.value > 0; r.gone.value = seg(t, V.leafMs - 50, V.leafMs + 330); r.heart.value = window ? 1.1 : lerp(1.5, 0.5, seg(t, V.roseMs, V.leafMs)) + 1.4 * pulse(t, V.leafMs - 120, V.leafMs + 160);
    if (window) {
      // a window behind the foe, its face to the lens
      r.axis.value.copy(this.fw).multiplyScalar(-1).addScaledVector(UP, 0.1).normalize(); r.at.value.copy(this.D).addScaledVector(this.fw, 0.42 * e).setY(floor + Math.max(0.55 * e, 0.62)); r.size.value = 0.72 * e + 0.85; r.open.value = lerp(0.12, 0.84, easeOut(seg(t, V.windowMs, V.impactMs + 10))) + 0.05 * seg(t, V.impactMs, V.roseMs);
    } else {
      r.axis.value.copy(UP); r.at.value.copy(this.D).setY(floor + 0.06); r.size.value = 0.6 * e + 0.75; r.open.value = lerp(0.16, 1, smooth(seg(t, V.roseMs - 30, V.leafMs - 80)));
    }
    r.x.value.crossVectors(r.axis.value, _a.copy(this.fw).addScaledVector(this.rt, 0.3)).normalize(); r.y.value.crossVectors(r.axis.value, r.x.value);
    const heart = window ? env(t, V.windowMs, V.impactMs - 20, V.roseMs, V.roseMs + 1) : 0.5 * env(t, V.roseMs, V.roseMs + 1, V.roseMs + 150, V.leafMs - 100) + pulse(t, V.leafMs - 130, V.leafMs + 190);
    this.heart.position.copy(r.at.value); if (!window) this.heart.position.y += 0.4 * r.size.value; this.heart.quaternion.copy(cam.quaternion); this.heart.scale.setScalar(r.size.value * (window ? 1.15 * Math.min(1, 0.35 + 0.3 * e) : 0.9)); alphaOf(this.heart, heart * 0.85);
    const beat = Math.floor(t / 55); _c.setFromMatrixColumn(cam.matrixWorld, 0); _d.setFromMatrixColumn(cam.matrixWorld, 1);
    for (let i = 2; i < this.bolts.length; i++) {
      const a = this.seeds[i]! * 6.28 + beat * 1.9; const on = (beat + i) % 2 === 0 ? env(t, V.windowMs + 30, V.impactMs - 30, V.leafMs - 60, V.leafMs + 60) : 0; const k = r.size.value * (0.5 + 0.5 * this.seeds[i + 4]!);
      _a.copy(r.at.value).addScaledVector(r.axis.value, 0.25 * r.size.value); _b.copy(_a).addScaledVector(r.x.value, Math.cos(a) * k * 1.15).addScaledVector(r.y.value, Math.sin(a) * k * 1.15).addScaledVector(r.axis.value, 0.25 * k); this.bolts[i]!.set(_a, _b, _c, _d, beat * 0.37 + i, 0.14 * k, 0.008, on * 0.8);
    }
    const L = this.leaf; L.time.value = Math.max(0, (t - V.leafMs + 20) / 1000) * 1.15; L.level.value = t > V.leafMs - 20 ? env(t, V.leafMs - 20, V.leafMs + 20, V.homeMs + 120, V.homeMs + 520) : 0; L.mesh.visible = L.level.value > 0.003; L.at.value.copy(this.D).setY(floor + 0.5 * e); L.size.value = 1.25 + 0.5 * e; L.lamp.value.copy(this.A).setY(floor + 7);
    if (hit(V.roseMs - 20)) this.burst(HIT, 'foe', 900);   // not in the frame the blow is held on
    if (hit(V.leafMs)) { this.burst(FALL, 'foe', 1100); this.d.rig.shake(0.3, 260); }
    // the frame of the blow: the foe dark before the window
    const s = this.shade; const on = since >= -10 && window; s.time.value = t / 1000; s.eaten.value = lerp(0.12, 0.34, seg(since, 0, 90)); s.size.value = e; s.middle.value.copy(this.D).setY(this.D.y + 0.5 * e); s.from.value.copy(r.at.value).addScaledVector(UP, e); s.dark.value.set(0.03, 0.004, 0.018); s.burn.value.set(3, 1.5, 0.45); s.follow(this.foe, on ? 1 : 0);
  }

  // ---- the lens -------------------------------------------------------------------------------------------------------------------

  private lens(t: number): void {
    const c = this.d.rig.cine; const h = this.h; const L = this.dist; const e = this.dh; const floor = this.house.floor.value;
    if (t < V.leadMs) {
      // high and far, coming down
      const k = smooth(seg(t, 0, V.leadMs)); this.at(lerp(2.7, 2.2, k) * h, lerp(1.25, 0.8, k) * h, lerp(1.5, 0.5, k) * h, c.pos); this.at(0, -0.08 * h, lerp(0.3, 0.4, k) * h, c.look); c.fov = lerp(50, 44, k);
    } else if (t < V.feetMs) {
      const k = easeOut(seg(t, V.leadMs, V.feetMs)); c.look.copy(this.head).addScaledVector(this.fw, 0.06 * h); c.look.y += 0.03 * h;
      c.pos.copy(c.look).addScaledVector(this.fw, lerp(0.5, 0.42, k) * h).addScaledVector(this.rt, lerp(-0.42, -0.3, k) * h); c.pos.y += lerp(-0.12, -0.04, k) * h; c.fov = lerp(38, 33, k); c.roll = lerp(-0.1, -0.02, k) * this.s;
    } else if (t < V.turnMs) {
      // at the floor, by its feet
      const k = smooth(seg(t, V.feetMs, V.turnMs)); this.at(lerp(0.78, 0.66, k) * h, lerp(0.5, 0.62, k) * h, 0.085 * h + 0.04, c.pos); this.at(0.02 * h, 0, 0.1 * h, c.look); c.fov = lerp(40, 46, k); c.roll = 0.03 * this.s;
    } else if (t < V.aboveMs) {
      // round it, against its turning
      const k = seg(t, V.turnMs, V.aboveMs); const a = lerp(0.35, 1.25, smooth(k)) * this.s; const r = lerp(1.45, 1.7, k) * h; this.at(Math.cos(a) * r, Math.sin(a) * r * this.s, lerp(0.2, 0.36, k) * h, c.pos); this.at(0, 0, lerp(0.46, 0.56, k) * h, c.look); c.fov = lerp(54, 60, k); c.roll = lerp(0.08, -0.03, k) * this.s;
    } else if (t < V.leapMs) {
      // straight down on it
      const k = seg(t, V.aboveMs, V.leapMs); this.at(0.02, 0, h * lerp(2.35, 2.05, k), c.pos); c.look.copy(this.A).addScaledVector(this.fw, 0.1); c.look.y += 0.3 * h; c.fov = lerp(50, 44, k); c.roll = lerp(-0.5, 0.35, smooth(k)) * this.s;
    } else if (t < V.hushMs) {
      // from the glass, up with it
      const k = seg(t, V.leapMs, V.hushMs); this.at(lerp(0.5, 0.3, k) * h, lerp(1.1, 1.3, easeOut(k)) * h, 0.12 * h, c.pos); c.look.copy(this.chest).addScaledVector(this.fw, 0.06 * h); c.look.y += lerp(0.02, -0.02, k) * h; c.fov = lerp(54, 60, k); c.roll = -0.05 * this.s * (1 - k);
    } else if (t < V.castMs) {
      // the two of them, the two in the floor
      const k = seg(t, V.hushMs, V.castMs); const wide = Math.min(6.9, Math.max(5.5, L * 1.1)); c.pos.copy(this.mid).addScaledVector(this.rt, wide * this.s).addScaledVector(this.fw, -0.5); c.pos.y = floor + 0.42; c.look.copy(this.mid).addScaledVector(this.fw, -0.42); c.look.y = floor + 0.44; c.fov = lerp(60, 58.5, k);
    } else if (t < V.flyMs) {
      // behind the dancer, in the air with it
      const k = easeOut(seg(t, V.castMs, V.flyMs)); c.pos.copy(this.chest).addScaledVector(this.fw, lerp(-0.95, -1.15, k) * h).addScaledVector(this.rt, lerp(0.62, 0.78, k) * h * this.s); c.pos.y += lerp(0.06, 0.26, k) * h; this.at(L * 0.72, 0, 0.34 * h, c.look); c.fov = lerp(62, 56, k); c.roll = 0.07 * this.s * (1 - k);
    } else if (t < V.windowMs) {
      // low over the glass, beside the ribbon
      const k = seg(t, V.flyMs, V.windowMs); const x = lerp(0.5, 0.86, k) * L; this.at(x - 1.9, lerp(2.5, 2.9, k), lerp(0.32, 0.4, k), c.pos); this.at(x + 0.9, -0.1, lerp(0.5, 0.45, k) * Math.max(1, e), c.look); c.fov = lerp(62, 56, k); c.roll = lerp(-0.12, 0.02, k) * this.s;
    } else if (t < V.roseMs) {
      // square before the foe and its window
      const k = easeOut(seg(t, V.windowMs, V.impactMs)); const r = Math.max(2.3, e * 1.5) * lerp(1.12, 1, k); this.at(L - r, 0.1 * r, 0.3 * e + 0.1, c.pos); this.at(L, 0, Math.max(0.5 * e, 0.55), c.look); c.fov = lerp(60, 56, k); c.roll = 0.05 * this.s * (1 - k);
    } else if (t < V.leafMs) {
      // over the rose, going round
      const k = smooth(seg(t, V.roseMs, V.leafMs)); const a = lerp(0.6, 1.5, k) * this.s; const r = Math.max(2.5, e * 1.35); this.at(L - Math.cos(a) * r, Math.sin(a) * r * this.s, lerp(1.9, 2.7, k) * Math.max(1, e * 0.78), c.pos); this.at(L, 0, 0.3 * e + 0.12, c.look); c.fov = lerp(58, 54, k); c.roll = lerp(-0.08, 0.05, k) * this.s;
    } else {
      // behind the dancer in its lamp
      const k = seg(t, V.leafMs, V.homeMs + 300); this.at(lerp(-1.3, -1.6, easeOut(k)) * h, lerp(0.85, 0.98, k) * h, lerp(0.3, 0.42, k) * h, c.pos); this.at(L * 0.85, -0.16 * h, lerp(0.62, 0.52, k) * h, c.look); c.look.lerp(c.pos, 0.4); c.fov = lerp(60, 57, k);
    }
    // a tall foe takes the lens high: never through the curtain
    _a.subVectors(c.pos, this.d.center); const far = _a.length(); if (far > FILM.clearM) c.pos.copy(this.d.center).addScaledVector(_a, FILM.clearM / far);
    this.house.mid.value.subVectors(c.look, c.pos).setY(0); if (this.house.mid.value.lengthSq() < 0.01) this.house.mid.value.copy(this.fw); this.house.mid.value.normalize();
  }

  protected hideAll(): void {
    for (const m of [this.curtain.mesh, this.glass.mesh, this.shaft.mesh, this.ribbons.mesh, this.rose.mesh, this.leaf.mesh]) m.visible = false;
    alphaOf(this.flare, 0); alphaOf(this.heart, 0); for (const b of this.bolts) b.hide(); this.mirror.drop(); this.mirror2.drop(); this.shade.drop(); this.hidden?.setShown(true); this.hidden = null;
  }

  dispose(): void {
    for (const m of [this.curtain.mesh, this.glass.mesh, this.shaft.mesh, this.ribbons.mesh, this.rose.mesh, this.leaf.mesh]) { m.geometry.dispose(); (m.material as { dispose(): void }).dispose(); }
    this.mirror.dispose(); this.mirror2.dispose(); this.shade.dispose();
  }
}
