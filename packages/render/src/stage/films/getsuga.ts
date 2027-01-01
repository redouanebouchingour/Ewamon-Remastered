/**
 * The film of Getsuga, Bankaiser's signature move (films/film.ts: the clock every film shares, the same beats in the sound
 * `sig_getsuga`):
 *
 *   0     the cut-in band. Behind it night falls and the lens goes in on the swordsman
 *   1100  the mask, close: an eye opens and burns; the blade sweeps past
 *   1480  from the ground, a moon behind it: the cleaver goes up over its head and black fire roars up. 1700 the chains go taut
 *   2080  round the raised blade: the fire runs into the steel, the ground cracks and lifts
 *   2550  everything stops. Two small figures before the moon, no sound; a glint on the edge at 2600
 *   2700  the cut: the picture itself goes black, one white line runs across it, and it falls in two
 *   2790  from behind its shoulder: the crescent leaves the blade and splits the ground
 *   2960  beside the crescent, on its way
 *   3200  it lands (the damage frame): an impact frame, white on black, then black on white
 *   3290  over the swordsman's shoulder: a black pillar tears up into the sky and the moon slides apart
 *   4300  the lens goes home, there at 4900; the fire is out at 5000
 *
 * Two flashes in all, half a second apart.
 */
import { Group, InstancedMesh, Matrix4, Object3D, Quaternion, Vector3 } from 'three/webgpu';
import type { Mesh } from 'three/webgpu';
import type { CreatureBillboard } from '../../sprites/billboard.js';
import type { CinemaDeps, CinemaSet, Grade } from '../cinema.js';
import { FILM, Film, UP, smooth } from './film.js';
import type { Hit } from './film.js';
import { BlackFire, Crescent, Ink, Night, ShockRing, SplitGround, burn } from './getsugaKit.js';
import { PH, alphaOf, beamBetween, clamp01, easeIn, easeOut, env, lerp, linInto, pulse, recipe, rng, seg } from '../signatureKit.js';
import type { SigUserData } from '../signatureKit.js';
import { Bolt } from '../signatures/parts.js';

export const GETSUGA = Object.freeze({
  leadMs: FILM.leadMs, heroMs: 1480, chainsMs: 1700, bladeMs: 2080, hushMs: 2550, glintMs: 2600, cutMs: FILM.releaseMs, behindMs: 2790, besideMs: 2960,
  impactMs: FILM.impactMs, invertMs: 3240, wideMs: 3290, homeMs: FILM.homeMs, totalMs: FILM.totalMs,
  rocks: 44,
});
const G = GETSUGA;

const GATHER = recipe('getsuga_gather', [
  PH({ motion: 'drain', count: 190, color: '#ff2a12', color2: '#ffb070', shape: 'streak', size: 0.09, sizeEnd: 0.5, lifeMs: 380, spreadMs: 520, radius: 2.6, height: 0.5, drag: 0.001, speed: 0.2, intensity: 2.4 }),
], 0.2);
const ROAR = recipe('getsuga_roar', [
  PH({ motion: 'rise', count: 120, color: '#ff3a18', color2: '#ffc27a', shape: 'pixel', size: 0.07, sizeEnd: 0.3, lifeMs: 900, spreadMs: 900, radius: 1.3, height: 0.05, gravity: -3, speed: 2.6, swirl: 1.4, intensity: 2.6 }),
], 0.3);
const SNAP = recipe('getsuga_snap', [
  PH({ motion: 'burst', count: 90, color: '#ff5a22', color2: '#ffe0b0', shape: 'streak', size: 0.1, sizeEnd: 0.1, lifeMs: 420, spreadMs: 30, speed: 6, drag: 2, gravity: 4, height: 0.5, intensity: 3 }),
], 0.5);
const HIT = { ...recipe('getsuga_hit', [
  PH({ motion: 'burst', count: 200, color: '#ff3414', color2: '#ffd9a0', shape: 'streak', size: 0.17, sizeEnd: 0.05, lifeMs: 800, spreadMs: 50, speed: 11, drag: 1.7, gravity: 5, height: 0.5, intensity: 3.2 }),
  PH({ motion: 'rise', count: 170, color: '#ff3a18', color2: '#ffb060', shape: 'pixel', size: 0.08, sizeEnd: 0.3, lifeMs: 1700, spreadMs: 700, radius: 1.8, height: 0.05, gravity: -1.7, speed: 1.4, swirl: 1.8, intensity: 2.4 }),
], 1), chroma: { amount: 0.02, ms: 260 } };

