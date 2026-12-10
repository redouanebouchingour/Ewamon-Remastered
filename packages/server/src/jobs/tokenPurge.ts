/**
 * Token housekeeping (HANDOFF item 6): once at boot and then every hour, delete email tokens (reset / verify) that
 * were used or expired more than `EMAIL_TOKEN_GRACE_MS` ago, and refresh tokens that expired or were revoked more than
 * `REFRESH_TOKEN_GRACE_MS` ago. The grace keeps a just-spent link answering `used` / `expired` (not `unknown`) for a
 * day, and a revoked refresh token on file for a month. A plain DELETE: two processes running it at once delete the
 * same rows twice, which is harmless.
 */
import type { Db, Repos } from '@ewa/persist';
import type { Logger } from '../log';

export const TOKEN_PURGE_MS = 3_600_000;
export const EMAIL_TOKEN_GRACE_MS = 86_400_000;
export const REFRESH_TOKEN_GRACE_MS = 30 * 86_400_000;

export interface TokenPurgeDeps {
  readonly repos: Repos & { readonly db: Db };
  readonly clock: () => number;
  readonly log: Logger;
}

/** One run: the rows this worker deleted. */
export async function runTokenPurge(deps: TokenPurgeDeps, now: number = deps.clock()): Promise<{ email: number; refresh: number }> {
  const { repos } = deps;
  const email = await repos.db.transaction((tx) => repos.auth.purgeEmailTokens(tx, new Date(now - EMAIL_TOKEN_GRACE_MS)));
  const refresh = await repos.db.transaction((tx) => repos.auth.purge(tx, new Date(now - REFRESH_TOKEN_GRACE_MS)));
  return { email, refresh };
}

/** The hourly loop started by `boot`; a run in flight is never overlapped by the next tick. */
export function startTokenPurge(deps: TokenPurgeDeps, intervalMs: number = TOKEN_PURGE_MS): { stop(): void } {
  let running = false;
  const run = (): void => {
    if (running) return;
    running = true;
    runTokenPurge(deps)
      .then((n) => {
        if (n.email + n.refresh > 0) deps.log.info(n, 'tokens purged');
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
