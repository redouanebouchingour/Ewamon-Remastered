/**
 * §30.2.4 / §50.4.5 movement.test.ts — pure `validateInput` against the real content heightfield of
 * `mire_route` and protocol's MOVEMENT table (no Colyseus).
 */
import { describe, expect, it } from 'vitest';
import { FLIGHT, getHeightfield, isWalkable, isWater, playableBounds, sampleHeight } from '@ewa/content';
import type { Heightfield } from '@ewa/content';
import { MOVEMENT } from '@ewa/protocol';
import { BUDGET_MAX_MS, BUDGET_MIN_MS, creditOnInput, creditOnTick, MAX_BIKE_STEP, MAX_FLY_RISE, MAX_FLY_STEP, MAX_RUN_STEP, MAX_WALK_STEP, RUN_SPEED, WALK_SPEED, isLava, refillBudget, segmentOnTrail, standable, validateInput } from '../src/rooms/movement';
import type { MovePrev } from '../src/rooms/movement';

const h = getHeightfield('mire_route');
const b = playableBounds(h);

function sample(h: Heightfield, pred: (x: number, z: number) => boolean): [number, number] {
  for (let z = b.minZ + 2; z < b.maxZ - 2; z += 0.5) {
    for (let x = b.minX + 2; x < b.maxX - 2; x += 0.5) if (pred(x, z)) return [x, z];
  }
  throw new Error('no sample');
}

/** A walkable point whose +x neighbour 0.5 m away is walkable too. */
const [wx, wz] = sample(h, (x, z) => isWalkable(h, x, z) && isWalkable(h, x + 0.5, z) && isWalkable(h, x + 1, z) && isWalkable(h, x - 1, z));
/** A walkable point next (0.5 m in +x) to an unwalkable one. */
const [ex, ez] = sample(h, (x, z) => isWalkable(h, x, z) && !isWalkable(h, x + 0.5, z) && Math.abs(x) < 90);
/** A walkable point with an unwalkable strip and walkable ground again within 0.6 m along +x (a "wall"). */
const wall = (() => {
  for (let z = b.minZ + 2; z < b.maxZ - 2; z += 0.5) {
    for (let x = b.minX + 2; x < b.maxX - 2; x += 0.5) {
      if (isWalkable(h, x, z) && !isWalkable(h, x + 0.25, z) && isWalkable(h, x + 0.5, z)) return [x, z] as const;
      if (isWalkable(h, x, z) && !isWalkable(h, x + 0.5, z) && isWalkable(h, x + 1.0, z)) return [x, z, 1.0] as const;
    }
  }
  return null;
})();
/** A water-only sample (water, not walkable) adjacent to walkable ground. */
const water = (() => {
  for (let z = b.minZ + 2; z < b.maxZ - 2; z += 0.5) {
    for (let x = b.minX + 2; x < b.maxX - 2; x += 0.5) if (isWalkable(h, x, z) && isWater(h, x + 0.5, z) && !isWalkable(h, x + 0.5, z)) return [x, z] as const;
  }
  return null;
})();

function prev(over: Partial<MovePrev> = {}): MovePrev {
  return { x: wx, z: wz, lastSeq: 0, budgetMs: 200, inBattle: false, ...over };
}

describe('constants come from protocol MOVEMENT (one table for prediction and validation)', () => {
  it('walk 4.2 / run 7.0 with +15 %', () => {
    expect(WALK_SPEED).toBe(MOVEMENT.walkSpeed);
    expect(RUN_SPEED).toBe(MOVEMENT.runSpeed);
    expect(MAX_WALK_STEP).toBeCloseTo(4.83, 5);
    expect(MAX_RUN_STEP).toBeCloseTo(8.05, 5);
    expect(BUDGET_MIN_MS).toBe(-100);
    expect(BUDGET_MAX_MS).toBe(250);
  });
});

