import { and, desc, eq, inArray, lt, sql } from 'drizzle-orm';
import type { Tx } from '../db';
import { clientErrors, feedback, players } from '../schema/index';
import type { FeedbackContext } from '../schema/index';

export interface Feedback {
  readonly id: number;
  readonly username: string;
  readonly kind: string;
  readonly text: string;
  readonly context: FeedbackContext;
  readonly at: Date;
}

export interface NewClientError {
  readonly fingerprint: string;
  readonly kind: string;
  readonly message: string;
  readonly stack: string;
  readonly build: string;
  readonly page: string;
  readonly browser: string;
}

export interface ClientError extends Omit<NewClientError, 'fingerprint'> {
  readonly id: number;
  readonly count: number;
  readonly firstAt: Date;
  readonly lastAt: Date;
}

/** How many different faults are kept: anybody may send one, so past this the one that was quiet longest makes room. */
export const ERROR_KINDS_MAX = 500;

/** What players write, and the faults of the game in their browsers (migration 0048). */
export const feedbackRepo = {
  async write(tx: Tx, f: { readonly playerId: string; readonly kind: string; readonly text: string; readonly context: FeedbackContext }, now: Date): Promise<void> {
    await tx.insert(feedback).values({ ...f, createdAt: now });
  },

  /** The open notes, newest first. */
  async open(tx: Tx, limit = 100): Promise<Feedback[]> {
    return tx
      .select({ id: feedback.id, username: players.username, kind: feedback.kind, text: feedback.text, context: feedback.context, at: feedback.createdAt })
      .from(feedback)
      .innerJoin(players, eq(players.id, feedback.playerId))
      .where(eq(feedback.status, 'open'))
      .orderBy(desc(feedback.createdAt), desc(feedback.id))
      .limit(limit);
  },

  async close(tx: Tx, id: number): Promise<boolean> {
    const rows = await tx.update(feedback).set({ status: 'closed' }).where(and(eq(feedback.id, id), eq(feedback.status, 'open'))).returning({ id: feedback.id });
    return rows.length > 0;
  },

  /** One more time this fault happened, or a new fault. */
  async fault(tx: Tx, e: NewClientError, now: Date): Promise<void> {
    const [row] = await tx
      .insert(clientErrors)
      .values({ ...e, firstAt: now, lastAt: now })
      .onConflictDoUpdate({ target: clientErrors.fingerprint, set: { count: sql`${clientErrors.count} + 1`, lastAt: now, page: e.page, browser: e.browser } })
      .returning({ count: clientErrors.count });
    if (row?.count !== 1) return;
    const quiet = tx.select({ id: clientErrors.id }).from(clientErrors).orderBy(desc(clientErrors.lastAt), desc(clientErrors.id)).offset(ERROR_KINDS_MAX);
    await tx.delete(clientErrors).where(inArray(clientErrors.id, quiet));
  },

  /** The faults, the last one to happen first. */
  async faults(tx: Tx, limit = 100): Promise<ClientError[]> {
    const rows = await tx.select().from(clientErrors).orderBy(desc(clientErrors.lastAt), desc(clientErrors.id)).limit(limit);
    return rows.map(({ fingerprint: _f, ...r }) => r);
  },

  /** A repaired fault goes off the list; when it happens again it is there again. */
  async forgetFault(tx: Tx, id: number): Promise<boolean> {
    return (await tx.delete(clientErrors).where(eq(clientErrors.id, id)).returning({ id: clientErrors.id })).length > 0;
  },

  /** Faults that were quiet since `faultsBefore`, and closed notes written before `notesBefore`. */
  async purge(tx: Tx, faultsBefore: Date, notesBefore: Date): Promise<{ faults: number; notes: number }> {
    const f = await tx.delete(clientErrors).where(lt(clientErrors.lastAt, faultsBefore)).returning({ id: clientErrors.id });
    const n = await tx.delete(feedback).where(and(eq(feedback.status, 'closed'), lt(feedback.createdAt, notesBefore))).returning({ id: feedback.id });
    return { faults: f.length, notes: n.length };
  },
};

export type FeedbackRepo = typeof feedbackRepo;
