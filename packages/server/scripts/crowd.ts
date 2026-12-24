/**
 * Load test: a crowd of new players arriving in the first town, against a server of its own on this machine.
 *
 *   pnpm --filter @ewa/server crowd --bots 200 [--seconds 60] [--arrive 20] [--settle 0] [--fighters 0.2] [--procs 4] [--full 1]
 *     [--capacity 200] [--max 0] [--stay 0] [--restart] [--rest 4400] [--ws 2967] [--json out.json]
 *   (env: CROWD_DATABASE_URL, default postgres://ewa:ewa@localhost:5433/ewa_crowd; created here and dropped at the end)
 *
 * What one run does: starts the real server (`boot`, NODE_ENV=production) in a child process, then `--procs` driver
 * processes whose bots each register over HTTP (every bot with its own X-Forwarded-For address, as Caddy sets it), read
 * `/me`, enter the world, and then run around town at 20 inputs a second, chat, emote and (`--fighters`, a share of
 * them) fight villagers. The arrival (`--arrive` seconds) and the steady state (`--seconds`) are reported apart.
 *
 * `--max` caps the world (rooms/door.ts): the bots stand in line as the client does. `--stay` seconds is how long one plays on average
 * before it leaves for good (0: to the end). `--restart` stops the server after that, starts it again and looks at who is back after
 * `--back` seconds (45).
 *
 * It only ever talks to localhost, and it refuses a database whose name does not start with `ewa_crowd`.
 *
 * Reading it: `busy` is the share of the server's one JavaScript thread in use (event loop utilisation), the number
 * that decides how many players fit. `tick + patch` is one 50 ms period's work for the busiest room. `tick gap` is the
 * time between two ticks (50 is perfect). `input ack` is what a player feels, measured by the bots that read every patch
 * (`--full` per process; the others read one in six, so the drivers do not become the bottleneck). `snaps` are steps
 * the server took back.
 */
import { fork } from 'node:child_process';
import type { ChildProcess } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { performance } from 'node:perf_hooks';
import { arrivalPoint, createContentIndex, getHeightfield, isWalkable, playableBounds, zone as zoneById } from '@ewa/content';
import { createDb, createRepos, ensureDatabase, runMigrations } from '@ewa/persist';
import type { ZoneState } from '@ewa/protocol';
import { parseEnv } from '../src/env';
import { createLogger } from '../src/log';
import { percentile } from '../src/metrics';
import { segmentStandable, standable } from '../src/rooms/movement';
import { ZoneRoom } from '../src/rooms/ZoneRoom';
import { boot } from '../src/server';

const argv = process.argv.slice(2);
function opt(name: string, fallback: number): number {
  const i = argv.indexOf(`--${name}`);
  const v = i < 0 ? fallback : Number(argv[i + 1]);
  if (!Number.isFinite(v) || v < 0) throw new Error(`--${name} needs a number`);
  return v;
}
const REST_PORT = opt('rest', 4400);
const WS_PORT = opt('ws', 2967);
const DB_URL = process.env['CROWD_DATABASE_URL'] ?? 'postgres://ewa:ewa@localhost:5433/ewa_crowd';
const TOWN = 'mirevale' as const;
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const round = (x: number, d = 1): number => Math.round(x * 10 ** d) / 10 ** d;

interface Dist { readonly n: number; readonly p50: number; readonly p95: number; readonly p99: number; readonly max: number }
function dist(xs: readonly number[]): Dist {
  return { n: xs.length, p50: round(percentile(xs, 0.5)), p95: round(percentile(xs, 0.95)), p99: round(percentile(xs, 0.99)), max: round(xs.reduce((a, b) => Math.max(a, b), 0)) };
}

// ─── the server under test ────────────────────────────────────────────────────

