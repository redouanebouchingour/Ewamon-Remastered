import { Vector3 } from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ARRIVAL, ArrivalShot, arrivalDue, arrivalSeen, clearSky } from '../src/scene/arrivalShot';

const cine = () => ({ pos: new Vector3(), look: new Vector3(), focus: new Vector3(), fov: 0, roll: 0, k: 0, free: false });
const run = (s: ArrivalShot, sec: number, x = 0, z = 340, free = true): void => { for (let t = 0; t < sec; t += 1 / 60) s.frame(1 / 60, x, z, free); };

describe('the first look over Ewa Utopia', () => {
  it('rises, looks out, comes back, and lets the camera go', () => {
    const c = cine(); const s = new ArrivalShot(c, () => 2); s.arm(); run(s, ARRIVAL.nameS - 0.2); expect(s.active).toBe(false); run(s, 0.4); expect(s.active).toBe(true);
    let last = c.k; let most = 0;
    for (let t = 0; t < 12; t += 1 / 60) { s.frame(1 / 60, 0, 340, true); if (!s.active) break; expect(Math.abs(c.k - last)).toBeLessThan(0.02); last = c.k; most = Math.max(most, c.k); expect(c.look.z).toBeLessThan(c.pos.z - 100); expect(c.pos.y).toBeGreaterThan(40); }
    expect(most).toBe(1); expect(s.active).toBe(false); expect(c.k).toBe(0); expect(c.free).toBe(false);
  });
  it('a step, a panel or a key brings it down within a second', () => {
    for (const how of [(s: ArrivalShot) => run(s, 1, 0, 338), (s: ArrivalShot) => run(s, 1, 0, 340, false), (s: ArrivalShot) => { s.skip(); run(s, 1); }]) {
      const c = cine(); const s = new ArrivalShot(c, () => 0); s.arm(); run(s, ARRIVAL.nameS + ARRIVAL.riseS + 1); expect(c.k).toBeGreaterThan(0.9); how(s); expect(s.active).toBe(false); expect(c.k).toBe(0);
    }
  });
  it('waits for the world, but not for ever, and never takes a camera somebody else holds', () => {
    const c = cine(); const s = new ArrivalShot(c, () => 0); s.arm(); run(s, ARRIVAL.waitS + 1, 0, 340, false); run(s, 3); expect(s.active).toBe(false);
    c.k = 0.5; s.arm(); run(s, 3); expect(s.active).toBe(false); expect(c.k).toBe(0.5);
  });
  it('has been seen once the land lies open, not when a step cut it short before', () => {
    const told = (cut: number): string[] => { const s = new ArrivalShot(cine(), () => 0); const out: string[] = []; s.arm(); for (let t = 0; t < 14; t += 1 / 60) { const n = s.frame(1 / 60, 0, t > cut ? 338 : 340, true); if (n !== null) out.push(n); } return out; };
    expect(told(ARRIVAL.nameS + 2)).toEqual(['began']); expect(told(ARRIVAL.nameS + ARRIVAL.riseS + 0.5)).toEqual(['began', 'seen']); expect(told(99)).toEqual(['began', 'seen']);
  });
  it('is kept for a clear sky: in rain, hail or sand there is nothing to look out over', () => {
    expect(['none', 'sun', 'rain', 'hail', 'sand'].filter(clearSky)).toEqual(['none', 'sun']);
  });
  describe('once per player', () => {
    const box = new Map<string, string>();
    beforeEach(() => { box.clear(); vi.stubGlobal('localStorage', { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => { box.set(k, v); } }); });
    it('remembers each of them, and says no without storage', () => {
      expect(arrivalDue('a')).toBe(true); expect(arrivalDue('a')).toBe(true); arrivalSeen('a'); expect(arrivalDue('a')).toBe(false); expect(arrivalDue('b')).toBe(true);
      vi.stubGlobal('localStorage', { getItem: () => { throw new Error('no'); } }); expect(arrivalDue('c')).toBe(false); expect(() => { arrivalSeen('c'); }).not.toThrow();
    });
  });
});
