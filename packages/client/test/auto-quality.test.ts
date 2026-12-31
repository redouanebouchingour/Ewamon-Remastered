import { describe, expect, it } from 'vitest';
import { QUALITY_PROFILES } from '@ewa/render';
import { JUDGE_WINDOWS, QualityJudge, chosenQuality, costOn, judge, keepQuality } from '../src/scene/autoQuality';
import type { FrameWindow } from '../src/scene/frameGovernor';

const win = (gpuMs: number | null, cpuMs = 4, scale = 1): FrameWindow => ({ gpuMs, cpuMs, late: 0, periodMs: 16.7, scale, slow: false });

describe('auto quality', () => {
  it('a strong card that was guessed low goes up, a weak one that was guessed high comes down, a fitting one stays', () => {
    expect(judge('medium', 2, 4, 1)).toBe('high');
    expect(judge('low', 1.5, 4, 1)).toBe('high');
    expect(judge('high', 40, 4, 1)).toBe('low');
    expect(judge('high', 18, 4, 1)).toBe('medium');
    expect(judge('low', 14, 6, 1)).toBe('low');
    expect(judge('medium', 10, 6, 1)).toBe('medium');
    expect(judge('high', 12, 6, 1)).toBe('high');
  });

  it('never swings: what a judgement chose, the next one keeps', () => {
    for (const from of ['low', 'medium', 'high'] as const) for (let ms = 0.5; ms < 60; ms += 0.5) for (const dpr of [1, 1.25, 2]) {
      const to = judge(from, ms, 4, dpr);
      expect(judge(to, costOn(ms, from, to, dpr), 4, dpr), `${from} ${ms} ms at ${dpr}`).toBe(to);
    }
  });

  it('a busy main thread is never given more to draw', () => expect(judge('medium', 1, 12, 1)).toBe('medium'));

  it('a sharp display counts: the presets above low draw more of its pixels', () => {
    expect(costOn(4, 'low', 'high', 2) / costOn(4, 'low', 'high', 1)).toBeCloseTo(QUALITY_PROFILES.high.pixelRatioCap ** 2, 6);
    expect(judge('low', 3.5, 4, 1)).toBe('high');
    expect(judge('low', 3.5, 4, 2)).toBe('medium');
  });

  it('a minute of windows is one verdict, at full scale; windows without a clock are none', () => {
    const j = new QualityJudge();
    for (let i = 0; i < JUDGE_WINDOWS * 2; i++) expect(j.add(win(null), 'high', 1)).toBeNull();
    for (let i = 0; i < JUDGE_WINDOWS - 1; i++) expect(j.add(win(13, 4, 0.7), 'high', 1)).toBeNull();
    expect(j.add(win(13, 4, 0.7), 'high', 1), '13 ms at 0.7 is 21 at full scale').toBe('low');
    expect(j.add(win(2), 'low', 1), 'the next minute starts empty').toBeNull();
  });

  it('is kept per adapter, and a broken store is no store', () => {
    const m = new Map<string, string>();
    const store = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
    expect(chosenQuality('amd rdna-2', 'medium', store)).toBe('medium');
    keepQuality('amd rdna-2', 'high', store);
    expect(chosenQuality('amd rdna-2', 'medium', store)).toBe('high');
    expect(chosenQuality('intel gen-12lp', 'low', store)).toBe('low');
    for (const k of m.keys()) m.set(k, '{');
    expect(chosenQuality('amd rdna-2', 'medium', store)).toBe('medium');
    expect(chosenQuality('x', 'low', null)).toBe('low');
  });

  it('does not read what the old GPU clock judged', () => {
    const m = new Map([['ewa.autoquality.v1', JSON.stringify({ adapter: 'apple metal-3', quality: 'low' })]]);
    const store = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
    expect(chosenQuality('apple metal-3', 'medium', store)).toBe('medium');
    keepQuality('apple metal-3', 'high', store);
    expect(chosenQuality('apple metal-3', 'medium', store)).toBe('high');
  });
});