interface ServerReport {
  readonly seconds: number;
  readonly busy: number;
  readonly cpu: number;
  readonly work: Dist;
  readonly patch: Dist;
  readonly gap: Dist;
  readonly rssMb: number;
  readonly heapMb: number;
  readonly rooms: readonly { readonly zone: string; readonly shard: number; readonly players: number; readonly battles: number }[];
  readonly patchKBpsPerClient: number;
  readonly outMbit: number;
  readonly rejected: Record<string, number>;
  readonly kicks: number;
  readonly txPerSec: number;
  /** rooms/door.ts, with `--max` */
  readonly door: Record<string, number | boolean>;
}

async function serve(): Promise<void> {
  const env = parseEnv({
    ...process.env,
    NODE_ENV: 'production',
    DATABASE_URL: DB_URL,
    PORT_REST: String(REST_PORT),
    PORT_WS: String(WS_PORT),
    JWT_SECRET: 'crowd-test-secret-crowd-test-secret-0123456789',
    NPC_TOOLS: 'on',
    LOG_LEVEL: process.env['LOG_LEVEL'] ?? 'error',
    ZONE_CAPACITY: String(opt('capacity', 200)),
    MAX_PLAYERS: String(opt('max', 0)),
    DATA_DIR: process.env['CROWD_DATA_DIR'],
  });
  const db = await createDb({ url: DB_URL });
  await runMigrations(db);
  // every room's tick and patch, timed from outside (the room's own metrics keep p50 and p99 only)
  let work: number[] = [];
  let patches: number[] = [];
  let gaps: number[] = [];
  const last = new WeakMap<object, { at: number; tick: number }>();
  const proto = ZoneRoom.prototype;
  const tick = proto.tick;
  proto.tick = function (this: ZoneRoom, dtMs?: number): void {
    const t0 = performance.now();
    tick.call(this, dtMs);
    const prev = last.get(this);
    if (prev !== undefined) gaps.push(t0 - prev.at);
    last.set(this, { at: t0, tick: performance.now() - t0 });
  };
  const broadcastPatch = proto.broadcastPatch;
  proto.broadcastPatch = function (this: ZoneRoom): boolean {
    const t0 = performance.now();
    const r = broadcastPatch.call(this);
    const ms = performance.now() - t0;
    patches.push(ms);
    work.push(ms + (last.get(this)?.tick ?? 0));
    return r;
  };
  const mailer = { transport: 'memory' as const, send: async (): Promise<void> => undefined };
  const server = await boot({ env, repos: createRepos(db), content: createContentIndex(), log: createLogger(env), clock: Date.now, mailer });
  const metrics = server.runtime.metrics;
  const total = (): { bytes: number; rejected: Record<string, number>; kicks: number } => {
    const out = { bytes: 0, rejected: {} as Record<string, number>, kicks: 0 };
    for (const m of metrics.all()) {
      out.bytes += m.patchBytes;
      out.kicks += m.kicks;
      for (const [k, v] of Object.entries(m.rejectedInputs)) out.rejected[k] = (out.rejected[k] ?? 0) + v;
    }
    return out;
  };
  let mark = { at: performance.now(), elu: performance.eventLoopUtilization(), cpu: process.cpuUsage(), sum: total() };
  metrics.snapshot(0);
  process.on('message', (m: { cmd: 'mark' | 'report' | 'stop' }) => {
    if (m.cmd === 'mark') {
      work = [];
      patches = [];
      gaps = [];
      mark = { at: performance.now(), elu: performance.eventLoopUtilization(), cpu: process.cpuUsage(), sum: total() };
      metrics.snapshot(0);
    } else if (m.cmd === 'report') {
      const s = (performance.now() - mark.at) / 1000;
      const cpu = process.cpuUsage(mark.cpu);
      const sum = total();
      const mem = process.memoryUsage();
      const rooms = metrics.all().map((r) => ({ zone: r.zoneId, shard: r.shard, players: r.players, battles: r.battles }));
      const players = rooms.reduce((a, r) => a + r.players, 0);
      const bytes = sum.bytes - mark.sum.bytes;
      const report: ServerReport = {
        seconds: round(s),
        busy: round(performance.eventLoopUtilization(mark.elu).utilization * 100),
        cpu: round((cpu.user + cpu.system) / 1e4 / s),
        work: dist(work),
        patch: dist(patches),
        gap: dist(gaps),
        rssMb: Math.round(mem.rss / 1048576),
        heapMb: Math.round(mem.heapUsed / 1048576),
        rooms,
        patchKBpsPerClient: players === 0 ? 0 : round(bytes / s / players / 1024),
        outMbit: round((bytes * 8) / s / 1e6),
        rejected: Object.fromEntries(Object.entries(sum.rejected).map(([k, v]) => [k, v - (mark.sum.rejected[k] ?? 0)])),
        kicks: sum.kicks - mark.sum.kicks,
        txPerSec: round(metrics.snapshot(0).db.txPerSec),
        door: { ...server.runtime.door.stats },
      };
      process.send!({ report });
    } else {
      void server.stop().then(() => db.close()).finally(() => process.exit(0));
    }
  });
  process.send!({ ready: true });
}

