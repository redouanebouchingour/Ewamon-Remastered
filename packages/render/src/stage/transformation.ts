/**
 * A trainer's Majin / Tenjin transformation, staged in the arena (`.design/majin-tenjin.md` §9; the client's
 * `battle/bond.ts` holds the same beats and plays the sound). ms from the client's `bond` frame:
 *
 *   0     cut to the trainer, low and close: the band comes up before the face, the other hand on it. The lens beats at
 *         380 and 940 (the sound's heartbeats), each beat a ring of light off it
 *   920   the fist goes up; strands of light leave the band (980) and strands leave the creature; the camera swings out
 *         to both of them in profile and the two braids meet in the middle at 1420, on a heartbeat
 *   1500  the camera goes in on the creature. The strands let go of the trainer and wind round it, it burns to a white
 *         silhouette, the band's mark spreads over the floor and the world falls away behind a sky of the band's own
 *   1620  the shell closes: the Majin's black glass is torn up out of the ground, the Tenjin's white porcelain winds down
 *         from above. Sealed at 2120 (the hearts beat as one); inside it the creature changes (2250)
 *   2400  the answer: crimson cracks run through the glass / gold seams run through the porcelain and mend it
 *   2700  it bursts. A pillar of light, two shockwaves, the camera thrown back; the new form stands in the light with the
 *         band's ring behind it (broken in two / whole, with its twelve ticks)
 *   3150  a low, slow look at the form while the sky closes
 *   4050  the camera swings round to the battle pose, there at 4600
 *
 * The creature wears its 3D body throughout, whatever "Ewamons in battle" says (`ModelScope` 'cinema'): the camera walks
 * round it. A card battler takes its body while the trainer is on screen and its card back in the swing at the end.
 */
import { Color, Group, InstancedMesh, Matrix4, Object3D, TorusGeometry, Vector3 } from 'three/webgpu';
import type { BufferGeometry, Mesh } from 'three/webgpu';
import type { AuraKind, BattlerRef } from '../contracts.js';
import type { CreatureBillboard } from '../sprites/billboard.js';
import { PALETTES, trainerScale, wristRadius } from './cinema.js';
import type { CinemaDeps, CinemaSequence, CinemaSet, Grade } from './cinema.js';
import { FloorSigil, Shell, Strands } from './cinemaKit.js';
import type { Backdrop, CinemaPalette, Pillar } from './cinemaKit.js';
import { PH, alphaOf, clamp01, easeIn, easeOut, easeOutBack, env, lerp, recipe, rng, seg } from './signatureKit.js';
import type { SigUserData } from './signatureKit.js';
import type { SequenceVfxRecipe } from './vfx.js';

export const TRANSFORMATION = Object.freeze({
  beats: Object.freeze([380, 940] as const),
  launchMs: 980, meetMs: 1420, closeMs: 1620, sealMs: 2120,
  /** the client swaps the creature for its form here, inside the sealed shell */
  swapMs: 2250,
  crackMs: 2400, burstMs: 2700, heroMs: 3150, releaseMs: 4050, totalMs: 4600,
  /** the trainer's shot: metres in front and to the side of a grown one; the lens (deg) */
  trainerM: 1.95, trainerSideM: 0.6, trainerFov: 37,
  /** the band: the cuff's least radius (it opens over a sleeve, `sleeveGapM` clear of it), its width, the lens' size */
  cuffM: 0.045, sleeveGapM: 0.008, cuffWide: 0.15, lensM: 0.034,
  debris: 30,
});
const T = TRANSFORMATION;

export interface TransformOptions {
  readonly ref: BattlerRef;
  readonly kind: 'majin' | 'tenjin';
  /** the form's aura: `majin_gold` burns gold */
  readonly aura?: AuraKind;
  readonly clock?: (() => number) | null;
}

const hex = (c: readonly [number, number, number]): string => `#${new Color(clamp01(c[0] / 2.4), clamp01(c[1] / 2.4), clamp01(c[2] / 2.4)).getHexString()}`;
function burstRecipes(p: CinemaPalette, majin: boolean): { burst: SequenceVfxRecipe; gather: SequenceVfxRecipe; meet: SequenceVfxRecipe } {
  const a = hex(p.accent); const h = hex(p.hot); const s = hex(p.spark);
  return {
    gather: recipe('cine_gather', [
      PH({ motion: 'drain', count: 150, color: a, color2: h, shape: 'streak', size: 0.1, sizeEnd: 0.5, lifeMs: 420, spreadMs: 620, radius: 3.2, height: 0.5, drag: 0.001, speed: 0.2, intensity: 2.4 }),
    ], 0.2),
    meet: recipe('cine_meet', [
      PH({ motion: 'burst', count: 60, color: h, color2: a, shape: 'star', size: 0.16, sizeEnd: 0.1, lifeMs: 420, spreadMs: 20, speed: 3.4, drag: 2.4, height: 0.5, intensity: 3 }),
    ], 0.6),
    burst: { ...recipe('cine_burst', [
      PH({ motion: 'burst', count: 170, color: h, color2: a, shape: majin ? 'streak' : 'star', size: 0.2, sizeEnd: 0.08, lifeMs: 900, spreadMs: 60, speed: 9, drag: 1.7, gravity: majin ? 3 : -0.6, height: 0.5, intensity: 3.2 }),
      PH({ motion: 'rise', count: 160, color: s, color2: h, shape: majin ? 'pixel' : 'star', size: 0.09, sizeEnd: 0.3, lifeMs: 1500, spreadMs: 900, radius: 1.5, height: 0.05, gravity: -1.6, speed: 1.1, swirl: majin ? 2.4 : 0.8, intensity: 2.4 }),
    ], 1), chroma: { amount: 0.02, ms: 260 } },
  };
}

