/**
 * The image generator's watermark: a pale grey four-point sparkle it puts in the bottom-right corner of every picture
 * (bottom-left once a back view is mirrored), 3/64 of the canvas wide and 1/32 in from the edges. Keying the
 * background keeps it as a small island of its own, so it shipped beside 49 sprites until 2026-12-27.
 *
 * `findCornerMarks` finds it in a source, in a normalised cell and in an atlas cell. A build flags a sprite that
 * carries one (`cornermark`, alpha.ts `QaFlag`), `test/corner-mark.test.ts` reads the shipped atlases, thumbs and
 * portraits, and `scripts/clean-marks.ts` erases it at the source.
 */
import type { Bbox, RgbaImage } from './types.js';

/** The mark lies wholly in the last 18 % of the rows and the first or last 18 % of the columns. */
export const CORNER_ZONE = 0.18;
/** At most this share of the frame (the real one covers 0.08 % of its canvas). */
export const MARK_MAX_AREA = 0.004;
/** Its longest edge spans at least this share of the frame: a grey speck of dust or snow is art. */
export const MARK_MIN_SPAN = 0.02;
/** Mean lightness (0 to 255): the faintest one that shipped measured 128. */
export const MARK_MIN_LIGHT = 100;
/** Mean chroma (max channel - min channel): the mark measures 0 to 2, the coloured motes and ice chips of the art 12 and up. */
export const MARK_MAX_CHROMA = 10;

export interface CornerMark {
  corner: 'left' | 'right';
  bbox: Bbox;
  /** Pixel indices (y * width + x). */
  pixels: number[];
}

/** Every pale grey island (8-connected, alpha >= `minAlpha`) that lies alone in a bottom corner. */
export function findCornerMarks(img: RgbaImage, minAlpha = 128): CornerMark[] {
  const { width: w, height: h, data } = img;
  const right = Math.floor(w * (1 - CORNER_ZONE));
  const left = Math.ceil(w * CORNER_ZONE);
  const top = Math.floor(h * (1 - CORNER_ZONE));
  const maxArea = w * h * MARK_MAX_AREA;
  const minSpan = Math.max(w, h) * MARK_MIN_SPAN;
  const seen = new Uint8Array(w * h);
  const marks: CornerMark[] = [];
  const visible = (p: number): boolean => data[p * 4 + 3]! >= minAlpha;
  for (let y = top; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (x === left) x = Math.max(left, right);
      const start = y * w + x;
      if (seen[start] || !visible(start)) continue;
      const pixels = [start];
      seen[start] = 1;
      const bbox: Bbox = { x0: x, y0: y, x1: x, y1: y };
      let light = 0;
      let chroma = 0;
      for (let k = 0; k < pixels.length; k++) {
        const p = pixels[k]!;
        const px = p % w;
        const py = (p - px) / w;
        bbox.x0 = Math.min(bbox.x0, px);
        bbox.x1 = Math.max(bbox.x1, px);
        bbox.y0 = Math.min(bbox.y0, py);
        bbox.y1 = Math.max(bbox.y1, py);
        const r = data[p * 4]!;
        const g = data[p * 4 + 1]!;
        const b = data[p * 4 + 2]!;
        light += (r + g + b) / 3;
        chroma += Math.max(r, g, b) - Math.min(r, g, b);
        for (let ny = Math.max(0, py - 1); ny <= Math.min(h - 1, py + 1); ny++) {
          for (let nx = Math.max(0, px - 1); nx <= Math.min(w - 1, px + 1); nx++) {
            const q = ny * w + nx;
            if (seen[q] || !visible(q)) continue;
            seen[q] = 1;
            pixels.push(q);
          }
        }
      }
      const corner = bbox.x0 >= right ? 'right' : bbox.x1 < left ? 'left' : null;
      if (corner === null || bbox.y0 < top || pixels.length > maxArea) continue;
      if (Math.max(bbox.x1 - bbox.x0, bbox.y1 - bbox.y0) + 1 < minSpan) continue;
      if (light / pixels.length < MARK_MIN_LIGHT || chroma / pixels.length > MARK_MAX_CHROMA) continue;
      marks.push({ corner, bbox, pixels });
    }
  }
  return marks;
}

/** Clears every corner mark of a source, its soft edge included, to transparent black. Returns the marks erased. */
export function eraseCornerMarks(img: RgbaImage): CornerMark[] {
  const marks = findCornerMarks(img, 1);
  for (const m of marks) for (const p of m.pixels) img.data.fill(0, p * 4, p * 4 + 4);
  return marks;
}

/** Radius of the sparkle from tip (0 degrees) to waist (45), every 3.75 degrees, in half widths; the eight octants are alike. */
const STAR = [1.008, 0.954, 0.802, 0.747, 0.688, 0.651, 0.609, 0.594, 0.578, 0.563, 0.552, 0.549, 0.539];
/** The generator lays the sparkle over the picture as half transparent white. */
const STAR_ALPHA = 0.5;

