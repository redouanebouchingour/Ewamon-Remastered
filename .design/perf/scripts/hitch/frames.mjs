// usage: node frames.mjs <runs/tag.json> [minMs=25]: every long frame with what happened inside it
import { readFileSync } from 'node:fs';
const [file, minArg] = process.argv.slice(2);
const min = Number(minArg ?? 25);
const d = JSON.parse(readFileSync(file, 'utf8'));
const segOf = (t) => { let l = '?'; for (const [mt, ml] of d.marks) if (mt <= t) l = ml; return l; };
for (const [t, dt] of d.frames) {
  if (dt <= min) continue;
  const a = t - 1, b = t + dt + 1;
  const pipes = d.pipes.filter((p) => p[1] >= a && p[1] <= b);
  const builds = d.builds.filter((x) => x[0] >= a && x[0] <= b);
  const ticks = d.ticks.filter((x) => x[0] >= a && x[0] <= b);
  const loaf = d.loaf.filter((x) => x.t + x.d >= a && x.t <= b);
  console.log(`\n@${Math.round(t)} +${dt.toFixed(1)} ms  [${segOf(t)}]  ticks ${ticks.map((x) => x[1].toFixed(1)).join(',')}`);
  if (pipes.length) console.log('  pipes:', pipes.map((p) => `${p[0]}${p[4] ? '/' + p[4] : ''} ${p[2].toFixed(1)} ${p[3]}`).join('\n         '));
  if (builds.length) console.log('  builds:', builds.map((x) => `${x[1].toFixed(1)} ${x[2]}`).join('\n          '));
  for (const l of loaf) console.log(`  loaf d=${Math.round(l.d)} block=${Math.round(l.block)} render@${l.render && Math.round(l.render)} style@${l.style && Math.round(l.style)}\n    ` + l.scripts.filter((s) => s[1] >= 2).map((s) => `${s[1]}ms ${s[2]} ${s[3]} ${s[4]}:${s[5]} fsl=${s[6]}`).join('\n    '));
}
