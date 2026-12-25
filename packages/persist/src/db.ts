/**
 * The one place the driver is opened: `createDb({ url })` is node-postgres against `url`. Everything above this file
 * sees only `Db` and `Tx`.
 */
import { fileURLToPath } from 'node:url';
import type { PgTransaction } from 'drizzle-orm/pg-core';
import { drizzle } from 'drizzle-orm/node-postgres';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import pg from 'pg';
import * as schema from './schema/index';

export type Schema = typeof schema;

/** §5.2: the one place `any` is permitted — a driver-generic transaction handle. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Tx = PgTransaction<any, any, any>;

/** A read-only query handle: a transaction, or the root database for one-off reads. */
export type Queryable = Tx | NodePgDatabase<Schema>;

export interface Db {
  transaction<T>(fn: (tx: Tx) => Promise<T>): Promise<T>;
  /** Releases the pool. Idempotent. */
  close(): Promise<void>;
}

/** The opened database: the `Db` interface plus the drizzle handle and the raw pool (scripts, tests, metrics). */
export interface AnyDb extends Db {
  readonly drizzle: NodePgDatabase<Schema>;
  readonly pool: pg.Pool;
}

export interface CreateDbOptions {
  /** postgres:// URL. */
  url: string;
  /** node-postgres pool size. */
  poolMax?: number;
  /** Hears of an idle connection that broke (it is replaced by itself). */
  onIdleError?: (e: Error) => void;
  /** Runs after the pool has ended (scratch databases drop themselves here). */
  onClose?: () => Promise<void>;
}

export async function createDb(opts: CreateDbOptions): Promise<AnyDb> {
  const pool = new pg.Pool({ connectionString: opts.url, max: opts.poolMax ?? 10 });
  // an idle connection the database dropped (a restart of it, a network blip): the pool opens a new one, and an error
  // event nobody listens to would end the whole server
  pool.on('error', (e) => opts.onIdleError?.(e));
  const db = drizzle({ client: pool, schema });
  let closed = false;
  return {
    drizzle: db,
    pool,
    transaction: (fn) => db.transaction((tx) => fn(tx)),
    close: async () => {
      if (closed) return;
      closed = true;
      await pool.end();
      await opts.onClose?.();
    },
  };
}

/** `packages/persist/drizzle` — resolved from this module so it works from src (tsx/vitest) and dist. */
export const MIGRATIONS_FOLDER: string = fileURLToPath(new URL('../drizzle', import.meta.url));

const MIGRATE_TRIES = 6;

/**
 * Applies every committed migration under ./drizzle that has not run yet. Idempotent, and one transaction: all of them or none. Somebody who still
 * writes (a server that has not stopped yet, a script) and a migration can end up waiting for each other; Postgres then throws one of the two out.
 * When that is the migration it goes again, and from then on it takes `players` for itself first: every save starts there, so the others wait
 * outside until it is done.
 */
export async function runMigrations(db: AnyDb, migrationsFolder: string = MIGRATIONS_FOLDER): Promise<void> {
  for (let tries = 1; ; tries++) {
    const client = await db.pool.connect();
    try {
      // the migrator's own "begin" does nothing inside this one, and its "commit" ends both
      if (tries > 1) await client.query('begin; lock table players in access exclusive mode');
      return await migrate(drizzle({ client }), { migrationsFolder });
    } catch (e) {
      await client.query('rollback').catch(() => undefined);
      const code = (e as { code?: string }).code ?? (e as { cause?: { code?: string } }).cause?.code;
      if (code !== '40P01' || tries >= MIGRATE_TRIES) throw e; // deadlock_detected
    } finally {
      client.release();
    }
    await new Promise((r) => setTimeout(r, 100 * tries));
  }
}
