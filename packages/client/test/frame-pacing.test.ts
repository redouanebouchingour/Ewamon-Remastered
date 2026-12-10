/**
 * Frame pacing and render interpolation (performance round 2026-12-10): a frame cap draws evenly spaced frames on any
 * display, and the avatar / remotes move by the time that passed on every drawn frame, however many fixed steps the
 * frame ran (World3D.tick: `input.interpolate(acc / step)`, `remotes.frame(now)`).
 */
import { describe, expect, it } from 'vitest';
import { createRng } from '@ewa/core';
import { MOVEMENT } from '@ewa/protocol';
import { FramePacer } from '../src/scene/framePacer';
import { HELD } from '../src/scene/input';
import { LocalPlayerController } from '../src/scene/LocalPlayerController';
import { RemoteInterpolator, TICK_MS } from '../src/scene/RemoteInterpolator';
import type { StepCollider } from '../src/scene/collider';

const STEP = MOVEMENT.stepMs;
const open: StepCollider = { terrain: null, begin() {}, resolve() {}, height: () => 0 };

/** Drawn-frame intervals over `seconds` of rAF callbacks at `hz` (±`jitter` ms on each timestamp) with `cap`. */
function drawn(hz: number, cap: number, seconds = 3, jitter = 0): number[] {
  const p = new FramePacer();
  const refresh = 1000 / hz;
  const out: number[] = [];
  let last = -1;
  for (let k = 0; k < hz * seconds; k++) {
    const now = 1000 + k * refresh + (jitter > 0 ? Math.sin(k * 12.9898) * jitter : 0);
    if (!p.frame(now, cap)) continue;
    if (last >= 0) out.push(now - last);
    last = now;
  }
  return out.slice(10); // past the refresh estimate's warm-up
}

const spread = (xs: number[]): number => Math.max(...xs) - Math.min(...xs);
const mean = (xs: number[]): number => xs.reduce((a, b) => a + b, 0) / xs.length;

describe('frame pacing', () => {
  it('a cap of 60 draws every frame on 60 Hz and every second refresh on 120 Hz', () => {
    expect(mean(drawn(60, 60))).toBeCloseTo(1000 / 60, 3);
    expect(spread(drawn(60, 60))).toBeLessThan(1e-6);
    expect(mean(drawn(120, 60))).toBeCloseTo(1000 / 60, 3);
    expect(spread(drawn(120, 60))).toBeLessThan(1e-6);
  });

  it('on 144 / 165 Hz a cap of 60 draws evenly spaced frames (72 / 55 fps), never 13.9 and 20.8 ms in turn', () => {
    const f144 = drawn(144, 60);
    expect(spread(f144)).toBeLessThan(1e-6);
    expect(1000 / mean(f144)).toBeCloseTo(72, 3);
    const f165 = drawn(165, 60);
    expect(spread(f165)).toBeLessThan(1e-6);
    expect(1000 / mean(f165)).toBeCloseTo(55, 3);
  });

  it('a cap of 30 on 144 Hz: every fifth refresh', () => {
    const f = drawn(144, 30);
    expect(spread(f)).toBeLessThan(1e-6);
    expect(f[0]).toBeCloseTo(5000 / 144, 6);
  });

  it('timestamp jitter does not skip or double frames', () => {
    const f = drawn(120, 60, 3, 0.6);
    for (const v of f) {
      expect(v).toBeGreaterThan(15);
      expect(v).toBeLessThan(18.5);
    }
  });

  it('display rate and unlimited draw every call; a late callback draws at once', () => {
    expect(drawn(144, 0).length).toBe(144 * 3 - 1 - 10);
    const p = new FramePacer();
    for (let k = 0; k < 40; k++) p.frame(k * (1000 / 120), 60);
    expect(p.refreshMs).toBeCloseTo(1000 / 120, 6);
    expect(p.refreshesPerFrame(60)).toBe(2);
    // a slow frame: the next callback comes three refreshes later and is drawn without waiting for the grid
    const t = 40 * (1000 / 120);
    p.frame(t, 60);
    expect(p.frame(t + 3 * (1000 / 120), 60)).toBe(true);
    expect(new FramePacer().frame(5, -1)).toBe(true);
  });
});

