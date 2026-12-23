// Builds and rigs trainers side by side: node src/trainers-all.mjs [--jobs 6] [id … | --versions | --all]
// (each one is `node src/build.mjs --trainers --no-preview <id>`; people.mjs then packs them for the game)
import { spawn } from 'node:child_process';
import { CAST } from '../sculpt/trainers/cast.mjs';
import { VERSION_IDS } from '../sculpt/trainers/_versions.mjs';

const args = process.argv.slice(2); const j = args.indexOf('--jobs'); const jobs = j >= 0 ? Number(args.splice(j, 2)[1]) : 6;
const ids = args.includes('--all') ? CAST : args.includes('--versions') ? VERSION_IDS : args; const left = [...ids]; let bad = 0;
const one = (id) => new Promise((done) => { let out = ''; const p = spawn(process.execPath, ['src/build.mjs', '--trainers', '--no-preview', id], { cwd: new URL('..', import.meta.url) }); p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { out += d; });
  p.on('close', (code) => { const l = out.split('\n').filter((x) => /^(rig|FAIL|ok)/.test(x) || /rror/.test(x)); const ok = code === 0 && l.some((x) => x.startsWith('rig ')); if (!ok) bad++; console.log(ok ? l.find((x) => x.startsWith('ok')) : `BAD ${id}: ${l.join(' | ')}`); done(); }); });
await Promise.all(Array.from({ length: jobs }, async () => { while (left.length > 0) await one(left.shift()); }));
console.log(`${ids.length - bad} of ${ids.length} built`); if (bad > 0) process.exit(1);
