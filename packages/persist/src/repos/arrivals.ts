import { and, desc, eq, gte, lt, sql } from 'drizzle-orm';
import type { Tx } from '../db';
import { arrivalTotals, playerArrivals } from '../schema/index';

export type ArrivalStep = 'visits' | 'signups' | 'battled' | 'nextDay' | 'weekLater';
export type ArrivalTotals = typeof arrivalTotals.$inferSelect;

/** "A week later" is any day from the 7th to the 13th after the sign-up; the row of a player is of no use after that. */
export const WEEK_LATER = [7, 13] as const;

const daysBetween = (from: string, to: string): number => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);

async function bump(tx: Tx, day: string, source: string, step: ArrivalStep): Promise<void> {
  await tx
    .insert(arrivalTotals)
    .values({ day, source, [step]: 1 })
    .onConflictDoUpdate({ target: [arrivalTotals.day, arrivalTotals.source], set: { [step]: sql`${arrivalTotals[step]} + 1` } });
}

/** Where people come from and how far they get (migration 0050). Days are UTC day keys, 'YYYY-MM-DD'. */
export const arrivalRepo = {
  /** Somebody without an account opened the site. */
  async visit(tx: Tx, day: string, source: string): Promise<void> {
    await bump(tx, day, source, 'visits');
  },

  async signup(tx: Tx, playerId: string, day: string, source: string): Promise<void> {
    await tx.insert(playerArrivals).values({ playerId, day, source });
    await bump(tx, day, source, 'signups');
  },

  /** A finished battle: the first one of a new player counts, every other one touches nothing. */
  async battled(tx: Tx, playerId: string): Promise<void> {
    const [row] = await tx.update(playerArrivals).set({ battled: true }).where(and(eq(playerArrivals.playerId, playerId), eq(playerArrivals.battled, false))).returning();
    if (row !== undefined) await bump(tx, row.day, row.source, 'battled');
  },

  /** A player is there on `today`. */
  async back(tx: Tx, playerId: string, today: string): Promise<void> {
    const [row] = await tx.select().from(playerArrivals).where(eq(playerArrivals.playerId, playerId)).for('update');
    if (row === undefined) return;
    const n = daysBetween(row.day, today);
    const step = n === 1 && !row.nextDay ? 'nextDay' : n >= WEEK_LATER[0] && n <= WEEK_LATER[1] && !row.weekLater ? 'weekLater' : null;
    if (step === null) return;
    await tx.update(playerArrivals).set({ [step]: true }).where(eq(playerArrivals.playerId, playerId));
    await bump(tx, row.day, row.source, step);
  },

  /** The totals since `day`, newest day first. */
  async totals(tx: Tx, day: string): Promise<ArrivalTotals[]> {
    return tx.select().from(arrivalTotals).where(gte(arrivalTotals.day, day)).orderBy(desc(arrivalTotals.day), desc(arrivalTotals.visits), arrivalTotals.source);
  },

  /** Forgets where players came from who signed up before `day`; the totals stay. */
  async forget(tx: Tx, day: string): Promise<number> {
    return (await tx.delete(playerArrivals).where(lt(playerArrivals.day, day)).returning({ id: playerArrivals.playerId })).length;
  },
};

export type ArrivalRepo = typeof arrivalRepo;