const _a = new Vector3(); const _b = new Vector3(); const _c = new Vector3(); const _d = new Vector3();
const _q = new Quaternion(); const _o = new Object3D(); const _m = new Matrix4();
const _hide = new Matrix4().makeScale(0, 0, 0);

/** Where the blade begins and ends in its joint's own frame, read off the skin once per body. */
interface Edge { readonly bone: number; readonly heel: Vector3; readonly tip: Vector3 }
const edges = new WeakMap<object, Edge | null>();
function edgeOf(bb: CreatureBillboard): Edge | null {
  const mesh = bb.rigPlayer?.mesh;
  if (mesh === undefined) return null;
  const known = edges.get(mesh.geometry);
  if (known !== undefined) return known;
  const iB = mesh.skeleton.bones.findIndex((b) => b.name === 'blade');
  const pos = mesh.geometry.getAttribute('position'); const idx = mesh.geometry.getAttribute('skinIndex'); const wgt = mesh.geometry.getAttribute('skinWeight');
  let out: Edge | null = null;
  if (iB >= 0 && pos !== undefined && idx !== undefined && wgt !== undefined) {
    _m.multiplyMatrices(mesh.skeleton.boneInverses[iB]!, mesh.bindMatrix);
    const tip = new Vector3(); let far = 0;
    for (let i = 0; i < pos.count; i++) {
      let w = 0;
      for (let c = 0; c < 4; c++) if (idx.getComponent(i, c) === iB) w += wgt.getComponent(i, c);
      if (w < 0.9) continue;
      _a.fromBufferAttribute(pos, i).applyMatrix4(_m);
      const l = _a.lengthSq();
      if (l > far) { far = l; tip.copy(_a); }
    }
    if (far > 0) out = { bone: iB, heel: tip.clone().multiplyScalar(0.16), tip };
  }
  edges.set(mesh.geometry, out);
  return out;
}

export class Getsuga extends Film {
  protected override readonly clip = 'getsuga';
  private readonly night = new Night();
  private readonly ground = new SplitGround();
  private readonly fire = new BlackFire();
  private readonly crescent = new Crescent();
  private readonly ink = new Ink();
  private readonly ring = new ShockRing();
  /** the roar round the swordsman (far wall, a second one closer in, a low skirt before it), the fire on the blade, the pillar at the foe */
  private readonly wall: Mesh; private readonly core: Mesh; private readonly skirt: Mesh;
  private readonly sheath: Mesh; private readonly tower: Mesh; private readonly towerIn: Mesh;
  private readonly heart: Mesh;
  private readonly flying = new Group();
  private readonly edge: Mesh;
  private readonly line: Mesh; private readonly glint: Mesh; private readonly eye: Mesh; private readonly flare: Mesh;
  private readonly bolts: readonly Bolt[];
  private readonly rocks: InstancedMesh;
  private readonly seeds: readonly (readonly [number, number, number, number])[];

  private readonly tip = new Vector3(); private readonly heel = new Vector3(); private readonly head = new Vector3();
  /** the side (as `rt` counts) the burning eye is on */
  private eyeSide = 1;
  private readonly eyeAt = new Vector3();
  private readonly moonAt = new Vector3();

