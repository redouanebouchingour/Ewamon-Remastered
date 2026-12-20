/** Ewa Utopia (SPEC §30.3.10): the aimed orb's shared flight. */
import { describe, expect, it } from 'vitest';
import { CATCH_BEATS, ORB_ARC, catchSequenceMs, clampPitch, orbAt, orbBody, orbHit } from '../src/index';

const flat = (): number => 0;
const hand = { x: 0, y: ORB_ARC.handM, z: 0 };

describe('orbAt', () => {
  it('leaves the hand along the heading (forward = sin yaw, cos yaw) and falls', () => {
    const p = { x: 0, y: 0, z: 0 };
    orbAt(hand, 0, 0, 0.5, p);
    expect(p.x).toBeCloseTo(0, 9);
    expect(p.z).toBeCloseTo(ORB_ARC.speed * 0.5, 6);
    expect(p.y).toBeLessThan(ORB_ARC.handM);
    orbAt(hand, Math.PI / 2, 0, 0.5, p);
    expect(p.x).toBeCloseTo(ORB_ARC.speed * 0.5, 6);
  });

  it('clamps the pitch', () => {
    expect(clampPitch(5)).toBe(ORB_ARC.maxPitch);
    expect(clampPitch(-5)).toBe(ORB_ARC.minPitch);
  });
});

describe('orbHit', () => {
  it('strikes a creature on the line, the nearest along the arc first', () => {
    const far = { id: 'far', x: 0, y: 0, z: 14, ...orbBody(1) };
    const near = { id: 'near', x: 0, y: 0, z: 8, ...orbBody(1) };
    const hit = orbHit(hand, 0, 0.12, [far, near], flat);
    expect(hit.kind).toBe('creature');
    expect(hit.id).toBe('near');
    expect(hit.t).toBeGreaterThan(0.3);
  });

  it('forgives a small miss by the assist, not a wide one', () => {
    const body = orbBody(1);
    const beside = { id: 'beside', x: body.r + ORB_ARC.assistM * 0.6, y: 0, z: 8, ...body };
    expect(orbHit(hand, 0, 0.12, [beside], flat).id).toBe('beside');
    const wide = { id: 'wide', x: body.r + ORB_ARC.assistM + 1.5, y: 0, z: 8, ...body };
    expect(orbHit(hand, 0, 0.12, [wide], flat).kind).toBe('ground');
  });

  it('stops on the ground before a creature behind a hill', () => {
    const hill = (_x: number, z: number): number => (z > 4 && z < 6 ? 5 : 0);
    const behind = { id: 'behind', x: 0, y: 0, z: 9, ...orbBody(1) };
    const hit = orbHit(hand, 0, 0.05, [behind], hill);
    expect(hit.kind).toBe('ground');
    expect(hit.z).toBeLessThan(6.5);
  });

  it('flies farther with a higher pitch, up to its limit', () => {
    const low = orbHit(hand, 0, 0.1, [], flat);
    const high = orbHit(hand, 0, 0.6, [], flat);
    expect(high.z).toBeGreaterThan(low.z);
    expect(high.z).toBeLessThan(40);
  });
});

describe('catchSequenceMs', () => {
  it('adds one beat per shown shake (three at most)', () => {
    const base = catchSequenceMs(0.5, 0);
    expect(base).toBe(500 + CATCH_BEATS.pullMs + CATCH_BEATS.dropMs + CATCH_BEATS.endMs);
    expect(catchSequenceMs(0.5, 2) - base).toBe(2 * CATCH_BEATS.shakeMs);
    expect(catchSequenceMs(0.5, 4)).toBe(catchSequenceMs(0.5, 3));
  });
});
