/**
 * Two trainers face off: the opening of a trainer, league or player battle (the client's `battle/faceoff.ts` holds the
 * same beats and lays the names over it). ms from the battle's first frame:
 *
 *   0     cut to the foe, low and close, the camera sliding past them; they level an arm at you (260). Light in their
 *         lead's type colour winds up round them and the world goes dark behind
 *   980   whip to the player's own trainer, from the other side, in their lead's colour
 *   1760  over the player's shoulder, the foe across the ring. Both wind up; two streams of light leave them and run at
 *         each other over the ring
 *   2140  they meet: a blade of light stands between the two, a shock ring runs out, the camera is thrown
 *   2220  both orbs leave the hands (`SendOut`), landing at 2660 as the creatures burst out (the timeline's switch-ins)
 *   2660  the camera swings up and round to the battle pose, there at 3260
 */
import { Color, Group, Vector3 } from 'three/webgpu';
import type { Mesh } from 'three/webgpu';
import { trainerScale } from './cinema.js';
import type { CinemaDeps, CinemaSequence, CinemaSet, Grade } from './cinema.js';
import { Strands } from './cinemaKit.js';
import type { Backdrop, Pillar } from './cinemaKit.js';
import { PH, alphaOf, easeOut, env, lerp, recipe, seg } from './signatureKit.js';
import { hexToLinearInto } from '../sprites/typeColors.js';
import type { SequenceVfxRecipe } from './vfx.js';

export const FACEOFF = Object.freeze({
  foeMs: 0, pointMs: 260, ownMs: 980, ringMs: 1760, clashMs: 2140,
  /** the creatures burst out (the client's timeline starts its switch-ins here) */
  landMs: 2660, totalMs: 3260,
  /** the throw: the wind-up and the flight, landing at `landMs` */
  throwMs: 900,
  closeM: 1.95, closeFov: 37, shoulderFov: 33,
});
const T = FACEOFF;

export interface FaceoffOptions {
  /** each side's lead type colour (hex) */
  readonly colors: readonly [string, string];
  readonly clock?: (() => number) | null;
}

const SIDES = [0, 1] as const;
const _a = new Vector3();
const _c = new Color();

export class Faceoff implements CinemaSequence {
  readonly root = new Group();
  readonly totalMs = T.totalMs;
  private readonly backdrop: Backdrop;
  private readonly auras: readonly [Strands, Strands] = [new Strands(), new Strands()];
  private readonly stream = new Strands();
  private readonly blade: Pillar;
  private readonly orb: Mesh; private readonly wave: Mesh; private readonly wave2: Mesh; private readonly burst: Mesh;
  private readonly spot: readonly [Vector3, Vector3] = [new Vector3(), new Vector3()];
  private readonly hand: readonly [Vector3, Vector3] = [new Vector3(), new Vector3()];
  private readonly col: readonly [Vector3, Vector3] = [new Vector3(), new Vector3()];
  /** each trainer's size against a grown one */
  private readonly size: [number, number] = [1, 1];
  private readonly mid = new Vector3();
  /** from the player's trainer to the foe, and its right */
  private readonly f = new Vector3(); private readonly r = new Vector3();
  private clash: SequenceVfxRecipe = recipe('cine_clash', []);
  private readonly tiny = { feet: new Vector3(), height: 0.01 };

  constructor(private readonly d: CinemaDeps, private readonly grade: Grade, set: CinemaSet) {
    const k = d.kit;
    this.backdrop = set.backdrop; this.blade = set.pillar;
    this.root.name = 'ewa:cinema-faceoff';
    this.orb = set.flares.mesh('clash');
    this.burst = k.glowMesh(k.ball, 'ewa:cinema:clash-dome', '#ffffff', 1, 1);
    this.wave = k.glowMesh(k.ring, 'ewa:cinema:clash-wave', '#ffffff', 1.6, 0.2);
    this.wave2 = k.glowMesh(k.ringThin, 'ewa:cinema:clash-wave2', '#ffffff', 1.6, 0);
    this.wave.rotation.x = Math.PI / 2;
    this.root.add(this.auras[0].mesh, this.auras[1].mesh, this.stream.mesh, this.orb, this.burst, this.wave, this.wave2);
    this.hideAll();
  }

