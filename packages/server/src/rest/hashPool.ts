/**
 * Password hashing off the game's thread. `hash-wasm` computes argon2id synchronously (its promise only wraps the
 * result), 30 to 100 ms of one core per sign-up or login, and rooms, battles and REST all share the server's one
 * JavaScript thread: ten people signing up in the same second froze every room for that second. The work runs on
 * `HASH_WORKERS` worker threads, started with the first hash and kept.
 *
 * At most `HASH_QUEUE_MAX` calls wait; one more is refused with `HashPoolBusy` (REST answers 503 `serverBusy`), so a
 * flood of logins costs the workers and never piles up answers nobody waits for any more.
 *
 * The worker's code is a string: the server runs from TypeScript sources (tsx, vitest) as well as from a build, and a
 * worker file would need a loader of its own in each.
 */
import { createRequire } from 'node:module';
import { Worker } from 'node:worker_threads';

export const HASH_WORKERS = 2;
export const HASH_QUEUE_MAX = 60;

export class HashPoolBusy extends Error {
  constructor() {
    super('too many password hashes waiting');
    this.name = 'HashPoolBusy';
  }
}

/** One call of hash-wasm: `argon2id(options)` (a PHC string) or `argon2Verify(options)` (a boolean). */
export interface HashJob {
  readonly fn: 'argon2id' | 'argon2Verify';
  readonly options: Readonly<Record<string, unknown>>;
}

const WORKER_SOURCE = `
const { parentPort, workerData } = require('node:worker_threads');
const lib = require(workerData.lib);
parentPort.on('message', async ({ fn, options }) => {
  try {
    parentPort.postMessage({ value: await lib[fn](options) });
  } catch (e) {
    parentPort.postMessage({ error: String((e && e.message) || e) });
  }
});
`;

interface Waiting {
  readonly job: HashJob;
  readonly resolve: (v: unknown) => void;
  readonly reject: (e: Error) => void;
}

export class HashPool {
  private readonly idle: Worker[] = [];
  private readonly queue: Waiting[] = [];
  private readonly running = new Map<Worker, Waiting>();

  constructor(
    private readonly size: number = HASH_WORKERS,
    private readonly queueMax: number = HASH_QUEUE_MAX,
  ) {}

  run(job: HashJob): Promise<unknown> {
    if (this.queue.length >= this.queueMax) return Promise.reject(new HashPoolBusy());
    return new Promise((resolve, reject) => {
      this.queue.push({ job, resolve, reject });
      this.pump();
    });
  }

  get waiting(): number {
    return this.queue.length;
  }

  private pump(): void {
    while (this.queue.length > 0) {
      const w = this.idle.pop() ?? (this.running.size < this.size ? this.spawn() : undefined);
      if (w === undefined) return;
      const next = this.queue.shift()!;
      this.running.set(w, next);
      // a busy worker keeps the process alive (a script that hashes and exits), an idle one does not
      w.ref();
      w.postMessage(next.job);
    }
  }

  private spawn(): Worker {
    const w = new Worker(WORKER_SOURCE, { eval: true, execArgv: [], workerData: { lib: createRequire(import.meta.url).resolve('hash-wasm') } });
    w.on('message', (m: { value?: unknown; error?: string }) => {
      const done = this.running.get(w);
      this.running.delete(w);
      w.unref();
      this.idle.push(w);
      if (m.error !== undefined) done?.reject(new Error(m.error));
      else done?.resolve(m.value);
      this.pump();
    });
    w.on('error', (e: Error) => this.lost(w, e));
    w.on('exit', () => this.lost(w, new Error('the hash worker stopped')));
    return w;
  }

  /** A worker that died: its call fails, the next one gets a fresh worker. */
  private lost(w: Worker, e: Error): void {
    const at = this.idle.indexOf(w);
    if (at >= 0) this.idle.splice(at, 1);
    const job = this.running.get(w);
    this.running.delete(w);
    job?.reject(e);
    this.pump();
  }
}

/** The process's one pool. */
export const hashPool = new HashPool();