const _a = new Vector3();
const _b = new Vector3();
const _o = new Object3D();
const _hide = new Matrix4().makeScale(0, 0, 0);

function setCol(m: Mesh, c: readonly [number, number, number], gain = 1): void {
  (m.userData as unknown as SigUserData).sigColor.set(c[0] * gain, c[1] * gain, c[2] * gain);
}

/** A half torus whose tube is chipped along its length: the Majin's ring, broken in two. */
function brokenHalf(seed: number): BufferGeometry {
  const g = new TorusGeometry(1, 0.075, 5, 26, Math.PI * 0.93);
  g.rotateZ(Math.PI * 0.035);
  const p = g.getAttribute('position'); const r = rng(seed);
  const chip = Array.from({ length: 27 }, () => 0.72 + r() * 0.62);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i); const y = p.getY(i); const a = Math.atan2(y, x);
    const k = chip[Math.min(26, Math.max(0, Math.round((a / Math.PI) * 26)))]!;
    const cx = Math.cos(a); const cy = Math.sin(a);
    p.setXYZ(i, cx + (x - cx) * k, cy + (y - cy) * k, p.getZ(i) * k);
  }
  g.computeVertexNormals();
  return g;
}

export class Transformation implements CinemaSequence {
  readonly root = new Group();
  readonly totalMs = T.totalMs;
  /** The side whose trainer the lens is on now (its close-up and the shot of the light between the two); null once it is the creature's alone. */
  get trainerShot(): 0 | 1 | null { return this.o !== null && this.now < T.meetMs + 130 ? this.o.ref.side : null; }
  /** The creature the shot is of. */
  get subject(): BattlerRef | null { return this.o?.ref ?? null; }
  private now = 0;
  readonly strands = new Strands();
  readonly shell = new Shell();
  private readonly backdrop: Backdrop;
  readonly sigil = new FloorSigil();
  private readonly pillar: Pillar;
  private readonly core: Mesh;
  private readonly dome: Mesh; private readonly dome2: Mesh;
  private readonly wave: Mesh; private readonly wave2: Mesh;
  private readonly spark: Mesh;
  // the band on the wrist: a cuff, its lens, the lens' glow and the ring each beat throws off
  private readonly cuff: Mesh; private readonly lens: Mesh; private readonly flare: Mesh;
  private readonly rings: readonly Mesh[];
  // the ring behind the revealed form
  private readonly emblem = new Group();
  private readonly halves: readonly [Mesh, Mesh]; private readonly halfGeo: readonly [BufferGeometry, BufferGeometry];
  private readonly whole: Mesh; private readonly wholeIn: Mesh; private readonly ticks: readonly Mesh[];
  private readonly rocks: InstancedMesh;
  private readonly rockSeed: readonly (readonly [number, number, number, number])[];

  private o: TransformOptions | null = null;
  /** the trainer's actor (null: nobody stands there; the shot shows the light alone) */
  private who: string | null = null;
  /** its size against a grown one */
  private size = 1;
  /** the band's radius on this trainer's arm (m) */
  private band = 0.05;
  private majin = true;
  private pal: CinemaPalette = PALETTES.majin;
  private fx = burstRecipes(PALETTES.majin, true);
  private worn: CreatureBillboard | null = null;
  private handBack = false;
  private h = 1.6; private r = 1;
  private readonly feet = new Vector3(); private readonly chest = new Vector3(); private readonly man = new Vector3();
  /** the creature's forward and right, the trainer's forward and right (toward the ring centre) */
  private readonly f = new Vector3(); private readonly fr = new Vector3(); private readonly tf = new Vector3(); private readonly tr = new Vector3();
  private readonly wrist = new Vector3(); private readonly along = new Vector3(); private readonly mid = new Vector3();
  /** the side the camera keeps to: where the trainer is seen past the creature */
  private s = 1;
  private readonly anchor = { feet: new Vector3(), height: 1.6 };