  begin(o: FaceoffOptions): void {
    const d = this.d;
    for (const s of [0, 1] as const) {
      hexToLinearInto(o.colors[s], _c);
      // a dark type still lights the ring: every colour is brought to the same brightness
      const l = Math.max(_c.r, _c.g, _c.b, 0.05);
      this.col[s].set(_c.r, _c.g, _c.b).multiplyScalar(2 / l);
      d.trainerSpot(s, this.spot[s]);
      const id = d.trainerId(s);
      if (id !== null && d.actors.feetOf(id, _a) !== null) this.spot[s].y = _a.y;
      this.size[s] = trainerScale(d.actors, id);
      const au = this.auras[s];
      au.colorA.value.copy(this.col[s]); au.colorB.value.copy(this.col[s]); au.hot.value.copy(this.col[s]).multiplyScalar(0.6).addScalar(1.2);
      au.centre.value.copy(this.spot[s]); au.from.value.copy(this.spot[s]); au.to.value.copy(this.spot[s]); au.to.value.x += 1;   // a braid straight up has no side to turn on
      au.wrap.value = 1; au.headA.value = 1; au.headB.value = 1; au.width.value = 0.045;
    }
    this.f.subVectors(this.spot[1], this.spot[0]).setY(0).normalize();
    this.r.set(-this.f.z, 0, this.f.x);
    this.mid.addVectors(this.spot[0], this.spot[1]).multiplyScalar(0.5); this.mid.y = d.center.y;
    this.stream.colorA.value.copy(this.col[0]); this.stream.colorB.value.copy(this.col[1]); this.stream.hot.value.set(1.9, 1.8, 1.7);
    this.stream.wrap.value = 0; this.stream.arch.value = 0.15; this.stream.width.value = 0.085;
    this.blade.porcelain.value = 0; this.blade.hot.value.set(3, 2.9, 2.7); this.blade.accent.value.copy(this.col[0]).add(this.col[1]).multiplyScalar(0.5);
    this.clash = { ...recipe('cine_clash', [
      PH({ motion: 'burst', count: 130, color: o.colors[0], color2: '#ffffff', shape: 'streak', size: 0.17, sizeEnd: 0.1, lifeMs: 620, spreadMs: 40, speed: 8, drag: 1.6, height: 0, intensity: 3 }),
      PH({ motion: 'burst', count: 130, color: o.colors[1], color2: '#ffffff', shape: 'streak', size: 0.17, sizeEnd: 0.1, lifeMs: 620, spreadMs: 40, speed: 8, drag: 1.6, height: 0, intensity: 3 }),
    ], 1), chroma: { amount: 0.016, ms: 200 } };
    d.showOthers(null, false);
    d.dressing(false);
    this.backdrop.accent2.value.copy(this.col[1]).multiplyScalar(0.95);
  }

  frame(t: number, prev: number): void {
    const d = this.d; const s = t / 1000; const hit = (x: number): boolean => prev < x && t >= x;
    if (hit(T.landMs - T.throwMs)) { d.sendOut(0, T.throwMs); d.sendOut(1, T.throwMs); }
    if (hit(T.landMs)) d.showOthers(null, true);
    if (hit(T.landMs + 430)) d.dressing(true);     // the lamps stand in the swing's way until then
    if (hit(T.clashMs)) { this.tiny.feet.copy(this.orb.position); d.vfx.spawnRecipe(this.clash, this.tiny, this.tiny, this.orb.position, 620); d.rig.shake(0.4, 420); }

    for (const i of SIDES) {
      const id = d.trainerId(i);
      const at = i === 1 ? T.pointMs : T.ownMs + 90;
      if (id !== null && t < T.landMs - T.throwMs) d.actors.setAct(id, 'point', Math.max(0, t - at) / 1000, seg(t, at, at + 60));
      const hand = this.hand[i];
      if (id === null || !d.actors.wristOf(id, false, hand)) { hand.copy(this.spot[i]); hand.y += 1.1 * this.size[i]; }
      const au = this.auras[i];
      au.time.value = s * 1.3; au.radius.value = 0.8 * this.size[i]; au.height.value = 2 * this.size[i];
      // the light whips up round them as the camera comes in, then thins out and leaves the face
      const from = i === 1 ? 0 : T.ownMs; const till = i === 1 ? T.ownMs : T.ringMs;
      au.level.value = env(t, from - 1, from + 90, till - 30, till) * lerp(0.75, 0.13, seg(t, from + 220, from + 520));
      au.mesh.visible = au.level.value > 0.002;
    }

    const run = seg(t, T.ringMs + 40, T.clashMs); const after = (t - T.clashMs) / 1000;
    const st = this.stream;
    st.from.value.copy(this.hand[0]); st.to.value.copy(this.hand[1]); st.time.value = s * 1.6;
    const reach = 0.52 * run * (0.5 + 0.5 * run);
    st.headA.value = reach; st.headB.value = reach;
    st.level.value = env(t, T.ringMs + 40, T.ringMs + 90, T.clashMs + 180, T.landMs - 60);
    st.mesh.visible = st.level.value > 0.002;

    this.orb.position.lerpVectors(this.hand[0], this.hand[1], 0.5); this.orb.position.y = Math.max(this.orb.position.y, this.mid.y + 0.9);
    const k = seg(after, 0, 0.5);
    this.orb.quaternion.copy(d.rig.camera.quaternion); this.orb.scale.setScalar(0.5 + 1.7 * easeOut(seg(after, 0, 0.12)) - 1.1 * k); alphaOf(this.orb, after > 0 && k < 1 ? 1 - k : 0);
    this.burst.position.copy(this.orb.position); this.burst.scale.setScalar(0.3 + 4.2 * easeOut(k)); alphaOf(this.burst, after > 0 && k < 1 ? (1 - k) * (1 - k) * 0.12 : 0);
    this.wave.position.copy(this.mid); this.wave.position.y += 0.12; this.wave.scale.set(0.3 + 5.5 * easeOut(k), 0.3 + 5.5 * easeOut(k), 1); alphaOf(this.wave, after > 0 && k < 1 ? (1 - k) * 0.6 : 0);
    // the second ring stands upright, square to the line between them: the wall they push against
    this.wave2.position.copy(this.orb.position); this.wave2.lookAt(_a.copy(this.orb.position).add(this.f)); this.wave2.scale.setScalar(0.2 + 2.6 * easeOut(k)); alphaOf(this.wave2, after > 0 && k < 1 ? (1 - k) * 0.9 : 0);
    const bl = env(after, 0, 0.05, 0.16, 0.55);
    this.blade.mesh.position.copy(this.mid); this.blade.mesh.scale.set(0.34 * bl + 0.02, 9, 0.34 * bl + 0.02); this.blade.time.value = s; this.blade.level.value = bl; this.blade.mesh.visible = bl > 0.002;

    // the dark behind each trainer, in their colour
    const own = t >= T.ownMs; const c = this.col[own ? 0 : 1]; const bd = this.backdrop;
    // over the shoulder the sky is split between the two of them
    const both = t >= T.ringMs;
    bd.level.value = 1 - seg(t, T.landMs + 40, T.landMs + 330);
    if (both) bd.split.value.copy(this.r); else bd.split.value.set(0, 0, 0);
    bd.time.value = s * 1.7; bd.porcelain.value = 0; bd.open.value = 0.6;
    bd.deep.value.copy(c).multiplyScalar(0.02); bd.accent.value.copy(c).multiplyScalar(0.95); bd.hot.value.copy(c).multiplyScalar(0.5).addScalar(0.3);
    bd.mesh.position.copy(both ? this.mid : this.spot[own ? 0 : 1]); bd.mesh.scale.setScalar(both ? 11 : 6); bd.mesh.visible = bd.level.value > 0.002;
    const tint = env(t, 0, 200, T.landMs - 100, T.totalMs) * 0.6; const flash = after > 0 ? Math.exp(-after / 0.12) : 0;
    d.beacons(tint, 0.3 + c.x * 0.4, 0.3 + c.y * 0.4, 0.3 + c.z * 0.4, 1 + tint * 0.4 + flash * 2);
    this.grade(lerp(1, 0.86, env(t, 0, 100, T.landMs - 200, T.landMs + 300)) + flash * 0.3, 0.42 * env(t, 0, 100, T.landMs, T.totalMs));
    this.camera(t);
  }

