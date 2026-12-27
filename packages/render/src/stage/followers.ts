/**
 * Followers (SPEC §10.7.9): each trainer's party lead walks behind them as its creature billboard.
 *
 * The pool keeps, per owner (an actor id of the `CharacterPool`), a short history of where the owner's feet went (a
 * point every `FOLLOWER.sampleM`) and moves the follower toward the point `FOLLOWER.gapM` back along that path, so it
 * trails round corners instead of cutting them, at the owner's measured pace plus a catch-up that grows linearly with
 * the lag (never an exponential ease). It stands on the owner's ground sampler (the water level on open water, a ring's
 * level pad), floats along a glide when the owner's feet are lifted, hops a little while it walks (billboards have no
 * walk cycle), and turns its back when it walks away from the camera. A jump of more than `FOLLOWER.snapM` (a teleport,
 * a warp, a handover) puts it straight behind the owner.
 *
 * Companions (IMPLEMENTATION-NOTES "Companions"): it stands and looks when its owner walks up to it, may keep to one side or a little further
 * behind (`setManner`), and goes to a place and waits there when somebody has a hand out to it (`hold`).
 *
 * It is a walker for the world effects (`forEachWalker`, slots from `FOLLOWER.slot0` = after the character rigs), so
 * it gets footsteps, grass bend and the surf wake like any actor. Which sprite it shows, and which atlas holds it, is the
 * client's business (`set(owner, descriptor, …)`); a billboard whose atlas is not bound stays hidden until it is.
 * Allocation-free per frame.
 */
import { Group, PointLight, Vector3 } from 'three/webgpu';
import type { PerspectiveCamera } from 'three/webgpu';
import type { SpriteDescriptor } from '../contracts.js';
import type { BillboardPool, CreatureBillboard } from '../sprites/billboard.js';
import { ACTOR_POOL_SIZE } from './actors.js';
import { LIGHT_DECAY } from '../lighting/rig.js';

export const FOLLOWER = Object.freeze({
  /** followers drawn at once (walker slots slot0 .. slot0 + max − 1) */
  max: 16,
  slot0: ACTOR_POOL_SIZE,
  /**
   * distance kept behind the owner, along the owner's path (m): at least gapM, and for a wide creature the owner's
   * radius plus half its body (`bodyOfWidth` of its card is body), so a big one never stands in its owner
   */
  gapM: 1.45,
  ownerR: 0.45,
  bodyOfWidth: 0.86,
  /** the path history: a point every sampleM, `historyN` of them (covers 6 m) */
  sampleM: 0.2,
  historyN: 30,
  /** a lag past this (m) snaps the follower behind the owner (a teleport, a warp) */
  snapM: 7,
  /** catch-up speed per metre of lag beyond the gap (m/s per m), and its cap (m/s) */
  catchPerM: 3.5,
  maxMps: 16,
  /** the walking hop (m, Hz) */
  hopM: 0.07,
  hopHz: 3.4,
  /** the adventure view (`setHeel`): beside its owner by this share of the gap, and no nearer to the camera than this share of it */
  heelSide: 0.92,
  heelNear: 0.3,
  /** below this speed (m/s) it stands */
  standMps: 0.25,
  /**
   * it faces the camera again once it and its owner have stood this long (s): a frame on which the owner did not move
   * (the fixed movement step and the frame rate beating) is not a stop, or a follower walking away flashes its face
   */
  faceFrontAfterS: 0.3,
  /** a Fire lead's light (`setLight`): twice a lantern's intensity at full dark, its range (m), its height over the follower (m) */
  lightIntensity: 60,
  lightRangeM: 14,
  lightLiftM: 1.1,
  /** companions: a fire somebody sits at reaches this far (m): the ring they lie in and a little more */
  fireRangeM: 9,
  lightColor: '#ff9a3c',
  /**
   * Ewa Utopia's riding: how fast the ridden creature slides its seat under its rider (1/s: a clip's sway does not shake it), and how
   * far the ground under it may differ from the rider's (m: a ledge beside them does not lift it)
   */
  seatRate: 5,
  seatStepM: 0.4,
  /**
   * companions: it waits for an owner who comes straight at it (`frontCos` = how straight) from within `frontK` gaps, `waitS` after they stop doing so;
   * beside its owner by `sideK` gaps, `backK` behind, where the ground is within `sideStepM` of theirs; the walk to a place it is asked to (m/s), its turn there (1/s)
   */
  frontCos: 0.72, frontK: 2.4, waitS: 0.35,
  sideK: 0.95, backK: 0.3, sideStepM: 0.7,
  holdMps: 1.5, holdTurn: 6,
});