  constructor(private readonly d: CinemaDeps, private readonly grade: Grade, set: CinemaSet) {
    const k = d.kit;
    this.backdrop = set.backdrop; this.pillar = set.pillar;
    this.root.name = 'ewa:cinema-transformation';
    this.core = k.glowMesh(k.ball, 'ewa:cinema:core', '#ffffff', 1, 0.2);
    this.dome = k.glowMesh(k.ball, 'ewa:cinema:dome', '#ffffff', 1, 1);
    this.dome2 = k.glowMesh(k.ball, 'ewa:cinema:dome2', '#ffffff', 1, 1);
    this.wave = k.glowMesh(k.ring, 'ewa:cinema:wave', '#ffffff', 1, 0.2);
    this.wave2 = k.glowMesh(k.ringThin, 'ewa:cinema:wave2', '#ffffff', 1, 0);
    for (const w of [this.wave, this.wave2]) w.rotation.x = Math.PI / 2;
    this.spark = set.flares.mesh('spark');
    this.cuff = k.solidMesh(k.ring, 'ewa:cinema:cuff', '#333333', 1, '#ffffff', 1);
    this.lens = k.glowMesh(k.gem, 'ewa:cinema:lens', '#ffffff', 1, 0);
    this.flare = set.flares.mesh('flare');
    this.rings = [0, 1, 2].map((i) => k.glowMesh(k.ringThin, `ewa:cinema:beat${i}`, '#ffffff', 1, 0));
    this.halfGeo = [brokenHalf(0x11), brokenHalf(0x22)];
    this.halves = [k.glowMesh(this.halfGeo[0], 'ewa:cinema:half0', '#ffffff', 1, 0.15), k.glowMesh(this.halfGeo[1], 'ewa:cinema:half1', '#ffffff', 1, 0.15)];
    this.whole = k.glowMesh(k.ring, 'ewa:cinema:whole', '#ffffff', 1, 0.15);
    this.wholeIn = k.glowMesh(k.ringThin, 'ewa:cinema:whole-in', '#ffffff', 1, 0);
    this.ticks = Array.from({ length: 12 }, (_, i) => {
      const m = k.glowMesh(k.gem, `ewa:cinema:tick${i}`, '#ffffff', 1, 0.1);
      const a = (i / 12) * Math.PI * 2;
      m.position.set(Math.sin(a) * 1.24, Math.cos(a) * 1.24, 0);
      m.rotation.z = -a;
      m.scale.set(0.035, i % 3 === 0 ? 0.17 : 0.1, 0.035);
      return m;
    });
    this.emblem.add(...this.halves, this.whole, this.wholeIn, ...this.ticks);
    this.rocks = new InstancedMesh(k.gem, k.solid, T.debris);
    this.rocks.name = 'ewa:cinema:rocks';
    this.rocks.frustumCulled = false; this.rocks.visible = false; this.rocks.layers.mask = this.cuff.layers.mask;
    this.rocks.userData = { sigColor: new Vector3(), sigColor2: new Vector3(), sigAlpha: 1, sigRim: 0 };
    const rnd = rng(0x70c5);
    this.rockSeed = Array.from({ length: T.debris }, () => [rnd(), rnd(), rnd(), rnd()] as const);
    this.root.add(
      this.sigil.mesh, this.shell.mesh, this.strands.mesh, this.core, this.dome, this.dome2, this.wave, this.wave2,
      this.spark, this.cuff, this.lens, this.flare, ...this.rings, this.emblem, this.rocks,
    );
    this.hideAll();
  }

