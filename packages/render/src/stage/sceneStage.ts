/**
 * SPEC §10.7.11: the cutscene stage in the world. It puts a part's cast on the ground of the loaded zone with the same
 * people, creatures and set pieces the game draws, and runs the `ScenePlayer` over them on the caller's clock.
 *
 * What it borrows it gives back however the scene ends: the rig's staged shot, the post exposure and vignette, every body
 * it spawned. Time of day, weather and the zone's grey belong to the client (the server's state writes them too), so those
 * calls go out through `StageRequest.env`.
 */
import { Group, Vector3 } from 'three/webgpu';
import type { Object3D, UniformNode } from 'three/webgpu';
import type { DioramaRig } from '../camera/rig.js';
import type { SpriteDescriptor } from '../contracts.js';
import type { EffectsFlags } from '../descriptors.js';
import type { BillboardPool, CreatureBillboard } from '../sprites/billboard.js';
import type { CharacterPool } from './actors.js';
import type { Listening } from './listening.js';
import { FLASH, sceneRecipe } from './sceneFx.js';
import { ScenePlayer } from './scenePlayer.js';
import type { SceneCastPort, SceneEnvPort, StageAction, StageCast, StageMood, StagePart } from './scenePlayer.js';
import type { VfxSystem } from './vfx.js';

/** The body behind a cast member. A person's `actorId` present = an actor already in the world (the player) takes the part. */
export type CastBody =
  | { readonly kind: 'person'; readonly look: string; readonly name: string; readonly actorId?: string }
  | { readonly kind: 'creature'; readonly sprite: SpriteDescriptor; readonly scale: number }
  | {
    readonly kind: 'prop'; readonly model: string; readonly scale: number;
    /** in somebody's hand: `at` from the wrist (right, up, forward), turned `yaw` and tilted from the way they face */
    readonly held?: { readonly by: string; readonly left: boolean; readonly at: readonly [number, number, number]; readonly yaw: number; readonly tilt: number };
    /** lying on a part of another prop */
    readonly on?: { readonly prop: string; readonly part: string };
  };

export interface StageRequest {
  readonly part: StagePart;
  readonly bodies: Readonly<Record<string, CastBody>>;
  readonly env: Omit<SceneEnvPort, 'grade'>;
  /** ms since the part began */
  readonly clock: () => number;
  /** how loud the line being spoken is (0..1); null = no recording */
  readonly voice: () => number | null;
  readonly onCue: (a: StageAction, skipped: boolean) => void;
}

/** Acting on the actor pool (stage/actors.ts): each call is repeated every frame while it lasts. */
export interface PeopleActing {
  /** Clip `name` at `s` seconds over the gait; null = none. */
  setSceneClip(id: string, name: string | null, s: number, loop: boolean): void;
  setSceneLook(id: string, at: Vector3 | null): void;
  setSceneFace(id: string, mood: StageMood, mouth: number): void;
  /** A listener's nod, weight and start over the way they stand; null = none of it. */
  setSceneListen(id: string, l: Listening | null): void;
  /** Everything a scene asked of `id` eases out. */
  clearScene(id: string): void;
}

/** Set pieces (the client's `/scene-models/`), placed by the stage; absent = props stay unseen. */
export interface SceneProps {
  add(id: string, model: string, parent: Object3D, held?: boolean): { readonly object: Object3D; dispose(): void };
  /** loads and compiles set pieces a coming part needs */
  preload(models: readonly string[]): Promise<void>;
  ready(model: string): boolean;
  /** a joint of a placed piece; null while it loads */
  partOf(id: string, name: string): Object3D | null;
}

export interface SceneStageDeps {
  readonly parent: Object3D;
  readonly sprites: BillboardPool;
  readonly actors: CharacterPool;
  readonly vfx: VfxSystem;
  readonly rig: DioramaRig;
  readonly effects: () => EffectsFlags;
  readonly post: { readonly exposure: UniformNode<'float', number>; readonly vignette: UniformNode<'float', number> } | null;
  readonly ground: (x: number, z: number) => number;
  readonly props?: SceneProps | null;
  /** the scene lens (`Renderer.setSceneLens`) */
  readonly lens?: (l: { readonly focusM: number; readonly rangeM: number; readonly strength: number }) => void;
}

/** Actor ids of a scene's own people, so no zone, remote player or battle shares one. */
export const SCENE_ACTOR_PREFIX = 'scene:';