describe('validateInput', () => {
  it('accepts a legal walking step and wraps the angle into [-π, π)', () => {
    const v = validateInput(prev(), { seq: 1, x: wx + 0.2, z: wz, angle: 3 * Math.PI, running: false, dtMs: 50 }, h);
    expect(v.ok).toBe(true);
    if (!v.ok) return;
    expect(v.x).toBe(wx + 0.2);
    expect(v.angle).toBeGreaterThanOrEqual(-Math.PI);
    expect(v.angle).toBeLessThan(Math.PI);
    expect(v.budgetMs).toBe(150);
  });

  it('staleSeq: seq ≤ lastSeq is dropped (replay / reorder)', () => {
    expect(validateInput(prev({ lastSeq: 5 }), { seq: 5, x: wx, z: wz, angle: 0, running: false, dtMs: 50 }, h)).toMatchObject({ ok: false, reason: 'staleSeq' });
    expect(validateInput(prev({ lastSeq: 5 }), { seq: 3, x: wx, z: wz, angle: 0, running: false, dtMs: 50 }, h)).toMatchObject({ ok: false, reason: 'staleSeq' });
  });

  it('inBattle: position frozen', () => {
    expect(validateInput(prev({ inBattle: true }), { seq: 1, x: wx + 0.1, z: wz, angle: 0, running: false, dtMs: 50 }, h)).toMatchObject({ ok: false, reason: 'inBattle' });
  });

  it('speed: displacement beyond (RUN_SPEED × 1.15 × dt + 0.02) is rejected; exactly at the cap is accepted', () => {
    const cap = (MAX_RUN_STEP * 50) / 1000;
    const over = validateInput(prev(), { seq: 1, x: wx + cap + 0.03, z: wz, angle: 0, running: true, dtMs: 50 }, h);
    expect(over).toMatchObject({ ok: false, reason: 'speed' });
    // walking cap is lower than running cap
    const walkOver = validateInput(prev(), { seq: 1, x: wx + (MAX_WALK_STEP * 50) / 1000 + 0.03, z: wz, angle: 0, running: false, dtMs: 50 }, h);
    expect(walkOver).toMatchObject({ ok: false, reason: 'speed' });
    const atCap = validateInput(prev(), { seq: 1, x: wx + 0.39, z: wz, angle: 0, running: true, dtMs: 50 }, h);
    expect(atCap.ok).toBe(true);
  });

  it('Ewa Utopia: a ridden lead gets the bike cap anywhere; the bicycle only on a trail, a run off it; ride needs canRide', () => {
    const fast = (MAX_BIKE_STEP * 50) / 1000 - 0.05; // over the run cap, under the bike cap
    expect(fast).toBeGreaterThan((MAX_RUN_STEP * 50) / 1000 + 0.02);
    const step = { seq: 1, x: wx + fast, z: wz, angle: 0, running: true, dtMs: 50 };
    const flat = (x: number): boolean => isWalkable(h, x, wz);
    // the whole stretch must be walkable for this check (a mire_route field)
    expect([0, 0.25, 0.5, fast].every((d) => flat(wx + d))).toBe(true);
    const rode = validateInput(prev({ canRide: true }), { ...step, ride: true }, h);
    expect(rode).toMatchObject({ ok: true, ride: true, bike: false });
    expect(validateInput(prev(), { ...step, ride: true }, h)).toMatchObject({ ok: false, reason: 'speed' });
    // the bicycle: on a trail (the segment touches one) the bike cap, on rough ground the run cap
    expect(validateInput(prev({ canBike: true, trail: () => true }), { ...step, bike: true }, h)).toMatchObject({ ok: true, bike: true, ride: false });
    expect(validateInput(prev({ canBike: true, trail: () => false }), { ...step, bike: true }, h)).toMatchObject({ ok: false, reason: 'speed' });
    expect(validateInput(prev({ canBike: true, trail: () => false }), { ...step, x: wx + 0.3, bike: true }, h)).toMatchObject({ ok: true, bike: true });
    // a zone without trails: the bike as ever
    expect(validateInput(prev({ canBike: true }), { ...step, bike: true }, h)).toMatchObject({ ok: true, bike: true });
  });

  it('segmentOnTrail samples both ends and every 0.25 m between', () => {
    expect(segmentOnTrail((x) => x >= 10, 9, 0, 10, 0)).toBe(true);
    expect(segmentOnTrail((x) => x > 9.4 && x < 9.6, 9, 0, 10, 0)).toBe(true);
    expect(segmentOnTrail(() => false, 9, 0, 10, 0)).toBe(false);
  });

  it('teleport: 64 units in one 50 ms input → speed', () => {
    expect(validateInput(prev(), { seq: 1, x: wx + 64, z: wz, angle: 0, running: true, dtMs: 50 }, h)).toMatchObject({ ok: false, reason: 'speed' });
  });

  it('dt inflation: dtMs 100 every 33 ms is rejected within a few inputs; accepted dt never exceeds elapsed + banked + 100 ms', () => {
    let budget = BUDGET_MAX_MS; // an idle player banks at most 250 ms
    let lastSeq = 0;
    let accepted = 0;
    let firstReject = -1;
    let elapsed = 0;
    let nextTick = 50;
    let x = wx;
    for (let i = 0; i < 30; i++) {
      const t = i * 33;
      while (t >= nextTick) {
        budget = refillBudget(budget, 50);
        nextTick += 50;
      }
      elapsed = t;
      const v = validateInput({ x, z: wz, lastSeq, budgetMs: budget, inBattle: false }, { seq: i + 1, x, z: wz, angle: 0, running: false, dtMs: 100 }, h);
      budget = v.budgetMs;
      lastSeq = i + 1;
      if (v.ok) {
        accepted += 100;
        x = v.x;
      } else {
        expect(v.reason).toBe('dtBudget');
        if (firstReject === -1) firstReject = i + 1;
      }
    }
    expect(firstReject).toBeGreaterThan(0);
    expect(firstReject).toBeLessThanOrEqual(6);
    expect(accepted).toBeLessThanOrEqual(elapsed + BUDGET_MAX_MS + 100 + 100);
  });

  it('unwalkable: a target sample with walkable = 0 is rejected', () => {
    const v = validateInput(prev({ x: ex, z: ez }), { seq: 1, x: ex + 0.5, z: ez, angle: 0, running: true, dtMs: 100 }, h);
    expect(v).toMatchObject({ ok: false, reason: 'unwalkable' });
  });

  it('unwalkable: a segment crossing an unwalkable sample (0.25 m sampling) is rejected even if both ends are walkable', () => {
    // since the plan's footprints are stamped (audit R1) mire_route has thin walls (fence runs, lamp posts); before,
    // `wall` was null here and the test returned early
    expect(wall).not.toBeNull();
    const [x0, z0, span = 0.5] = wall as readonly [number, number, number?];
    // enough dt that the step is inside the run cap (8.05 m/s): the rejection must be the segment's, not the speed's
    const dtMs = Math.ceil((span / MAX_RUN_STEP) * 1000) + 10;
    const v = validateInput(prev({ x: x0, z: z0 }), { seq: 1, x: x0 + span, z: z0, angle: 0, running: true, dtMs }, h);
    expect(v).toMatchObject({ ok: false, reason: 'unwalkable' });
    expect(isWalkable(h, x0 + span, z0)).toBe(true);                         // both ends walkable: only the segment check refuses it
  });

  it('water: a water-only sample is standable only with HM Surf', () => {
    expect(water).not.toBeNull();
    const [x0, z0] = water!;
    const no = validateInput(prev({ x: x0, z: z0 }), { seq: 1, x: x0 + 0.5, z: z0, angle: 0, running: true, dtMs: 100 }, h);
    expect(no).toMatchObject({ ok: false, reason: 'unwalkable' });
    const yes = validateInput(prev({ x: x0, z: z0, canSurf: true }), { seq: 1, x: x0 + 0.5, z: z0, angle: 0, running: true, dtMs: 100 }, h);
    expect(yes.ok).toBe(true);
  });

  it('bounds: a position outside playableBounds is rejected with `bounds`', () => {
    const v = validateInput(prev({ x: b.maxX - 0.1, z: 0 }), { seq: 1, x: b.maxX + 0.2, z: 0, angle: 0, running: true, dtMs: 100 }, h);
    expect(v).toMatchObject({ ok: false, reason: 'bounds' });
  });

  it('non-staleSeq rejections spend the claimed dt (the ack still echoes the seq in the room)', () => {
    const v = validateInput(prev({ budgetMs: 100 }), { seq: 1, x: wx + 30, z: wz, angle: 0, running: true, dtMs: 50 }, h);
    expect(v).toMatchObject({ ok: false, reason: 'speed', budgetMs: 50 });
  });

  it('refillBudget clamps at 250 ms', () => {
    expect(refillBudget(240, 50)).toBe(250);
    expect(refillBudget(-100, 50)).toBe(-50);
  });
});