  begin(o: TransformOptions): void {
    this.o = o; this.now = 0;
    this.majin = o.kind === 'majin';
    this.pal = PALETTES[o.aura ?? o.kind];
    this.fx = burstRecipes(this.pal, this.majin);
    const d = this.d; const p = this.pal; const pc = this.majin ? 0 : 1;
    const bb = d.battler(o.ref)!;
    bb.feet(this.feet);
    this.measure(bb);
    d.facing(o.ref.side, this.f);
    this.fr.set(-this.f.z, 0, this.f.x);
    d.trainerSpot(o.ref.side, this.man);
    this.who = d.trainerId(o.ref.side);
    this.size = trainerScale(d.actors, this.who);
    this.band = Math.max(T.cuffM * this.size, Math.min(0.14, wristRadius(d.actors, this.who) + T.sleeveGapM));
    this.man.y = this.who !== null && d.actors.feetOf(this.who, _a) !== null ? _a.y : this.feet.y;
    d.trainerSpot(o.ref.side === 0 ? 1 : 0, _a);          // a trainer faces the other one
    this.tf.subVectors(_a, this.man).setY(0).normalize();
    this.tr.set(-this.tf.z, 0, this.tf.x);
    this.s = _a.subVectors(this.man, this.feet).dot(this.fr) > 0 ? 1 : -1;
    this.mid.addVectors(this.man, this.feet).multiplyScalar(0.5);
    this.handBack = false;

    const { strands: st, shell: sh, backdrop: bd, sigil: sg, pillar: pl } = this;
    st.colorA.value.set(...p.hot).multiplyScalar(this.majin ? 0.75 : 0.5); st.colorB.value.set(...p.accent); st.hot.value.set(...p.hot);
    sh.porcelain.value = pc; sh.accent.value.set(...p.accent); sh.hot.value.set(...p.hot);
    bd.porcelain.value = pc; bd.accent.value.set(...p.accent).multiplyScalar(0.5); bd.hot.value.set(...p.hot).multiplyScalar(0.6); bd.deep.value.set(...p.deep);
    sg.porcelain.value = pc; sg.accent.value.set(...p.accent); sg.hot.value.set(...p.hot);
    pl.porcelain.value = pc; pl.accent.value.set(...p.accent); pl.hot.value.set(...p.hot);
    for (const m of [this.core, this.flare, this.spark, this.lens]) setCol(m, p.hot);
    for (const m of [this.dome, this.wave, ...this.rings, ...this.halves, this.whole, ...this.ticks]) setCol(m, p.accent, 1.15);
    for (const m of [this.dome2, this.wave2, this.wholeIn]) setCol(m, p.hot, 0.8);
    const cu = this.cuff.userData as unknown as SigUserData;
    if (this.majin) cu.sigColor.set(0.05, 0.048, 0.055); else cu.sigColor.set(0.75, 0.48, 0.12);
    cu.sigColor2.set(p.accent[0], p.accent[1], p.accent[2]);
    const ru = this.rocks.userData as unknown as SigUserData;
    if (this.majin) ru.sigColor.set(0.02, 0.016, 0.016); else ru.sigColor.set(0.85, 0.78, 0.6);
    ru.sigColor2.set(p.accent[0] * 0.7, p.accent[1] * 0.7, p.accent[2] * 0.7);
    d.holdAura(o.ref);
    d.showOthers(o.ref, false);
    d.dressing(false);
    bd.split.value.set(0, 0, 0);
  }

  private measure(bb: CreatureBillboard): void {
    const m = this.d.sizeOf(this.o!.ref);
    // a form can stand taller than the creature it was: the shell fits whichever is there, never shrinking
    const h = Math.max(0.7, bb.heightM * m); const w = Math.max(0.7, bb.widthM * m);
    this.h = h;
    this.r = Math.max(h * 0.62, Math.min(w, h * 1.5) * 0.52) + 0.12;
    this.chest.copy(this.feet); this.chest.y += h * 0.5;
    this.anchor.feet.copy(this.feet); this.anchor.height = h;
  }

  frame(t: number, prev: number): void {
    const o = this.o; if (o === null) return;
    this.now = t;
    const d = this.d; const hit = (x: number): boolean => prev < x && t >= x;
    const bb = d.battler(o.ref);
    if (bb === null) return;
    if (bb !== this.worn) {
      // the creature, and at the swap the form that takes its place
      this.worn = bb;
      if (!this.handBack) bb.setModelScope('cinema');
      if (t > 0) this.measure(bb);
    }
    const s = t / 1000;
    this.trainer(t, s);
    this.creature(t, s, bb, hit);
    this.camera(t);
    if (hit(T.meetMs)) d.vfx.spawnRecipe(this.fx.meet, this.at(this.spark.position, 0.01), this.at(this.spark.position, 0.01), this.spark.position, 420);
    if (hit(T.closeMs)) d.vfx.spawnRecipe(this.fx.gather, this.anchor, this.anchor, this.feet, 760);
    if (hit(T.burstMs)) d.vfx.spawnRecipe(this.fx.burst, this.anchor, this.anchor, this.feet, 900);
    if (hit(T.crackMs)) d.rig.shake(0.22, T.burstMs - T.crackMs + 60);
    if (hit(T.burstMs)) d.rig.shake(this.majin ? 0.5 : 0.28, 620);
  }

  private readonly tiny = { feet: new Vector3(), height: 0.01 };
  private at(p: Vector3, h: number): { feet: Vector3; height: number } { this.tiny.feet.copy(p); this.tiny.height = h; return this.tiny; }

  // ---- the trainer and the band ------------------------------------------------------------------------------------------

