/**
 * The player's own Ewamon in the world as somebody (`.design/companions.md`, client IMPLEMENTATION-NOTES "Companions"):
 *
 * - **A hand on its head.** Facing the one that walks with you, or beside any of the team at a camp, `E` pets it (`petting.ts`): it comes to where the
 *   hand reaches, looks up at its trainer's face, the trainer's hand comes down on its crown (render `CharacterPool.setReach`, `CreatureBillboard
 *   .touch`), and the camera comes in low from the side. A step ends it. Nothing is counted.
 * - **Habits.** The road one goes to the follower pool (`setManner`), the pause one plays when the player has stood about for a while.
 * - **The camp.** `sit(fire)`: the whole team round the fire (`campMind.ts`), the follower among them, until the player walks away.
 *
 * World3D calls `frame` once a rendered frame; what it hands in it owns. No allocation while nothing starts.
 */
import { Vector3 } from 'three/webgpu';
import type { Group } from 'three/webgpu';
import { COMPANION, UTOPIA_CAMPS, campSeat, isFallen } from '@ewa/content';
import type { ZoneDef } from '@ewa/content';
import type { CreatureInstance, TypeName } from '@ewa/core';
import type { CharacterPool, CreatureBillboard, DioramaRig, FollowerPool, SpriteDescriptor } from '@ewa/render';
import { CampMind } from '../companion/campMind';
import type { CampEnv, CampOne } from '../companion/campMind';
import { friends, habitsOf, mannerOf } from '../companion/habits';
import type { IdleHabit } from '../companion/habits';
import { PET_REST, PET_SCRIPTS, petFrame } from '../companion/petting';
import type { PetFrame, PetScript } from '../companion/petting';
import { species as speciesDef, wornForm } from '../data/content';
import { seedOf, voiceOf } from '../talk/buddyFacts';
import type { LeaseSprites, SpriteLease } from './creatureTextures';
import { sideFor } from './creatureTextures';
import { makeInteractable } from './interaction';
import type { Interactable, InteractionTargets } from './interaction';

export const PET = Object.freeze({
  /** the player has stood still this long (s) and faces it within this (rad), its near edge this close (m) */
  stillS: 0.25, faceRad: 0.95, reachM: 1.25, campReachM: 1.1,
  /**
   * from the trainer's middle to the nearest thing of the creature (m) and how high the hand goes (of the trainer's height): for one they kneel to, one
   * up to their chest, and one they look up to (the hand on its muzzle: on its crown it would lie across the trainer's own face); how far it reaches (m)
   */
  standM: [0.27, 0.36, 0.52] as const, handK: [0.86, 0.86, 0.7] as const, armM: 0.62,
  /** the heights between them, of the trainer's */
  smallK: 0.42, tallK: 0.82,
  /** it is given this long to come to its spot (s) */
  comeS: 1.8,
  strokeHz: 0.85, strokeM: 0.075,
  /** the camera: how it comes and goes (ms), its lens, how much of the two of them it keeps in the picture */
  inMs: 750, outMs: 650, fov: 34,
});
/** Standing about: after this long (s) the follower does what it likes, for this long, and rests between (s). */
export const IDLE = Object.freeze({ afterS: 5, forS: [7, 13] as const, restS: 9, waterM: 9, minStage: 2, roadStage: 1 });
/** The camp breaks up when its trainer is this far from the fire (m). */
export const CAMP_LEAVE_M = 7.5;
/** The trainer sits down too once they have stood still this long (s), this near the fire (m). */
const SIT_AFTER_S = 1.4;
const SIT_NEAR_M = 4.5;
/** A tent is this wide round its middle (m). */
const TENT_M = 2.3;
/** A breath of flame this often (s). */
const FLAME_S = 0.2;
/** Bodies still on their way are waited for this long (ms) before the team comes out. */
const BODIES_MS = 2500;

export interface CompanionDeps {
  readonly parent: Group;
  readonly targets: InteractionTargets;
  readonly followers: FollowerPool;
  readonly actors: CharacterPool;
  readonly rig: DioramaRig;
  acquire(d: SpriteDescriptor): CreatureBillboard;
  descriptor(speciesId: string, key: string, isAlpha: boolean, isShiny: boolean, spriteId?: string): SpriteDescriptor | null;
  readonly leaseSprites: LeaseSprites;
  /** 3D bodies in the world: then no card textures are held */
  models(): boolean;
  selfId(): string;
  party(): readonly CreatureInstance[];
  stage(creatureId: string): number;
  interactKey(): string;
  height(x: number, z: number): number;
  passable(x: number, z: number): boolean;
  water(x: number, z: number): boolean;
  /** somebody within a few steps worth watching (a trainer, a townsperson), or null */
  person(x: number, z: number): { readonly x: number; readonly z: number } | null;
  sound(speciesId: string, x: number, y: number, z: number): void;
  dust(x: number, y: number, z: number): void;
  /** a breath of flame over a fire, and how dark it is (0 day .. 1 night): the fire gives its light by it */
  flame(x: number, y: number, z: number): void;
  dark(): number;
  /** the camera stays where it is (reduced motion, first person) */
  still(): boolean;
  /** what the server hears of an evening at a fire */
  camped(targetId: string): void;
  onCamp(on: boolean): void;
}

