#!/usr/bin/env node
// The game-stance check: `node src/stance.mjs <id> [<id> ...]` writes previews/<id>.stance.png with the sprite, the
// model straight from the front (the view the opponent and a creature walking at the camera show) and straight from
// above (front at the bottom). A model stands right when the face looks out of the front view with both eyes, the
// body is roughly symmetric there, and from above its body runs up and down the picture (along the scad Y axis), not
// across or on a diagonal. Fast preview renders (OpenCSG), no mesh build.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OPENSCAD = process.env.OPENSCAD ?? 'openscad';
const WORK_DIR = join(ROOT, '.cache', 'stance');
const PREVIEW_DIR = join(ROOT, '..', '..', 'previews');
const REF_DIR = join(ROOT, '.cache', 'ref');
const S = 512;

const ids = process.argv.slice(2);
if (ids.length === 0) {
  console.error('usage: node src/stance.mjs <id> [<id> ...]');
  process.exit(1);
}
mkdirSync(WORK_DIR, { recursive: true });
mkdirSync(PREVIEW_DIR, { recursive: true });

for (const id of ids) {
  const scad = join(ROOT, 'scad', `${id}.scad`);
  const tiles = [];
  const ref = join(REF_DIR, `${id}_front.png`);
  if (existsSync(ref)) tiles.push(await sharp(ref).resize(S, S).png().toBuffer());
  // Gimbal camera: rot x 80 looks at the front (-Y) from just above; rot 0 looks straight down, +Y up the picture.
  for (const [name, rx] of [['front', 80], ['top', 0]]) {
    const png = join(WORK_DIR, `${id}_${name}.png`);
    execFileSync(OPENSCAD, ['-o', png, `--imgsize=${S * 2},${S * 2}`, '--viewall', '--autocenter', '--projection=o',
      '--colorscheme=Tomorrow', `--camera=0,0,0,${rx},0,0,0`, scad], { stdio: ['ignore', 'pipe', 'pipe'] });
    tiles.push(await sharp(png).resize(S, S).flatten({ background: '#ffffff' }).png().toBuffer());
  }
  const out = join(PREVIEW_DIR, `${id}.stance.png`);
  await sharp({ create: { width: S * tiles.length, height: S, channels: 3, background: '#ffffff' } })
    .composite(tiles.map((input, i) => ({ input, left: i * S, top: 0 })))
    .png()
    .toFile(out);
  console.log(`ok ${id} -> previews/${id}.stance.png (sprite | front | top, front at the bottom)`);
}
