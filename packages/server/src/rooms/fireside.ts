/**
 * Who sits at which fire in one zone room (SPEC §3.27): a trainer sits down with the team, everybody near sees it (`PlayerState.company`), and
 * another trainer may sit down at the same fire. Kept in the room only: nobody sits at a fire they are not in the world for. No Colyseus here.
 */
import { COMPANION, isFallen, leadLook } from '@ewa/content';
import type { ContentIndex } from '@ewa/core';
import type { Db, Repos, Tx } from '@ewa/persist';
import { encodeCompany, encodeLeadFlags } from '@ewa/protocol';
import type { CampGuest } from '@ewa/protocol';
import { companionsOf } from '../game/companions';

export interface Seat {
  /** the fire's own target (content `campSeat` / `fireTarget`), never a `campWith` */
  readonly fire: string;
  readonly x: number;
  readonly z: number;
  /** whose fire it is, null = a place's own */
  readonly host: string | null;
}

/** What it reads and writes of a player (the room's `PlayerState`). */
export interface Sitter { readonly id: string; readonly name: string; readonly x: number; readonly z: number; readonly inBattle: boolean; readonly inScene: boolean; company: string }

export class Fireside {
  private readonly seats = new Map<string, Seat>();
  private readonly teams = new Map<string, readonly CampGuest[]>();
  private readonly petAt = new Map<string, number>();

  constructor(private readonly d: { readonly repos: Repos & { readonly db: Db }; readonly content: ContentIndex }) {}

  seatOf(playerId: string): Seat | null { return this.seats.get(playerId) ?? null; }

  /** Down they sit, for everybody to see. */
  sit(p: Sitter, seat: Seat, team: readonly CampGuest[]): void {
    this.seats.set(p.id, seat);
    this.teams.set(p.id, team);
    p.company = encodeCompany({ ...seat, team });
  }

  /** Who of theirs lies there with them, by id. */
  teamOf(playerId: string): string[] { return (this.teams.get(playerId) ?? []).map((g) => g[0]); }

  /** The others at the fire `playerId` sits at. */
  beside(playerId: string): string[] {
    const mine = this.seats.get(playerId);
    return mine === undefined ? [] : [...this.seats].filter(([id, s]) => id !== playerId && s.x === mine.x && s.z === mine.z).map(([id]) => id);
  }

  /** Once a tick: whoever walked off, was drawn into a battle or left does not sit there any more. */
  tick(player: (id: string) => Sitter | undefined): void {
    for (const [id, s] of this.seats) {
      const p = player(id);
      if (p !== undefined && !p.inBattle && !p.inScene && Math.hypot(p.x - s.x, p.z - s.z) <= COMPANION.campLeaveM) continue;
      this.drop(id);
      if (p !== undefined) p.company = '';
    }
  }

  drop(playerId: string): void { this.seats.delete(playerId); this.teams.delete(playerId); this.petAt.delete(playerId); }

  /** Whether the others are shown this hand now (one every `petGapMs`). */
  mayPet(playerId: string, now: number): boolean {
    if (now - (this.petAt.get(playerId) ?? -Infinity) < COMPANION.petGapMs) return false;
    this.petAt.set(playerId, now);
    return true;
  }

  /** One of the trainer's own that is out: the lead, or one of the team at the fire. Null: not theirs, or in its orb. */
  async petted(playerId: string, creatureId: string, leadId: string | null): Promise<{ readonly speciesId: string; readonly stage: number } | null> {
    const at = this.teams.get(playerId)?.find((g) => g[0] === creatureId);
    if (at !== undefined) return { speciesId: at[1], stage: at[3] };
    if (creatureId !== leadId) return null;
    const { db } = this.d.repos;
    return db.transaction(async (tx) => {
      const c = await this.d.repos.creatures.recordById(tx, creatureId);
      const [k] = c?.ownerId === playerId ? await companionsOf(tx, this.d.repos, playerId, [creatureId]) : [];
      return c == null || k === undefined ? null : { speciesId: c.speciesId, stage: k.stage };
    });
  }

  /** The party that is on its feet, as the others see it. */
  async team(tx: Tx, playerId: string): Promise<CampGuest[]> {
    const party = (await this.d.repos.creatures.party(tx, playerId)).filter((c) => !isFallen(c) && c.hp > 0).slice(0, 6);
    const known = new Map((await companionsOf(tx, this.d.repos, playerId, party.map((c) => c.id))).map((k) => [k.creatureId, k.stage]));
    return party.map((c) => {
      const look = leadLook(this.d.content.species(c.speciesId), c.heldItem);
      return [c.id, c.speciesId, encodeLeadFlags({ isShiny: c.isShiny, isAlpha: c.isAlpha, form: look.form }), known.get(c.id) ?? 0];
    });
  }
}
