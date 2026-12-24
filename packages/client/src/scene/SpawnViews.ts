/**
 * Wild spawns in the world (`room.state.spawns`, AOI-scoped): one creature billboard per spawn from the renderer's
 * sprite pool, standing on the terrain at the spawn's (x, z), plus a `spawn` interactable (1.2 u, SPEC §20.4.7) whose
 * `E` sends `engageSpawn`. A spawn engaged by anyone (`engagedBy !== ''`) is hidden: its battle is on an arena.
 * Render has no world-creature API beyond the pool (`CreatureBillboard.object` "add to the zone/arena root"): the
 * billboards live under one client group in the scene and are disposed before the zone (IMPLEMENTATION-NOTES
 * part 2, S3). Membership changes come from schema callbacks, never from the tick. Each spawn leases the textures of
 * the side it shows (the front, `sideFor('wild')`) for as long as it stands; a despawn releases them
 * (client IMPLEMENTATION-NOTES "Creature textures").
 */
import type { Group } from 'three/webgpu';
import type { CreatureBillboard, SpriteDescriptor } from '@ewa/render';
import { species as speciesDef, speciesName } from '../data/content';
import type { CapturePose, RoamerInfo } from './throwDirector';
import { NO_LEASE, sideFor } from './creatureTextures';
import type { LeaseSprites, SpriteLease } from './creatureTextures';
import type { InteractionTargets } from './interaction';
import { makeInteractable } from './interaction';

export interface SpawnLike {
  readonly id: string;
  readonly speciesId: string;
  readonly level: number;
  readonly x: number;
  readonly z: number;
  readonly isAlpha: boolean;
  /** Phase D4 (SpawnState.isShiny); absent = false */
  readonly isShiny?: boolean;
  readonly engagedBy: string;
  // Ewa Utopia roamers (SpawnState, SPEC §3.22): absent / 0 on every other spawn
  readonly heading?: number;
  readonly mode?: number;
  readonly tier?: number;
  readonly levelRoll?: number;
  /** hp share 0..255 (255 full; a lead's strikes lower it) */
  readonly hp?: number;
}

export interface SpawnViewDeps {
  readonly parent: Group;
  acquire(d: SpriteDescriptor): CreatureBillboard;
  descriptor(speciesId: string, key: string, isAlpha: boolean, isShiny?: boolean): SpriteDescriptor | null;
  /** the textures of the side a spawn shows, held while it stands (`CreatureTextures.show`) */
  readonly leaseSprites: LeaseSprites;
  height(x: number, z: number): number;
  readonly targets: InteractionTargets;
  interactKey(): string;
  /** a roamer's level for this player (their badges; `tier` / `levelRoll` from the state); absent: `level` as sent */
  levelOf?(tier: number, levelRoll: number): number;
  /** a roamer turned to charge or flee from someone (the client plays its cry; the world may mark it) */
  onMode?(id: string, mode: number, x: number, z: number): void;
  /** the player walked into a roamer (`TOUCH_M`): the world sends `engageSpawn` (once per `TOUCH_COOLDOWN_MS`) */
  onTouch?(id: string): void;
}

interface View {
  bb: CreatureBillboard | null; lease: SpriteLease; x: number; z: number; engaged: boolean;
  /** a roamer: where the server has it (x / z glide there each frame), its mode */
  roamer: boolean; tx: number; tz: number; heading: number; mode: number;
  /** Ewa Utopia: held by a thrown orb (`throw:` engagements stay drawn: the catch plays on them) */
  held: boolean;
  /** a catch sequence's pose in place of its own (null: its own) */
  capture: boolean;
  readonly speciesId: string; readonly isAlpha: boolean; readonly isShiny: boolean; readonly heightM: number;
  level: number; hp: number; sizeMul: number;
  /** how it holds itself (`setRest`): head down over the grass, down on its legs asleep or stalking */
  nod: number; crouch: number; clock: number;
}

