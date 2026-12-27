import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import type { PackOptions, PackReport } from '../src/pack.js';
import { voicePaths } from '../src/paths.js';
import { parseArgs, run, selectLines } from '../src/record.js';
import type { Job, Options, Report, Synth } from '../src/record.js';
import { collectScript } from '../src/script.js';
import type { ScriptLine } from '../src/script.js';
import { loadVoices } from '../src/voices.js';
import type { Voices } from '../src/voices.js';
import { talk, tempDir, wav } from './helpers.js';

const cleanups: (() => void)[] = [];
afterEach(() => { for (const c of cleanups.splice(0)) c(); });

describe('the arguments', () => {
  it('reads takes, a selection and the next time the clock says so', () => {
    const night = new Date(2026, 11, 23, 22, 0);
    expect(parseArgs(['--', '--takes', '3', '--only', 'wynn,opening', '--until', '07:00'], night)).toEqual({ takes: 3, only: ['wynn', 'opening'], until: new Date(2026, 11, 24, 7, 0).getTime(), plan: false, refs: false });
    expect(parseArgs(['--until', '23:30'], night).until).toBe(new Date(2026, 11, 23, 23, 30).getTime());
    for (const bad of [['--takes', '0'], ['--until', '25:00'], ['--fast']]) expect(() => parseArgs(bad)).toThrow(/voice-pipeline/);
  });

  it('selects a voice, or all that is said in a scene, also what an earlier scene said first', () => {
    const voices = loadVoices();
    const script = collectScript(voices);
    expect(selectLines(script, voices, ['tam']).every((l) => l.voice === 'tam')).toBe(true);
    expect(selectLines(script, voices, ['won_verdant_gym']).map((l) => l.text)).toContain("Congratulations! This is the Bloom Badge, and it's yours now. Your very first one!");
    expect(() => selectLines(script, voices, ['nobody'])).toThrow(/--only nobody/);
  });
});

