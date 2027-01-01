/**
 * Rigged 3D creature bodies (addition 2026-10-28, IMPLEMENTATION-NOTES "Rigged creatures"): a creature GLB with a skin
 * and animation clips (`tools/creature-models` rig.mjs) plays its clips by name instead of only bobbing.
 *
 * Clip names are the contract:
 * - `idle` and `walk` loop; the body walks while its feet move faster than `RIG.walkSpeed`. A flier in the air
 *   (`setFlying`, Ewa Utopia's free flight) loops `fly` instead (its wings beat; a rig without one keeps `walk`).
 * - `sleep` loops instead of `idle` for one that is put to bed (`setAsleep`), without fidgets; a rig without one goes on idling.
 * - `idle_*` are fidgets: one plays now and then (`RIG.fidgetS`) while the body idles.
 * - one clip per battle pose (`windup`, `lunge`, `hurt`, `recoil`, `faint`, `celebrate`, `enter`, `exit`), stretched to
 *   the pose's ms; `faint` holds its last frame, `setFaint(p)` scrubs it.
 * A missing clip falls back to the loop (the card's lift / squash / lunge still move the body as a whole).
 * rig.mjs bakes every clip into one timeline (one track per moving channel, not one per clip) with the table of clips
 * in its extras; `splitClips` cuts it back into the named clips when the GLB loads.
 *
 * Each body is its own clone of the template (bones, skeleton, mixer); the geometry is shared. The skinned mesh draws
 * with the pool's one model material and the card's per-object record, like a static body.
 */
import { AnimationClip, AnimationMixer, LoopOnce, LoopRepeat, Skeleton } from 'three/webgpu';
import type { AnimationAction, Interpolant, KeyframeTrack, Material, Object3D, SkinnedMesh, Sphere } from 'three/webgpu';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import type { BattlerPose } from '../contracts.js';
import { CreatureTender } from './creatureTender.js';
import { LUNGE } from './tables.js';

/** A loaded rig: the GLB's scene (bones + skinned mesh, never drawn itself) and its clips. */
export interface CreatureRigTemplate {
  readonly scene: Object3D;
  readonly clips: readonly AnimationClip[];
}

export const RIG = Object.freeze({
  /** Every rig's skeleton is evened out to this many bones (`evenSkeleton`); the largest creature rig has 46. */
  bones: 48,
  /** Feet speed (m/s, smoothed) above which the body plays `walk`. */
  walkSpeed: 0.35,
  /** Smoothing of the measured feet speed (1/s). */
  speedRate: 8,
  /** `walk` plays at speed / walkRefSpeed, clamped to walkRate. */
  walkRefSpeed: 2.6,
  walkRate: [0.7, 1.6] as const,
  /** Cross-fades (s): loop to loop, into a one-shot, back to the loop. */
  loopFadeS: 0.3,
  shotFadeS: 0.07,
  backFadeS: 0.3,
  /** Seconds between fidgets while idling: min + hash × spread. */
  fidgetS: [6, 7] as const,
  /** A `windup` with no follow-up holds this long before the loop returns. */
  windupHoldS: 0.6,
  /** The skinned bounds (computed once in the rest pose) grow by this much for the clips' reach. */
  boundsPad: 1.5,
});

/** Each template's culling sphere (`restBounds`), measured once and copied into every body. */
const REST_BOUNDS = new WeakMap<CreatureRigTemplate, Sphere>();

/**
 * A rig's culling sphere in the skinned mesh's own space: the template's skin in its rest pose, grown by
 * `RIG.boundsPad` for the clips' reach. Every body shares it, so it never depends on where a body stands or which clip
 * it plays when it appears.
 *
 * Measuring each body on its first frame went wrong in two ways. `computeBoundingSphere` skins with the bones' world
 * matrices and maps back with `bindMatrixInverse`, which only `SkinnedMesh.updateMatrixWorld` refreshes. A body swapped
 * in (a battle switch, a new follower) is updated before its first render, so that inverse still belonged to the
 * template: the sphere landed the creature's world offset away, and the body was culled for good. And a body appearing
 * mid `enter` (a floater's starts at a quarter of its size) measured too small. The template is never placed or
 * posed, so its rest pose gives the full sphere.
 */
