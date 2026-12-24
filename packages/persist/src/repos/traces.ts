import { and, desc, eq, gte, isNull } from 'drizzle-orm';
import type { Tx } from '../db';
import { fireGuests, flowers, players } from '../schema/index';

export interface Flower {
  readonly id: number;
  readonly ownerId: string;
  readonly name: string;
  readonly x: number;
  readonly z: number;
  readonly speciesId: string;
  readonly level: number;
  readonly at: Date;
}

/**
 * Traces of other trainers (migration 0035): who rested at a fire (the fire itself is a ghost's row, `ghosts.ts`), and the flowers where a
 * challenge run lost a creature.
 */
export const traceRepo = {
  /** The visitor rested at the owner's fire. False when they already had since the owner was last told. */
  async rest(tx: Tx, ownerId: string, visitorId: string, name: string, now: Date): Promise<boolean> {
    const rows = await tx.insert(fireGuests).values({ ownerId, visitorId, name, at: now }).onConflictDoNothing().returning({ v: fireGuests.visitorId });
    return rows.length > 0;
  },

  /** Whose fires the visitor already rested at. */
  async restedAt(tx: Tx, visitorId: string): Promise<string[]> {
    return (await tx.select({ o: fireGuests.ownerId }).from(fireGuests).where(eq(fireGuests.visitorId, visitorId))).map((r) => r.o);
  },

  /** Who rested at the owner's fire, latest first; they are told now, and forgotten. */
  async guests(tx: Tx, ownerId: string): Promise<string[]> {
    const rows = await tx.delete(fireGuests).where(eq(fireGuests.ownerId, ownerId)).returning({ name: fireGuests.name, at: fireGuests.at });
    return rows.sort((a, b) => b.at.getTime() - a.at.getTime()).map((r) => r.name);
  },

  async plant(tx: Tx, f: Omit<Flower, 'id' | 'at'> & { readonly zoneId: string }, now: Date): Promise<void> {
    await tx.insert(flowers).values({ ...f, at: now });
  },

  /** The zone's flowers since `since`, latest first (banned trainers' left out). */
  async flowers(tx: Tx, zoneId: string, since: Date, limit: number): Promise<Flower[]> {
    const rows = await tx
      .select({ f: flowers })
      .from(flowers)
      .innerJoin(players, eq(players.id, flowers.ownerId))
      .where(and(eq(flowers.zoneId, zoneId), gte(flowers.at, since), isNull(players.bannedAt)))
      .orderBy(desc(flowers.at))
      .limit(limit);
    return rows.map(({ f }) => ({ id: f.id, ownerId: f.ownerId, name: f.name, x: f.x, z: f.z, speciesId: f.speciesId, level: f.level, at: f.at }));
  },
};

export type TraceRepo = typeof traceRepo;
