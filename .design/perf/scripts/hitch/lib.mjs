// shared helpers for the hitch scenarios (port 5175 / hitchbot)
import { writeFileSync } from 'node:fs';
export const BASE = process.env.HITCH_BASE ?? 'http://localhost:5175';
export const OUT = process.env.HITCH_OUT ?? '/private/tmp/claude-501/s/908740230349/scratchpad/hitch/runs';

export async function login({ ev, sleep, nav }, user = 'hitchbot', pw = 'hitchbot-pass-1') {
  await nav(`${BASE}/`);
  await sleep(1500);
  const r = await ev(`
    const res = await fetch('/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: '${user}', password: '${pw}' }) });
    const j = await res.json();
    if (j.refresh) localStorage.setItem('ewa.refresh.v1', j.refresh); localStorage.setItem('ewa.disclaimer.v1', new Date().toISOString());
    return { status: res.status };
  `);
  await nav(`${BASE}/play?dev=1`);
  const t0 = Date.now();
  let d = null;
  while (Date.now() - t0 < 180000) {
    await sleep(1000);
    d = await ev(`const w = window.__ewaWorld; if (!w) return null; const d = w.debug(); return { ff: d.firstFrame, zone: d.zone, pose: d.pose };`);
    if (d && d.ff) break;
  }
  return { login: r, firstFrameAfterS: (Date.now() - t0) / 1000, d };
}

/** installs the in-page recorder: rAF intervals, tick cpu, pipeline / program / node-build creations, LoAF entries, marks */
export async function install({ ev }) {
  return ev(`
    const w = window.__ewaWorld;
    const r = w.renderer.renderer;
    const be = r.backend;
    const H = window.__hitch = { marks: [], frames: [], pipes: [], builds: [], loaf: [], ticks: [] };
    H.mark = (l) => H.marks.push([performance.now(), l]);
    window.HITCH_MARK = function HITCH_MARK() { const t = performance.now(); while (performance.now() - t < 4) {} return t; };
    const nm = (ro) => (ro.object.name || ro.object.type) + ' | ' + (ro.material.name || ro.material.type);
    if (!be.__origCRP) { be.__origCRP = be.createRenderPipeline.bind(be); be.__origCP = be.createProgram.bind(be); be.__origCCP = be.createComputePipeline.bind(be); }
    be.createRenderPipeline = (ro, promises) => { const t = performance.now(); const res = be.__origCRP(ro, promises); H.pipes.push(['pipe', t, performance.now() - t, nm(ro), promises ? 'async' : 'sync']); return res; };
    be.createProgram = (p) => { const t = performance.now(); const res = be.__origCP(p); H.pipes.push(['prog', t, performance.now() - t, p.stage + ' ' + (p.name || '')]); return res; };
    be.createComputePipeline = (cp, b, promises) => { const t = performance.now(); const res = be.__origCCP(cp, b, promises); H.pipes.push(['compute', t, performance.now() - t, cp.name || '', promises ? 'async' : 'sync']); return res; };
    const nodes = r._nodes;
    if (!nodes.__origGFR) nodes.__origGFR = nodes.getForRender;
    nodes.getForRender = function (ro, useAsync) {
      const had = this.get(ro).nodeBuilderState !== undefined;
      const t = performance.now();
      const res = nodes.__origGFR.call(this, ro, useAsync);
      if (!useAsync && !had) { const d = performance.now() - t; if (d > 0.3) H.builds.push([t, d, nm(ro)]); }
      return res;
    };
    if (!w.__origTick) w.__origTick = w.tick.bind(w);
    w.tick = (now) => { const t = performance.now(); w.__origTick(now); H.ticks.push([t, performance.now() - t]); };
    let last = -1;
    const loop = (t) => { if (last >= 0) H.frames.push([last, t - last]); last = t; if (!H.stop) requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
    try {
      new PerformanceObserver((l) => { for (const e of l.getEntries()) H.loaf.push({ t: e.startTime, d: e.duration, block: e.blockingDuration, render: e.renderStart ? e.renderStart - e.startTime : null, style: e.styleAndLayoutStart ? e.styleAndLayoutStart - e.startTime : null, scripts: e.scripts.map((s) => [Math.round(s.startTime - e.startTime), Math.round(s.duration), s.invoker, s.sourceFunctionName, (s.sourceURL || '').split('/').pop(), s.sourceCharPosition, Math.round(s.forcedStyleAndLayoutDuration)]) }); }).observe({ type: 'long-animation-frame' });
    } catch (e) { H.loafErr = String(e); }
    return { programs: w.lastSecond?.programs ?? null };
  `);
}

export const syncMark = ({ ev }) => ev(`window.__hitch.sync = window.HITCH_MARK(); return 1;`);
export const mark = ({ ev }, label) => ev(`window.__hitch.mark(${JSON.stringify(label)}); return 1;`);

export async function collect({ ev }, name) {
  const data = await ev(`const H = window.__hitch; return { sync: H.sync ?? null, marks: H.marks, frames: H.frames, pipes: H.pipes, builds: H.builds, loaf: H.loaf, ticks: H.ticks, loafErr: H.loafErr ?? null, programs: window.__ewaWorld.lastSecond?.programs ?? null };`);
  writeFileSync(`${OUT}/${name}.json`, JSON.stringify(data));
  return summarize(data);
}

