// standalone: node gctrace.mjs [seconds] — traces V8 GC on the page's main thread while walking + opening menus
import { writeFileSync } from 'node:fs';
const SECS = Number(process.argv[2] ?? '70');
const targets = await (await fetch('http://127.0.0.1:9446/json')).json();
const page = targets.find((t) => t.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r));
let id = 0;
const pend = new Map();
const trace = [];
let done = null;
ws.addEventListener('message', (m) => {
  const d = JSON.parse(m.data);
  if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); return; }
  if (d.method === 'Tracing.dataCollected') trace.push(...d.params.value);
  if (d.method === 'Tracing.tracingComplete') done?.();
});
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expr) => (await send('Runtime.evaluate', { expression: `(async () => { ${expr} })()`, awaitPromise: true, returnByValue: true })).result?.result?.value;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const key = async (k, code) => { for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key: k, code: code ?? (k.length === 1 ? `Key${k.toUpperCase()}` : k), text: type === 'keyDown' && k.length === 1 ? k : undefined }); };

await send('Tracing.start', { traceConfig: { includedCategories: ['v8', 'devtools.timeline', 'disabled-by-default-v8.gc'] }, transferMode: 'ReportEvents' });
const start = await ev(`return window.__ewaWorld.debug().pose;`);
const pts = [[8, 0], [8, 8], [0, 8], [-8, 8], [-8, 0], [0, 0]];
const t0 = Date.now();
let i = 0;
let menus = 0;
while (Date.now() - t0 < SECS * 1000) {
  if (i % 6 === 5) for (const k of ['p', 'b', 'j', 'm']) { await key(k); await sleep(800); await key('Escape'); await sleep(500); menus++; }
  const b = await ev(`const d = window.__ewaWorld.debug(); return d.battle ? d.battle.phase : null;`);
  if (b !== null && b !== undefined) { if (b === 'ended') await ev(`window.__ewaWorld.battle.dismissResult(); return 1;`); else if (b === 'selecting') { await key('1'); await sleep(200); await key('1'); } await sleep(1000); continue; }
  const [dx, dz] = pts[i++ % pts.length];
  await ev(`await window.__ewaWorld.walkTo(${start.x + dx}, ${start.z + dz}, true, 5000); return 1;`);
}
const complete = new Promise((r) => (done = r));
await send('Tracing.end');
await complete;
ws.close();
// main thread of the renderer: the thread with the most RunTask / FireAnimationFrame
const frames = trace.filter((e) => e.name === 'FireAnimationFrame');
const tid = frames.length ? frames[0].tid : null;
const gc = trace.filter((e) => e.tid === tid && e.ph === 'X' && /^(MinorGC|MajorGC|V8\.GC_MARK_COMPACTOR|V8\.GC_SCAVENGER|V8\.GC_MC_|V8\.GCScavenger|V8\.GCFinalizeMC|V8\.GCCompactor|V8\.GC_MINOR_MARK|BlinkGC)/.test(e.name));
const byName = new Map();
for (const e of gc) { const a = byName.get(e.name) ?? []; a.push(e.dur / 1000); byName.set(e.name, a); }
const out = { secs: SECS, menus, walks: i, events: trace.length, gc: [...byName].map(([n, a]) => { a.sort((x, y) => x - y); return { name: n, n: a.length, totalMs: +a.reduce((s, v) => s + v, 0).toFixed(1), p50: +a[Math.floor(a.length / 2)].toFixed(2), max: +a[a.length - 1].toFixed(2) }; }).sort((x, y) => y.totalMs - x.totalMs) };
// long GC pauses with their time
out.longest = gc.filter((e) => e.dur > 8000).map((e) => [e.name, +(e.dur / 1000).toFixed(1), Math.round((e.ts - gc[0].ts) / 1000)]).sort((a, b) => b[1] - a[1]).slice(0, 15);
writeFileSync('/private/tmp/claude-501/s/908740230349/scratchpad/prof/gctrace.json', JSON.stringify(trace));
console.log(JSON.stringify(out, null, 1));