// ─── the bots ─────────────────────────────────────────────────────────────────

interface Line { readonly ahead: number; readonly etaS: number | null; readonly pollS: number }
interface BotStats {
  readonly rest: Record<string, number[]>;
  readonly fails: Record<string, number>;
  readonly acks: number[];
  readonly gaps: number[];
  joined: number;
  left: number;
  battles: number;
  snaps: number;
  /** answers of a full world, and how long those bots stood in line */
  waits: number;
  lineS: number[];
  /** the second (unix) each one was in */
  joinAt: number[];
  joinMs: number[];
}

const LINES = ['hello', 'where do I go?', 'anyone want to battle', 'nice starter', 'how do I catch one', 'lol', 'this town is packed'];
const VILLAGERS = ['mirevale.wynn', 'mirevale.archivist', 'mirevale.child', 'mirevale.gardener'];

async function bots(): Promise<void> {
  // Node's own WebSocket has no custom headers and costs more: the SDK falls back to `ws` without it
  // a bot that skips patches meets entities it never heard of, and the SDK says so for each
  console.warn = () => undefined;
  console.error = () => undefined;
  delete (globalThis as { WebSocket?: unknown }).WebSocket;
  const { Client } = await import('@colyseus/sdk');
  const { ZoneState: State } = await import('@ewa/protocol');
  const from = opt('from', 0);
  const count = opt('count', 1);
  const all = opt('bots', 1);
  const full = opt('full', 1);
  const arriveMs = opt('arrive', 20) * 1000;
  const fighters = opt('fighters', 0.2);
  const stay = opt('stay', 0);
  const restarts = argv.includes('--restart');
  const h = getHeightfield(TOWN);
  const zone = zoneById(TOWN);
  const b = playableBounds(h);
  let st: BotStats = { rest: {}, fails: {}, acks: [], gaps: [], joined: 0, left: 0, battles: 0, snaps: 0, waits: 0, lineS: [], joinAt: [], joinMs: [] };
  const run = `${Date.now().toString(36).slice(-6)}`;
  const fail = (what: string): void => void (st.fails[what] = (st.fails[what] ?? 0) + 1);
  let stopping = false;

  async function call<T>(ip: string, method: 'GET' | 'POST', path: string, token: string | null, body?: unknown, fine?: string): Promise<T | null> {
    const t0 = performance.now();
    const name = `${method} ${path}`;
    try {
      const res = await fetch(`http://127.0.0.1:${REST_PORT}${path}`, {
        method,
        headers: { 'x-forwarded-for': ip, ...(token !== null ? { authorization: `Bearer ${token}` } : {}), ...(method === 'POST' ? { 'content-type': 'application/json' } : {}) },
        ...(method === 'POST' ? { body: JSON.stringify(body ?? {}) } : {}),
        signal: AbortSignal.timeout(30_000),
      });
      const json = (await res.json().catch(() => null)) as T & { code?: string };
      (st.rest[name] ??= []).push(performance.now() - t0);
      if (res.ok || (fine !== undefined && json?.code === fine)) return json;
      fail(`${name} ${res.status} ${json?.code ?? ''}`.trim());
      return null;
    } catch (e) {
      fail(`${name} ${e instanceof Error ? e.name : 'error'}`);
      return null;
    }
  }

  async function bot(i: number): Promise<void> {
    await sleep((i / all) * arriveMs + Math.random() * 50);
    const ip = `10.${(i >> 16) & 255}.${(i >> 8) & 255}.${i & 255}`;
    const name = `c${run}${i}`;
    const t0 = performance.now();
    const acc = await call<{ access: string; player: { id: string } }>(ip, 'POST', '/auth/register', null, { username: name, email: `${name}@crowd.test`, password: 'crowd crowd crowd', starter: (['bramblecub', 'glimfin', 'cindercap'] as const)[i % 3] });
    if (acc === null) return;
    await call(ip, 'GET', '/me', acc.access);
    // `--restart`: thrown out by a restart, it comes back as the client does (app/ConnectionOverlay.tsx)
    for (let failed = 0; !stopping; ) {
      const played = await visit(i, ip, acc, t0);
      if (!restarts || played === 'left' || failed > 20) return;
      failed = played === 'thrown' ? 0 : failed + 1;
      await sleep(([3000, 4000, 6000, 8000, 12_000][failed] ?? 15_000) * (1 + Math.random()));
    }
  }

  /** One stay in the world: the line, the seat, the walk. `out`: it never got in. */
  async function visit(i: number, ip: string, acc: { readonly access: string; readonly player: { readonly id: string } }, t0: number): Promise<'left' | 'thrown' | 'out'> {
    // a full world: stand in line as the client does, asking when told to
    let entered: { seat: unknown } | null = null;
    const stood = performance.now();
    while (!stopping) {
      const r = await call<{ seat: unknown } | Line>(ip, 'POST', '/zone/enter', acc.access, { zoneId: TOWN }, 'worldFull');
      if (r === null) return 'out';
      if (!('pollS' in r)) {
        entered = r;
        break;
      }
      st.waits++;
      await sleep(r.pollS * 1000 * (1 + Math.random() * 0.15));
    }
    if (entered === null) return 'out';
    st.lineS.push((performance.now() - stood) / 1000);
    const sdk = new Client(`ws://127.0.0.1:${WS_PORT}`, { headers: { 'x-forwarded-for': ip } });
    sdk.auth.token = acc.access;
    const room = await sdk.consumeSeatReservation(entered.seat as never, State).catch((e: unknown) => {
      fail(`join ${e instanceof Error ? e.message : String(e)}`);
      return null;
    });
    if (room === null) return 'out';
    room.reconnection.enabled = false;
    const state = room.state as ZoneState;
    const id = acc.player.id;
    for (let k = 0; k < 200 && state.players?.get(id) === undefined; k++) await sleep(25);
    const me = state.players?.get(id);
    if (me === undefined) {
      fail('join: never saw itself');
      return 'out';
    }
    st.joined++;
    st.joinAt.push(Math.floor(Date.now() / 1000));
    st.joinMs.push(performance.now() - t0);

    let x = me.x;
    let z = me.z;
    let seq = 0;
    let heading = Math.random() * Math.PI * 2;
    let resting = 0;
    let fighting = false;
    let gone = false;
    room.onLeave(() => {
      gone = true;
      if (!stopping) st.left++;
    });
    const decodes = i - from < full;
    const sent = new Map<number, { readonly at: number; readonly x: number; readonly z: number }>();
    let hold = 0;
    // as the client's reconciler: the server's pose for an input it answered; a step it refused is taken back
    const reconcile = (): void => {
      const ps = state.players?.get(id);
      const mine = ps === undefined ? undefined : sent.get(ps.seq);
      if (ps === undefined || mine === undefined) return;
      if (decodes) st.acks.push(performance.now() - mine.at);
      if (Math.hypot(ps.x - mine.x, ps.z - mine.z) > 0.05) {
        st.snaps++;
        x = ps.x;
        z = ps.z;
        hold = performance.now() + 250;
      }
      for (const k of sent.keys()) if (k <= ps.seq) sent.delete(k);
    };
    let lastPatch = 0;
    let skip = 0;
    const onPatch = (): boolean => {
      const now = performance.now();
      const gap = lastPatch === 0 ? 0 : now - lastPatch;
      if (gap > 0) st.gaps.push(gap);
      lastPatch = now;
      if (gap > 150) skip = Math.min(skip, 1);
      if (!decodes && skip-- > 0) return false;
      skip = 5;
      return true;
    };
    // a patch carries whole values, so a bot that reads one in six still knows where the server has it
    const serializer = (room as unknown as { serializer: { patch: (bytes: Uint8Array, it?: unknown) => unknown } }).serializer;
    const decode = serializer.patch.bind(serializer);
    serializer.patch = (bytes, it) => {
      if (!onPatch()) return;
      try {
        decode(bytes, it);
      } catch (_e) {
        // an entity it never heard of: its own row is what it reads
      }
      reconcile();
    };

    // fights: the first move, turn after turn
    let battle: { id: string; move: string } | null = null;
    const act = (turn: number): void => {
      if (battle !== null && !gone) room.send('battleAction', { battleId: battle.id, turn, action: { kind: 'move', move: battle.move } });
    };
    room.onMessage('*', (type: string | number, raw: unknown) => {
      if (type === 'battleStart') {
        const m = raw as { battleId: string; seat: 0 | 1; state: { turn: number; sides: { party: { creature: { moves: { id: string }[] } }[]; active: number }[] } };
        const side = m.state.sides[m.seat]!;
        battle = { id: m.battleId, move: side.party[side.active]!.creature.moves[0]!.id };
        setTimeout(() => act(m.state.turn + 1), 1500 + Math.random() * 1500);
      } else if (type === 'battleEvents') {
        const m = raw as { turn: number };
        setTimeout(() => act(m.turn + 1), 2000 + Math.random() * 2500);
      } else if (type === 'battleEnd') {
        battle = null;
        st.battles++;
        void call(ip, 'POST', '/heal', acc.access).then(() => (fighting = false));
      } else if (type === 'error') fail(`room ${(raw as { code: string }).code} ${(raw as { detail: string | null }).detail ?? ''}`.trim());
    });

    const legal = (nx: number, nz: number): boolean =>
      nx > b.minX + 10 && nx < b.maxX - 10 && nz > b.minZ + 10 && nz < b.maxZ - 10 && isWalkable(h, nx, nz) && standable(h, nx, nz, false) && segmentStandable(h, x, z, nx, nz, false);
    let at = performance.now();
    const step = (): void => {
      const now = performance.now();
      const dtMs = Math.min(100, Math.floor(now - at));
      at = now;
      if (fighting || dtMs < 1 || now < hold) return;
      if (resting > 0) {
        resting -= dtMs;
        return;
      }
      if (Math.random() < 0.004) resting = 1000 + Math.random() * 6000;
      const d = (6.2 * dtMs) / 1000;
      for (let k = 0; k < 8; k++) {
        const nx = x + Math.sin(heading) * d;
        const nz = z + Math.cos(heading) * d;
        // stay around the square, as a new player does: turn back towards it from 45 m out
        const far = Math.hypot(nx - zone.spawn.x, nz - zone.spawn.z) > 45 && Math.hypot(nx - zone.spawn.x, nz - zone.spawn.z) > Math.hypot(x - zone.spawn.x, z - zone.spawn.z);
        if (far || !legal(nx, nz)) {
          heading = Math.random() * Math.PI * 2;
          continue;
        }
        x = nx;
        z = nz;
        seq++;
        sent.set(seq, { at: now, x, z });
        room.send('input', { seq, x, z, angle: heading, running: true, dtMs });
        return;
      }
    };
    const timer = setInterval(() => {
      if (gone || stopping) return clearInterval(timer);
      step();
    }, 50);

    const fighter = Math.random() < fighters;
    const until = stay === 0 ? Infinity : performance.now() - Math.log(1 - Math.random()) * stay * 1000;
    while (!gone && !stopping && performance.now() < until) {
      await sleep(8000 + Math.random() * 12_000);
      if (gone || stopping) break;
      if (fighter && !fighting) {
        fighting = true;
        const ok = await call(ip, 'POST', '/npc/act', acc.access, { npcId: VILLAGERS[i % VILLAGERS.length], action: 'battle' });
        if (ok === null) fighting = false;
      } else if (Math.random() < 0.5) room.send('chat', { text: LINES[Math.floor(Math.random() * LINES.length)] });
      else room.send('emote', { emote: 1 + Math.floor(Math.random() * 6) });
    }
    clearInterval(timer);
    if (gone && !stopping) return 'thrown';
    await room.leave(true).catch(() => undefined);
    return 'left';
  }

  process.on('message', (m: { cmd: 'mark' | 'report' | 'stop' }) => {
    if (m.cmd === 'mark') st = { rest: {}, fails: {}, acks: [], gaps: [], joined: st.joined, left: st.left, battles: 0, snaps: 0, waits: 0, lineS: [], joinAt: [], joinMs: [] };
    else if (m.cmd === 'report') process.send!({ report: st });
    else {
      stopping = true;
      setTimeout(() => process.exit(0), 3000);
    }
  });
  arrivalPoint(TOWN);
  process.send!({ ready: true });
  await new Promise<void>((resolve) => process.once('message', () => resolve())); // 'mark' starts the arrival
  await Promise.all(Array.from({ length: count }, (_, k) => bot(from + k).catch((e: unknown) => fail(`bot ${e instanceof Error ? e.message : String(e)}`))));
}