  constructor(d: CinemaDeps, grade: Grade, set: CinemaSet) {
    super(d, grade, set, 'getsuga');
    const k = d.kit;
    const F = this.fire;
    this.wall = F.mesh('getsuga-wall', true, 2, { speed: 2.6, grain: 1.5, seed: 0, edge: 0.75 });
    this.core = F.mesh('getsuga-core', true, 3, { speed: 3.6, grain: 2.2, seed: 7, edge: 1 });
    this.skirt = F.mesh('getsuga-skirt', false, 11, { speed: 1.6, grain: 2.4, seed: 13, edge: 0.9 });
    this.sheath = F.mesh('getsuga-sheath', false, 12, { speed: 2.4, grain: 1.3, seed: 21, edge: 1 });
    this.tower = F.mesh('getsuga-tower', false, 9, { speed: 2.9, grain: 1.7, seed: 31, edge: 0.8 });
    this.towerIn = F.mesh('getsuga-tower-in', false, 10, { speed: 4.4, grain: 2.6, seed: 43, edge: 1 });
    this.heart = k.glowMesh(k.beam, 'ewa:cinema:getsuga-heart', '#ffd0a8', 3.4, 0.1);
    this.edge = k.glowMesh(this.crescent.edge, 'ewa:cinema:getsuga-edge', '#fff0e0', 3.4, 0);
    this.flying.add(this.crescent.sheen, this.crescent.train, this.crescent.blade, this.edge);
    this.line = k.glowMesh(k.beam, 'ewa:cinema:getsuga-line', '#ff5a2a', 3.2, 0.1);
    this.glint = set.flares.mesh('getsuga-glint'); this.eye = set.flares.mesh('getsuga-eye'); this.flare = set.flares.mesh('getsuga-flare');
    linInto('#ffb03a', 1.6, (this.eye.userData as unknown as SigUserData).sigColor); linInto('#ff5a22', 1.8, (this.flare.userData as unknown as SigUserData).sigColor);
    this.bolts = [0, 1, 2, 3].map((i) => new Bolt(k, `ewa:cinema:getsuga-bolt${i}`, '#ff2a12', 3.4, 7));
    this.rocks = new InstancedMesh(k.gem, k.solid, G.rocks);
    this.rocks.name = 'ewa:cinema:getsuga-rocks';
    this.rocks.frustumCulled = false; this.rocks.visible = false; this.rocks.layers.mask = this.line.layers.mask;
    this.rocks.userData = { sigColor: new Vector3(0.012, 0.01, 0.011), sigColor2: new Vector3(1.1, 0.05, 0.015), sigAlpha: 1, sigRim: 0 };
    const r = rng(0x6e75);
    this.seeds = Array.from({ length: G.rocks }, () => [r(), r(), r(), r()] as const);
    this.root.add(
      this.night.mesh, this.ground.mesh, this.wall, this.core, this.skirt, this.sheath, this.tower, this.towerIn, this.heart, this.flying, this.line,
      this.glint, this.eye, this.flare, ...this.bolts.flatMap((b) => b.segs), this.rocks, this.ring.mesh, this.ink.mesh,
    );
    this.hideAll();
  }

  protected open(): void {
    const g = this.ground;
    g.mesh.position.copy(this.A).addScaledVector(this.fw, SplitGround.HALF * 0.3); g.mesh.position.y = Math.min(this.A.y, this.D.y) + 0.03;
    g.mesh.rotation.set(0, Math.atan2(-this.fw.z, this.fw.x), 0); g.mesh.scale.set(SplitGround.HALF, 1, SplitGround.HALF);
    g.foe.value = this.dist; g.reach.value = this.h * 1.25;
    const n = this.night;
    n.mesh.position.copy(this.d.center); n.mesh.scale.setScalar(FILM.skyM);
    this.eyeSide = 0;
  }

  protected shoot(t: number, hit: Hit): void {
    const s = t / 1000; this.clockMs = t;
    // the impact frame: white figures on black, then as they are on white
    const ghost = t >= G.impactMs && t < G.invertMs ? 1 : 0;
    this.user.setGlow(ghost); this.foe?.setGlow(ghost);
    this.aim(this.user);
    this.world(t, s, hit);
    this.power(t, hit);
    this.strike(t, s, hit);
    this.debris(t);
    this.lens(t);
  }

  // ---- the body -----------------------------------------------------------------------------------------------------------------

  /** The blade's heel and tip, the head and the open eye, off the body's joints (guessed from its size on a card). */
  private aim(bb: CreatureBillboard): void {
    const h = this.h; const e = edgeOf(bb); const bones = bb.rigPlayer?.mesh.skeleton.bones;
    if (e !== null && bones !== undefined) {
      const bone = bones[e.bone]!;
      bone.updateWorldMatrix(true, false);
      this.heel.copy(e.heel).applyMatrix4(bone.matrixWorld); this.tip.copy(e.tip).applyMatrix4(bone.matrixWorld);
    } else {
      const up = this.now01(G.heroMs, 1900);
      this.heel.copy(this.A).addScaledVector(this.fw, 0.2 * h).setY(this.A.y + h * lerp(0.45, 0.95, up));
      this.tip.copy(this.heel).addScaledVector(this.fw, lerp(0.5, -0.35, up) * h); this.tip.y += h * lerp(-0.2, 0.55, up);
    }
    this.headAt(this.head); this.head.y += h * 0.05;
    if (!this.joint('eyeL', this.eyeAt)) this.eyeAt.copy(this.head).addScaledVector(this.fw, h * 0.1);
    if (this.eyeSide === 0) { const x = _a.subVectors(this.eyeAt, this.head).dot(this.rt); this.eyeSide = Math.abs(x) < 1e-3 ? this.s : x > 0 ? 1 : -1; }
  }
  private clockMs = 0;
  /** How far the blade is up on a body without the clip. */
  private now01(a: number, b: number): number { return this.clockMs < G.cutMs ? easeOut(seg(this.clockMs, a, b)) : 0; }

  // ---- the night, the ground, the light ---------------------------------------------------------------------------------------

