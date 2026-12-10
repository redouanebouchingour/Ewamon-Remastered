// node heapsum.mjs <file.heapprofile> <seconds> [topN] — allocated bytes per allocating function (self) and per stack
import { readFileSync } from 'node:fs';
const p = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const secs = Number(process.argv[3] ?? 10);
const top = Number(process.argv[4] ?? 30);
const self = new Map();
const stacks = new Map();
// samples carry size per sample node; selfSize on nodes is the sampled sum
const walk = (n, path) => {
  const f = n.callFrame;
  const k = `${f.functionName || '(anon)'} ${f.url.split('/').pop()}:${f.lineNumber + 1}`;
  const here = [...path, k];
  if (n.selfSize > 0) {
    self.set(k, (self.get(k) ?? 0) + n.selfSize);
    const sk = here.slice(-6).join(' < ');
    stacks.set(sk, (stacks.get(sk) ?? 0) + n.selfSize);
  }
  for (const c of n.children ?? []) walk(c, here);
};
walk(p.head, []);
const total = [...self.values()].reduce((a, b) => a + b, 0);
const fmt = (m, n) => [...m].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => `${(v / 1024 / secs).toFixed(1).padStart(8)} KB/s  ${k}`).join('\n');
console.log(`total ${(total / 1048576 / secs).toFixed(2)} MB/s\n--- SELF ---\n${fmt(self, top)}\n--- STACKS (leaf last 6, reversed: caller > ... > leaf) ---`);
for (const [k, v] of [...stacks].sort((a, b) => b[1] - a[1]).slice(0, top)) console.log(`${(v / 1024 / secs).toFixed(1).padStart(8)} KB/s  ${k.split(' < ').reverse().join(' < ')}`);