  private trainer(t: number, s: number): void {
    const d = this.d; const who = this.who;
    const w = env(t, 0, 90, T.releaseMs - 250, T.releaseMs + 150);
    if (who !== null && w > 0) d.actors.setAct(who, 'band', s, w);
    if (who === null || !d.actors.wristOf(who, true, this.wrist, this.along)) {
      this.wrist.copy(this.man).addScaledVector(this.tf, 0.3); this.wrist.y += this.size * lerp(1.1, 1.6, easeOut(seg(t, 920, 1100)));
      this.along.set(0, 1, 0);
    }
    const on = env(t, 60, 260, T.releaseMs - 100, T.releaseMs + 200);
    const beat = this.beat(t);
    const z = this.size;
    _a.copy(this.wrist).addScaledVector(this.along, -0.03 * z);
    this.cuff.position.copy(_a); this.cuff.lookAt(_b.copy(_a).add(this.along));
    this.cuff.scale.set(this.band, this.band, T.cuffWide * z); this.cuff.visible = on > 0.02;
    // the lens sits on the cuff's side the camera sees
    _b.copy(d.rig.camera.position).sub(_a); _b.addScaledVector(this.along, -_b.dot(this.along)).normalize();
    _a.addScaledVector(_b, this.band * 1.1);
    const held = t < T.sealMs ? 1 : 1 - 0.5 * seg(t, T.sealMs, T.burstMs);
    this.lens.position.copy(_a); this.lens.lookAt(_b.add(_a)); this.lens.scale.set(T.lensM * z, T.lensM * z, T.lensM * 0.5 * z); alphaOf(this.lens, on * (0.55 + 0.45 * beat) * held);
    this.flare.position.copy(_a); this.flare.quaternion.copy(d.rig.camera.quaternion); this.flare.scale.setScalar((0.2 + 0.42 * beat) * z); alphaOf(this.flare, on * (0.3 + 0.7 * beat) * held * (1 - 0.55 * seg(t, T.launchMs + 60, T.launchMs + 200)));
    // each beat, and the launch, throws a ring of light off the lens
    for (let i = 0; i < this.rings.length; i++) {
      const m = this.rings[i]!; const at = i < 2 ? T.beats[i]! : T.launchMs;
      const k = seg(t, at, at + 520);
      m.position.copy(_a); m.quaternion.copy(d.rig.camera.quaternion);
      m.scale.setScalar(0.08 + easeOut(k) * (i === 2 ? 1.5 : 0.8)); alphaOf(m, k > 0 && k < 1 ? (1 - k) * 0.9 : 0);
    }
  }

  /** The lens' heartbeat, 0..1. */
  private beat(t: number): number {
    let b = 0;
    for (let i = 0; i < T.beats.length; i++) if (t >= T.beats[i]!) b = Math.max(b, Math.exp(-(t - T.beats[i]!) / 150));
    return Math.max(b, seg(t, T.launchMs - 60, T.launchMs) * (1 - 0.35 * seg(t, T.launchMs, T.meetMs)));
  }

  // ---- the creature ---------------------------------------------------------------------------------------------------------

