/**
 * The frame governor against simulated machines (scene/frameGovernor.ts): a display of 60 Hz (or more), a GPU whose frame costs
 * `gpu` ms at full scale, a main thread of `cpu` ms. A frame shows at the first refresh after both are done.
 */
import { describe, expect, it } from 'vitest';
import { FLOOR_FAST, FLOOR_SLOW, FrameGovernor, SCALE_STEPS, costAt, slowRefreshes, stepFor } from '../src/scene/frameGovernor';

interface Machine { readonly gpu: number | ((t: number) => number); readonly cpu?: number; readonly clock?: boolean; readonly hz?: number; readonly per?: number; readonly noise?: number; readonly hitch?: (t: number) => number; /** what others take of the GPU: the frame waits, the clock does not count it */ readonly shared?: number }

/** Plays `seconds`; the shown intervals, the changes, and what was on at the end. */
function play(m: Machine, seconds: number, gov = new FrameGovernor(), from = 0) {
  const refresh = 1000 / (m.hz ?? 60); const per = m.per ?? 1;
  const slowN = slowRefreshes(per, refresh);
  let t = from; let seed = 7; let k = 0;
  const rnd = (): number => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 - 0.5; };
  const changes: { t: number; scale: number; slow: boolean }[] = []; const shown: { t: number; ms: number }[] = [];
  while (t < from + seconds * 1000) {
    const at = typeof m.gpu === 'number' ? m.gpu : m.gpu(t);
    const g = costAt(at, 1, gov.scale) * (1 + rnd() * (m.noise ?? 0.08));
    const c = (m.cpu ?? 5) * (1 + rnd() * 0.2);
    const need = Math.max(g * (m.shared ?? 1), c) + (m.hitch?.(t) ?? 0);
    const n = Math.max(gov.slow ? slowN : per, Math.ceil(need / refresh));
    const ms = n * refresh;
    t += ms;
    shown.push({ t, ms });
    if (gov.sample(t, ms, c, m.clock !== false && ++k % 6 === 0 ? g : null, per * refresh, slowN * refresh)) changes.push({ t, scale: gov.scale, slow: gov.slow });
  }
  const tail = shown.filter((f) => f.t > from + seconds * 500);
  const beat = (gov.slow ? slowN : per) * refresh;
  return { gov, changes, late: tail.filter((f) => f.ms > beat * 1.3).length / tail.length, fps: (tail.length * 1000) / tail.reduce((a, f) => a + f.ms, 0), end: t };
}

