/**
 * A leader's fight on the stage: the set of the hall rule in force (`sets/`), the light of the hall round it, and the two staged
 * moments (`bossShots.ts`). The client says what the rule does (`beat`, `sync`); everything here only shows it.
 *
 * Sets are built and compiled off the frame loop (`prepare`, as the player walks into the hall) and kept until another hall asks.
 * The Champion's room changes sets in the middle of a fight: the one that goes sinks while the next one comes up.
 * Exposure and vignette are borrowed from the zone's own and given back exactly (`close`); a staged sequence that borrows them itself
 * (`cinema.ts`, `signature.ts`) starts from what stands here and hands it back before this writes again (`busy`).
 */
import { Group, Vector3 } from 'three/webgpu';
import type { Object3D, UniformNode } from 'three/webgpu';
import type { MaterialLibrary } from '../../materials/library.js';
import type { SurfaceId } from '../../materials/surfaces.js';
import { swapShapeCache } from '../../zone/geo.js';
import type { SequenceVfxRecipe, VfxSystem } from '../vfx.js';
import { BossShots, BOSS_SHOTS, type BossShot, type BossShotDeps } from './bossShots.js';
import { ease, surfacesOf, type HallBeat, type HallBody, type HallHost, type HallKind, type HallLight, type HallNow, type HallSet } from './hallSet.js';
import { HALL_SETS } from './sets/index.js';

export interface BossStageDeps extends BossShotDeps {
  readonly parent: Object3D; readonly materials: MaterialLibrary; readonly vfx: VfxSystem;
  readonly post: { readonly exposure: UniformNode<'float', number>; readonly vignette: UniformNode<'float', number> } | null;
  /** compiles an object before it shows (absent: the first frame does) */
  readonly compile?: (o: Object3D) => Promise<void>;
  /** the battler at (side, slot): its feet in the world and its size; false = nobody shown there */
  battlerAt(side: 0 | 1, slot: 0 | 1, feet: Vector3, size: { radius: number; height: number }): boolean;
  /** the bearing of the battle axis (the diorama's yaw) */
  yaw(): number;
  beacons(k: number, r: number, g: number, b: number, gain: number): void;
  cheer(power: number): void;
  calm(): boolean;
  /** 0 night … 1 day (absent: night) */
  daylight?(): number;
}

const RISE_S = 1.5; const SINK_S = 1.1; const LIGHT_RATE = 3.2; const POWER_RATE = 1.5;

interface Live { readonly set: HallSet; up: number; to: number; t: number }

export class BossStage {
  readonly root = new Group();
  private readonly sets = new Map<HallKind, HallSet>();
  /** what each set wears of the library: a zone that is left takes its surfaces along, the set stays */
  private readonly wears = new Map<HallKind, readonly SurfaceId[]>();
  private readonly building = new Map<HallKind, Promise<void>>();
  private readonly live: Live[] = [];
  private cur: Live | null = null;
  private wants: HallKind | null = null;
  private now: HallNow = { clock: 0, marks: [0, 0], hot: false };
  private power = 0; private powerTo = 0;
  private exposure = 1; private vignette = 0; private held = false;
  private readonly light: HallLight = { exposure: 1, vignette: 0, day: 1, tint: 0, r: 1, g: 1, b: 1, gain: 1 };
  private readonly shots: BossShots;
  private readonly host: HallHost;
  private cheerIn = -1; private cheers = 0;
  private readonly bodies: HallBody[] = Array.from({ length: 4 }, () => ({ at: new Vector3(), radius: 0.6, height: 1, shown: false }));
  private readonly point = { feet: new Vector3(), height: 1 };
  private disposed = false;

  constructor(private readonly d: BossStageDeps) {
    this.root.name = 'ewa:hall-set';
    d.parent.add(this.root);
    this.shots = new BossShots(d);
    this.host = {
      body: (side, slot = 0) => this.bodies[side * 2 + slot]!,
      burst: (r: SequenceVfxRecipe, x, y, z, ms = 600) => { this.point.feet.set(x, y, z).applyMatrix4(this.root.matrixWorld); d.vfx.spawnRecipe(r, this.point, this.point, this.point.feet, ms); },
      shake: (a, ms) => { if (!d.calm()) d.rig.shake(a, ms); },
      cheer: (p) => d.cheer(p),
      get calm() { return d.calm(); },
    };
  }