interface Entry {
  readonly owner: string;
  readonly slot: number;
  bb: CreatureBillboard;
  frontOnly: boolean;
  shown: boolean;
  /** the follower's feet */
  readonly pos: Vector3;
  readonly normal: Vector3;
  /** ring of the owner's path: x, y, z per point; head = newest */
  readonly hist: Float32Array;
  head: number;
  count: number;
  placed: boolean;
  speed: number;
  yaw: number;
  hop: number;
  /** how long it and its owner have stood still (s) */
  stillS: number;
  readonly ownerLast: Vector3;
  ownerSpeed: number;
  /** Ewa Utopia: the owner rides it (it walks under them instead of behind) */
  ridden: boolean;
  /** Ewa Utopia's free flight: a ridden follower carries its rider this high over the ground (m) */
  carryLift: number;
  /** ridden: its seat this far (m) toward its nose from its middle (NaN = not seated yet), and how much higher than its rider's feet it stands */
  seatZ: number;
  seatY: number;
  /** Ewa Utopia's lead strike: a dash to (x, z) and back over `ms` (elapsed `t`); null = none */
  dash: { x: number; z: number; t: number; ms: number } | null;
  dashFromX?: number | undefined;
  dashFromZ?: number | undefined;
  /** companions: waiting for an owner who comes to it (s left) */
  waitS: number;
  /** companions: which side of its owner it keeps (-1 left, 1 right, 0 behind) and how far behind (x the gap) */
  side: -1 | 0 | 1;
  gapK: number;
  /** companions: a place it was asked to, and the way it faces there; null = none */
  held: { x: number; z: number; yaw: number; y: number | null; by: HoldBy } | null;
  /** companions: where it appears next instead of behind its owner */
  from: { readonly x: number; readonly z: number; readonly yaw: number } | null;
}

/**
 * Who asked a follower to its place: a habit of its own (`idle`), a hand held out to it (`hand`), somebody in a side story (`tale`), the bellows of
 * Cinderhold (`bellows`). Only whoever asked lets it go again.
 */
export type HoldBy = 'idle' | 'hand' | 'tale' | 'bellows';

/** What the pool reads from the owners (the `CharacterPool`). */
export interface FollowerOwners {
  feetOf(id: string, out: Vector3): Vector3 | null;
  /** the ground under (x, z) as the actors stand on it (water level on open water) */
  groundAt(x: number, z: number): number;
}

const _o = new Vector3();
const _t = new Vector3();
const _dir = new Vector3();
const _heel = new Vector3();
const _seat = new Vector3();

export class FollowerPool {
  readonly root = new Group();
  /**
   * A Fire lead's light (one, for the local player's follower): a non-shadow point light, always in the scene at
   * intensity 0 until `setLight` turns it up, so adding it changes no program (the layout loops every local light).
   */
  readonly light: PointLight;
  private lightOwner: string | null = null;
  private lightLevel = 0;
  private readonly entries = new Map<string, Entry>();
  private readonly slots: (Entry | null)[] = new Array<Entry | null>(FOLLOWER.max).fill(null);

  constructor(
    private readonly sprites: BillboardPool,
    private readonly owners: FollowerOwners,
    private camera: PerspectiveCamera | null = null,
  ) {
    this.root.name = 'ewa:followers';
    this.light = new PointLight(FOLLOWER.lightColor, 0, FOLLOWER.lightRangeM, LIGHT_DECAY);
    this.light.name = 'ewa:follower-light';
    this.light.castShadow = false;
    this.root.add(this.light);
  }

  /**
   * A Fire lead lights the dark round it: `owner`'s follower carries the light at `level` 0..1 of a lantern (0 or null =
   * off). The light flickers gently. One owner at a time.
   */
  setLight(owner: string | null, level: number): void {
    this.lightOwner = owner;
    this.lightLevel = owner === null || !Number.isFinite(level) ? 0 : Math.min(1, Math.max(0, level));
    if (this.lightLevel === 0) this.light.intensity = 0;
  }

  /** Companions: a fire somebody sits at takes the light while its owner's follower lies beside it: at (x, y, z), `level` 0..1; null = back to the follower. */
  setFire(at: { readonly x: number; readonly y: number; readonly z: number } | null, level = 1): void {
    this.fireOn = at !== null;
    this.light.distance = this.fireOn ? FOLLOWER.fireRangeM : FOLLOWER.lightRangeM;
    if (at !== null) { this.fireAt.set(at.x, at.y, at.z); this.fireLevel = Math.min(1, Math.max(0, level)); } else this.light.intensity = 0;
  }
  private readonly fireAt = new Vector3();
  private fireOn = false;
  private fireLevel = 0;

  /** The light's intensity now (tests, the dev handle). */
  get lightIntensity(): number { return this.light.intensity; }

  setCamera(c: PerspectiveCamera): void { this.camera = c; }

  /** Followers live now. */
  get size(): number { return this.entries.size; }

