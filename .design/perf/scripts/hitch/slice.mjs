// usage: node slice.mjs <runs/tag> [minMs=25] [top=10]: per long frame, the CPU profile samples inside it
import { readFileSync } from 'node:fs';
const [base, minArg, topArg] = process.argv.slice(2);
const min = Number(minArg ?? 25); const top = Number(topArg ?? 10);
const d = JSON.parse(readFileSync(`${base}.json`, 'utf8'));
const p = JSON.parse(readFileSync(`${base}.cpuprofile`, 'utf8'));
const byId = new Map(p.nodes.map((n) => [n.id, n]));
const parent = new Map();
for (const n of p.nodes) for (const c of n.children ?? []) parent.set(c, n.id);
const label = (n) => { const f = n.callFrame; const u = (f.url || '').split('/').pop(); return `${f.functionName || '(anon)'} ${u}:${f.lineNumber + 1}`; };
const times = []; let t = p.startTime;
for (let i = 0; i < p.samples.length; i++) { t += p.timeDeltas[i]; times.push(t / 1000); }
// offset from the HITCH_MARK busy loop
let off = null;
for (let i = 0; i < p.samples.length && off === null; i++) {
  for (let x = p.samples[i]; x !== undefined; x = parent.get(x)) if (byId.get(x).callFrame.functionName === 'HITCH_MARK') { off = times[i] - d.sync; break; }
}
if (off === null) { console.log('no HITCH_MARK in profile'); process.exit(1); }
const segOf = (tt) => { let l = '?'; for (const [mt, ml] of d.marks) if (mt <= tt) l = ml; return l; };
for (const [ft, dt] of d.frames) {
  if (dt <= min) continue;
  // the frame interval [ft, ft+dt] in page ms → profile ms
  const a = ft + off, b = ft + dt + off;
  const self = new Map(); const incl = new Map(); let busy = 0; let idle = 0;
  for (let i = 0; i < p.samples.length; i++) {
    if (times[i] < a || times[i] > b) continue;
    const id = p.samples[i];
    const dtS = (p.timeDeltas[i + 1] ?? 1000) / 1000;
    const n = byId.get(id);
    if (n.callFrame.functionName === '(idle)') { idle += dtS; continue; }
    busy += dtS;
    const l = label(n);
    self.set(l, (self.get(l) ?? 0) + dtS);
    const seen = new Set();
    for (let x = id; x !== undefined; x = parent.get(x)) { const lx = label(byId.get(x)); if (seen.has(lx)) continue; seen.add(lx); incl.set(lx, (incl.get(lx) ?? 0) + dtS); }
  }
  console.log(`\n@${Math.round(ft)} +${dt.toFixed(1)} [${segOf(ft)}] busy ${busy.toFixed(1)} idle ${idle.toFixed(1)}`);
  console.log('  self: ' + [...self].sort((x, y) => y[1] - x[1]).slice(0, top).map(([k, v]) => `${v.toFixed(1)} ${k}`).join(' | '));
  console.log('  incl: ' + [...incl].filter(([k]) => !/^\(root\)|^\(program\)/.test(k)).sort((x, y) => y[1] - x[1]).slice(0, top * 2).map(([k, v]) => `${v.toFixed(1)} ${k}`).join(' | '));
}