  /** Stands the moon behind `subject` as the lens at `rig.cine.pos` sees it, `up` radians above the line to it. */
  private moonBehind(from: Vector3, look: Vector3, aside: number, up: number, size: number): void {
    const n = this.night;
    _a.subVectors(look, from).normalize();
    _b.crossVectors(_a, UP).normalize(); _c.crossVectors(_b, _a);
    _a.addScaledVector(_b, Math.tan(aside)).addScaledVector(_c, Math.tan(up)).normalize();
    // where that ray leaves the sphere, seen from the sphere's middle
    _d.subVectors(from, n.mesh.position).divideScalar(FILM.skyM);
    const b = _d.dot(_a); const c = _d.lengthSq() - 1;
    const far = -b + Math.sqrt(Math.max(0, b * b - c));
    this.moonAt.copy(_d).addScaledVector(_a, far).normalize();
    n.moon.value.copy(this.moonAt);
    n.moonR.value.crossVectors(_a, UP).normalize();
    n.moonR.value.addScaledVector(this.moonAt, -n.moonR.value.dot(this.moonAt)).normalize();
    // seen from off the middle a patch of the sphere is nearer or farther: the moon keeps its size in the picture
    n.size.value = size * far;
  }

  private world(t: number, s: number, hit: Hit): void {
    const d = this.d; const n = this.night; const g = this.ground;
    // held breath: time itself stands still in everything that moves by the clock
    const still = seg(t, G.hushMs, G.hushMs + 40) * (1 - seg(t, G.cutMs - 10, G.cutMs));
    const flow = t < G.hushMs ? s : t < G.cutMs ? G.hushMs / 1000 : s;
    n.time.value = flow; g.time.value = flow; this.fire.time.value = flow; this.crescent.time.value = s; this.ring.time.value = s;
    n.level.value = env(t, 40, 320, G.homeMs + 60, G.homeMs + 470);
    n.mesh.visible = n.level.value > 0.002;
    n.blood.value = env(t, G.heroMs, 2300, G.homeMs - 200, G.homeMs + 300) * (1 - 0.85 * still);
    n.slip.value = easeOut(seg(t, G.wideMs + 40, G.wideMs + 900));
    n.flash.value = t >= G.invertMs && t < G.wideMs ? 1 : 0;
    g.level.value = n.level.value; g.flash.value = n.flash.value; g.mesh.visible = g.level.value > 0.002;
    const press = easeOut(seg(t, G.leadMs, 2300)) * (1 - 0.7 * still) * (1 - seg(t, G.cutMs, G.cutMs + 200));
    g.press.value = press;
    g.head.value = t < G.cutMs ? 0 : lerp(0, this.dist + 0.4, this.flight(t)) + easeOut(seg(t, G.impactMs, G.impactMs + 260)) * 4.5;
    g.heat.value = env(t, G.cutMs, G.cutMs + 60, G.impactMs + 500, G.homeMs + 350);
    g.burst.value = easeOut(seg(t, G.impactMs, G.impactMs + 380)) * 3.4;
    if (hit(G.chainsMs)) { this.burst(SNAP, 'user', 420); d.rig.shake(0.3, 240); }
    if (hit(G.heroMs + 40)) this.burst(ROAR, 'user', 1000);
    if (hit(G.bladeMs)) d.rig.shake(0.16, G.hushMs - G.bladeMs - 30);
    if (hit(G.behindMs)) d.rig.shake(0.5, 380);
    if (hit(G.wideMs)) d.rig.shake(0.7, 800);

    // the lamps of the ring burn red with the power, go out for the held breath, and flare with the blow
    const hot = env(t, 200, 700, G.homeMs - 100, G.homeMs + 450);
    const blow = t >= G.cutMs ? Math.exp(-(t - G.cutMs) / 160) : 0; const land = t >= G.impactMs ? Math.exp(-(t - G.impactMs) / 420) : 0;
    d.beacons(hot, 1.5, 0.16, 0.07, 1 + hot * (press * 0.8 + (blow + land) * 1.4 - 0.95 * still));
    const dark = env(t, 60, 420, G.homeMs - 60, G.homeMs + 520);
    this.grade(dark, lerp(0.58, 0.24, still) + blow * 0.25 + land * 0.35, 0.55);
  }

  /** 0 at the blade … 1 at the foe: the crescent hangs for a moment, then goes. */
  private flight(t: number): number { const k = seg(t, G.cutMs + 30, G.impactMs); return 0.3 * k + 0.7 * k * k; }

  // ---- the power ----------------------------------------------------------------------------------------------------------------