// ─── the run ──────────────────────────────────────────────────────────────────

function child(mode: string, extra: readonly string[] = [], node: readonly string[] = []): ChildProcess {
  return fork(process.argv[1]!, [...argv, ...extra, '--mode', mode], { execArgv: [...process.execArgv, ...node], stdio: ['ignore', 'inherit', 'inherit', 'ipc'] });
}

function next<T>(p: ChildProcess, key: 'ready' | 'report'): Promise<T> {
  return new Promise((resolve, reject) => {
    const onMsg = (m: Record<string, unknown>): void => {
      if (!(key in m)) return;
      p.off('message', onMsg as never);
      p.off('exit', onExit);
      resolve(m[key] as T);
    };
    const onExit = (code: number | null): void => reject(new Error(`a child stopped (${code}) before its ${key}`));
    p.on('message', onMsg as never);
    p.on('exit', onExit);
  });
}

async function report<T>(p: ChildProcess): Promise<T> {
  const r = next<T>(p, 'report');
  p.send({ cmd: 'report' });
  return r;
}

async function dropDatabase(name: string): Promise<void> {
  const u = new URL(DB_URL);
  u.pathname = '/postgres';
  const db = await createDb({ url: u.toString(), poolMax: 1 });
  await db.pool.query(`drop database if exists "${name}" with (force)`);
  await db.close();
}