export interface Star {
  /** Centre and width in source pixels. */
  cx: number;
  cy: number;
  size: number;
}

/** Signed distance (px) along the ray from the star's centre to its outline: positive inside. */
function insideStar(s: Star, dx: number, dy: number): number {
  let t = Math.atan2(Math.abs(dy), Math.abs(dx)) / (Math.PI / 4);
  if (t > 1) t = 2 - t;
  const u = t * (STAR.length - 1);
  const i = Math.min(STAR.length - 2, Math.floor(u));
  return ((STAR[i]! + (STAR[i + 1]! - STAR[i]!) * (u - i)) * s.size) / 2 - Math.hypot(dx, dy);
}

/**
 * Takes a sparkle that was blended over the art back off it: inside the outline c = 2c' - 255; the anti-aliased outline
 * itself (`band` px to either side) takes the nearest pixel beyond it, or, for pixel art on an exact grid of `cells`
 * across the canvas, every cell the sparkle touches takes its own median colour. Returns false, and touches nothing, when
 * most of the outline does not step by exactly that blend, so a second run is safe.
 */
export function liftBlendedStar(img: RgbaImage, star: Star, band: number, cells?: number): boolean {
  const { width: w, height: h, data } = img;
  const at = (x: number, y: number): number => (x < 0 || y < 0 || x >= w || y >= h ? -1 : (y * w + x) * 4);
  let pairs = 0;
  let blended = 0;
  for (let k = 0; k < 64; k++) {
    const a = ((k + 0.5) / 64) * 2 * Math.PI;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const r = insideStar(star, c * 1e-6, s * 1e-6);
    const i = at(Math.floor(star.cx + c * (r - band - 1)), Math.floor(star.cy + s * (r - band - 1)));
    const o = at(Math.floor(star.cx + c * (r + band + 1)), Math.floor(star.cy + s * (r + band + 1)));
    if (i < 0 || o < 0 || data[i + 3]! < 250 || data[o + 3]! < 250) continue;
    pairs++;
    if ([0, 1, 2].every((ch) => Math.abs(data[i + ch]! - (data[o + ch]! * (1 - STAR_ALPHA) + 255 * STAR_ALPHA)) <= 10)) blended++;
  }
  if (pairs === 0 || blended / pairs < 0.4) return false;

  const reach = Math.ceil(star.size / 2 + band + 1);
  const edge: Array<[number, number]> = [];
  const isEdge = (x: number, y: number): boolean => Math.abs(insideStar(star, x + 0.5 - star.cx, y + 0.5 - star.cy)) <= band;
  for (let y = Math.floor(star.cy) - reach; y <= star.cy + reach; y++) {
    for (let x = Math.floor(star.cx) - reach; x <= star.cx + reach; x++) {
      const i = at(x, y);
      if (i < 0 || data[i + 3] === 0) continue;
      if (isEdge(x, y)) edge.push([x, y]);
      else if (insideStar(star, x + 0.5 - star.cx, y + 0.5 - star.cy) > 0) {
        for (let ch = 0; ch < 3; ch++) data[i + ch] = Math.max(0, Math.min(255, Math.round((data[i + ch]! - 255 * STAR_ALPHA) / (1 - STAR_ALPHA))));
      }
    }
  }
  if (cells !== undefined) {
    const cell = w / cells;
    const touched = new Set(edge.map(([x, y]) => Math.floor((y + 0.5) / cell) * cells + Math.floor((x + 0.5) / cell)));
    for (const c of touched) {
      const cx = c % cells;
      const cy = (c - cx) / cells;
      const all: number[] = [];
      const clean: number[] = [];
      for (let y = Math.ceil(cy * cell - 0.5); y + 0.5 < (cy + 1) * cell; y++) {
        for (let x = Math.ceil(cx * cell - 0.5); x + 0.5 < (cx + 1) * cell; x++) {
          const i = at(x, y);
          if (i < 0 || data[i + 3]! < 250) continue;
          all.push(i);
          if (!isEdge(x, y)) clean.push(i);
        }
      }
      if (clean.length === 0) continue;
      const median = [0, 1, 2].map((ch) => clean.map((i) => data[i + ch]!).sort((a, b) => a - b)[clean.length >> 1]!);
      for (const i of all) data.set(median, i);
    }
    return true;
  }
  const rgb = data.slice();
  for (const [x, y] of edge) {
    let best = -1;
    let bestD = Infinity;
    for (let dy = -2 * band; dy <= 2 * band; dy++) {
      for (let dx = -2 * band; dx <= 2 * band; dx++) {
        const j = at(x + dx, y + dy);
        const d = dx * dx + dy * dy;
        if (j < 0 || d >= bestD || rgb[j + 3]! < 250 || isEdge(x + dx, y + dy)) continue;
        bestD = d;
        best = j;
      }
    }
    if (best >= 0) data.set(rgb.subarray(best, best + 3), at(x, y));
  }
  return true;
}