  private power(t: number, hit: Hit): void {
    const h = this.h; const cam = this.d.rig.camera;
    const hush = t >= G.hushMs && t < G.cutMs;
    // the roar: black fire standing round it, thrown off by the cut
    const roar = easeOut(seg(t, G.leadMs + 120, 1950)) * (1 - seg(t, G.hushMs - 60, G.hushMs + 30));
    const after = env(t, G.behindMs, G.behindMs + 80, 3500, 4200) * 0.55;
    const lv = Math.max(roar, after);
    const pour = seg(t, G.bladeMs, G.hushMs);      // the fire is drawn up into the blade
    this.column(this.wall, this.A, h * lerp(0.62, 0.5, pour), h * lerp(1.1, 2.1, seg(t, G.leadMs, 1900)), lv);
    this.column(this.core, this.A, h * 0.44, h * lerp(0.8, 1.55, seg(t, G.leadMs, 1900)), lv * 0.95);
    this.column(this.skirt, this.A, h * 0.6, h * 0.34, lv * 0.62);
    // the blade: a sheath of the same fire along it, a line of light on the edge
    const on = env(t, G.heroMs + 80, 2250, 3300, 3900) * (hush ? 0.72 : 1);
    _a.subVectors(this.tip, this.heel); const len = Math.max(0.01, _a.length()); _a.divideScalar(len);
    this.sheath.position.copy(this.heel).addScaledVector(_a, -len * 0.05);
    this.sheath.quaternion.copy(_q.setFromUnitVectors(UP, _a));
    const r = h * lerp(0.045, 0.085, pour) * (t > G.cutMs ? 0.8 : 1);
    this.sheath.scale.set(r, len * lerp(1.05, 1.4, pour), r); burn(this.sheath, on * lerp(0.4, 0.72, pour));
    beamBetween(this.line, this.heel, this.tip, 0.012 * h, 1); alphaOf(this.line, on * (0.25 + 0.55 * pour) * (hush ? 0.5 : 1));
    if (hit(G.bladeMs - 40)) this.burst(GATHER, _b.copy(this.heel).lerp(this.tip, 0.6), 560);
    // the eye that opens in the close shot, the chains' flash, the glint of the held breath
    this.eye.position.copy(this.eyeAt);
    this.eye.position.addScaledVector(_b.subVectors(cam.position, this.eye.position).normalize(), 0.1);
    this.eye.quaternion.copy(cam.quaternion);
    const open = pulse(t, G.leadMs + 90, G.heroMs + 40);
    this.eye.scale.setScalar(h * (0.05 + 0.13 * open)); alphaOf(this.eye, open * 0.5);
    const snap = seg(t, G.chainsMs, G.chainsMs + 260);
    this.flare.position.copy(this.A).setY(this.A.y + h * 0.72).addScaledVector(this.fw, h * 0.16); this.flare.quaternion.copy(cam.quaternion);
    this.flare.scale.setScalar(h * (0.2 + 0.5 * easeOut(snap))); alphaOf(this.flare, snap > 0 && snap < 1 ? (1 - snap) * 0.8 : 0);
    const gl = pulse(t, G.glintMs - 30, G.cutMs - 5);
    this.glint.position.copy(this.heel).lerp(this.tip, 0.55 + 0.42 * seg(t, G.glintMs - 30, G.cutMs)); this.glint.quaternion.copy(cam.quaternion);
    this.glint.scale.setScalar(h * (0.08 + 0.42 * gl)); alphaOf(this.glint, gl);
  }

  private column(m: Mesh, at: Vector3, r: number, tall: number, level: number): void {
    m.position.copy(at); m.scale.set(r, tall, r); burn(m, level);
  }

  // ---- the blow ------------------------------------------------------------------------------------------------------------------

