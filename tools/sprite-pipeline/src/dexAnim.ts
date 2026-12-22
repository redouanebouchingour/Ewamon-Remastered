/**
 * Animated dex thumbnails (client `CreatureSprite animated`): every page of a species' multiframe front source
 * (`assets-src/creatures/front`, GIF / animated WebP) under one transform (`anim.ts` `alignedPages`), cropped to the
 * union of the pages' alpha (one framing for every page, so the creature never jumps), lanczos3 to `DEX_ANIM_SIZE` px on
 * the longest edge and written as one looping lossy animated WebP per species to
 * `packages/client/public/dex-anim/<id>.webp`, next to `index.json`: the sorted ids that have a file there, which is how
 * the client knows them.
 *
 *   pnpm --filter @ewa/sprite-pipeline dex-anim            (every species with a multiframe front)
 *   pnpm --filter @ewa/sprite-pipeline dex-anim zenryu
 *   pnpm --filter @ewa/sprite-pipeline dex-anim zenryu --out DIR
 *
 * It reads the gitignored art sources, `frame-select.json` and `alpha-overrides.json`. Run it after a multiframe front
 * source is added or changed. The files live outside `creatures/` because a build rewrites that tree and its bytes count
 * against the creature ceiling; they count against the `total public/` line only.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { alphaBbox } from './alpha.js';
import type { AlignedPagesOptions } from './anim.js';
import { alignedPages, unionBbox } from './anim.js';
import { DEFAULT_PATHS, REPO_ROOT } from './cli.js';
import { pageCount } from './encode.js';
import { loadLegacyData } from './legacy.js';
import type { AlphaOverrides, FrameSelect } from './pipeline.js';
import { resolveAlphaOverride } from './pipeline.js';
import { resolveSources } from './sources.js';
import { bboxHeight, bboxWidth, compareStrings } from './types.js';

/** the longest edge (px): the dex entry's hero box (client `CreatureSprite` size xxl) */
export const DEX_ANIM_SIZE = 176;
export const DEX_ANIM_INDEX = 'index.json';

export async function buildDexAnim(id: string, source: Uint8Array, opts: AlignedPagesOptions, outDir: string): Promise<{ file: string; pages: number; bytes: number }> {
  const { pages, delays } = await alignedPages(source, opts);
  const crop = unionBbox(pages.map((p) => alphaBbox(p)));
  if (crop === null) throw new Error('every page is empty');
  const w = bboxWidth(crop);
  const h = bboxHeight(crop);
  const scale = DEX_ANIM_SIZE / Math.max(w, h);
  const tw = Math.max(1, Math.round(w * scale));
  const th = Math.max(1, Math.round(h * scale));
  const resized: Buffer[] = [];
  for (const p of pages) {
    resized.push(
      await sharp(p.data, { raw: { width: p.width, height: p.height, channels: 4 } })
        .extract({ left: crop.x0, top: crop.y0, width: w, height: h })
        .resize(tw, th, { kernel: 'lanczos3', fit: 'fill' })
        .raw()
        .toBuffer(),
    );
  }
  mkdirSync(outDir, { recursive: true });
  const file = path.join(outDir, `${id}.webp`);
  await sharp(Buffer.concat(resized), { raw: { width: tw, height: th * pages.length, channels: 4, pageHeight: th } })
    .webp({ quality: 80, alphaQuality: 90, effort: 6, loop: 0, delay: delays })
    .toFile(file);
  return { file, pages: pages.length, bytes: statSync(file).size };
}

/** Writes `<dir>/index.json`: the ids of the `<id>.webp` files in `dir`, sorted. */
export function writeDexAnimIndex(dir: string): string[] {
  const ids = readdirSync(dir)
    .filter((f) => f.endsWith('.webp'))
    .map((f) => f.slice(0, -'.webp'.length))
    .sort(compareStrings);
  writeFileSync(path.join(dir, DEX_ANIM_INDEX), `${JSON.stringify(ids, null, 2)}\n`);
  return ids;
}

function readJson<T>(file: string): T {
  return JSON.parse(readFileSync(file, 'utf8')) as T;
}

async function main(): Promise<void> {
  const argv = process.argv.slice(2);
  let outDir = path.join(REPO_ROOT, 'packages', 'client', 'public', 'dex-anim');
  const at = argv.indexOf('--out');
  if (at >= 0) {
    const dir = argv[at + 1];
    if (dir === undefined || dir.startsWith('-')) throw new Error('--out needs a directory');
    outDir = path.resolve(dir);
    argv.splice(at, 2);
  }
  const asked = argv.filter((a) => !a.startsWith('-'));
  if (!existsSync(DEFAULT_PATHS.assetsDir)) throw new Error(`no art sources at ${DEFAULT_PATHS.assetsDir}`);
  const legacy = await loadLegacyData(DEFAULT_PATHS.legacyDir);
  const fronts = resolveSources(DEFAULT_PATHS.assetsDir, legacy.species).sources.filter((s) => s.side === 'front');
  for (const id of asked) if (!fronts.some((s) => s.id === id)) throw new Error(`${id}: no front source in ${DEFAULT_PATHS.assetsDir}`);
  const frameSelect = readJson<FrameSelect>(DEFAULT_PATHS.frameSelectPath);
  const overrides = readJson<AlphaOverrides>(DEFAULT_PATHS.alphaOverridesPath);
  let count = 0;
  let total = 0;
  for (const src of fronts) {
    if (asked.length > 0 && !asked.includes(src.id)) continue;
    const bytes = new Uint8Array(readFileSync(src.abs));
    if ((await pageCount(bytes)) < 2) {
      if (asked.length > 0) throw new Error(`${src.id}: ${src.file} is a still image`);
      continue;
    }
    const staticFrame = frameSelect[`${src.id}/front`];
    if (staticFrame === undefined) throw new Error(`${src.id}/front: no frame-select.json entry`);
    const r = await buildDexAnim(src.id, bytes, { staticFrame, alpha: resolveAlphaOverride(overrides, src.id, 'front') }, outDir);
    count++;
    total += r.bytes;
    console.log(`${src.id}: ${r.pages} pages, ${r.bytes} B -> ${path.relative(REPO_ROOT, r.file)}`);
  }
  const listed = writeDexAnimIndex(outDir);
  console.log(`${count} animated dex thumbs, ${total} B; ${DEX_ANIM_INDEX} lists ${listed.length}`);
}

if (process.argv[1] !== undefined && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e: unknown) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  });
}
