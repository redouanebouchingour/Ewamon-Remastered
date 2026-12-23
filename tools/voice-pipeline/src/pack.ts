/**
 * The chosen takes as the client plays them (SPEC §40.4.9): trimmed, levelled, mono, Opus in WebM with AAC beside it, and the index
 * `voice.json` that `packages/client/src/cutscene/voiceIndex.ts` reads. Writes and removes files in `out` only.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { decodeWav, encodeM4a, encodeWav, encodeWebm, filterWav, measureLoudness, mixdown, sha256Bytes, stableStringify } from '@ewa/audio-pipeline';
import { soundSpan } from './check.js';

export const HEAD_SEC = 0.06;
export const TAIL_SEC = 0.16;
export const TARGET_LUFS = -18;
export const PEAK_DBTP = -2;
/** The limiter's own ceiling: the codecs put a few tenths of a dB back on. */
const LIMIT_DB = -2.6;
const RATE = 48000;
/** Part of the cache key: raise it when the sound of a packed clip changes. */
const PACK_VERSION = 1;

export interface PackedClip { readonly url: string; readonly urlFallback: string; readonly ms: number }
export interface VoiceIndex { readonly version: 1; readonly clips: Readonly<Record<string, PackedClip>> }
export interface PackReport { readonly clips: number; readonly made: number; readonly kept: number; readonly removed: readonly string[]; readonly bytes: number }

/** From 60 ms before the first sound to 160 ms after the last, with silence added where the take has less, and soft ends. */
export function trim(x: Float32Array, rate: number): Float32Array {
  const span = soundSpan(x, rate, 45);
  if (span === null) throw new Error('voice-pipeline: a silent take cannot be packed');
  const head = Math.round(HEAD_SEC * rate);
  const from = span.from - head;
  const out = new Float32Array(span.to - span.from + head + Math.round(TAIL_SEC * rate));
  for (let i = 0; i < out.length; i++) out[i] = x[from + i] ?? 0;
  const [a, b] = [Math.round(rate * 0.01), Math.round(rate * 0.04)];
  for (let i = 0; i < a; i++) out[i]! *= i / a;
  for (let i = 0; i < b; i++) out[out.length - 1 - i]! *= i / b;
  return out;
}

/** Brings `src` to -18 LUFS with no true peak over the limit. A limited clip loses some level, so it is measured and corrected. */
async function level(src: string, dst: string): Promise<void> {
  let gain = TARGET_LUFS - (await measureLoudness(src, TARGET_LUFS)).integrated;
  for (let i = 0; i < 4; i++) {
    await filterWav(src, dst, `volume=${gain.toFixed(3)}dB,aresample=192000,alimiter=limit=${(10 ** (LIMIT_DB / 20)).toFixed(5)}:attack=2:release=60:level=disabled:latency=1`, RATE, 1);
    const off = TARGET_LUFS - (await measureLoudness(dst, TARGET_LUFS)).integrated;
    if (Math.abs(off) < 0.1) return;
    gain += off;
  }
}

/** One take -> `<key>.webm` + `<key>.m4a` in `out`; both appear whole or not at all. */
async function packClip(take: string, key: string, out: string, work: string): Promise<PackedClip> {
  const pcm = decodeWav(readFileSync(take));
  const tmp = (ext: string): string => path.join(work, `${key}.${ext}`);
  writeFileSync(tmp('cut.wav'), encodeWav({ sampleRate: pcm.sampleRate, channels: [trim(mixdown(pcm), pcm.sampleRate)] }, 32));
  await level(tmp('cut.wav'), tmp('wav'));
  await encodeWebm(tmp('wav'), tmp('webm'), 'voice');
  await encodeM4a(tmp('wav'), tmp('m4a'), 'voice');
  const ms = Math.round((decodeWav(readFileSync(tmp('wav'))).channels[0]!.length / RATE) * 1000);
  const v = sha256Bytes(readFileSync(tmp('webm'))).slice(0, 8);
  for (const ext of ['webm', 'm4a']) writeFileSync(path.join(out, `${key}.${ext}.tmp`), readFileSync(tmp(ext)));
  for (const ext of ['webm', 'm4a']) renameSync(path.join(out, `${key}.${ext}.tmp`), path.join(out, `${key}.${ext}`));
  return { url: `/audio/voice/${key}.webm?v=${v}`, urlFallback: `/audio/voice/${key}.m4a?v=${v}`, ms };
}

export interface PackOptions {
  /** key -> the wav of its best take */
  readonly takes: ReadonlyMap<string, string>;
  /** every key of the script: a clip of any other key goes */
  readonly keys: ReadonlySet<string>;
  readonly out: string;
  readonly work: string;
  readonly jobs?: number;
}

export async function pack(o: PackOptions): Promise<PackReport> {
  mkdirSync(o.out, { recursive: true });
  const tmp = path.join(o.work, 'pack');
  mkdirSync(tmp, { recursive: true });
  const indexFile = path.join(o.out, 'voice.json');
  const cacheFile = path.join(o.work, 'packed.json');
  const json = <T>(file: string, none: T): T => (existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as T) : none);
  const old = json<VoiceIndex>(indexFile, { version: 1, clips: {} }).clips;
  /** key -> hash of the take and settings its files were made from */
  const cache = json<Record<string, string>>(cacheFile, {});
  const has = (key: string): boolean => existsSync(path.join(o.out, `${key}.webm`)) && existsSync(path.join(o.out, `${key}.m4a`));
  // a clip whose take is not on this machine stays as it is
  const clips: Record<string, PackedClip> = Object.fromEntries(Object.entries(old).filter(([k]) => o.keys.has(k) && has(k)));
  const save = (): void => {
    for (const [file, value] of [[indexFile, { version: 1, clips }], [cacheFile, cache]] as const) {
      writeFileSync(`${file}.tmp`, stableStringify(value));
      renameSync(`${file}.tmp`, file);
    }
  };

  let made = 0;
  const queue = [...o.takes].filter(([k]) => o.keys.has(k));
  const worker = async (): Promise<void> => {
    for (let next = queue.shift(); next !== undefined; next = queue.shift()) {
      const [key, take] = next;
      const hash = `${PACK_VERSION}-${sha256Bytes(readFileSync(take)).slice(0, 16)}`;
      if (cache[key] === hash && clips[key] !== undefined) continue;
      clips[key] = await packClip(take, key, o.out, tmp);
      cache[key] = hash;
      made++;
    }
  };
  try {
    await Promise.all(Array.from({ length: o.jobs ?? 3 }, worker));
  } finally {
    save();
    rmSync(tmp, { recursive: true, force: true });
  }

  const removed: string[] = [];
  let bytes = 0;
  for (const name of readdirSync(o.out).sort()) {
    const key = /^(.+)\.(?:webm|m4a)(?:\.tmp)?$/.exec(name)?.[1];
    if (key === undefined) continue;
    const file = path.join(o.out, name);
    if (clips[key] === undefined || name.endsWith('.tmp')) { rmSync(file); removed.push(name); } else bytes += readFileSync(file).byteLength;
  }
  const n = Object.keys(clips).length;
  return { clips: n, made, kept: n - made, removed, bytes };
}