  /**
   * The follower of `owner`: `d` its sprite (null = none). `frontOnly`: the client could bind only the front cell (a
   * party single), so it never turns its back. A new descriptor id swaps the billboard; a full pool refuses (false).
   */
  set(owner: string, d: SpriteDescriptor | null, frontOnly = false): boolean {
    const cur = this.entries.get(owner);
    if (d === null) {
      if (cur !== undefined) this.remove(cur);
      return true;
    }
    if (cur !== undefined && cur.bb.descriptor === d) {
      cur.frontOnly = frontOnly;
      if (frontOnly) cur.bb.setFacing('front');
      return true;
    }
    if (cur !== undefined) {
      // a new lead: the same place, a new card
      cur.bb.object.removeFromParent();
      cur.bb.dispose();
      cur.bb = this.makeCard(d);
      cur.frontOnly = frontOnly;
      cur.bb.setShown(cur.shown && cur.placed);
      this.root.add(cur.bb.object);
      if (cur.placed) cur.bb.setPosition(cur.pos.x, cur.pos.y, cur.pos.z);
      return true;
    }
    const slot = this.slots.indexOf(null);
    if (slot < 0) return false;
    const e: Entry = {
      owner, slot, bb: this.makeCard(d), frontOnly, shown: true, pos: new Vector3(), normal: new Vector3(0, 1, 0),
      hist: new Float32Array(FOLLOWER.historyN * 3), head: 0, count: 0, placed: false, speed: 0, yaw: 0, hop: 0, stillS: 0,
      ownerLast: new Vector3(), ownerSpeed: 0, ridden: false, carryLift: 0, seatZ: Number.NaN, seatY: 0, dash: null, waitS: 0, side: 0, gapK: 1, held: null, from: null,
    };
    e.bb.setShown(false);
    this.slots[slot] = e;
    this.entries.set(owner, e);
    this.root.add(e.bb.object);
    return true;
  }

  /** Shows / hides a follower (a battle, an interior, the arena) without dropping its sprite; shown again, it reappears behind the owner. */
  setShown(owner: string, on: boolean): void {
    const e = this.entries.get(owner);
    if (e === undefined || e.shown === on) return;
    e.shown = on;
    if (!on) { e.placed = false; e.count = 0; }
    e.bb.setShown(on && e.placed);
  }

  has(owner: string): boolean { return this.entries.has(owner); }

  /**
   * Ewa Utopia's riding: `owner` rides its follower. While ridden it stands under its owner's feet, faces where they go
   * and carries them (the actor pool's `setSeat` takes `seatOf`); let go, it falls back behind them.
   */
  setRidden(owner: string, on: boolean): void {
    const e = this.entries.get(owner);
    if (e === undefined || e.ridden === on) return;
    e.ridden = on;
    e.held = null;   // whoever asked it to a place asked one that walks
    e.seatZ = Number.NaN; e.seatY = 0;
    if (!on) { e.count = 0; e.placed = false; }
  }

  /** The bells of Skyrend: a ridden follower that stands still (on the perch) looks where its rider looks (`yaw`, 0 = +z). */
  face(owner: string, yaw: number): void {
    const e = this.entries.get(owner);
    if (e !== undefined && e.ridden) e.yaw = yaw;
  }

  /** Ewa Utopia's free flight: the ridden follower flies `m` metres over the ground with its rider (0 = on it). */
  setCarryLift(owner: string, m: number): void {
    const e = this.entries.get(owner);
    if (e === undefined) return;
    e.carryLift = Number.isFinite(m) && m > 0 ? m : 0;
    // in the air (more than a hop up) its wings beat
    e.bb.setFlying(e.carryLift > 0.6);
  }

  /**
   * Ewa Utopia's lead strike: `owner`'s follower dashes at (x, z), stopping short by `stopM`, lunges there and runs back
   * to its place behind them, all over `ms`. Ignored while ridden or not placed.
   */
  dashTo(owner: string, x: number, z: number, ms: number, stopM = 1.4): void {
    const e = this.entries.get(owner);
    if (e === undefined || e.ridden || !e.placed) return;
    const dx = x - e.pos.x; const dz = z - e.pos.z; const d = Math.hypot(dx, dz);
    const k = d > stopM ? (d - stopM) / d : 0;
    e.dash = { x: e.pos.x + dx * k, z: e.pos.z + dz * k, t: 0, ms: Math.max(1, ms) };
    e.yaw = Math.atan2(dx, dz);
  }

  /** Companions: `owner`'s follower keeps to one side of them (-1 left, 1 right, 0 behind) and `gapK` × the usual gap away. */
  setManner(owner: string, side: -1 | 0 | 1, gapK = 1): void {
    const e = this.entries.get(owner);
    if (e === undefined) return;
    e.side = side; e.gapK = gapK;
  }

  /** Where a follower may stand beside its owner (the zone's collider); null = anywhere the ground is level with theirs. */
  setClear(f: ((x: number, z: number) => boolean) | null): void { this.clearAt = f; }
  private clearAt: ((x: number, z: number) => boolean) | null = null;

