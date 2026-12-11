/** Straight (non-premultiplied) RGBA raster, row-major, 4 bytes per pixel. */
export interface RgbaImage {
  width: number;
  height: number;
  data: Uint8Array;
}

/** Single-channel 8-bit raster. */
export interface GrayImage {
  width: number;
  height: number;
  data: Uint8Array;
}

/** Inclusive pixel bounds. */
export interface Bbox {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export type SpriteSide = 'front' | 'back';

/**
 * Pipeline-wide constants (spec §40.1.2). Changing any of them changes every cache key;
 * `PIPELINE_VERSION` is bumped when a stage's behaviour changes without a constant changing.
 *
 * v2: stage-1 transparent-RGB rule, alternate-style exclusion, footV from the bottom, the
 * 2048² cell, the mip chain, the WebP codec ladder.
 * v3 (never shipped): binary alpha in every atlas map.
 * v4: binary alpha (level 0 thresholded at ALPHA_THRESHOLD; each mip keeps exactly the level-0
 * coverage per cell, `selectBinaryCoverage`), and the stage-1 transparent-RGB rule re-applied to
 * the composed albedo atlas. Atlas stage only: the per-sprite stages are unchanged, so their
 * cache key uses SPRITE_STAGE_VERSION and stays valid.
 * v5: the new stage-4 emissive rule (SPRITE_STAGE_VERSION 3).
 * v6: atlases composed from the true-colour sprite cache (SPRITE_STAGE_VERSION 4); v2–v5 atlases were composed from
 * 256-colour dithered palette copies of the stage output.
 * v7: the mip island pass (mips.ts `dropIslands`, audit M2-sprite-edge-6): no single opaque texel floats outside
 * the silhouette in levels 1+. The committed atlases are still v6 until the next build.
 */
export const PIPELINE_VERSION = '7';
/**
 * Folded into the per-sprite cache key (stages 1–4) and the anim side key. Bump when those stages change or when the
 * stored form of their output does (every entry written under the old value is then invalid).
 * 3: stage 4 emissive = bright-and-vivid (HSV value + chroma) with a coverage cap.
 * 4: the cache stores lossless true-colour PNG (`cache.ts` `losslessPng`); 1–3 wrote `png({ effort: 4 })`, which sharp
 *    turns into a 256-colour dithered palette.
 */
export const SPRITE_STAGE_VERSION = '4';
/**
 * Every atlas map stores binary alpha: a >= ALPHA_THRESHOLD -> 255, else 0. The billboard
 * alpha-tests at 0.5 (10-render.md §10.4.5) and Pillar 6 requires binary edges, so soft alpha
 * never reaches the screen; stored soft, it cost a third of every albedo file.
 */
export const ALPHA_THRESHOLD = 128;
export const DEFAULT_SPRITE_SIZE = 1024;
/** Atlas edge in level-0 texels: 2 × 2 cells = 2 species (front + back). */
export const DEFAULT_ATLAS_SIZE = 2048;
/** Cells per atlas (2 × 2). */
export const ATLAS_SLOTS = 4;
/** Foot line while normalising: the alpha bbox bottom sits at this fraction from the TOP. */
export const FOOT_V = 0.92;
/** The manifest's `footV`: measured from the BOTTOM of the cell (10-render.md SpriteFrame). */
export const MANIFEST_FOOT_V = 0.08;
/** max(bboxW, bboxH) fills this fraction of the canvas. */
export const FILL_FRACTION = 0.86;
/** Normal atlas texels per albedo texel (half resolution). */
export const NORMAL_SCALE = 0.5;
/** Pipeline-built mip levels 1..MIP_LEVELS per map. */
export const MIP_LEVELS = 3;
/**
 * Hard ceiling for every file under `public/creatures/` outside `anim/` (spec §40.6). 56 MiB since 2026-12-11
 * (the mythic band forms lumyth_tenjin, noxmyth_majin, kelvyre_majin, kelvyre_tenjin: 57.54 MB by the manifest at the top
 * encoder rung, 57.83 MB on disk, 0.16 MB over 55 MiB; the user's call over a lower rung); 55 MiB (57 671 680) from 2026-12-10
 * (the ink-brush weasel line: 56.34 MB by the manifest at the top encoder rung, but 56.63 MB on disk with the manifest's
 * anim fields, 3.7 KB over the disk check in budget.test; the user's call over dropping every sprite to q85); 54 MiB
 * (56 623 104) from 2026-12-09
 * (the thunder-drum oni line: 55.67 MB at the top encoder rung, 0.10 MB over; the user's call over dropping every sprite
 * to q85); 53 MiB (55 574 528) from 2026-10-27 (kykaiser_tenjin: 54.58 MB at the top encoder rung, 50 KB over; the user's call over dropping every sprite to q85);
 * 52 MiB (54 525 952) from 2026-10-26 (the 34 type-gap species, #146 to #179, about 52.9 MB at the top encoder rung, with room left for the Astaroth legendary;
 * the user's call over dropping every sprite to q80); 44 MiB (46 137 344) from 2026-10-25 (the
 * Elemutt line: elemutt, katamute, ravatar and its five relic forms, 45.50 MB at the top encoder rung); 41 MiB
 * (42 991 616) from 2026-10-24 (cryptorb, ultraze and vysion, kept at the top encoder rung); 40 MiB (41 943 040) from 2026-10-13 (hyoryu and its Majin form); 39.25 MiB (41 156 608) from 2026-10-11 (the 11 Majin / Tenjin form
 * entries); 35 MiB (36 700 160) before.
 */
export const CREATURES_BUDGET_BYTES = 58_720_256;
/** Bind cap per zone (= 2 × 4096² in texels). */
export const MAX_ATLASES_PER_ZONE = 8;
/** Planner duplicates allowed over the whole world. */
export const MAX_DUPLICATED_SPECIES = 6;
/** Thumbnail longest edge and size cap (20-client.md §20.10.2 rule 6). */
export const THUMB_SIZE = 128;
export const THUMB_MAX_BYTES = 6 * 1024;
/** Per-sprite stage workers. Results are sorted before anything is written. */
export const CONCURRENCY = 3;

/**
 * Animated multiframe sources (spec §40.1.3 as amended 2026-10-06, `anim.ts`). Every page of a GIF / animated WebP
 * ships as a flipbook next to the static set (whose cell stays the frame-select page). The anim cell is
 * `spriteSize / ANIM_CELL_DIVISOR` = 512 texels: each page is normalised on the static 1024² canvas with the static
 * frame's own transform (so the two line up exactly), run through stages 3–4 there, then reduced 2×.
 */
export const ANIM_CELL_DIVISOR = 2;
/** Folded into every anim cache key (per-side frames and anim atlas files). Bump when `anim.ts` changes behaviour. */
export const ANIM_STAGE_VERSION = '1';
/**
 * Hard ceiling for every file under `public/creatures/anim/` plus the manifest's anim share (72 MiB since 2026-11-09, for
 * the 16 Majin / Tenjin forms' 24-page flipbooks at the shared q80 / q80 rung, the user's call over q75 / q75 under 64 MiB; 29 MiB earlier that day, for kelvyre's two 48-page
 * flipbooks at the shared q80 / q80 rung, the user's call; 25 MiB from 2026-10-26, for astaroth's
 * two flipbooks, the user's call over dropping every flipbook a rung; 24 MiB before; spec §40.6).
 */
export const ANIM_BUDGET_BYTES = 75_497_472;
/** Largest anim atlas edge: the 8192 `maxTextureSize` every renderer must have (render §10.1.1; WebP itself allows 16383). */
export const ANIM_MAX_EDGE = 8192;
/** Anim atlases live under this subdirectory of the output, outside the static creatures line. */
export const ANIM_DIR = 'anim';
/** A page delay below this (ms) is shown as DEFAULT_FRAME_DELAY_MS, as browsers do for GIF / animated WebP. */
export const MIN_FRAME_DELAY_MS = 20;
export const DEFAULT_FRAME_DELAY_MS = 100;

export function bboxWidth(b: Bbox): number {
  return b.x1 - b.x0 + 1;
}
export function bboxHeight(b: Bbox): number {
  return b.y1 - b.y0 + 1;
}

export function createRgba(width: number, height: number): RgbaImage {
  return { width, height, data: new Uint8Array(width * height * 4) };
}

export function createGray(width: number, height: number): GrayImage {
  return { width, height, data: new Uint8Array(width * height) };
}

export function compareStrings(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}