describe('a recording', () => {
  const v = { language: 'English', description: 'd', ref_text: 'I kept the records. Good paper.' };
  const voices: Voices = { ann: { ...v, name: 'Ann', seed: 1 }, bob: { ...v, name: 'Bob', seed: 2 } };
  const line = (id: string, voice: string, spoken: string): ScriptLine => ({ id, voice, text: spoken, spoken, scene: 's', mood: null });
  const script = [line('ann-1', 'ann', 'Read the names in the third column.'), line('bob-1', 'bob', 'Hold the iron steady, and wait.'), line('ann-2', 'ann', 'The tea is old, but still warm.')];
  const base: Options = { takes: 2, only: [], until: null, plan: false, refs: false };

  /** counts only: pack.test.ts covers the packing itself */
  const packer = (o: PackOptions): Promise<PackReport> => Promise.resolve({ clips: o.takes.size, made: 0, kept: o.takes.size, removed: [], bytes: 0 });

  function studio(play: (j: Job) => Float32Array = () => talk()) {
    const { dir, done } = tempDir();
    cleanups.push(done);
    const made: string[] = [];
    const paths = voicePaths(dir, path.join(dir, 'public'));
    let budget = Infinity;
    const synth: Synth = (_, jobs) => {
      for (const j of jobs) {
        if (budget-- <= 0) return Promise.resolve('stopped');
        writeFileSync(j.file, wav(play(j)));
        made.push(path.basename(j.file).replace(/\.[0-9a-f]{8}/, ''));
      }
      return Promise.resolve('done');
    };
    const go = async (o: Partial<Options> = {}, clips = Infinity, cast = voices): Promise<Report> => { budget = clips; made.length = 0; return (await run({ ...base, ...o }, { paths, voices: cast, script, synth, pack: packer, say: () => undefined }))!; };
    return { dir, paths, made, go };
  }

  it('makes voices, then every line once before any line twice, and has nothing left to do the next time', async () => {
    const s = studio();
    const r = await s.go();
    expect(s.made).toEqual(['ann.wav', 'bob.wav', 'ann-1.t1.wav', 'bob-1.t1.wav', 'ann-2.t1.wav', 'ann-1.t2.wav', 'bob-1.t2.wav', 'ann-2.t2.wav']);
    expect(r).toMatchObject({ end: 'done', open: [], missing: 0, pack: { clips: 3 } });
    expect((await s.go()).pack.clips).toBe(3);
    expect(s.made).toEqual([]);
    // settled lines are not recorded again for more takes either
    await s.go({ takes: 4 });
    expect(s.made).toEqual([]);
  });

  it('goes on where it was stopped, and what was recorded is already in the game', async () => {
    const s = studio();
    expect(await s.go({}, 4)).toMatchObject({ end: 'stopped', missing: 1, pack: { clips: 2 } });
    expect(await s.go()).toMatchObject({ end: 'done', missing: 0, pack: { clips: 3 } });
    expect(s.made).toEqual(['ann-2.t1.wav', 'ann-1.t2.wav', 'bob-1.t2.wav', 'ann-2.t2.wav']);
  });

  it('tries a failed line once more, then lists it; more takes give it new seeds', async () => {
    const seeds: number[] = [];
    const s = studio((j) => { if (j.id !== 'bob-1') return talk(); seeds.push(j.seed); return j.seed === 203 ? talk() : talk({ f0: 300 }); });
    const r = await s.go();
    expect(s.made.filter((m) => m.startsWith('bob-1'))).toEqual(['bob-1.t1.wav', 'bob-1.t2.wav', 'bob-1.r1.wav']);
    expect(r.open.map((l) => l.id)).toEqual(['bob-1']);
    expect(r.open[0]!.takes[0]!.faults).toEqual(['8.8 semitones too high']);
    expect(r.pack.clips).toBe(2);
    await s.go();
    expect(s.made).toEqual([]);
    expect((await s.go({ takes: 3 })).open).toEqual([]);
    expect(s.made).toEqual(['bob-1.t3.wav']);
    expect(new Set(seeds).size).toBe(4);
  });

  it('gives a voice with a bad reference another one, and records in that', async () => {
    const refs = new Set<string>();
    const s = studio((j) => { if (j.ref !== undefined) refs.add(path.basename(j.ref)); return j.id === 'ann' && j.seed === 1 ? talk({ tail: 0 }) : talk(); });
    await s.go({ only: [] });
    expect(s.made.slice(0, 3)).toEqual(['ann.wav', 'bob.wav', 'ann.r1.wav']);
    expect([...refs].some((f) => /^ann\.[0-9a-f]{8}\.r1\.wav$/.test(f))).toBe(true);
    expect([...refs].some((f) => /^ann\.[0-9a-f]{8}\.wav$/.test(f))).toBe(false);
  });

  it('takes over an auditioned reference while the voice is the same, and records a changed voice anew', async () => {
    const s = studio();
    mkdirSync(path.join(s.dir, 'output', 'refs'), { recursive: true });
    writeFileSync(path.join(s.dir, 'voices.json'), JSON.stringify(voices));
    writeFileSync(path.join(s.dir, 'output', 'refs', 'ann.wav'), wav(talk({ f0: 170 })));
    await s.go({ takes: 1 });
    expect(s.made[0]).toBe('bob.wav');
    expect(s.made).not.toContain('ann.wav');
    await s.go({ takes: 1 }, Infinity, { ...voices, ann: { ...voices['ann']!, seed: 9 } });
    expect(s.made).toEqual(['ann.wav', 'ann-1.t1.wav', 'ann-2.t1.wav']);
    expect(existsSync(path.join(s.dir, 'output', 'refs', 'ann.wav'))).toBe(true);
    expect(JSON.parse(readFileSync(path.join(s.paths.work, 'report.json'), 'utf8'))).toMatchObject({ end: 'done' });
  });

  it('a broken file is a failed take, not a crash', async () => {
    const s = studio();
    await s.go({ takes: 1 });
    const f = readdirSync(s.paths.takes).find((n) => n.startsWith('ann-1'))!;
    writeFileSync(path.join(s.paths.takes, f), 'RIFF');
    writeFileSync(path.join(s.paths.work, 'accepted.json'), '{}');
    const r = await s.go({ takes: 1 });
    expect(s.made).toEqual(['ann-1.r1.wav']);
    expect(r.open).toEqual([]);
  });
});
