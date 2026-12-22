/**
 * Multiframe sources (GIF / animated WebP): the build ships their `frame-select.json` page as an ordinary static cell and
 * nothing else; `alignedPages` puts every page under one transform, and `buildDexAnim` writes them as one looping WebP.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { alphaBbox } from '../src/alpha.js';
import { alignedPages, animMasterPlacement, displayDelays, unionBbox } from '../src/anim.js';
import { DEX_ANIM_SIZE, buildDexAnim, writeDexAnimIndex } from '../src/dexAnim.js';
import { computePlacement } from '../src/normalize.js';
import { runBuild } from '../src/pipeline.js';
import type { SpriteSource } from '../src/sources.js';
import type { RgbaImage } from '../src/types.js';
import { FOOT_V, createRgba } from '../src/types.js';
import { snapshotDir, texturedBlob, tmp, toPng } from './helpers.js';

// ---- pure helpers ---------------------------------------------------------------------------------------------

describe('delays, transform', () => {
  it('display delays: sharp ms, with missing or sub-20 ms delays shown for 100 ms', () => {
    expect(displayDelays([125, 125, 100], 3)).toEqual([125, 125, 100]);
    expect(displayDelays([0, 10, 20], 3)).toEqual([100, 100, 20]);
    expect(displayDelays(undefined, 2)).toEqual([100, 100]);
  });

  it('the shared transform is the static cell’s: union = static bbox lands exactly where normalizeSprite puts it', () => {
    const b = { x0: 10, y0: 20, x1: 209, y1: 319 };
    const p = computePlacement(200, 300, 1024);
    const m = animMasterPlacement(b, b, 1024);
    expect([m.left, m.top, m.width, m.height]).toEqual([p.left, p.top, p.targetW, p.targetH]);
    // a wider union keeps the static scale and shifts left by the extra source px × scale
    const u = animMasterPlacement(b, { x0: 0, y0: 20, x1: 209, y1: 319 }, 1024);
    expect(u.scaleX).toBeCloseTo(m.scaleX, 12);
    expect(u.left).toBe(Math.round(p.left - 10 * m.scaleX));
    expect(u.top + u.height).toBe(m.top + m.height);
    // a union the static transform cannot fit throws instead of clipping
    expect(() => animMasterPlacement(b, { x0: 10, y0: -400, x1: 209, y1: 319 }, 1024)).toThrow(/do not fit/);
  });
});

// ---- fixture -----------------------------------------------------------------------------------------------------

const SRC = 160;
const PAGES_FRONT = 6;
const PAGES_BACK = 5;

function shifted(img: RgbaImage, dy: number): RgbaImage {
  const out = createRgba(img.width, img.height);
  for (let y = 0; y < img.height; y++) {
    const sy = y + dy;
    if (sy < 0 || sy >= img.height) continue;
    out.data.set(img.data.subarray(sy * img.width * 4, (sy + 1) * img.width * 4), y * img.width * 4);
  }
  return out;
}

function withWing(img: RgbaImage, x: number): RgbaImage {
  const out = { width: img.width, height: img.height, data: img.data.slice() };
  for (let y = 8; y < 18; y++) for (let xx = x; xx < x + 22; xx++) out.data.set([230, 90, 40, 255], (y * img.width + xx) * 4);
  return out;
}

async function animated(frames: RgbaImage[], delays: number[], format: 'webp' | 'gif'): Promise<Buffer> {
  const w = frames[0]!.width;
  const h = frames[0]!.height;
  const stacked = Buffer.concat(frames.map((f) => Buffer.from(f.data)));
  const img = sharp(stacked, { raw: { width: w, height: h * frames.length, channels: 4, pageHeight: h } });
  return format === 'webp' ? img.webp({ lossless: true, loop: 0, delay: delays }).toBuffer() : img.gif({ loop: 0, delay: delays, dither: 0, effort: 1 }).toBuffer();
}

interface AnimFixture {
  root: string;
  /** The encoded sources and the pages they hold. */
  front: Buffer;
  back: Buffer;
  frontPages: RgbaImage[];
  backPages: RgbaImage[];
}

