/**
 * Sfx loops (`loop: true`) and `process --only`: a loop is asked for one cross-fade longer than it plays, is only cut by
 * the ingest, and its file decodes to exactly the loop; a partial run writes the jobs it was asked for and leaves every
 * other file and manifest entry as it was, a clip somebody added by hand included. Sources are synthesised here.
 */
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { creditRows } from '../src/credits.js';
import { checkFfmpeg, decodeToPcm } from '../src/ffmpeg.js';
import { cutLoop, prepareCc0, rms, runIngest } from '../src/ingest.js';
import { expandJobs } from '../src/jobs.js';
import { stableStringify } from '../src/json.js';
import type { AudioManifest, ProcessedClip } from '../src/output-manifest.js';
import { mergeSfx } from '../src/output-manifest.js';
import type { IngestPaths } from '../src/paths.js';
import { mulberry32 } from '../src/placeholder.js';
import { listFiles, runProcess } from '../src/process.js';
import type { AudioSourceManifest, SfxSpec } from '../src/schema.js';
import { SFX_LOOP_FADE_SEC, validateSourceManifest } from '../src/schema.js';
import { CC0_PROVIDER, classifyJobs, validateSources } from '../src/sources.js';
import { encodeWav } from '../src/wav.js';
import { SR, TINY_VALIDATE, tempPaths, tinyManifest } from './helpers.js';

const FF = checkFfmpeg();
const FF_REASON = FF.ok ? '' : ` (SKIPPED: ffmpeg unavailable, ${FF.reason ?? 'unknown'})`;
const cleanups: (() => void)[] = [];
afterAll(() => cleanups.forEach((c) => c()));

const LOOP_SEC = 3;
const quiet = (): void => undefined;
const loopSpec = (over: Partial<SfxSpec> = {}, durationSec = LOOP_SEC): SfxSpec => ({
  id: 'loop_wind', bus: 'sfx', variants: 1, loop: true, gainDb: -10, maxConcurrent: 1,
  prompt: { text: 'Fixture loop, an even noise that repeats without a seam.', seed: 3, durationSec, instrumental: true }, ...over,
});
const withLoop = (spec: SfxSpec): AudioSourceManifest => {
  const m = tinyManifest();
  return { ...m, sfx: [...m.sfx, spec] };
};
const manifest = validateSourceManifest(withLoop(loopSpec()), TINY_VALIDATE);

function noise(sec: number, seed: number): Float32Array {
  const rnd = mulberry32(seed);
  const out = new Float32Array(Math.round(sec * SR));
  let y = 0;
  for (let i = 0; i < out.length; i++) out[i] = (y += 0.2 * (rnd() * 2 - 1 - y)) * 0.6;
  return out;
}

describe('sfx loops in the source manifest', () => {
  it('may last 20 s, with one variant on the sfx bus; a one-shot keeps its 4 s', () => {
    expect(() => validateSourceManifest(withLoop(loopSpec({}, 20)), TINY_VALIDATE)).not.toThrow();
    expect(() => validateSourceManifest(withLoop(loopSpec({}, 21)), TINY_VALIDATE)).toThrow(/loop_wind: durationSec 21 > 20/);
    expect(() => validateSourceManifest(withLoop(loopSpec({ loop: undefined }, 14)), TINY_VALIDATE)).toThrow(/durationSec 14 > 4/);
    expect(() => validateSourceManifest(withLoop(loopSpec({ variants: 2 })), TINY_VALIDATE)).toThrow(/one variant/);
    expect(() => validateSourceManifest(withLoop(loopSpec({ id: 'ui_loop', bus: 'ui' })), TINY_VALIDATE)).toThrow(/sfx bus/);
  });

  it('is generated one cross-fade longer than it plays', () => {
    const job = expandJobs(manifest, CC0_PROVIDER, '/c').find((j) => j.id === 'sfx/loop_wind_1')!;
    expect(job.meta.loop).toBe(true);
    expect(job.prompt.durationSec).toBe(LOOP_SEC + SFX_LOOP_FADE_SEC);
    const hit = expandJobs(manifest, CC0_PROVIDER, '/c').find((j) => j.id === 'sfx/hit_normal_1')!;
    expect([hit.meta.loop, hit.prompt.durationSec]).toEqual([false, 0.45]);
  });

  it('cutLoop cuts without a fade and refuses a source that is too short', () => {
    const x = noise(5, 1);
    const out = cutLoop([x], SR, 4)[0]!;
    expect(out.length).toBe(4 * SR);
    expect(out[out.length - 1]).toBe(x[4 * SR - 1]);
    expect(() => cutLoop([x], SR, 6)).toThrow(/needs 6 s/);
  });
});