  private creature(t: number, s: number, bb: CreatureBillboard, hit: (x: number) => boolean): void {
    const d = this.d; const h = this.h; const r = this.r; const p = this.pal;
    const since = (t - T.burstMs) / 1000;
    const st = this.strands;
    // strands: the braid from both ends, the meeting, then round the creature and into the shell
    const fly = easeIn(seg(t, T.launchMs, T.meetMs)) * 0.35 + seg(t, T.launchMs, T.meetMs) * 0.65;
    st.from.value.copy(this.wrist); st.to.value.copy(this.chest); st.centre.value.copy(this.feet);
    st.headA.value = fly * 0.53; st.headB.value = fly * 0.53;
    st.wrap.value = seg(t, T.meetMs + 90, T.sealMs - 120);
    st.radius.value = lerp(r * 1.25, r * 0.95, seg(t, T.closeMs, T.sealMs)); st.height.value = h;
    st.arch.value = 0.35 + h * 0.18; st.width.value = lerp(0.085, 0.1, st.wrap.value); st.time.value = s;
    st.level.value = env(t, T.launchMs, T.launchMs + 80, T.sealMs - 60, T.sealMs + 200);
    st.mesh.visible = st.level.value > 0.002;
    this.spark.position.lerpVectors(this.wrist, this.chest, 0.5); this.spark.position.y += st.arch.value;
    const met = seg(t, T.meetMs - 40, T.meetMs + 420);
    this.spark.quaternion.copy(d.rig.camera.quaternion); this.spark.scale.setScalar(0.3 + 1.7 * easeOut(met)); alphaOf(this.spark, met > 0 && met < 1 ? 1 - met : 0);

    // the silhouette burns white, tightens inside the shell, and stands up out of the burst
    const burn = t < T.burstMs ? seg(t, T.meetMs, T.closeMs + 260) : 1 - easeOut(seg(t, T.burstMs + 160, T.burstMs + 800));
    bb.setGlow(burn);
    const own = d.sizeOf(this.o!.ref);
    bb.setSizeMul(own * (t < T.burstMs ? 1 - 0.12 * easeIn(seg(t, T.closeMs, T.sealMs)) : lerp(1.16, 1, easeOut(seg(t, T.burstMs, T.burstMs + 620)))));
    if (hit(T.closeMs)) bb.setPose('windup', 480);
    if (hit(T.burstMs + 260)) bb.setPose('celebrate', 900);
    if (hit(T.burstMs)) d.holdAura(null);

    // the shell
    const sh = this.shell;
    sh.centre.value.copy(this.chest); sh.size.value.set(r, Math.max(r, h * 0.66), r); sh.time.value = s;
    sh.close.value = seg(t, T.closeMs - 120, T.sealMs);
    sh.burst.value = Math.max(0, since);
    sh.crack.value = 0.16 * seg(t, T.sealMs - 60, T.sealMs) + 0.84 * easeIn(seg(t, T.crackMs, T.burstMs - 30));
    sh.tremble.value = seg(t, T.crackMs, T.burstMs) * (this.majin ? 1 : 0.35);
    sh.mesh.visible = t > T.closeMs - 120 && since < 2.6;
    const swell = seg(t, T.crackMs, T.burstMs);
    this.core.position.copy(this.chest); this.core.scale.set(r * 0.8, sh.size.value.y * 0.8, r * 0.8);
    alphaOf(this.core, t < T.burstMs ? 0.25 * seg(t, T.closeMs + 60, T.sealMs) + swell * 0.6 : Math.max(0, 1 - since / 0.2) * (this.majin ? 0.5 : 0.3));
    if (since > 0) this.core.scale.multiplyScalar(1 + easeOut(clamp01(since / 0.22)) * 1.3);

    // the floor
    const sg = this.sigil;
    const reach = Math.min(3.35, r * 2.7);
    sg.mesh.position.copy(this.feet); sg.mesh.position.y += 0.02; sg.mesh.scale.set(reach * 2, 1, reach * 2); sg.time.value = s;
    sg.grow.value = lerp(0, 1.15, easeOut(seg(t, T.meetMs, T.sealMs + 120)));
    sg.level.value = env(t, T.meetMs, T.meetMs + 160, T.releaseMs - 450, T.releaseMs + 100) * (0.8 + 0.2 * swell + Math.max(0, 1 - Math.max(0, since) / 0.5) * (since > 0 ? 0.6 : 0));
    sg.mesh.visible = sg.level.value > 0.002;

    // the world falls away and comes back
    const bd = this.backdrop;
    bd.mesh.position.copy(d.center); bd.mesh.scale.setScalar(8.4); bd.time.value = s;
    bd.level.value = env(t, 40, 280, T.releaseMs - 40, T.releaseMs + 330);
    bd.open.value = since > 0 ? lerp(1, 0.35, seg(since, 0.1, 1.2)) : 0.15 * swell;
    bd.mesh.visible = bd.level.value > 0.002;

    // the burst
    const pl = this.pillar;
    const pk = env(since, 0, 0.09, this.majin ? 0.35 : 0.6, this.majin ? 1.05 : 1.25);
    pl.mesh.position.copy(this.feet);
    const pr = r * lerp(0.35, this.majin ? 1.35 : 1.15, easeOut(seg(since, 0, 0.3))) * lerp(1, 0.55, seg(since, 0.4, 1.4));
    pl.mesh.scale.set(pr, 15, pr); pl.time.value = s; pl.level.value = pk * (this.majin ? 0.5 : 0.3); pl.mesh.visible = pk > 0.002;
    const w1 = seg(since, 0, 0.62); const w2 = seg(since, 0.12, 0.95);
    const soft = this.majin ? 1 : 0.55;
    this.blast(this.dome, w1, 0.26 * soft, 6.5); this.blast(this.dome2, w2, 0.08 * soft, 5);
    this.sweep(this.wave, w1, 7); this.sweep(this.wave2, w2, 8.5);
    this.ring(since, t);
    this.debris(t, s, since);

    // the beacons and the exposure: the room darkens to the band's own light, blows out at the burst, comes back
    const own0 = env(t, 200, 700, T.releaseMs - 300, T.releaseMs + 300);
    const flash = since > 0 ? Math.exp(-since / 0.13) : 0;
    d.beacons(own0, 0.2 + p.accent[0] * 0.5, 0.1 + p.accent[1] * 0.55, 0.07 + p.accent[2] * 0.6, 1 + own0 * (0.25 + swell + flash * 2));
    const dark = env(t, 120, 620, T.burstMs - 20, T.burstMs); const after = since > 0 ? 1 - 0.12 * (1 - seg(t, T.releaseMs - 200, T.releaseMs + 350)) : 1;
    this.grade(lerp(1, 0.7, dark) * after + flash * (this.majin ? 0.4 : 0.2), 0.5 * env(t, 0, 500, T.releaseMs - 200, T.releaseMs + 350));

    // a card battler takes its card back in the swing home, under a last flicker of light
    const swap = T.releaseMs + 200;
    if (hit(swap)) { this.handBack = true; bb.setModelScope('battle'); d.showOthers(this.o!.ref, true); }
    if (hit(T.releaseMs + 370)) d.dressing(true);
    if (t > swap - 130 && !(bb.hasBody && this.handBack)) bb.setGlow(Math.max(burn, 1 - Math.abs(t - swap) / 190));
  }