function restBounds(t: CreatureRigTemplate): Sphere {
  let s = REST_BOUNDS.get(t);
  if (s === undefined) {
    let mesh: SkinnedMesh | null = null;
    t.scene.traverse((n) => { if (mesh === null && (n as SkinnedMesh).isSkinnedMesh === true) mesh = n as SkinnedMesh; });
    if (mesh === null) throw new Error('@ewa/render: rigged creature without a skinned mesh');
    const m = mesh as SkinnedMesh;
    t.scene.updateMatrixWorld(true);   // the bones' world matrices and the bind inverse together
    m.computeBoundingSphere();
    s = m.boundingSphere!.clone();
    s.radius *= RIG.boundsPad;
    REST_BOUNDS.set(t, s);
  }
  return s;
}

/**
 * Evens a rig's skeleton out to `RIG.bones` entries (a rig with more keeps its own count) by repeating its first bone;
 * no vertex refers to the added ones. three keys a skinned program by the bone count, so without this the 216 bodies,
 * with 32 counts between them, build programs each time a new count shows up (0.05 to 0.15 s of a blocked frame).
 * Clones keep the length (`SkeletonUtils.clone` maps the bone list one to one).
 */
export function evenSkeleton(mesh: SkinnedMesh): void {
  const sk = mesh.skeleton;
  const n = sk.bones.length;
  if (n === 0 || n >= RIG.bones) return;
  const bones = sk.bones.slice();
  const inverses = sk.boneInverses.slice();
  while (bones.length < RIG.bones) { bones.push(sk.bones[0]!); inverses.push(sk.boneInverses[0]!.clone()); }
  mesh.bind(new Skeleton(bones, inverses), mesh.bindMatrix);
}

/**
 * A GLB's animations as named clips: one with a clip table in its extras (`userData.ewaClips`, `{ name: [start, end] }`
 * in seconds, rig.mjs's one timeline) becomes one clip per entry, every track cut to that span and keyed at both ends;
 * any other passes through.
 */
export function splitClips(clips: readonly AnimationClip[]): AnimationClip[] {
  const out: AnimationClip[] = [];
  for (const c of clips) {
    const table = (c.userData as { ewaClips?: Record<string, readonly [number, number]> } | undefined)?.ewaClips;
    if (table === undefined) { out.push(c); continue; }
    for (const [name, [a, b]] of Object.entries(table)) out.push(new AnimationClip(name, b - a, c.tracks.map((tr) => cutTrack(tr, a, b))));
  }
  return out;
}

function cutTrack(tr: KeyframeTrack, a: number, b: number): KeyframeTrack {
  const n = tr.getValueSize();
  // set per track by its interpolation (three's typings leave it out)
  const at = (tr as KeyframeTrack & { createInterpolant(): Interpolant }).createInterpolant();
  const times: number[] = [];
  const values: number[] = [];
  const key = (t: number, v: ArrayLike<number>): void => { times.push(t - a); for (let k = 0; k < n; k++) values.push(v[k]!); };
  key(a, at.evaluate(a));
  for (let i = 0; i < tr.times.length; i++) {
    const t = tr.times[i]!;
    if (t > a + 1e-5 && t < b - 1e-5) key(t, tr.values.subarray(i * n, i * n + n));
  }
  key(b, at.evaluate(b));
  const Track = tr.constructor as new (name: string, times: number[], values: number[]) => KeyframeTrack;
  return new Track(tr.name, times, values);
}