describe('lava (audit L2-25): cinder water is never standable, HM Surf or not', () => {
  for (const zoneId of ['cinderhold', 'ash_route'] as const) {
    it(`${zoneId}: a surfer stepping onto open lava → unwalkable; the boardwalk pier over it stays walkable`, () => {
      const lh = getHeightfield(zoneId);
      const lb = playableBounds(lh);
      let edge: readonly [number, number] | null = null;
      let pier: readonly [number, number] | null = null;
      for (let z = lb.minZ + 2; z < lb.maxZ - 2; z += 0.5) {
        for (let x = lb.minX + 2; x < lb.maxX - 2; x += 0.5) {
          if (edge === null && isWalkable(lh, x, z) && isWater(lh, x + 0.5, z) && !isWalkable(lh, x + 0.5, z)) edge = [x, z];
          if (pier === null && isWalkable(lh, x, z) && isWater(lh, x, z)) pier = [x, z];
        }
      }
      expect(edge).not.toBeNull();
      const [x0, z0] = edge!;
      expect(isLava(lh, x0 + 0.5, z0)).toBe(true);
      const surfer = validateInput({ x: x0, z: z0, lastSeq: 0, budgetMs: 200, inBattle: false, canSurf: true }, { seq: 1, x: x0 + 0.5, z: z0, angle: 0, running: true, dtMs: 100 }, lh);
      expect(surfer).toMatchObject({ ok: false, reason: 'unwalkable' });
      expect(pier).not.toBeNull();
      expect(isLava(lh, pier![0], pier![1])).toBe(true);
      expect(standable(lh, pier![0], pier![1], false)).toBe(true); // content's walkable boardwalk strip, drawn as a pier
    });
  }

  it('other biomes are not lava: mire_route water stays surfable', () => {
    const [x0, z0] = water!;
    expect(isLava(h, x0 + 0.5, z0)).toBe(false);
    expect(standable(h, x0 + 0.5, z0, true)).toBe(true);
  });
});