function busiest(seconds: readonly number[]): number {
  const n = new Map<number, number>();
  for (const s of seconds) n.set(s, (n.get(s) ?? 0) + 1);
  return Math.max(0, ...n.values());
}

function merge(parts: readonly BotStats[]): Record<string, unknown> {
  const rest: Record<string, number[]> = {};
  const fails: Record<string, number> = {};
  for (const p of parts) {
    for (const [k, v] of Object.entries(p.rest)) (rest[k] ??= []).push(...v);
    for (const [k, v] of Object.entries(p.fails)) fails[k] = (fails[k] ?? 0) + v;
  }
  return {
    joined: parts.reduce((a, p) => a + p.joined, 0),
    dropped: parts.reduce((a, p) => a + p.left, 0),
    battles: parts.reduce((a, p) => a + p.battles, 0),
    snaps: parts.reduce((a, p) => a + p.snaps, 0),
    waits: parts.reduce((a, p) => a + p.waits, 0),
    lineS: dist(parts.flatMap((p) => p.lineS)),
    joinsInOneSecond: busiest(parts.flatMap((p) => p.joinAt)),
    joinMs: dist(parts.flatMap((p) => p.joinMs)),
    inputAckMs: dist(parts.flatMap((p) => p.acks)),
    patchGapMs: dist(parts.flatMap((p) => p.gaps)),
    rest: Object.fromEntries(Object.entries(rest).map(([k, v]) => [k, dist(v)])),
    fails,
  };
}