/** Deterministic 0..1 per (seed, n): bodies of one species fidget apart, and tests can predict them. */
function hash01(seed: number, n: number): number {
  const s = Math.sin(seed * 12.9898 + n * 78.233) * 43758.5453;
  return s - Math.floor(s);
}

function seedOf(id: string): number {
  let h = 7;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 100003;
  return h;
}

/** One rigged body: its clone, mixer and the small state machine that picks the clip. */
export class CreatureRigPlayer {
  /** The clone's root (add to the body group). */
  readonly root: Object3D;
  readonly mesh: SkinnedMesh;
  private readonly mixer: AnimationMixer;
  private readonly actions = new Map<string, AnimationAction>();
  private readonly fidgets: string[] = [];
  private readonly seed: number;
  private loopName: 'idle' | 'walk' | 'fly' | 'sleep' = 'idle';
  private flying = false;
  private asleep = false;
  /** The action at (or fading to) full weight. */
  private current: AnimationAction | null = null;
  /** The one-shot playing (a pose or a fidget), null while looping. */
  private shot: { readonly name: string; readonly hold: boolean; readonly fidget: boolean } | null = null;
  private heldS = 0;
  /** A two-paced lunge: the clip's rate once it has struck (0 = one pace). */
  private backRate = 0;
  /** `setFaint` drives the faint clip's time by hand. */
  private scrubbing = false;
  /** A staged sequence holds the body in a clip of its own (`drive`): poses wait until it lets go. */
  private driven = false;
  private fidgetInS: number;
  private fidgetCount = 0;
  private restless = true;
  private speed = 0;
  private disposed = false;
  private minding: CreatureTender | null = null;

  constructor(private readonly template: CreatureRigTemplate, material: Material, userData: Record<string, unknown>, id: string, layers: number, shadowLayer: number) {
    this.seed = seedOf(id);
    const t = template;
    this.root = cloneSkinned(t.scene);
    this.root.name = 'ewa:creature-rig';
    let mesh: SkinnedMesh | null = null;
    this.root.traverse((n) => { if (mesh === null && (n as SkinnedMesh).isSkinnedMesh === true) mesh = n as SkinnedMesh; });
    if (mesh === null) throw new Error('@ewa/render: rigged creature without a skinned mesh');
    this.mesh = mesh;
    this.mesh.material = material;
    this.mesh.userData = userData;
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.layers.set(layers);
    this.mesh.layers.enable(shadowLayer);
    this.mesh.name = 'ewa:creature-model';
    this.mesh.boundingSphere = restBounds(t).clone();
    this.mixer = new AnimationMixer(this.root);
    for (const c of t.clips) {
      this.actions.set(c.name, this.mixer.clipAction(c));
      if (c.name.startsWith('idle_')) this.fidgets.push(c.name);
    }
    this.fidgetInS = this.nextFidgetS();
    const idle = this.actions.get('idle');
    if (idle !== undefined) {
      // a per-id phase: a crowd of one species does not bob in step
      idle.setLoop(LoopRepeat, Infinity).play();
      idle.time = hash01(this.seed, 0.5) * idle.getClip().duration;
      this.current = idle;
    }
    this.mixer.update(0);
  }

  /** Clip names this rig carries. */
  get clipNames(): readonly string[] { return [...this.actions.keys()]; }
  /** The clip at (or fading to) full weight; null when the rig has none. */
  get playing(): string | null { return this.current?.getClip().name ?? null; }

  /** A battle pose: its clip stretched to `ms` (the loop for `idle` or a pose without a clip). */
  setPose(p: BattlerPose, ms: number): void {
    if (this.disposed) return;
    if (this.driven) { if (p !== 'faint') return; this.driven = false; }
    const a = p === 'idle' ? undefined : this.actions.get(p);
    if (a === undefined) { this.toLoop(this.loopName, this.shot !== null ? RIG.backFadeS : RIG.loopFadeS); return; }
    const d = a.getClip().duration;
    // a long lunge (tables.ts `LUNGE`): the clip's strike lands with the body's, the way back runs at its own pace
    const two = p === 'lunge' && ms > LUNGE.plainMs;
    this.playShot(p, a, two ? (d * LUNGE.contactT) / ((ms - LUNGE.backMs) / 1000) : ms > 0 ? d / (ms / 1000) : 1, p === 'faint' || p === 'windup', false);
    this.backRate = two ? (d * (1 - LUNGE.contactT)) / (LUNGE.backMs / 1000) : 0;
  }

