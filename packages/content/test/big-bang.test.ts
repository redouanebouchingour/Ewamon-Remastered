/**
 * Voidraxis' Tenjin Form with the game's own rows: the band opens it at or above half hp, it heals and sheds what slowed it, and
 * while it lasts Rift Collapse is Big Bang (`BattleFormDef.signatureMove`), which goes through a raised Defense (`pierceDef`).
 */
import { describe, expect, it } from 'vitest';
import { calcStat, createBattle, projectBattler, resolveTurn, validateAction } from '@ewa/core';
import type { Action, BattleEvent, Battler, BattleState } from '@ewa/core';
import { SPECIES, createContentIndex } from '../src/index';

const content = createContentIndex();
const RIFT = 'Rift Collapse';
const BANG = 'Big Bang';
const GROWL: Action = { kind: 'move', move: 'Growl' };
const transform: Action = { kind: 'move', move: RIFT, transform: true };

function battler(species: string, moves: readonly string[], hpShare = 1): Battler {
  const make = (hp: number): Battler => projectBattler({
    id: species, ownerId: null, speciesId: species, nickname: null, level: 65, exp: 65 ** 3, hp,
    moves: moves.map((id) => ({ id, pp: content.move(id).pp, ppMax: content.move(id).pp })),
    status: [], ability: content.species(species).abilities[0]!, heldItem: null, variantKey: 'normal', isAlpha: false, caughtAt: null,
    ribbons: [], favorite: false, locked: false,
  }, content);
  return make(Math.floor(make(1).maxHp * hpShare));
}
/** Voidraxis with the Tenjin Band against a foe that only growls. */
const start = (hpShare: number): BattleState => createBattle({
  id: 'big-bang', format: 'trainer', zoneId: 'the_rift', terrain: 'grove', seed: 'bang',
  sides: [
    { kind: 'player', party: [battler('voidraxis', [RIFT, 'Draco Impact'], hpShare)], active: 0, trainerId: 'p', canFlee: false, canCatch: false, bands: ['tenjin'] },
    { kind: 'npc', party: [battler('titanox', ['Growl'])], active: 0, trainerId: 'n', canFlee: false, canCatch: false },
  ],
}, content).state;
const mine = (st: BattleState): Battler => st.sides[0].party[0]!;
const used = (events: readonly BattleEvent[]): string | undefined => events.flatMap((e) => (e.t === 'moveUsed' && e.who.side === 0 ? [e.move] : []))[0];

describe('Voidraxis Tenjin', () => {
  it('opens with the band from half hp, takes its numbers and heals a fifth', () => {
    const st = start(0.6);
    const before = mine(st);
    expect(validateAction(st, 0, transform, content)).toBeNull();
    const r = resolveTurn(st, [transform, GROWL], content);
    const me = mine(r.state);
    expect(me.form).toBe('tenjin');
    expect([me.atk, me.def, me.spd]).toEqual([calcStat(145, 65), calcStat(118, 65), calcStat(202, 65)]);
    expect(r.events.find((e) => e.t === 'heal')).toMatchObject({ amount: Math.floor(before.maxHp * 0.2), cause: 'form' });
    expect(validateAction(start(0.4), 0, transform, content)).toBe('cannotTransform');
  });

  it('plays Big Bang in the place of Rift Collapse, which pays the PP; without the form it stays Rift Collapse', () => {
    const r = resolveTurn(start(0.9), [transform, GROWL], content);
    expect(used(r.events)).toBe(BANG);
    expect(mine(r.state).creature.moves.find((m) => m.id === RIFT)?.pp).toBe(4);
    const plain = resolveTurn(start(0.9), [{ kind: 'move', move: RIFT }, GROWL], content);
    expect(used(plain.events)).toBe(RIFT);
  });

  it('goes straight through a raised Defense and is learned by nobody', () => {
    expect(content.move(BANG)).toMatchObject({ type: 'Cosmic', power: 150, accuracy: 90, pp: 5, contact: false, effect: null, pierceDef: true });
    expect(SPECIES.filter((s) => s.moves.includes(BANG) || s.learnableMoves.some((e) => e.move === BANG))).toHaveLength(0);
  });
});
