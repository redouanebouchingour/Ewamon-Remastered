// One Chrome with a GPU at a time on this machine, first come, first served: every caller puts a ticket in a folder, the
// oldest ticket of a living process goes next, and a folder (mkdir is atomic) is the lock itself, its pid file says whose.
//   const gpu = await takeGpu(); try { ... } finally { gpu.release(); }
// `gpu.others()` = how many wait behind you: a long job releases between its parts and takes a new ticket.
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const LOCK = join(tmpdir(), 'ewa-gpu.lock');
const QUEUE = join(tmpdir(), 'ewa-gpu.queue');
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
const gone = (p) => { try { rmSync(p, { recursive: true, force: true }); } catch { /* held for a moment: the next look */ } };

/** The living tickets, oldest first; a dead process' ticket is thrown away. */
function tickets() {
  const out = [];
  for (const f of readdirSync(QUEUE).sort()) {
    if (alive(Number(f.split('-')[1]))) out.push(f); else gone(join(QUEUE, f));
  }
  return out;
}

export async function takeGpu() {
  mkdirSync(QUEUE, { recursive: true });
  const mine = `${String(Date.now()).padStart(15, '0')}-${process.pid}`;
  writeFileSync(join(QUEUE, mine), '');
  const leave = () => gone(join(QUEUE, mine));
  process.once('exit', leave);
  for (let told = -1; ;) {
    const at = tickets().indexOf(mine);
    if (at === 0) {
      try { mkdirSync(LOCK); writeFileSync(join(LOCK, 'pid'), String(process.pid)); break; } catch {
        const pid = existsSync(join(LOCK, 'pid')) ? Number(readFileSync(join(LOCK, 'pid'), 'utf8')) : 0;
        if (pid > 0 && !alive(pid)) { gone(LOCK); continue; }
      }
    }
    if (at !== told) { console.log(at === 0 ? 'next for the GPU' : `waiting for the GPU: ${at} before me`); told = at; }
    await new Promise((r) => setTimeout(r, 700));
  }
  leave();
  process.removeListener('exit', leave);
  const release = () => { if (existsSync(join(LOCK, 'pid')) && Number(readFileSync(join(LOCK, 'pid'), 'utf8')) === process.pid) gone(LOCK); };
  process.once('exit', release);
  return { release: () => { release(); process.removeListener('exit', release); }, others: () => tickets().length };
}
