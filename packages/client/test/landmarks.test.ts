/**
 * A town's landmark is heard when it is seen to strike (audio/landmarks.ts against what render poses): the numbers live in two packages because
 * the ear must not bring three with it.
 */
import { describe, expect, it } from 'vitest';
import { zonePlan } from '@ewa/content';
import { BIOME_GENERATORS } from '@ewa/render';
import { BELL, HEARTHS, LANDMARKS } from '../src/audio/landmarks';

const hammer = LANDMARKS.forge_great_gate!;
const bell = LANDMARKS.solenne_cathedral!;

/** How far render has turned a landmark's moving part at `t` seconds. */
function turned(piece: 'forge_great_gate' | 'solenne_cathedral', part: string): (t: number) => number {
  const build = Object.values(BIOME_GENERATORS).map((g) => g.movers?.[piece]).find((m) => m !== undefined)!;
  const pose = build({ seed: 1 } as never).find((m) => m.id === part)!.pose;
  const o = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0 };
  return (t) => { pose(t, o); return o.rz; };
}

describe('landmarks', () => {
  it('stand where their towns are', () => {
    expect([zonePlan('forgewall').setPiece.id, zonePlan('solenne').setPiece.id, zonePlan('cinderhold').setPiece.id]).toEqual(['forge_great_gate', 'solenne_cathedral', 'cinder_caldera']);
    expect(HEARTHS.cinder_caldera).toBeGreaterThan(1);
  });

  it('the hammer is heard as it comes down, and once more as it bounces', () => {
    const lift = turned('forge_great_gate', 'hammer');
    for (const from of [0.01, 1000.3, 86_400.7]) {
      const b = hammer.next(from);
      expect(b.at).toBeGreaterThanOrEqual(from);
      expect(b.at - from).toBeLessThanOrEqual(9);
      expect(lift(b.at - 0.1)).toBeGreaterThan(0.25);
      expect(lift(b.at + 1e-4)).toBeLessThan(0.01);
      expect(lift(b.at + hammer.bounce!.s / 2)).toBeGreaterThan(0.02);
      expect(lift(b.at + hammer.bounce!.s)).toBeLessThan(0.003);
      expect(hammer.next(b.at + 0.01).at).toBeCloseTo(b.at + 9);
    }
  });

  it('the bell is heard where its swing turns, and only while it swings wide', () => {
    const turn = turned('solenne_cathedral', 'bell');
    let t = 0.01; let heard = 0; let last = -1; let longest = 0;
    while (t < 900) {
      const b = bell.next(t);
      if (b.k > 0) {
        const at = Math.abs(turn(b.at));
        expect(at).toBeGreaterThan(0.2 * BELL.reach - 1e-6);
        for (const d of [-0.3, 0.3]) expect(Math.abs(turn(b.at + d))).toBeLessThan(at);
        if (last >= 0) longest = Math.max(longest, b.at - last);
        last = b.at; heard++;
      }
      t = b.at + 0.01;
    }
    // seven or so in every minute and a half, and a long silence between
    expect(heard).toBeGreaterThan(55); expect(heard).toBeLessThan(85);
    expect(longest).toBeGreaterThan(60);
  });
});
