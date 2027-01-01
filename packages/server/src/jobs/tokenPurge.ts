/**
 * Token housekeeping (HANDOFF item 6): once at boot and then every hour, delete email tokens (reset / verify) that
 * were used or expired more than `EMAIL_TOKEN_GRACE_MS` ago, and refresh tokens that expired or were revoked more than
 * `REFRESH_TOKEN_GRACE_MS` ago. The grace keeps a just-spent link answering `used` / `expired` (not `unknown`) for a
 * day, and a revoked refresh token on file for a month. A plain DELETE: two processes running it at once delete the
 * same rows twice, which is harmless.
 *
 * With them go the faults of the game that were quiet for `FAULT_KEEP_MS`, and the notes of players that were closed and are
 * older than `NOTE_KEEP_MS`; and where a new player came from, once it is counted (`ARRIVAL_KEEP_DAYS`). The privacy page names all three.
 */
import type { Db, Repos } from '@ewa/persist';
import { dayKey } from '../liveops/schedule';
import type { Logger } from '../log';

export const TOKEN_PURGE_MS = 3_600_000;
export const EMAIL_TOKEN_GRACE_MS = 86_400_000;
export const REFRESH_TOKEN_GRACE_MS = 30 * 86_400_000;
export const FAULT_KEEP_MS = 90 * 86_400_000;
export const NOTE_KEEP_MS = 365 * 86_400_000;
/** The last day that still counts is the 13th after the sign-up (persist `WEEK_LATER`). */
export const ARRIVAL_KEEP_DAYS = 14;

export interface TokenPurgeDeps {
  readonly repos: Repos & { readonly db: Db };
  readonly clock: () => number;
  readonly log: Logger;
}

/** One run: the rows this worker deleted. */
export async function runTokenPurge(deps: TokenPurgeDeps, now: number = deps.clock()): Promise<{ email: number; refresh: number; faults: number; notes: number; arrivals: number }> {
  const { repos } = deps;
  const email = await repos.db.transaction((tx) => repos.auth.purgeEmailTokens(tx, new Date(now - EMAIL_TOKEN_GRACE_MS)));
  const refresh = await repos.db.transaction((tx) => repos.auth.purge(tx, new Date(now - REFRESH_TOKEN_GRACE_MS)));
  const told = await repos.db.transaction((tx) => repos.feedback.purge(tx, new Date(now - FAULT_KEEP_MS), new Date(now - NOTE_KEEP_MS)));
  const arrivals = await repos.db.transaction((tx) => repos.arrivals.forget(tx, dayKey(now - (ARRIVAL_KEEP_DAYS - 1) * 86_400_000)));
  return { email, refresh, ...told, arrivals };
}

/** The hourly loop started by `boot`; a run in flight is never overlapped by the next tick. */
export function startTokenPurge(deps: TokenPurgeDeps, intervalMs: number = TOKEN_PURGE_MS): { stop(): void } {
  let running = false;
  const run = (): void => {
    if (running) return;
    running = true;
    runTokenPurge(deps)
      .then((n) => {
        if (n.email + n.refresh + n.faults + n.notes + n.arrivals > 0) deps.log.info(n, 'old rows purged');
      })
      .catch((e: unknown) => deps.log.warn({ err: e }, 'token purge failed'))
      .finally(() => {
        running = false;
      });
  };
  run();
  const t = setInterval(run, intervalMs);
  t.unref();
  return { stop: () => clearInterval(t) };
}
