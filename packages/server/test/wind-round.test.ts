/**
 * The bells of Skyrend, judged by the server (SPEC §3.28; game/windRound.ts): the pilot below flies with the client's own `stepFlightOver` and sends what
 * the client sends, and the server's cap accepts every honest step and no boost against the wind. The order you fly in is the skill.
 */
import { describe, expect, it } from 'vitest';
import { GREAT_BELL, ROUND, ROUND_BELLS, ROUND_FLAGS, bellY, getHeightfield, roundFloor, sampleHeight, withWind } from '@ewa/content';
import type { RoundBell } from '@ewa/content';
import { MOVEMENT, stepFlightOver } from '@ewa/protocol';
import { createRng } from '@ewa/core';
import type { FlyPose } from '@ewa/protocol';
import { validateInput } from '../src/rooms/movement';
import { CRUISE_CAP, WIND_CAP, beginFlight, flightCap, flightExpired, flightMs, flownStep, mountFor } from '../src/game/windRound';
import type { RoundFlight } from '../src/game/windRound';

const h = getHeightfield('skyrend');
const ground = (x: number, z: number): number => sampleHeight(h, x, z);
const floor = (x: number, z: number): number => roundFloor('skyrend', x, z, ground(x, z));
const CLOCK = new Set<string>([ROUND_FLAGS.book, ROUND_FLAGS.wool, ROUND_FLAGS.bells, ROUND_FLAGS.oil]);
const STEP = 1000 / 60;

interface Flown { readonly ms: number; readonly refused: number; readonly f: RoundFlight }
/** Flies the bells in `order` through the real validation. `cheat`: boosts whatever the wind does; `lagMs`: the client's wind runs behind. */
function fly(order: readonly RoundBell[], o: { cheat?: boolean; lagMs?: number; maxMs?: number } = {}): Flown {
  let now = 1_000_000;
  const f = beginFlight(CLOCK, 'mossling', now)!;
  now = f.readyAt;
  const p: FlyPose = { x: ROUND.perch.x, z: ROUND.perch.z, y: ground(ROUND.perch.x, ROUND.perch.z) + 0.3, angle: ROUND.perch.angle, vx: 0, vz: 0 };
  let sx = p.x; let sz = p.z; let sy: number | undefined; let seq = 0; let refused = 0;
  const legs = [...order, GREAT_BELL];
  for (let t = 0; t < (o.maxMs ?? 200_000) && !f.over; ) {
    for (let k = 0; k < 3; k++, t += STEP, now += STEP) {
      const b = legs.find((x) => !f.rung.has(x.id)) ?? GREAT_BELL;
      const dx = b.x - p.x; const dz = b.z - p.z; const d = Math.hypot(dx, dz) || 1; const dy = bellY(b) - p.y;
      const boost = o.cheat === true || withWind(Math.max(0, t - (o.lagMs ?? 0)), dx, dz);
      // like a hand on the keys: near a bell and not lined up with it, ease off instead of circling it
      const v = Math.hypot(p.vx, p.vz); const m = d < 20 && v > 4 && (p.vx * dx + p.vz * dz) / (v * d) < 0.93 ? 0.35 : 1;
      stepFlightOver(p, { ax: (dx / d) * m, az: (dz / d) * m, boost, climb: dy > 0.4 ? 1 : dy < -0.4 ? -1 : 0 }, STEP, ground, floor, 90, ROUND.limitM);
    }
    const v = validateInput(
      { x: sx, z: sz, lastSeq: seq, budgetMs: 200, inBattle: false, canFly: true, airborne: sy !== undefined, ...(sy !== undefined ? { y: sy } : {}), flyLimit: ROUND.limitM, flyCap: flightCap(f, p.x - sx, p.z - sz, now) },
      { seq: ++seq, x: p.x, z: p.z, y: p.y, angle: p.angle, running: true, dtMs: 50, bike: false, fly: true, ride: true } as Parameters<typeof validateInput>[1], h,
    );
    if (!v.ok) {
      expect(v.reason).toBe('speed');
      refused++;
      p.x = sx; p.z = sz; p.y = sy ?? ground(sx, sz); p.vx = 0; p.vz = 0;
      continue;
    }
    flownStep(f, [sx, sy ?? ground(sx, sz), sz], [p.x, p.y, p.z], 50, now);
    sx = p.x; sz = p.z; sy = p.y;
  }
  return { ms: flightMs(f, now), refused, f };
}

const by = (...ids: string[]): RoundBell[] => ids.map((id) => ROUND_BELLS.find((b) => b.id === id)!);
function nearestFirst(): RoundBell[] {
  const left = [...ROUND_BELLS]; const out: RoundBell[] = []; let at: { x: number; z: number } = ROUND.perch;
  while (left.length > 0) {
    left.sort((a, b) => Math.hypot(a.x - at.x, a.z - at.z) - Math.hypot(b.x - at.x, b.z - at.z));
    at = left[0]!;
    out.push(left.shift()!);
  }
  return out;
}
/** With the wind across the town, then back along the south as it turns, up the east side, and west again over the ridge. */
const WINDWISE = by('westcrag', 'southhill', 'southcrag', 'eastcrag', 'eastroad', 'highcrag', 'ridge');