  /** Companions: it walks to (x, z), faces `yaw` and stays; null = it follows again. Ignored while ridden or not placed. `y`: a floor there that is not the ground's.
   * `by`: who asks. The last to ask has it, but a habit of its own never takes it from somebody, and only who has it lets go. False = not done. */
  hold(owner: string, at: { readonly x: number; readonly z: number; readonly yaw: number; readonly y?: number } | null, by: HoldBy): boolean {
    const e = this.entries.get(owner);
    if (e === undefined || e.ridden) return false;
    if (e.held !== null && e.held.by !== by && (at === null || by === 'idle')) return false;
    e.held = at === null ? null : { x: at.x, z: at.z, yaw: at.yaw, y: at.y ?? null, by };
    if (at === null) { e.count = 0; e.head = 0; e.stillS = 0; }
    return true;
  }

  /** Companions: it is there, at (x, z), when it is shown next (out of a camp it got up from), and follows on from there. */
  startAt(owner: string, x: number, z: number, yaw: number): void {
    const e = this.entries.get(owner);
    if (e !== undefined) e.from = { x, z, yaw };
  }

  /** Whether it stands where `hold` asked it to. */
  isHeld(owner: string): boolean {
    const e = this.entries.get(owner);
    return e?.held != null && Math.hypot(e.held.x - e.pos.x, e.held.z - e.pos.z) < 0.04;
  }

  /** The height (m, over `owner`'s feet) of the back `owner` sits on while riding its follower, now (null: no follower). */
  seatOf(owner: string): number | null {
    const e = this.entries.get(owner);
    return e === undefined ? null : e.bb.seat(_seat).y + e.seatY;
  }

  /** How flat that back is (0 the rider's legs hang beside it … 1 they lie on it): the actor pool's `setSeat` takes it too. */
  seatWideOf(owner: string): number { return this.entries.get(owner)?.bb.seatWide ?? 0; }

  /** The follower's feet (null: none, or not placed yet). */
  positionOf(owner: string, out: Vector3): Vector3 | null {
    const e = this.entries.get(owner);
    return e === undefined || !e.placed ? null : out.copy(e.pos);
  }

  /** The follower's billboard (tests, the client's effects). */
  billboardOf(owner: string): CreatureBillboard | null {
    return this.entries.get(owner)?.bb ?? null;
  }

  forEachOwner(cb: (owner: string) => void): void {
    for (const k of this.entries.keys()) cb(k);
  }

  /**
   * The adventure view looks over the owner's shoulder, right where a follower walks: `owner`'s keeps to one side of them
   * instead of between them and the camera (the side it is on, else the right). null: it walks behind again.
   */
  setHeel(owner: string | null): void { this.heelOwner = owner; }
  private heelOwner: string | null = null;

  /**
   * Photo mode: `owner`'s follower stands still where it is, faces the camera (or the way it last went) and can be left out of
   * the picture. null: it walks on from there.
   */
  setPosed(owner: string | null, toCamera = true, shown = true): void {
    const was = this.posed;
    this.posed = owner === null ? null : { owner, toCamera, shown };
    const e = was === null ? undefined : this.entries.get(was.owner);
    if (e !== undefined && was!.owner !== owner) e.bb.setShown(e.shown && e.placed);
  }
  private posed: { readonly owner: string; readonly toCamera: boolean; readonly shown: boolean } | null = null;

  private pose(e: Entry, toCamera: boolean, shown: boolean): void {
    e.speed = 0; e.hop = 0; e.ownerSpeed = 0;
    e.bb.setShown(e.shown && shown);
    e.bb.setPosition(e.pos.x, e.pos.y, e.pos.z);
    const away = Math.sin(e.yaw) * _dir.x + Math.cos(e.yaw) * _dir.z;
    if (!e.frontOnly) e.bb.setFacing(toCamera || away <= 0.35 ? 'front' : 'back');
    e.bb.setHeading(toCamera || e.frontOnly ? null : e.yaw);
  }

  /** Moves `p` (a follower's place) out of the picture's middle when it lies on the camera's side of its owner. */
  private heel(e: Entry, owner: Vector3, p: Vector3): void {
    if (this.heelOwner !== e.owner || this.camera === null) return;
    const l = Math.hypot(_dir.x, _dir.z);
    if (l < 1e-3) return;
    const fx = _dir.x / l; const fz = _dir.z / l;                    // into the picture; its right is (−fz, fx)
    const gap = this.gapOf(e);
    const dx = p.x - owner.x; const dz = p.z - owner.z;
    const near = -(dx * fx + dz * fz);
    const side = -dx * fz + dz * fx;
    const clear = gap * FOLLOWER.heelSide;
    if (near < -gap * FOLLOWER.heelNear || Math.abs(side) >= clear) return;
    const now = -(e.pos.x - owner.x) * fz + (e.pos.z - owner.z) * fx;
    const s = (e.side !== 0 ? e.side : now < -FOLLOWER.ownerR ? -1 : 1) * clear;
    const n = Math.min(near, gap * FOLLOWER.heelNear);
    p.x = owner.x - fz * s - fx * n;
    p.z = owner.z + fx * s - fz * n;
  }

