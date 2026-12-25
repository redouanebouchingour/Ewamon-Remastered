/**
 * Ambient creatures (content `ambientFor`, client IMPLEMENTATION-NOTES "Creatures standing in the world"): Ewamon living
 * in the zone as dressing. A pet beside a townsperson, one at the water's edge, one resting by the road, a helper beside
 * each healer. No interactable, no collision, nothing the server knows of.
 *
 * Each is a `StandingCreature`: past the far distance it holds still and leases nothing. A creature in a hall shows only
 * while the player stands in that hall (halls are roofless and sit in the outer band, like the Sunken Crypt's static);
 * one with a `when` flag only once the player holds it. A battle hides them all. The SceneDirector syncs them on zone
 * load, on every flag refresh and on unload, beside the legendary statics.
 *
 * They live a little (2026-12-24, `creatureLife.ts`): `frame` lets those near the player amble, graze, sleep, look up and run off.
 * One that is `asleep` does none of that: it sleeps (its rig's `sleep`) where it lies, among what it lies among, and looks out for a moment when
 * somebody runs up to it.
 */
import { ambientFor, interiorAt } from '@ewa/content';
import type { AmbientCreature, ZoneId } from '@ewa/content';
import { TaleThing } from '@ewa/render';
import type { Material } from 'three/webgpu';
import { species } from '../data/content';
import { CreatureLife } from './creatureLife';
import type { LifeEnv } from './creatureLife';
import { StandingCreature } from './standingCreature';
import type { StandingDeps } from './standingCreature';

interface AmbientView {
  readonly def: AmbientCreature;
  readonly c: StandingCreature;
  readonly life: CreatureLife;
  /** what it lies among */
  readonly thing: TaleThing | null;
  /** seconds until a sleeper can be woken again */
  rest: number;
}

/** A sleeper wakes for somebody this near (m) at this pace (m/s), looks (its `idle_peek`), and is not woken again for a while (s). */
export const NAP = Object.freeze({ nearM: 2.6, mps: 3.2, restS: 14 });

/** Those who are up at night. */
const NIGHT_TYPES: ReadonlySet<string> = new Set(['Ghost', 'Dark']);

