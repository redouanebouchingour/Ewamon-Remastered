// usage: node tracesum.mjs <trace.json> [minMs=8]: long top-level events per thread (pid/tid names), the GPU process first
import { readFileSync } from 'node:fs';
const [file, minArg] = process.argv.slice(2);
const min = Number(minArg ?? 8) * 1000;
const raw = readFileSync(file, 'utf8');
const j = JSON.parse(raw);
const ev = Array.isArray(j) ? j : j.traceEvents;
const tname = new Map(); const pname = new Map();
for (const e of ev) { if (e.ph === 'M' && e.name === 'thread_name') tname.set(`${e.pid}:${e.tid}`, e.args.name); if (e.ph === 'M' && e.name === 'process_name') pname.set(e.pid, e.args.name); }
const byThread = new Map();
for (const e of ev) {
  if (e.ph !== 'X' || (e.dur ?? 0) < min) continue;
  const k = `${pname.get(e.pid) ?? e.pid} / ${tname.get(`${e.pid}:${e.tid}`) ?? e.tid}`;
  if (!byThread.has(k)) byThread.set(k, []);
  byThread.get(k).push(e);
}

for (const [k, list] of byThread) {
  const names = new Map();
  for (const e of list) { const n = e.name; const x = names.get(n) ?? [0, 0, 0]; x[0]++; x[1] += e.dur; x[2] = Math.max(x[2], e.dur); names.set(n, x); }
  console.log(`\n## ${k}: ${list.length} events >= ${min / 1000} ms`);
  for (const [n, [c, s, m]] of [...names].sort((a, b) => b[1][1] - a[1][1]).slice(0, 12)) console.log(`  ${c}x ${(s / 1000).toFixed(0)} ms (max ${(m / 1000).toFixed(0)}) ${n}`);
}