describe('budget credit (perf round, NEXT.md item 5)', () => {
  it('inputs queued behind a stalled tick find the budget their real time earned', () => {
    // a 400 ms stall: the old path held the budget at its last refill until the late tick
    const c = { budgetMs: 0, creditedMs: 0 };
    let accepted = 0;
    for (let i = 1; i <= 8; i++) {
      creditOnInput(c, 400);
      if (c.budgetMs - 50 >= BUDGET_MIN_MS) { c.budgetMs -= 50; accepted++; }
    }
    expect(accepted).toBe(7);   // 250 (cap) + 100 (min slack) = 350 ms of inputs
  });
  it('never pays a period twice', () => {
    const c = { budgetMs: 0, creditedMs: 0 };
    creditOnInput(c, 20);
    creditOnInput(c, 35);
    expect(c.budgetMs).toBe(35);
    creditOnTick(c, 50);
    expect(c.budgetMs).toBe(50);
    expect(c.creditedMs).toBe(0);
    creditOnTick(c, 50);
    expect(c.budgetMs).toBe(100);
  });
  it('a tick alone refills as before, capped', () => {
    const c = { budgetMs: 240, creditedMs: 0 };
    creditOnTick(c, 50);
    expect(c.budgetMs).toBe(BUDGET_MAX_MS);
  });
});