  /** Per frame: trails every follower behind its owner, then carries the light. Zero allocation. */
  update(dtMs: number): void {
    const dt = Number.isFinite(dtMs) && dtMs > 0 ? Math.min(0.25, dtMs / 1000) : 0;
    if (this.camera !== null) this.camera.getWorldDirection(_dir);
    this.trail(dt);
    const lit = this.lightOwner === null ? undefined : this.entries.get(this.lightOwner);
    if (!this.fireOn && (lit === undefined || !lit.placed || !lit.shown || this.lightLevel === 0)) {
      this.light.intensity = 0;
      return;
    }
    this.flicker = (this.flicker + dt * 7.3) % (Math.PI * 2);
    const f = 1 + 0.06 * Math.sin(this.flicker) + 0.04 * Math.sin(this.flicker * 2.7 + 1.3);
    this.light.intensity = FOLLOWER.lightIntensity * (this.fireOn ? this.fireLevel : this.lightLevel) * f;
    if (this.fireOn) this.light.position.set(this.fireAt.x, this.fireAt.y + FOLLOWER.lightLiftM, this.fireAt.z);
    else this.light.position.set(lit!.pos.x, lit!.pos.y + FOLLOWER.lightLiftM, lit!.pos.z);
  }

  private flicker = 0;

  private trail(dt: number): void {
    for (let i = 0; i < this.slots.length; i++) {
      const e = this.slots[i];
      if (e === null || e === undefined || !e.shown) continue;
      if (this.owners.feetOf(e.owner, _o) === null) { if (e.placed) { e.placed = false; e.count = 0; e.bb.setShown(false); } continue; }
      if (e.ridden) { this.carry(e, _o, dt); continue; }
      if (this.posed !== null && this.posed.owner === e.owner && e.placed) { this.pose(e, this.posed.toCamera, this.posed.shown); continue; }
      if (e.dash !== null && e.placed) { this.dashStep(e, dt); continue; }
      if (e.held !== null && e.placed) { this.holdStep(e, _o, dt); continue; }
      if (e.count === 0 && e.placed && Math.hypot(_o.x - e.pos.x, _o.z - e.pos.z) < FOLLOWER.snapM) this.resume(e, _o);
      if (!e.placed || e.count === 0) { this.place(e, _o); continue; }
      // the owner's pace and path
      if (dt > 0) {
        const d = Math.hypot(_o.x - e.ownerLast.x, _o.z - e.ownerLast.z);
        if (d > FOLLOWER.snapM) { this.place(e, _o); continue; }
        e.ownerSpeed = d / dt;
        this.wait(e, _o, d, dt);
      }
      e.ownerLast.copy(_o);
      this.record(e, _o);
      this.target(e, _o, _t);
      this.beside(e, _o, _t);
      this.heel(e, _o, _t);
      if (e.waitS > 0) _t.copy(e.pos);
      const dx = _t.x - e.pos.x;
      const dz = _t.z - e.pos.z;
      const lag = Math.hypot(dx, dz);
      if (lag > FOLLOWER.snapM) { this.place(e, _o); continue; }
      const behind = Math.hypot(_o.x - e.pos.x, _o.z - e.pos.z);
      const want = Math.min(FOLLOWER.maxMps, e.ownerSpeed + FOLLOWER.catchPerM * Math.max(0, behind - this.gapOf(e)) + (lag > 0.05 ? 0.8 : 0));
      const step = Math.min(lag, want * dt);
      if (lag > 1e-6 && step > 0) {
        e.pos.x += (dx / lag) * step;
        e.pos.z += (dz / lag) * step;
        e.yaw = Math.atan2(dx, dz);
      }
      e.speed = dt > 0 ? step / dt : 0;
      // ground (or the owner's lifted path: a glide), and the hop
      const g = this.owners.groundAt(e.pos.x, e.pos.z);
      const ground = Number.isFinite(g) ? g : _t.y;
      e.pos.y = Math.max(ground, _t.y - 0.05);
      const walking = e.speed > FOLLOWER.standMps;
      e.hop = walking ? (e.hop + dt * FOLLOWER.hopHz) % 1 : 0;
      const hopY = walking ? FOLLOWER.hopM * Math.abs(Math.sin(e.hop * Math.PI)) : 0;
      this.normalAt(e);
      e.bb.setGroundNormal(e.normal.x, e.normal.y, e.normal.z);
      e.bb.setPosition(e.pos.x, e.pos.y + hopY, e.pos.z);
      e.bb.setAloft(e.pos.y + hopY - ground);
      // the back when it walks away from the camera, its face once it and its owner have stood a moment
      e.stillS = !walking && e.ownerSpeed < FOLLOWER.standMps ? e.stillS + dt : 0;
      if (!e.frontOnly && walking && this.camera !== null) {
        const away = Math.sin(e.yaw) * _dir.x + Math.cos(e.yaw) * _dir.z;
        if (away > 0.35) e.bb.setFacing('back');
        else if (away < -0.1) e.bb.setFacing('front');
      } else if (e.stillS >= FOLLOWER.faceFrontAfterS && e.bb.facing === 'back' && !e.frontOnly) {
        e.bb.setFacing('front');
      }
      // a 3D body faces where it walks, and turns to the camera with the card once it has stood a moment
      if (e.waitS > 0 && !walking) { e.stillS = 0; this.faceTo(e, Math.atan2(_o.x - e.pos.x, _o.z - e.pos.z), dt); if (!e.frontOnly) e.bb.setFacing('front'); }
      e.bb.setHeading(walking ? e.yaw : e.stillS >= FOLLOWER.faceFrontAfterS || e.frontOnly ? null : e.yaw);
    }
  }

