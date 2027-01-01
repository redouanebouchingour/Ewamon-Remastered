/**
 * A signature move's film: the staged sequence that plays the first time a battler uses its signature move in a battle, with
 * camera shots of its own (stage/cinema.ts `film`). Every later use is the move's effect in front of the battle camera
 * (stage/signature.ts), as it always was.
 *
 * Every film runs on one clock (ms; the client's `FILM_MS` in `battle/signatures.ts` holds the same beats):
 *
 *   0     the cut-in band with the portrait and the name; behind it the world of the film comes up and the lens goes in
 *   1100  the charge begins: the body's `signature` clip starts here (3.6 s), and the film's sound
 *   2700  the release
 *   3200  the impact: the damage frame. A move of several hits lands one every 220 ms from here
 *   4300  the lens goes home, there at 4900
 *   5000  over
 *
 * `Film` does what all of them share: who stands where, whose body is worn, the clip held on the clock, the world's exposure, and
 * giving everything back however it ends. A film writes its shots and its pieces in `shoot`, and owns nothing the base lends.
 *
 * A film is built and compiled only for a battle in which somebody knows its move (`Cinema.prepareFilms`), and let go of after.
 */
import { Group, Vector3 } from 'three/webgpu';
import type { Bone, Object3D } from 'three/webgpu';
import type { BattlerRef } from '../../contracts.js';
import type { CreatureBillboard } from '../../sprites/billboard.js';
import type { CinemaDeps, CinemaSequence, CinemaSet, Grade } from '../cinema.js';
import { lerp, seg } from '../signatureKit.js';
import type { SequenceVfxRecipe } from '../vfx.js';

export const FILM = Object.freeze({
  leadMs: 1100, releaseMs: 2700, impactMs: 3200, homeMs: 4300, totalMs: 5000,
  /** this long after the lens set out for home the people, the ring's posts and what stood in the sky are back: sooner and one of them may stand right before it */
  backMs: 420,
  /** the gap between the hits of a move that has several (the client's MULTI_HIT_GAP_MS) */
  hitGapMs: 220,
  /** the body's own clip: from `leadMs`, this long */
  clip: 'signature', clipMs: 3600,
  /** a film's sky is a sphere of this radius (m) round the arena's middle; every camera position stays `clearM` inside it */
  skyM: 8.6, clearM: 7.7,
});

export interface FilmOptions {
  readonly from: BattlerRef;
  readonly to: BattlerRef;
  readonly clock?: (() => number) | null;
}

/** Whether the beat at `ms` falls in this frame. */
export type Hit = (ms: number) => boolean;

export const smooth = (x: number): number => x * x * (3 - 2 * x);
export const UP: Readonly<Vector3> = new Vector3(0, 1, 0);

const _v = new Vector3();
/** A film's own sky and floor stand by now. */
const SKY_IN_MS = 400;

export abstract class Film implements CinemaSequence {
  readonly root = new Group();
  readonly totalMs = FILM.totalMs;
  /** When the foe comes back into the picture (it is out of the way of the shots of the charge until then). */
  protected readonly foeMs: number = 2550;
  /** The clip the body plays from `leadMs`; a rig without it plays its `windup`, then its `lunge` or `celebrate` at the release. */
  protected readonly clip: string = FILM.clip;
  protected readonly strikes: 'lunge' | 'windup' = 'lunge';
  /** Whether the user's battle-form aura (stage/aura.ts) burns on in the film. False: it is out until the lens is on its way home. */
  protected readonly aura: boolean = true;

  /** the user's height, the foe's, and how far apart they stand (m) */
  protected h = 2; protected dh = 1.6; protected dist = 5.5;
  /** the side (along `rt`) the battle camera stands on, -1 or 1: keep the lens there and left stays left from cut to cut */
  protected s = 1;
  /** the feet of the user and of the foe, and the middle between them */
  protected readonly A = new Vector3(); protected readonly D = new Vector3(); protected readonly mid = new Vector3();
  /** the way to the foe (unit, level) and the user's own right */
  protected readonly fw = new Vector3(); protected readonly rt = new Vector3();
  /** anchors for `vfx` recipes: on the user, on the foe, and a point (`pointAt`) */
  protected readonly onUser = { feet: new Vector3(), height: 2 };
  protected readonly onFoe = { feet: new Vector3(), height: 1.6 };
  /** the user's body and the foe's, this frame (the foe's may have gone) */
  protected user!: CreatureBillboard;
  protected foe: CreatureBillboard | null = null;