export interface CompanionFrame {
  /** the player as drawn */
  x: number; z: number; angle: number;
  /** they are walking, or busy with something else (a battle, a panel, a cutscene): nothing of ours goes on */
  moving: boolean; free: boolean;
  /** the follower is out */
  out: boolean;
  hour: number;
}

interface Pet {
  readonly name: string; readonly speciesId: string;
  readonly bb: CreatureBillboard;
  /** its place in the camp, -1 = the follower */
  readonly at: number;
  readonly script: PetScript; readonly stage: number;
  /** where it stands for it, and the way it faces */
  readonly x: number; readonly z: number; readonly yaw: number;
  phase: 'come' | 'run' | 'out';
  /** 0 the trainer kneels to it, 1 bends, 2 stands before it */
  readonly size: 0 | 1 | 2;
  t: number;
  /** since it began (s): the kneeling clip's clock */
  all: number;
  said: boolean; played: boolean;
}

interface CampBody { readonly c: CreatureInstance; readonly bb: CreatureBillboard; readonly lease: SpriteLease | null }
interface Camp {
  readonly target: string; readonly x: number; readonly z: number;
  readonly bodies: readonly CampBody[];
  mind: CampMind | null;
  waited: number;
  /** what stands there besides (a tent): the lens keeps out of it */
  readonly tent: { readonly x: number; readonly z: number } | null;
  flameIn: number;
}

const FOLLOWER_TARGET = 'companion:lead';
const CAMP_TARGET = 'companion:camp';
const NIGHT: ReadonlySet<TypeName> = new Set(['Ghost', 'Dark']);
const smooth = (t: number): number => { const u = Math.min(1, Math.max(0, t)); return u * u * (3 - 2 * u); };
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const nameOf = (c: Pick<CreatureInstance, 'nickname' | 'speciesId'>): string => c.nickname ?? speciesDef(c.speciesId)?.name ?? c.speciesId;

const _v = new Vector3();
const _hand = new Vector3();
const _look = new Vector3();
const _box = { h: 1, w: 1, l: 1, card: true };

export class CompanionViews {
  private pet: Pet | null = null;
  private camp: Camp | null = null;
  private readonly targets: { readonly lead: Interactable; readonly camp: Interactable };
  private readonly frameNow: PetFrame = { ...PET_REST };
  private stillS = 0;
  private lead: CreatureInstance | null = null;
  private leadKey = '';
  /** a pause of the follower's own */
  private idle: { readonly habit: IdleHabit; t: number; readonly ms: number; readonly x: number; readonly z: number; readonly yaw: number; beat: number } | null = null;
  private idleRest = 0;
  private idleN = 0;
  private shot: { readonly mid: Vector3; readonly from: Vector3; readonly to: Vector3 } | null = null;
  private shotK = 0;
  private readonly env: CampEnv = { px: 0, pz: 0, hour: 12 };
  /** seconds the trainer has sat at the fire; -1 = on their feet */
  private satS = -1;
  /** the way the player is turned while a hand is out, or sitting at the fire (null: their own) */
  facing: number | null = null;

  constructor(private readonly d: CompanionDeps) {
    const mk = (id: string): Interactable => makeInteractable(id, 'companion', 0, 0, 'Pet', '', d.interactKey());
    this.targets = { lead: mk(FOLLOWER_TARGET), camp: mk(CAMP_TARGET) };
  }

  get petting(): boolean { return this.pet !== null; }
  get camping(): boolean { return this.camp !== null; }
  /** Tests, the dev handle. */
  debug(): object {
    return {
      pet: this.pet === null ? null : { name: this.pet.name, phase: this.pet.phase, t: Math.round(this.pet.t * 100) / 100, frame: { ...this.frameNow } },
      idle: this.idle?.habit ?? null,
      camp: this.camp?.mind?.campers.map((c, i) => ({ name: nameOf(this.camp!.bodies[i]!.c), habit: c.one.camp, state: c.state, x: Math.round(c.x * 100) / 100, z: Math.round(c.z * 100) / 100, r: Math.round(c.one.r * 100) / 100 })) ?? null,
    };
  }

