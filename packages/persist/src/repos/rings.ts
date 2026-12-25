import { and, desc, eq, isNull, ne, notExists, or, sql } from 'drizzle-orm';
import type { Tx } from '../db';
import { orbRings, playerBlocks, players } from '../schema/index';

export interface RingRow { readonly id: string; readonly code: string; readonly speciesId: string; readonly worn: boolean; readonly at: Date }
export interface RailRow { readonly name: string; readonly code: string; readonly speciesId: string; readonly at: Date }

/** Rings made at the anvil of Cinderhold (migration 0040). Callers hold the player's row lock when they write. */
export const ringRepo = {
  /** A new ring, and the one round the orbs from now on. Over `keep` the oldest that is not worn makes room. */
  async add(tx: Tx, playerId: string, code: string, speciesId: string, keep: number, now: Date): Promise<void> {
    await tx.update(orbRings).set({ worn: false }).where(and(eq(orbRings.playerId, playerId), orbRings.worn));
    await tx.insert(orbRings).values({ playerId, code, speciesId, worn: true, at: now });
    await tx.execute(sql`delete from ${orbRings} where ${orbRings.id} in (
      select id from orb_rings where player_id = ${playerId} order by worn desc, at desc offset ${Math.max(1, keep)})`);
  },

  /** Puts one of the trainer's own rings on (null = the shop's again). False: not theirs. */
  async wear(tx: Tx, playerId: string, id: string | null): Promise<boolean> {
    if (id !== null) {
      const [own] = await tx.select({ id: orbRings.id }).from(orbRings).where(and(eq(orbRings.id, id), eq(orbRings.playerId, playerId))).limit(1);
      if (own === undefined) return false;
    }
    await tx.update(orbRings).set({ worn: false }).where(and(eq(orbRings.playerId, playerId), orbRings.worn));
    if (id !== null) await tx.update(orbRings).set({ worn: true }).where(eq(orbRings.id, id));
    return true;
  },

  /** The ring round a trainer's orbs, '' = the shop's. */
  async worn(tx: Tx, playerId: string): Promise<string> {
    const [r] = await tx.select({ code: orbRings.code }).from(orbRings).where(and(eq(orbRings.playerId, playerId), orbRings.worn)).limit(1);
    return r?.code ?? '';
  },

  /** Their own, the newest first. */
  async mine(tx: Tx, playerId: string): Promise<RingRow[]> {
    return tx
      .select({ id: orbRings.id, code: orbRings.code, speciesId: orbRings.speciesId, worn: orbRings.worn, at: orbRings.at })
      .from(orbRings)
      .where(eq(orbRings.playerId, playerId))
      .orderBy(desc(orbRings.at));
  },

  /** The latest ring of each of the last `limit` others who made one; nobody who is banned, and nobody this trainer blocks or is blocked by. */
  async rail(tx: Tx, playerId: string, limit: number): Promise<RailRow[]> {
    const last = tx
      .selectDistinctOn([orbRings.playerId], { playerId: orbRings.playerId, code: orbRings.code, speciesId: orbRings.speciesId, at: orbRings.at })
      .from(orbRings)
      .where(ne(orbRings.playerId, playerId))
      .orderBy(orbRings.playerId, desc(orbRings.at))
      .as('last');
    return tx
      .select({ name: players.username, code: last.code, speciesId: last.speciesId, at: last.at })
      .from(last)
      .innerJoin(players, eq(players.id, last.playerId))
      .where(and(isNull(players.bannedAt), notExists(tx.select({ one: sql`1` }).from(playerBlocks).where(or(
        and(eq(playerBlocks.blockerId, playerId), eq(playerBlocks.blockedId, last.playerId)),
        and(eq(playerBlocks.blockedId, playerId), eq(playerBlocks.blockerId, last.playerId)),
      )))))
      .orderBy(desc(last.at))
      .limit(Math.min(50, Math.max(1, limit)));
  },
};

export type RingRepo = typeof ringRepo;