  private o: FilmOptions | null = null;
  private now = 0;
  private worn: CreatureBillboard | null = null;
  private driven = false;
  private handBack = false;
  private readonly bones = new Map<string, Bone | null>();
  private readonly spot = { feet: new Vector3(), height: 0.01 };

  constructor(protected readonly d: CinemaDeps, private readonly gradeOf: Grade, protected readonly set: CinemaSet, name: string) {
    this.root.name = `ewa:cinema-film-${name}`;
    this.root.visible = false;
  }

  /** The film's own frame at `t`: its pieces, its light (`grade`) and its shot (`d.rig.cine`). `hit(ms)`: a beat falls in this frame. */
  protected abstract shoot(t: number, hit: Hit): void;
  /** Places what holds still for the whole film (the battlers' places are known). */
  protected abstract open(): void;
  /** Hides everything it shows. Called at the end, and once by its own constructor when it is built. */
  protected abstract hideAll(): void;
  abstract dispose(): void;

  /** Whether both trainers are out of the picture now: from the start until the lens is on its way home. */
  get alone(): boolean { return this.o !== null && this.now < FILM.homeMs + FILM.backMs; }

  begin(o: FilmOptions): void {
    this.o = o; this.now = 0; this.handBack = false; this.driven = false; this.worn = null; this.bones.clear();
    const d = this.d; const a = d.battler(o.from)!; const b = d.battler(o.to)!;
    this.user = a; this.foe = b;
    a.feet(this.A); b.feet(this.D);
    this.h = Math.max(1.2, a.heightM * d.sizeOf(o.from)); this.dh = Math.max(0.6, b.heightM * d.sizeOf(o.to));
    this.fw.subVectors(this.D, this.A).setY(0); this.dist = Math.max(2, this.fw.length()); this.fw.normalize();
    this.rt.set(-this.fw.z, 0, this.fw.x);
    this.mid.addVectors(this.A, this.D).multiplyScalar(0.5);
    this.s = _v.subVectors(d.rig.camera.position, this.mid).dot(this.rt) >= 0 ? 1 : -1;
    this.onUser.feet.copy(this.A); this.onUser.height = this.h; this.onFoe.feet.copy(this.D); this.onFoe.height = this.dh;
    d.showOthers(o.from, false);
    b.setModelScope('cinema');        // the lens goes round the foe as well: a flat card would show
    d.dressing(false); d.clearing(true);
    if (!this.aura) d.holdAura(o.from);
    this.root.visible = true;
    this.open();
  }

  frame(t: number, prev: number): void {
    const o = this.o; if (o === null) return;
    const d = this.d; this.now = t;
    const hit: Hit = (x) => prev < x && t >= x;
    const bb = d.battler(o.from);
    if (bb === null) return;
    if (bb !== this.worn) { this.worn = bb; this.bones.clear(); if (!this.handBack) bb.setModelScope('cinema'); }
    this.user = bb; this.foe = d.battler(o.to);
    this.act(t, hit);
    const c = d.rig.cine; c.k = 1; c.roll = 0;
    this.shoot(t, hit);
    // in from the battle pose behind the band, and home at the end
    if (t < FILM.leadMs) c.k *= smooth(seg(t, 0, 420));
    if (t > FILM.homeMs) c.k *= 1 - smooth(seg(t, FILM.homeMs, FILM.totalMs - 100));
    // never out of the sky, never under the ground
    _v.subVectors(c.pos, d.center).setY(0); const r = _v.length();
    if (r > FILM.clearM) { _v.multiplyScalar(FILM.clearM / r); c.pos.x = d.center.x + _v.x; c.pos.z = d.center.z + _v.z; }
    // (high up the sky is nearer: a dome, not a wall)
    _v.subVectors(c.pos, d.center); if (_v.length() > FILM.clearM + 0.5) c.pos.copy(d.center).add(_v.setLength(FILM.clearM + 0.5));
    c.pos.y = Math.max(c.pos.y, Math.min(this.A.y, this.D.y) + 0.08);
    this.last(t);
  }

