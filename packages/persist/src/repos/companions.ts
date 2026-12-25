import { and, asc, eq, inArray, isNull, lte, or, sql } from 'drizzle-orm';
import type { Tx } from '../db';
import { companionMemories, companions } from '../schema/index';
import type { CompanionRow } from '../schema/index';

export type CompanionFoe = 'wild' | 'trainer' | 'player';

/** The new pages of a creature's book (content `CompanionMemoryKind`), beside what its history already holds. */
export type CompanionMemoryDetail =
  /** `foe`: a species id (`wild`), a trainer's content id (`trainer`), or a name as it was (`player`: another trainer, a ghost, the rival) */
  | { readonly kind: 'firstWin'; readonly foeKind: CompanionFoe; readonly foe: string; readonly zoneId: string }
  /** it landed the last blow on `species`, the last of league trainer `leagueId` */
  | { readonly kind: 'leader'; readonly leagueId: string; readonly species: string; readonly zoneId: string }
  | { readonly kind: 'closeCall'; readonly hp: number; readonly maxHp: number; readonly foeKind: CompanionFoe; readonly foe: string; readonly zoneId: string }
  /** `host`: whose fire it was, null = a camp by the road */
  | { readonly kind: 'firstCamp'; readonly host: string | null; readonly zoneId: string }
  /** another trainer sat at the same fire (`with` their name as it was); `ref` their id */
  | { readonly kind: 'shared'; readonly with: string; readonly zoneId: string }
  /** it fought in the raid that brought down the giant `species`; `ref` the species */
  | { readonly kind: 'raid'; readonly species: string; readonly zoneId: string }
  | { readonly kind: 'road'; readonly km: number; readonly zoneId: string }
  | { readonly kind: 'summit'; readonly zoneId: string }
  /** the player kept a picture of it: `of` content `CompanionPicture` (also the `ref`), `species` what it was then */
  | { readonly kind: 'picture'; readonly of: 'first' | 'evolved' | 'shiny' | 'team'; readonly species: string; readonly zoneId: string };

export interface CompanionMemory {
  readonly creatureId: string;
  readonly detail: CompanionMemoryDetail;
  readonly at: Date;
}

export interface CompanionGain {
  readonly walkedM?: number;
  readonly wins?: number;
  readonly mends?: number;
}

const c = companions;
const m = companionMemories;

/** The player's own creatures as companions (migration 0036). Every write names the owner: a story belongs to two. */
export const companionRepo = {
  /** A creature comes to a trainer. `whole`: from here on we see everything the two do. Nothing when they already had a story. */
  async open(tx: Tx, creatureId: string, ownerId: string, whole: boolean, now: Date): Promise<void> {
    await tx.insert(c).values({ creatureId, ownerId, whole, since: now }).onConflictDoNothing();
  },

  /** Adds to the counts of `ids` (a row is made where there was none); returns the rows as they are now. */
  async add(tx: Tx, ownerId: string, ids: readonly string[], g: CompanionGain, now: Date): Promise<CompanionRow[]> {
    if (ids.length === 0) return [];
    const walkedM = Math.max(0, Math.floor(g.walkedM ?? 0)); const wins = g.wins ?? 0; const mends = g.mends ?? 0;
    return tx
      .insert(c)
      .values([...ids].sort().map((creatureId) => ({ creatureId, ownerId, walkedM, wins, mends, since: now })))
      .onConflictDoUpdate({ target: [c.creatureId, c.ownerId], set: { walkedM: sql`${c.walkedM} + ${walkedM}`, wins: sql`${c.wins} + ${wins}`, mends: sql`${c.mends} + ${mends}` } })
      .returning();
  },

  /** An evening at a fire, for those of `ids` whose last one was `gapMs` ago or longer; returns their rows. */
  async camp(tx: Tx, ownerId: string, ids: readonly string[], gapMs: number, now: Date): Promise<CompanionRow[]> {
    if (ids.length === 0) return [];
    await tx.insert(c).values([...ids].sort().map((creatureId) => ({ creatureId, ownerId, since: now }))).onConflictDoNothing();
    return tx
      .update(c)
      .set({ camps: sql`${c.camps} + 1`, campedAt: now })
      .where(and(eq(c.ownerId, ownerId), inArray(c.creatureId, [...ids]), or(isNull(c.campedAt), lte(c.campedAt, new Date(now.getTime() - gapMs)))))
      .returning();
  },

  async of(tx: Tx, ownerId: string, ids: readonly string[]): Promise<CompanionRow[]> {
    if (ids.length === 0) return [];
    return tx.select().from(c).where(and(eq(c.ownerId, ownerId), inArray(c.creatureId, [...ids])));
  },

  /** Writes a page, once per kind and `ref`. False when it was there already. */
  async remember(tx: Tx, ownerId: string, creatureId: string, detail: CompanionMemoryDetail, ref: string, now: Date): Promise<boolean> {
    const rows = await tx.insert(m).values({ creatureId, ownerId, kind: detail.kind, ref, detail, at: now }).onConflictDoNothing().returning({ id: m.id });
    return rows.length > 0;
  },

  /** As `remember`, at most `max` pages of that kind for this creature and owner. */
  async rememberFew(tx: Tx, ownerId: string, creatureId: string, detail: CompanionMemoryDetail, ref: string, max: number, now: Date): Promise<boolean> {
    const have = await tx.select({ ref: m.ref }).from(m).where(and(eq(m.ownerId, ownerId), eq(m.creatureId, creatureId), eq(m.kind, detail.kind)));
    return have.length >= max || have.some((r) => r.ref === ref) ? false : companionRepo.remember(tx, ownerId, creatureId, detail, ref, now);
  },

  /** The pages of `ids` with this owner, oldest first. */
  async memories(tx: Tx, ownerId: string, ids: readonly string[]): Promise<CompanionMemory[]> {
    if (ids.length === 0) return [];
    const rows = await tx.select().from(m).where(and(eq(m.ownerId, ownerId), inArray(m.creatureId, [...ids]))).orderBy(asc(m.at), asc(m.id));
    return rows.map((r) => ({ creatureId: r.creatureId, detail: r.detail as unknown as CompanionMemoryDetail, at: r.at }));
  },
};

export type CompanionRepo = typeof companionRepo;