describe('credits of a synthesised sound', () => {
  it('an entry with an empty `parts` credits nobody', () => {
    const credit = { licence: 'CC0-1.0', author: 'x', url: 'https://example.org' };
    const loaded = validateSources({ 'sfx/hit_normal_1': { file: 'mix/a.wav', ...credit, parts: [] }, 'sfx/ui_click_1': { file: 'b.wav', ...credit } }, manifest);
    expect(loaded.problems).toEqual([]);
    expect(creditRows(loaded.entries, classifyJobs(manifest, loaded.entries)).map((r) => r.file)).toEqual(['b.wav']);
  });
});

describe('mergeSfx', () => {
  const ref = (h: string) => ({ url: `/audio/sfx/${h}.webm`, urlFallback: `/audio/sfx/${h}.m4a`, durationSec: 1, bytes: 1, hash: h });
  const clip = (id: string, h: string): [string, ProcessedClip] => [id, { id, ref: ref(h), loop: null }];
  const existing: AudioManifest = {
    version: 1, builtAt: 'old', themes: {}, ambience: {}, zoneThemes: { mirevale: 'grove' },
    sfx: { hit_normal: { clips: [ref('a1'), ref('a2')], gainDb: -6, bus: 'sfx', maxConcurrent: 2 }, by_hand: { clips: [ref('h')], gainDb: -4, bus: 'ui', maxConcurrent: 1 } },
  };

  it('replaces the variant that was processed and keeps its siblings and everything unknown', () => {
    const out = mergeSfx(existing, manifest, new Map([clip('sfx/hit_normal_2', 'b2')]), 'new');
    expect(out.builtAt).toBe('new');
    expect(out.sfx.hit_normal!.clips.map((c) => c.hash)).toEqual(['a1', 'b2']);
    expect(out.sfx.by_hand).toBe(existing.sfx.by_hand);
    expect(out.zoneThemes).toBe(existing.zoneThemes);
  });

  it('refuses an id with a variant nobody ever processed', () => {
    expect(() => mergeSfx({ ...existing, sfx: {} }, manifest, new Map([clip('sfx/hit_normal_2', 'b2')]), 'new')).toThrow(/sfx\/hit_normal_1/);
  });
});

