/** The controller's sticks: dead zones, the response curve, the push as a gait, and a held direction that repeats. */
import { afterEach, describe, expect, it } from 'vitest';
import { MOVEMENT, maxStep } from '@ewa/protocol';
import { SNEAK_SCALE, LocalPlayerController } from '../src/scene/LocalPlayerController';
import type { InputPayload } from '../src/scene/LocalPlayerController';
import { HELD } from '../src/scene/input';
import { DEFAULT_PAD_BINDS, PAD_ACTIONS, bindPad, padActionOf } from '../src/pad/layout';
import { HeldArrow, LOOK_SHAPE, MOVE_SHAPE, REPEAT, RUN_OFF, RUN_ON, padMove, restPadMove, setPadMove, shapeStick, stickArrow } from '../src/pad/sticks';
import { padFamily, readBinds } from '../src/pad/store';

afterEach(() => restPadMove());

describe('dead zones and the curve', () => {
  const at = (x: number, y: number, k = MOVE_SHAPE) => ({ ...shapeStick(x, y, k, { x: 0, y: 0 }) });

  it('a resting stick that drifts does nothing, and leaving the zone starts from nothing', () => {
    expect(at(0.12, -0.1)).toEqual({ x: 0, y: 0 });
    expect(Math.hypot(...Object.values(at(0.2, 0)))).toBeLessThan(0.05);
  });

  it('a worn stick still reaches the end, and a corner never goes past it', () => {
    expect(at(0.96, 0).x).toBe(1);
    const corner = at(1, 1);
    expect(Math.hypot(corner.x, corner.y)).toBeCloseTo(1);
  });

  it('the direction is the one that is pushed, not the nearest axis', () => {
    const v = at(0.6, 0.15);
    expect(Math.atan2(v.y, v.x)).toBeCloseTo(Math.atan2(0.15, 0.6));
  });

  it('the camera stick is finer near the middle than the walking one', () => {
    expect(at(0.5, 0, LOOK_SHAPE).x).toBeLessThan(at(0.5, 0).x);
    expect(at(1, 0, LOOK_SHAPE).x).toBe(1);
  });
});

/** A player on an open field, one second of fixed steps with the stick at `push` (0..1 after the dead zone). */
function walk(push: number, o: { readonly keys?: readonly number[]; readonly run?: boolean; readonly sneak?: boolean; readonly bike?: boolean } = {}) {
  const held = new Uint8Array(7);
  for (const k of o.keys ?? []) held[k] = 1;
  const sent: InputPayload[] = [];
  const c = new LocalPlayerController({ held, cameraYaw: () => 0, blocked: () => false, send: (p) => sent.push({ ...p }) });
  c.reconcile(0, 0, 0, 0);
  if (o.bike === true) c.setBike(true);
  restPadMove();
  setPadMove(0, push);
  padMove.run = o.run ?? false;
  padMove.sneak = o.sneak ?? false;
  for (let i = 0; i < 60; i++) {
    c.sample();
    c.step(MOVEMENT.stepMs);
  }
  return { speed: Math.hypot(c.pose.vx, c.pose.vz), z: c.pose.z, running: c.running, sent };
}

describe('the left stick walks', () => {
  it('forward is away from the camera, at the speed of the push', () => {
    const slow = walk(0.3);
    expect(slow.z).toBeLessThan(0);
    expect(slow.speed).toBeCloseTo((MOVEMENT.walkSpeed * 0.3) / RUN_ON, 3);
    expect(slow.running).toBe(false);
  });

  it('runs past the threshold and reaches the full run at the rim, with no jump in between', () => {
    expect(walk(1).speed).toBeCloseTo(MOVEMENT.runSpeed, 3);
    expect(walk(1).running).toBe(true);
    const below = walk(RUN_ON - 0.005).speed;
    const above = walk(RUN_ON + 0.005).speed;
    expect(above).toBeGreaterThan(below);
    expect(above - below).toBeLessThan(0.2);
  });

  it('a stick resting on the threshold does not flicker between the gaits', () => {
    setPadMove(0, RUN_ON + 0.01);
    setPadMove(0, (RUN_ON + RUN_OFF) / 2);
    expect(padMove.auto).toBe(true);
    setPadMove(0, RUN_OFF - 0.01);
    expect(padMove.auto).toBe(false);
  });

  it('the run button runs at the push, sneaking creeps whatever the push', () => {
    expect(walk(0.5, { run: true }).speed).toBeCloseTo(MOVEMENT.runSpeed * 0.5, 3);
    const s = walk(1, { sneak: true });
    expect(s.speed).toBeCloseTo(MOVEMENT.walkSpeed * SNEAK_SCALE, 3);
    expect(s.running).toBe(false);
  });

  it('rides at the push, and the keys work as before', () => {
    expect(walk(0.5, { bike: true }).speed).toBeCloseTo(MOVEMENT.bikeSpeed * 0.5, 3);
    expect(walk(0, { keys: [HELD.forward] }).speed).toBeCloseTo(MOVEMENT.walkSpeed, 3);
    expect(walk(1, { keys: [HELD.forward] }).speed).toBeCloseTo(MOVEMENT.runSpeed, 3);
  });

  it('never sends the server a step past its cap', () => {
    for (const push of [0.2, 0.6, 0.79, 0.9, 1]) {
      const { sent } = walk(push);
      for (let i = 1; i < sent.length; i++) {
        const [a, b] = [sent[i - 1]!, sent[i]!];
        expect(Math.hypot(b.x - a.x, b.z - a.z)).toBeLessThanOrEqual(maxStep(b.running, b.dtMs));
      }
    }
  });
});

