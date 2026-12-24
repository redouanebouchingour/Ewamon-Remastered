// Photographs pages of the render sandbox (or any local page) in a headless Chrome of its own, one caller at a time: sessions
// and agents that share this machine's one GPU queue (gpu-lock.mjs: first come, first served) instead of filling the memory with a Chrome each.
//   node scripts/shoot.mjs --out <dir> [--base http://localhost:5186] [--size 1440x900] [--times 10,18.5,21] <name>=<query> ...
//   node scripts/shoot.mjs --out shots mirevale='zone=mirevale&view=adventure' 'gym=zone=mirevale&interior=mirevale.gym&at=arena'
// Each shot is <name>-<time>.jpg (just <name>.jpg without --times), the sandbox's own panels hidden (--panels keeps them).
// `--eval <js>` runs in the page before the shots, `--wait <ms>` after each change. A shot takes 20 to 40 s: pass a few, not all.
// Needs a sandbox: EWA_SANDBOX_NO_HMR=1 npx vite --config vite.sandbox.config.ts --port 5186 --strictPort (in packages/render).
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { takeGpu } from './gpu-lock.mjs';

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

const [w, h] = opt.size.split('x').map(Number);
const exe = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
/** A sandbox page that draws, the real client (a full http address; pass --panels) in its zone, or a plain text page of it (to sign in on). */
const READY = `try { return window.__ewaSandbox ? __ewaSandbox.stats().drawCalls > 20 : window.__ewaWorld ? __ewaWorld.debug().zoneLoaded === true : location.pathname.endsWith('.txt') } catch { return false }`;
/** After this long (ms) with others waiting, the rest of the shots queue again. */
const TURN_MS = 80_000;
/** Nobody's turn takes this long (ms): the last net, wider than one slow shot with its whole script (SILENT_MS, EVAL_MS). */
const STUCK_MS = 360_000;
let guard;
/** A Chrome that says nothing for this long (ms) is dead: it lost its GPU when the machine slept, say, and would hold the queue for ever. */
const SILENT_MS = 60_000;
/** The same for a script in the page: a long --eval plays whole battles. */
const EVAL_MS = 180_000;

let chrome = null;
let gpu = null;
/** the shot being taken, and the ones that hung once already: those get a fresh Chrome, one time */
let current = null;
const hung = new Set();
const stop = () => { try { chrome?.kill(); } catch { /* gone */ } gpu?.release(); chrome = gpu = null; };
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => { stop(); process.exit(1); });

async function turn() {
  gpu = await takeGpu();
  const began = Date.now();
  // a page that hangs (the machine slept, the device was lost) must not keep the GPU from everybody else
  clearInterval(guard);
  guard = setInterval(() => { if (gpu !== null && Date.now() - began > STUCK_MS) { console.error(`no answer for ${STUCK_MS / 1000} s: the GPU goes back`); stop(); process.exit(3); } }, 5000);
  chrome = spawn(exe, ['--headless=new', `--remote-debugging-port=${opt.port}`, '--enable-unsafe-webgpu', '--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio',
  '--disable-features=BackForwardCache',   // each shot is a new page: the old ones would stay in memory, 1.4 GB apiece
  '--no-first-run', `--window-size=${w},${h}`, `--user-data-dir=${join(tmpdir(), 'ewa-shoot-profile')}`, 'about:blank'], { stdio: 'ignore' });
  let page;
  for (let i = 0; i < 60 && !page; i++) { await sleep(250); page = await fetch(`http://127.0.0.1:${opt.port}/json`, { signal: AbortSignal.timeout(5000) }).then((r) => r.json()).then((t) => t.find((x) => x.type === 'page')).catch(() => undefined); }
  if (!page) throw new Error('Chrome did not start');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((ok, no) => { ws.addEventListener('open', ok); ws.addEventListener('error', () => no(new Error('no line to Chrome'))); setTimeout(() => no(new Error('no line to Chrome')), 10_000); });
  let id = 0; const pend = new Map(); const errors = [];
  ws.addEventListener('close', () => { for (const w of pend.values()) w.no(new Error('Chrome closed the line')); pend.clear(); });
  ws.addEventListener('message', (m) => {
    const d = JSON.parse(m.data);
    if (d.id) { pend.get(d.id)?.ok(d); pend.delete(d.id); }
    else if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text);
  });
  const send = (method, params = {}, ms = SILENT_MS) => new Promise((ok, no) => {
    const i = ++id;
    const late = setTimeout(() => { pend.delete(i); no(new Error(`Chrome did not answer ${method} within ${ms / 1000} s`)); }, ms);
    pend.set(i, { ok: (d) => { clearTimeout(late); ok(d); }, no: (e) => { clearTimeout(late); no(e); } });
    ws.send(JSON.stringify({ id: i, method, params }));
  });
  const ev = async (js) => { const r = await send('Runtime.evaluate', { expression: `(async () => { ${js} })()`, awaitPromise: true, returnByValue: true, timeout: 240000 }, EVAL_MS); return r.result?.exceptionDetails ? { error: r.result.exceptionDetails.exception?.description } : r.result?.result?.value; };
  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
  const times = opt.times === null ? [null] : opt.times.split(',').map(Number);
  while (shots.length > 0) {
    const [name, query] = current = shots.shift();
    const t0 = Date.now(); errors.length = 0;
    await send('Page.navigate', { url: query.startsWith('http') ? query : `${opt.base}/?neighbours=0&${query}${times[0] !== null ? `&t=${times[0]}` : ''}` });
    let ready = false;
    for (let i = 0; i < 120 && !ready; i++) { await sleep(500); ready = (await ev(READY)) === true; if (errors.length > 0) break; }
    await sleep(2000);
    if (!opt.panels) await ev(`const c = document.querySelector('canvas'); document.querySelectorAll('body *').forEach((e) => { if (e !== c && !e.contains(c)) e.style.visibility = 'hidden'; });`);
    if (opt.eval !== null) { const r = await ev(opt.eval); if (r !== undefined && r !== null) console.log(name, JSON.stringify(r)); await sleep(Number(opt.wait)); }
    for (const t of times) {
      if (t !== null) { await ev(`__ewaSandbox.setTime(${t})`); await sleep(Number(opt.wait)); }
      const r = await send('Page.captureScreenshot', { format: 'jpeg', quality: 90 });
      writeFileSync(join(out, `${name}${t === null ? '' : `-${t}`}.jpg`), Buffer.from(r.result.data, 'base64'));
    }
    console.log(`${name}: ${ready ? 'ok' : 'NOT READY'} ${Math.round((Date.now() - t0) / 1000)} s${errors.length > 0 ? ` ERROR ${errors[0].slice(0, 400)}` : ''}`);
    current = null;
    if (Date.now() - began > TURN_MS && gpu.others() > 0) break;
  }
  ws.close();
}

try {
  let lost = 0;
  while (shots.length > 0) {
    try { await turn(); } catch (e) {
      if (current === null) throw e;
      const again = !hung.has(current);
      console.error(`${current[0]}: ${e.message}${again ? ', once more in a new Chrome' : ', given up'}`);
      if (again) { hung.add(current); shots.unshift(current); } else lost++;
      current = null;
    }
    stop(); await sleep(400);
  }
  process.exit(lost > 0 ? 1 : 0);
} catch (e) { console.error(e); stop(); process.exit(1); }
