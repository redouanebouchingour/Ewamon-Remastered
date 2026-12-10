// usage: PROF_OUT=<file prefix> PROF_CAP=<frameCap> node scripts/cdp.mjs capture.mjs
// assumes the page is already in the world (login.mjs). Records: idle 6 s, walking loop 12 s (CPU profile), stats.
import { writeFileSync } from 'node:fs';
const OUT = process.env.PROF_OUT ?? '/private/tmp/claude-501/s/908740230349/scratchpad/prof/run';
const CAP = process.env.PROF_CAP ?? '';

export default async ({ ev, sleep, send }) => {
  await ev(`
    const w = window.__ewaWorld;
    ${CAP !== '' ? `const s = (await import('/src/state/settings.ts').catch(() => null));` : ''}
    const rec = window.__prof = { phase: 'idle', frames: [], longtasks: [] };
    if (!w.__origTick) w.__origTick = w.tick.bind(w);
    let last = -1;
    w.tick = (now) => {
      const t = performance.now();
      w.__origTick(now);
      const cpu = performance.now() - t;
      rec.frames.push([rec.phase, last < 0 ? 0 : now - last, cpu, performance.memory ? performance.memory.usedJSHeapSize : 0]);
      last = now;
    };
    try { new PerformanceObserver((l) => { for (const e of l.getEntries()) rec.longtasks.push([rec.phase, Math.round(e.startTime), Math.round(e.duration)]); }).observe({ type: 'longtask' }); } catch {}
    return true;
  `);
  await sleep(6000);
  const start = await ev(`const d = window.__ewaWorld.debug(); return d.pose;`);
  await send('Profiler.enable');
  await send('Profiler.setSamplingInterval', { interval: 250 });
  await ev(`window.__prof.phase = 'walk'; return 1;`);
  await send('Profiler.start');
  // a walking loop around the start point
  const pts = [[8, 0], [8, 8], [0, 8], [-8, 8], [-8, 0], [0, 0]];
  const t0 = Date.now();
  let i = 0;
  while (Date.now() - t0 < 12000) {
    const [dx, dz] = pts[i++ % pts.length];
    await ev(`await window.__ewaWorld.walkTo(${start.x + dx}, ${start.z + dz}, true, 4000); return 1;`);
  }
  const prof = await send('Profiler.stop');
  await ev(`window.__prof.phase = 'done'; return 1;`);
  writeFileSync(`${OUT}.cpuprofile`, JSON.stringify(prof.result.profile));
  const data = await ev(`const r = window.__prof; return { frames: r.frames, longtasks: r.longtasks, ls: window.__ewaWorld.lastSecond, dbg: (() => { const d = window.__ewaWorld.debug(); return { zone: d.zone, remotes: d.remotes, spawns: d.spawns, rubberBands: d.rubberBands }; })() };`);
  writeFileSync(`${OUT}.json`, JSON.stringify(data));
  const summarize = (ph) => {
    const f = data.frames.filter((x) => x[0] === ph && x[1] > 0);
    const iv = f.map((x) => x[1]).sort((a, b) => a - b);
    const cpu = f.map((x) => x[2]).sort((a, b) => a - b);
    const q = (a, p) => a.length ? +a[Math.min(a.length - 1, Math.floor(a.length * p))].toFixed(2) : null;
    let heapDrops = 0, alloc = 0;
    for (let k = 1; k < f.length; k++) { const d = f[k][3] - f[k - 1][3]; if (d < 0) heapDrops++; else alloc += d; }
    const secs = iv.reduce((s, v) => s + v, 0) / 1000;
    return { n: f.length, fps: +(f.length / secs).toFixed(1), interval: { p50: q(iv, 0.5), p95: q(iv, 0.95), p99: q(iv, 0.99), max: q(iv, 1) }, over20: iv.filter((v) => v > 20).length, over33: iv.filter((v) => v > 33.4).length, cpu: { p50: q(cpu, 0.5), p95: q(cpu, 0.95), p99: q(cpu, 0.99), max: q(cpu, 1) }, allocMBps: +(alloc / 1048576 / secs).toFixed(2), heapDrops };
  };
  return { idle: summarize('idle'), walk: summarize('walk'), longtasks: data.longtasks.length, ls: data.ls, dbg: data.dbg };
};