describe('the frame governor', () => {
  it('leaves a machine that keeps up alone', () => {
    const r = play({ gpu: 9 }, 60);
    expect(r.changes).toEqual([]);
    expect(r.fps).toBeCloseTo(60, 0);
  });

  it('60 within reach: takes the scale that fits in one step, and stays there', () => {
    const r = play({ gpu: 18 }, 120);
    expect(r.gov.slow).toBe(false);
    expect(r.gov.scale).toBeGreaterThanOrEqual(FLOOR_FAST);
    expect(r.late).toBeLessThan(0.05);
    expect(r.fps).toBeGreaterThan(58);
    expect(r.changes.length).toBeLessThanOrEqual(2);
  });

  it('60 out of reach: an even 30 with a sharper picture, not a 60 that is missed', () => {
    const r = play({ gpu: 27 }, 120);
    expect(r.gov.slow).toBe(true);
    expect(r.gov.scale).toBe(1);
    expect(r.late).toBeLessThan(0.02);
    expect(r.fps).toBeCloseTo(30, 0);
    expect(r.changes.length).toBeLessThanOrEqual(2);
  });

  it('a very weak GPU ends at the floor, and never under it', () => {
    const r = play({ gpu: 70 }, 120);
    expect(r.gov.slow).toBe(true);
    expect(r.gov.scale).toBe(FLOOR_SLOW);
    expect(r.changes.length).toBeLessThanOrEqual(3);
  });

  it('a slow main thread gets the slow rate and keeps every pixel', () => {
    const r = play({ gpu: 8, cpu: 19 }, 60);
    expect(r.gov.slow).toBe(true);
    expect(r.gov.scale).toBe(1);
    expect(r.late).toBeLessThan(0.02);
  });

  it('a zone that still loads is no verdict: the picture gives, the rate does not', () => {
    const gov = new FrameGovernor();
    let t = 0;
    for (let i = 0; i < 600; i++) { t += 50; gov.sample(t, 50, 15, i % 6 === 0 ? 34 : null, 1000 / 60, 1000 / 30, true); }
    expect(gov.slow).toBe(false);
    expect(gov.scale).toBe(FLOOR_FAST);
    const after = play({ gpu: 19, cpu: 10 }, 60, gov, t);
    expect(after.gov.slow).toBe(false);
    expect(after.fps).toBeGreaterThan(57);
  });

  it('finds its way back to 60 when the main thread has just enough room', () => {
    const gov = new FrameGovernor();
    const heavy = play({ gpu: 40, cpu: 11 }, 30, gov);
    expect(heavy.gov.slow).toBe(true);
    const later = play({ gpu: 19, cpu: 11 }, 90, gov, heavy.end);
    expect(later.gov.slow).toBe(false);
    expect(later.fps).toBeGreaterThan(57);
  });

  it('hitches that are not the GPU\'s change nothing', () => {
    const r = play({ gpu: 9, hitch: (t) => (t % 400 < 40 ? 60 : 0) }, 60);
    expect(r.changes).toEqual([]);
  });

  it('a GPU shared with another window: late frames are answered though the clock sees room', () => {
    for (const m of [{ gpu: 25, shared: 1.5 }, { gpu: 13, shared: 1.5 }]) {
      const r = play(m, 180);
      expect(r.late, `${m.gpu} ms`).toBeLessThan(0.1);   // under what the governor calls a failed window
      expect(r.changes.filter((c) => c.t > 90_000).length, `${m.gpu} ms`).toBeLessThanOrEqual(3);
    }
  });

  it('a phone starts at the steady slow rate, and leaves it only with half of the time to spare', () => {
    const phone = play({ gpu: 13 }, 120, new FrameGovernor(true));
    expect(phone.changes).toEqual([]);
    expect(phone.gov.slow).toBe(true);
    expect(phone.fps).toBeCloseTo(30, 0);
    const strong = play({ gpu: 6 }, 120, new FrameGovernor(true));
    expect(strong.gov.slow).toBe(false);
    expect(strong.changes[0]!.t).toBeGreaterThan(29_000);
    strong.gov.reset();
    expect(strong.gov.slow).toBe(true);
    expect(play({ gpu: 6, clock: false }, 120, new FrameGovernor(true)).gov.slow).toBe(true);   // without a clock nobody knows
  });

  it('no pumping: a cost that sits between two steps, or swings around one, settles', () => {
    for (const gpu of [15.5, 16.5, 17, 20, 21, 22, 23, 24, 26, 33, 35, 38, 42]) {
      const r = play({ gpu, noise: 0.25 }, 600);
      expect(r.changes.length, `${gpu} ms`).toBeLessThanOrEqual(10);
      expect(r.changes.filter((c) => c.t > 300_000).length, `${gpu} ms, the last five minutes`).toBeLessThanOrEqual(2);
    }
  });

  it('gives back what it took when the view gets lighter: a wood, then a room', () => {
    const wood = play({ gpu: 26 }, 40);
    expect(wood.gov.slow).toBe(true);
    const room = play({ gpu: 7 }, 60, wood.gov, wood.end);
    expect(room.gov.slow).toBe(false);
    expect(room.gov.scale).toBe(1);
    expect(room.fps).toBeCloseTo(60, 0);
  });

  it('without a GPU clock it finds the same places by trying', () => {
    const near = play({ gpu: 18, clock: false }, 180);
    expect(near.gov.slow).toBe(false);
    expect(near.late).toBeLessThan(0.1);
    const far = play({ gpu: 30, clock: false }, 180);
    expect(far.gov.slow).toBe(true);
    expect(far.late).toBeLessThan(0.05);
  });

  it('a fast display halves its own rate, and a cap of 30 has nothing slower', () => {
    expect(slowRefreshes(1, 1000 / 60)).toBe(2);
    expect(slowRefreshes(2, 1000 / 120)).toBe(4);
    expect(slowRefreshes(2, 1000 / 144)).toBe(4);
    expect(slowRefreshes(2, 1000 / 60)).toBe(2);
    const capped = play({ gpu: 50, per: 2 }, 60);
    expect(capped.gov.slow).toBe(false);
    expect(capped.gov.scale).toBeLessThan(1);
  });

  it('forgets what a step cost once: somebody who goes from zone to zone every two minutes gets the picture back', () => {
    // no clock, so every step up is a try, and in the wood each one is one too many
    const wood = play({ gpu: 18, clock: false }, 1500);
    expect(wood.gov.scale).toBeLessThan(1);
    let at = wood.end; let zones = 0;
    while (wood.gov.scale < 1 && zones < 12) { wood.gov.arrive(); at = play({ gpu: 7, clock: false }, 120, wood.gov, at).end; zones++; }
    expect(zones).toBeLessThan(12);
    // a photograph is no new zone: it only starts the count again
    const still = play({ gpu: 18, clock: false }, 1500); const scale = still.gov.scale; let t = still.end;
    for (let i = 0; i < 6; i++) { still.gov.pause(); t = play({ gpu: 7, clock: false }, 5, still.gov, t).end; }
    expect(still.gov.scale).toBe(scale);
  });

  it('a break in play starts the count again; a reset gives the full picture back', () => {
    const r = play({ gpu: 30 }, 30);
    expect(r.gov.slow || r.gov.scale < 1).toBe(true);
    r.gov.pause();
    expect(r.gov.slow || r.gov.scale < 1, 'a pause keeps what was found').toBe(true);
    r.gov.reset();
    expect([r.gov.scale, r.gov.slow, r.gov.window]).toEqual([1, false, null]);
  });

  it('the arithmetic of a scale', () => {
    expect(costAt(30, 1, 0.5)).toBeCloseTo(13.1, 1);   // measured: half the size, 0.44 of the time
    expect(costAt(costAt(20, 1, 0.7), 0.7, 1)).toBeCloseTo(20, 9);
    expect(stepFor(10, 1, 12, FLOOR_FAST)).toBe(0);
    expect(stepFor(100, 1, 12, FLOOR_FAST)).toBeNull();
    for (let i = 1; i < SCALE_STEPS.length; i++) expect(SCALE_STEPS[i]!).toBeLessThan(SCALE_STEPS[i - 1]!);
  });
});
