/** The word for the odds on an orb (`battle/catchWord.ts`): core's chance, never a second formula, and nothing where nothing can be caught. */
import { describe, expect, it } from 'vitest';
import { ORBS, createContentIndex } from '@ewa/content';
import { battleCatchOdds, createBattle, projectBattler } from '@ewa/core';
import type { BattleState, CreatureInstance } from '@ewa/core';
import { catchWord, catchWordOf } from '../src/battle/catchWord';

const content = createContentIndex();
const creature = (speciesId: string, level: number): CreatureInstance => {
  const sp = content.species(speciesId);
  const c = { id: speciesId, ownerId: null, speciesId, nickname: null, level, exp: level ** 3, hp: 1, moves: sp.moves.map((id) => ({ id, pp: content.move(id).pp, ppMax: content.move(id).pp })), status: [], ability: sp.abilities[0]!, heldItem: null, variantKey: 'normal' as const, isAlpha: false, caughtAt: null, ribbons: [], favorite: false, locked: false };
  return { ...c, hp: projectBattler({ ...c, hp: 9999 }, content).maxHp };
};
const wild = (hpShare: number, status: readonly string[] = [], canCatch = true): BattleState => {
  const foe = projectBattler(creature('mossling', 5), content);
  const hurt = { ...foe, creature: { ...foe.creature, hp: Math.max(1, Math.round(foe.maxHp * hpShare)), status } } as unknown as typeof foe;
  return createBattle({
    id: 'w', format: 'wild', zoneId: 'mire_route', terrain: 'grove', seed: 'w',
    sides: [
      { kind: 'player', party: [projectBattler(creature('bramblecub', 8), content)], active: 0, trainerId: 'me', canFlee: true, canCatch },
      { kind: 'wild', party: [hurt], active: 0, trainerId: null, canFlee: false, canCatch: false },
    ],
  }, content).state;
};
const RANK = ['Poor', 'Fair', 'Good', 'Certain'];

describe('the word for the odds', () => {
  it('follows the chance core rolls against', () => {
    expect([0, 0.24, 0.25, 0.59, 0.6, 0.999, 1].map(catchWordOf)).toEqual(['Poor', 'Poor', 'Fair', 'Fair', 'Good', 'Good', 'Certain']);
    for (const o of ORBS) for (const hp of [1, 0.5, 0.1]) {
      const st = wild(hp); const b = st.sides[1].party[0]!;
      expect(catchWord(st, 0, o.id, content), `${o.id} at ${hp}`).toBe(catchWordOf(battleCatchOdds(b, content.species(b.creature.speciesId), o)));
    }
  });

  it('never gets worse as the creature is worn down or falls asleep', () => {
    const rank = (st: BattleState): number => RANK.indexOf(catchWord(st, 0, 'spark_orb', content)!);
    expect(rank(wild(0.1))).toBeGreaterThanOrEqual(rank(wild(1)));
    expect(rank(wild(1, ['sleep']))).toBeGreaterThanOrEqual(rank(wild(1)));
  });

  it('says nothing where nothing can be caught, or for a thing that is no orb', () => {
    expect(catchWord(wild(1, [], false), 0, 'spark_orb', content)).toBeNull();
    expect(catchWord(wild(1), 0, 'no_such_orb', content)).toBeNull();
  });
});