  /** Whether a hall's set is up or on its way. */
  get open(): boolean { return this.cur !== null || this.wants !== null; }
  get kind(): HallKind | null { return this.cur?.set.kind ?? null; }
  get playing(): BossShot | null { return this.shots.playing; }
  /** Whether `kind` could rise at once. */
  ready(kind: HallKind): boolean { return this.sets.has(kind) && !this.building.has(kind); }

  /** Builds and compiles the sets of these rules, one after the other, and lets go of the others. */
  async prepare(kinds: readonly HallKind[]): Promise<void> {
    for (const [k, s] of this.sets) if (!kinds.includes(k) && this.cur?.set !== s && !this.live.some((l) => l.set === s)) { this.sets.delete(k); this.wears.delete(k); s.dispose(); }
    for (const k of kinds) await this.build(k);
  }

  private build(kind: HallKind): Promise<void> {
    const make = HALL_SETS[kind];
    if (make === undefined || this.disposed) return Promise.resolve();
    let p = this.building.get(kind);
    if (p !== undefined) return p;
    if (this.sets.has(kind)) { this.wear(kind); return Promise.resolve(); }
    // boxes of its own: what is in the shared cache decides a zone build's exact vertices
    const boxes = swapShapeCache(new Map());
    let set: HallSet;
    try { set = make({ materials: this.d.materials, host: this.host }); } finally { for (const g of swapShapeCache(boxes).values()) g.dispose(); }
    set.root.visible = false;
    this.root.add(set.root);
    this.sets.set(kind, set); this.wears.set(kind, surfacesOf(set.root, this.d.materials));
    p = (this.d.compile?.(set.root) ?? Promise.resolve()).catch(() => undefined).then(() => {
      this.building.delete(kind);
      if (this.wants === kind) this.rise(kind);
    });
    this.building.set(kind, p);
    return p;
  }

  /** Asks for the textures of a set's surfaces again (nothing to do while they are there); until they come it stands in flat colour. */
  private wear(kind: HallKind): void {
    const ids = this.wears.get(kind);
    if (ids !== undefined && ids.length > 0) void this.d.materials.preload(ids).catch(() => undefined);
  }

  /** The hall takes on `kind`'s rule: its set rises (as soon as it is compiled), the one before it sinks. */
  enter(kind: HallKind): void {
    if (this.disposed || this.cur?.set.kind === kind || this.wants === kind) return;
    if (!this.held && this.d.post !== null) { this.exposure = this.d.post.exposure.value; this.vignette = this.d.post.vignette.value; this.light.exposure = 1; this.light.vignette = 0; this.light.day = 1; }
    this.held = true;
    if (this.cur !== null) { this.cur.to = 0; this.cur = null; }
    this.wants = kind;
    if (this.ready(kind)) this.rise(kind); else void this.build(kind);
  }

  private rise(kind: HallKind): void {
    const set = this.sets.get(kind); this.wants = null;
    if (set === undefined) return;
    this.wear(kind); set.reset();
    let l = this.live.find((x) => x.set === set);
    if (l === undefined) { l = { set, up: 0, to: 1, t: 0 }; this.live.push(l); }
    l.to = 1; this.cur = l;
    this.place();
    set.root.visible = true;
    set.sync(this.now);
  }

  /** The ring's centre and the battle's bearing: the sets stand in the hall's own frame. */
  private place(): void {
    this.root.position.copy(this.d.center); this.root.rotation.y = this.d.yaw(); this.root.updateMatrixWorld(true);
  }

  /** `floor`: the power (0..1) the hall stands at from its first moment, for who has been here before; the turning point still takes it to 1. */
  sync(kind: HallKind, now: HallNow, floor = 0): void { this.now = now; this.enter(kind); this.powerTo = Math.max(this.powerTo, Math.min(1, floor)); this.cur?.set.sync(now); }
  beat(kind: HallKind, b: HallBeat): void {
    if (b.cue === 'open') { this.now = { clock: 0, marks: [0, 0], hot: false }; this.enter(kind); }
    this.track();
    if (this.cur?.set.kind === kind) this.cur.set.beat(b);
  }

