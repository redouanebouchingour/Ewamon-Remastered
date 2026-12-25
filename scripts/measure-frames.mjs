// Where a frame goes in the real client: a headless Chrome signs in, plays one place after another, and prints per place the
// time between drawn frames (p50 / p95 / p99 / worst), the main thread's and the GPU's own milliseconds, the GPU's per render
// pass, and every hitch with what ran in it (garbage, a pipeline, the static shadow map, a long task).
//   node scripts/measure-frames.mjs --base http://localhost:5208 --password <pw> [--places mirevale,skyrend,mire,battle,utopia]
//     [--users pf_] [--seconds 20] [--settle 12] [--cap 60] [--dyn on|off] [--quality auto] [--out <dir>] [--profile] [--still] [--webgl] [--before <command>] [--fresh] [--aniso 8,2] [--eval <js>] [--size 1440x900]
// Each place has an account of its own, `<users><place>`, already standing there (seed:progression, then players.zone_id / x / z).
// Two bases, one Chrome and one place after the other in turn, is a paired run: --base http://localhost:5208,http://localhost:5209 --rounds 3
// --ab <file.mjs> (default export: [{ name, on, off }], page JavaScript): instead of playing, switches each on and off in turn in the standing
// client, `--rounds` times, and prints what each does to the GPU's scene pass, the whole GPU frame and the main thread. Neighbours are compared, so load cancels.
// GPU times are timestamp queries this script adds to every pass of the frame, so any build can be measured as it is.
import { execFileSync, execSync, spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { cpus, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { takeGpu } from './gpu-lock.mjs';

const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : d; };
const flag = (k) => process.argv.includes(`--${k}`);
const bases = arg('base', 'http://localhost:5208').split(','); const users = arg('users', 'pf_'); const password = arg('password');
const places = arg('places', 'mirevale,skyrend,mire,battle,utopia').split(',');
const seconds = Number(arg('seconds', '20')); const settle = Number(arg('settle', '12')); const rounds = Number(arg('rounds', '1'));
const [W, H] = arg('size', '1440x900').split('x').map(Number); const port = Number(arg('port', '9473'));
const out = arg('out', null); if (out !== null) mkdirSync(resolve(out), { recursive: true });
if (!password) { console.error('--password of the test accounts'); process.exit(2); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const graphics = { quality: arg('quality', 'auto'), dynamicResolution: arg('dyn', 'on') === 'on', frameCap: Number(arg('cap', '60')) };

/** In the page before anything else. `__fr.start()` after the world runs. */
const PROBE = `(() => {
  const F = window.__fr = { on: false, frames: [], pipes: [], long: [], cur: null, passes: {}, marks: [] };
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) if (F.on) F.long.push([e.startTime, e.duration, (e.scripts ?? []).map((s) => (s.sourceFunctionName || s.invoker) + ' ' + Math.round(s.duration)).join(', ')]); }).observe({ type: 'long-animation-frame', buffered: false }); } catch {}
  if (typeof GPUDevice === 'undefined') return;
  const D = GPUDevice.prototype; const E = GPUCommandEncoder.prototype;
  const s = D.createRenderPipeline; D.createRenderPipeline = function (d) { const t = performance.now(); const x = s.call(this, d); if (F.on) F.pipes.push([t, performance.now() - t, 'sync ' + (d.label ?? '')]); return x; };
  const a = D.createRenderPipelineAsync; D.createRenderPipelineAsync = function (d) { if (F.on) F.pipes.push([performance.now(), 0, 'async ' + (d.label ?? '')]); return a.call(this, d); };
  const A = Number(localStorage.getItem('fr.aniso')); if (A > 0) { const cs = D.createSampler; D.createSampler = function (d) { return cs.call(this, d && d.maxAnisotropy > A ? { ...d, maxAnisotropy: A } : d); }; }
  const views = new WeakMap(); const cv = GPUTexture.prototype.createView;
  GPUTexture.prototype.createView = function (d) { const v = cv.call(this, d); views.set(v, this.width >> (d?.baseMipLevel ?? 0) || 1); return v; };
  const MAX = 96; let dev = null; const free = []; let qs = null;
  const slot = (device) => { if (free.length > 0) return free.pop(); return { qs: device.createQuerySet({ type: 'timestamp', count: MAX * 2 }), res: device.createBuffer({ size: MAX * 16, usage: GPUBufferUsage.QUERY_RESOLVE | GPUBufferUsage.COPY_SRC }), read: device.createBuffer({ size: MAX * 16, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ }) }; };
  const rd = GPUAdapter.prototype.requestDevice; GPUAdapter.prototype.requestDevice = async function (d) { const x = await rd.call(this, d); dev = x; return x; };
  const note = (d, kind) => {
    const c = F.cur; if (!F.on || c === null || c.n >= MAX) return false; if (d.timestampWrites) { c.lost = true; return false; }   // the game times this frame itself
    const co = d.colorAttachments ? [...d.colorAttachments].filter(Boolean) : []; const v = co[0]?.view ?? d.depthStencilAttachment?.view;
    const w = v ? views.get(v) ?? '?' : '';
    c.keys.push(kind + ' ' + w + ' ' + co.length + 'c' + (d.depthStencilAttachment ? ' d' : '')); d.timestampWrites = { querySet: c.slot.qs, beginningOfPassWriteIndex: c.n * 2, endOfPassWriteIndex: c.n * 2 + 1 }; c.n++; return true;
  };
  const br = E.beginRenderPass; E.beginRenderPass = function (d) { const mine = note(d, 'draw'); const p = br.call(this, d); if (mine) d.timestampWrites = undefined; return p; };
  const bc = E.beginComputePass; E.beginComputePass = function (d) { const q = d ?? {}; const mine = note(q, 'compute'); const p = bc.call(this, q); if (mine) q.timestampWrites = undefined; return p; };
  F.start = () => {
    const w = window.__ewaWorld; const tick = w.tick.bind(w); let last = -1;
    F.tick0 = tick;
    w.tick = (now) => {
      const ok = dev !== null && dev.features.has('timestamp-query');
      const c = F.cur = ok ? { n: 0, keys: [], slot: slot(dev) } : null;
      const t = performance.now(); tick(now); const cpu = performance.now() - t;
      const rec = { now, gap: last < 0 ? 0 : now - last, t, cpu, gpu: null, span: null, scale: (w.governor ?? w.dynRes)?.scale ?? 1, slow: w.governor?.slow === true, heap: performance.memory?.usedJSHeapSize ?? 0, draws: w.renderer.stats().drawCalls, big: 0 };
      last = now; F.frames.push(rec); F.cur = null;
      if (c === null || c.n === 0 || c.lost) { if (c) free.push(c.slot); return; }
      const e = dev.createCommandEncoder(); e.resolveQuerySet(c.slot.qs, 0, c.n * 2, c.slot.res, 0); e.copyBufferToBuffer(c.slot.res, 0, c.slot.read, 0, c.n * 16); dev.queue.submit([e.finish()]);
      c.slot.read.mapAsync(GPUMapMode.READ).then(() => {
        const q = new BigUint64Array(c.slot.read.getMappedRange()); let sum = 0; let main = 0; let lo = null; let hi = null; const seen = {};
        for (let i = 0; i < c.n; i++) { const b = q[i * 2]; const f = q[i * 2 + 1]; const ms = f > b ? Number(f - b) / 1e6 : 0; if (ms > 500) continue; sum += ms; if (lo === null || b < lo) lo = b; if (hi === null || f > hi) hi = f; const k = c.keys[i]; const nth = seen[k] = (seen[k] ?? 0) + 1; const K = k + ' #' + nth; (F.passes[K] ??= []).push(ms); if (/^draw \\d+ [2-4]c d$/.test(k) && ms > main) main = ms; if (/^draw \\d+ (0c d|1c d)$/.test(k) && ms > rec.big) rec.big = ms; }
        rec.main = main; rec.gpu = sum; rec.span = lo === null ? null : Number(hi - lo) / 1e6; rec.passes = c.n; rec.keys = c.keys.length;
        c.slot.read.unmap(); free.push(c.slot);
      }).catch(() => {});
    };
  };
  F.reset = () => { F.frames = []; F.pipes = []; F.long = []; F.passes = {}; F.on = true; performance.mark('fr:start'); F.t0 = performance.now(); };
})();`;

/** What the player does in each place while the frames are counted (runs in the page, until \`F.on\` goes false). */
const LOOP = (pts) => `(async () => { const w = __ewaWorld; const P = ${JSON.stringify(pts)}; let i = 0; while (__fr.on) { const [x, z] = P[i++ % P.length]; await w.walkTo(x, z, true, 7000); await new Promise((r) => setTimeout(r, 60)); } })()`;
const PLACES = {
  mirevale: { home: [0, 9], act: LOOP([[0, 14], [7, 9], [0, 3], [-7, 9]]) },
  skyrend: { home: [5.5, 9.5], act: LOOP([[5.5, 9.5], [9, 6], [5.5, 9.5], [0, 11]]) },
  mire: { home: [-70, 24], act: LOOP([[-60, 24], [-70, 30], [-80, 24], [-70, 18]]) },
  utopia: { home: [0, 330], ride: true, act: LOOP([[0, 300], [20, 300], [20, 335], [0, 335]]) },
  // inside the League Hall, at the ring of the first Warden and before the Champion's throne
  veil: { home: [51, 17], act: LOOP([[51, 17], [49, 17], [51, 18.5], [53, 17]]) },
  zeon: { home: [51, -22], act: LOOP([[51, -22], [49, -22], [51, -20.5], [53, -22]]) },
  battle: { battle: true },
};

/** After this long with others waiting, the rest of the pairs queue again. */
// on battery this laptop's GPU is slower: never compare a run on mains with one on battery
const power = () => { try { return execFileSync('powershell', ['-NoProfile', '-Command', '(Get-CimInstance Win32_Battery).BatteryStatus'], { encoding: 'utf8' }).trim() === '1' ? 'ON BATTERY' : 'mains'; } catch { return 'power unknown'; } };
const TURN_MS = 100_000;   // give the GPU back between pairs once this long has passed and somebody waits
let gpu = await takeGpu(); let turn = Date.now();
const profile = arg('chrome-profile', null) ?? mkdtempSync(join(tmpdir(), 'ewa-frames-'));
const chrome = spawn(process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', `--remote-debugging-port=${port}`, '--enable-unsafe-webgpu', '--enable-gpu', '--ignore-gpu-blocklist',
  '--mute-audio', '--no-first-run', '--enable-precise-memory-info', `--window-size=${W},${H}`, `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });
const end = async (code) => { try { chrome.kill(); } catch { /* gone */ } gpu.release(); await sleep(1500); if (arg('chrome-profile', null) === null) try { rmSync(profile, { recursive: true, force: true }); } catch { /* Chrome still lets go of it */ } process.exit(code); };
process.on('SIGINT', () => void end(1));
const q = (xs, p) => { if (xs.length === 0) return NaN; const s = [...xs].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(s.length * p))]; };
const f1 = (x) => (Number.isFinite(x) ? x.toFixed(1) : '-').padStart(6);
/** The share of the machine in use by everybody, over a while: what a noisy run looks like. */
const cpuTimes = () => cpus().reduce((a, c) => { const t = c.times; a.idle += t.idle; a.all += t.user + t.nice + t.sys + t.irq + t.idle; return a; }, { idle: 0, all: 0 });

try {
  let page;
  for (let i = 0; i < 60 && !page; i++) { await sleep(250); page = await fetch(`http://127.0.0.1:${port}/json`).then((r) => r.json()).then((t) => t.find((x) => x.type === 'page')).catch(() => undefined); }
  const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise((r) => ws.addEventListener('open', r));
  let id = 0; const pend = new Map(); let trace = []; let traced = null; const said = [];
  ws.addEventListener('message', (m) => { const d = JSON.parse(m.data); if (d.id) { pend.get(d.id)?.(d); pend.delete(d.id); } else if (d.method === 'Tracing.dataCollected') { for (const e of d.params.value) trace.push(e); } else if (d.method === 'Tracing.tracingComplete') traced?.(); else if (d.method === 'Runtime.exceptionThrown') said.push(`exception: ${d.params.exceptionDetails.exception?.description?.slice(0, 500)}`); else if (d.method === 'Runtime.consoleAPICalled' && /error|warning/.test(d.params.type)) said.push(`${d.params.type}: ${d.params.args.map((a) => a.value ?? a.description ?? '').join(' ').slice(0, 400)}`); });
  const send = (method, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  const ev = async (js) => { const r = await send('Runtime.evaluate', { expression: `(async () => { ${js} })()`, awaitPromise: true, returnByValue: true, timeout: 60000 }); if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description ?? 'eval'); return r.result?.result?.value; };
  const key = async (k, code, vk) => { await send('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code, windowsVirtualKeyCode: vk }); await sleep(80); await send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: vk }); };
  await send('Page.enable'); await send('Runtime.enable');
  // --phone: the game as a phone on its side sees it (844 x 390 at 3 pixels each, a finger for a pointer); the GPU stays this machine's
  if (flag('phone')) { await send('Emulation.setDeviceMetricsOverride', { width: 844, height: 390, deviceScaleFactor: 3, mobile: true }); await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 }); }
  else await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
  if (flag('webgl')) await send('Page.addScriptToEvaluateOnNewDocument', { source: `Object.defineProperty(Navigator.prototype, 'gpu', { get: () => undefined });` });
  await send('Page.addScriptToEvaluateOnNewDocument', { source: PROBE });
  const all = [];
  for (let round = 0; round < (arg('ab', null) !== null ? 1 : rounds); round++) for (const place of places) {
    if (Date.now() - turn > TURN_MS && gpu.others() > 0) { gpu.release(); gpu = await takeGpu(); turn = Date.now(); }   // never inside a pair
    const order = round % 2 === 0 ? bases : [...bases].reverse();
    for (const base of order) {
      said.length = 0;
      const P = PLACES[place]; if (P === undefined) throw new Error(`no place ${place}`);
      // --fresh: an account of its own for every run (a leader is fought once, and a fight left half-way goes on at the next sign-in)
      const user = users + place + (flag('fresh') ? `${bases.indexOf(base)}${round}` : '');
      if (arg('before', null) !== null) execSync(arg('before'), { stdio: 'ignore', env: { ...process.env, PLACE: place, ACCOUNT: user } });
      await send('Page.navigate', { url: `${base}/icons/site.webmanifest` }); await sleep(700);
      const li = await ev(`const r = await fetch('/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: ${JSON.stringify(JSON.stringify({ username: user, password }))} }); const j = await r.json(); if (!r.ok) return JSON.stringify(j); localStorage.setItem('ewa.refresh.v1', j.refresh); localStorage.setItem('ewa.disclaimer.v1', '1'); localStorage.setItem('fr.aniso', '${arg('aniso', '0').split(',')[bases.indexOf(base)] ?? 0}'); localStorage.setItem('ewa.settings', ${JSON.stringify(JSON.stringify({ state: { graphics }, version: 3 }))}); return 'ok';`);
      if (li !== 'ok') throw new Error(`login ${place}: ${li}`);
      await send('Page.navigate', { url: `${base}/play?dev=1` });
      let ok = false; for (let i = 0; i < 900 && !ok; i++) { await sleep(200); ok = (await ev(`try { return performance.getEntriesByName('ewa:first-frame').length > 0 && __ewaWorld.debug().zoneLoaded === true } catch { return false }`)) === true; }
      if (!ok) {   // say what the page says, and go on with the next
        const why = await ev(`let d = null; try { const x = __ewaWorld.debug(); d = { ready: x.ready, zone: x.zone, zoneLoaded: x.zoneLoaded, firstFrame: x.firstFrame, connection: x.connection, lastError: x.lastError }; } catch (e) { d = String(e); } return JSON.stringify({ d, text: document.body.innerText.slice(0, 400), marks: performance.getEntriesByType('mark').filter((m) => m.name.startsWith('ewa:')).map((m) => m.name.slice(4) + ' ' + Math.round(m.startTime)) });`).catch(String);
        console.log(`\n== ${place} ${base.split(':').pop()}: THE WORLD NEVER CAME\n  ${why}\n  ${said.slice(-12).join('\n  ')}`);
        if (out !== null) { const s = await send('Page.captureScreenshot', { format: 'jpeg', quality: 85 }); writeFileSync(join(resolve(out), `${place}-never.jpg`), Buffer.from(s.result.data, 'base64')); }
        continue;
      }
      // always noon, always dry: the clock and the weather must not decide who wins
      await ev(`const r = __ewaWorld.renderer; const t = r.setTimeOfDay.bind(r); t(${arg('time', '0.5')}); r.setTimeOfDay = () => {}; const we = r.setWeather?.bind(r); if (we) { we('none'); r.setWeather = () => {}; } ${arg('eval', '')}; return 1;`);
      // the save remembers where the last run stopped: everybody starts from the same spot, looking the same way
      if (P.home) await ev(`await __ewaWorld.walkTo(${P.home[0] - 1.5}, ${P.home[1]}, true, 9000); await __ewaWorld.walkTo(${P.home[0]}, ${P.home[1]}, false, 5000); return 1;`);
      await sleep(settle * 1000);
      await ev(`const b = [...document.querySelectorAll('button')].find((x) => /^(continue|close|later|got it|skip|not now)$/i.test((x.textContent ?? '').trim())); b?.click(); return 1;`);
      if (P.ride && !flag('still')) { await key('v', 'KeyV', 86); await sleep(1500); }
      if (P.battle) { await ev(`await __ewaWorld.walkTo(-42, 38.2, false, 6000); return 1;`); await sleep(600); for (let i = 0; i < 40; i++) { if (await ev(`return __ewaWorld.debug().battle !== null`)) break; await key('e', 'KeyE', 69); await sleep(700); } if (!(await ev(`return __ewaWorld.debug().battle !== null`))) console.log('  no battle came: the text after this is the hall'); await sleep(9000); }
      if (arg('ab', null) !== null) {
        const list = (await import(pathToFileURL(resolve(arg('ab'))).href)).default; const n = Number(arg('frames', '40'));
        await ev(`__fr.start(); return 1;`);
        // on and off in turn, a few frames each: the load of the machine is the same for both
        const rows = []; const B = Number(arg('block', '6'));
        for (const l of list) {
          const said = await ev(`${l.on}; return 1;`).catch((e) => String(e.message ?? e).slice(0, 4e6)); if (typeof said === 'string') { if (said.length > 5000 && out !== null) writeFileSync(join(resolve(out), `${place}-${l.name.replace(/\W+/g, '-')}.txt`), said); else console.log(l.name, said); continue; }
          await sleep(l.wait ?? 400);   // what must compile does so here
          if (out !== null) { const s = await send('Page.captureScreenshot', { format: 'jpeg', quality: 85 }); writeFileSync(join(resolve(out), `${place}-${l.name.replace(/\W+/g, '-')}.jpg`), Buffer.from(s.result.data, 'base64')); }
          const r = await ev(`const on = () => { ${l.on} }; const off = () => { ${l.off} }; off(); const got = [[], []];
            const until = async (k) => { while (__fr.frames.length < k) await new Promise((r) => requestAnimationFrame(r)); };
            for (let b = 0; b < ${n}; b++) { const s = b % 2; if (s === 1) on(); else off(); __fr.reset(); await until(${B} + 2); __fr.on = false; const F = __fr.frames.slice(2); await new Promise((r) => setTimeout(r, 90)); for (const x of F) if (x.gpu !== null) got[s].push([x.main, x.gpu, x.cpu]); if (b % 2 === 1) off(); }
            off(); const m = (a, i) => { const s = a.map((x) => x[i]).sort((x, y) => x - y); return s[Math.floor(s.length * 0.35)]; }; return [0, 1].map((s) => [0, 1, 2].map((i) => m(got[s], i)));`);
          rows.push([l.name, r]);
        }
        console.log(`\n== ${place} ${base.split(':').pop()}: what each switch does (scene pass, whole GPU, main thread; ms off -> on)`);
        for (const [name, [a, b]] of rows) console.log(`  ${name.padEnd(32)} scene ${f1(a[0])} -> ${f1(b[0])}  x${(b[0] / a[0]).toFixed(2)}   GPU ${f1(a[1])} -> ${f1(b[1])}   main ${f1(a[2])} -> ${f1(b[2])}`);
        await send('Page.navigate', { url: 'about:blank' }); await sleep(800); continue;
      }
      const cats = ['v8', 'devtools.timeline', 'blink.user_timing']; trace = [];
      await send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: cats, recordMode: 'recordContinuously' } });
      if (flag('profile')) { await send('Profiler.enable'); await send('Profiler.setSamplingInterval', { interval: 250 }); await send('Profiler.start'); await sleep(1500); }
      const c0 = cpuTimes();
      await ev(`__fr.start(); __fr.reset(); ${P.act && !flag('still') ? `void ${P.act};` : ''} return 1;`);
      if (P.battle) { const until = Date.now() + seconds * 1000; while (Date.now() < until) { const d = await ev(`return __ewaWorld.debug().battle`); if (d === null) break; if (d.phase === 'selecting' || d.phase === 'replacement') await key('1', 'Digit1', 49); await sleep(900); } } else await sleep(seconds * 1000);
      const c1 = cpuTimes();
      const prof = flag('profile') ? await send('Profiler.stop') : null;
      const r = await ev(`const F = __fr; F.on = false; await new Promise((r) => setTimeout(r, 400)); const w = __ewaWorld; const st = w.renderer.stats(); const d = w.debug(); return { frames: F.frames, pipes: F.pipes, long: F.long, passes: F.passes, quality: w.renderer.quality, stats: { draws: st.drawCalls, tris: st.triangles, programs: st.programs, w: w.canvas.width, h: w.canvas.height }, dbg: { zone: d.zone, pose: d.pose, folk: d.folk.length, spawns: d.spawns, battle: d.battle }, t0: F.t0 };`);
      const done = new Promise((res) => { traced = res; }); await send('Tracing.end'); await Promise.race([done, sleep(15000)]);
      const name = `${place}-${bases.indexOf(base)}-${round}`;
      if (out !== null) { const s = await send('Page.captureScreenshot', { format: 'jpeg', quality: 85 }); writeFileSync(join(resolve(out), `${name}.jpg`), Buffer.from(s.result.data, 'base64')); }
      // trace clock (us) -> page clock (ms), by the mark both have
      const mark = trace.find((e) => e.name === 'fr:start'); const off = mark ? r.t0 - mark.ts / 1000 : null;
      const gc = off === null ? [] : trace.filter((e) => /^(MinorGC|MajorGC|V8\.GC_MC_ATOMIC|V8\.GCScavenger)$/.test(e.name) && e.dur && e.pid === mark.pid).map((e) => [e.ts / 1000 + off, e.dur / 1000, e.name]);
      const F = r.frames.filter((x) => x.gap > 0); const gaps = F.map((x) => x.gap); const cpu = F.map((x) => x.cpu); const gp = F.filter((x) => x.gpu !== null).map((x) => x.gpu); const span = F.filter((x) => x.span !== null).map((x) => x.span);
      const secs = gaps.reduce((a, b) => a + b, 0) / 1000; const p50 = q(gaps, 0.5);
      let alloc = 0; for (let i = 1; i < F.length; i++) alloc += Math.max(0, F[i].heap - F[i - 1].heap);
      const jitter = q(gaps.slice(1).map((g, i) => Math.abs(g - gaps[i])), 0.95);
      const rec = { place, base, round, quality: r.quality, n: F.length, fps: F.length / secs, gap: { p50, p95: q(gaps, 0.95), p99: q(gaps, 0.99), max: q(gaps, 1) }, jitter, over25: gaps.filter((g) => g > 25).length, over50: gaps.filter((g) => g > 50).length, cpu: { p50: q(cpu, 0.5), p95: q(cpu, 0.95), max: q(cpu, 1) }, gpu: { p50: q(gp, 0.5), p95: q(gp, 0.95), max: q(gp, 1) }, span: { p50: q(span, 0.5), p95: q(span, 0.95) }, scale: F.reduce((a, x) => a + x.scale, 0) / F.length, scaleSteps: F.filter((x, i) => i > 0 && x.scale !== F[i - 1].scale).length, allocMBs: alloc / 1048576 / secs, gcs: gc.length, machine: 1 - (c1.idle - c0.idle) / (c1.all - c0.all), stats: r.stats, dbg: r.dbg };
      all.push(rec);
      console.log(`\n== ${place} ${base.split(':').pop()} round ${round + 1}: ${r.quality}, ${r.stats.w}x${r.stats.h}, ${rec.dbg.zone}, ${rec.dbg.folk} folk, ${rec.dbg.spawns} spawns, ${r.stats.draws} draws, ${(r.stats.tris / 1e6).toFixed(2)} M tris, machine ${(rec.machine * 100).toFixed(0)} % busy, ${power()}`);
      console.log(`  frame gap  p50 ${f1(rec.gap.p50)}  p95 ${f1(rec.gap.p95)}  p99 ${f1(rec.gap.p99)}  worst ${f1(rec.gap.max)}   ${rec.fps.toFixed(1)} fps, step to step p95 ${f1(jitter)}, over 25 ms ${rec.over25}, over 50 ms ${rec.over50} of ${F.length}`);
      console.log(`  main       p50 ${f1(rec.cpu.p50)}  p95 ${f1(rec.cpu.p95)}             worst ${f1(rec.cpu.max)}   ${rec.allocMBs.toFixed(1)} MB/s, ${gc.length} collections`);
      console.log(`  GPU        p50 ${f1(rec.gpu.p50)}  p95 ${f1(rec.gpu.p95)}             worst ${f1(rec.gpu.max)}   first to last pass p50 ${f1(rec.span.p50)}, scale ${rec.scale.toFixed(2)} (${rec.scaleSteps} steps)${F.some((x) => x.slow) ? `, slow rate in ${(F.filter((x) => x.slow).length / F.length * 100).toFixed(0)} % of the frames` : ''}`);
      const rows = Object.entries(r.passes).map(([k, v]) => ({ k, share: v.length / F.length, p50: q(v, 0.5), p95: q(v, 0.95), sum: v.reduce((a, b) => a + b, 0) / F.length })).sort((a, b) => b.sum - a.sum);
      for (const w of rows.slice(0, Number(arg('passes', '9')))) console.log(`    ${w.k.padEnd(26)} ${f1(w.sum)} ms a frame (p50 ${f1(w.p50)}, p95 ${f1(w.p95)}, in ${(w.share * 100).toFixed(0)} % of the frames)`);
      const bad = F.map((x, i) => ({ ...x, i })).filter((x) => x.gap > Math.max(25, p50 * 1.6)).sort((a, b) => b.gap - a.gap).slice(0, Number(arg('hitches', '8')));
      for (const x of bad) {
        const from = x.now - x.gap; const to = x.now + 1; const inn = (t, d) => t + d > from && t < to; const prev = F[x.i - 1];
        const why = [];
        const g = gc.filter((e) => inn(e[0], e[1])); if (g.length) why.push(`garbage ${g.reduce((a, e) => a + e[1], 0).toFixed(1)}`);
        const p = r.pipes.filter((e) => inn(e[0], e[1])); if (p.length) why.push(`${p.length} pipelines (${p.filter((e) => e[2].startsWith('sync')).length} sync, ${p.reduce((a, e) => a + e[1], 0).toFixed(1)} ms) ${p[0][2]}`);
        if (prev && prev.cpu > 12) why.push(`main ${prev.cpu.toFixed(1)}`); if (prev?.gpu > 14) why.push(`GPU ${prev.gpu.toFixed(1)}`);
        const l = r.long.filter((e) => inn(e[0], e[1])); if (l.length) why.push(`long ${l.map((e) => `${e[1].toFixed(0)} [${e[2]}]`).join(' ')}`);
        console.log(`    hitch ${x.gap.toFixed(0)} ms at ${((x.now - r.t0) / 1000).toFixed(1)} s: ${why.join('; ') || 'nothing seen'}`);
      }
      if (out !== null) { writeFileSync(join(resolve(out), `${name}.json`), JSON.stringify({ ...r, gc, rec })); if (prof) writeFileSync(join(resolve(out), `${name}.cpuprofile`), JSON.stringify(prof.result.profile)); }
      await send('Page.navigate', { url: 'about:blank' }); await sleep(1200);
    }
  }
  if (all.length > 1 && (rounds > 1 || bases.length > 1)) {
    const med = (xs) => q(xs, 0.5);
    console.log('\nplace, build: median over the rounds of  gap p50 / p95 / worst | main p50 / p95 | GPU p50 / p95 | fps | scale');
    for (const place of places) for (const base of bases) { const R = all.filter((x) => x.place === place && x.base === base); console.log(`  ${place.padEnd(9)} ${base.split(':').pop()}  ${f1(med(R.map((x) => x.gap.p50)))}${f1(med(R.map((x) => x.gap.p95)))}${f1(med(R.map((x) => x.gap.max)))} |${f1(med(R.map((x) => x.cpu.p50)))}${f1(med(R.map((x) => x.cpu.p95)))} |${f1(med(R.map((x) => x.gpu.p50)))}${f1(med(R.map((x) => x.gpu.p95)))} |${f1(med(R.map((x) => x.fps)))} | ${med(R.map((x) => x.scale)).toFixed(2)}`); }
  }
  if (out !== null) writeFileSync(join(resolve(out), 'summary.json'), JSON.stringify(all, null, 1));
  await end(0);
} catch (e) { console.error(e); await end(1); }