  /** A zone went up (null: down): the hand and the camp are over; the camps of Ewa Utopia are places to sit down. */
  onZone(zone: ZoneDef | null): void {
    this.stop();
    this.breakCamp();
    this.endIdle();
    this.leadKey = '';
    this.d.targets.offerOwn(null);
    for (const id of this.fires) this.d.targets.removeDynamic(id);
    this.fires = [];
    if (zone?.kind !== 'wild') return;
    for (const c of UTOPIA_CAMPS) {
      const e = makeInteractable(campSeat(c.id), 'campfire', c.x, c.z, 'Sit down', 'with your team', this.d.interactKey());
      this.d.targets.addDynamic(e);
      this.fires.push(e.id);
    }
  }
  private fires: string[] = [];

  // ---- the hand ----------------------------------------------------------------------------------------------------

  /** `E` on one of ours. */
  activate(id: string, f: Readonly<CompanionFrame>): void {
    if (this.pet !== null || !f.free) return;
    if (id === FOLLOWER_TARGET && this.lead !== null) {
      const bb = this.d.followers.billboardOf(this.d.selfId());
      if (bb !== null && this.d.followers.positionOf(this.d.selfId(), _v) !== null) this.begin(this.lead, bb, -1, _v.x, _v.z, f);
    } else if (id === CAMP_TARGET && this.camp?.mind != null) {
      const i = this.camp.mind.near(f.x, f.z, PET.campReachM);
      if (i >= 0) this.begin(this.camp.bodies[i]!.c, this.camp.bodies[i]!.bb, i, this.camp.mind.campers[i]!.x, this.camp.mind.campers[i]!.z, f);
    }
  }

  private begin(c: CreatureInstance, bb: CreatureBillboard, at: number, cx: number, cz: number, f: Readonly<CompanionFrame>): void {
    this.endIdle();
    this.standUp();
    // where it stands so that its nose does not touch the trainer: the way it is, or the nearest free ground round them
    const tall = this.d.actors.heightOf(this.d.selfId()) ?? 1.55; const h = bb.extent(_box).h;
    const size = h < tall * PET.smallK ? 0 : h > tall * PET.tallK ? 2 : 1;
    const dist = PET.standM[size] + Math.max(0.17, bb.frontM(1.5));
    const a0 = Math.hypot(cx - f.x, cz - f.z) > 0.05 ? Math.atan2(cx - f.x, cz - f.z) : f.angle;
    let a = a0;
    for (const off of [0, 0.4, -0.4, 0.8, -0.8, 1.3, -1.3, 2, -2, 2.8]) {
      const x = f.x + Math.sin(a0 + off) * dist; const z = f.z + Math.cos(a0 + off) * dist;
      if (this.d.passable(x, z) && Math.abs(this.d.height(x, z) - this.d.height(f.x, f.z)) < 0.5) { a = a0 + off; break; }
    }
    const x = f.x + Math.sin(a) * dist; const z = f.z + Math.cos(a) * dist;
    this.pet = { name: nameOf(c), speciesId: c.speciesId, bb, at, script: PET_SCRIPTS[voiceOf(c.id, c.speciesId).style], stage: this.d.stage(c.id), x, z, yaw: wrap(a + Math.PI), phase: 'come', size, t: 0, all: 0, said: false, played: false };
    this.facing = a;
    bb.rigPlayer?.setRestless(false);
    if (at < 0) this.d.followers.hold(this.d.selfId(), { x, z, yaw: this.pet.yaw });
    else this.camp!.mind!.hold(at);
    this.frameShot(f, x, z, bb, size);
    this.d.targets.offerOwn(null);
  }

  /** A step, a panel, a battle: the hand comes back, the creature is let go of. */
  private stop(): void {
    const p = this.pet;
    if (p === null) return;
    this.pet = null;
    this.facing = null;
    const id = this.d.selfId();
    this.d.actors.setReach(id, null);
    this.d.actors.clearScene(id);
    if (!p.bb.isDisposed) { this.release(p.bb); p.bb.rigPlayer?.setRestless(true); }
    if (p.at < 0) this.d.followers.hold(id, null);
    else this.camp?.mind?.letGo(p.at);
    this.idleRest = IDLE.restS;
  }

  private release(bb: CreatureBillboard): void {
    bb.setRest(0, 0);
    const t = bb.tender();
    if (t !== null) { t.lookW = t.turn = t.nose = t.tilt = t.shut = t.ears = t.wag = 0; }
  }