const _wrist = new Vector3();
const _along = new Vector3();
/** From the wrist joint to the middle of the palm (m), and how far a laid prop floats over what it lies on. */
const PALM_M = 0.09;
const LAID_M = 0.004;

interface CreatureOn { readonly bb: CreatureBillboard; clip: string | null; clipS: number }

export class SceneStage {
  readonly root = new Group();
  readonly player: ScenePlayer;
  private req: StageRequest | null = null;
  private readonly people = new Map<string, { readonly actor: string; readonly own: boolean }>();
  private readonly creatures = new Map<string, CreatureOn>();
  private readonly props = new Map<string, { readonly object: Object3D; readonly body: Extract<CastBody, { kind: 'prop' }>; dispose(): void }>();
  private exposure = 1;
  private vignette = 0;
  private flashK = 0;
  private flashTau = 1;
  /** the last shot handing over to the rig's own pose (ms left, ms in all) */
  private easeLeft = 0;
  private easeMs = 1;

  constructor(private readonly d: SceneStageDeps) {
    this.root.name = 'ewa:scene-stage';
    d.parent.add(this.root);
    this.player = new ScenePlayer({
      camera: d.rig.cine,
      cast: this.castPort(),
      env: {
        time: (t) => this.req?.env.time(t),
        weather: (w) => this.req?.env.weather(w),
        grey: (l, u, x, z, r) => this.req?.env.grey(l, u, x, z, r),
        grade: (e, v) => this.grade(e, v),
      },
      ground: (x, z) => d.ground(x, z),
      fx: (kind, at, color, scale) => this.fx(kind, at, color, scale),
      shake: (amount, ms) => { if (d.effects().shake) d.rig.shake(amount, ms); },
      voice: () => this.req?.voice() ?? null,
    });
  }

  get playing(): boolean { return this.req !== null; }

  /** Puts the cast on stage (unseen until the first `update`). A running part is let go of first. */
  begin(r: StageRequest): void {
    this.end();
    this.easeLeft = 0;
    this.req = r;
    const p = this.d.post;
    if (p !== null) { this.exposure = p.exposure.value; this.vignette = p.vignette.value; }
    this.flashK = 0;
    for (const c of r.part.cast) this.enter(c, r.bodies[c.id]);
    this.player.onCue = r.onCue;
    this.player.load(r.part);
  }

  /** Whether every body of the cast can be drawn: a person's model has loaded, a creature's is bound. */
  get ready(): boolean {
    for (const c of this.creatures.values()) if (!c.bb.bound || (!c.bb.hasBody && c.bb.descriptor.model !== undefined)) return false;
    for (const p of this.people.values()) if (this.d.actors.meshOf(p.actor) === null) return false;
    for (const p of this.props.values()) if (this.d.props?.ready(p.body.model) === false) return false;
    return true;
  }

  /** Before the camera's update, with real ms: the clock is the caller's. */
  update(dtRealMs: number): void {
    const r = this.req;
    if (r === null) { this.easeOut(dtRealMs); return; }
    this.flashK *= Math.exp(-dtRealMs / this.flashTau);
    this.player.update(r.clock());
    for (const p of this.props.values()) { if (p.body.held !== undefined) this.hold(p.object, p.body.held); else if (p.body.on !== undefined) this.lay(p.object, p.body.on); }
    const c = this.d.rig.cine;
    this.d.lens?.(lensAt(c.pos.distanceTo(c.focus)));
    // its body may have come only now; what it does is the scene's to say
    for (const c of this.creatures.values()) { c.bb.rigPlayer?.setRestless(false); c.bb.update(dtRealMs); }
  }

  private easeOut(dt: number): void {
    if (this.easeLeft <= 0) return;
    this.easeLeft = Math.max(0, this.easeLeft - dt);
    const c = this.d.rig.cine;
    const k = this.easeLeft / this.easeMs;
    c.k = k * k * (3 - 2 * k);
    c.free = c.k > 0;
  }

  /** Makes a creature of the cast play `clip` once, outside the timeline (the choice of a partner). */
  poke(id: string, clip: string): void { this.creatures.get(id)?.bb.rigPlayer?.play(clip); }

