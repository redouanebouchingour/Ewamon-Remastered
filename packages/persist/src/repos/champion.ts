import { and, asc, desc, eq, gt, inArray, isNull, sql } from 'drizzle-orm';
import type { Tx } from '../db';
import { daycareStays, players, roamerTrails, towerWeeks } from '../schema/index';

export interface TowerWeek { readonly best: number; readonly floors: number }
export interface RoamerTrail { readonly leg: number; readonly found: number; readonly hpPct: number; readonly caughtAt: Date | null }

const NO_WEEK: TowerWeek = Object.freeze({ best: 0, floors: 0 });
const NEW_TRAIL: RoamerTrail = Object.freeze({ leg: 0, found: 0, hpPct: 100, caughtAt: null });

/** After the title (migration 0038): the tower by the week, everybody's own trail of the roamer, what the Daycare's guests learned. */
export const championRepo = {
  async towerWeek(tx: Tx, playerId: string, week: number): Promise<TowerWeek> {
    const [r] = await tx.select({ best: towerWeeks.best, floors: towerWeeks.floors }).from(towerWeeks).where(and(eq(towerWeeks.playerId, playerId), eq(towerWeeks.week, week))).limit(1);
    return r ?? NO_WEEK;
  },

  /** `wins` in a row this week; the higher stays, and its day with it. */
  async towerReached(tx: Tx, playerId: string, week: number, wins: number, now: Date): Promise<TowerWeek> {
    const [r] = await tx
      .insert(towerWeeks)
      .values({ playerId, week, best: wins, at: now })
      .onConflictDoUpdate({
        target: [towerWeeks.playerId, towerWeeks.week],
        set: { best: sql`greatest(${towerWeeks.best}, excluded.best)`, at: sql`case when excluded.best > ${towerWeeks.best} then excluded.at else ${towerWeeks.at} end` },
      })
      .returning({ best: towerWeeks.best, floors: towerWeeks.floors });
    return r!;
  },

  /** Takes the reward of `floor` for this week: true once, and only for a floor above those already paid. */
  async towerPay(tx: Tx, playerId: string, week: number, floor: number, now: Date): Promise<boolean> {
    const rows = await tx
      .insert(towerWeeks)
      .values({ playerId, week, floors: floor, at: now })
      .onConflictDoUpdate({ target: [towerWeeks.playerId, towerWeeks.week], set: { floors: floor }, setWhere: sql`${towerWeeks.floors} < ${floor}` })
      .returning({ floors: towerWeeks.floors });
    return rows.length > 0;
  },

  /** The highest climbs of the week, the earlier of two as high first; nobody banned. */
  async towerBoard(tx: Tx, week: number, limit: number): Promise<{ readonly name: string; readonly best: number }[]> {
    return tx
      .select({ name: players.username, best: towerWeeks.best })
      .from(towerWeeks)
      .innerJoin(players, eq(players.id, towerWeeks.playerId))
      .where(and(eq(towerWeeks.week, week), gt(towerWeeks.best, 0), isNull(players.bannedAt)))
      .orderBy(desc(towerWeeks.best), asc(towerWeeks.at), asc(players.usernameLower))
      .limit(Math.min(100, Math.max(1, limit)));
  },

  async trail(tx: Tx, playerId: string, season: number): Promise<RoamerTrail> {
    const [r] = await tx.select().from(roamerTrails).where(and(eq(roamerTrails.playerId, playerId), eq(roamerTrails.season, season))).limit(1);
    return r === undefined ? NEW_TRAIL : { leg: r.leg, found: r.found, hpPct: r.hpPct, caughtAt: r.caughtAt };
  },

  async setTrail(tx: Tx, playerId: string, season: number, t: RoamerTrail, now: Date): Promise<void> {
    const v = { leg: t.leg, found: t.found, hpPct: t.hpPct, caughtAt: t.caughtAt, at: now };
    await tx.insert(roamerTrails).values({ playerId, season, ...v }).onConflictDoUpdate({ target: [roamerTrails.playerId, roamerTrails.season], set: v });
  },

  /** A creature was left with the keeper now. */
  async stayBegins(tx: Tx, creatureId: string, now: Date): Promise<void> {
    await tx.insert(daycareStays).values({ creatureId, leftAt: now }).onConflictDoUpdate({ target: daycareStays.creatureId, set: { leftAt: now } });
  },
  async stayEnds(tx: Tx, creatureId: string): Promise<void> {
    await tx.delete(daycareStays).where(eq(daycareStays.creatureId, creatureId));
  },
  /** Since when each of these is there; one left before migration 0038 is missing. */
  async stays(tx: Tx, creatureIds: readonly string[]): Promise<Map<string, Date>> {
    if (creatureIds.length === 0) return new Map();
    const rows = await tx.select().from(daycareStays).where(inArray(daycareStays.creatureId, [...creatureIds]));
    return new Map(rows.map((r) => [r.creatureId, r.leftAt]));
  },
};

export type ChampionRepo = typeof championRepo;
