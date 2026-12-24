/**
 * Phase B1 — legendary statics in the world (content `staticsFor(zoneId)`, `LegendaryStatic`). Each static whose gate
 * (`when`: `badge:<id>` → the `badge:<id>` flag, `flag:<f>` → `f`) is held and whose capture / win flag is not, stands
 * as a creature billboard at `nearestWalkable(h, x, z, 8)` — exactly where the server snaps it before its range check
 * (ZoneRoom `onInteract`) — with a `static` interactable ("Challenge"); `E` sends `interact {kind:'static', targetId:
 * species}`. A static disappears as soon as its flag arrives (`sync` on every flag refresh). Same billboard pattern as
 * `SpawnViews` (renderer sprite pool, one client group); the SceneDirector drives `sync` / `clear`.
 *
 * Textures (client IMPLEMENTATION-NOTES "Creature textures"): a static holds its front's atlas while it stands.
 */
import type { Group } from 'three/webgpu';
import { interiorAt, staticReturns, staticSpot, staticsFor } from '@ewa/content';
import type { LegendaryStatic, ZoneId } from '@ewa/content';
import type { CreatureBillboard, SpriteDescriptor } from '@ewa/render';
import { speciesName } from '../data/content';
import { NO_LEASE, sideFor } from './creatureTextures';
import type { LeaseSprites, SpriteLease } from './creatureTextures';
import type { InteractionTargets } from './interaction';
import { makeInteractable } from './interaction';

/** The interactable id of a static (spawn ids are server-generated; the prefix keeps them apart). */
export const STATIC_PREFIX = 'static:';
export function staticTargetId(interactableId: string): string {
  return interactableId.startsWith(STATIC_PREFIX) ? interactableId.slice(STATIC_PREFIX.length) : interactableId;
}

/** The flag a static's `when` gate needs (the client flag set carries `badge:<id>` for held badges). */
export function staticGateFlag(st: Pick<LegendaryStatic, 'when'>): string {
  return st.when.startsWith('badge:') ? st.when : st.when.slice('flag:'.length);
}

export interface PlacedStatic {
  readonly species: string;
  readonly level: number;
  readonly flag: string;
  readonly x: number;
  readonly z: number;
  /** the hall it waits in (content `LegendaryStatic.interior`), else null */
  readonly interior: string | null;
}

/** The statics of `zoneId` that stand for these flags, at the server's snapped position; one that was beaten and is not in `caught` stands again after the title (content `staticReturns`). */
export function visibleStatics(zoneId: ZoneId, flags: ReadonlySet<string>, caught: ReadonlySet<string> | null = null): PlacedStatic[] {
  const list = staticsFor(zoneId);
  if (list.length === 0) return [];
  const out: PlacedStatic[] = [];
  for (const st of list) {
    if (!flags.has(staticGateFlag(st)) || (flags.has(st.flag) && !(caught !== null && staticReturns(st, flags, caught)))) continue;
    const { x, z } = staticSpot(st);
    out.push({ species: st.species, level: st.level, flag: st.flag, x, z, interior: st.interior?.building ?? null });
  }
  return out;
}

export interface LegendaryViewDeps {
  readonly parent: Group;
  acquire(d: SpriteDescriptor): CreatureBillboard;
  descriptor(speciesId: string, key: string): SpriteDescriptor | null;
  /** the textures of the side a static shows, held while it stands (`CreatureTextures.show`) */
  readonly leaseSprites: LeaseSprites;
  height(x: number, z: number): number;
  readonly targets: InteractionTargets;
  interactKey(): string;
  /** the species this player holds or has caught */
  caught?(): ReadonlySet<string>;
}

const SIDE = sideFor('static');

interface StaticView {
  readonly species: string;
  readonly bb: CreatureBillboard | null;
  readonly x: number;
  readonly z: number;
  /** the hall it waits in: its card shows only while the player stands in that hall (halls are roofless) */
  readonly interior: string | null;
  /** the front's atlas, while it stands */
  readonly lease: SpriteLease;
}

export class LegendaryViews {
  private readonly views = new Map<string, StaticView>();
  /** the player's position (NaN until known) */
  private viewerX = Number.NaN;
  private viewerZ = Number.NaN;
  private zoneId: ZoneId | null = null;
  /** a battle is on: every static's card steps aside (its battle copy fights on the stage, in a hall on the same spot) */
  private hidden = false;

  constructor(private readonly d: LegendaryViewDeps) {}

  /** The player moved (World3D: the zone's arrival point, then every nameplate refresh, 2 Hz): a hall's static shows while they stand in it. */
  setViewer(x: number, z: number): void {
    this.viewerX = x;
    this.viewerZ = z;
    for (const v of this.views.values()) this.applyVisible(v);
  }

  /** Hides every static's card while a battle is on (World3D `enterBattle` / `exitBattle`), like the raid den's boss. */
  setHidden(hidden: boolean): void {
    this.hidden = hidden;
    for (const v of this.views.values()) this.applyVisible(v);
  }

  get size(): number {
    return this.views.size;
  }

  has(species: string): boolean {
    return this.views.has(species);
  }

  /** Spawns the statics that should stand for these flags and despawns the rest (null zone = clear). */
  sync(zoneId: ZoneId | null, flags: ReadonlySet<string>): void {
    this.zoneId = zoneId;
    const want = zoneId === null ? [] : visibleStatics(zoneId, flags, this.d.caught?.() ?? null);
    const keep = new Set(want.map((w) => w.species));
    for (const id of [...this.views.keys()]) if (!keep.has(id)) this.remove(id);
    for (const w of want) if (!this.views.has(w.species)) this.add(w);
  }

  /** Despawns every static (zone unload). */
  clear(): void {
    for (const id of [...this.views.keys()]) this.remove(id);
  }

  private add(w: PlacedStatic): void {
    const desc = this.d.descriptor(w.species, `${STATIC_PREFIX}${w.species}`);
    let bb: CreatureBillboard | null = null;
    let lease = NO_LEASE;
    if (desc !== null) {
      lease = this.d.leaseSprites(w.species, SIDE);
      bb = this.d.acquire(desc);
      bb.setFacing(SIDE);
      bb.setPosition(w.x, this.d.height(w.x, w.z), w.z);
      this.d.parent.add(bb.object);
    }
    const v: StaticView = { species: w.species, bb, x: w.x, z: w.z, interior: w.interior, lease };
    this.views.set(w.species, v);
    this.applyVisible(v);
    this.d.targets.addDynamic(makeInteractable(`${STATIC_PREFIX}${w.species}`, 'static', w.x, w.z, 'Challenge', `${speciesName(w.species)} Lv ${w.level}`, this.d.interactKey()));
  }

  private remove(species: string): void {
    const v = this.views.get(species);
    if (v === undefined) return;
    v.bb?.object.removeFromParent();
    v.bb?.dispose();
    v.lease.release();
    this.views.delete(species);
    this.d.targets.removeDynamic(`${STATIC_PREFIX}${species}`);
  }

  /** Hidden during a battle; a static in a hall shows only while the player stands in that hall. */
  private applyVisible(v: StaticView): void {
    if (v.bb === null) return;
    let shown = !this.hidden;
    if (shown && v.interior !== null) {
      const hall = this.zoneId === null ? null : interiorAt(this.zoneId, this.viewerX, this.viewerZ);
      shown = hall?.def.building === v.interior;
    }
    v.bb.object.visible = shown;
  }
}
