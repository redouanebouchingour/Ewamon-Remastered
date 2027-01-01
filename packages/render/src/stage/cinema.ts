/**
 * Staged battle sequences: the camera leaves the battle pose and cuts between shots inside the arena while the 3D
 * trainers and creatures act. Three of them: a trainer's Majin / Tenjin transformation (stage/transformation.ts), the
 * face-off that opens a battle between two trainers (stage/faceoff.ts) and the films of the signature moves
 * (stage/films/). One plays at a time.
 *
 * What a sequence borrows it gives back exactly, however it ends (its total, `stop()`, a battle torn down): the rig's
 * staged shot (`rig.cine`), the post exposure and vignette, the beacons' colour, the battlers' body, glow, size and
 * visibility. Every camera position stays inside the ring's clear disc, so a hall's walls and a zone's trees never
 * come between the camera and its subject. Its clock is the battle timeline's (`clock`), so sound, HUD and picture agree.
 */
import { Group, Matrix4, Vector3 } from 'three/webgpu';
import type { BufferGeometry, Material, Object3D, UniformNode } from 'three/webgpu';
import type { BattlerRef } from '../contracts.js';
import type { DioramaRig } from '../camera/rig.js';
import type { CreatureBillboard } from '../sprites/billboard.js';
import type { CharacterPool } from './actors.js';
import { Backdrop, Flares, Pillar } from './cinemaKit.js';
import type { CinemaPalette } from './cinemaKit.js';
import { Faceoff } from './faceoff.js';
import type { FaceoffOptions } from './faceoff.js';
import { FILMS } from './films/index.js';
import type { Film, FilmOptions } from './films/film.js';
import type { SigKit } from './signatureKit.js';
import { Transformation } from './transformation.js';
import type { TransformOptions } from './transformation.js';
import type { VfxSystem } from './vfx.js';

/** What the stage lends a sequence. */
export interface CinemaDeps {
  readonly parent: Object3D;
  readonly kit: SigKit;
  readonly vfx: VfxSystem;
  readonly rig: DioramaRig;
  readonly actors: CharacterPool;
  readonly post: { readonly exposure: UniformNode<'float', number>; readonly vignette: UniformNode<'float', number>; readonly staged?: { dark: number } } | null;
  /** the creature standing at `ref` now (a transformation swaps it for the form's in the middle) */
  battler(ref: BattlerRef): CreatureBillboard | null;
  /** its size factor (layout and Gigantify) */
  sizeOf(ref: BattlerRef): number;
  /** shows or hides every battler but `except` (null: all of them) */
  showOthers(except: BattlerRef | null, on: boolean): void;
  /** the unit direction the battler of `side` faces (toward the foe) */
  facing(side: 0 | 1, out: Vector3): Vector3;
  trainerSpot(side: 0 | 1, out: Vector3): Vector3;
  readonly center: Vector3;
  /** the actor standing as `side`'s trainer (null: nobody does) */
  trainerId(side: 0 | 1): string | null;
  /** the beacons' light: tinted by `k` toward the linear colour (r, g, b), at `gain` x their own intensity */
  beacons(k: number, r: number, g: number, b: number, gain: number): void;
  /** an orb from `side`'s trainer to each of its creatures' places: the wind-up, then the flight, `ms` in all */
  sendOut(side: 0 | 1, ms: number): void;
  /** shows or hides the ring's posts, ropes, lamps and onlookers: a close shot has its subject alone */
  dressing(on: boolean): void;
  /** takes the zone's own lamps, fences, bushes and trees out of a film's sky, and brings them back (calling it twice is harmless) */
  clearing(on: boolean): void;
  /** the stone edge of the ring: a film's own floor runs on over it */
  edge(on: boolean): void;
  /** compiles an object's programs before it shows (absent: its first frame does) */
  readonly compile?: (o: Object3D) => Promise<void>;
  /** keeps the battle-form aura of `ref` dark (it lights with the burst); null = none held */
  holdAura(ref: BattlerRef | null): void;
}

/** One sequence, as the cinema runs it. */
export interface CinemaSequence {
  readonly root: Group;
  readonly totalMs: number;
  /** `t`, `prev`: this and the last frame's ms; a beat at x fires when prev < x <= t */
  frame(t: number, prev: number): void;
  end(): void;
}

/** The world's exposure (x the zone's own) and vignette for this frame. */
export type Grade = (exposure: number, vignette: number) => void;

/** The pieces the sequences share. */
export interface CinemaSet { readonly backdrop: Backdrop; readonly pillar: Pillar; readonly flares: Flares }