  /**
   * Plays any clip by name once (a fidget, a pose clip at its authored length), then back to the loop; `idle` / `walk`
   * switch the loop's clip until the feet speed picks again. False when the rig has no such clip. Sandbox / inspection.
   */
  play(name: string): boolean {
    const a = this.actions.get(name);
    if (a === undefined || this.disposed) return false;
    if (name === 'idle' || name === 'walk' || name === 'fly') this.toLoop(name, RIG.loopFadeS);
    else this.playShot(name, a, 1, name === 'faint', name.startsWith('idle_'));
    return true;
  }

  /** Holds clip `name` at `t01` of its length, alone at full weight (inspection, screenshots); `play` / a pose resumes. */
  scrub(name: string, t01: number): boolean {
    const a = this.actions.get(name);
    if (a === undefined || this.disposed) return false;
    this.mixer.stopAllAction();
    this.playShot(name, a, 1, true, false);
    a.stopFading().setEffectiveWeight(1);
    this.scrubbing = true;
    a.paused = true;
    a.time = Math.min(1, Math.max(0, t01)) * a.getClip().duration;
    this.mixer.update(0);
    return true;
  }

  /**
   * A staged sequence's own clip (stage/films/): holds `name` at `s` seconds, called every frame, faded in from whatever
   * played. Battle poses are passed over meanwhile, but for a faint, which ends it. `null` lets go: back to the loop. False
   * when the rig has no such clip or a faint has the body.
   */
  drive(name: string | null, s: number): boolean {
    if (this.disposed) return false;
    if (name === null) { if (this.driven) { this.driven = false; this.toLoop(this.loopName, RIG.backFadeS); } return false; }
    const a = this.actions.get(name);
    if (a === undefined || this.shot?.name === 'faint') return false;
    if (!this.driven || this.shot?.name !== name) { this.playShot(name, a, 1, true, false); this.driven = true; }
    this.scrubbing = true;
    a.paused = true;
    a.time = Math.min(a.getClip().duration, Math.max(0, s));
    return true;
  }

  /** The client's own faint progress (0..1): scrubs `faint`; 0 returns to the loop. */
  setFaint(progress: number): void {
    if (this.disposed) return;
    const a = this.actions.get('faint');
    if (a === undefined) return;
    if (progress <= 0) { if (this.shot?.name === 'faint') this.toLoop(this.loopName, RIG.backFadeS); return; }
    if (this.shot?.name !== 'faint') this.playShot('faint', a, 1, true, false);
    this.scrubbing = true;
    a.paused = true;
    a.time = Math.min(1, progress) * a.getClip().duration;
  }

  /** Ewa Utopia's free flight: in the air the body loops `fly` (its wing beat) whatever its speed; the next `update` switches. */
  setFlying(on: boolean): void {
    this.flying = on;
  }

  /** Asleep: standing, the body loops `sleep` (a rig that has it); the next `update` switches. */
  setAsleep(on: boolean): void {
    this.asleep = on && this.actions.has('sleep');
  }

  /** Whether it fidgets of its own accord while idling. A cutscene says no: a head turned away by chance spoils its close-up. */
  setRestless(on: boolean): void {
    if (on === this.restless) return;
    this.restless = on;
    // one it began by itself; a clip asked for after this plays out
    if (!on && this.shot?.fidget === true) this.toLoop(this.loopName, RIG.loopFadeS);
  }

  /** Whether the rig has a `fly` clip (a winged flier). */
  get canFly(): boolean {
    return this.actions.has('fly');
  }

