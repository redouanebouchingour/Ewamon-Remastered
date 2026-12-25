// Heavy work takes turns on a machine that many sessions share: at most SLOTS commands at once, first come, first served,
// and none starts while less than ROOM_MB of memory is free. For vitest, tsc, eslint over a package, vite build, tsx scripts that
// load all content. A Chrome that draws has a queue of its own (gpu-lock.mjs) and does not need this one.
//   node scripts/heavy.mjs npx vitest run packages/client/test/bag.test.tsx
// After PATIENCE_MS a waiting command goes as soon as LEAST_MB is free, so a full machine slows work down and never stops it.
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { freemem, tmpdir } from 'node:os';
import { join } from 'node:path';

const SLOTS = 3;
const ROOM_MB = 2200;
const LEAST_MB = 1000;
/** With nothing else running a patient command goes with this little: slow beats never. */
const ALONE_MB = 500;
const PATIENCE_MS = 6 * 60_000;
/** What starts needs a moment before its memory shows: no second start within this time. */
const SETTLE_MS = 8_000;

const QUEUE = join(tmpdir(), 'ewa-heavy.queue');
const RUNNING = join(tmpdir(), 'ewa-heavy.running');
const LAST = join(tmpdir(), 'ewa-heavy.last');
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
const gone = (p) => { try { rmSync(p, { force: true }); } catch { /* held for a moment: the next look */ } };
const list = (dir) => readdirSync(dir).sort().filter((f) => alive(Number(f.split('-')[1])) || (gone(join(dir, f)), false));
const lastStart = () => { try { return Number(readFileSync(LAST, 'utf8')); } catch { return 0; } };

const command = process.argv.slice(2);
if (command.length === 0) { console.error('usage: node scripts/heavy.mjs <command> [arguments]'); process.exit(2); }

mkdirSync(QUEUE, { recursive: true });
mkdirSync(RUNNING, { recursive: true });
const mine = `${String(Date.now()).padStart(15, '0')}-${process.pid}`;
writeFileSync(join(QUEUE, mine), command.join(' '));
process.on('exit', () => { gone(join(QUEUE, mine)); gone(join(RUNNING, mine)); });
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => process.exit(1));

const since = Date.now();
for (let told = ''; ;) {
  const before = list(QUEUE).indexOf(mine);
  const busy = list(RUNNING).length;
  const free = freemem() / 1048576;
  const need = Date.now() - since <= PATIENCE_MS ? ROOM_MB : busy === 0 ? ALONE_MB : LEAST_MB;
  if (before === 0 && busy < SLOTS && free >= need && Date.now() - lastStart() > SETTLE_MS) break;
  const why = before > 0 ? `${before} before me` : busy >= SLOTS ? `${busy} running` : free < need ? `not enough memory yet` : 'next';
  if (why !== told) { console.error(`heavy: waiting, ${why}`); told = why; }
  await new Promise((r) => setTimeout(r, 1000));
}
writeFileSync(LAST, String(Date.now()));
writeFileSync(join(RUNNING, mine), command.join(' '));
gone(join(QUEUE, mine));

// a shell, because npx and the .bin files are scripts on Windows; every argument keeps its own quotes
const quoted = command.map((a) => (/^[\w@%+=:,./\\-]+$/.test(a) ? a : `"${a.replaceAll('"', '\\"')}"`)).join(' ');
const child = spawn(quoted, { stdio: 'inherit', shell: true });
child.on('exit', (code, signal) => process.exit(code ?? (signal === null ? 0 : 1)));
