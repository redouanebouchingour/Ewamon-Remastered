/** A loop closes whatever the decoder did to its ends (audio/loopSeam.ts): Chrome drops the first 24 samples of a webm, Safari's AAC has silence behind it. */
import { describe, expect, it } from 'vitest';
import { SEAM_S, closeLoop } from '../src/audio/loopSeam';

const SR = 48000;
/** half a second of a wave that meets itself: `skip` samples lost in front, `tail` of nothing behind */
function decoded(skip: number, tail: number): { buf: AudioBuffer; x: Float32Array } {
  const n = SR / 2;
  const x = new Float32Array(n - skip + tail);
  for (let i = 0; i < n - skip; i++) { const p = ((i + skip) / n) * Math.PI * 2; x[i] = 0.5 * Math.sin(p * 40) + 0.3 * Math.sin(p * 173 + 1); }
  return { x, buf: { length: x.length, duration: x.length / SR, sampleRate: SR, numberOfChannels: 1, getChannelData: () => x } as unknown as AudioBuffer };
}
const step = (x: Float32Array): number => { let m = 0; for (let i = 1; i < 4000; i++) m = Math.max(m, Math.abs(x[i]! - x[i - 1]!)); return m; };

describe('closeLoop', () => {
  it('the end meets the beginning again, though its first samples are gone', () => {
    const { buf, x } = decoded(24, 0);
    const usual = step(x);
    expect(Math.abs(x[0]! - x[x.length - 1]!)).toBeGreaterThan(5 * usual);          // what one heard: a click
    const end = Math.round(closeLoop(buf, 0.5) * SR);
    expect(end).toBe(x.length - SEAM_S * SR);
    expect(Math.abs(x[0]! - x[end - 1]!)).toBeLessThan(1.5 * usual);
    expect(step(x)).toBeLessThan(2 * usual);
  });

  it('leaves out what a decoder put behind the loop', () => {
    const { buf, x } = decoded(0, 700);
    const end = Math.round(closeLoop(buf, 0.5) * SR);
    expect(end).toBe(SR / 2 - SEAM_S * SR);
    expect(Math.abs(x[0]! - x[end - 1]!)).toBeLessThan(0.05);
  });

  it('is done once: the same file comes back for the next brook', () => {
    const { buf, x } = decoded(24, 0);
    const end = closeLoop(buf, 0.5);
    const was = x.slice();
    expect(closeLoop(buf, 0.5)).toBe(end);
    expect(x).toEqual(was);
  });
});