  /** What it does for somebody beside it, over whatever clip plays (creatureTender.ts); made the first time it is asked for. */
  tender(): CreatureTender {
    return (this.minding ??= new CreatureTender(this.template, this.root));
  }

  /** Per frame: the walk / idle switch from the feet speed, fidgets, one-shot ends. `moved` = metres this frame; `yaw`: the way the body faces (world). */
  update(dtS: number, moved: number, yaw = 0): void {
    if (this.disposed || dtS <= 0) return;
    const inst = moved / dtS;
    this.speed += (inst - this.speed) * Math.min(1, dtS * RIG.speedRate);
    const want = this.flying ? (this.actions.has('fly') ? 'fly' : this.actions.has('walk') ? 'walk' : 'idle') : this.speed > RIG.walkSpeed && this.actions.has('walk') ? 'walk' : this.asleep ? 'sleep' : 'idle';
    const walk = this.actions.get('walk');
    if (walk !== undefined) walk.timeScale = Math.min(RIG.walkRate[1], Math.max(RIG.walkRate[0], this.speed / RIG.walkRefSpeed));
    if (want !== this.loopName) {
      this.loopName = want;
      // a fidget gives way to walking at once; a battle pose plays out
      if (this.shot === null || this.shot.fidget) this.toLoop(want, RIG.loopFadeS);
    }
    if (this.shot !== null) {
      const a = this.actions.get(this.shot.name)!;
      if (this.backRate > 0 && a.time >= a.getClip().duration * LUNGE.contactT) { a.timeScale = this.backRate; this.backRate = 0; }
      // a finished LoopOnce clamps (paused at its last frame)
      const done = a.time >= a.getClip().duration - 1e-4 || !a.enabled;
      if (done && !this.scrubbing) {
        if (!this.shot.hold) this.toLoop(this.loopName, RIG.backFadeS);
        else if (this.shot.name === 'windup' && (this.heldS += dtS) >= RIG.windupHoldS) this.toLoop(this.loopName, RIG.backFadeS);
      }
    } else if (this.restless && this.loopName === 'idle' && this.fidgets.length > 0 && (this.fidgetInS -= dtS) <= 0) {
      const name = this.fidgets[Math.floor(hash01(this.seed, ++this.fidgetCount) * this.fidgets.length)]!;
      this.playShot(name, this.actions.get(name)!, 1, false, true);
      this.fidgetInS = this.nextFidgetS();
    }
    this.minding?.undo();
    this.mixer.update(dtS);
    this.minding?.apply(dtS, yaw);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.root);
    this.mesh.skeleton.dispose();
    this.root.removeFromParent();
  }

  private playShot(name: string, a: AnimationAction, timeScale: number, hold: boolean, fidget: boolean): void {
    a.reset();
    a.setLoop(LoopOnce, 1);
    a.clampWhenFinished = true;
    a.timeScale = timeScale;
    a.paused = false;
    a.play();
    if (this.current !== null && this.current !== a) a.crossFadeFrom(this.current, RIG.shotFadeS, false);
    this.current = a;
    this.shot = { name, hold, fidget };
    this.heldS = 0;
    this.backRate = 0;
    this.scrubbing = false;
  }

  private toLoop(name: 'idle' | 'walk' | 'fly' | 'sleep', fadeS: number): void {
    const a = this.actions.get(name) ?? this.actions.get('idle');
    this.shot = null;
    this.scrubbing = false;
    if (a === undefined || a === this.current) return;
    a.reset();
    a.setLoop(LoopRepeat, Infinity);
    a.play();
    if (this.current !== null) a.crossFadeFrom(this.current, fadeS, false);
    this.current = a;
  }

  private nextFidgetS(): number {
    return RIG.fidgetS[0] + hash01(this.seed, this.fidgetCount + 0.25) * RIG.fidgetS[1];
  }
}