/** A roamer glides toward its server position at this rate (1/s); farther than `SNAP_M` it jumps (a respawn, a teleport). */
const GLIDE_RATE = 7;
const SNAP_M = 9;
/** Walking into a roamer this close starts its battle (as the reference game's symbol encounters). */
const TOUCH_M = 1.3;
const TOUCH_COOLDOWN_MS = 1500;
/** `WILD_MODES` indices the views care about (protocol SpawnState). */
const MODE = { graze: 1, sleep: 2, alert: 3, chase: 4, flee: 5, curious: 6, hunt: 7 } as const;
/** Past these from the player (m) a roamer's body steps its clips every second, third, fourth frame. */
const RATE_M = [18, 30, 44] as const;
/** `WILD_TIERS` index of `overlevel` (the region giants). */
const GIANT_TIER = 5;

const SIDE = sideFor('wild');

/** The server's heading (atan2(dz, dx)) as a body yaw (0 faces +Z: atan2(dx, dz)). */
function yawOf(heading: number): number {
  return Math.atan2(Math.cos(heading), Math.sin(heading));
}

export class SpawnViews {
  private readonly views = new Map<string, View>();
  /** no touch-engage before this time (ms) */
  private touchAt = 0;

  constructor(private readonly d: SpawnViewDeps) {}

  get size(): number {
    return this.views.size;
  }

  add(s: SpawnLike): void {
    this.remove(s.id);
    const desc = this.d.descriptor(s.speciesId, `spawn:${s.id}`, s.isAlpha, s.isShiny === true);
    let bb: CreatureBillboard | null = null;
    let lease = NO_LEASE;
    if (desc !== null) {
      lease = this.d.leaseSprites(s.speciesId, SIDE);
      bb = this.d.acquire(desc);
      bb.setFacing(SIDE);
      bb.setPosition(s.x, this.d.height(s.x, s.z), s.z);
      this.d.parent.add(bb.object);
    }
    const roamer = (s.tier ?? 0) > 0;
    const level0 = roamer && this.d.levelOf !== undefined ? this.d.levelOf(s.tier!, s.levelRoll ?? 0) : s.level;
    const view: View = {
      bb, lease, x: s.x, z: s.z, engaged: s.engagedBy !== '', roamer, tx: s.x, tz: s.z, heading: s.heading ?? 0, mode: s.mode ?? 0,
      held: s.engagedBy.startsWith('throw:'), capture: false, speciesId: s.speciesId, isAlpha: s.isAlpha, isShiny: s.isShiny === true,
      heightM: speciesDef(s.speciesId)?.heightM ?? 1, level: level0, hp: (s.hp ?? 255) / 255, sizeMul: s.tier === GIANT_TIER ? 2.2 : 1,
      nod: 0, crouch: 0, clock: (s.x * 7.3 + s.z * 3.1) % 10,
    };
    this.views.set(s.id, view);
    if (roamer) { bb?.setHeading(yawOf(view.heading)); this.applyMode(view); }
    // a region giant (tier `overlevel`): twice and more the size, seen from across the plain
    if (s.tier === GIANT_TIER) bb?.setSizeMul(2.2);
    const label = `${s.isShiny === true ? 'shiny ' : ''}${s.isAlpha ? 'alpha ' : ''}${speciesName(s.speciesId)} Lv ${level0}`;
    const e = makeInteractable(s.id, 'spawn', s.x, s.z, 'Battle the wild', label, this.d.interactKey());
    e.enabled = !view.engaged;
    this.d.targets.addDynamic(e);
    this.applyVisibility(view);
  }