  /**
   * World effects: each shown follower's slot (from `FOLLOWER.slot0`), feet, ground normal, speed, heading and squared
   * camera distance. The vectors are the pool's own: read them, never keep them.
   */
  forEachWalker(visit: (slot: number, feet: Vector3, normal: Vector3, speed: number, yaw: number, dist2: number) => void): void {
    const cam = this.camera;
    for (let i = 0; i < this.slots.length; i++) {
      const e = this.slots[i];
      if (e === null || e === undefined || !e.shown || !e.placed) continue;
      visit(FOLLOWER.slot0 + e.slot, e.pos, e.normal, e.speed, e.yaw, cam !== null ? cam.position.distanceToSquared(e.pos) : 0);
    }
  }

  clear(): void {
    for (const e of [...this.entries.values()]) this.remove(e);
  }

  dispose(): void {
    this.clear();
    this.root.removeFromParent();
  }

  // ---- internals ---------------------------------------------------------------------------------------------------

  private makeCard(d: SpriteDescriptor): CreatureBillboard {
    const bb = this.sprites.acquire(d);
    bb.setFacing('front');
    return bb;
  }

  /** How far behind its owner a follower walks (FOLLOWER.gapM, more for a wide one); its card is drawn at its true size. */
  private gapOf(e: Entry): number {
    return Math.max(FOLLOWER.gapM * e.gapK, FOLLOWER.ownerR + (FOLLOWER.bodyOfWidth * e.bb.widthM) / 2);
  }

  private remove(e: Entry): void {
    e.bb.object.removeFromParent();
    e.bb.dispose();
    this.entries.delete(e.owner);
    this.slots[e.slot] = null;
  }

  private faceTo(e: Entry, yaw: number, dt: number): void {
    const off = Math.atan2(Math.sin(yaw - e.yaw), Math.cos(yaw - e.yaw));
    e.yaw += off * (1 - Math.exp(-dt * FOLLOWER.holdTurn));
  }

  /** Its owner turned round and comes to it: it stands and waits for them, and goes on once they pass or walk off. */
  private wait(e: Entry, owner: Vector3, moved: number, dt: number): void {
    const F = FOLLOWER;
    const dx = e.pos.x - owner.x; const dz = e.pos.z - owner.z; const d = Math.hypot(dx, dz);
    if (moved / dt > F.standMps && d > 1e-3) {
      const straight = ((owner.x - e.ownerLast.x) * dx + (owner.z - e.ownerLast.z) * dz) / (moved * d);
      if (straight > F.frontCos && d < this.gapOf(e) * F.frontK) e.waitS = F.waitS;
      else e.waitS = Math.max(0, e.waitS - dt);
    } else if (d > this.gapOf(e) * F.frontK) e.waitS = 0;
  }

  /** The side of its owner it likes: `p` (its place behind them) moves up beside them, where the ground and the walls allow. */
  private beside(e: Entry, owner: Vector3, p: Vector3): void {
    if (e.side === 0) return;
    const F = FOLLOWER;
    const dx = owner.x - p.x; const dz = owner.z - p.z; const l = Math.hypot(dx, dz);
    if (l < 0.3) return;
    const gap = this.gapOf(e); const fx = dx / l; const fz = dz / l;
    const x = owner.x - fx * gap * F.backK - fz * e.side * gap * F.sideK; const z = owner.z - fz * gap * F.backK + fx * e.side * gap * F.sideK;
    const g = this.owners.groundAt(x, z); const h = this.owners.groundAt(owner.x, owner.z);
    if (!Number.isFinite(g) || Math.abs(g - h) > F.sideStepM || (this.clearAt !== null && !this.clearAt(x, z))) return;
    p.x = x; p.z = z;
  }

