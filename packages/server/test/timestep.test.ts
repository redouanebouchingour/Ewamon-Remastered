/**
 * Server IMPLEMENTATION-NOTES N1: the drift-free room loop. `FixedRate` against a scripted clock; `RoomLoop` against a
 * fake room whose `setTimestep` records the armed delays (no real timers).
 */
import { describe, expect, it } from 'vitest';
import { FixedRate, RoomLoop } from '../src/rooms/timestep';
import type { LoopRoom } from '../src/rooms/timestep';

describe('FixedRate', () => {
  it('holds the ideal 50 ms timeline: late runs do not accumulate (setInterval would drift to ~51 ms a period)', () => {
    const r = new FixedRate(50);
    let now = 1_000;
    expect(r.start(now)).toBe(50);
    let ticks = 0;
    for (let i = 0; i < 1_000; i++) {
      now += r.delay(now) + 1.3; // every timer fires 1.3 ms late, like a loaded Node process
      ticks += r.advance(now);
    }
    // 1000 runs, each 1.3 ms late against its own target: still exactly one period each, no drift
    expect(ticks).toBe(1_000);
    const late = now - 1_000 - 1_000 * 50;
    expect(late).toBeGreaterThan(0);
    expect(late).toBeLessThan(2);
  });

  it('a stall counts every period that passed in one run (no burst), rounded to the nearest period', () => {
    const r = new FixedRate(50);
    r.start(0);
    expect(r.advance(50)).toBe(1);
    expect(r.advance(100 + 180)).toBe(5); // 180 ms late: 280 ms rounds to period 6, five periods after period 1
    expect(r.delay(280)).toBe(70); // next period 7 at 350
    expect(r.advance(350)).toBe(1);
    expect(r.advance(400 + 20)).toBe(1); // 20 ms late still one period (420 → round 8.4 = 8)
    expect(r.advance(449.6)).toBe(1); // 0.4 ms early still counts (round 8.99 = 9)
  });

  it('a run far too early still counts one period (progress), and the next one waits out the timeline', () => {
    const r = new FixedRate(50);
    r.start(0);
    expect(r.advance(10)).toBe(1);
    expect(r.delay(10)).toBe(90); // period 2 at 100
    expect(r.advance(100)).toBe(1);
  });
});

class FakeRoom implements LoopRoom {
  patchRate: number | null = 50;
  armed: number[] = [];
  cb: ((dt: number) => void) | undefined;
  patches = 0;
  setTimestep(onTick?: (deltaTime: number) => void, delay?: number): void {
    this.cb = onTick;
    if (onTick !== undefined) this.armed.push(delay ?? -1);
  }
  broadcastPatch(): boolean {
    this.patches += 1;
    return true;
  }
}

describe('RoomLoop', () => {
  it('runs the step, then the patch, then re-arms for the next period; patchRate goes null after the timestep', () => {
    const room = new FakeRoom();
    let now = 0;
    const order: string[] = [];
    const steps: number[] = [];
    const patchMs: number[] = [];
    const loop = new RoomLoop(
      room,
      50,
      (dt) => {
        steps.push(dt);
        order.push(`step@${room.patches}`);
      },
      (ms) => patchMs.push(ms),
      () => now,
    );
    loop.start();
    expect(room.patchRate).toBeNull();
    expect(room.armed).toEqual([50]);
    now = 51;
    room.cb!(51);
    expect(order).toEqual(['step@0']);
    expect(room.patches).toBe(1);
    expect(room.armed[1]).toBe(49); // back on the 100 ms mark
    now = 100 + 130; // a 130 ms stall
    room.cb!(179);
    expect(steps).toEqual([50, 200]); // 230 ms rounds to period 5: four periods in one run, no burst
    expect(room.patches).toBe(2);
    expect(patchMs).toHaveLength(2);
  });

  it('a throwing step still sends its patch and re-arms; stop() ends the re-arming', () => {
    const room = new FakeRoom();
    let now = 0;
    let fail = true;
    const loop = new RoomLoop(
      room,
      50,
      () => {
        if (fail) throw new Error('boom');
      },
      null,
      () => now,
    );
    loop.start();
    now = 50;
    expect(() => room.cb!(50)).toThrow('boom');
    expect(room.patches).toBe(1);
    expect(room.armed).toHaveLength(2);
    fail = false;
    loop.stop();
    now = 100;
    room.cb!(50);
    expect(room.patches).toBe(1); // a stopped loop neither steps nor patches
    expect(room.armed).toHaveLength(2);
  });
});
