/** `bodyVOf` and `feetVOf`: how much of a cell's height a creature fills and where it stands (the renderer sizes and grounds the card by them). */
import { describe, expect, it } from 'vitest';
import { bodyVOf, feetVOf } from '../src/pipeline.js';
import { createRgba } from '../src/types.js';

function cell(rows: readonly [number, number], alpha: number) {
  const img = createRgba(16, 100);
  for (let y = rows[0]; y <= rows[1]; y++) img.data[(y * 16 + 8) * 4 + 3] = alpha;
  return img;
}

describe('bodyVOf', () => {
  it('spans the opaque rows only (the atlas binarises alpha at 128)', () => {
    expect(bodyVOf(cell([10, 91], 255))).toBe(0.82);
    expect(bodyVOf(cell([10, 91], 127))).toBe(0);
    expect(bodyVOf(createRgba(16, 100))).toBe(0);
  });
});

describe('feetVOf', () => {
  it('is the lowest opaque row, and the pipeline\'s 0.08 for a sprite that stands there', () => {
    expect(feetVOf(cell([10, 91], 255))).toBe(0.08);
    expect(feetVOf(cell([22, 79], 255))).toBe(0.2);          // what was under it was too faint for the atlas
    expect(feetVOf(createRgba(16, 100))).toBe(0.08);
  });
});