/**
 * front = a static body plus a wing that slides sideways above it (6 animated-WebP pages, 125 ms), back = the body
 * bobbing up 0..4 source px (5 GIF pages, 100 ms).
 */
async function animFixture(): Promise<AnimFixture> {
  const body = texturedBlob(SRC, [0, 0, 0, 0], 4242);
  const frontPages = Array.from({ length: PAGES_FRONT }, (_unused, i) => withWing(body, 30 + 14 * i));
  const backBody = texturedBlob(SRC, [0, 0, 0, 0], 4343, 0.28);
  const backPages = Array.from({ length: PAGES_BACK }, (_unused, i) => shifted(backBody, i));
  return {
    root: tmp('anim'),
    front: await animated(frontPages, Array(PAGES_FRONT).fill(125) as number[], 'webp'),
    back: await animated(backPages, Array(PAGES_BACK).fill(100) as number[], 'gif'),
    frontPages,
    backPages,
  };
}

describe('a multiframe source in the build', () => {
  it('ships exactly what its frame-select page ships as a still, flagged multiframe', async () => {
    const fx = await animFixture();
    const build = async (name: string, front: Buffer, ext: string, frameSelect: Record<string, number>) => {
      const assetsDir = path.join(fx.root, name);
      mkdirSync(path.join(assetsDir, 'front'), { recursive: true });
      mkdirSync(path.join(assetsDir, 'back'), { recursive: true });
      writeFileSync(path.join(assetsDir, 'front', `flapfront.${ext}`), front);
      writeFileSync(path.join(assetsDir, 'back', 'flapback.png'), await toPng(fx.backPages[0]!));
      writeFileSync(path.join(assetsDir, 'frame-select.json'), JSON.stringify(frameSelect));
      // the manifest records `source`: the same name on both builds keeps the trees comparable
      const sources: SpriteSource[] = [
        { id: 'flap', side: 'back', file: 'back/flapback', abs: path.join(assetsDir, 'back', 'flapback.png'), sizeScale: 1 },
        { id: 'flap', side: 'front', file: 'front/flapfront', abs: path.join(assetsDir, 'front', `flapfront.${ext}`), sizeScale: 1 },
      ];
      const outDir = path.join(assetsDir, 'out');
      const result = await runBuild({
        assetsDir,
        outDir,
        cacheDir: path.join(assetsDir, 'cache'),
        qaDir: path.join(assetsDir, 'qa'),
        legacyDir: null,
        sources,
        frameSelectPath: path.join(assetsDir, 'frame-select.json'),
        spriteSize: 256,
        atlasSize: 512,
      });
      return { tree: snapshotDir(outDir), flags: result.report.flagged.find((e) => e.side === 'front')?.flags ?? [] };
    };
    const moving = await build('moving', fx.front, 'webp', { 'flap/front': 2 });
    const still = await build('still', await toPng(fx.frontPages[2]!), 'png', {});
    expect([...moving.tree.keys()]).toEqual([...still.tree.keys()]);
    for (const [file, bytes] of still.tree) expect(moving.tree.get(file)!.equals(bytes), file).toBe(true);
    expect(moving.flags).toContain('multiframe');
    expect(still.flags).not.toContain('multiframe');
    await expect(build('unpicked', fx.front, 'webp', {})).rejects.toThrow(/frame-select\.json entry: flap\/front \(6 pages\)/);
  }, 300_000);
});