  /** Asked to a place: a walk there, then it stands and faces the way it was asked to. */
  private holdStep(e: Entry, owner: Vector3, dt: number): void {
    const h = e.held!;
    const dx = h.x - e.pos.x; const dz = h.z - e.pos.z; const d = Math.hypot(dx, dz);
    const step = Math.min(d, FOLLOWER.holdMps * dt);
    if (d > 0.04) { e.pos.x += (dx / d) * step; e.pos.z += (dz / d) * step; }
    // the last step is taken while it already turns
    this.faceTo(e, d > 0.35 ? Math.atan2(dx, dz) : h.yaw, dt);
    e.speed = dt > 0 ? step / dt : 0;
    const g = this.owners.groundAt(e.pos.x, e.pos.z);
    if (h.y !== null) e.pos.y = Math.max(h.y, Number.isFinite(g) ? g : h.y);
    else if (Number.isFinite(g)) e.pos.y = g;
    e.ownerLast.copy(owner); e.ownerSpeed = 0; e.stillS = 0; e.hop = 0; e.waitS = 0;
    this.normalAt(e);
    e.bb.setGroundNormal(e.normal.x, e.normal.y, e.normal.z);
    e.bb.setPosition(e.pos.x, e.pos.y, e.pos.z);
    e.bb.setAloft(0);
    if (!e.frontOnly) e.bb.setFacing('front');
    e.bb.setHeading(e.yaw);
  }

  /** Let go of: it follows on from where it stands, as if it had walked there. */
  private resume(e: Entry, owner: Vector3): void {
    this.record(e, e.pos);
    this.record(e, owner);
    e.ownerLast.copy(owner);
  }

  /** Ridden: under the owner's feet, facing where they go, its walk while they move. */
  /** A lead strike's dash: out along the line (eased), a beat at the target, then back to where it set off. */
  private dashStep(e: Entry, dt: number): void {
    const d = e.dash!;
    d.t += dt * 1000;
    const u = Math.min(1, d.t / d.ms);
    // out in the first 40 %, hold to 55 %, back by the end
    const k = u < 0.4 ? Math.sin((u / 0.4) * Math.PI * 0.5) : u < 0.55 ? 1 : Math.cos(((u - 0.55) / 0.45) * Math.PI * 0.5);
    const px = e.pos.x; const pz = e.pos.z;
    const hx = e.dashFromX ?? px; const hz = e.dashFromZ ?? pz;
    if (e.dashFromX === undefined) { e.dashFromX = px; e.dashFromZ = pz; }
    const nx = hx + (d.x - hx) * k; const nz = hz + (d.z - hz) * k;
    const g = this.owners.groundAt(nx, nz);
    const y = (Number.isFinite(g) ? g : e.pos.y) + Math.sin(Math.min(1, u / 0.4) * Math.PI) * 0.6 * (u < 0.4 ? 1 : 0);
    if (Math.hypot(nx - px, nz - pz) > 0.01) e.yaw = u < 0.55 ? Math.atan2(d.x - hx, d.z - hz) : Math.atan2(hx - d.x, hz - d.z);
    e.pos.set(nx, Number.isFinite(g) ? g : e.pos.y, nz);
    e.speed = dt > 0 ? Math.hypot(nx - px, nz - pz) / dt : 0;
    e.bb.setPosition(nx, y, nz);
    e.bb.setAloft(y - e.pos.y);
    e.bb.setHeading(e.yaw);
    if (u >= 1) { e.dash = null; e.dashFromX = undefined; e.dashFromZ = undefined; }
  }

  private carry(e: Entry, owner: Vector3, dt: number): void {
    const dx = owner.x - e.ownerLast.x;
    const dz = owner.z - e.ownerLast.z;
    const d = Math.hypot(dx, dz);
    if (dt > 0) e.ownerSpeed = d < FOLLOWER.snapM ? d / dt : 0;
    if (d > 0.02 && d < FOLLOWER.snapM) e.yaw = Math.atan2(dx, dz);
    e.ownerLast.copy(owner);
    e.pos.set(owner.x, owner.y, owner.z);
    const g = this.owners.groundAt(owner.x, owner.z);
    if (Number.isFinite(g)) e.pos.y = g + e.carryLift;
    e.speed = e.ownerSpeed;
    e.placed = true;
    const walking = e.speed > FOLLOWER.standMps;
    e.stillS = walking ? 0 : e.stillS + dt;
    this.normalAt(e);
    e.bb.setGroundNormal(e.normal.x, e.normal.y, e.normal.z);
    this.saddle(e, dt);
    e.bb.setShown(e.shown);
    if (!e.frontOnly && this.camera !== null) {
      const away = Math.sin(e.yaw) * _dir.x + Math.cos(e.yaw) * _dir.z;
      if (away > 0.35) e.bb.setFacing('back');
      else if (away < -0.1) e.bb.setFacing('front');
    }
    e.bb.setHeading(e.yaw);
  }

  /** Stands the ridden creature so that its seat, not its middle, is under the rider: on the ground there, or level in the air. */
  private saddle(e: Entry, dt: number): void {
    const z = e.bb.seat(_seat).z;
    e.seatZ = Number.isNaN(e.seatZ) ? z : e.seatZ + (z - e.seatZ) * (1 - Math.exp(-dt * FOLLOWER.seatRate));
    const x0 = e.pos.x - Math.sin(e.yaw) * e.seatZ; const z0 = e.pos.z - Math.cos(e.yaw) * e.seatZ;
    const under = e.pos.y - e.carryLift;
    const g = this.owners.groundAt(x0, z0);
    const ground = Number.isFinite(g) ? Math.min(under + FOLLOWER.seatStepM, Math.max(under - FOLLOWER.seatStepM, g)) : under;
    const y = e.carryLift > 0 ? e.pos.y : ground;
    e.seatY = y - e.pos.y;
    e.bb.setPosition(x0, y, z0);
    e.bb.setAloft(y - ground);
  }