export const PALETTES: Readonly<Record<'majin' | 'tenjin' | 'majin_gold', CinemaPalette>> = Object.freeze({
  // no blue in the crimson: with it, bloom and the tone map lift it to pink (aura.ts)
  majin: { hot: [3.4, 1.15, 0.35], accent: [2.3, 0.05, 0.0], deep: [0.075, 0.004, 0.003], spark: [3, 0.5, 0.05] },
  tenjin: { hot: [3.0, 2.2, 0.95], accent: [2.0, 0.92, 0.1], deep: [0.012, 0.018, 0.085], spark: [3, 2.1, 0.7] },
  majin_gold: { hot: [3.4, 2.9, 1.3], accent: [2.4, 1.35, 0.06], deep: [0.07, 0.035, 0.003], spark: [1.2, 2.2, 3.2] },
});

/** The head joint of a grown trainer (m above the feet): every height and distance in a trainer's shot is written for it. */
export const TRAINER_HEAD_M = 1.17;

const _head = new Vector3();
const _feet = new Vector3();

/** A trainer's size against a grown one (a child about 0.84), read off its body at a sequence's start; 1 without a body. */
export function trainerScale(actors: CharacterPool, id: string | null): number {
  const head = id === null ? undefined : actors.meshOf(id)?.skeleton.getBoneByName('head');
  if (head === undefined || actors.feetOf(id!, _feet) === null) return 1;
  const k = (head.getWorldPosition(_head).y - _feet.y) / TRAINER_HEAD_M;
  return Number.isFinite(k) ? Math.min(1.4, Math.max(0.6, k)) : 1;
}

const _m = new Matrix4();
const _v = new Vector3();
const _axis = new Vector3();
/** The left sleeve's radius against its forearm's length, by body (null: the body tells nothing). */
const sleeves = new WeakMap<BufferGeometry, number | null>();

/**
 * How far (m) the left sleeve or wrist reaches from the forearm's axis just above the wrist, so a band sits round it and
 * not inside it: a bare wrist is about 3 cm, a wide cuff 10. Read once per body from its bind pose; 0 without one.
 */
export function wristRadius(actors: CharacterPool, id: string | null): number {
  const mesh = id === null ? null : actors.meshOf(id);
  if (mesh === null) return 0;
  const bones = mesh.skeleton.bones;
  const iE = bones.findIndex((b) => b.name === 'lowerarml'); const iW = bones.findIndex((b) => b.name === 'wristl');
  if (iE < 0 || iW < 0) return 0;
  let k = sleeves.get(mesh.geometry);
  if (k === undefined) {
    // the forearm's own bind space: the elbow at 0, the wrist along `_axis`
    const toArm = mesh.skeleton.boneInverses[iE]!;
    _axis.setFromMatrixPosition(_m.copy(mesh.skeleton.boneInverses[iW]!).invert()).applyMatrix4(toArm);
    const len = _axis.length(); _axis.normalize();
    const pos = mesh.geometry.getAttribute('position'); const idx = mesh.geometry.getAttribute('skinIndex'); const wgt = mesh.geometry.getAttribute('skinWeight');
    const near: number[] = [];
    if (len > 1e-5 && pos !== undefined && idx !== undefined && wgt !== undefined) {
      for (let i = 0; i < pos.count; i++) {
        let w = 0;
        for (let c = 0; c < 4; c++) { const b = idx.getComponent(i, c); if (b === iE || b === iW) w += wgt.getComponent(i, c); }
        if (w < 0.6) continue;
        _v.fromBufferAttribute(pos, i).applyMatrix4(mesh.bindMatrix).applyMatrix4(toArm);
        const along = _v.dot(_axis) / len;
        if (along > 0.72 && along < 1.02) near.push(_v.addScaledVector(_axis, -along * len).length() / len);
      }
    }
    near.sort((a, b) => a - b);
    k = near.length < 8 ? null : near[Math.floor(near.length * 0.92)]!;
    sleeves.set(mesh.geometry, k);
  }
  if (k === null) return 0;
  return k * bones[iE]!.getWorldPosition(_head).distanceTo(bones[iW]!.getWorldPosition(_feet));
}

export class Cinema {
  readonly root = new Group();
  /** the backdrop and the pillar both sequences draw with */
  private readonly set: CinemaSet = { backdrop: new Backdrop(), pillar: new Pillar(), flares: new Flares() };
  readonly transformation: Transformation;
  readonly faceoff: Faceoff;
  /** the films built for this battle; one is ready once it is compiled */
  private readonly films = new Map<string, { readonly film: Film; ready: boolean }>();
  private reel = 0;
  private current: CinemaSequence | null = null;
  private clock: (() => number) | null = null;
  private own = 0;
  private prev = -1;
  private readonly gradeFn: Grade;
  private exposure = 1;
  private vignette = 0;