  /** No scene: the camera starts at `pos` (heights over the ground under `look`) and flies to the game's own over `ms` (a player coming back). */
  flyIn(pos: Vector3, look: Vector3, fov: number, ms: number): void {
    if (this.req !== null) return;
    const c = this.d.rig.cine;
    c.pos.copy(pos); c.look.copy(look);
    const g = this.d.ground(look.x, look.z);
    if (Number.isFinite(g)) { c.pos.y += g; c.look.y += g; }
    c.focus.copy(c.look);
    c.fov = fov; c.roll = 0; c.k = 1; c.free = true;
    this.easeLeft = ms; this.easeMs = ms;
  }

  /** Clears the stage and gives everything back; the camera flies from the last shot to the game's own over `easeMs`. */
  end(easeMs = 0): void {
    if (this.req === null) return;
    const last = this.d.rig.cine;
    const { fov, roll } = last;
    this.req = null;
    this.player.onCue = null;
    this.player.stop();
    if (easeMs > 0) { last.k = 1; last.free = true; last.fov = fov; last.roll = roll; this.easeLeft = easeMs; this.easeMs = easeMs; }
    for (const p of this.people.values()) {
      if (p.own) this.d.actors.despawn(p.actor);
      else { acting(this.d.actors)?.clearScene(p.actor); this.d.actors.setHidden(p.actor, false); }
    }
    for (const c of this.creatures.values()) c.bb.dispose();
    for (const p of this.props.values()) p.dispose();
    this.people.clear(); this.creatures.clear(); this.props.clear();
    const p = this.d.post;
    if (p !== null) { p.exposure.value = this.exposure; p.vignette.value = this.vignette; }
  }

  dispose(): void {
    this.end();
    this.root.removeFromParent();
  }

  private enter(c: StageCast, b: CastBody | undefined): void {
    if (b === undefined) return;
    if (b.kind === 'person') {
      const own = b.actorId === undefined;
      const actor = b.actorId ?? `${SCENE_ACTOR_PREFIX}${c.id}`;
      if (own) this.d.actors.spawn(actor, { look: b.look, name: '', guildTag: '', isLocal: false });
      this.d.actors.setHidden(actor, true);
      this.people.set(c.id, { actor, own });
    } else if (b.kind === 'creature') {
      const bb = this.d.sprites.acquire({ ...b.sprite, id: `${SCENE_ACTOR_PREFIX}${c.id}` });
      bb.setModelScope('cinema');
      if (b.scale !== 1) bb.setSizeMul(b.scale);
      bb.setShown(false);
      this.root.add(bb.object);
      this.creatures.set(c.id, { bb, clip: null, clipS: 0 });
    } else {
      const p = this.d.props?.add(c.id, b.model, this.root, b.held !== undefined);
      if (p === undefined) return;
      p.object.scale.setScalar(b.scale);
      p.object.visible = false;
      this.props.set(c.id, { object: p.object, body: b, dispose: () => p.dispose() });
    }
  }

  /** A prop in the hand it is held by: at the wrist as posed last frame, turned with the body. */
  private hold(o: Object3D, h: NonNullable<Extract<CastBody, { kind: 'prop' }>['held']>): void {
    const p = this.people.get(h.by);
    if (p === undefined || !this.d.actors.wristOf(p.actor, h.left, _wrist, _along)) return;
    const yaw = this.d.actors.gaitOf(p.actor)?.yaw ?? 0;
    const s = Math.sin(yaw); const c = Math.cos(yaw);
    // the palm lies past the wrist, along the forearm
    o.position.copy(_wrist).addScaledVector(_along, PALM_M);
    o.position.x += -c * h.at[0] + s * h.at[2]; o.position.y += h.at[1]; o.position.z += s * h.at[0] + c * h.at[2];
    o.rotation.set(h.tilt, yaw + h.yaw, 0, 'YXZ');
  }

  /** A prop lying flat on a part of another one (+Y out of its surface, +Z down it). */
  private lay(o: Object3D, on: { readonly prop: string; readonly part: string }): void {
    const j = this.d.props?.partOf(on.prop, on.part);
    if (j === null || j === undefined) return;
    j.updateWorldMatrix(true, false);
    j.getWorldPosition(o.position);
    j.getWorldQuaternion(o.quaternion);
    _along.set(0, 1, 0).applyQuaternion(o.quaternion);
    o.position.addScaledVector(_along, LAID_M);
    o.rotateX(-Math.PI / 2);
  }