  private stepPet(p: Pet, dt: number, f: Readonly<CompanionFrame>): void {
    p.t += dt; p.all += dt;
    const id = this.d.selfId(); const s = p.script; const q = this.frameNow;
    if (p.phase === 'come') {
      const there = p.at < 0 ? this.d.followers.isHeld(id) : this.comeCamper(p, dt);
      if (there || p.t > PET.comeS) { p.phase = 'run'; p.t = 0; }
      petFrame(s, 0, p.stage, q);
      q.lookW = Math.min(1, p.t * 2.5);
    } else {
      petFrame(s, p.t, p.stage, q);
      if (p.at >= 0) this.comeCamper(p, dt);
    }
    // the eyes of its trainer
    const tall = this.d.actors.heightOf(id) ?? 1.55; const ground = this.d.height(f.x, f.z);
    const kneels = p.size === 0 && this.d.actors.actingReady;
    if (p.size === 0) this.d.actors.setSceneClip(id, 'kneel', p.all, true);
    _look.set(f.x, ground + tall * 0.8 * (kneels ? 0.66 : 1 - 0.3 * this.d.actors.reachLowOf(id)), f.z);
    const t = p.bb.tender();
    if (t !== null) {
      t.look.copy(_look); t.lookW = q.lookW; t.turn = q.turn; t.nose = q.nose; t.tilt = q.tilt; t.shut = q.shut; t.smile = s.smile; t.ears = q.ears; t.wag = q.wag; t.wagHz = q.wagHz;
    }
    p.bb.setRest(q.nod, q.crouch);
    // the hand
    const reachY = ground + tall * PET.handK[p.size];
    if (p.phase === 'run' && q.hand > 0.02 && p.bb.touch(f.x, f.z, reachY, PET.armM, _v)) {
      const away = 1 - q.hand; const stroke = Math.sin(2 * Math.PI * PET.strokeHz * p.t) * PET.strokeM * q.stroke;
      const sx = Math.sin(p.yaw); const sz = Math.cos(p.yaw);
      _hand.set(_v.x + sx * (stroke + away * 0.16), _v.y + away * 0.2 - Math.abs(stroke) * 0.12, _v.z + sz * (stroke + away * 0.16));
      this.d.actors.setReach(id, _hand, !kneels);
    } else this.d.actors.setReach(id, null);
    if (p.bb.topWorld(_v) !== null) this.d.actors.setSceneLook(id, _v.setY(Math.min(_v.y, reachY + 0.4)));
    if (p.phase !== 'run') return;
    this.d.actors.setSceneFace(id, 'glad', 0);
    if (!p.said && p.t >= s.soundAt) { p.said = true; this.d.sound(p.speciesId, p.x, this.d.height(p.x, p.z) + 0.5, p.z); }
    if (!p.played && s.clip !== undefined && p.t >= s.clip.at && p.stage >= 1) {
      p.played = true;
      const r = p.bb.rigPlayer; const name = r === null ? undefined : s.clip.names.find((n) => r.clipNames.includes(n));
      if (r !== null && name !== undefined) r.play(name); else if (r === null) p.bb.setPose('celebrate', 700);
    }
    if (p.t * 1000 >= s.ms) this.stop();
  }

  /** One of the camp walks the last steps to the hand itself. True once there. */
  private comeCamper(p: Pet, dt: number): boolean {
    const c = this.camp?.mind?.campers[p.at];
    if (c === undefined) return true;
    const dx = p.x - c.x; const dz = p.z - c.z; const d = Math.hypot(dx, dz); const s = Math.min(d, 1.4 * dt);
    if (d > 0.02) { c.x += (dx / d) * s; c.z += (dz / d) * s; }
    c.yaw = wrap(c.yaw + wrap((d > 0.5 ? Math.atan2(dx, dz) : p.yaw) - c.yaw) * (1 - Math.exp(-dt * 6)));
    return d < 0.05;
  }

  // ---- the camera --------------------------------------------------------------------------------------------------