async function main(): Promise<void> {
  const dbUrl = new URL(DB_URL);
  const dbName = decodeURIComponent(dbUrl.pathname.slice(1));
  if (!/^ewa_crowd\w*$/.test(dbName) || !['localhost', '127.0.0.1', 'postgres'].includes(dbUrl.hostname)) throw new Error('crowd: only a local database (or the compose service `postgres`) named ewa_crowd*');
  const n = opt('bots', 50);
  const procs = Math.max(1, Math.min(n, opt('procs', 4)));
  const arrive = opt('arrive', 20);
  const seconds = opt('seconds', 60);
  await dropDatabase(dbName);
  await ensureDatabase(DB_URL);
  // two servers of one run share it (`--restart`: the second finds the door's file)
  process.env['CROWD_DATA_DIR'] = mkdtempSync(join(tmpdir(), 'ewa-crowd-'));
  let server = child('serve', [], argv.includes('--prof') ? ['--cpu-prof', '--cpu-prof-dir=.crowd-prof'] : []);
  const drivers: ChildProcess[] = [];
  try {
    await next(server, 'ready');
    for (let p = 0; p < procs; p++) {
      const from = Math.floor((p * n) / procs);
      drivers.push(child('bots', ['--from', String(from), '--count', String(Math.floor(((p + 1) * n) / procs) - from)]));
    }
    await Promise.all(drivers.map((d) => next(d, 'ready')));
    const mark = (): void => {
      for (const c of [server, ...drivers]) c.send({ cmd: 'mark' });
    };
    const both = async (): Promise<Record<string, unknown>> => ({ server: await report<ServerReport>(server), clients: merge(await Promise.all(drivers.map((d) => report<BotStats>(d)))) });
    mark();
    await sleep(arrive * 1000 + 3000);
    const arrival = await both();
    await sleep(opt('settle', 0) * 1000); // for whoever is still at the door
    mark();
    await sleep(seconds * 1000);
    const steady = await both();
    let back: Record<string, unknown> | undefined;
    if (argv.includes('--restart')) {
      for (const d of drivers) d.send({ cmd: 'mark' });
      const gone = new Promise((r) => server.once('exit', r));
      server.send({ cmd: 'stop' });
      await gone;
      server = child('serve');
      await next(server, 'ready');
      server.send({ cmd: 'mark' });
      await sleep(opt('back', 45) * 1000);
      back = await both();
    }
    const out = { bots: n, capacity: opt('capacity', 200), arriveSeconds: arrive, arrival, steady, ...(back !== undefined ? { restart: back } : {}) };
    console.log(JSON.stringify(out, null, 1));
    const j = argv.indexOf('--json');
    if (j >= 0) writeFileSync(argv[j + 1]!, JSON.stringify(out, null, 1));
  } finally {
    for (const d of drivers) if (d.connected) d.send({ cmd: 'stop' });
    await sleep(3500);
    if (server.connected) server.send({ cmd: 'stop' });
    await Promise.race([new Promise((r) => server.once('exit', r)), sleep(15_000).then(() => server.kill())]);
    await dropDatabase(dbName);
  }
  process.exit(0);
}

const mode = argv[argv.lastIndexOf('--mode') + 1];
const start = argv.includes('--mode') ? (mode === 'serve' ? serve : bots) : main;
if (start !== main) process.on('disconnect', () => process.exit(1)); // the run died: nothing stays behind
start().catch((e: unknown) => {
  console.error('crowd:', e);
  process.exit(1);
});
