/**
 * Takes the image generator's watermark sparkle (src/cornerMark.ts) out of the still creature sources.
 *
 *   pnpm --filter @ewa/sprite-pipeline clean-marks [--src DIR] [--backup DIR] [--dry]
 *
 * `--src` holds `front/` and `back/` (default `assets-src/creatures`). A sparkle standing alone in a bottom corner is
 * erased to transparent; the two that were blended over the art (`OVER_ART`) are taken back off it. Run it after
 * `import-legacy`, which puts the marked originals back, and on new art when a build reports `cornermark`. A second
 * run changes nothing.
 *
 * The original moves to `--backup` (default `marked/` beside them) and the cleaned picture is written as a new
 * file: many sources are hard links shared with other checkouts, so nothing here may write into the old file.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { REPO_ROOT } from '../src/cli.js';
import type { Star } from '../src/cornerMark.js';
import { eraseCornerMarks, liftBlendedStar } from '../src/cornerMark.js';
import { decodeToRgba, pageCount } from '../src/encode.js';

const OVER_ART: Record<string, { star: Star; band: number; cells?: number }> = {
  'back/blizzraak(back).png': { star: { cx: 1935, cy: 1936.5, size: 97 }, band: 4, cells: 135 },
  'back/chrysotox(back).png': { star: { cx: 518.25, cy: 518.25, size: 34 }, band: 2 },
};

function option(name: string, fallback: string): string {
  const i = process.argv.indexOf(name);
  return i >= 0 && process.argv[i + 1] !== undefined ? path.resolve(process.argv[i + 1]!) : fallback;
}

const src = option('--src', path.join(REPO_ROOT, 'assets-src', 'creatures'));
const backup = option('--backup', path.join(src, 'marked'));
const dry = process.argv.includes('--dry');
let cleaned = 0;

async function clean(rel: string): Promise<void> {
  const file = path.join(src, rel);
  const bytes = new Uint8Array(readFileSync(file));
  if ((await pageCount(bytes)) > 1) return; // the animated sources come from video, which carries no sparkle
  const img = await decodeToRgba(bytes, 0);
  const did = eraseCornerMarks(img).map((m) => `erased ${m.corner} (${m.pixels.length} px)`);
  const over = OVER_ART[rel];
  if (over && liftBlendedStar(img, over.star, over.band, over.cells)) did.push('lifted off the art');
  if (did.length === 0) return;
  cleaned++;
  console.log(`${rel}: ${did.join(', ')}`);
  if (dry) return;
  if (path.extname(rel).toLowerCase() !== '.png') throw new Error(`${rel}: only PNG sources are rewritten`);
  const png = await sharp(Buffer.from(img.data), { raw: { width: img.width, height: img.height, channels: 4 } }).png({ compressionLevel: 9, palette: false }).toBuffer();
  let kept = path.join(backup, rel);
  for (let n = 2; existsSync(kept); n++) kept = path.join(backup, `${rel}.${n}`);
  mkdirSync(path.dirname(kept), { recursive: true });
  renameSync(file, kept);
  writeFileSync(file, png, { flag: 'wx' });
}

const queue = ['front', 'back'].flatMap((side) => (existsSync(path.join(src, side)) ? readdirSync(path.join(src, side)).map((f) => `${side}/${f}`) : [])).filter((f) => /\.(png|webp|gif)$/i.test(f)).sort();
await Promise.all(
  Array.from({ length: 6 }, async () => {
    for (let rel = queue.shift(); rel !== undefined; rel = queue.shift()) await clean(rel);
  }),
);
console.log(`${cleaned} sources ${dry ? 'carry a mark' : `cleaned, originals in ${backup}`}`);