  /** Half of their team is gone: the hall stirs, the benches with it. */
  half(): void { if (this.open) { this.powerTo = Math.max(this.powerTo, 0.35); this.d.cheer(0.7); } }

  /** The turning point: the shot, and the hall comes up with its second half. `clock` null and `shot` false: the hall alone. */
  turn(shot: boolean, clock: (() => number) | null): void {
    if (!this.open) return;
    if (shot) this.shots.play('turn', clock); else this.up();
  }
  private up(): void { if (this.powerTo < 1) { this.powerTo = 1; this.applause(3); this.host.shake(0.12, 500); } }

  /** The leader is beaten: everybody on their feet, and the shot of it. */
  finish(shot: boolean, clock: (() => number) | null): void {
    if (!this.open) return;
    this.powerTo = 1; this.applause(6);
    if (shot) this.shots.play('finish', clock);
  }
  private applause(n: number): void { this.cheers = n; this.cheerIn = 0; }

  /** Ends a shot at once; the hall keeps what it had come to. */
  cut(): void { if (this.shots.playing === 'turn') this.up(); this.shots.stop(); }

  /** The battle is over: the set sinks, the light is given back. */
  close(): void {
    this.shots.stop();
    this.wants = null; this.powerTo = 0; this.cheers = 0;
    if (this.cur !== null) { this.cur.to = 0; this.cur = null; }
    if (this.held && this.d.post !== null) { this.d.post.exposure.value = this.exposure; this.d.post.vignette.value = this.vignette; }
    if (this.held) this.d.beacons(0, 1, 1, 1, 1);
    this.held = false;
  }

  private track(): void {
    for (let i = 0; i < 4; i++) { const b = this.bodies[i]!; b.shown = this.d.battlerAt((i >> 1) as 0 | 1, (i & 1) as 0 | 1, b.at, b); if (b.shown) this.root.worldToLocal(b.at); }
  }

  /** Per frame (scaled ms). `busy`: a staged sequence or a signature holds the exposure and the beacons. */
  update(dtMs: number, busy: boolean): void {
    if (this.live.length === 0 && !this.held && this.shots.playing === null) return;
    const dt = Math.min(0.1, Math.max(0, dtMs) / 1000);
    this.shots.update(dtMs);
    if (this.shots.playing === 'turn' && this.shots.time >= BOSS_SHOTS.turn.hallMs - 120) this.up();
    this.power = ease(this.power, this.powerTo, POWER_RATE, dt);
    if (this.cheers > 0 && (this.cheerIn -= dt) <= 0) { this.cheers--; this.cheerIn = 0.55; this.d.cheer(1); }
    this.track();
    for (let i = this.live.length - 1; i >= 0; i--) {
      const l = this.live[i]!;
      l.up = l.to > l.up ? Math.min(l.to, l.up + dt / RISE_S) : Math.max(l.to, l.up - dt / SINK_S);
      l.t += dt;
      l.set.frame(dt, l.t, l.up * l.up * (3 - 2 * l.up), this.power);
      if (l.up <= 0 && l.to === 0) { l.set.root.visible = false; this.live.splice(i, 1); }
    }
    if (!this.held) { if (this.live.length === 0) this.power = 0; return; }
    const to = this.cur?.set.light; const L = this.light;
    if (to !== undefined) for (const k of ['exposure', 'vignette', 'day', 'tint', 'r', 'g', 'b', 'gain'] as const) L[k] = ease(L[k], to[k], k === 'exposure' || k === 'gain' ? LIGHT_RATE * 2.4 : LIGHT_RATE, dt);
    if (busy) return;
    if (this.d.post !== null) { this.d.post.exposure.value = this.exposure * L.exposure * (1 + (L.day - 1) * (this.d.daylight?.() ?? 0)); this.d.post.vignette.value = Math.max(this.vignette, L.vignette); }
    this.d.beacons(L.tint, L.r, L.g, L.b, L.gain);
  }

  dispose(): void {
    if (this.disposed) return;
    this.close();
    this.disposed = true;
    for (const s of this.sets.values()) s.dispose();
    this.sets.clear(); this.wears.clear(); this.live.length = 0;
    this.root.removeFromParent();
  }
}
