import { describe, expect, it } from 'vitest';
import { bestTake, faults, maxFrames, measure, medianF0, semitones, soundSpan } from '../src/check.js';
import type { Measure, Take } from '../src/check.js';
import { RATE, talk } from './helpers.js';

const TEXT = 'Good paper, bad light, one lamp.';     // 32 characters: 16 a second over two seconds
const check = (x: Float32Array, ref: number | null = 180): readonly string[] => faults(measure(x, RATE), TEXT, ref);

describe('pitch', () => {
  it.each([75, 110, 180, 260, 400])('finds %i Hz within a tenth of a semitone', (f0) => {
    expect(Math.abs(semitones(medianF0(talk({ f0 }), RATE)!, f0))).toBeLessThan(0.1);
  });
  it('finds none in noise or silence', () => {
    let s = 1;
    const noise = Float32Array.from({ length: RATE }, () => { s = (s * 16807) % 2147483647; return s / 2147483647 - 0.5; });
    expect(medianF0(noise, RATE)).toBeNull();
    expect(medianF0(new Float32Array(RATE), RATE)).toBeNull();
  });
});

describe('a take', () => {
  it('passes when nothing is wrong with it', () => {
    const m = measure(talk(), RATE);
    expect(faults(m, TEXT, 180)).toEqual([]);
    expect(m.from).toBeCloseTo(0.2, 1);
    expect(m.to).toBeCloseTo(2.2, 1);
    expect(m.talk).toBeCloseTo(2, 1);
  });
  it('fails on a long silence inside, not on a short one, and pauses do not count as slow', () => {
    expect(check(talk({ pause: 1 }))).toEqual([]);
    expect(check(talk({ pause: 1.4 }))).toEqual(['1.4 s of silence inside']);
  });
  it('fails when it ends in sound', () => { expect(check(talk({ tail: 0 }))).toEqual(['cut off at the end']); });
  it('fails when it clips', () => { expect(check(talk({ gain: 3 })).join()).toMatch(/clips \d+ times/); });
  it('fails at the length cap', () => {
    expect(maxFrames(TEXT)).toBe(116);
    expect(check(talk({ sec: 2, tail: 7.1 }))).toEqual(['hit the length cap']);
  });
  it('fails when it is rushed or dragged; a short line may swing further', () => {
    expect(check(talk({ sec: 1 }))).toEqual(['too fast (32.0 characters a second)']);
    expect(check(talk({ sec: 5 }))).toEqual(['too slow (6.4 characters a second)']);
    expect(faults(measure(talk({ sec: 0.8 }), RATE), 'Sit.', 180)).toEqual([]);
  });
  it('fails more than four semitones from the reference', () => {
    expect(check(talk({ f0: 220 }))).toEqual([]);
    expect(check(talk({ f0: 235 }))).toEqual(['4.6 semitones too high']);
    expect(check(talk({ f0: 140 }))).toEqual(['4.4 semitones too low']);
    expect(check(talk({ f0: 235 }), null)).toEqual([]);
  });
  it('fails when there is nothing in it', () => {
    expect(check(new Float32Array(RATE))).toEqual(['silent']);
    expect(soundSpan(new Float32Array(RATE), RATE)).toBeNull();
  });
});

describe('the best take', () => {
  const m: Measure = { sec: 3, from: 0.2, to: 2.2, gap: 0, talk: 2, clipped: 0, f0: 180 };
  const take = (file: string, o: Partial<Measure> = {}, bad: string[] = []): Take => ({ file, measure: { ...m, ...o }, faults: bad });
  it('is nearest to the reference pitch and the usual pace, among those that pass', () => {
    const pick = (...t: Take[]): string | undefined => bestTake(t, TEXT, 180, 16)?.file;
    expect(pick(take('high', { f0: 210 }), take('near', { f0: 186 }))).toBe('near');
    expect(pick(take('slow', { talk: 3 }), take('usual', { talk: 2.1 }))).toBe('usual');
    expect(pick(take('perfect', {}, ['clips 2 times']), take('fair', { f0: 200 }))).toBe('fair');
    expect(pick(take('only', {}, ['silent']))).toBeUndefined();
  });
});
