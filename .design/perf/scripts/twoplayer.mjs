// standalone: node twoplayer.mjs — page A (default page, perfbot2) walks back and forth; page B (isolated context,
// perfbot3) records A's drawn position every frame. Alternates B's remote stamping: sender-timeline (seq) vs tick.
import { writeFileSync } from 'node:fs';
const ver = await (await fetch('http://127.0.0.1:9446/json/version')).json();
const ws = new WebSocket(ver.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r));
let id = 0;
const pend = new Map();
ws.addEventListener('message', (m) => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); } });
const send = (method, params = {}, sessionId) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params, ...(sessionId ? { sessionId } : {}) })); });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const evIn = (sid) => async (expr) => { const r = await send('Runtime.evaluate', { expression: `(async () => { ${expr} })()`, awaitPromise: true, returnByValue: true }, sid); if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description); return r.result?.result?.value; };

// page A: the existing default page
const targets = (await send('Target.getTargets')).result.targetInfos;
const pageA = targets.find((t) => t.type === 'page');
const sa = (await send('Target.attachToTarget', { targetId: pageA.targetId, flatten: true })).result.sessionId;
const A = evIn(sa);
// page B: an isolated context
const ctx = (await send('Target.createBrowserContext')).result.browserContextId;
const tb = (await send('Target.createTarget', { url: 'about:blank', browserContextId: ctx, width: 1280, height: 720 })).result.targetId;
const sb = (await send('Target.attachToTarget', { targetId: tb, flatten: true })).result.sessionId;
const B = evIn(sb);
await send('Page.enable', {}, sb);
const navB = (url) => send('Page.navigate', { url }, sb);
await navB('http://localhost:5174/');
await sleep(1500);
await B(`const res = await fetch('/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: 'perfbot3', password: 'perfbot-pass-3' }) }); const j = await res.json(); localStorage.setItem('ewa.refresh.v1', j.refresh); localStorage.setItem('ewa.disclaimer.v1', new Date().toISOString()); return 1;`);
await navB('http://localhost:5174/play?dev=1');
for (let k = 0; k < 60; k++) { await sleep(1000); const ok = await B(`const w = window.__ewaWorld; return !!(w && w.debug().firstFrame);`).catch(() => false); if (ok) break; }
await sleep(2000);
const aId = await A(`return window.__ewaWorld.ws.selfId;`);
const aPose = await A(`return window.__ewaWorld.debug().pose;`);
// B walks next to A (both start at the fixture's spawn)
const bInfo = await B(`const w = window.__ewaWorld; return { zone: w.debug().zone, pose: w.debug().pose, seesA: w.remotes.has(${JSON.stringify(aId)}) };`);
// B records A's drawn x/z each frame; mode toggled by patching remotes.push
await B(`
  const w = window.__ewaWorld;
  const r = w.remotes;
  if (!r.__origPush) r.__origPush = r.push.bind(r);
  window.__stampMode = 'seq';
  r.push = (id, tick, x, z, a, m, run, seq) => r.__origPush(id, tick, x, z, a, m, run, window.__stampMode === 'seq' ? seq : -1);
  window.__rec = [];
  if (!w.__origTick) w.__origTick = w.tick.bind(w);
  const out = { x: 0, z: 0 };
  w.tick = (now) => { w.__origTick(now); if (r.positionOf(${JSON.stringify(aId)}, out)) window.__rec.push([now, out.x, out.z, window.__stampMode]); };
  return 1;`);
// A walks back and forth along x for each mode, 4 legs per mode, modes alternated twice
const legs = [];
for (const mode of ['seq', 'tick', 'seq', 'tick']) {
  await B(`window.__stampMode = ${JSON.stringify(mode)}; return 1;`);
  await sleep(400);
  for (let leg = 0; leg < 4; leg++) {
    const tx = aPose.x + (leg % 2 === 0 ? 10 : 0);
    const t0 = Date.now();
    await A(`await window.__ewaWorld.walkTo(${tx}, ${aPose.z}, false, 6000); return 1;`);
    legs.push({ mode, ms: Date.now() - t0 });
  }
}
const rec = await B(`const w = window.__ewaWorld; w.tick = w.__origTick; return window.__rec;`);
writeFileSync('/private/tmp/claude-501/s/908740230349/scratchpad/prof/twoplayer.json', JSON.stringify({ rec, legs, bInfo }));
// speed per drawn frame while A walks (speed > 1 m/s on a smoothed window); off = > 25 % from the walk speed 4.2
const stats = {};
for (let k = 2; k < rec.length; k++) {
  const [t, x, z, mode] = rec[k];
  const [t1, x1, z1] = rec[k - 1];
  const dt = (t - t1) / 1000;
  if (dt <= 0) continue;
  const v = Math.hypot(x - x1, z - z1) / dt;
  // only frames well inside a walk: the 150 ms window around is moving
  const w0 = rec[Math.max(0, k - 9)], w1 = rec[Math.min(rec.length - 1, k + 9)];
  const vw = Math.hypot(w1[1] - w0[1], w1[2] - w0[2]) / ((w1[0] - w0[0]) / 1000);
  if (!(vw > 3.6 && vw < 4.8)) continue;
  const s = (stats[mode] ??= { n: 0, off: 0, zero: 0 });
  s.n++;
  if (Math.abs(v - 4.2) > 0.25 * 4.2) s.off++;
  if (v < 0.05) s.zero++;
}
for (const s of Object.values(stats)) s.offPct = +((100 * s.off) / s.n).toFixed(1);
await send('Target.closeTarget', { targetId: tb });
await send('Target.disposeBrowserContext', { browserContextId: ctx });
console.log(JSON.stringify({ bInfo, frames: rec.length, stats }, null, 1));
ws.close();
