/**
 * What a frame costs the GPU, in a player's own game (frame rate, 2026-12-24; IMPLEMENTATION-NOTES "A frame on a laptop"). three's
 * own timestamps (`trackTimestamp`) time every frame, allocate as they go and switch the background compiles off; this times
 * one frame in `EVERY`, into buffers made once, and keeps the last reading. The client's frame governor steers by it: the
 * time between two frames cannot tell a frame that just fits from one with room to spare, and says nothing about who was late.
 *
 * The time at least one pass was running, not the span from the first to the last: between two passes the GPU waits for the main
 * thread. And not the sum of the passes: a tile-based GPU (Apple) runs them through each other, and the sum read 100 ms for a frame of 12.
 */
import type { WebGPURenderer } from 'three/webgpu';

/** One frame in this many is timed. */
export const GPU_CLOCK_EVERY = 6;
/** Passes timed per frame (a frame has about ten; a bake of the sky some twenty more). */
const MAX_PASSES = 48;
/** A pass longer than this (ms) is a clock that jumped (some drivers reset it with the power state). */
const NONSENSE_MS = 1000;

// the parts of WebGPU used here (the workspace carries no `@webgpu/types`), and its flag values
interface QuerySet { destroy(): void }
interface Buffer { mapAsync(mode: number, offset: number, size: number): Promise<void>; getMappedRange(offset: number, size: number): ArrayBuffer; unmap(): void; destroy(): void }
interface Encoder {
  resolveQuerySet(set: QuerySet, first: number, count: number, to: Buffer, offset: number): void;
  copyBufferToBuffer(from: Buffer, fromOffset: number, to: Buffer, toOffset: number, size: number): void;
  finish(): unknown;
}
interface Device {
  readonly features: { has(name: string): boolean };
  readonly queue: { submit(commands: readonly unknown[]): void };
  createQuerySet(d: { readonly label: string; readonly type: 'timestamp'; readonly count: number }): QuerySet;
  createBuffer(d: { readonly label: string; readonly size: number; readonly usage: number }): Buffer;
  createCommandEncoder(d: { readonly label: string }): Encoder;
}
const USAGE = Object.freeze({ mapRead: 0x1, copySrc: 0x4, copyDst: 0x8, queryResolve: 0x200 });
const MAP_READ = 1;

interface PassWrites { readonly querySet: QuerySet; readonly beginningOfPassWriteIndex: number; readonly endOfPassWriteIndex: number }
interface BackendLike { readonly device?: Device; readonly trackTimestamp?: boolean; initTimestampQuery?(type: string, uid: string, descriptor: { timestampWrites?: PassWrites | undefined }): void }

/** The time (ms) at least one pass of a resolved frame was running: pairs of ns, begin and end, in any order. Pure. */
export function busyMs(ticks: BigUint64Array, passes: number): number | null {
  const spans: { readonly from: number; readonly to: number }[] = [];
  for (let i = 0; i < passes; i++) {
    // ms since the first pass opened: a small number, so nothing is lost on the way out of 64 bits
    const from = Number(ticks[i * 2]! - ticks[0]!) / 1e6;
    const to = Number(ticks[i * 2 + 1]! - ticks[0]!) / 1e6;
    if (!(to >= from) || to - from > NONSENSE_MS) return null;
    spans.push({ from, to });
  }
  if (spans.length === 0) return null;
  spans.sort((a, b) => a.from - b.from);
  let ms = 0;
  let until = -Infinity;
  for (const { from, to } of spans) {
    if (to <= until) continue;
    ms += to - Math.max(from, until);
    until = to;
  }
  return ms;
}

export class GpuClock {
  private readonly writes: PassWrites[] = [];
  private readonly resolved: Buffer;
  private readonly read: Buffer;
  private readonly set: QuerySet;
  private frame = 0;
  private n = 0;
  private open = false;
  private busy = false;
  private disposed = false;
  private last: number | null = null;
  private count = 0;

  private constructor(private readonly device: Device, backend: BackendLike) {
    this.set = device.createQuerySet({ label: 'ewa:gpu-clock', type: 'timestamp', count: MAX_PASSES * 2 });
    const size = MAX_PASSES * 16;
    this.resolved = device.createBuffer({ label: 'ewa:gpu-clock', size, usage: USAGE.queryResolve | USAGE.copySrc });
    this.read = device.createBuffer({ label: 'ewa:gpu-clock-read', size, usage: USAGE.copyDst | USAGE.mapRead });
    for (let i = 0; i < MAX_PASSES; i++) this.writes.push({ querySet: this.set, beginningOfPassWriteIndex: i * 2, endOfPassWriteIndex: i * 2 + 1 });
    // three calls this with the descriptor of every pass it opens; its own does nothing without `trackTimestamp`
    backend.initTimestampQuery = (type, _uid, descriptor) => {
      if (type !== 'render') return;
      descriptor.timestampWrites = this.open && this.n < MAX_PASSES ? this.writes[this.n++] : undefined;
    };
  }

  /** Null where there is nothing to time with: WebGL2, no `timestamp-query`, or three timing every frame itself. */
  static create(gpu: WebGPURenderer): GpuClock | null {
    const b = gpu.backend as unknown as BackendLike;
    if (b.device === undefined || b.trackTimestamp === true || typeof b.initTimestampQuery !== 'function' || !b.device.features.has('timestamp-query')) return null;
    try { return new GpuClock(b.device, b); } catch { return null; }
  }

  /** Before the frame's first pass. */
  begin(): void {
    this.open = !this.busy && !this.disposed && ++this.frame % GPU_CLOCK_EVERY === 0;
    this.n = 0;
  }

  /** After the frame's last pass. */
  end(): void {
    if (!this.open) return;
    this.open = false;
    const n = this.n;
    if (n === 0) return;
    this.busy = true;
    const e = this.device.createCommandEncoder({ label: 'ewa:gpu-clock' });
    e.resolveQuerySet(this.set, 0, n * 2, this.resolved, 0);
    e.copyBufferToBuffer(this.resolved, 0, this.read, 0, n * 16);
    this.device.queue.submit([e.finish()]);
    this.read.mapAsync(MAP_READ, 0, n * 16).then(() => {
      const ms = busyMs(new BigUint64Array(this.read.getMappedRange(0, n * 16)), n);
      this.read.unmap();
      if (ms !== null) { this.last = ms; this.count++; }
      this.busy = false;
    }).catch(() => { this.busy = false; });
  }

  /** The last timed frame (ms) and how many were timed: a new count is a new reading. */
  get ms(): number | null { return this.last; }
  get readings(): number { return this.count; }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.open = false;
    this.set.destroy(); this.resolved.destroy(); this.read.destroy();
  }
}