  /** Straight behind the owner (its facing unknown: the history is reset, the follower appears a gap back toward the camera side). */
  private place(e: Entry, owner: Vector3): void {
    e.count = 0;
    e.head = 0;
    // a gap behind toward the camera (the owner's back is unknown after a jump): it is seen at once
    const cx = this.camera !== null ? -_dir.x : 0;
    const cz = this.camera !== null ? -_dir.z : 1;
    const l = Math.hypot(cx, cz) || 1;
    e.pos.set(owner.x + (cx / l) * this.gapOf(e) * 0.7, owner.y, owner.z + (cz / l) * this.gapOf(e) * 0.7);
    _heel.copy(e.pos); this.heel(e, owner, _heel); e.pos.copy(_heel);
    const f = e.from; e.from = null; e.waitS = 0;
    if (f !== null && Math.hypot(f.x - owner.x, f.z - owner.z) < FOLLOWER.snapM) { e.pos.set(f.x, owner.y, f.z); e.yaw = f.yaw; }
    const g = this.owners.groundAt(e.pos.x, e.pos.z);
    if (Number.isFinite(g)) e.pos.y = g;
    e.ownerLast.copy(owner);
    e.ownerSpeed = 0;
    e.speed = 0;
    e.stillS = 0;
    e.placed = true;
    this.record(e, e.pos);
    this.record(e, owner);
    this.normalAt(e);
    e.bb.setGroundNormal(e.normal.x, e.normal.y, e.normal.z);
    e.bb.setPosition(e.pos.x, e.pos.y, e.pos.z);
    e.bb.setAloft(0);
    e.bb.setFacing('front');
    e.bb.setShown(e.shown);
  }

  /** Appends the owner's feet to the path when they moved a sample's length (always the first point). */
  private record(e: Entry, p: Vector3): void {
    const h = e.hist;
    if (e.count > 0) {
      const i = e.head * 3;
      if (Math.hypot(p.x - h[i]!, p.z - h[i + 2]!) < FOLLOWER.sampleM) return;
      e.head = (e.head + 1) % FOLLOWER.historyN;
    }
    const j = e.head * 3;
    h[j] = p.x; h[j + 1] = p.y; h[j + 2] = p.z;
    if (e.count < FOLLOWER.historyN) e.count++;
  }

  /** The point `gapM` back along the owner's path from its feet (the oldest point when the path is shorter). */
  private target(e: Entry, owner: Vector3, out: Vector3): void {
    const h = e.hist;
    let ax = owner.x; let ay = owner.y; let az = owner.z;
    let left = this.gapOf(e);
    for (let k = 0; k < e.count; k++) {
      const i = ((e.head - k + FOLLOWER.historyN) % FOLLOWER.historyN) * 3;
      const bx = h[i]!; const by = h[i + 1]!; const bz = h[i + 2]!;
      const seg = Math.hypot(bx - ax, bz - az);
      if (seg >= left && seg > 1e-6) {
        const t = left / seg;
        out.set(ax + (bx - ax) * t, ay + (by - ay) * t, az + (bz - az) * t);
        return;
      }
      left -= seg;
      ax = bx; ay = by; az = bz;
    }
    // the path is shorter than the gap: stay where the follower is unless it is ahead of the oldest point
    out.set(e.pos.x, Math.max(ay, e.pos.y), e.pos.z);
    if (Math.hypot(owner.x - e.pos.x, owner.z - e.pos.z) > this.gapOf(e)) out.set(ax, ay, az);
  }

  private normalAt(e: Entry): void {
    const g = this.owners;
    const d = 0.35;
    const hx = g.groundAt(e.pos.x + d, e.pos.z) - g.groundAt(e.pos.x - d, e.pos.z);
    const hz = g.groundAt(e.pos.x, e.pos.z + d) - g.groundAt(e.pos.x, e.pos.z - d);
    e.normal.set(-hx, 2 * d, -hz);
    if (!Number.isFinite(e.normal.x + e.normal.z) || e.normal.lengthSq() < 1e-8) e.normal.set(0, 1, 0);
    e.normal.normalize();
  }
}

/** A walker source over the character rigs and the followers (the world effects read both). */
export function combinedWalkers(a: { forEachWalker(v: Parameters<FollowerPool['forEachWalker']>[0]): void; footfalls?(slot: number): number }, b: FollowerPool): { forEachWalker(v: Parameters<FollowerPool['forEachWalker']>[0]): void; footfalls(slot: number): number } {
  return {
    footfalls: (slot) => a.footfalls?.(slot) ?? -1,
    forEachWalker(v) {
      a.forEachWalker(v);
      b.forEachWalker(v);
    },
  };
}