describe('letting go of a run', () => {
  it('stays inside the server cap wherever in a message it happens', () => {
    for (let at = 40; at < 46; at++) {
      const sent: InputPayload[] = [];
      const c = new LocalPlayerController({ held: new Uint8Array(7), cameraYaw: () => 0, blocked: () => false, send: (p) => sent.push({ ...p }) });
      c.reconcile(0, 0, 0, 0);
      for (let i = 0; i < 60; i++) {
        setPadMove(0, i < at ? 1 : 0);
        c.sample();
        c.step(MOVEMENT.stepMs);
      }
      for (let i = 1; i < sent.length; i++) {
        const [a, b] = [sent[i - 1]!, sent[i]!];
        expect(Math.hypot(b.x - a.x, b.z - a.z)).toBeLessThanOrEqual(maxStep(b.running, b.dtMs));
      }
    }
  });
});

describe('a held direction', () => {
  it('the stick is a d-pad that has to come back before it counts again', () => {
    expect(stickArrow(0, 0.4, null)).toBeNull();
    expect(stickArrow(0, 0.7, null)).toBe('ArrowUp');
    expect(stickArrow(0, 0.4, 'ArrowUp')).toBe('ArrowUp');
    expect(stickArrow(0.55, 0.5, 'ArrowUp')).toBe('ArrowUp');
    expect(stickArrow(0, 0.2, 'ArrowUp')).toBeNull();
    expect(stickArrow(-0.8, 0.2, null)).toBe('ArrowLeft');
  });

  const count = (ms: number, frameMs: number): number => {
    const h = new HeldArrow();
    let n = h.step('ArrowDown', 0).n;
    for (let t = frameMs; t <= ms; t += frameMs) n += h.step('ArrowDown', frameMs).n;
    return n;
  };

  it('steps at once, waits, then faster and faster', () => {
    expect(count(REPEAT.delayMs - 20, 10)).toBe(1);
    const [first, second, third] = [count(1000, 10), count(2000, 10), count(3000, 10)];
    expect(second! - first!).toBeGreaterThan(first!);
    expect(third! - second!).toBeGreaterThanOrEqual(second! - first!);
  });

  it('goes as fast on a slow screen as on a quick one', () => {
    expect(Math.abs(count(2000, 1000 / 30) - count(2000, 1000 / 144))).toBeLessThanOrEqual(1);
  });

  it('one that was held for something else has to be let go first', () => {
    const h = new HeldArrow();
    h.hold('ArrowUp');
    for (let i = 0; i < 100; i++) expect(h.step('ArrowUp', 16).n).toBe(0);
    h.step(null, 16);
    expect(h.step('ArrowUp', 16).n).toBe(1);
  });
});

describe('the layout', () => {
  it('no button does two things', () => {
    const used = PAD_ACTIONS.map((a) => DEFAULT_PAD_BINDS[a]).filter((b) => b !== null);
    expect(new Set(used).size).toBe(used.length);
  });

  it('a rebind trades buttons, and Menu stays the menu', () => {
    const b = bindPad(DEFAULT_PAD_BINDS, 'jump', 'a');
    expect([b.jump, b.interact]).toEqual(['a', 'x']);
    expect(padActionOf(b, 'a')).toBe('jump');
    expect(bindPad(b, 'jump', 'start')).toBe(b);
  });

  it('a stored layout keeps what it can: junk is dropped, an action it does not know gets a free button', () => {
    const { map: _new, ...old } = { ...DEFAULT_PAD_BINDS, jump: 'nonsense', bike: 'back' };
    const b = readBinds(old);
    expect(b.jump).toBeNull();
    expect(b.bike).toBe('back');
    expect(b.map).toBeNull();
    expect(readBinds(null)).toEqual(DEFAULT_PAD_BINDS);
  });

  it('tells a PlayStation pad by its name', () => {
    expect(padFamily('Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 09cc)')).toBe('playstation');
    expect(padFamily('054c-0ce6-DualSense Wireless Controller')).toBe('playstation');
    expect(padFamily('Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)')).toBe('xbox');
  });
});