  update(s: SpawnLike): void {
    const v = this.views.get(s.id);
    if (v === undefined) {
      this.add(s);
      return;
    }
    if (v.roamer) {
      v.tx = s.x; v.tz = s.z;
      if (Math.hypot(s.x - v.x, s.z - v.z) > SNAP_M) { v.x = s.x; v.z = s.z; v.bb?.setPosition(s.x, this.d.height(s.x, s.z), s.z); }
      v.heading = s.heading ?? v.heading;
      const mode = s.mode ?? 0;
      if (mode !== v.mode) {
        v.mode = mode;
        this.applyMode(v);
        if (mode === MODE.chase || mode === MODE.flee || mode === MODE.alert) this.d.onMode?.(s.id, mode, v.x, v.z);
      }
    } else if (s.x !== v.x || s.z !== v.z) {
      v.x = s.x;
      v.z = s.z;
      v.bb?.setPosition(s.x, this.d.height(s.x, s.z), s.z);
      const e = this.d.targets.dynamicEntry(s.id);
      if (e !== undefined) {
        e.x = s.x;
        e.z = s.z;
      }
    }
    v.hp = (s.hp ?? 255) / 255;
    const engaged = s.engagedBy !== '';
    v.held = s.engagedBy.startsWith('throw:');
    if (engaged !== v.engaged) {
      v.engaged = engaged;
      const e = this.d.targets.dynamicEntry(s.id);
      if (e !== undefined) e.enabled = !engaged;
      this.applyVisibility(v);
    }
  }

  remove(id: string): void {
    const v = this.views.get(id);
    if (v === undefined) return;
    v.bb?.object.removeFromParent();
    v.bb?.dispose();
    v.lease.release();
    this.views.delete(id);
    this.d.targets.removeDynamic(id);
  }

  /**
   * Per frame: roamers glide to their server position (their 3D body walks while its feet move) and face the way they
   * go, or the server's heading when they stand. Their interaction point follows.
   */
  frame(dtMs: number, px = Number.NaN, pz = Number.NaN, nowMs = 0): void {
    const k = 1 - Math.exp(-GLIDE_RATE * Math.min(0.25, dtMs / 1000));
    for (const [id, v] of this.views) {
      if (!v.roamer || v.engaged || v.capture) continue;
      this.hold(v, dtMs, px, pz);
      if (this.d.onTouch !== undefined && nowMs >= this.touchAt && Math.hypot(v.x - px, v.z - pz) < TOUCH_M) {
        this.touchAt = nowMs + TOUCH_COOLDOWN_MS;
        this.d.onTouch(id);
      }
      const dx = v.tx - v.x; const dz = v.tz - v.z;
      if (Math.abs(dx) < 0.002 && Math.abs(dz) < 0.002) { v.bb?.setHeading(yawOf(v.heading)); continue; }
      v.x += dx * k; v.z += dz * k;
      v.bb?.setPosition(v.x, this.d.height(v.x, v.z), v.z);
      v.bb?.setHeading(Math.hypot(dx, dz) > 0.05 ? Math.atan2(dx, dz) : yawOf(v.heading));
      const e = this.d.targets.dynamicEntry(id);
      if (e !== undefined) { e.x = v.x; e.z = v.z; }
    }
  }

  /** What it is doing, on its body: it grazes, sleeps, looks up, creeps after its prey (client IMPLEMENTATION-NOTES "Wild lives"). */
  private hold(v: View, dtMs: number, px: number, pz: number): void {
    const bb = v.bb; if (bb === null) return;
    const dt = Math.min(0.25, dtMs / 1000); v.clock += dt; const t = v.clock;
    let nod = 0; let crouch = 0;
    if (v.mode === MODE.graze) nod = Math.sin(t * 1.7) > -0.6 ? 0.27 + 0.035 * Math.sin(t * 8.5) : 0.02;
    else if (v.mode === MODE.sleep) { nod = 0.06; crouch = 0.26 + 0.016 * Math.sin(t * 1.35); }
    else if (v.mode === MODE.alert) nod = -0.06;
    else if (v.mode === MODE.curious) nod = 0.05 + 0.08 * Math.sin(t * 1.6);
    else if (v.mode === MODE.hunt) crouch = 0.12;
    const k = 1 - Math.exp(-dt * 5);
    v.nod += (nod - v.nod) * k; v.crouch += (crouch - v.crouch) * k * 0.7;
    bb.setRest(v.nod, v.crouch);
    const d = Math.hypot(v.x - px, v.z - pz);
    bb.setCasts(!(d > RATE_M[0]) || v.sizeMul > 1);
    bb.setRigRate(!(d > RATE_M[0]) || v.sizeMul > 1 ? 1 : d < RATE_M[1] ? 2 : d < RATE_M[2] ? 3 : 4);
  }

