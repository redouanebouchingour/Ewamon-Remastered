/** Ewa Utopia's aimed throw (SPEC §30.3.10): the reticle's words and colours, the sequence beats, the auto-aim. */
import { describe, expect, it } from 'vitest';
import { CATCH_BEATS, ORB_ARC, catchSequenceMs, orbAt } from '@ewa/protocol';
import { chanceBand, chanceText, sameAim } from '../src/state/throwUi';
import { ORB_COLOR, pitchFor, seqTimes } from '../src/scene/throwDirector';

describe('aim reticle', () => {
  it('prints the chance as the player reads it', () => {
    expect(chanceText(0)).toBe('0%');
    expect(chanceText(0.004)).toBe('<1%');
    expect(chanceText(0.276)).toBe('28%');
    expect(chanceText(0.999)).toBe('99%');
    expect(chanceText(1)).toBe('100%');
  });

  it('colours the chance white, amber, gold (no green band)', () => {
    expect(chanceBand(0.1)).toBe('low');
    expect(chanceBand(0.5)).toBe('mid');
    expect(chanceBand(0.9)).toBe('high');
  });

  it('writes only on a change', () => {
    const a = { orbId: 'spark_orb', orbName: 'Spark Orb', orbCount: 3, kinds: 1, target: null, blocked: '' };
    expect(sameAim(a, { ...a })).toBe(true);
    expect(sameAim(a, { ...a, orbCount: 2 })).toBe(false);
    expect(sameAim(null, null)).toBe(true);
  });

  it('every orb has a shell colour', () => {
    for (const id of ['aether_orb', 'crest_orb', 'dusk_orb', 'ember_orb', 'mythos_orb', 'phantom_orb', 'prism_orb', 'spark_orb', 'tide_orb', 'verdant_orb']) expect(ORB_COLOR[id]).toMatch(/^#[0-9a-f]{6}$/);
  });
});

describe('catch sequence beats', () => {
  it('ends when the server lets the roamer go', () => {
    for (const shakes of [0, 1, 2, 3, 4]) {
      const outcome = shakes === 4 ? 'caught' : 'brokeFree';
      expect(seqTimes({ t: 0.7, outcome, shakes }).end).toBe(catchSequenceMs(0.7, shakes));
    }
    const t = seqTimes({ t: 0.5, outcome: 'caught', shakes: 4 });
    expect(t.shown).toBe(3);
    expect(t.dropEnd - t.pullEnd).toBe(CATCH_BEATS.dropMs);
    expect(seqTimes({ t: 0.5, outcome: 'missed', shakes: 0 }).end).toBeGreaterThan(500);
  });
});

describe('auto-aim', () => {
  it('finds a pitch whose arc reaches the target', () => {
    for (const d of [5, 10, 18]) {
      const p = pitchFor(d, ORB_ARC.handM, 0.5);
      const at = { x: 0, y: 0, z: 0 };
      const vh = Math.cos(p) * ORB_ARC.speed;
      orbAt({ x: 0, y: ORB_ARC.handM, z: 0 }, 0, p, d / vh, at);
      expect(Math.abs(at.y - 0.5)).toBeLessThan(0.4);
      expect(at.z).toBeCloseTo(d, 6);
    }
  });
});