  /** Low, from the side the camera is already on, where the ground and the walls let it stand. */
  private frameShot(f: Readonly<CompanionFrame>, x: number, z: number, bb: CreatureBillboard, size: 0 | 1 | 2): void {
    this.shot = null;
    if (this.d.still()) return;
    const e = bb.extent(_box);
    const g = (this.d.height(f.x, f.z) + this.d.height(x, z)) / 2;
    const tall = this.d.actors.heightOf(this.d.selfId()) ?? 1.55;
    const small = Math.min(1, e.h / 1.1);
    const ax = x - f.x; const az = z - f.z; const l = Math.hypot(ax, az) || 1;
    const top = Math.max(tall * (size === 0 ? 0.74 : 0.8 + 0.2 * small), Math.min(e.h, 2.6));
    const wide = l + e.l * 0.5 + 0.45;
    const dist = Math.max(top * (size === 0 ? 0.56 : 0.62), wide * 0.5) / Math.tan((PET.fov * Math.PI) / 360) + e.w * 0.3;
    const on = size === 0 ? 0.66 : 0.52;
    const mid = new Vector3(f.x + ax * on, g + top * (size === 0 ? 0.42 : 0.52), f.z + az * on);
    const low = size === 0 ? 1.05 : Math.max(0.55, e.h * 0.55);   // over the grass a small one stands in
    const lead = size === 0 ? 0.7 : 0.42;
    const cam = this.d.rig.camera.position;
    const px = -az / l; const pz = ax / l;
    const near = Math.sign((cam.x - mid.x) * px + (cam.z - mid.z) * pz) || 1;
    // a little behind the trainer's shoulder, so the creature's face is what the lens sees
    for (const [side, back] of [[near, lead], [-near, lead], [near, 0.85], [-near, 0.85], [near, 0], [-near, 0]] as const) {
      const dx = px * side - (ax / l) * back; const dz = pz * side - (az / l) * back; const n = Math.hypot(dx, dz);
      const cx = mid.x + (dx / n) * dist; const cz = mid.z + (dz / n) * dist;
      const cy = Math.max(g + low, this.d.height(cx, cz) + 0.35);
      let clear = cy < g + top + 0.8;
      for (let k = 1; k <= 4 && clear; k++) { const u = k / 4; const sx = mid.x + (cx - mid.x) * u; const sz = mid.z + (cz - mid.z) * u; clear = this.d.passable(sx, sz) && this.d.height(sx, sz) < mid.y + (cy - mid.y) * u - 0.15; }
      if (clear) clear = !this.inTheWay(mid.x, mid.z, cx, cz);
      if (!clear) continue;
      const from = new Vector3(cx, cy, cz);
      this.shot = { mid, from, to: from.clone().lerp(mid, 0.12) };
      return;
    }
  }

  /** One of the camp stands between the lens and the two of them. */
  private inTheWay(ax: number, az: number, bx: number, bz: number): boolean {
    const m = this.camp?.mind; const tent = this.camp?.tent ?? null;
    if (m == null || this.pet === null) return false;
    const dx = bx - ax; const dz = bz - az; const l2 = dx * dx + dz * dz;
    if (tent !== null) {
      const u = Math.min(1, Math.max(0, ((tent.x - ax) * dx + (tent.z - az) * dz) / l2));
      if (Math.hypot(ax + dx * u - tent.x, az + dz * u - tent.z) < TENT_M) return true;
    }
    return m.campers.some((c, i) => {
      if (i === this.pet!.at) return false;
      const u = Math.min(1, Math.max(0, ((c.x - ax) * dx + (c.z - az) * dz) / l2));
      return u > 0.12 && Math.hypot(ax + dx * u - c.x, az + dz * u - c.z) < c.one.r * 0.8;
    });
  }

  private stepShot(dt: number): void {
    const s = this.shot; const c = this.d.rig.cine;
    if (s === null) return;
    const on = this.pet !== null && !this.d.still();
    this.shotK = Math.min(1, Math.max(0, this.shotK + (on ? dt * 1000 / PET.inMs : -dt * 1000 / PET.outMs)));
    if (this.shotK <= 0) { c.k = 0; c.free = false; this.shot = null; return; }
    const p = this.pet; const along = p === null ? 1 : Math.min(1, (p.phase === 'run' ? p.t : 0) / (p.script.ms / 1000));
    c.pos.lerpVectors(s.from, s.to, smooth(along)); c.look.copy(s.mid); c.focus.copy(s.mid);
    c.fov = PET.fov; c.roll = 0; c.free = true; c.k = smooth(this.shotK);
  }

  // ---- the road and the pause ----------------------------------------------------------------------------------------

  private syncLead(): void {
    const c = this.d.party().find((x) => x.hp > 0) ?? null;
    const stage = c === null ? 0 : this.d.stage(c.id);
    const key = c === null ? '' : `${c.id}:${c.speciesId}:${stage}:${c.nickname ?? ''}`;
    if (key === this.leadKey) return;
    this.leadKey = key; this.lead = c;
    if (c === null) return;
    const m = mannerOf(stage >= IDLE.roadStage ? habitsOf(c.id, c.speciesId).road : null);
    this.d.followers.setManner(this.d.selfId(), m.side, m.gapK);
    this.rename(this.targets.lead, c);
  }

  /** The prompt is an object the HUD keeps: a new name is a new one. */
  private rename(t: Interactable, c: CreatureInstance): void {
    const target = nameOf(c);
    if (t.prompt.target === target) return;
    (t as { prompt: Interactable['prompt'] }).prompt = { key: this.d.interactKey(), verb: 'Pet', target };
  }

