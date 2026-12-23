/**
 * Staged battle sequences: the camera leaves the battle pose and cuts between shots inside the arena while the 3D
 * trainers and creatures act. Two of them: a trainer's Majin / Tenjin transformation (stage/transformation.ts) and the
 * face-off that opens a battle between two trainers (stage/faceoff.ts). One plays at a time.
 *
 * What a sequence borrows it gives back exactly, however it ends (its total, `stop()`, a battle torn down): the rig's
 * staged shot (`rig.cine`), the post exposure and vignette, the beacons' colour, the battlers' body, glow, size and
 * visibility. Every camera position stays inside the ring's clear disc, so a hall's walls and a zone's trees never
 * come between the camera and its subject. Its clock is the battle timeline's (`clock`), so sound, HUD and picture agree.
 */
import { Group } from 'three/webgpu';
import type { Material, Object3D, UniformNode, Vector3 } from 'three/webgpu';
import type { BattlerRef } from '../contracts.js';
import type { DioramaRig } from '../camera/rig.js';
import type { CreatureBillboard } from '../sprites/billboard.js';
import type { CharacterPool } from './actors.js';
import { Backdrop, Flares, Pillar } from './cinemaKit.js';
import type { CinemaPalette } from './cinemaKit.js';
import { Faceoff } from './faceoff.js';
import type { FaceoffOptions } from './faceoff.js';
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
  readonly post: { readonly exposure: UniformNode<'float', number>; readonly vignette: UniformNode<'float', number> } | null;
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

export class Cinema {
  readonly root = new Group();
  /** the backdrop and the pillar both sequences draw with */
  private readonly set: CinemaSet = { backdrop: new Backdrop(), pillar: new Pillar(), flares: new Flares() };
  readonly transformation: Transformation;
  readonly faceoff: Faceoff;
  private current: CinemaSequence | null = null;
  private clock: (() => number) | null = null;
  private own = 0;
  private prev = -1;
  private exposure = 1;
  private vignette = 0;

  constructor(private readonly d: CinemaDeps) {
    this.root.name = 'ewa:cinema';
    const grade: Grade = (e, v) => this.grade(e, v);
    this.transformation = new Transformation(d, grade, this.set);
    this.faceoff = new Faceoff(d, grade, this.set);
    this.root.add(this.set.backdrop.mesh, this.set.pillar.mesh, this.transformation.root, this.faceoff.root);
    d.parent.add(this.root);
  }

  get playing(): 'transformation' | 'faceoff' | null {
    return this.current === null ? null : this.current === this.transformation ? 'transformation' : 'faceoff';
  }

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
    for (const p of [this.set.backdrop, this.set.pillar]) { p.mesh.geometry.dispose(); (p.mesh.material as Material).dispose(); }
    this.set.flares.dispose();
  }
}
