/**
 * The pages of a multiframe source (GIF / animated WebP), aligned for playback: what `dexAnim.ts` cuts the animated dex
 * thumbs from. The build itself ships only the `frame-select.json` page of such a source, as a static cell.
 *
 * One shared normalisation for every page, anchored on the static frame:
 *
 *   1. Every page goes through stage 1 (alpha recovery) at source resolution; the union of the pages' alpha bboxes
 *      is the crop region U.
 *   2. The transform is the static cell's own (`computePlacement` on the frame-select page's bbox: the same per-axis
 *      scale, horizontal centre and foot line). U is resampled ONCE per page with that transform (same crop, same
 *      target size, same offset for every page) onto the 1024² "master" canvas, so a part that does not move in the
 *      source does not move by a single texel between pages (no jitter, no slide).
 *   3. The master is reduced 2× (lanczos3) with binary alpha and the stage-1 transparent-RGB rule, as in an atlas.
 */
import sharp from 'sharp';
import type { AlphaOptions } from './alpha.js';
import { cleanTransparentRgb, recoverAlpha } from './alpha.js';
import { decodeToRgba } from './encode.js';
import { binarizeAlpha } from './mips.js';
import type { ResampleKernel } from './normalize.js';
import { blit, computePlacement } from './normalize.js';
import type { Bbox, RgbaImage } from './types.js';
import { CONCURRENCY, DEFAULT_FRAME_DELAY_MS, DEFAULT_SPRITE_SIZE, MIN_FRAME_DELAY_MS, bboxHeight, bboxWidth, createRgba } from './types.js';

// ---- the shared transform ------------------------------------------------------------------------------------

/** Where the union crop of a side lands on the static (`spriteSize`²) master canvas. Identical for every page. */
export interface AnimMasterPlacement {
  /** Master canvas edge (= the static cell, 1024). */
  size: number;
  /** Master texels per source px, per axis (the static cell's `targetW / bboxW`, `targetH / bboxH`). */
  scaleX: number;
  scaleY: number;
  /** Top-left (texels) and size of the resampled union crop on the master canvas. */
  left: number;
  top: number;
  width: number;
  height: number;
  kernel: ResampleKernel;
}

/**
 * The static frame's transform applied to the union crop `union` (both in source px). Throws when the union does not
 * fit the master canvas (a page would be clipped): the side would need a different anchor, which is a reviewed
 * decision, not something to paper over.
 */
export function animMasterPlacement(staticBbox: Bbox, union: Bbox, size: number): AnimMasterPlacement {
  const bw = bboxWidth(staticBbox);
  const bh = bboxHeight(staticBbox);
  const p = computePlacement(bw, bh, size);
  const scaleX = p.targetW / bw;
  const scaleY = p.targetH / bh;
  const width = Math.max(1, Math.round(bboxWidth(union) * scaleX));
  const height = Math.max(1, Math.round(bboxHeight(union) * scaleY));
  const left = Math.round(p.left + (union.x0 - staticBbox.x0) * scaleX);
  const top = Math.round(p.top + (union.y0 - staticBbox.y0) * scaleY);
  if (left < 0 || top < 0 || left + width > size || top + height > size) {
    throw new Error(
      `animated pages do not fit the ${size}² cell under the static frame's transform: union crop lands at ` +
        `${left},${top} ${width}×${height} (static bbox ${JSON.stringify(staticBbox)}, union ${JSON.stringify(union)})`,
    );
  }
  return { size, scaleX, scaleY, left, top, width, height, kernel: p.kernel };
}

export function unionBbox(boxes: ReadonlyArray<Bbox | null>): Bbox | null {
  let u: Bbox | null = null;
  for (const b of boxes) {
    if (!b) continue;
    u = u ? { x0: Math.min(u.x0, b.x0), y0: Math.min(u.y0, b.y0), x1: Math.max(u.x1, b.x1), y1: Math.max(u.y1, b.y1) } : { ...b };
  }
  return u;
}

