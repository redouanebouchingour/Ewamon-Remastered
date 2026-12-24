/**
 * Ewa Utopia (SPEC §30.3.10): `catchOdds`, the aim reticle's preview, is the probability of the roll `resolveCatch`
 * makes: the same `a` (one formula) and four shakes against `CATCH_B[a]`.
 */
import { describe, expect, it } from 'vitest';
import { CATCH_B, battleCatchOdds, catchOdds, createRng } from '../src/index';
import { catchValue, resolveCatch } from '../src/catch';
import { battler, content } from './helpers';

describe('catchOdds', () => {
  const cases = [
    { species: 'bramblecub', level: 30, hpFrac: 1, alpha: false, orb: 'spark_orb', bonus: 1 },
    { species: 'bramblecub', level: 30, hpFrac: 0.2, alpha: false, orb: 'spark_orb', bonus: 2.5 },
    { species: 'bramblecub', level: 40, hpFrac: 0.5, alpha: true, orb: 'mythos_orb', bonus: 1.5 },
  ] as const;

  it('uses the a of catchValue for a creature without status', () => {
    for (const c of cases) {
      const full = battler({ species: c.species, level: c.level, isAlpha: c.alpha });
      const hp = Math.max(1, Math.floor(full.maxHp * c.hpFrac));
      const b = battler({ species: c.species, level: c.level, isAlpha: c.alpha, hp });
      const sp = content.species(c.species);
      const orb = content.orb(c.orb);
      const a = catchValue(b, sp, orb, c.bonus);
      const p = a >= 255 ? 1 : (CATCH_B[a]! / 65536) ** 4;
      expect(catchOdds({ maxHp: b.maxHp, hp, species: sp, isAlpha: c.alpha, orb, bonus: c.bonus })).toBeCloseTo(p, 12);
    }
  });

  it('matches the frequency resolveCatch rolls', () => {
    const b = battler({ species: 'bramblecub', level: 30, hp: 30 });
    const sp = content.species('bramblecub');
    const orb = content.orb('spark_orb');
    const rng = createRng('catch-odds');
    let caught = 0;
    const n = 20_000;
    for (let i = 0; i < n; i++) if (resolveCatch(b, sp, orb, rng).caught) caught++;
    const p = catchOdds({ maxHp: b.maxHp, hp: 30, species: sp, isAlpha: false, orb });
    expect(Math.abs(caught / n - p)).toBeLessThan(0.02);
  });

  it('is certain for the sure orb and never above 1', () => {
    const sp = content.species('bramblecub');
    expect(catchOdds({ maxHp: 100, hp: 100, species: sp, isAlpha: false, orb: content.orb('aether_orb') })).toBe(1);
    expect(catchOdds({ maxHp: 100, hp: 1, species: sp, isAlpha: false, orb: content.orb('spark_orb'), bonus: 3 })).toBeLessThanOrEqual(1);
  });

  it('battleCatchOdds is the chance of the roll itself, with the status in it', () => {
    const sp = content.species('bramblecub'); const orb = content.orb('spark_orb');
    const awake = battler({ species: 'bramblecub', level: 30, hp: 30 });
    const asleep = battler({ species: 'bramblecub', level: 30, hp: 30, status: ['sleep'] });
    expect(battleCatchOdds(awake, sp, orb)).toBeCloseTo(catchOdds({ maxHp: awake.maxHp, hp: 30, species: sp, isAlpha: false, orb }), 12);
    for (const b of [awake, asleep]) {
      const rng = createRng('battle-odds'); let caught = 0; const n = 20_000;
      for (let i = 0; i < n; i++) if (resolveCatch(b, sp, orb, rng).caught) caught++;
      expect(Math.abs(caught / n - battleCatchOdds(b, sp, orb))).toBeLessThan(0.02);
    }
    expect(battleCatchOdds(asleep, sp, orb)).toBeGreaterThan(battleCatchOdds(awake, sp, orb));
  });
});