/** per mark segment: worst frame, frames > 25 ms, sync pipelines, programs, node builds */
export function summarize(data) {
  const marks = data.marks.length ? data.marks : [[0, 'all']];
  const out = [];
  for (let i = 0; i < marks.length; i++) {
    const [t0, label] = marks[i];
    const t1 = i + 1 < marks.length ? marks[i + 1][0] : Infinity;
    const fr = data.frames.filter((f) => f[0] >= t0 && f[0] < t1);
    const long = fr.filter((f) => f[1] > 25);
    const worst = fr.reduce((m, f) => Math.max(m, f[1]), 0);
    const pipes = data.pipes.filter((p) => p[1] >= t0 && p[1] < t1);
    const sync = pipes.filter((p) => p[0] === 'pipe' && p[4] === 'sync');
    const progs = pipes.filter((p) => p[0] === 'prog');
    const builds = data.builds.filter((b) => b[0] >= t0 && b[0] < t1);
    out.push({ seg: label, n: fr.length, worst: +worst.toFixed(1), over25: long.length, longs: long.map((f) => Math.round(f[1])).slice(0, 12), syncPipes: sync.length, progs: progs.length, builds: builds.length, buildMs: +builds.reduce((s, b) => s + b[1], 0).toFixed(1) });
  }
  return out;
}

/** route change through the DOM: a link in the bar, else open More first */
export async function go({ ev, sleep }, path) {
  return ev(`
    const find = () => document.querySelector('a[href="${path}"]');
    let a = find();
    if (!a) { const more = [...document.querySelectorAll('button')].find((b) => /more/i.test(b.textContent || '') || /more/i.test(b.getAttribute('aria-label') || '')); if (more) { more.click(); await new Promise((r) => setTimeout(r, 120)); } a = find(); }
    if (!a) return 'no link ' + ${JSON.stringify(path)};
    a.click();
    return 'ok';
  `);
}

export async function waitFor({ ev, sleep }, cond, timeoutMs = 20000, every = 100) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    const v = await ev(`return (${cond});`);
    if (v) return v;
    await sleep(every);
  }
  return null;
}

/** walk to (x, z) in hops, sidestepping when stuck; false when it gave up */
export async function stroll({ ev, sleep }, x, z, maxMs = 30000, run = true) {
  const t0 = Date.now();
  let side = 1;
  while (Date.now() - t0 < maxMs) {
    const p0 = await ev(`return window.__ewaWorld.debug().pose;`);
    if (!p0) return false;
    const d = Math.hypot(x - p0.x, z - p0.z);
    if (d < 0.8) return true;
    const ok = await ev(`return await window.__ewaWorld.walkTo(${x}, ${z}, ${run}, 1500);`);
    if (ok === true) return true;
    const p1 = await ev(`const d = window.__ewaWorld.debug(); return d.battle ? null : d.pose;`);
    if (!p1) return 'battle';
    if (Math.hypot(p1.x - p0.x, p1.z - p0.z) < 0.6) {
      // stuck: step sideways (perpendicular to the heading) and retry
      const hx = (x - p1.x) / d, hz = (z - p1.z) / d;
      const sx = p1.x - hz * 3 * side - hx * 1.5, sz = p1.z + hx * 3 * side - hz * 1.5;
      side = -side;
      await ev(`return await window.__ewaWorld.walkTo(${sx}, ${sz}, false, 1500);`);
    }
  }
  return false;
}

const TRACE_CATS = (process.env.TRACE_CATS ?? 'devtools.timeline,disabled-by-default-devtools.timeline.frame,gpu,viz,cc,loading,toplevel,gpu.dawn,webgpu').split(',');
export async function startTrace({ send }, cats = TRACE_CATS) {
  return send('Tracing.start', { transferMode: 'ReturnAsStream', traceConfig: { includedCategories: cats, recordMode: 'recordAsMuchAsPossible' } });
}
export async function stopTrace({ send, on }, file) {
  const done = new Promise((r) => on('Tracing.tracingComplete', r));
  await send('Tracing.end');
  const p = await done;
  const parts = [];
  for (;;) {
    const r = await send('IO.read', { handle: p.stream, size: 256 << 10 });
    parts.push(r.result.base64Encoded ? Buffer.from(r.result.data, 'base64').toString() : r.result.data);
    if (r.result.eof) break;
  }
  await send('IO.close', { handle: p.stream });
  writeFileSync(file, parts.join(''));
  return parts.reduce((s, x) => s + x.length, 0);
}

/** from Forgewall back east into Siege Road (the scenarios start in siege_route) */
/** a battle in progress (a login in tall grass): run (or forfeit) until it is over, then back to the world */
export async function escapeBattle(c) {
  const { ev, key, sleep } = c;
  for (let k = 0; k < 40; k++) {
    const d = await ev(`return window.__ewaWorld.debug().battle;`);
    if (d === null) return k;
    if (d.phase === 'selecting') { await key('Escape'); await sleep(150); await key('5'); await sleep(250); await key('5'); }
    if (d.phase === 'replacement') await key('1');
    if (d.phase === 'ended') await ev(`const b = [...document.querySelectorAll('button')].find((x) => /continue|close|done|leave|back to/i.test(x.textContent || '')); if (b) b.click(); return 1;`);
    await sleep(1000);
  }
  return -1;
}

export async function toSiege(c) {
  const { ev } = c;
  await escapeBattle(c);
  let z = await ev(`return window.__ewaWorld.debug().zone;`);
  if (z === 'siege_route') { await stroll(c, -66, 4, 20000); await escapeBattle(c); await stroll(c, -64, 4, 20000); return z; }
  if (z !== 'forgewall') return z;
  for (const [x, zz] of [[-30, 0], [-12, 0], [14, 0], [44, 0]]) await stroll(c, x, zz, 15000);
  const t1 = Date.now();
  while (Date.now() - t1 < 30000) {
    z = await ev(`return window.__ewaWorld.debug().zone;`);
    if (z === 'siege_route') break;
    await ev(`return await window.__ewaWorld.walkTo(140, 0, true, 1500);`);
  }
  await c.sleep(4000);
  return z;
}
