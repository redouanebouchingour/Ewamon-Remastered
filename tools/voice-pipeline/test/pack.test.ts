import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { checkFfmpeg, measureLoudness } from '@ewa/audio-pipeline';
import { HEAD_SEC, PEAK_DBTP, TAIL_SEC, TARGET_LUFS, pack, trim } from '../src/pack.js';
import type { VoiceIndex } from '../src/pack.js';
import { RATE, talk, tempDir, wav } from './helpers.js';

const cleanups: (() => void)[] = [];
afterEach(() => { for (const c of cleanups.splice(0)) c(); });

describe('trim', () => {
  it.each([[1, 1], [0, 0], [0.02, 0.5]])('leaves 60 ms and 160 ms around the sound (%f s, %f s in the take)', (lead, tail) => {
    const x = trim(talk({ sec: 1, lead, tail }), RATE);
    expect(x.length / RATE).toBeCloseTo(1 + HEAD_SEC + TAIL_SEC, 1);
    expect(Math.abs(x[0]!) + Math.abs(x[x.length - 1]!)).toBe(0);
  });
});

describe.skipIf(!checkFfmpeg().ok)('pack', () => {
  it('writes both formats at one loudness under the peak limit, keeps what did not change and drops what left the script', async () => {
    const { dir, done } = tempDir();
    cleanups.push(done);
    const out = path.join(dir, 'voice');
    const file = (name: string, x: Float32Array): string => { const f = path.join(dir, name); writeFileSync(f, wav(x)); return f; };
    // one of them has peaks far over its loudness, so it needs the limiter
    const spiky = talk({ f0: 120, gain: 0.05 });
    for (let i = 6000; i < spiky.length - 6000; i += 3000) for (let j = 0; j < 40; j++) spiky[i + j] = 0.9 * Math.sin((Math.PI * j) / 40);
    const takes = new Map([['a-1', file('a.wav', talk())], ['b-2', file('b.wav', spiky)]]);
    const go = (keys: string[], t = takes) => pack({ takes: t, keys: new Set(keys), out, work: dir });
    const index = (): VoiceIndex => JSON.parse(readFileSync(path.join(out, 'voice.json'), 'utf8')) as VoiceIndex;

    expect(await go(['a-1', 'b-2'])).toMatchObject({ clips: 2, made: 2, kept: 0, removed: [] });
    expect(readdirSync(out).sort()).toEqual(['a-1.m4a', 'a-1.webm', 'b-2.m4a', 'b-2.webm', 'voice.json']);
    const clip = index().clips['a-1']!;
    expect(clip.url).toMatch(/^\/audio\/voice\/a-1\.webm\?v=[0-9a-f]{8}$/);
    expect(clip.urlFallback).toMatch(/^\/audio\/voice\/a-1\.m4a\?v=/);
    expect(Math.abs(clip.ms - 2220)).toBeLessThan(40);
    for (const f of ['a-1.webm', 'a-1.m4a', 'b-2.webm', 'b-2.m4a']) {
      const l = await measureLoudness(path.join(out, f), TARGET_LUFS);
      expect(Math.abs(l.integrated - TARGET_LUFS), f).toBeLessThan(0.7);
      expect(l.truePeak, f).toBeLessThanOrEqual(PEAK_DBTP);
    }

    const before = readFileSync(path.join(out, 'voice.json'), 'utf8');
    expect(await go(['a-1', 'b-2'])).toMatchObject({ made: 0, kept: 2 });
    expect(readFileSync(path.join(out, 'voice.json'), 'utf8')).toBe(before);

    // the take of a-1 is not on this machine: its clip stays; b-2 is no longer said
    writeFileSync(path.join(dir, 'beside.webm'), 'not ours');
    expect(await go(['a-1'], new Map())).toMatchObject({ clips: 1, made: 0, removed: ['b-2.m4a', 'b-2.webm'] });
    expect(Object.keys(index().clips)).toEqual(['a-1']);
    expect(existsSync(path.join(dir, 'beside.webm'))).toBe(true);
  });
});
