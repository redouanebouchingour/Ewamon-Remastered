/**
 * The image generator's watermark sparkle (src/cornerMark.ts): the finder on drawn cases, the build flag, and the
 * shipped creature art (atlases, thumbs, signature portraits, dex animations), which must carry none.
 */
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { eraseCornerMarks, findCornerMarks, liftBlendedStar } from '../src/cornerMark.js';
import type { SpriteManifestV2 } from '../src/manifest.js';
import { MANIFEST_FILE } from '../src/manifest.js';
import type { RgbaImage } from '../src/types.js';
import type { Rgba } from './helpers.js';
import { REAL_OUT_DIR, blob, buildFixture, texturedBlob, toPng } from './helpers.js';

const CLEAR: Rgba = [0, 0, 0, 0];
const BODY: Rgba = [90, 60, 40, 255];

/** Paints a four-point star; `mix` below 1 blends it over what is there. */
function star(img: RgbaImage, cx: number, cy: number, size: number, c: Rgba, mix = 1): RgbaImage {
  for (let y = 0; y < img.height; y++) {
    for (let x = 0; x < img.width; x++) {
      if ((Math.abs(x + 0.5 - cx) * 2) / size > 1 || Math.pow((Math.abs(x + 0.5 - cx) * 2) / size, 0.74) + Math.pow((Math.abs(y + 0.5 - cy) * 2) / size, 0.74) > 1) continue;
      const i = (y * img.width + x) * 4;
      for (let k = 0; k < 4; k++) img.data[i + k] = Math.round(img.data[i + k]! * (1 - mix) + c[k]! * mix);
    }
  }
  return img;
}

describe('the watermark finder', () => {
  const body = (): RgbaImage => blob(512, CLEAR, BODY);

  it('finds the sparkle in either bottom corner, bright or faint, and erases only that', () => {
    const at = 512 - 28;
    const img = star(star(body(), at, at, 24, [205, 205, 205, 255]), 28, at, 24, [128, 128, 128, 255]);
    expect(findCornerMarks(img).map((m) => m.corner).sort()).toEqual(['left', 'right']);
    expect(eraseCornerMarks(img)).toHaveLength(2);
    expect(Buffer.from(img.data).equals(Buffer.from(body().data))).toBe(true);
  });

  it('leaves art alone: coloured motes, grey specks, a sparkle elsewhere or joined to the creature', () => {
    const at = 512 - 28;
    expect(findCornerMarks(body())).toEqual([]);
    expect(findCornerMarks(star(body(), at, at, 24, [180, 215, 235, 255]))).toEqual([]);
    expect(findCornerMarks(star(body(), at, at, 6, [205, 205, 205, 255]))).toEqual([]);
    expect(findCornerMarks(star(body(), at, 28, 24, [205, 205, 205, 255]))).toEqual([]);
    expect(findCornerMarks(star(blob(512, BODY, BODY), at, at, 24, [205, 205, 205, 255]))).toEqual([]);
  });

  it('takes a sparkle blended over pixel art back off it, once', () => {
    const art = (): RgbaImage => {
      const img = blob(512, BODY, BODY);
      for (let p = 0; p < 512 * 512; p++) if (((p % 512 >> 4) + (Math.floor(p / 512) >> 4)) % 3 === 0) img.data.set([40, 110, 170, 255], p * 4);
      return img;
    };
    const img = art();
    star(img, 484, 484, 48, [255, 255, 255, 255], 0.5);
    expect(liftBlendedStar(img, { cx: 484, cy: 484, size: 48 }, 2, 32)).toBe(true);
    let worst = 0;
    const want = art();
    for (let i = 0; i < want.data.length; i++) worst = Math.max(worst, Math.abs(want.data[i]! - img.data[i]!));
    expect(worst).toBeLessThanOrEqual(1);
    expect(liftBlendedStar(img, { cx: 484, cy: 484, size: 48 }, 2, 32)).toBe(false);
  });
});

describe('a build over a marked source', () => {
  it('reports an actionable cornermark on that side only', async () => {
    const fx = await buildFixture(['cleanone', 'cleantwo'], 128);
    expect(fx.result.report.counts.cornermark).toBeUndefined();
    writeFileSync(path.join(fx.assetsDir, 'back', 'cleanoneback.png'), await toPng(star(texturedBlob(160, CLEAR, 2000), 150, 150, 10, [205, 205, 205, 255])));
    const { report } = await fx.run();
    const hit = report.flagged.filter((e) => e.flags.includes('cornermark'));
    expect(hit.map((e) => `${e.species}/${e.side}`)).toEqual(['cleanone/back']);
    expect(hit[0]!.actionable).toEqual(['cornermark']);
    expect(report.actionable).toBe(1);
  }, 120_000);
});

describe.skipIf(!existsSync(path.join(REAL_OUT_DIR, MANIFEST_FILE)))('the shipped creature art', () => {
  const PUBLIC = path.resolve(REAL_OUT_DIR, '..');
  const decode = async (file: string): Promise<RgbaImage> => {
    const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    return { width: info.width, height: info.height, data: new Uint8Array(data.buffer, data.byteOffset, data.byteLength) };
  };
  const cut = (img: RgbaImage, x: number, y: number, w: number, h: number): RgbaImage => {
    const out = new Uint8Array(w * h * 4);
    for (let j = 0; j < h; j++) out.set(img.data.subarray(((y + j) * img.width + x) * 4, ((y + j) * img.width + x + w) * 4), j * w * 4);
    return { width: w, height: h, data: out };
  };
  /** Runs `job` over `items`, four at a time. */
  const each = async <T>(items: T[], job: (item: T) => Promise<void>): Promise<void> => {
    const queue = [...items];
    await Promise.all(Array.from({ length: 4 }, async () => {
      for (let next = queue.shift(); next !== undefined; next = queue.shift()) await job(next);
    }));
  };

  it('no sprite in the atlases carries it (clean the source with `clean-marks`, then rebuild)', async () => {
    const manifest = JSON.parse(readFileSync(path.join(REAL_OUT_DIR, MANIFEST_FILE), 'utf8')) as SpriteManifestV2;
    const found: string[] = [];
    await each(manifest.atlases, async (atlas) => {
      const img = await decode(path.join(REAL_OUT_DIR, atlas.albedo.url));
      for (const [id, s] of Object.entries(manifest.sprites)) {
        for (const side of ['front', 'back'] as const) {
          if (s[side].atlas === atlas.id && findCornerMarks(cut(img, ...s[side].px)).length > 0) found.push(`${id}/${side}`);
        }
      }
    });
    expect(found.sort()).toEqual([]);
  }, 120_000);

  it('no thumb, portrait or dex animation carries it', async () => {
    const files = ['creatures/thumbs', 'signature', 'dex-anim'].flatMap((d) => readdirSync(path.join(PUBLIC, d)).filter((f) => f.endsWith('.webp')).map((f) => `${d}/${f}`));
    const found: string[] = [];
    await each(files, async (f) => {
      if (findCornerMarks(await decode(path.join(PUBLIC, f))).length > 0) found.push(f);
    });
    expect(found.sort()).toEqual([]);
  }, 60_000);
});
