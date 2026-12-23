/** The order a battle's 3D bodies load in (`battleModelOrder`, World3D `loadTeams`): the field, its forms, the benches. */
import { describe, expect, it } from 'vitest';
import type { BattleState } from '@ewa/core';
import { battleModelOrder } from '../src/data/content';

type Sides = Pick<BattleState, 'sides'>;
const side = (active: number, ids: readonly string[], actives?: readonly [number, number]): unknown => ({
  active, ...(actives === undefined ? {} : { actives }), party: ids.map((speciesId) => ({ creature: { speciesId } })),
});
const st = (a: unknown, b: unknown): Sides => ({ sides: [a, b] }) as unknown as Sides;

describe('battleModelOrder', () => {
  it('the two on the field first, then their battle forms, then the benches and theirs', () => {
    expect(battleModelOrder(st(side(1, ['zenryu', 'glimfin', 'pebblit']), side(0, ['abysspark', 'zenryu'])))).toEqual([
      'glimfin', 'abysspark', 'abysspark_tenjin', 'zenryu', 'pebblit', 'zenryu_majin',
    ]);
  });
  it('doubles: both positions of a side are on the field; a species both sides bring loads once', () => {
    expect(battleModelOrder(st(side(0, ['glimfin', 'pebblit', 'moflame'], [0, 2]), side(0, ['moflame', 'glimfin'], [0, 1])))).toEqual(['glimfin', 'moflame', 'pebblit']);
  });
});