function seedOf(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

/** A stable key per authored creature (its zone, species and spot). */
function keyOf(c: AmbientCreature): string {
  return `ambient:${c.zoneId}:${c.species}:${c.x},${c.z}`;
}

export class AmbientCreatureViews {
  private readonly views = new Map<string, AmbientView>();
  private zoneId: ZoneId | null = null;
  private hidden = false;
  /** a species that has left its place for a while (the roost-keeper's bird, lent out) */
  private gone: string | null = null;
  private viewerX = Number.NaN;
  private viewerZ = Number.NaN;
  /** the hall the player stands in (null = outdoors), re-read on every viewer move */
  private hall: string | null = null;

  /** `material`: what the people wear, for the small things a creature lies among (none without it) */
  constructor(private readonly d: StandingDeps, private readonly material: Material | null = null) {}

  /** Spawns the zone's creatures these flags show and despawns the rest (null zone = clear). */
  sync(zoneId: ZoneId | null, flags: ReadonlySet<string>): void {
    if (zoneId !== this.zoneId) this.clear();
    this.zoneId = zoneId;
    if (zoneId === null) return;
    const want = new Map<string, AmbientCreature>();
    for (const c of ambientFor(zoneId)) if (c.when === undefined || flags.has(c.when)) want.set(keyOf(c), c);
    for (const [k, v] of [...this.views]) {
      if (want.has(k)) continue;
      v.c.dispose(); v.thing?.dispose();
      this.views.delete(k);
    }
    for (const [k, def] of want) {
      if (this.views.has(k)) continue;
      const c = new StandingCreature(this.d, def.species, k, def.x, def.z, def.facing ?? null);
      const sp = species(def.species);
      const life = new CreatureLife(def.x, def.z, def.facing ?? null, {
        heightM: sp?.heightM ?? 1, pet: def.near !== undefined, indoors: def.interior !== undefined, sleeps: sp === undefined || !sp.types.some((t) => NIGHT_TYPES.has(t)), seed: seedOf(k),
      });
      const v: AmbientView = { def, c, life, thing: this.put(def), rest: 0 };
      this.views.set(k, v);
      this.apply(v);
      c.setViewer(this.viewerX, this.viewerZ);
    }
  }

  /** The player moved (2 Hz): near creatures move, far ones hold still; a hall's creatures show while the player is in it. */
  setViewer(x: number, z: number): void {
    this.viewerX = x;
    this.viewerZ = z;
    const hall = this.zoneId === null || !Number.isFinite(x) ? null : (interiorAt(this.zoneId, x, z)?.def.id ?? null);
    const hallChanged = hall !== this.hall;
    this.hall = hall;
    for (const v of this.views.values()) {
      if (hallChanged) this.apply(v);
      v.c.setViewer(x, z);
    }
  }

  /** Per frame: those near the player live on; `onFright` hears of one that runs. Allocates nothing. */
  frame(dtS: number, e: LifeEnv, onFright: (x: number, z: number) => void): void {
    if (this.hidden) return;
    for (const v of this.views.values()) {
      if (!v.c.isNear || !v.c.isShown || v.c.bb === null) continue;
      if (v.def.asleep === true) { this.nap(v, dtS, e); continue; }
      const l = v.life;
      const x = l.x; const z = l.z; const yaw = l.yaw;
      if (l.step(dtS, e)) onFright(l.x, l.z);
      if (l.x !== x || l.z !== z || l.yaw !== yaw) v.c.moveTo(l.x, l.z, l.yaw);
      v.c.bb.setRest(l.nod, l.crouch);
    }
  }

  private put(def: AmbientCreature): TaleThing | null {
    if (def.among === undefined || this.material === null) return null;
    const t = new TaleThing(def.among, this.material);
    t.object.position.set(def.x, this.d.height(def.x, def.z), def.z);
    t.object.rotation.y = def.facing ?? 0;
    this.d.parent.add(t.object);
    return t;
  }

  private nap(v: AmbientView, dtS: number, e: LifeEnv): void {
    const rig = v.c.bb!.rigPlayer;
    v.rest = Math.max(0, v.rest - dtS);
    if (rig === null || e.still) return;
    rig.setAsleep(true);
    if (v.rest > 0 || e.pace < NAP.mps || Math.hypot(e.px - v.def.x, e.pz - v.def.z) > NAP.nearM) return;
    if (rig.play('idle_peek')) v.rest = NAP.restS;
  }

  /** `species` is out (null: back in its place). */
  setAway(species: string | null): void {
    this.gone = species;
    for (const v of this.views.values()) this.apply(v);
  }

  /** Hidden while a battle is on (World3D `enterBattle` / `exitBattle`). */
  setHidden(hidden: boolean): void {
    this.hidden = hidden;
    for (const v of this.views.values()) this.apply(v);
  }

  get size(): number {
    return this.views.size;
  }

  /** How many are shown right now (tests / debug). */
  get shownCount(): number {
    let n = 0;
    for (const v of this.views.values()) if (v.c.isShown && v.c.bb !== null) n++;
    return n;
  }

  /** How many are near (their rigs awake) right now (tests / debug). */
  get awakeCount(): number {
    let n = 0;
    for (const v of this.views.values()) if (v.c.isNear) n++;
    return n;
  }

  clear(): void {
    for (const v of this.views.values()) { v.c.dispose(); v.thing?.dispose(); }
    this.views.clear();
  }

  private apply(v: AmbientView): void {
    const inHall = v.def.interior === undefined || v.def.interior === this.hall;
    const on = !this.hidden && inHall && v.def.species !== this.gone;
    v.c.setShown(on);
    if (v.thing !== null) v.thing.object.visible = on;
  }
}