  /** A ball of light running out from the creature. */
  private blast(m: Mesh, k: number, a: number, big: number): void {
    m.position.copy(this.chest); m.scale.setScalar(this.r * 0.8 + easeOut(k) * big); alphaOf(m, k > 0 && k < 1 ? (1 - k) * (1 - k) * a : 0);
  }
  /** A ring of light running out over the floor. */
  private sweep(m: Mesh, k: number, big: number): void {
    const x = this.r * 0.6 + easeOut(k) * big;
    m.position.copy(this.feet); m.position.y += 0.1; m.scale.set(x, x, 2 - k); alphaOf(m, k > 0 && k < 1 ? (1 - k) * 0.9 : 0);
  }

  /** The band's ring behind the form, square to the camera. */
  private ring(since: number, t: number): void {
    const on = env(t, T.burstMs + 90, T.burstMs + 260, T.releaseMs - 420, T.releaseMs - 60);
    this.emblem.visible = on > 0.002;
    if (!this.emblem.visible) return;
    const cam = this.d.rig.camera;
    const size = Math.max(this.h * 0.72, this.r * 1.12);
    _a.subVectors(this.chest, cam.position).setY(0).normalize();
    this.emblem.position.copy(this.chest).addScaledVector(_a, this.r * 1.05); this.emblem.position.y += this.h * 0.14;
    this.emblem.quaternion.copy(cam.quaternion);
    this.emblem.scale.setScalar(size * easeOutBack(seg(since, 0.09, 0.5)));
    // Majin: the ring stands a moment, then cracks apart; Tenjin: it turns, whole
    const apart = this.majin ? easeOut(seg(since, 0.42, 0.62)) : 0;
    for (let i = 0; i < 2; i++) {
      const m = this.halves[i]!; const sgn = i === 0 ? 1 : -1;
      m.rotation.z = (i === 0 ? -Math.PI / 2 : Math.PI / 2) - 0.32 + sgn * apart * 0.09;
      m.position.set(sgn * (0.02 + apart * 0.15), sgn * apart * -0.11, 0);
      alphaOf(m, this.majin ? on * (0.75 + 0.25 * Math.sin(since * 21)) : 0);
    }
    const ty = this.majin ? 0 : on;
    this.whole.rotation.z = since * 0.3; alphaOf(this.whole, ty * 0.85);
    this.wholeIn.scale.setScalar(0.82); alphaOf(this.wholeIn, ty * 0.7);
    for (const m of this.ticks) alphaOf(m, ty * 0.9);
  }

  /** Majin: rubble floats up round the shell and is blown away; Tenjin: slips of porcelain and gold drift up. */
  private debris(t: number, s: number, since: number): void {
    const im = this.rocks;
    const up = seg(t, T.meetMs + 60, T.burstMs); const out = Math.max(0, since);
    im.visible = up > 0 && out < 1.5;
    if (!im.visible) return;
    for (let i = 0; i < T.debris; i++) {
      const q = this.rockSeed[i]!;
      const k = clamp01(up * 1.6 - q[3] * 0.6);
      const a = q[0] * Math.PI * 2 + s * (0.25 + q[1] * 0.5) * (this.majin ? 1 : 1.6);
      const rad = this.r * (1.35 + q[1] * 1.15) + easeOut(clamp01(out / 1.3)) * (4 + q[2] * 5);
      const size = (0.05 + q[2] * q[2] * 0.17) * easeOut(k) * (1 - seg(out, 0.5 + q[3] * 0.4, 1.45));
      if (size < 0.002) { im.setMatrixAt(i, _hide); continue; }
      const y = easeOut(k) * (0.25 + q[3] * this.h * 1.05) + Math.sin(s * 2 + q[1] * 9) * 0.05 + (this.majin ? out * (3 * q[1]) - out * out * 4 : out * 1.4);
      _o.position.set(this.feet.x + Math.cos(a) * rad, this.feet.y + Math.max(0.03, y), this.feet.z + Math.sin(a) * rad);
      _o.rotation.set(s * (1 + q[0] * 2) + out * 7, s * (0.7 + q[1]), q[2] * 6 + out * 5);
      if (this.majin) _o.scale.set(size, size * (0.8 + q[1] * 0.7), size * 0.8); else _o.scale.set(size * 0.55, size * 1.15, size * 0.16);
      _o.updateMatrix();
      im.setMatrixAt(i, _o.matrix);
    }
    im.instanceMatrix.needsUpdate = true;
  }

  // ---- the camera -----------------------------------------------------------------------------------------------------------

