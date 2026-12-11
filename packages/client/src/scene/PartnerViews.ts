/**
 * Trainers' partners (client IMPLEMENTATION-NOTES "Creatures standing in the world"): beside every trainer the
 * SceneDirector stands in the world, its creature waits with it. A zone or gym hall trainer shows the creature it leads
 * with (`team[0]`), a league leader its ace (the last of its team). The partner stands just behind the trainer's right
 * shoulder, facing the way it faces, snapped to walkable ground. It walks along while its trainer walks up to a player
 * it spotted (`follow`), goes back with it (`home`), and steps aside for a battle (`setHidden`), like the HQ pets.
 *
 * Dressing only: no interactable, no collision. The director calls `sync` whenever its static actors change (zone load
 * and unload, pocket in and out, a leader moving with a flag); each creature is a `StandingCreature`, so a far one costs
 * no animation and no card textures.
 */
import { getHeightfield, interiorTrainers, LEAGUE, nearestWalkable, zone as zoneDef } from '@ewa/content';
import type { ZoneId } from '@ewa/content';
import { StandingCreature } from './standingCreature';
import type { StandingDeps } from './standingCreature';

/** How far a partner stands to the side of its trainer (m), at least: a wide creature stands clear by half its width. */
export const PARTNER_SIDE_M = 1.3;
/** … and how far behind its shoulder (m). */
export const PARTNER_BACK_M = 0.35;
/** The partner snaps to walkable ground within this radius (m), else stands where it was put. */
const SNAP_M = 3;

/** A trainer the director stands in the world, with its partner's species. */
export interface PartnerOwner {
  readonly id: string;
  readonly species: string;
  readonly x: number;
  readonly z: number;
  /** the trainer's heading, atan2(dx, dz): 0 faces +z */
  readonly angle: number;
}

/** The partner's spot beside a trainer at (x, z) facing `angle`: to its right, a little behind. */
export function partnerSpot(x: number, z: number, angle: number, widthM = 0): { readonly x: number; readonly z: number } {
  const side = Math.max(PARTNER_SIDE_M, widthM / 2 + 0.6);
  const fx = Math.sin(angle);
  const fz = Math.cos(angle);
  // the right of a heading (fx, fz) seen from above with +y up is (-fz, fx)
  return { x: x - fz * side - fx * PARTNER_BACK_M, z: z + fx * side - fz * PARTNER_BACK_M };
}

/**
 * The partner species of a director actor of `zoneId`: a zone or gym hall trainer's lead, a league leader's ace, else
 * null (an NPC, an unknown id, an empty team).
 */
export function partnerSpecies(zoneId: ZoneId, actorId: string): string | null {
  const t = zoneDef(zoneId).trainers.find((x) => x.id === actorId) ?? interiorTrainers(zoneId).find((x) => x.id === actorId);
  if (t !== undefined) return t.team[0]?.species ?? null;
  const l = LEAGUE.find((x) => x.id === actorId);
  if (l !== undefined) return l.team[l.team.length - 1]?.species ?? null;
  return null;
}

interface PartnerView {
  readonly owner: PartnerOwner;
  readonly c: StandingCreature;
  /** the snapped home spot */
  readonly hx: number;
  readonly hz: number;
  /** walking with its trainer (off its home spot) */
  away: boolean;
}

export class PartnerViews {
  private readonly views = new Map<string, PartnerView>();
  private hidden = false;
  private viewerX = Number.NaN;
  private viewerZ = Number.NaN;
  private anyAway = false;

  constructor(private readonly d: StandingDeps) {}

  /** The trainers standing now (zone + pocket); partners come and go with them. Null zone = none. */
  sync(zoneId: ZoneId | null, owners: readonly PartnerOwner[]): void {
    const want = new Map<string, PartnerOwner>();
    if (zoneId !== null) for (const o of owners) want.set(o.id, o);
    for (const [id, v] of [...this.views]) {
      const w = want.get(id);
      if (w === undefined || w.species !== v.owner.species || w.x !== v.owner.x || w.z !== v.owner.z || w.angle !== v.owner.angle) {
        v.c.dispose();
        this.views.delete(id);
      }
    }
    if (zoneId === null) return;
    const h = getHeightfield(zoneId);
    for (const o of want.values()) {
      if (this.views.has(o.id)) continue;
      const c = new StandingCreature(this.d, o.species, `partner:${o.id}`, o.x, o.z, o.angle);
      const at = partnerSpot(o.x, o.z, o.angle, c.widthM);
      const snap = nearestWalkable(h, at.x, at.z, SNAP_M);
      const [hx, hz] = snap ?? [at.x, at.z];
      c.moveTo(hx, hz, o.angle);
      c.setShown(!this.hidden);
      c.setViewer(this.viewerX, this.viewerZ);
      this.views.set(o.id, { owner: o, c, hx, hz, away: false });
    }
  }

  /** The player moved (2 Hz): near partners play, far ones hold still. */
  setViewer(x: number, z: number): void {
    this.viewerX = x;
    this.viewerZ = z;
    for (const v of this.views.values()) v.c.setViewer(x, z);
  }

  /** Per frame while trainer `id` walks up to the player (World3D, trainer sight): its partner walks beside it. */
  follow(id: string, x: number, z: number, angle: number): void {
    const v = this.views.get(id);
    if (v === undefined) return;
    const at = partnerSpot(x, z, angle, v.c.widthM);
    v.c.moveTo(at.x, at.z, angle);
    v.away = true;
    this.anyAway = true;
  }

  /** Every partner that walked off goes back to its spot (per frame when no trainer walks; a no-op when none moved). */
  home(): void {
    if (!this.anyAway) return;
    this.anyAway = false;
    for (const v of this.views.values()) {
      if (!v.away) continue;
      v.away = false;
      v.c.moveTo(v.hx, v.hz, v.owner.angle);
    }
  }

  /** Hidden while a battle is on (World3D `enterBattle` / `exitBattle`). */
  setHidden(hidden: boolean): void {
    this.hidden = hidden;
    for (const v of this.views.values()) v.c.setShown(!hidden);
  }

  get size(): number {
    return this.views.size;
  }

  /** The partner of trainer `id` (tests / debug). */
  of(id: string): { readonly species: string; readonly x: number; readonly z: number; readonly near: boolean; readonly shown: boolean } | null {
    const v = this.views.get(id);
    if (v === undefined) return null;
    return { species: v.c.species, x: v.c.posX, z: v.c.posZ, near: v.c.isNear, shown: v.c.isShown };
  }

  clear(): void {
    for (const v of this.views.values()) v.c.dispose();
    this.views.clear();
    this.anyAway = false;
  }
}