/** The best order, the lazy one, and forty others: every kind of turn into, across and out of the wind. */
const ORDERS: readonly (readonly RoundBell[])[] = (() => {
  const rng = createRng('fliers');
  const out = [[...WINDWISE], nearestFirst()];
  while (out.length < 42) {
    const o = [...ROUND_BELLS];
    for (let i = o.length - 1; i > 0; i--) { const j = rng.int(i + 1); [o[i], o[j]] = [o[j]!, o[i]!]; }
    out.push(o);
  }
  return out;
})();

describe('a flight round the bells', () => {
  it('accepts every step of an honest flier, also one whose wind runs a little behind', () => {
    for (const [i, order] of ORDERS.entries()) {
      const lagMs = [0, 150, 400][i % 3]!;
      const r = fly(order, { lagMs });
      expect(r.f.over, `${order.map((b) => b.id).join('>')} lag ${lagMs}`).toBe(true);
      expect(r.refused, `${order.map((b) => b.id).join('>')} lag ${lagMs}`).toBe(0);
    }
  });

  it('is quicker for whoever reads the wind than for whoever takes the nearest bell', () => {
    const wise = fly(WINDWISE).ms; const near = fly(nearestFirst()).ms;
    if (process.env.EWA_ROUND_LOG === '1') console.log({ wise, near, order: nearestFirst().map((b) => b.id) });
    expect(near / wise).toBeGreaterThan(1.12);
    // the roost-keeper's time takes reading the wind, and leaves room for a human
    expect(wise).toBeLessThan(ROUND.keeperMs * 0.92);
    expect(near).toBeLessThan(ROUND.wickMs / 2);
  });

  it('gives nothing to whoever boosts against the wind', () => {
    const fair = ORDERS.map((o) => fly(o)); const cheat = ORDERS.map((o) => fly(o, { cheat: true }));
    const sum = (r: readonly Flown[]): number => r.reduce((n, x) => n + x.ms, 0);
    expect(cheat.every((x) => x.refused > 0)).toBe(true);
    // one route by itself says little (the pilot circles a bell now and then): what counts is the top of the board, and the lot
    expect(Math.min(...cheat.map((x) => x.ms))).toBeGreaterThan(Math.min(...fair.map((x) => x.ms)) + 1000);
    expect(sum(cheat)).toBeGreaterThan(sum(fair) * 1.1);
    expect(CRUISE_CAP).toBeLessThan(MOVEMENT.flyBoostSpeed);
    expect(WIND_CAP).toBeGreaterThan(MOVEMENT.flyBoostSpeed);
  });
});

describe('the clock and the bells', () => {
  it('starts with the first flown step, and stops at the great bell, which counts last', () => {
    const f = beginFlight(CLOCK, 'mossling', 0)!;
    expect(flightMs(f, 9_000)).toBe(0);
    const g: [number, number, number] = [0, bellY(GREAT_BELL), 0];
    expect(flownStep(f, g, g, 50, 10_000)).toEqual([]);
    expect(flightMs(f, 10_000)).toBe(50);
    for (const b of ROUND_BELLS) expect(flownStep(f, [b.x - 9, bellY(b), b.z], [b.x + 9, bellY(b), b.z], 50, 11_000)).toEqual([b.id]);
    expect(f.over).toBe(false);
    expect(flownStep(f, [0, bellY(GREAT_BELL) + 9, 0], [0, bellY(GREAT_BELL) + 9, 0], 50, 12_000)).toEqual([]);
    expect(flownStep(f, g, g, 50, 12_000)).toEqual(['great']);
    expect(f.over).toBe(true);
    expect(flownStep(f, g, g, 50, 13_000)).toEqual([]);
  });

  it('ends when the wicks have burnt, not while the bells are only being freed, and calls a borrowed bird home', () => {
    const f = beginFlight(CLOCK, null, 0)!;
    expect(flightExpired(f, ROUND.readyMs + 1000)).toBe(false);
    expect(flightExpired(f, 60_000)).toBe(true); // never left the perch
    f.startedAt = 0;
    expect(flightExpired(f, ROUND.wickMs)).toBe(false);
    expect(flightExpired(f, ROUND.wickMs + 1)).toBe(true);
    const s = beginFlight(new Set([ROUND_FLAGS.wool]), null, 0)!;
    s.startedAt = 0;
    expect(s.clock).toBe(false);
    expect(flightExpired(s, ROUND.wickMs + 1)).toBe(false);
    expect(flightExpired(s, ROUND.homeMs + 1)).toBe(true);
  });

  it('lends the hoarfrowl to whoever has no flier in front, and nobody flies before Ottla was heard', () => {
    expect(mountFor('rexaloft')).toBe('rexaloft');
    expect(mountFor('mossling')).toBe('hoarfrowl');
    expect(mountFor(null)).toBe('hoarfrowl');
    expect(beginFlight(new Set([ROUND_FLAGS.book]), 'rexaloft', 0)).toBeNull();
  });
});
