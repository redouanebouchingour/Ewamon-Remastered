// usage: node longruns.mjs <file.cpuprofile> [minMs=20] [top=14]
// finds stretches of main-thread work (non-idle samples, idle gaps < 1.5 ms bridged) longer than minMs and lists
// per stretch: self time by function, and inclusive time of the frames on the stacks (what called it)
import { readFileSync } from 'node:fs';
const [file, minMsArg, topArg] = process.argv.slice(2);
const minMs = Number(minMsArg ?? 20); const top = Number(topArg ?? 14);
const p = JSON.parse(readFileSync(file, 'utf8'));
const byId = new Map(p.nodes.map((n) => [n.id, n]));
const parent = new Map();
for (const n of p.nodes) for (const c of n.children ?? []) parent.set(c, n.id);
const label = (n) => { const f = n.callFrame; const u = (f.url || '').split('/').pop(); return `${f.functionName || '(anon)'} ${u}:${f.lineNumber + 1}`; };
const times = []; let t = p.startTime;
for (let i = 0; i < p.samples.length; i++) { t += p.timeDeltas[i]; times.push(t); }
const isIdle = (id) => { const n = byId.get(id); return n.callFrame.functionName === '(idle)'; };
const runs = []; let cur = null;
for (let i = 0; i < p.samples.length; i++) {
  if (isIdle(p.samples[i])) {
    if (cur && times[i] - cur.lastT > 1500) { runs.push(cur); cur = null; }
    continue;
  }
  if (!cur) cur = { start: times[i], lastT: times[i], idx: [] };
  cur.lastT = times[i]; cur.idx.push(i);
}
if (cur) runs.push(cur);
const t0 = p.startTime;
const long = runs.filter((r) => (r.lastT - r.start) / 1000 >= minMs);
console.log(`profile ${((times.at(-1) - t0) / 1e6).toFixed(1)} s, ${runs.length} runs, ${long.length} >= ${minMs} ms`);
for (const r of long) {
  const self = new Map(); const incl = new Map();
  for (const i of r.idx) {
    const dt = (p.timeDeltas[i + 1] ?? p.timeDeltas[i]) / 1000;
    const id = p.samples[i];
    const l = label(byId.get(id));
    self.set(l, (self.get(l) ?? 0) + dt);
    const seen = new Set();
    for (let x = id; x !== undefined; x = parent.get(x)) { const lx = label(byId.get(x)); if (seen.has(lx)) continue; seen.add(lx); incl.set(lx, (incl.get(lx) ?? 0) + dt); }
  }
  const ms = (r.lastT - r.start) / 1000;
  console.log(`\n=== run at +${((r.start - t0) / 1000).toFixed(0)} ms, ${ms.toFixed(1)} ms`);
  console.log('  self:', [...self].sort((a, b) => b[1] - a[1]).slice(0, top).map(([k, v]) => `${v.toFixed(1)} ${k}`).join('\n        '));
  console.log('  incl:', [...incl].filter(([k]) => !/^\(root\)|^\(program\)/.test(k)).sort((a, b) => b[1] - a[1]).slice(0, top + 10).map(([k, v]) => `${v.toFixed(1)} ${k}`).join('\n        '));
}
