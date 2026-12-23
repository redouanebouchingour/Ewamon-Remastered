import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { encodeWav } from '@ewa/audio-pipeline';

export const RATE = 24000;

/** Something like speech: a buzz at `f0` in syllables of 160 ms, silence before and after, one pause in the middle. */
export function talk(o: { f0?: number; sec?: number; lead?: number; tail?: number; pause?: number; gain?: number } = {}): Float32Array {
  const { f0 = 180, sec = 2, lead = 0.2, tail = 0.2, pause = 0, gain = 0.3 } = o;
  const x = new Float32Array(Math.round((lead + sec + pause + tail) * RATE));
  for (let i = 0; i < Math.round(sec * RATE); i++) {
    const t = i / RATE;
    const at = Math.round((lead + t + (t > sec / 2 ? pause : 0)) * RATE);
    let s = 0;
    for (let h = 1; h <= 12; h++) s += Math.sin(2 * Math.PI * f0 * h * t) / h;
    x[at] = Math.max(-1, Math.min(1, s * gain * (0.55 + 0.45 * Math.cos((2 * Math.PI * t) / 0.16))));
  }
  return x;
}
export const wav = (x: Float32Array): Uint8Array => encodeWav({ sampleRate: RATE, channels: [x] });

export function tempDir(): { dir: string; done: () => void } {
  const dir = mkdtempSync(path.join(tmpdir(), 'ewa-voice-'));
  return { dir, done: () => rmSync(dir, { recursive: true, force: true }) };
}
