import { describe, expect, it } from 'vitest';
import type { WebGPURenderer } from 'three/webgpu';
import { GPU_CLOCK_EVERY, GpuClock, busyMs } from '../src/gpuClock.js';

/** A device whose passes take what `ms` says; `flush` lets the read back arrive. */
function rig(ms: readonly number[], features: readonly string[] = ['timestamp-query']) {
  const ticks = new BigUint64Array(96);
  let t = 5_000_000n;
  ms.forEach((m, i) => { ticks[i * 2] = t; t += BigInt(Math.round(m * 1e6)); ticks[i * 2 + 1] = t; t += 3_000_000n; });
  let submits = 0;
  const buffer = { mapAsync: () => Promise.resolve(), getMappedRange: (o: number, n: number) => ticks.buffer.slice(o, o + n), unmap: () => undefined, destroy: () => undefined };
  const device = {
    features: new Set(features), queue: { submit: () => { submits++; } }, createQuerySet: () => ({ destroy: () => undefined }), createBuffer: () => buffer,
    createCommandEncoder: () => ({ resolveQuerySet: () => undefined, copyBufferToBuffer: () => undefined, finish: () => ({}) }),
  };
  const backend = { device, trackTimestamp: false, initTimestampQuery: (_t: string, _u: string, _d: { timestampWrites?: unknown }): void => undefined };
  const clock = GpuClock.create({ backend } as unknown as WebGPURenderer);
  const frame = (passes: number): unknown[] => {
    clock!.begin();
    const seen = Array.from({ length: passes }, () => { const d: { timestampWrites?: unknown } = { timestampWrites: 'of an earlier frame' }; backend.initTimestampQuery('render', 'r', d); return d.timestampWrites; });
    clock!.end();
    return seen;
  };
  return { clock, frame, submits: () => submits, flush: async () => { for (let i = 0; i < 4; i++) await Promise.resolve(); } };
}

describe('the GPU clock', () => {
  it('times one frame in a few and leaves the passes of the others alone', async () => {
    const r = rig([1.5, 20, 2.5]);
    for (let i = 1; i < GPU_CLOCK_EVERY; i++) expect(r.frame(3)).toEqual([undefined, undefined, undefined]);
    expect(r.submits()).toBe(0);
    const timed = r.frame(3) as { beginningOfPassWriteIndex: number; endOfPassWriteIndex: number }[];
    expect(timed.map((w) => [w.beginningOfPassWriteIndex, w.endOfPassWriteIndex])).toEqual([[0, 1], [2, 3], [4, 5]]);
    expect(r.clock!.readings).toBe(0);
    await r.flush();
    expect(r.clock!.readings).toBe(1);
    expect(r.clock!.ms).toBeCloseTo(24, 6);   // the passes, not the waits between them
  });

  it('is absent without timestamps, and drops a reading of a clock that jumped', () => {
    expect(rig([1], []).clock).toBeNull();
    expect(busyMs(new BigUint64Array([10n, 5n]), 1)).toBeNull();
    expect(busyMs(new BigUint64Array([0n, 2_000_000_000_000n]), 1)).toBeNull();
    expect(busyMs(new BigUint64Array(2), 0)).toBeNull();
  });

  it('counts the time passes share once, and the waits between them never', () => {
    const at = (...ms: number[]): BigUint64Array => new BigUint64Array(ms.map((m) => 5_000_000_000n + BigInt(Math.round(m * 1e6))));
    expect(busyMs(at(0, 4, 4, 9), 2)).toBeCloseTo(9, 6);            // one after the other
    expect(busyMs(at(0, 6, 2, 9), 2)).toBeCloseTo(9, 6);            // through each other
    expect(busyMs(at(0, 10, 2, 5, 6, 8), 3)).toBeCloseTo(10, 6);    // inside another
    expect(busyMs(at(5, 9, 0, 6, 12, 14), 3)).toBeCloseTo(11, 6);   // out of order, then a wait of 3
    // ten passes that all take the whole frame: 12 ms, where the sum said 120
    expect(busyMs(at(...Array.from({ length: 10 }, () => [0, 12]).flat()), 10)).toBeCloseTo(12, 6);
  });
});