describe('alignedPages', () => {
  const footRow = Math.round(FOOT_V * 128) - 1;

  it('one crop, one size, one offset: what does not move in the source does not move by a texel', async () => {
    const fx = await animFixture();
    const { pages, delays, master } = await alignedPages(fx.front, { staticFrame: 2, alpha: {}, spriteSize: 256 });
    expect(pages.length).toBe(PAGES_FRONT);
    expect(delays).toEqual(Array(PAGES_FRONT).fill(125));
    for (const p of pages) expect([p.width, p.height]).toEqual([128, 128]);
    // binary alpha
    for (const p of pages) for (let i = 3; i < p.data.length; i += 4) if (p.data[i] !== 0 && p.data[i] !== 255) throw new Error(`soft alpha ${p.data[i]}`);
    const boxes = pages.map((p) => alphaBbox(p)!);
    for (const b of boxes) expect(b.y1).toBe(boxes[0]!.y1);
    expect(Math.abs(boxes[2]!.y1 - footRow)).toBeLessThanOrEqual(1);
    // below the wing (source rows 8..17, + the two resamplers' support) every page is byte-identical
    const sourceTop = 8;
    const wingBottom = Math.ceil((master.top + (18 - sourceTop) * master.scaleY) / 2);
    const from = (wingBottom + 6) * 128 * 4;
    for (let p = 1; p < PAGES_FRONT; p++) expect(Buffer.from(pages[p]!.data.subarray(from)).equals(Buffer.from(pages[0]!.data.subarray(from))), `page ${p}`).toBe(true);
  }, 120_000);

  it('a bobbing body rises by its source offset × the shared scale (no per-page re-fit)', async () => {
    const fx = await animFixture();
    const { pages, delays, master } = await alignedPages(fx.back, { staticFrame: 0, alpha: {}, spriteSize: 256 });
    expect(delays).toEqual(Array(PAGES_BACK).fill(100));
    const bb = pages.map((p) => alphaBbox(p)!);
    expect(Math.abs(bb[0]!.y1 - footRow)).toBeLessThanOrEqual(1);
    for (let p = 1; p < PAGES_BACK; p++) {
      const up = (p * master.scaleY) / 2;
      expect(Math.abs(bb[0]!.y1 - bb[p]!.y1 - up), `page ${p} bottom`).toBeLessThanOrEqual(1);
      expect(Math.abs(bb[0]!.y0 - bb[p]!.y0 - up), `page ${p} top`).toBeLessThanOrEqual(1);
      expect([bb[p]!.x0, bb[p]!.x1]).toEqual([bb[0]!.x0, bb[0]!.x1]);
    }
  }, 120_000);

  it('refuses a still and a static frame that is not a page', async () => {
    const fx = await animFixture();
    await expect(alignedPages(await toPng(fx.frontPages[0]!), { staticFrame: 0, alpha: {} })).rejects.toThrow(/not a multiframe source/);
    await expect(alignedPages(fx.front, { staticFrame: PAGES_FRONT, alpha: {} })).rejects.toThrow(/outside 0\.\.5/);
  });
});

describe('buildDexAnim', () => {
  it('writes one looping WebP cropped to the union of the pages, and an index of the files beside it', async () => {
    const fx = await animFixture();
    const opts = { staticFrame: 2, alpha: {}, spriteSize: 256 };
    const out = path.join(fx.root, 'dex-anim');
    const r = await buildDexAnim('flap', fx.front, opts, out);
    await buildDexAnim('bob', fx.back, { ...opts, staticFrame: 0 }, out);
    expect(r.pages).toBe(PAGES_FRONT);
    const md = await sharp(r.file, { pages: -1 }).metadata();
    expect(md.format).toBe('webp');
    expect(md.pages).toBe(PAGES_FRONT);
    expect(md.loop).toBe(0);
    expect(md.delay).toEqual(Array(PAGES_FRONT).fill(125));
    const u = unionBbox((await alignedPages(fx.front, opts)).pages.map((p) => alphaBbox(p)))!;
    const w = u.x1 - u.x0 + 1;
    const h = u.y1 - u.y0 + 1;
    const scale = DEX_ANIM_SIZE / Math.max(w, h);
    expect([md.width, md.pageHeight]).toEqual([Math.round(w * scale), Math.round(h * scale)]);
    expect(writeDexAnimIndex(out)).toEqual(['bob', 'flap']);
    expect(readFileSync(path.join(out, 'index.json'), 'utf8')).toBe('[\n  "bob",\n  "flap"\n]\n');
  }, 120_000);
});