  private camera(t: number): void {
    const c = this.d.rig.cine; const h = this.h;
    // the distance that holds a creature of this size in a 40 degree lens, kept inside the ring
    const far = Math.min(6.4, Math.max(2.7, this.r * 2.35 + 0.9));
    const orbit = (deg: number, dist: number, up: number, out: Vector3): Vector3 => {
      const a = (deg * Math.PI) / 180 * this.s;
      return out.copy(this.feet).addScaledVector(this.f, Math.cos(a) * dist).addScaledVector(this.fr, Math.sin(a) * dist).setY(this.feet.y + up);
    };
    c.roll = 0; c.k = 1;
    if (t < T.launchMs + 40) {
      // the trainer: low, close, creeping in; at the launch it tips up after the fist
      const k = seg(t, 0, T.launchMs); const up = easeOut(seg(t, 900, T.launchMs + 40));
      c.pos.copy(this.man).addScaledVector(this.tf, (T.trainerM - 0.35 * k) * this.size).addScaledVector(this.tr, (T.trainerSideM - 0.2 * k) * this.size * -this.s);
      c.pos.y = this.man.y + this.size * lerp(1.12, 0.92, k);
      c.look.copy(this.man).addScaledVector(this.tf, 0.1); c.look.y = this.man.y + this.size * lerp(1.2, 1.42, up);
      c.fov = lerp(T.trainerFov, T.trainerFov - 3, k); c.roll = 0.05 * this.s * (1 - k);
    } else if (t < T.meetMs + 130) {
      // both of them in profile, the light between them: the camera falls back and slides after it
      const k = easeOut(seg(t, T.launchMs + 40, T.meetMs + 130));
      const wide = Math.max(4.1, far * 1.05);
      c.pos.copy(this.mid).addScaledVector(this.f, lerp(wide * 0.86, wide, k)).addScaledVector(this.fr, lerp(0.9, -0.35, k) * this.s);
      c.pos.y = this.feet.y + lerp(0.85, 1.25, k);
      c.look.copy(this.mid).addScaledVector(this.fr, lerp(0.5, -0.3, k) * this.s); c.look.y = this.feet.y + Math.max(0.95, h * 0.55);
      c.fov = 46;
    } else if (t < T.burstMs) {
      // in on the creature and round it while the shell closes, then still
      const k = seg(t, T.meetMs + 130, T.sealMs); const e = k * k * (3 - 2 * k); const hold = seg(t, T.sealMs, T.burstMs);
      orbit(lerp(58, 14, e) - 4 * hold, lerp(far * 1.3, far * 1.18, e) - 0.45 * easeIn(hold), lerp(h * 0.95 + 0.35, 0.42, e), c.pos);
      c.look.copy(this.chest); c.look.y += lerp(0.05, 0.02, e) * h;
      c.fov = lerp(44, 41, e) - 4 * easeIn(hold); c.roll = lerp(-0.05, 0, e) * this.s;
    } else {
      // thrown back by the burst, then a low slow look up at the form
      const kick = easeOut(seg(t, T.burstMs, T.burstMs + 340)); const k = seg(t, T.burstMs + 200, T.releaseMs + 400); const e = k * k * (3 - 2 * k);
      orbit(lerp(10, -26, e), lerp(far * 1.18 - 0.45, far * 1.42, kick) - far * 0.42 * e, lerp(0.42, 0.34 + h * 0.1, e), c.pos);
      c.look.copy(this.chest); c.look.y += h * lerp(0.02, 0.1, kick);
      // the form stands right of the middle: its name is laid over the lower left (client BondCinematic)
      _a.subVectors(this.chest, c.pos).setY(0).normalize();
      const aside = this.r * 0.75 * easeOut(seg(t, T.burstMs + 150, T.heroMs + 250));
      c.look.x += _a.z * aside; c.look.z -= _a.x * aside;
      c.fov = lerp(37, 46, kick) - 5 * e; c.roll = 0.045 * this.s * Math.sin(kick * Math.PI);
      const home = seg(t, T.releaseMs, T.totalMs);
      c.k = 1 - home * home * (3 - 2 * home);
    }
  }

  end(): void {
    const bb = this.worn;
    if (bb !== null && !bb.isDisposed) {
      bb.setGlow(0);
      bb.setSizeMul(this.d.sizeOf(this.o!.ref));
      bb.setModelScope('battle');
    }
    this.worn = null;
    this.o = null;
    this.hideAll();
  }

  private hideAll(): void {
    for (const m of [this.strands.mesh, this.shell.mesh, this.backdrop.mesh, this.sigil.mesh, this.pillar.mesh, this.rocks, this.cuff]) m.visible = false;
    for (const m of [this.core, this.dome, this.dome2, this.wave, this.wave2, this.spark, this.lens, this.flare, ...this.rings]) alphaOf(m, 0);
    this.emblem.visible = false;
  }

  dispose(): void {
    for (const m of [this.strands.mesh, this.shell.mesh, this.sigil.mesh]) {
      m.geometry.dispose();
      (m.material as { dispose(): void }).dispose();
    }
    for (const g of this.halfGeo) g.dispose();
    this.rocks.dispose();
  }
}