  private camera(t: number): void {
    const c = this.d.rig.cine; c.k = 1; c.roll = 0;
    if (t < T.ringMs) {
      const own = t >= T.ownMs; const at = this.spot[own ? 0 : 1]; const dir = own ? 1 : -1; const z = this.size[own ? 0 : 1];
      const u = seg(t, own ? T.ownMs : 0, own ? T.ringMs : T.ownMs);
      // the slide: fast in, then almost still
      const e = 1 - Math.pow(1 - u, 4); const side = z * lerp(2.3, 0.52, e) * (own ? -1 : 1);
      c.pos.copy(at).addScaledVector(this.f, dir * z * (T.closeM - 0.35 * u)).addScaledVector(this.r, side);
      c.pos.y = at.y + z * lerp(0.82, 1, u);
      c.look.copy(at).addScaledVector(this.r, side * 0.12); c.look.y = at.y + z * 1.2;
      c.fov = lerp(48, T.closeFov, e); c.roll = lerp(0.16, 0.05, e) * (own ? -1 : 1);
      return;
    }
    // over the shoulder; thrown back by the clash; then up and round to the battle pose
    const u = seg(t, T.ringMs, T.landMs); const kick = easeOut(seg(t, T.clashMs, T.clashMs + 200)) * (1 - seg(t, T.clashMs + 200, T.landMs));
    const z = this.size[0];
    c.pos.copy(this.spot[0]).addScaledVector(this.f, z * (-1.7 - 0.35 * easeOut(u)) - 0.35 * kick).addScaledVector(this.r, 0.72 * z);
    c.pos.y = this.spot[0].y + z * 1.45 + 0.2 * u;
    c.look.copy(this.mid).addScaledVector(this.r, 0.12); c.look.y = this.mid.y + 0.95;
    c.fov = T.shoulderFov + 6 * kick;
    const home = seg(t, T.landMs, T.totalMs);
    c.k = 1 - home * home * (3 - 2 * home);
  }

  end(): void { this.hideAll(); }

  private hideAll(): void {
    for (const m of [this.backdrop.mesh, this.auras[0].mesh, this.auras[1].mesh, this.stream.mesh, this.blade.mesh]) m.visible = false;
    for (const m of [this.orb, this.burst, this.wave, this.wave2]) alphaOf(m, 0);
  }

  dispose(): void {
    for (const m of [this.auras[0].mesh, this.auras[1].mesh, this.stream.mesh]) {
      m.geometry.dispose();
      (m.material as { dispose(): void }).dispose();
    }
  }
}