  /** After the shot stands (`rig.cine` is final): what is laid over the lens. */
  protected last(_t: number): void {}

  private act(t: number, hit: Hit): void {
    const d = this.d; const bb = this.user;
    const at = (t - FILM.leadMs) / 1000;
    if (at >= 0 && at * 1000 <= FILM.clipMs) {
      this.driven = this.pose(at);
      if (!this.driven && hit(FILM.releaseMs - 110)) bb.setPose(this.strikes, 620);
    } else if (this.driven) { bb.rigPlayer?.drive(null, 0); this.driven = false; }
    if (hit(SKY_IN_MS)) d.edge(false);
    if (hit(this.foeMs)) this.foe?.setShown(true);
    if (hit(FILM.homeMs + FILM.backMs)) { this.handBack = true; d.showOthers(null, true); d.dressing(true); d.clearing(false); if (!this.aura) d.holdAura(null); }
    if (hit(FILM.homeMs + 160)) d.edge(true);
    if (this.handBack && !this.driven && bb.modelScope === 'cinema') bb.setModelScope('battle');
    if (this.handBack && this.foe !== null && this.foe.modelScope === 'cinema') this.foe.setModelScope('battle');
  }

  /** Holds the body in its clip, `s` seconds after the charge began; false when the rig has none. A film may hold other clips instead. */
  protected pose(s: number): boolean { return this.user.rigPlayer?.drive(this.clip, s) ?? false; }

  // ---- what a film works with ------------------------------------------------------------------------------------------------

  /** A place in the user's own terms: `along` towards the foe, `side` towards the lens' side, `up` off its feet (m). */
  protected at(along: number, side: number, up: number, out: Vector3): Vector3 {
    return out.copy(this.A).addScaledVector(this.fw, along).addScaledVector(this.rt, side * this.s).setY(this.A.y + up);
  }

  /** Where joint `name` of the user's body is now (world); false, and `out` untouched, without a body or that joint. */
  protected joint(name: string, out: Vector3): boolean {
    let b = this.bones.get(name);
    if (b === undefined) {
      const all = this.user.rigPlayer?.mesh.skeleton.bones;
      if (all === undefined) return false;
      b = all.find((x) => x.name === name) ?? null;
      this.bones.set(name, b);
    }
    if (b === null) return false;
    b.updateWorldMatrix(true, false);
    out.setFromMatrixPosition(b.matrixWorld);
    return true;
  }

  /** The user's head: its joint, or where a head of its height is. */
  protected headAt(out: Vector3): Vector3 {
    if (this.joint('head', out)) return out;
    return out.copy(this.A).setY(this.A.y + this.h * 0.82);
  }

  /** Particles on the user, on the foe or at a point. */
  protected burst(r: SequenceVfxRecipe, where: 'user' | 'foe' | Vector3, ms: number): void {
    const a = where === 'user' ? this.onUser : where === 'foe' ? this.onFoe : this.spot;
    if (typeof where !== 'string') this.spot.feet.copy(where);
    this.d.vfx.spawnRecipe(r, a, a, a.feet, ms);
  }

  /**
   * The world's light while the film lasts: `dark` 0..1 how far its own night is in (the zone's shadow tint leaves with it),
   * `exposure` x the zone's own at dark 1, `vignette` at dark 1.
   */
  protected grade(dark: number, exposure: number, vignette = 0.5): void {
    if (this.d.post?.staged !== undefined) this.d.post.staged.dark = dark;
    this.gradeOf(lerp(1, exposure, dark), vignette * dark);
  }

  end(): void {
    const bb = this.worn; const foe = this.o === null ? null : this.d.battler(this.o.to);
    if (bb !== null && !bb.isDisposed) { if (this.driven) bb.rigPlayer?.drive(null, 0); bb.setGlow(0); bb.setModelScope('battle'); }
    if (foe !== null && !foe.isDisposed) { foe.setGlow(0); foe.setModelScope('battle'); }
    if (this.d.post?.staged !== undefined) this.d.post.staged.dark = 0;
    this.d.clearing(false); this.d.edge(true);
    if (!this.aura) this.d.holdAura(null);
    this.worn = null; this.o = null; this.driven = false;
    this.root.visible = false;
    this.hideAll();
  }

  /** Every object the film draws, shown or not (its compile). */
  get drawn(): Object3D { return this.root; }
}