  private strike(t: number, s: number, hit: Hit): void {
    const d = this.d; const h = this.h; const cam = d.rig.camera;
    // the crescent: from the blade to the foe, through it and on, growing
    const k = this.flight(t); const past = easeOut(seg(t, G.impactMs, G.impactMs + 420));
    const live = t >= G.cutMs && past < 1;
    const size = Math.min(2.7, h * 0.86) * lerp(0.62, 1, easeOut(seg(t, G.cutMs, G.impactMs))) * (1 + past * 0.7);
    this.flying.visible = live;
    if (live) {
      // the edge leads: the arc's front stands `size` before its middle
      const front = lerp(h * 0.35, this.dist, k) + past * 4;
      this.flying.position.copy(this.A).addScaledVector(this.fw, front - size); this.flying.position.y = this.A.y + size * 0.72;
      // +x along the way it flies, leaned over as the blade came down
      _m.makeBasis(this.fw, _a.copy(UP).multiplyScalar(Math.cos(0.42)).addScaledVector(this.rt, Math.sin(0.42) * -this.s).normalize(), _b.crossVectors(this.fw, _a));
      this.flying.quaternion.setFromRotationMatrix(_m); this.flying.scale.setScalar(size);
      const fade = 1 - past;
      this.crescent.level.value = fade; this.crescent.long.value = lerp(0.5, 1.25, k); for (const m of [this.crescent.blade, this.crescent.train, this.crescent.sheen]) m.visible = true;
      alphaOf(this.edge, fade);
    }
    // where it lands: two rings of dust, a black pillar with a burning heart, red lightning in it
    const since = t - G.wideMs;
    const run = seg(t, G.wideMs, G.wideMs + 800);
    this.ring.mesh.position.copy(this.D); this.ring.mesh.scale.set(0.6 + easeOut(run) * 6.4, lerp(0.9, 0.35, run) * h * 0.4, 0.6 + easeOut(run) * 6.4);
    this.ring.level.value = run > 0 ? 1 - run : 0; this.ring.mesh.visible = run > 0 && run < 1;
    const up = easeOut(seg(since, 0, 260)); const out = seg(since, 480, 1080);
    const wide = Math.max(0.9, this.dh * 0.62) * lerp(0.6, 1, up) * (1 + 0.25 * Math.exp(-Math.max(0, since) / 130));
    const lv = since > 0 ? up * (1 - out) : 0;
    this.column(this.tower, this.D, wide * lerp(1.15, 0.8, out), 15 * lerp(0.35, 1, up), lv); this.column(this.towerIn, this.D, wide * 0.66, 12 * lerp(0.35, 1, up), lv);
    this.heart.position.copy(this.D); this.heart.rotation.set(-Math.PI / 2, 0, 0); this.heart.scale.set(wide * 0.035 * (1 - out * 0.8), wide * 0.035 * (1 - out * 0.8), 14);
    alphaOf(this.heart, lv * (1 - seg(since, 260, 620)) * (0.8 + 0.2 * Math.sin(s * 60)));
    const beat = Math.floor(t / 55);
    for (let i = 0; i < this.bolts.length; i++) {
      const b = this.bolts[i]!; const q = this.seeds[i]!;
      const a = (i / this.bolts.length) * Math.PI * 2 + (beat % 7) * 0.9;
      _a.copy(this.D).addScaledVector(this.rt, Math.cos(a) * wide * 1.25).addScaledVector(this.fw, Math.sin(a) * wide * 1.25); _a.y += 0.1;
      _b.copy(this.D).addScaledVector(this.rt, Math.cos(a + 1.3) * wide * 1.5).addScaledVector(this.fw, Math.sin(a + 1.3) * wide * 1.5); _b.y += 3 + q[0] * 3.5;
      const strikeNow = lv > 0.2 && (beat * 3 + i * 5) % 7 < 3;
      _c.setFromMatrixColumn(cam.matrixWorld, 0); _d.setFromMatrixColumn(cam.matrixWorld, 1);
      b.set(_a, _b, _c, _d, beat * 0.37 + i, 0.42, 0.022, strikeNow ? lv : 0);
    }
    if (hit(G.impactMs)) this.burst(HIT, 'foe', 900);
  }