describe('render interpolation', () => {
  /** Runs a World3D-shaped loop: fixed steps from an accumulator, then `interpolate(acc / step)` per drawn frame. */
  function walkAt(hz: number, frames: number): number[] {
    const held = new Uint8Array(5);
    const c = new LocalPlayerController({ held, cameraYaw: () => 0, blocked: () => false, send: () => undefined });
    c.setCollider(open);
    c.reconcile(0, 0, 0, 0);
    held[HELD.forward] = 1;
    // reach walking speed first
    for (let i = 0; i < 30; i++) {
      c.sample();
      c.step(STEP);
    }
    let acc = 0;
    const zs: number[] = [];
    for (let f = 0; f < frames; f++) {
      acc += 1000 / hz;
      c.sample();
      while (acc >= STEP) {
        c.step(STEP);
        acc -= STEP;
      }
      c.interpolate(acc / STEP);
      zs.push(c.renderZ);
    }
    const deltas: number[] = [];
    for (let i = 1; i < zs.length; i++) deltas.push(zs[i - 1]! - zs[i]!);
    return deltas;
  }

  it('at 120 / 144 Hz the avatar moves the same distance every frame (no 0 / 1 step judder)', () => {
    for (const hz of [120, 144, 165]) {
      const d = walkAt(hz, 200);
      const expected = (MOVEMENT.walkSpeed * 1) / hz;
      for (const v of d) expect(v).toBeCloseTo(expected, 4);
    }
  });

  it('a correction above the snap distance does not streak: the next frame draws the new pose', () => {
    const held = new Uint8Array(5);
    const c = new LocalPlayerController({ held, cameraYaw: () => 0, blocked: () => false, send: () => undefined });
    c.setCollider(open);
    c.reconcile(0, 0, 0, 0);
    held[HELD.forward] = 1;
    for (let i = 0; i < 12; i++) {
      c.sample();
      c.step(STEP);
    }
    c.interpolate(0.5);
    c.reconcile(40, 40, 0, c.lastSeq); // a warp
    c.interpolate(0.5);
    expect(c.renderX).toBeCloseTo(40, 6);
    expect(c.renderZ).toBeCloseTo(40, 6);
  });

  it('remotes sampled per frame at the frame time move evenly between fixed steps', () => {
    let t = 0;
    const xs: number[] = [];
    const r = new RemoteInterpolator({ spawn() {}, despawn() {}, setTransform: (_id, x) => xs.push(x) }, () => t, 48);
    r.add('p', { name: 'P', look: 'casual_male', guildTag: '', inBattle: false });
    for (let tick = 1; tick <= 20; tick++) {
      t = tick * TICK_MS;
      r.observeTick(tick);
      r.push('p', tick, tick, 0, 0, true, false); // 1 u per tick = 20 u/s
    }
    r.reselect(0, 0);
    xs.length = 0;
    // 144 Hz frames: one sample each, x advancing 20 u/s × 6.94 ms
    for (let k = 0; k < 20; k++) r.frame(900 + (k * 1000) / 144);
    for (let k = 1; k < xs.length; k++) expect(xs[k]! - xs[k - 1]!).toBeCloseTo(20 / 144, 6);
  });
});

/**
 * A remote sender walking at 20 inputs/s (each input exactly 50 ms of its movement) whose inputs reach the server
 * `phaseMs` after a tick boundary ± `jitterMs`; the server samples the last input at each 50 ms tick and patches every
 * client; patches arrive 40 ± 10 ms later, in order (one WebSocket); the client draws at 144 Hz. Returns the drawn x per frame (and the times).
 */