  private castPort(): SceneCastPort {
    const { actors } = this.d;
    return {
      place: (id, x, y, z, yaw, moving, running) => {
        const p = this.people.get(id);
        if (p !== undefined) {
          actors.setTransform(p.actor, x, z, yaw, moving, running);
          const g = this.d.ground(x, z);
          actors.setLift(p.actor, Math.max(0, y - (Number.isFinite(g) ? g : 0)));
          return;
        }
        const c = this.creatures.get(id);
        if (c !== undefined) { c.bb.setPosition(x, y, z); c.bb.setHeading(yaw); return; }
        const o = this.props.get(id);
        if (o === undefined || o.body.held !== undefined || o.body.on !== undefined) return;
        o.object.position.set(x, y, z); o.object.rotation.set(0, yaw, 0);
      },
      show: (id, k) => {
        const p = this.people.get(id);
        if (p !== undefined) { actors.setHidden(p.actor, k < 0.5); return; }
        const c = this.creatures.get(id);
        if (c !== undefined) { c.bb.setShown(k > 0.01); c.bb.setFaint(0); c.bb.setGlow(k > 0.01 && k < 1 ? 1 - k : 0); return; }
        const o = this.props.get(id)?.object;
        if (o !== undefined) o.visible = k > 0.5;
      },
      clip: (id, name, s, loop) => {
        const p = this.people.get(id);
        if (p !== undefined) { acting(actors)?.setSceneClip(p.actor, name, s, loop); return; }
        const c = this.creatures.get(id);
        if (c === undefined) return;
        const rig = c.bb.rigPlayer;
        if (rig === null) return;
        // a new clip, or the same one asked for again (its clock went back): a seek lands inside it
        if (name === null) { if (c.clip !== null) rig.play('idle'); }
        else if (c.clip !== name || s < c.clipS - 0.05) rig.play(name);
        c.clip = name; c.clipS = s;
      },
      turn: (id, part, axis, rad) => { const j = this.d.props?.partOf(id, part); if (j !== null && j !== undefined) j.rotation[axis] = rad; },
      look: (id, at) => { const p = this.people.get(id); if (p !== undefined) acting(actors)?.setSceneLook(p.actor, at); },
      mood: (id, mood) => { const p = this.people.get(id); if (p !== undefined) this.moods.set(id, mood); },
      talk: (id, open) => { const p = this.people.get(id); if (p !== undefined) acting(actors)?.setSceneFace(p.actor, this.moods.get(id) ?? 'neutral', open); },
      listen: (id, l) => { const p = this.people.get(id); if (p !== undefined) acting(actors)?.setSceneListen(p.actor, l); },
    };
  }
  private readonly moods = new Map<string, StageMood>();

  private grade(exposure: number, vignette: number): void {
    const p = this.d.post;
    if (p === null) return;
    p.exposure.value = this.exposure * exposure * (1 + this.flashK);
    p.vignette.value = Math.max(this.vignette, vignette);
  }

  private fx(kind: string, at: Vector3, color: string | null, scale: number): void {
    const r = sceneRecipe(kind, color, scale);
    if (r === null) return;
    const feet = at.clone();
    this.d.vfx.spawnRecipe(r, null, { feet, height: 1 }, feet, r.defaultMs);
    const f = FLASH[kind];
    // reduced effects: no flash
    if (f !== undefined && this.d.effects().shake) { this.flashK = f.gain - 1; this.flashTau = f.tauMs; }
  }
}

/**
 * A shot's depth of field from how far its subject stands: a close-up leaves the background soft, from `SHARP_M` on everything
 * is sharp (a wide shot shows a place).
 */
const SOFT_M = 2.2; const SHARP_M = 8;
export function lensAt(subjectM: number): { readonly focusM: number; readonly rangeM: number; readonly strength: number } {
  const d = Math.max(0.4, subjectM);
  const k = Math.min(1, Math.max(0, (SHARP_M - d) / (SHARP_M - SOFT_M)));
  return { focusM: d, rangeM: 1.2 + d * 1.1, strength: k * k * (3 - 2 * k) };
}

/** The pool's acting calls, when it has them. */
function acting(a: CharacterPool): PeopleActing | null {
  const p = a as unknown as Partial<PeopleActing>;
  return typeof p.setSceneClip === 'function' ? (p as PeopleActing) : null;
}