  /** Where a spawn stands now (its drawn place), or null. */
  positionOf(id: string): { readonly x: number; readonly z: number } | null {
    const v = this.views.get(id);
    return v === undefined ? null : { x: v.x, z: v.z };
  }

  /** Ewa Utopia's lead strike: the roamer takes a blow (`hurt`) or throws its own (`lunge`). */
  strikePose(id: string, pose: 'hurt' | 'lunge'): void {
    const bb = this.views.get(id)?.bb ?? null;
    if (bb === null) return;
    bb.setPose(pose, pose === 'hurt' ? 420 : 460);
    if (pose === 'hurt') bb.setHurt(1);
  }

  /** The roamers as the aim sees them (Ewa Utopia's thrown orb), into `out` (cleared first). */
  roamers(out: RoamerInfo[], modes: readonly string[]): RoamerInfo[] {
    out.length = 0;
    for (const [id, v] of this.views) {
      if (!v.roamer) continue;
      out.push({
        id, x: v.x, z: v.z, speciesId: v.speciesId, heading: v.heading, mode: modes[v.mode] ?? 'wander', level: v.level,
        isAlpha: v.isAlpha, isShiny: v.isShiny, hp: v.hp, heightM: v.heightM, held: v.engaged,
      });
    }
    return out;
  }

  /**
   * A catch sequence poses the roamer (pulled into the orb, popping back out); null gives it its own pose again. The
   * view's own place and look come back when the sequence lets go.
   */
  setCapture(id: string, c: CapturePose | null): void {
    const v = this.views.get(id);
    if (v === undefined || v.bb === null) return;
    const bb = v.bb;
    if (c === null) {
      if (!v.capture) return;
      v.capture = false;
      bb.setSizeMul(v.sizeMul);
      bb.setGlow(0);
      this.applyMode(v);
      bb.setPosition(v.x, this.d.height(v.x, v.z), v.z);
      this.applyVisibility(v);
      return;
    }
    v.capture = true;
    bb.setPosition(c.x, c.y, c.z);
    bb.setSizeMul(v.sizeMul * Math.max(0.02, c.scale));
    bb.setGlow(c.glow);
    bb.setRimColor(c.rim[0], c.rim[1], c.rim[2]);
    bb.object.visible = c.shown;
  }

  /** A roamer's mode shows on its rim: amber when it noticed someone, red on a charge, cool and dim asleep. */
  private applyMode(v: View): void {
    const bb = v.bb;
    if (bb === null) return;
    if (v.mode === MODE.chase) bb.setRimColor(1, 0.25, 0.15);
    else if (v.mode === MODE.alert) bb.setRimColor(1, 0.75, 0.2);
    else if (v.mode === MODE.sleep) bb.setRimColor(0.35, 0.45, 0.9);
    else bb.refreshTypeColor();
  }

  /** Re-lays every billboard on the ground (a new zone collider). */
  reground(): void {
    for (const v of this.views.values()) v.bb?.setPosition(v.x, this.d.height(v.x, v.z), v.z);
  }

  clear(): void {
    for (const id of [...this.views.keys()]) this.remove(id);
  }

  private applyVisibility(v: View): void {
    // a battle holds it on an arena (hidden here); a thrown orb holds it in place (the catch plays on it)
    if (v.bb !== null && !v.capture) v.bb.object.visible = !v.engaged || v.held;
  }
}
