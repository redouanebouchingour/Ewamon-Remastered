// Photographs pages of the render sandbox (or any local page) in a headless Chrome of its own, one caller at a time: sessions
// and agents that share this machine's one GPU queue on a lock instead of filling the memory with a Chrome each.
//   node scripts/shoot.mjs --out <dir> [--base http://localhost:5186] [--size 1440x900] [--times 10,18.5,21] <name>=<query> ...
//   node scripts/shoot.mjs --out shots mirevale='zone=mirevale&view=adventure' 'gym=zone=mirevale&interior=mirevale.gym&at=arena'
// Each shot is <name>-<time>.jpg (just <name>.jpg without --times), the sandbox's own panels hidden (--panels keeps them).
// `--eval <js>` runs in the page before the shots, `--wait <ms>` after each change. A shot takes 20 to 40 s: pass a few, not all.
// Needs a sandbox: EWA_SANDBOX_NO_HMR=1 npx vite --config vite.sandbox.config.ts --port 5186 --strictPort (in packages/render).
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const argv = process.argv.slice(2);
const opt = { out: null, base: 'http://localhost:5186', size: '1440x900', times: null, eval: null, wait: '1200', panels: false, port: '9460' };
const shots = [];
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (a === '--panels') opt.panels = true;
  else if (a.startsWith('--')) opt[a.slice(2)] = argv[++i];
  else { const k = a.indexOf('='); shots.push([a.slice(0, k), a.slice(k + 1)]); }
}
if (opt.out === null || shots.length === 0) { console.error('usage: node scripts/shoot.mjs --out <dir> [--times 10,21] <name>=<query> ...'); process.exit(2); }
const out = resolve(opt.out);
mkdirSync(out, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// the queue: a folder is the lock (mkdir is atomic), its pid file says whose; a dead owner's lock is taken over
const lock = join(tmpdir(), 'ewa-gpu.lock');
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
for (let told = false; ;) {
  try { mkdirSync(lock); writeFileSync(join(lock, 'pid'), String(process.pid)); break; } catch {
    const pid = existsSync(join(lock, 'pid')) ? Number(readFileSync(join(lock, 'pid'), 'utf8')) : 0;
    if (pid > 0 && !alive(pid)) { rmSync(lock, { recursive: true, force: true }); continue; }
    if (!told) { console.log(`waiting for the GPU (pid ${pid})`); told = true; }
    await sleep(1500);
  }
}
const [w, h] = opt.size.split('x').map(Number);
const exe = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const chrome = spawn(exe, ['--headless=new', `--remote-debugging-port=${opt.port}`, '--enable-unsafe-webgpu', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio',
  '--no-first-run', `--window-size=${w},${h}`, `--user-data-dir=${join(tmpdir(), 'ewa-shoot-profile')}`, 'about:blank'], { stdio: 'ignore' });
const done = (code) => { try { chrome.kill(); } catch { /* gone */ } rmSync(lock, { recursive: true, force: true }); process.exit(code); };
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => done(1));

try {
  let page;
  for (let i = 0; i < 60 && !page; i++) { await sleep(250); page = await fetch(`http://127.0.0.1:${opt.port}/json`).then((r) => r.json()).then((t) => t.find((x) => x.type === 'page')).catch(() => undefined); }
  if (!page) throw new Error('Chrome did not start');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r));
  let id = 0; const pend = new Map(); const errors = [];
  ws.addEventListener('message', (m) => {
    const d = JSON.parse(m.data);
    if (d.id) { pend.get(d.id)?.(d); pend.delete(d.id); }
    else if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text);
  });
  const send = (method, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  const ev = async (js) => { const r = await send('Runtime.evaluate', { expression: `(async () => { ${js} })()`, awaitPromise: true, returnByValue: true, timeout: 60000 }); return r.result?.exceptionDetails ? { error: r.result.exceptionDetails.exception?.description } : r.result?.result?.value; };
  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
  const times = opt.times === null ? [null] : opt.times.split(',').map(Number);
  for (const [name, query] of shots) {
    const t0 = Date.now(); errors.length = 0;
    await send('Page.navigate', { url: query.startsWith('http') ? query : `${opt.base}/?neighbours=0&${query}${times[0] !== null ? `&t=${times[0]}` : ''}` });
    let ready = false;
    for (let i = 0; i < 120 && !ready; i++) { await sleep(500); ready = (await ev('try { return !!window.__ewaSandbox && __ewaSandbox.stats().drawCalls > 20 } catch { return false }')) === true; if (errors.length > 0) break; }
    await sleep(2000);
    if (!opt.panels) await ev(`const c = document.querySelector('canvas'); document.querySelectorAll('body *').forEach((e) => { if (e !== c && !e.contains(c)) e.style.visibility = 'hidden'; });`);
    if (opt.eval !== null) { const r = await ev(opt.eval); if (r !== undefined && r !== null) console.log(name, JSON.stringify(r)); await sleep(Number(opt.wait)); }
    for (const t of times) {
      if (t !== null) { await ev(`__ewaSandbox.setTime(${t})`); await sleep(Number(opt.wait)); }
      const r = await send('Page.captureScreenshot', { format: 'jpeg', quality: 90 });
      writeFileSync(join(out, `${name}${t === null ? '' : `-${t}`}.jpg`), Buffer.from(r.result.data, 'base64'));
    }
    console.log(`${name}: ${ready ? 'ok' : 'NOT READY'} ${Math.round((Date.now() - t0) / 1000)} s${errors.length > 0 ? ` ERROR ${errors[0].slice(0, 400)}` : ''}`);
  }
  ws.close();
  done(0);
} catch (e) { console.error(e); done(1); }