describe.skipIf(!FF.ok)(`a loop and a partial run, end to end${FF_REASON}`, () => {
  const t = tempPaths('ewa-audio-only-');
  cleanups.push(t.cleanup);
  const ingest: IngestPaths = { sources: path.join(t.root, 'sources.json'), cc0Dir: path.join(t.root, 'cc0'), licences: path.join(t.root, 'licenses'), credits: path.join(t.root, 'CREDITS.md') };
  const credit = { licence: 'CC0-1.0', author: 'Test Author', url: 'https://example.org/pack' };
  const wav = (name: string, x: Float32Array): void => {
    mkdirSync(ingest.cc0Dir, { recursive: true });
    writeFileSync(path.join(ingest.cc0Dir, name), encodeWav({ sampleRate: SR, channels: [x] }, 16));
  };
  const text = (): string => readFileSync(path.join(t.out, 'manifest.json'), 'utf8');
  const run = async (builtAt: string, only?: readonly string[]) => {
    const res = prepareCc0(manifest, ingest);
    return runProcess({ manifest: res.manifest, salts: res.salts, providerName: CC0_PROVIDER, paths: t, placeholders: only === undefined, builtAt, jobs: 3, log: quiet, only });
  };

  it('refuses to run partially before there is a manifest to merge into', async () => {
    await expect(run('x', ['sfx/hit_'])).rejects.toThrow(/run a full process first/);
  });

  it('the loop\'s file decodes to exactly the loop, and its two ends meet', async () => {
    wav('wind.wav', noise(4.5, 11));
    wav('hit.wav', noise(0.4, 12));
    writeFileSync(ingest.sources, JSON.stringify({ 'sfx/loop_wind_1': { file: 'wind.wav', ...credit }, 'sfx/hit_normal_1': { file: 'hit.wav', ...credit } }));
    expect((await runIngest({ manifest, paths: t, ingest, log: quiet, credits: false })).report.failed).toEqual([]);
    const r = await run('2026-12-25T00:00:00.000Z');
    expect(r.report.rejected).toEqual([]);
    const entry = r.manifest!.sfx.loop_wind!;
    expect(entry.loop).toBe(true);
    expect('loop' in r.manifest!.sfx.hit_normal!).toBe(false);
    expect(entry.clips[0]!.durationSec).toBe(LOOP_SEC);
    const x = (await decodeToPcm(path.join(t.out, 'sfx', 'loop_wind_1.webm'), SR, 1))[0]!;
    expect(x.length).toBe(LOOP_SEC * SR);
    // no dip and no bump over the joined ends: 40 ms across the seam is as loud as the whole
    const w = Math.round(0.02 * SR);
    const seam = Float32Array.from([...x.slice(-w), ...x.slice(0, w)]);
    expect(Math.abs(20 * Math.log10(rms([seam]) / rms([x])))).toBeLessThan(3);
  }, 240_000);

  it('process --only writes the asked jobs and leaves every other file and entry as it was', async () => {
    // a clip added by hand, outside the pipeline
    writeFileSync(path.join(t.out, 'sfx', 'by_hand.mp3'), 'not from the pipeline');
    const before = JSON.parse(text()) as AudioManifest & { sfx: Record<string, unknown> };
    before.sfx.by_hand = { bus: 'ui', clips: [{ bytes: 21, durationSec: 1, hash: 'h', url: '/audio/sfx/by_hand.mp3', urlFallback: '/audio/sfx/by_hand.mp3' }], gainDb: -4, maxConcurrent: 1 };
    writeFileSync(path.join(t.out, 'manifest.json'), stableStringify(before));
    const old = text();
    const files = listFiles(t.out);
    const stamp = new Map(files.map((f) => [f, statSync(path.join(t.out, f)).mtimeMs]));
    const report = JSON.parse(readFileSync(path.join(t.qa, 'process-report.json'), 'utf8')) as { clips: number; themes: object; placeholders: string[] };

    wav('hit.wav', noise(0.3, 99));
    await runIngest({ manifest, paths: t, ingest, log: quiet, credits: false, only: ['sfx/hit_'] });
    const r = await run('2026-12-25T01:00:00.000Z', ['sfx/hit_']);
    expect(r.report.clips).toBe(2);

    expect(listFiles(t.out)).toEqual(files);
    const touched = files.filter((f) => statSync(path.join(t.out, f)).mtimeMs !== stamp.get(f));
    expect(touched).toEqual(['manifest.json', 'sfx/hit_normal_1.m4a', 'sfx/hit_normal_1.webm', 'sfx/hit_normal_2.m4a', 'sfx/hit_normal_2.webm']);
    // the manifest differs in builtAt and hit_normal, and nowhere else
    const now = JSON.parse(text()) as { builtAt: string; sfx: Record<string, unknown> };
    expect(now.builtAt).toBe('2026-12-25T01:00:00.000Z');
    expect(now.sfx.hit_normal).not.toEqual(before.sfx.hit_normal);
    now.builtAt = before.builtAt;
    now.sfx.hit_normal = before.sfx.hit_normal;
    expect(stableStringify(now)).toBe(old);
    // the report keeps what the full run said about the rest
    const after = JSON.parse(readFileSync(path.join(t.qa, 'process-report.json'), 'utf8')) as typeof report;
    expect(after.clips).toBe(report.clips);
    expect(after.themes).toEqual(report.themes);
    expect(after.placeholders).toEqual(report.placeholders);
  }, 120_000);

  it('takes sfx and ui jobs only, and says so when nothing matches', async () => {
    await expect(run('x', ['themes/grove'])).rejects.toThrow(/needs a full process run/);
    await expect(run('x', ['sfx/nope'])).rejects.toThrow(/no job id starts with 'sfx\/nope'/);
  });
});
