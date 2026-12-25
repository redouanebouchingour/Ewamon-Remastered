/**
 * Closes a loop in the buffer itself. The files are seamless, but Chrome drops the first 24 samples of every webm it decodes (measured 2026-12-25: a WebM's lead-in is
 * cut a little too long), so that the last sample no longer meets the first: a click once a minute under a wood. Whatever the decoder did, the end is laid over the
 * beginning for a moment, and the loop turns where that begins.
 */
export const SEAM_S = 0.02;

const closed = new WeakMap<AudioBuffer, number>();

/** Blends `buf` once and says where its loop ends (s). `lengthS`: the loop in the file; what a decoder put behind it stays out. */
export function closeLoop(buf: AudioBuffer, lengthS: number): number {
  const done = closed.get(buf);
  if (done !== undefined) return done;
  const end = Math.min(buf.length, lengthS > 0 ? Math.round(lengthS * buf.sampleRate) : buf.length);
  const n = Math.min(Math.round(SEAM_S * buf.sampleRate), end >> 2);
  const turn = end - n;
  for (let c = 0; c < buf.numberOfChannels; c++) {
    const x = buf.getChannelData(c);
    // equal power: wind and water at two moments have nothing to do with each other
    for (let i = 0; i < n; i++) { const u = ((i + 0.5) / n) * (Math.PI / 2); x[i] = x[turn + i]! * Math.cos(u) + x[i]! * Math.sin(u); }
  }
  closed.set(buf, turn / buf.sampleRate);
  return turn / buf.sampleRate;
}