  private startIdle(f: Readonly<CompanionFrame>): void {
    const c = this.lead; const id = this.d.selfId();
    if (c === null || this.d.stage(c.id) < IDLE.minStage || this.d.followers.positionOf(id, _v) === null) return;
    const habit = habitsOf(c.id, c.speciesId).idle;
    const r = (k: number): number => (seedOf(`${c.id}:${this.idleN}:${k}`) % 1000) / 1000;
    this.idleN++;
    let at: { x: number; z: number; yaw: number } | null = { x: _v.x, z: _v.z, yaw: Math.atan2(f.x - _v.x, f.z - _v.z) };
    if (habit === 'water') at = this.shore(_v.x, _v.z);
    else if (habit === 'people') { const p = this.d.person(f.x, f.z); at = p === null ? null : { ...at, yaw: Math.atan2(p.x - _v.x, p.z - _v.z) }; }
    else if (habit === 'smells' || habit === 'digs') {
      for (let k = 0; k < 6; k++) {
        const a = r(k) * Math.PI * 2; const d = 0.8 + r(k + 9) * 0.9; const x = _v.x + Math.sin(a) * d; const z = _v.z + Math.cos(a) * d;
        if (this.d.passable(x, z) && Math.hypot(x - f.x, z - f.z) > 0.9 && Math.hypot(x - f.x, z - f.z) < 3) { at = { x, z, yaw: a }; break; }
      }
    } else if (habit === 'sky') at.yaw += (r(1) - 0.5) * 2;
    if (at === null) { this.idleRest = IDLE.restS; return; }
    this.d.followers.hold(id, at);
    this.idle = { habit, t: 0, ms: 1000 * (IDLE.forS[0] + r(2) * (IDLE.forS[1] - IDLE.forS[0])), ...at, beat: 0 };
  }

  /** The nearest shore: a dry place beside water, facing it. */
  private shore(x: number, z: number): { x: number; z: number; yaw: number } | null {
    for (let d = 1; d <= IDLE.waterM; d += 0.75) {
      for (let k = 0; k < 16; k++) {
        const a = (k * Math.PI) / 8; const wx = x + Math.sin(a) * d; const wz = z + Math.cos(a) * d;
        if (!this.d.water(wx, wz)) continue;
        const sx = x + Math.sin(a) * (d - 1); const sz = z + Math.cos(a) * (d - 1);
        return d < 1.6 || this.d.passable(sx, sz) ? { x: d < 1.6 ? x : sx, z: d < 1.6 ? z : sz, yaw: a } : null;
      }
    }
    return null;
  }

  private stepIdle(dt: number): void {
    const i = this.idle; const id = this.d.selfId();
    const bb = this.d.followers.billboardOf(id);
    if (i === null || bb === null) return;
    if (i.t === 0 && !this.d.followers.isHeld(id)) return;
    i.t += dt;
    const t = bb.tender(); const k = smooth(i.t / 0.6) * smooth((i.ms / 1000 - i.t) / 0.6);
    let nod = 0; let crouch = 0; let nose = 0; let lookW = 0;
    switch (i.habit) {
      // the nose at the ground, short sniffs, then the head up
      case 'smells': nod = Math.sin(i.t * 1.7) > -0.5 ? 0.24 + 0.035 * Math.sin(i.t * 13) : 0.03; nose = -0.25; break;
      case 'water': crouch = 0.13; lookW = 1; if (t !== null) t.look.set(i.x + Math.sin(i.yaw) * 3, this.d.height(i.x, i.z) - 0.2, i.z + Math.cos(i.yaw) * 3); break;
      case 'people': lookW = 1; if (t !== null) t.look.set(i.x + Math.sin(i.yaw) * 4, this.d.height(i.x, i.z) + 1.2, i.z + Math.cos(i.yaw) * 4); break;
      case 'sky': nose = 0.55; break;
      case 'circles': {
        const turn = Math.min(1, i.t / 2);
        this.d.followers.hold(id, { x: i.x, z: i.z, yaw: i.yaw + turn * Math.PI * 2 * 0.999 });
        crouch = 0.15 * smooth((i.t - 1.9) / 0.6);
        break;
      }
      case 'digs':
        nod = 0.2 + 0.09 * Math.abs(Math.sin(i.t * 7)); nose = -0.2;
        if (i.t > i.beat + 0.9 && i.t < i.ms / 1000 - 1.5) { i.beat = i.t; this.d.dust(i.x + Math.sin(i.yaw) * 0.35, this.d.height(i.x, i.z) + 0.05, i.z + Math.cos(i.yaw) * 0.35); }
        break;
    }
    bb.setRest(nod * k, crouch * k);
    if (t !== null) { t.nose = nose * k; t.lookW = lookW * k; }
    if (i.t * 1000 >= i.ms) this.endIdle();
  }

