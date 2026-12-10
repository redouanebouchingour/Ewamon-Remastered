// node analyze.mjs <file.cpuprofile> [topN] — self and total time per function
import { readFileSync } from 'node:fs';
const p = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const top = Number(process.argv[3] ?? 40);
const byId = new Map(p.nodes.map((n) => [n.id, n]));
const parent = new Map();
for (const n of p.nodes) for (const c of n.children ?? []) parent.set(c, n.id);
const counts = new Map();
for (const s of p.samples) counts.set(s, (counts.get(s) ?? 0) + 1);
const dt = (p.endTime - p.startTime) / p.samples.length / 1000; // ms per sample
const key = (n) => { const f = n.callFrame; const u = f.url.split('/').pop(); return `${f.functionName || '(anon)'} ${u}:${f.lineNumber + 1}`; };
const self = new Map(), total = new Map();
let all = 0;
for (const [id, c] of counts) {
  const n = byId.get(id);
  all += c;
  self.set(key(n), (self.get(key(n)) ?? 0) + c);
  const seen = new Set();
  let cur = id;
  while (cur !== undefined) { const k = key(byId.get(cur)); if (!seen.has(k)) { seen.add(k); total.set(k, (total.get(k) ?? 0) + c); } cur = parent.get(cur); }
}
const secs = all * dt / 1000;
const fmt = (m) => [...m].sort((a, b) => b[1] - a[1]).slice(0, top).map(([k, c]) => `${(c * dt / secs).toFixed(2).padStart(7)} ms/s  ${k}`).join('\n');
console.log(`profile ${secs.toFixed(1)} s, ${p.samples.length} samples\n--- SELF ---\n${fmt(self)}\n--- TOTAL ---\n${fmt(total)}`);
