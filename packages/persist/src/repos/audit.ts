import { and, desc, eq, gte, lt, or, sql } from 'drizzle-orm';
import type { SQL } from 'drizzle-orm';
import type { Tx } from '../db';
import { auditLog } from '../schema/index';
import type { AuditRow } from '../schema/index';

export interface AuditEntry {
  /** null = system */
  readonly actorId: string | null;
  readonly action: string;
  readonly subject: string | null;
  readonly detail: Record<string, unknown>;
}

export const auditRepo = {
  async write(tx: Tx, e: AuditEntry, now: Date): Promise<void> {
    await tx.insert(auditLog).values({ actorId: e.actorId, action: e.action, subject: e.subject, detail: e.detail, at: now });
  },

  /** How often a player's own `action` was written since `since`, and what its `detail.<field>` numbers add up to. */
  async tally(tx: Tx, actorId: string, action: string, since: Date, field = 'amount'): Promise<{ readonly n: number; readonly sum: number }> {
    const [r] = await tx
      .select({ n: sql<number>`count(*)::int`, sum: sql<number>`coalesce(sum((${auditLog.detail} ->> ${field}::text)::numeric), 0)::int` })
      .from(auditLog)
      .where(and(eq(auditLog.actorId, actorId), eq(auditLog.action, action), gte(auditLog.at, since)));
    return { n: Number(r?.n ?? 0), sum: Number(r?.sum ?? 0) };
  },

  /** Whether a player's own row of this action on this subject was written at `since` or later: what was saved with it was saved too. */
  async wrote(tx: Tx, actorId: string, action: string, subject: string, since: Date): Promise<boolean> {
    const rows = await tx
      .select({ id: auditLog.id })
      .from(auditLog)
      .where(and(eq(auditLog.actorId, actorId), gte(auditLog.at, since), eq(auditLog.action, action), eq(auditLog.subject, subject)))
      .limit(1);
    return rows.length > 0;
  },

  /**
   * Newest first. `playerId`: rows this player did (actor) or that were done to them (subject); `beforeId`: an id
   * cursor for the next page (rows with a smaller id), so a cursor read sorts by id alone (insertion order).
   */
  async recent(tx: Tx, q: { actorId?: string; action?: string; playerId?: string; beforeId?: number; byId?: boolean; limit?: number }): Promise<AuditRow[]> {
    const conds: SQL[] = [];
    if (q.actorId !== undefined) conds.push(eq(auditLog.actorId, q.actorId));
    if (q.action !== undefined) conds.push(eq(auditLog.action, q.action));
    if (q.playerId !== undefined) conds.push(or(eq(auditLog.actorId, q.playerId), eq(auditLog.subject, q.playerId))!);
    if (q.beforeId !== undefined) conds.push(lt(auditLog.id, q.beforeId));
    return tx
      .select()
      .from(auditLog)
      .where(conds.length ? and(...conds) : undefined)
      .orderBy(...(q.byId === true ? [desc(auditLog.id)] : [desc(auditLog.at), desc(auditLog.id)]))
      .limit(Math.min(500, Math.max(1, q.limit ?? 100)));
  },
};

export type AuditRepo = typeof auditRepo;