  private endIdle(): void {
    if (this.idle === null) return;
    this.idle = null;
    this.idleRest = IDLE.restS;
    const id = this.d.selfId();
    this.d.followers.hold(id, null);
    const bb = this.d.followers.billboardOf(id);
    if (bb !== null && !bb.isDisposed) this.release(bb);
  }

  // ---- the camp ----------------------------------------------------------------------------------------------------

  /** Sits down at the fire at (x, z) with the whole team; `target` is what the server knows the fire by. */
  sit(target: string, x: number, z: number, tent: { readonly x: number; readonly z: number } | null = null): boolean {
    if (this.camp !== null || this.pet !== null) return false;
    const team = this.d.party().filter((c) => !isFallen(c) && c.hp > 0).slice(0, 6);
    if (team.length === 0) return false;
    this.endIdle();
    const bodies: CampBody[] = [];
    for (const c of team) {
      const form = wornForm(c);
      const desc = this.d.descriptor(c.speciesId, `camp:${c.id}`, c.isAlpha, c.isShiny === true, form === null ? undefined : `${c.speciesId}_${form.id}`);
      if (desc === null) continue;
      const bb = this.d.acquire(desc);
      bb.setFacing('front'); bb.setShown(false);
      this.d.parent.add(bb.object);
      bodies.push({ c, bb, lease: this.d.models() ? null : this.d.leaseSprites(form === null ? c.speciesId : `${c.speciesId}_${form.id}`, sideFor('static')) });
    }
    this.camp = { target, x, z, bodies, mind: null, waited: 0, tent, flameIn: 0 };
    this.d.onCamp(true);
    this.d.camped(target);
    return true;
  }

  private stepCamp(dt: number, f: Readonly<CompanionFrame>): void {
    const c = this.camp!;
    const y0 = this.d.height(c.x, c.z);
    // by day the flame is enough: a light that is on costs every pixel of the picture, near the fire or not (1.45 ms, measured)
    const dark = this.d.dark();
    this.d.followers.setFire(_v.set(c.x, y0, c.z), dark < 0.15 ? 0 : 0.2 + 0.8 * dark);
    // another trainer's fire burns already (TraceViews)
    if ((c.flameIn -= dt) <= 0 && c.target.startsWith('camp:')) { c.flameIn = FLAME_S; this.d.flame(c.x, y0 + 0.08, c.z); }
    if (!f.free && f.out === false) { this.breakCamp(); return; }
    if (Math.hypot(f.x - c.x, f.z - c.z) > CAMP_LEAVE_M) { this.breakCamp(); return; }
    if (c.mind === null) {
      c.waited += dt * 1000;
      if (c.waited < BODIES_MS && c.bodies.some((b) => !b.bb.arrived)) return;
      c.mind = new CampMind(c.x, c.z, c.bodies.map((b, i) => this.camper(b, i, c.bodies)), (x, z) => this.d.passable(x, z), f.x, f.z, this.d.rig.camera.position.x, this.d.rig.camera.position.z);
      for (const b of c.bodies) b.bb.rigPlayer?.setRestless(true);
    }
    const e = this.env; e.px = f.x; e.pz = f.z; e.hour = f.hour; e.cx = this.d.rig.camera.position.x; e.cz = this.d.rig.camera.position.z;
    c.mind.step(dt, e);
    for (let i = 0; i < c.bodies.length; i++) {
      const m = c.mind.campers[i]!; const bb = c.bodies[i]!.bb;
      if (m.state === 'wait') continue;
      const y = this.d.height(m.x, m.z);
      bb.setPosition(m.x, y, m.z);
      bb.setHeading(m.yaw);
      if (!bb.object.visible) { bb.setShown(true); bb.setPose('enter', 420); }
      if (this.pet?.at === i) continue;
      bb.setRest(m.nod, m.crouch);
      const t = bb.tender();
      if (t === null) continue;
      t.look.set(m.lookX, this.d.height(m.lookX, m.lookZ) + m.lookY, m.lookZ);
      t.lookW = m.lookW; t.shut = m.shut; t.smile = false; t.wag = m.wag; t.wagHz = 2; t.turn = t.tilt = 0; t.nose = m.shut > 0.5 ? -0.35 * m.shut : 0;
      t.ears = 0.4 * m.shut;
      bb.rigPlayer?.setRestless(m.state !== 'sleep');
    }
  }

  private camper(b: CampBody, i: number, all: readonly CampBody[]): CampOne {
    const e = b.bb.extent(_box); const h = habitsOf(b.c.id, b.c.speciesId);
    return {
      id: b.c.id, r: Math.min(1.5, Math.max(0.22, Math.max(e.w, e.l) * 0.46)), h: e.h, camp: h.camp, idle: h.idle,
      owl: speciesDef(b.c.speciesId)?.types.some((t) => NIGHT.has(t)) ?? false, stage: this.d.stage(b.c.id), seed: seedOf(`${b.c.id}:camp:life`),
      friends: all.flatMap((o, k) => (k !== i && friends(o.c.id, b.c.id) ? [k] : [])),
    };
  }

