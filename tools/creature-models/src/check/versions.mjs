// A sheet of trainers and their versions (sculpt/trainers/_versions.mjs), drawn in software: node src/check/versions.mjs <out.png> <id …> [--size 420]
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import sharp from 'sharp';
import { VERSIONS, rampsOf } from '../../sculpt/trainers/_versions.mjs';
import { PKG } from '../paths.mjs';
import { render } from '../sculpt.mjs';

const [out, ...rest] = process.argv.slice(2); const i = rest.indexOf('--size'); const S = i >= 0 ? Number(rest.splice(i, 2)[1]) : 420;
const tiles = []; const cols = 1 + Math.max(...rest.map((id) => VERSIONS[id]?.length ?? 0));
for (const [row, id] of rest.entries()) {
  const mod = await import(pathToFileURL(join(PKG, 'sculpt/trainers', `${id}.mjs`)).href);
  for (let n = 0; n <= (VERSIONS[id]?.length ?? 0); n++) {
    const mesh = mod.make(n === 0 ? {} : { ramps: rampsOf(`${id}-v${n}`, mod) });
    tiles.push({ input: render(mesh, { yaw: 25, pitch: 14, S, span: 48, centre: [0, 0, 22] }), raw: { width: S, height: S, channels: 3 }, left: n * S, top: row * S });
  }
}
await sharp({ create: { width: S * cols, height: S * rest.length, channels: 3, background: '#222' } }).composite(tiles).png().toFile(out);
