/**
 * §30.0 `main.ts` — the only file with side effects at import time. env parse → db (+ migrations) →
 * createRepos → boot (Colyseus WS + Fastify REST) → signal handling.
 *
 * In development an unset DATABASE_URL means the dev database (`DEV_DATABASE_URL`, the docker-compose `postgres`
 * service), and the database is created on its server when missing (production requires DATABASE_URL and an existing
 * database, `parseEnv`). In development a missing JWT_SECRET falls back to a fixed dev
 * secret with a warning, so `pnpm dev:server` works out of the box; test/production still require it.
 */
import { ZONES, createContentIndex, getHeightfield } from '@ewa/content';
import { DEV_DATABASE_URL, createDb, createRepos, ensureDatabase, runMigrations } from '@ewa/persist';
import { parseEnv } from './env';
import { createLogger } from './log';
import { boot } from './server';

const DEV_JWT_SECRET = 'ewa-dev-only-secret-change-me-0123456789abcdef';

async function main(): Promise<void> {
  const raw = { ...process.env };
  const devDefault = (raw['NODE_ENV'] ?? 'development') === 'development' && raw['JWT_SECRET'] === undefined;
  if (devDefault) raw['JWT_SECRET'] = DEV_JWT_SECRET;
  const env = parseEnv(raw);
  const log = createLogger(env);
  if (devDefault) log.warn('JWT_SECRET unset, using the fixed development secret (never do this outside dev)');

  const url = env.DATABASE_URL ?? DEV_DATABASE_URL;
  if (env.NODE_ENV === 'development') await ensureDatabase(url);
  // one request or one room that goes wrong is logged; it does not end everybody else's evening
  process.on('unhandledRejection', (e) => log.error({ err: e }, 'unhandled rejection'));
  process.on('uncaughtException', (e) => log.error({ err: e }, 'uncaught exception'));
  const db = await createDb({ url, onIdleError: (e) => log.warn({ err: e }, 'a database connection broke while idle') });
  await runMigrations(db);
  const repos = createRepos(db);
  const content = createContentIndex();
  // the ground of a zone is worked out when it is first needed, 0.1 to 2 s of the one thread every room runs on (more on a
  // small server): done here, before anyone is let in, and not when the first player after a restart walks into a town.
  // Not in development, where every saved file restarts the server
  if (env.NODE_ENV === 'production') {
    const t0 = performance.now();
    for (const z of ZONES) getHeightfield(z.id);
    log.info({ zones: ZONES.length, ms: Math.round(performance.now() - t0) }, 'zones built');
  }
  // verified speedruns: no room holds anyone at start, so a running play clock is stale (stopped, the gap not charged)
  const stale = await db.transaction((tx) => repos.runs.stopAll(tx));
  if (stale > 0) log.info({ stale }, 'stale play clocks stopped');

  if (env.ADMIN_BOOTSTRAP_USERNAME !== undefined) {
    const name = env.ADMIN_BOOTSTRAP_USERNAME.toLowerCase();
    await db.transaction(async (tx) => {
      const row = await repos.players.byUsername(tx, name);
      if (row !== null) await repos.players.setAdmin(tx, row.id, true);
      log.info({ username: name, found: row !== null }, 'ADMIN_BOOTSTRAP_USERNAME applied');
    });
  }

  const server = await boot({ env, repos, content, log, clock: Date.now });

  let stopping = false;
  const shutdown = async (signal: string): Promise<void> => {
    if (stopping) return;
    stopping = true;
    log.info({ signal }, 'shutting down');
    try {
      await server.stop();
      await db.close();
    } catch (e) {
      log.error({ err: e }, 'shutdown error');
    } finally {
      process.exit(0);
    }
  };
  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

main().catch((e: unknown) => {
  console.error('ewa server failed to boot:', e);
  process.exit(1);
});