  /** The trainer sits down at the fire with them, and gets up to walk or to lay a hand on somebody. */
  private stepSit(dt: number, f: Readonly<CompanionFrame>): void {
    const c = this.camp;
    const down = c?.mind != null && this.pet === null && f.free && !f.moving && this.stillS > SIT_AFTER_S && Math.hypot(f.x - c.x, f.z - c.z) < SIT_NEAR_M;
    if (!down) { if (f.moving || c === null || this.pet !== null) this.standUp(); return; }
    this.satS = this.satS < 0 ? 0 : this.satS + dt;
    this.facing = Math.atan2(c!.x - f.x, c!.z - f.z);
    this.d.actors.setSceneClip(this.d.selfId(), 'sit', this.satS, true);
  }

  private standUp(): void {
    if (this.satS < 0) return;
    this.satS = -1;
    this.facing = null;
    this.d.actors.clearScene(this.d.selfId());
  }

  /** Everybody comes along again; the one that walks with its trainer does so from where it lay. */
  private breakCamp(): void {
    const c = this.camp;
    if (c === null) return;
    if (this.pet !== null && this.pet.at >= 0) this.stop();
    this.camp = null;
    this.d.followers.setFire(null);
    this.standUp();
    const k = this.lead === null ? -1 : c.bodies.findIndex((b) => b.c.id === this.lead!.id);
    const m = k < 0 ? undefined : c.mind?.campers[k];
    if (m !== undefined && m.state !== 'wait') this.d.followers.startAt(this.d.selfId(), m.x, m.z, m.yaw);
    for (const b of c.bodies) { b.bb.object.removeFromParent(); b.bb.dispose(); b.lease?.release(); }
    this.d.onCamp(false);
  }

  // ---- every frame -------------------------------------------------------------------------------------------------

  frame(dtMs: number, f: Readonly<CompanionFrame>): void {
    const dt = Math.min(0.1, Math.max(0, dtMs / 1000));
    this.stillS = f.moving || !f.free ? 0 : this.stillS + dt;
    if (this.camp !== null) this.stepCamp(dt, f);
    if (this.pet !== null) {
      if (f.moving || !f.free || this.pet.bb.isDisposed || (this.pet.at < 0 && !f.out)) this.stop();
      else this.stepPet(this.pet, dt, f);
    }
    this.stepSit(dt, f);
    this.stepShot(dt);
    this.syncLead();
    this.prompts(f);
    // a pause of its own
    if (this.idle !== null) {
      if (f.moving || !f.free || !f.out || this.camp !== null) this.endIdle(); else this.stepIdle(dt);
    } else if (this.pet === null && this.camp === null && f.out && f.free) {
      this.idleRest = Math.max(0, this.idleRest - dt);
      if (this.stillS > IDLE.afterS && this.idleRest === 0) this.startIdle(f);
    }
  }

  private prompts(f: Readonly<CompanionFrame>): void {
    const { lead, camp } = this.targets;
    const can = this.pet === null && f.free && this.stillS > PET.stillS;
    let on = false;
    if (can && this.camp === null && f.out && this.lead !== null && this.d.followers.positionOf(this.d.selfId(), _v) !== null) {
      const bb = this.d.followers.billboardOf(this.d.selfId());
      const d = Math.hypot(_v.x - f.x, _v.z - f.z) - (bb === null ? 0 : bb.extent(_box).w * 0.5);
      on = d < PET.reachM && Math.abs(wrap(Math.atan2(_v.x - f.x, _v.z - f.z) - f.angle)) < PET.faceRad;
    }
    const i = can && this.camp?.mind != null ? this.camp.mind.near(f.x, f.z, PET.campReachM) : -1;
    if (i >= 0) this.rename(camp, this.camp!.bodies[i]!.c);
    this.d.targets.offerOwn(i >= 0 ? camp : on ? lead : null, i >= 0);
  }

  dispose(): void {
    this.stop();
    this.breakCamp();
    this.shotK = 0; if (this.shot !== null) { this.d.rig.cine.k = 0; this.d.rig.cine.free = false; this.shot = null; }
    this.onZone(null);
  }
}

/** The fire is within reach of the player: the same rule the room uses, without its slack. */
export const nearFire = (fire: { readonly x: number; readonly z: number }, x: number, z: number): boolean => Math.hypot(fire.x - x, fire.z - z) <= COMPANION.campReachM;