/** Per-page display time: sharp's `delay` (ms); a missing or sub-20 ms delay shows for 100 ms, as in browsers. */
export function displayDelays(raw: readonly number[] | undefined, pages: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < pages; i++) {
    const d = raw?.[i];
    out.push(d !== undefined && Number.isFinite(d) && d >= MIN_FRAME_DELAY_MS ? Math.round(d) : DEFAULT_FRAME_DELAY_MS);
  }
  return out;
}

// ---- the pages -----------------------------------------------------------------------------------------------

export interface AlignedPagesOptions {
  /** The frame-select page: its placement is every page's. */
  staticFrame: number;
  alpha: AlphaOptions;
  /** Master canvas edge (default DEFAULT_SPRITE_SIZE). */
  spriteSize?: number;
  jobs?: number;
}

export interface AlignedPages {
  /** One `spriteSize / 2` canvas per source page, in page order, binary alpha. */
  pages: RgbaImage[];
  /** Display ms per page (`displayDelays`). */
  delays: number[];
  master: AnimMasterPlacement;
}

async function mapPool<T>(count: number, jobs: number, fn: (i: number) => Promise<T>): Promise<T[]> {
  const out = new Array<T>(count);
  let next = 0;
  const worker = async (): Promise<void> => {
    for (let i = next++; i < count; i = next++) out[i] = await fn(i);
  };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(jobs, count)) }, worker));
  return out;
}

function raw(img: RgbaImage): sharp.Sharp {
  return sharp(Buffer.from(img.data.buffer, img.data.byteOffset, img.data.byteLength), { raw: { width: img.width, height: img.height, channels: 4 } });
}

/** One page on the master canvas: crop `union`, resample with the shared placement, blit (`normalizeSprite`'s steps). */
async function masterFrame(recovered: RgbaImage, union: Bbox, m: AnimMasterPlacement): Promise<RgbaImage> {
  const res = await raw(recovered)
    .extract({ left: union.x0, top: union.y0, width: bboxWidth(union), height: bboxHeight(union) })
    .resize(m.width, m.height, { kernel: m.kernel, fit: 'fill' })
    .raw()
    .toBuffer({ resolveWithObject: true });
  const image = createRgba(m.size, m.size);
  blit(image, new Uint8Array(res.data.buffer, res.data.byteOffset, res.data.byteLength), res.info.width, res.info.height, m.left, m.top);
  return image;
}

/** The master reduced 2×, binary alpha, the transparent-RGB rule re-applied. */
async function halfCell(master: RgbaImage): Promise<RgbaImage> {
  const { data, info } = await raw(master)
    .resize(master.width >> 1, master.height >> 1, { kernel: 'lanczos3', fit: 'fill' })
    .raw()
    .toBuffer({ resolveWithObject: true });
  const cell = { width: info.width, height: info.height, data: new Uint8Array(data.buffer, data.byteOffset, data.byteLength) };
  binarizeAlpha(cell);
  cleanTransparentRgb(cell);
  return cell;
}

/** Every page of a multiframe source under one crop and one transform. */
export async function alignedPages(bytes: Uint8Array, opts: AlignedPagesOptions): Promise<AlignedPages> {
  const jobs = opts.jobs ?? CONCURRENCY;
  const md = await sharp(bytes, { pages: -1 }).metadata();
  const count = md.pages ?? 1;
  if (count < 2) throw new Error('not a multiframe source');
  if (!Number.isInteger(opts.staticFrame) || opts.staticFrame < 0 || opts.staticFrame >= count) throw new Error(`static frame ${opts.staticFrame} outside 0..${count - 1}`);
  const recovered = await mapPool(count, jobs, async (p) => recoverAlpha(await decodeToRgba(bytes, p), opts.alpha));
  const staticBbox = recovered[opts.staticFrame]!.bbox;
  const union = unionBbox(recovered.map((r) => r.bbox));
  if (!staticBbox || !union) throw new Error('the static page has no recoverable alpha');
  const master = animMasterPlacement(staticBbox, union, opts.spriteSize ?? DEFAULT_SPRITE_SIZE);
  const pages = await mapPool(count, jobs, async (p) => halfCell(await masterFrame(recovered[p]!.image, union, master)));
  return { pages, delays: displayDelays(md.delay, count), master };
}