function remoteRun(opts: { phaseMs: number; jitterMs: number; useSeq: boolean; stopAtMs?: number; restartAtMs?: number; seconds?: number; netJitterMs?: number }): { xs: number[]; ts: number[]; speed: number } {
  const rng = createRng(11);
  const speed = 4.2; // m/s: 0.21 m per input
  const end = (opts.seconds ?? 6) * 1000;
  // inputs: seq n carries the sender's pose at 50 n ms of its own clock; it reaches the server at 50 n + phase ± jitter
  const inputs: { at: number; seq: number; x: number }[] = [];
  let x = 0;
  let seq = 0;
  for (let k = 1; k * 50 < end; k++) {
    const t = k * 50;
    const walking = (opts.stopAtMs === undefined || t <= opts.stopAtMs) || (opts.restartAtMs !== undefined && t > opts.restartAtMs);
    if (!walking) continue; // standing: no input is sent
    x += speed * 0.05;
    seq++;
    inputs.push({ at: t + opts.phaseMs + (rng.next() * 2 - 1) * opts.jitterMs, seq, x });
  }
  // server ticks at 50 k: the newest input that arrived by then
  const patches: { at: number; tick: number; x: number; seq: number }[] = [];
  let i = 0;
  let sx = 0;
  let sseq = 0;
  let lastAt = 0;
  for (let tick = 1; tick * 50 < end; tick++) {
    while (i < inputs.length && inputs[i]!.at <= tick * 50) { sx = inputs[i]!.x; sseq = inputs[i]!.seq; i++; }
    // one WebSocket (TCP): a late patch delays the ones behind it, never overtaken
    lastAt = Math.max(lastAt, tick * 50 + 40 + (rng.next() * 2 - 1) * (opts.netJitterMs ?? 10));
    patches.push({ at: lastAt, tick, x: sx, seq: sseq });
  }
  let now = 0;
  const xs: number[] = [];
  const ts: number[] = [];
  const r = new RemoteInterpolator({ spawn() {}, despawn() {}, setTransform: (_id, px) => xs.push(px) }, () => now, 48);
  r.add('p', { name: 'P', look: 'casual_male', guildTag: '', inBattle: false });
  let pi = 0;
  let spawned = false;
  for (let f = 0; f * (1000 / 144) < end; f++) {
    now = f * (1000 / 144);
    while (pi < patches.length && patches[pi]!.at <= now) {
      const p = patches[pi++]!;
      r.observeTick(p.tick);
      r.push('p', p.tick, p.x, 0, 0, true, false, opts.useSeq ? p.seq : -1);
    }
    if (!spawned && pi > 0) { r.reselect(0, 0); spawned = true; xs.length = 0; }
    if (spawned) { const n = xs.length; r.frame(now); if (xs.length > n) ts.push(now); }
  }
  return { xs, ts, speed };
}

/** Share of drawn frames (while walking, past the warm-up) whose speed is more than 25 % off the true speed. */
function offSpeed(run: { xs: number[]; ts: number[]; speed: number }, fromMs: number, toMs: number): number {
  let n = 0;
  let off = 0;
  for (let k = 1; k < run.xs.length; k++) {
    if (run.ts[k]! < fromMs || run.ts[k]! > toMs) continue;
    const v = (run.xs[k]! - run.xs[k - 1]!) / ((run.ts[k]! - run.ts[k - 1]!) / 1000);
    n++;
    if (Math.abs(v - run.speed) > 0.25 * run.speed) off++;
  }
  return off / n;
}

describe('remote samples on the sender timeline', () => {
  it('a sender whose inputs land at the tick boundary walks evenly (tick stamps: in jerks)', () => {
    const seq = remoteRun({ phaseMs: 0, jitterMs: 6, useSeq: true });
    const tick = remoteRun({ phaseMs: 0, jitterMs: 6, useSeq: false });
    const seqOff = offSpeed(seq, 1000, 5500);
    const tickOff = offSpeed(tick, 1000, 5500);
    expect(tickOff).toBeGreaterThan(0.2);
    expect(seqOff).toBeLessThan(0.01);
    // inputs landing anywhere in the tick: even
    for (const phaseMs of [5, 25, 45, 48]) expect(offSpeed(remoteRun({ phaseMs, jitterMs: 6, useSeq: true }), 1000, 5500)).toBeLessThan(0.01);
    // ± 40 ms on the patches' way (beyond the 100 ms delay now and then): never worse than tick stamps
    for (const phaseMs of [0, 25]) {
      const s = offSpeed(remoteRun({ phaseMs, jitterMs: 6, useSeq: true, netJitterMs: 40 }), 1000, 5500);
      const t = offSpeed(remoteRun({ phaseMs, jitterMs: 6, useSeq: false, netJitterMs: 40 }), 1000, 5500);
      expect(s).toBeLessThanOrEqual(t + 1e-9);
      expect(s).toBeLessThan(0.08);
    }
  });

  it('a stop holds at the last input (no overshoot), a restart after standing walks evenly again', () => {
    const run = remoteRun({ phaseMs: 2, jitterMs: 6, useSeq: true, stopAtMs: 2500, restartAtMs: 4000, seconds: 7 });
    const finalX = 4.2 * 0.05 * 50; // 50 inputs by 2.5 s
    // while standing (drawn ~2.6 to 4.1 s) the remote is exactly at its last input, never past it
    for (let k = 0; k < run.xs.length; k++) if (run.ts[k]! > 2800 && run.ts[k]! < 4100) expect(run.xs[k]).toBeCloseTo(finalX, 9);
    expect(offSpeed(run, 4700, 6800)).toBeLessThan(0.05);
  });
});