describe('Ewa Utopia free flight (SPEC §3.22)', () => {
  const u = getHeightfield('ewa_utopia');
  const g = (x: number, z: number): number => sampleHeight(u, x, z);
  // the gate meadow: walkable ground to take off from and land on
  const x0 = 0; const z0 = 300;
  const base = (o: Partial<MovePrev> = {}): MovePrev => ({ x: x0, z: z0, lastSeq: 0, budgetMs: 250, inBattle: false, canFly: true, flyLimit: 358, ...o });
  const msg = (o: Record<string, unknown>) => ({ seq: 1, x: x0, z: z0, angle: 0, running: true, dtMs: 50, bike: false, ...o });

  it('takes off and flies inside the caps, over any ground, under the ceiling, inside the edge', () => {
    expect(isWalkable(u, x0, z0)).toBe(true);
    const up = validateInput(base(), msg({ fly: true, y: g(x0, z0) + 0.3, z: z0 + 0.9 }) as never, u);
    expect(up.ok && up.fly).toBe(true);
    // in the air: a boost's reach in one message, any ground below
    const prev = base({ airborne: true, y: g(x0, z0) + 40 });
    const ok = validateInput(prev, msg({ fly: true, y: g(x0, z0) + 40.4, z: z0 + MAX_FLY_STEP * 0.05 * 0.95 }) as never, u);
    expect(ok.ok).toBe(true);
    // too fast, too steep, too high, past the edge, without a flyable lead
    expect(validateInput(prev, msg({ fly: true, y: g(x0, z0) + 40, z: z0 + MAX_FLY_STEP * 0.05 * 1.3 }) as never, u)).toMatchObject({ ok: false, reason: 'speed' });
    expect(validateInput(prev, msg({ fly: true, y: g(x0, z0) + 40 + MAX_FLY_RISE * 0.05 * 2 }) as never, u)).toMatchObject({ ok: false, reason: 'speed' });
    const high = base({ airborne: true, y: g(x0, z0) + FLIGHT.ceilingM + 0.9 });
    expect(validateInput(high, msg({ fly: true, y: g(x0, z0) + FLIGHT.ceilingM + 1.3 }) as never, u)).toMatchObject({ ok: false, reason: 'unwalkable' });
    const edge = base({ airborne: true, x: 357.5, y: g(357.5, z0) + 20 });
    expect(validateInput(edge, msg({ fly: true, x: 358.5, y: g(357.5, z0) + 20 }) as never, u)).toMatchObject({ ok: false, reason: 'bounds' });
    expect(validateInput(base({ canFly: false }), msg({ fly: true, y: g(x0, z0) + 0.3 }) as never, u)).toMatchObject({ ok: false });
  });

  it('lands only from near the ground onto standable ground', () => {
    const low = base({ airborne: true, y: g(x0, z0) + 0.5 });
    const land = validateInput(low, msg({ z: z0 + 0.5 }) as never, u);
    expect(land.ok).toBe(true);
    if (land.ok) expect(land.fly).toBe(false);
    const high = base({ airborne: true, y: g(x0, z0) + 30 });
    expect(validateInput(high, msg({ z: z0 + 0.5 }) as never, u)).toMatchObject({ ok: false, reason: 'unwalkable' });
  });
});