  constructor(private readonly d: CinemaDeps) {
    this.root.name = 'ewa:cinema';
    const grade: Grade = (e, v) => this.grade(e, v);
    this.transformation = new Transformation(d, grade, this.set);
    this.faceoff = new Faceoff(d, grade, this.set);
    this.gradeFn = grade;
    this.root.add(this.set.backdrop.mesh, this.set.pillar.mesh, this.transformation.root, this.faceoff.root);
    d.parent.add(this.root);
  }

  get playing(): 'transformation' | 'faceoff' | 'film' | null {
    return this.current === null ? null : this.current === this.transformation ? 'transformation' : this.current === this.faceoff ? 'faceoff' : 'film';
  }

  /** The film playing now, if one is. */
  get film(): Film | null { return this.playing === 'film' ? (this.current as Film) : null; }

  /** Plays a trainer's transformation; false (nothing plays) without a creature at `o.ref`. */
  transform(o: TransformOptions): boolean {
    if (this.d.battler(o.ref) === null) return false;
    this.stop();
    this.transformation.begin(o);
    return this.start(this.transformation, o.clock ?? null);
  }

  /** Plays the two trainers' face-off. */
  openFaceoff(o: FaceoffOptions): boolean {
    this.stop();
    this.faceoff.begin(o);
    return this.start(this.faceoff, o.clock ?? null);
  }

  /**
   * Builds and compiles the films of these signatures one after the other, off the frame loop, and lets go of the others: a battle
   * has two or three at most, and seventeen would double the arena's programs. A later call takes over from an earlier one.
   */
  async prepareFilms(fxs: readonly string[]): Promise<void> {
    const run = ++this.reel;
    for (const [id, f] of this.films) if (!fxs.includes(id) && this.current !== f.film) this.drop(id, f.film);
    for (const id of fxs) {
      const make = FILMS[id];
      if (make === undefined || this.films.has(id)) continue;
      const entry = { film: make(this.d, this.gradeFn, this.set), ready: false };
      this.films.set(id, entry);
      this.root.add(entry.film.root);
      await this.d.compile?.(entry.film.root).catch(() => undefined);
      entry.ready = true;
      if (run !== this.reel) return;
    }
  }

  /** Whether the film of `fx` could play now. */
  filmReady(fx: string): boolean { return this.films.get(fx)?.ready === true; }

  private drop(id: string, f: Film): void { this.films.delete(id); f.root.removeFromParent(); f.dispose(); }

  /** Plays the film of signature `fx`; false (nothing plays) when it is not ready or a battler is missing. */
  playFilm(fx: string, o: FilmOptions): boolean {
    const f = this.films.get(fx);
    if (f === undefined || !f.ready || this.d.battler(o.from) === null || this.d.battler(o.to) === null) return false;
    this.stop();
    f.film.begin(o);
    return this.start(f.film, o.clock ?? null);
  }

  private start(s: CinemaSequence, clock: (() => number) | null): boolean {
    this.current = s;
    this.clock = clock;
    this.own = 0;
    this.prev = -1;
    const p = this.d.post;
    if (p !== null) { this.exposure = p.exposure.value; this.vignette = p.vignette.value; }
    this.update(0);
    return true;
  }

  /** The sequence's ms now (-1: none plays). */
  get time(): number { return this.current === null ? -1 : this.clock !== null ? this.clock() : this.own; }

  /** Per frame (scaled ms: the battle's clock when the caller gave none). Zero allocation. */
  update(dtScaledMs: number): void {
    const s = this.current;
    if (s === null) return;
    this.own += Math.max(0, dtScaledMs);
    const t = this.time;
    if (t >= s.totalMs) { this.stop(); return; }
    s.frame(t, this.prev);
    this.prev = t;
  }

  private grade(exposure: number, vignette: number): void {
    const p = this.d.post;
    if (p === null) return;
    p.exposure.value = this.exposure * exposure;
    p.vignette.value = Math.max(this.vignette, vignette);
  }

  /** Ends the running sequence at once and gives everything back. */
  stop(): void {
    const s = this.current;
    if (s === null) return;
    this.current = null;
    this.clock = null;
    s.end();
    const p = this.d.post;
    if (p !== null) { p.exposure.value = this.exposure; p.vignette.value = this.vignette; }
    const c = this.d.rig.cine;
    c.k = 0; c.roll = 0;
    this.d.beacons(0, 1, 1, 1, 1);
    this.d.holdAura(null);
    this.d.showOthers(null, true);
    this.d.dressing(true);
  }

  dispose(): void {
    this.stop();
    this.root.removeFromParent();
    this.transformation.dispose();
    this.faceoff.dispose();
    this.reel++;
    for (const [id, f] of this.films) this.drop(id, f.film);
    for (const p of [this.set.backdrop, this.set.pillar]) { p.mesh.geometry.dispose(); (p.mesh.material as Material).dispose(); }
    this.set.flares.dispose();
  }
}
