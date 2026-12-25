// How long a page load of the game takes, and where the time goes: a headless Chrome with a new profile loads /play twice, the
// first time cold (no HTTP cache, no shader cache), then warm, and prints the boot marks, the downloads per kind, the GPU
// pipelines and shader modules that were made, the long tasks, and the hitches of the minute after.
//   node scripts/measure-load.mjs --base http://localhost:5176 --user <name> --password <pw> [--after 20] [--out <dir>] [--only cold] [--profile]
// --profile: with --out, a CPU profile of the main thread up to the first frame (<kind>.cpuprofile, opens in DevTools; build with --minify false for names).
// --journey new: a stranger's way instead: /register, --form seconds of filling in (20), "Create account" with an account of its own, and the
//   opening's first picture; the times count from that click. --journey back: /login the same way with --user. Only against a local server.
// --out writes the raw records and a picture of the first frame and of `--after` seconds later. The account must have a partner.
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { takeGpu } from './gpu-lock.mjs';

const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const base = arg('base', 'http://localhost:5176'); const user = arg('user'); const password = arg('password');
const after = Number(arg('after', '20')); const out = arg('out', null); const port = 9471;
const journey = arg('journey', null); const form = Number(arg('form', '20'));
if (journey !== null && !['localhost', '127.0.0.1'].includes(new URL(base).hostname)) { console.error('--journey makes accounts: a local server only'); process.exit(2); }
if ((!user && journey !== 'new') || !password) { console.error('--user and --password of a dev account'); process.exit(2); }
if (out !== null) mkdirSync(resolve(out), { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** In the page before anything else: every pipeline and shader module with its time, long tasks, and frame gaps. */
// the default buffer holds 250 entries: a dev page loads over a thousand modules
const PROBE = `(() => {
  performance.setResourceTimingBufferSize(6000);
  const R = window.__load = { pipes: [], mods: 0, modBytes: 0, long: [], gaps: [] };
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) R.long.push([Math.round(e.startTime), Math.round(e.duration)]); }).observe({ type: 'longtask', buffered: true }); } catch {}
  let last = performance.now();
  const tick = () => { const n = performance.now(); if (n - last > 50) R.gaps.push([Math.round(n), Math.round(n - last)]); last = n; requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
  if (typeof GPUDevice === 'undefined') return;
  const P = GPUDevice.prototype;
  const m = P.createShaderModule; P.createShaderModule = function (d) { R.mods++; R.modBytes += d.code.length; return m.call(this, d); };
  const a = P.createRenderPipelineAsync; P.createRenderPipelineAsync = function (d) { const r = [d.label ?? '', Math.round(performance.now()), -1, 0, d.vertex.module.label, d.fragment?.module.label]; R.pipes.push(r); return a.call(this, d).then((x) => { r[2] = Math.round(performance.now() - r[1]); return x; }); };
  const s = P.createRenderPipeline; P.createRenderPipeline = function (d) { const t = performance.now(); const x = s.call(this, d); R.pipes.push([d.label ?? '', Math.round(t), Math.round(performance.now() - t), 1, d.vertex.module.label, d.fragment?.module.label]); return x; };
})();`;

// on battery this laptop's GPU is slower: never compare the two
const power = () => { try { return execFileSync('powershell', ['-NoProfile', '-Command', '(Get-CimInstance Win32_Battery).BatteryStatus'], { encoding: 'utf8' }).trim() === '1' ? 'ON BATTERY' : 'mains'; } catch { return 'power unknown'; } };

// before and after belong in one turn: a caller that holds the GPU for both says so
const gpu = process.env.EWA_GPU_HELD === '1' ? { release() {}, others: () => 0 } : await takeGpu();
const profile = mkdtempSync(join(tmpdir(), 'ewa-load-'));
const chrome = spawn(process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', `--remote-debugging-port=${port}`, '--enable-unsafe-webgpu', '--enable-gpu',
  '--ignore-gpu-blocklist', '--mute-audio', '--no-first-run', '--window-size=1440,900', `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });
const end = async (code) => { try { chrome.kill(); } catch { /* gone */ } gpu.release(); await sleep(1500); try { rmSync(profile, { recursive: true, force: true }); } catch { /* Chrome still lets go of it */ } process.exit(code); };
process.on('SIGINT', () => void end(1));
try {
  let page;
  for (let i = 0; i < 60 && !page; i++) { await sleep(250); page = await fetch(`http://127.0.0.1:${port}/json`).then((r) => r.json()).then((t) => t.find((x) => x.type === 'page')).catch(() => undefined); }
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r));
  let id = 0; const pend = new Map(); const errors = [];
  ws.addEventListener('message', (m) => { const d = JSON.parse(m.data); if (d.id) { pend.get(d.id)?.(d); pend.delete(d.id); } else if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description?.slice(0, 200)); });
  const send = (method, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  const ev = async (js) => { const r = await send('Runtime.evaluate', { expression: `(async () => { ${js} })()`, awaitPromise: true, returnByValue: true, timeout: 60000 }); return r.result?.exceptionDetails ? { error: r.result.exceptionDetails.exception?.description } : r.result?.result?.value; };
  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  // sign in on a page of the same origin that loads none of the game
  await send('Page.navigate', { url: `${base}/icons/site.webmanifest` }); await sleep(800);
  const login = journey !== null ? await ev(`localStorage.setItem('ewa.disclaimer.v1', '1'); return 'ok';`) : await ev(`const r = await fetch('/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: ${JSON.stringify(JSON.stringify({ username: user, password }))} }); const j = await r.json(); if (!r.ok) return { error: JSON.stringify(j) }; localStorage.setItem('ewa.refresh.v1', j.refresh); localStorage.setItem('ewa.disclaimer.v1', '1'); return 'ok';`);
  if (login !== 'ok') throw new Error(`login: ${JSON.stringify(login)}`);
  await send('Page.addScriptToEvaluateOnNewDocument', { source: PROBE });
  for (const kind of arg('only', 'cold,warm').split(',')) {
    errors.length = 0;
    if (process.argv.includes('--profile')) { await send('Profiler.enable'); await send('Profiler.setSamplingInterval', { interval: 500 }); await send('Profiler.start'); }
    if (journey === null) await send('Page.navigate', { url: `${base}/play?dev=1` });
    else {
      await ev(`localStorage.removeItem('ewa.refresh.v1'); return 1;`);
      await send('Page.navigate', { url: `${base}/${journey === 'new' ? 'register' : 'login'}?dev=1` });
      const name = journey === 'new' ? `ld${Date.now().toString(36)}` : user;
      for (let i = 0; i < 200 && (await ev(`return document.querySelector('input[name=password]') !== null`)) !== true; i++) await sleep(100);
      await sleep(form * 1000);
      const said = await ev(`for (const [n, v] of ${JSON.stringify([['username', name], ['email', `${name}@example.test`], ['password', password]])}) { const i = document.querySelector('input[name=' + n + ']'); if (i) { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, v); i.dispatchEvent(new Event('input', { bubbles: true })); } }
        performance.mark('ewa:click'); document.querySelector('button[type=submit]').click(); return 'ok';`);
      if (said !== 'ok') throw new Error(`the form: ${JSON.stringify(said)}`);
      // a server too busy to answer in ten seconds: the button once more, and the clock starts there
      for (let tries = 0; tries < 6; tries++) {
        let state = ''; for (let i = 0; i < 130 && state !== 'in' && state !== 'refused'; i++) { await sleep(100); state = await ev(`return location.pathname.startsWith('/play') ? 'in' : document.querySelector('[role=alert]') !== null && !document.querySelector('button[type=submit]').disabled ? 'refused' : 'busy'`); }
        if (state === 'in') break;
        console.log('  the server did not answer, once more'); await ev(`performance.clearMarks('ewa:click'); performance.mark('ewa:click'); document.querySelector('button[type=submit]').click(); return 1;`);
      }
    }
    let at = null;
    for (let i = 0; i < 1200 && at === null; i++) { await sleep(100); if (i === 20 && out !== null) { const p = await send('Page.captureScreenshot', { format: 'jpeg', quality: 88 }); writeFileSync(join(resolve(out), `${kind}-wait.jpg`), Buffer.from(p.result.data, 'base64')); } at = (await ev(`return performance.getEntriesByName('ewa:first-frame')[0]?.startTime ?? null`)) ?? null; if (typeof at !== 'number') at = null; }
    if (process.argv.includes('--profile')) { const p = await send('Profiler.stop'); if (out !== null) writeFileSync(join(resolve(out), `${kind}.cpuprofile`), JSON.stringify(p.result.profile)); }
    if (out !== null) { await sleep(700); const p = await send('Page.captureScreenshot', { format: 'jpeg', quality: 88 }); writeFileSync(join(resolve(out), `${kind}-first.jpg`), Buffer.from(p.result.data, 'base64')); }
    if (process.argv.includes('--profile')) { await send('Profiler.start'); await sleep(4000); const p = await send('Profiler.stop'); if (out !== null) writeFileSync(join(resolve(out), `${kind}-after.cpuprofile`), JSON.stringify(p.result.profile)); }
    await sleep(after * 1000);
    const r = await ev(`const L = window.__load; const kinds = {}; for (const e of performance.getEntriesByType('resource')) { const u = new URL(e.name); const p = u.pathname; const k = /^(?:\\/assets)?\\/(api|materials|creatures|creature-models|npc-models|scene-models|people|models|audio|fonts|basis|sprites)\\//.exec(p)?.[1] ?? (/\\.(ts|tsx|js|mjs|css)$/.test(p) || p.startsWith('/@') || p.startsWith('/src') || p.startsWith('/assets') ? 'code' : p.split('/')[1]); const o = kinds[k] ??= { n: 0, kb: 0, from: 1e9, to: 0 }; o.n++; o.kb += e.transferSize / 1024; o.from = Math.min(o.from, Math.round(e.startTime)); if (e.startTime < ${at ?? 1e9}) o.to = Math.max(o.to, Math.round(e.responseEnd)); }
      for (const o of Object.values(kinds)) o.kb = Math.round(o.kb);
      return { marks: performance.getEntriesByType('mark').filter((m) => m.name.startsWith('ewa:')).map((m) => [m.name.slice(4), Math.round(m.startTime)]), kinds, pipes: L.pipes, mods: L.mods, modKB: Math.round(L.modBytes / 1024), long: L.long, gaps: L.gaps, programs: window.__ewaWorld?.renderer?.renderer?.info?.memory?.programs ?? null, quality: window.__ewaWorld?.renderer?.quality ?? null }`);
    if (r?.error) throw new Error(r.error);
    if (out !== null) { const p = await send('Page.captureScreenshot', { format: 'jpeg', quality: 88 }); writeFileSync(join(resolve(out), `${kind}-after.jpg`), Buffer.from(p.result.data, 'base64')); writeFileSync(join(resolve(out), `${kind}.json`), JSON.stringify(r)); }
    const t0 = r.marks.find((m) => m[0] === 'click')?.[1] ?? 0; const first = at ?? 1e9; const before = r.pipes.filter((p) => p[1] < first);
    console.log(`\n== ${kind}: ${journey === 'new' ? 'opening' : 'walk'} at ${at === null ? 'never' : ((at - t0) / 1000).toFixed(1)} s${t0 > 0 ? ' after the click' : ''} (quality ${r.quality}, ${r.programs} programs)`);
    let prev = 0; for (const [n, t] of r.marks.sort((a, b) => a[1] - b[1])) { if (t <= first + 1) console.log(`  ${String(t - t0).padStart(6)} +${String(t - prev).padStart(5)}  ${n}`); prev = t; }
    for (const [k, o] of Object.entries(r.kinds).sort((a, b) => b[1].kb - a[1].kb).slice(0, 9)) console.log(`  ${k.padEnd(16)} ${String(o.n).padStart(4)} files ${String(o.kb).padStart(6)} KB  ${o.from} to ${o.to}`);
    const sum = (a) => a.reduce((x, p) => x + Math.max(0, p[2]), 0);
    console.log(`  pipelines before: ${before.length} (${before.filter((p) => p[3]).length} sync), ${(sum(before) / 1000).toFixed(1)} s summed; after: ${r.pipes.length - before.length}; last one at ${Math.max(0, ...r.pipes.map((p) => p[1] + Math.max(0, p[2])))} ms; modules ${r.mods}, ${r.modKB} KB`);
    for (const p of [...before].sort((a, b) => b[2] - a[2]).slice(0, 14)) console.log(`    ${String(p[2]).padStart(6)} ms at ${String(p[1]).padStart(6)} ${p[3] ? 'SYNC ' : ''}${p[0]}`);
    const lb = r.long.filter((l) => l[0] < first); const la = r.long.filter((l) => l[0] >= first);
    console.log(`  long tasks before: ${lb.length}, ${(lb.reduce((x, l) => x + l[1], 0) / 1000).toFixed(1)} s, longest ${lb.sort((a, b) => b[1] - a[1]).slice(0, 6).map((l) => `${l[1]} at ${l[0]}`).join(', ')}`);
    console.log(`  after: long tasks over 50 ms ${la.length} (longest ${Math.max(0, ...la.map((l) => l[1]))}), frame gaps over 50 ms ${r.gaps.filter((g) => g[0] > first + 1000).length}, longest ${Math.max(0, ...r.gaps.filter((g) => g[0] > first + 1000).map((g) => g[1]))}`);
    console.log(`  form: long tasks before the click ${r.long.filter((l) => l[0] < t0).length}, longest ${Math.max(0, ...r.long.filter((l) => l[0] < t0).map((l) => l[1]))} ms; ${power()}`);
    if (errors.length > 0) console.log(`  errors: ${errors.slice(0, 3).join(' | ')}`);
    await send('Page.navigate', { url: 'about:blank' }); await sleep(1500);
  }
  await end(0);
} catch (e) { console.error(e); await end(1); }
