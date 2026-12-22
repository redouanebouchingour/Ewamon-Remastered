// A quick look at a sculpt without building anything: node src/look.mjs <id> [--out file.png] [--views 30:10,0:5,…]
// [--ref the sprite's front and back first] [--span 46] [--centre x,y,z] [--size 640] [--unlit]. Each view is yaw:pitch (30 = the sprites' three-quarter front, 210 = the back).
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import sharp from 'sharp';
import { PKG, PREVIEW_DIR, REF_DIR } from './paths.mjs';
import { render } from './sculpt.mjs';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const id = process.argv[2];
const t0 = Date.now();
const mod = await import(pathToFileURL(join(PKG, 'sculpt', `${id}.mjs`)).href);
const mesh = mod.build();
const S = Number(arg('--size', 640));
const views = arg('--views', '30:10,0:5,210:10').split(',').map((v) => v.split(':').map(Number));
const tiles = views.map(([yaw, pitch = 10]) => render(mesh, { yaw, pitch, S, span: Number(arg('--span', 46)), centre: arg('--centre', '0,0,20').split(',').map(Number), unlit: process.argv.includes('--unlit') }));
const out = arg('--out', join(PREVIEW_DIR, `${id}.look.png`));
const refs = process.argv.includes('--ref') ? ['front', 'back'].map((k) => join(REF_DIR, `${id}_${k}.png`)).filter(existsSync) : [];
const art = await Promise.all(refs.map((f) => sharp(f).resize(S, S, { fit: 'contain', background: '#fff' }).flatten({ background: '#fff' }).toBuffer()));
const all = [...art.map((input) => ({ input })), ...tiles.map((input) => ({ input, raw: { width: S, height: S, channels: 3 } }))];
const cols = Math.min(3, all.length);
await sharp({ create: { width: S * cols, height: S * Math.ceil(all.length / cols), channels: 3, background: '#000' } })
  .composite(all.map((x, i) => ({ ...x, left: (i % cols) * S, top: Math.floor(i / cols) * S }))).png().toFile(out);
const groups = {};
for (const p of mesh.parts) { const k = p.name.replace(/[ .\d-]+(L|R)?.*$/, ''); groups[k] = (groups[k] ?? 0) + p.triangles; }
console.log(`${id}: ${mesh.triangles} triangles, ${mesh.pos.length / 3} vertices, ${mesh.buried} buried dropped, ${((Date.now() - t0) / 1000).toFixed(1)} s -> ${out}`);
console.log(JSON.stringify(groups));
