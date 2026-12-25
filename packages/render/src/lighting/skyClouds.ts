/**
 * The clouds' shape, baked once at boot into one small tiling texture (512², RGBA8, about 1 MB; no download): the painted
 * sky reads it two to four times a pixel instead of running five octaves of noise.
 *   R: heaped cloud, equalised (a threshold of 0.6 covers exactly 40 % of the sky)
 *   G: drawn-out high cloud, equalised
 *   B, A: which way R falls off (the lit side of a heap), 0.5 = flat
 * Deterministic: a seeded integer hash, no Math.random (§10.0.3 rule 2).
 */
import { DataTexture, LinearFilter, RGBAFormat, RepeatWrapping, UnsignedByteType } from 'three/webgpu';
import { nextFrame } from '../steps.js';

export const CLOUD_TEX = Object.freeze({ size: 512, seed: 0x5c1d });

function hash2(x: number, y: number, s: number): number {
  let h = Math.imul(x, 0x27d4eb2d) ^ Math.imul(y, 0x165667b1) ^ Math.imul(s, 0x9e3779b1);
  h ^= h >>> 15; h = Math.imul(h, 0x85ebca77); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** Adds one octave of tiling value noise (`cx` × `cy` cells, quintic) times `amp`. */
function valueOctave(out: Float32Array, n: number, cx: number, cy: number, amp: number, seed: number): void {
  const lat = new Float32Array(cx * cy);
  for (let j = 0; j < cy; j++) for (let i = 0; i < cx; i++) lat[j * cx + i] = hash2(i, j, seed);
  for (let y = 0; y < n; y++) {
    const v = (y / n) * cy; const j = Math.floor(v); const fv = v - j; const q = fv * fv * fv * (fv * (fv * 6 - 15) + 10);
    const r0 = j * cx; const r1 = ((j + 1) % cy) * cx;
    for (let x = 0; x < n; x++) {
      const u = (x / n) * cx; const i = Math.floor(u); const fu = u - i; const p = fu * fu * fu * (fu * (fu * 6 - 15) + 10);
      const i1 = (i + 1) % cx;
      const a = lat[r0 + i]! + (lat[r0 + i1]! - lat[r0 + i]!) * p; const b = lat[r1 + i]! + (lat[r1 + i1]! - lat[r1 + i]!) * p;
      out[y * n + x]! += (a + (b - a) * q) * amp;
    }
  }
}

/** Adds one octave of tiling round bumps (inverted distance to the nearest of one point per cell) times `amp`. */
function bumpOctave(out: Float32Array, n: number, cells: number, amp: number, seed: number): void {
  const px = new Float32Array(cells * cells); const py = new Float32Array(cells * cells);
  for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) { px[j * cells + i] = hash2(i, j, seed); py[j * cells + i] = hash2(i, j, seed + 1); }
  for (let y = 0; y < n; y++) {
    const v = (y / n) * cells; const j = Math.floor(v);
    for (let x = 0; x < n; x++) {
      const u = (x / n) * cells; const i = Math.floor(u);
      let best = 4;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        const ci = (i + di + cells) % cells; const cj = (j + dj + cells) % cells; const k = cj * cells + ci;
        const dx = i + di + px[k]! - u; const dy = j + dj + py[k]! - v; const d = dx * dx + dy * dy;
        if (d < best) best = d;
      }
      out[y * n + x]! += Math.max(0, 1 - best) * amp;
    }
  }
}

/** Replaces every value by the share of values below it: a flat histogram, 0..1. */
function equalise(f: Float32Array): void {
  let lo = Infinity; let hi = -Infinity;
  for (const v of f) { if (v < lo) lo = v; if (v > hi) hi = v; }
  const bins = 4096; const h = new Float64Array(bins + 1); const k = (bins - 1) / Math.max(1e-9, hi - lo);
  for (const v of f) h[Math.floor((v - lo) * k) + 1]! += 1;
  for (let i = 1; i <= bins; i++) h[i]! += h[i - 1]!;
  for (let i = 0; i < f.length; i++) { const x = (f[i]! - lo) * k; const b = Math.floor(x); f[i] = (h[b]! + (h[b + 1]! - h[b]!) * (x - b)) / f.length; }
}

/** The texture's bytes. Pure. */
export function cloudTexels(n: number = CLOUD_TEX.size, seed: number = CLOUD_TEX.seed): Uint8Array {
  const g = cloudTexelSteps(n, seed);
  for (;;) { const r = g.next(); if (r.done === true) return r.value; }
}

/** The same, a pause after every octave. */
export function* cloudTexelSteps(n: number, seed: number): Generator<void, Uint8Array, void> {
  const heap = new Float32Array(n * n); const high = new Float32Array(n * n);
  valueOctave(heap, n, 3, 3, 1.1, seed); valueOctave(heap, n, 7, 7, 0.55, seed + 1); yield;
  bumpOctave(heap, n, 7, 0.75, seed + 2); yield; bumpOctave(heap, n, 15, 0.42, seed + 4); yield; bumpOctave(heap, n, 31, 0.2, seed + 6); yield;
  valueOctave(heap, n, 64, 64, 0.06, seed + 8);
  for (let o = 0, cx = 2, cy = 7, a = 1; o < 6; o++, cx *= 2, cy *= 2, a *= 0.55) { valueOctave(high, n, cx, cy, a, seed + 20 + o); if (o % 2 === 1) yield; }
  // the heap's slope, over a wide step so it shades whole puffs, before the equalisation bends it
  const bx = new Float32Array(n * n); const by = new Float32Array(n * n);
  const s = Math.max(1, Math.round(n / 85));
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = y * n + x;
    bx[i] = heap[y * n + ((x + s) % n)]! - heap[y * n + ((x - s + n) % n)]!;
    by[i] = heap[((y + s) % n) * n + x]! - heap[((y - s + n) % n) * n + x]!;
  }
  yield;
  equalise(heap); equalise(high);
  yield;
  const out = new Uint8Array(n * n * 4);
  const byte = (v: number): number => Math.max(0, Math.min(255, Math.round(v * 255)));
  for (let i = 0; i < n * n; i++) {
    out[i * 4] = byte(heap[i]!); out[i * 4 + 1] = byte(high[i]!);
    out[i * 4 + 2] = byte(0.5 - bx[i]! * 0.9); out[i * 4 + 3] = byte(0.5 - by[i]! * 0.9);
  }
  return out;
}

let ready: Uint8Array | null = null;

/** Works the texture out ahead of `createCloudTexture`, an octave per frame. */
export async function prepareClouds(wait: () => Promise<void> = nextFrame): Promise<void> {
  const g = cloudTexelSteps(CLOUD_TEX.size, CLOUD_TEX.seed);
  for (let r = g.next(); ; r = g.next()) {
    if (r.done === true) { ready = r.value; return; }
    await wait();
  }
}

export function createCloudTexture(): DataTexture {
  const n = CLOUD_TEX.size;
  const t = new DataTexture(ready ?? cloudTexels(), n, n, RGBAFormat, UnsignedByteType);
  ready = null;   // the texture's own now
  t.name = 'ewa:sky-clouds';
  t.wrapS = t.wrapT = RepeatWrapping;
  t.minFilter = t.magFilter = LinearFilter;
  t.generateMipmaps = false;
  t.needsUpdate = true;
  return t;
}