  /** Stones: some lift round the swordsman, hang in the held breath and are thrown off by the cut; some are torn up along the split. */
  private debris(t: number): void {
    const im = this.rocks; const h = this.h;
    im.visible = t > 1650 && t < 4300;
    if (!im.visible) return;
    const lift = seg(t, 1650, G.hushMs); const off = Math.max(0, t - G.cutMs) / 1000; const turn = Math.min(t, G.hushMs) / 1000 + off * 4;
    const floats = 24;
    for (let i = 0; i < G.rocks; i++) {
      const q = this.seeds[i]!;
      let x: number; let y: number; let z: number; let size = 0.045 + q[2] * q[2] * 0.17;
      if (i < floats) {
        const k = clamp01(lift * 1.7 - q[3] * 0.7); const a = q[0] * Math.PI * 2 + turn * 0.2; const r = h * (0.62 + q[1] * 0.75) + easeOut(clamp01(off / 0.7)) * (2.5 + 3 * q[2]);
        x = Math.cos(a) * r; z = Math.sin(a) * r; y = easeOut(k) * h * (0.15 + q[3] * 0.95) + off * 2 * q[1] - off * off * 6;
        size *= easeOut(k) * (1 - seg(off, 0.45, 0.8));
      } else {
        const u = (i - floats) / (G.rocks - floats); const at = 0.8 + u * (this.dist + 1.2);
        // each leaves the ground as the crescent passes it
        const born = G.cutMs + 30 + (G.impactMs - G.cutMs - 30) * Math.sqrt(clamp01((at + 0.4) / (this.dist + 0.4))) ; const f = (t - born) / 1000;
        const side = (i % 2 === 0 ? 1 : -1) * (0.15 + q[1] * 0.3);
        x = at + f * 1.4; z = side * (1 + f * (3 + 4 * q[0])); y = f * (3 + 4 * q[3]) - 5.2 * f * f;
        size *= f > 0 ? 1.35 * (1 - seg(f, 0.7, 1.2)) : 0;
      }
      if (size < 0.004 || y < -0.1) { im.setMatrixAt(i, _hide); continue; }
      _o.position.copy(this.A).addScaledVector(this.fw, x).addScaledVector(this.rt, z); _o.position.y += Math.max(0.02, y);
      _o.rotation.set(turn * (1 + q[0]), turn * (0.7 + q[1]), q[2] * 6 + turn); _o.scale.set(size, size * (0.7 + q[1] * 0.8), size * 0.8);
      _o.updateMatrix(); im.setMatrixAt(i, _o.matrix);
    }
    im.instanceMatrix.needsUpdate = true;
  }

  // ---- the lens ------------------------------------------------------------------------------------------------------------------

  private lens(t: number): void {
    const c = this.d.rig.cine; const h = this.h; const L = this.dist;
    if (t < G.leadMs) {
      // behind the band: in from the battle pose to the swordsman
      const k = seg(t, 0, G.leadMs);
      this.at(lerp(1.75, 1.35, k) * h, 0.75 * h, 0.42 * h, c.pos); this.at(0, 0, 0.62 * h, c.look);
      c.fov = lerp(40, 34, k);
      this.moonBehind(c.pos, c.look, -0.32, 0.16, 0.2);
    } else if (t < G.heroMs) {
      // the mask
      const k = easeOut(seg(t, G.leadMs, G.heroMs));
      const e = this.eyeSide;
      c.pos.copy(this.head).addScaledVector(this.fw, lerp(0.62, 0.52, k) * h).addScaledVector(this.rt, lerp(0.34, 0.2, k) * h * e); c.pos.y += -0.05 * h;
      c.look.copy(this.head).addScaledVector(this.fw, 0.05 * h);
      c.fov = lerp(34, 28, k); c.roll = lerp(0.16, 0.07, k) * e;
      this.moonBehind(c.pos, c.look, -0.24 * e * this.s, 0.1, 0.3);
    } else if (t < G.bladeMs) {
      // from the ground, looking up at it before the moon; always from its own right, where the raised blade shows its length
      const k = smooth(seg(t, G.heroMs, G.bladeMs));
      this.at(lerp(1.3, 1.42, k) * h, lerp(0.7, 1.1, k) * this.s * h, lerp(0.06, 0.1, k) * h, c.pos); this.at(0, 0, lerp(0.6, 0.84, easeOut(k)) * h, c.look);
      c.fov = lerp(50, 60, k); c.roll = -0.05 * this.s * (1 - k);
      this.moonBehind(c.pos, c.look, 0, 0.05, 0.34);
    } else if (t < G.hushMs) {
      // round the raised blade, closing in as it fills
      const k = seg(t, G.bladeMs, G.hushMs); const e = smooth(k);
      _a.copy(this.heel).lerp(this.tip, 0.35);
      this.at(lerp(0.75, 0.2, e) * h, lerp(1.25, 1.02, e) * h, lerp(0.72, 1.02, e) * h, c.pos); c.look.copy(this.head).lerp(_a, lerp(0.35, 0.62, e));
      c.fov = lerp(50, 38, easeIn(k) * 0.6 + k * 0.4); c.roll = lerp(-0.12, 0.06, e) * this.s;
      this.moonBehind(c.pos, c.look, 0.36, 0.12, 0.24);
    } else if (t < G.behindMs) {
      // the held breath: both of them, small, in profile before the moon
      const wide = Math.min(6.9, Math.max(5.2, L * 1.12));
      c.pos.copy(this.mid).addScaledVector(this.rt, wide * this.s); c.pos.y = this.mid.y + 0.32;
      c.look.copy(this.mid); c.look.y += Math.max(1.5, h * 0.78);
      c.fov = 60; this.moonBehind(c.pos, c.look, 0, 0.03, 0.36);
    } else if (t < G.besideMs) {
      // behind its shoulder: the crescent goes away from us
      const k = easeOut(seg(t, G.behindMs, G.besideMs));
      this.at(lerp(-0.85, -1.0, k) * h, lerp(0.95, 1.12, k) * h, lerp(0.24, 0.34, k) * h, c.pos); this.at(L * 0.62, 0, 0.6 * h, c.look);
      c.fov = lerp(60, 52, k); c.roll = 0.07 * this.s * (1 - k);
      this.moonBehind(c.pos, c.look, 0.1, 0.24, 0.22);
    } else if (t < G.wideMs) {
      // beside it, on its way to the foe
      const k = seg(t, G.besideMs, G.impactMs); const x = lerp(h * 0.35, L, this.flight(Math.min(t, G.impactMs)));
      this.at(lerp(x + 1.1, L - 0.9, k), lerp(5.2, 5.6, k), 0.4, c.pos); this.at(lerp(x - 0.5, L - 0.9, k), 0, Math.min(1.9, h * 0.58), c.look);
      c.fov = lerp(56, 52, k); c.roll = lerp(-0.08, 0.05, k) * this.s;
      this.moonBehind(c.pos, c.look, -0.3, 0.2, 0.22);
    } else {
      // over the swordsman's shoulder: the pillar, and the moon in two
      const k = seg(t, G.wideMs, G.homeMs + 300); const kick = easeOut(seg(t, G.wideMs, G.wideMs + 300));
      this.at(lerp(-0.75, -1.05, kick) * h - 0.25 * k * h, lerp(0.98, 1.12, kick) * h, lerp(0.3, 0.42, k) * h, c.pos); this.at(L * 0.72, -0.1 * h, lerp(1.15, 0.95, k) * h, c.look);
      c.fov = lerp(48, 56, kick) - 4 * k; c.roll = 0.05 * this.s * Math.sin(kick * Math.PI);
      this.moonBehind(c.pos, c.look, -0.26, 0.2, 0.24);
    }
  }

