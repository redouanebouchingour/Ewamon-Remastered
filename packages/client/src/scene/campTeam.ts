/**
 * A team round a fire in the world (`.design/companions.md`): its bodies, and the camp's brain (`companion/campMind.ts`) laid on them. The player's own
 * (`CompanionViews`) and those of the trainers who sit near them (`CompanyViews`).
 */
import type { Group } from 'three/webgpu';
import type { TypeName } from '@ewa/core';
import type { CreatureBillboard, SpriteDescriptor } from '@ewa/render';
import { CampMind } from '../companion/campMind';
import type { CampEnv, CampOne } from '../companion/campMind';
import { friends, habitsOf } from '../companion/habits';
import { species as speciesDef } from '../data/content';
import { seedOf } from '../talk/buddyFacts';
import type { LeaseSprites, SpriteLease } from './creatureTextures';
import { sideFor } from './creatureTextures';

/** A pose every this many frames for one that sleeps, and one that lies there awake. */
const RATE = { sleep: 3, lie: 2 } as const;
/** One lower than this (m) throws no shadow into the picture: it lies in the grass, with the soft spot under it. */
const CASTS_M = 0.6;
/** Bodies still on their way are waited for this long (ms) before the team comes out. */
const BODIES_MS = 2500;
const NIGHT: ReadonlySet<TypeName> = new Set(['Ghost', 'Dark']);

export interface CampTeamDeps {
  readonly parent: Group;
  acquire(d: SpriteDescriptor): CreatureBillboard;
  descriptor(speciesId: string, key: string, isAlpha: boolean, isShiny: boolean, spriteId?: string): SpriteDescriptor | null;
  readonly leaseSprites: LeaseSprites;
  /** 3D bodies in the world: then no card textures are held */
  models(): boolean;
  height(x: number, z: number): number;
  passable(x: number, z: number): boolean;
}

export interface CampMember {
  readonly id: string;
  readonly speciesId: string;
  /** the manifest entry it is drawn as: its species, or `<species>_<form>` */
  readonly sprite: string;
  readonly isAlpha: boolean;
  readonly isShiny: boolean;
  readonly stage: number;
}

interface Body { readonly m: CampMember; readonly bb: CreatureBillboard; readonly lease: SpriteLease | null }

const _box = { h: 1, w: 1, l: 1, card: true };

export class CampTeam {
  readonly bodies: readonly Body[];
  mind: CampMind | null = null;
  private waited = 0;

  /** `outer`: this far out (m), behind their trainer, because others lie round the fire already. */
  constructor(private readonly d: CampTeamDeps, team: readonly CampMember[], readonly x: number, readonly z: number, key: string, private readonly outer = 0) {
    const bodies: Body[] = [];
    for (const m of team) {
      const desc = d.descriptor(m.speciesId, `${key}:${m.id}`, m.isAlpha, m.isShiny, m.sprite === m.speciesId ? undefined : m.sprite);
      if (desc === null) continue;
      const bb = d.acquire(desc);
      bb.setFacing('front'); bb.setShown(false);
      d.parent.add(bb.object);
      bodies.push({ m, bb, lease: d.models() ? null : d.leaseSprites(m.sprite, sideFor('static')) });
    }
    this.bodies = bodies;
  }

  /** The bodies are in place `held` (an index) is somebody else's to pose. False while the team is still in its orbs. */
  step(dt: number, e: CampEnv, held: number): boolean {
    if (this.mind === null) {
      this.waited += dt * 1000;
      if (this.waited < BODIES_MS && this.bodies.some((b) => !b.bb.arrived)) return false;
      this.mind = new CampMind(this.x, this.z, this.bodies.map((b, i) => this.camper(b, i)), (x, z) => this.d.passable(x, z), e.px, e.pz, e.cx, e.cz, this.outer);
      for (const b of this.bodies) { b.bb.rigPlayer?.setRestless(true); b.bb.setCasts(b.bb.extent(_box).h > CASTS_M); }
    }
    this.mind.step(dt, e);
    for (let i = 0; i < this.bodies.length; i++) {
      const m = this.mind.campers[i]!; const bb = this.bodies[i]!.bb;
      if (m.state === 'wait') continue;
      bb.setPosition(m.x, this.d.height(m.x, m.z), m.z);
      bb.setHeading(m.yaw);
      if (!bb.object.visible) { bb.setShown(true); bb.setPose('enter', 420); }
      if (held === i) { bb.setRigRate(1); continue; }
      bb.setRest(m.nod, m.crouch);
      const t = bb.tender();
      if (t === null) continue;
      t.look.set(m.lookX, this.d.height(m.lookX, m.lookZ) + m.lookY, m.lookZ);
      t.lookW = m.lookW; t.shut = m.shut; t.smile = false; t.wag = m.wag; t.wagHz = 2; t.turn = t.tilt = 0; t.nose = m.shut > 0.5 ? -0.35 * m.shut : 0;
      t.ears = 0.4 * m.shut;
      bb.rigPlayer?.setRestless(m.state !== 'sleep');
      // whoever only breathes needs no new pose every frame
      bb.setRigRate(m.state === 'sleep' ? RATE.sleep : m.state === 'lie' && m.lookW < 0.02 ? RATE.lie : 1);
    }
    return true;
  }

  private camper(b: Body, i: number): CampOne {
    const e = b.bb.extent(_box); const h = habitsOf(b.m.id, b.m.speciesId);
    return {
      id: b.m.id, r: Math.min(1.5, Math.max(0.22, Math.max(e.w, e.l) * 0.46)), h: e.h, camp: h.camp, idle: h.idle,
      owl: speciesDef(b.m.speciesId)?.types.some((t) => NIGHT.has(t)) ?? false, stage: b.m.stage, seed: seedOf(`${b.m.id}:camp:life`),
      friends: this.bodies.flatMap((o, k) => (k !== i && friends(o.m.id, b.m.id) ? [k] : [])),
    };
  }

  /** One of them walks the last steps to a hand itself. True once at (x, z). */
  bring(at: number, x: number, z: number, yaw: number, dt: number): boolean {
    const c = this.mind?.campers[at];
    if (c === undefined) return true;
    const dx = x - c.x; const dz = z - c.z; const d = Math.hypot(dx, dz); const s = Math.min(d, 1.4 * dt);
    if (d > 0.02) { c.x += (dx / d) * s; c.z += (dz / d) * s; }
    const off = (d > 0.5 ? Math.atan2(dx, dz) : yaw) - c.yaw;
    c.yaw = c.yaw + Math.atan2(Math.sin(off), Math.cos(off)) * (1 - Math.exp(-dt * 6));
    return d < 0.05;
  }

  dispose(): void {
    for (const b of this.bodies) { b.bb.object.removeFromParent(); b.bb.dispose(); b.lease?.release(); }
  }
}