  /** The ink over the picture: the cut itself, and the strokes of the impact frame. Placed from this frame's own shot. */
  protected override last(t: number): void {
    const k = this.ink; const c = this.d.rig.cine; const cam = this.d.rig.camera;
    k.black.value = env(t, G.cutMs - 8, G.cutMs, G.behindMs + 190, G.behindMs + 191);
    k.line.value = seg(t, G.cutMs + 8, G.cutMs + 62);
    k.part.value = easeIn(seg(t, G.behindMs - 20, G.behindMs + 190)) * 1.3;
    k.rays.value = t >= G.impactMs && t < G.wideMs ? 1 : 0; k.ink.value = t < G.invertMs ? 1 : 0; k.seed.value = t < G.invertMs ? 1 : 2;
    k.mesh.visible = k.black.value > 0 || k.rays.value > 0;
    if (!k.mesh.visible) return;
    // a card before the lens, as large as the picture (a little more: the shake turns the lens after this)
    _m.lookAt(c.pos, c.look, UP); _q.setFromRotationMatrix(_m); if (c.roll !== 0) _q.multiply(_o.quaternion.setFromAxisAngle(_a.set(0, 0, 1), c.roll));
    const z = 1.2; const tall = 2 * z * Math.tan((c.fov * Math.PI) / 360) * 1.08;
    k.aspect.value = cam.aspect;
    k.mesh.quaternion.copy(_q); k.mesh.position.copy(c.pos).addScaledVector(_a.set(0, 0, -1).applyQuaternion(_q), z); k.mesh.scale.set(tall * cam.aspect, tall, 1);
    // the strokes point at the foe
    _b.copy(this.D); _b.y += this.dh * 0.5; _b.sub(c.pos).applyQuaternion(_q.invert());
    const f = z / Math.max(0.2, -_b.z);
    k.fx.value = (_b.x * f) / tall; k.fy.value = (_b.y * f) / tall;
  }

  protected hideAll(): void {
    for (const m of [this.night.mesh, this.ground.mesh, this.wall, this.core, this.skirt, this.sheath, this.tower, this.towerIn, this.flying, this.crescent.train, this.crescent.sheen, this.rocks, this.ring.mesh, this.ink.mesh]) m.visible = false;
    for (const m of [this.heart, this.edge, this.line, this.glint, this.eye, this.flare]) alphaOf(m, 0);
    for (const b of this.bolts) b.hide();
  }

  dispose(): void {
    for (const m of [this.night.mesh, this.ground.mesh, this.ring.mesh, this.ink.mesh]) { m.geometry.dispose(); (m.material as { dispose(): void }).dispose(); }
    this.fire.dispose(); this.crescent.dispose(); this.rocks.dispose();
  }
}
