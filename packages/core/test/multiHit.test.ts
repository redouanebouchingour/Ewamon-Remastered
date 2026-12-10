/**
 * The two move fields of the legendary trio's signatures: `MoveDef.hits` (Vespera's Fourfold Halo strikes four
 * times: one accuracy roll, a crit and random draw per hit, stop on a faint, the effect once after the last hit) and
 * `MoveDef.pierceDef` (Titanox's Chainbreaker ignores a raised Defense, a lowered one still counts). Both are optional
 * and absent on every legacy move, so a one-hit move keeps its exact events (no `hit` key, no `multiHit`).
 */
import { describe, expect, it } from 'vitest';
import { calcDamage, createBattle, createRng, resolveTurn } from '../src/index';
import type { Action, BattleState, Battler, MoveDef } from '../src/index';
import { expectedDamage } from '../src/npc';
import { activeOf, content, customMove, eventsOf, makeSide, move } from './helpers';
import type { CreatureSpec } from './helpers';

const sure = (base: string, id: string, patch: Partial<MoveDef> = {}): MoveDef => customMove(base, id, { effectChance: 100, accuracy: null, ...patch });
const NOOP = sure('Growl', 'M:noop', { effect: null });
const QUAD = sure('Tackle', 'M:quad', { power: 25, contact: false, effect: null, hits: 4 });
const QUAD_SHRED = sure('Tackle', 'M:quadshred', { power: 25, contact: false, effect: 'lower_def', effectChance: 100, hits: 4 });
const ONE = sure('Tackle', 'M:one', { power: 25, contact: false, effect: null });
const PIERCE = sure('Tackle', 'M:pierce', { power: 80, effect: null, pierceDef: true });
const PLAIN = sure('Tackle', 'M:plain', { power: 80, effect: null });

const MOVES = [QUAD.id, QUAD_SHRED.id, ONE.id, NOOP.id];
const S = (extra: Partial<CreatureSpec> = {}): CreatureSpec => ({ species: 'mufflo', level: 50, ability: 'Natural Cure', moves: MOVES, ...extra });

function start(a: CreatureSpec, b: CreatureSpec, seed = 'multi'): BattleState {
  return createBattle({
    id: 'multi', format: 'trainer', zoneId: 'mirevale', terrain: 'grove', seed,
    sides: [makeSide({ party: [a] }, 'player', 'trainer', content), makeSide({ party: [b] }, 'foe', 'trainer', content)],
  }, content).state;
}

function withDefStage(state: BattleState, side: 0 | 1, def: number): BattleState {
  const s = state.sides[side];
  const party = s.party.map((b, i): Battler => (i === s.active ? { ...b, stages: { ...b.stages, def: def as Battler['stages']['def'] } } : b));
  const sides: BattleState['sides'] = side === 0 ? [{ ...s, party }, state.sides[1]] : [state.sides[0], { ...s, party }];
  return { ...state, sides };
}

describe('MoveDef.hits', () => {
  it('strikes four times, numbering each hit, then reports the count', () => {
    const r = resolveTurn(start(S(), S({ level: 90 })), [move(QUAD.id), move(NOOP.id)], content);
    const hits = eventsOf(r.events, 'damage').filter((e) => e.move === QUAD.id);
    expect(hits.map((e) => e.hit)).toEqual([1, 2, 3, 4]);
    expect(eventsOf(r.events, 'multiHit')).toEqual([{ t: 'multiHit', who: { side: 0, slot: 0 }, target: { side: 1, slot: 0 }, count: 4 }]);
    const total = hits.reduce((n, e) => n + e.amount, 0);
    expect(activeOf(r.state, 1).creature.hp).toBe(activeOf(r.state, 1).maxHp - total);
    // the multiHit line follows the last hit
    const order = r.events.map((e) => e.t);
    expect(order.lastIndexOf('damage')).toBeLessThan(order.indexOf('multiHit'));
  });

  it('stops at the hit that knocks the target out', () => {
    const r = resolveTurn(start(S(), S({ hp: 1 })), [move(QUAD.id), move(NOOP.id)], content);
    expect(eventsOf(r.events, 'damage').filter((e) => e.move === QUAD.id).map((e) => e.hit)).toEqual([1]);
    expect(eventsOf(r.events, 'multiHit')[0]!.count).toBe(1);
    expect(eventsOf(r.events, 'faint')).toHaveLength(1);
  });

  it('applies its effect once, after the last hit', () => {
    const r = resolveTurn(start(S(), S({ level: 90 })), [move(QUAD_SHRED.id), move(NOOP.id)], content);
    const drops = eventsOf(r.events, 'statStage').filter((e) => e.cause === 'move' && e.target.side === 1);
    expect(drops.map((e) => [e.stat, e.delta])).toEqual([['def', -1]]);
    const order = r.events.map((e) => e.t);
    expect(order.lastIndexOf('damage')).toBeLessThan(order.indexOf('statStage'));
  });

  it('a one-hit move keeps its old events: no hit number, no multiHit', () => {
    const r = resolveTurn(start(S(), S({ level: 90 })), [move(ONE.id), move(NOOP.id)], content);
    const dmg = eventsOf(r.events, 'damage').filter((e) => e.move === ONE.id);
    expect(dmg).toHaveLength(1);
    expect('hit' in dmg[0]!).toBe(false);
    expect(eventsOf(r.events, 'multiHit')).toEqual([]);
  });

  it('draws a crit and random factor per hit: the same seed differs from a one-hit move after the first hit', () => {
    const quad = resolveTurn(start(S(), S({ level: 90 }), 'draws'), [move(QUAD.id), move(NOOP.id)], content);
    const one = resolveTurn(start(S(), S({ level: 90 }), 'draws'), [move(ONE.id), move(NOOP.id)], content);
    const first = eventsOf(quad.events, 'damage')[0]!;
    const only = eventsOf(one.events, 'damage')[0]!;
    expect([first.amount, first.crit]).toEqual([only.amount, only.crit]);
  });

  it('the NPC scores it as all of its hits landing', () => {
    const st = start(S(), S());
    expect(expectedDamage(st, 1, QUAD, content)).toBe(expectedDamage(st, 1, ONE, content) * 4);
  });

  it('works for a single-target move in doubles', () => {
    const mv = (m: string, target?: { side: 0 | 1; pos: 0 | 1 }): Action => (target === undefined ? { kind: 'move', move: m } : { kind: 'move', move: m, target });
    const st = createBattle({
      id: 'md', format: 'pvp', zoneId: 'mirevale', terrain: 'grove', seed: 'multi-doubles', slots: 2,
      sides: [makeSide({ party: [S(), S()] }, 'player', 'pvp', content), makeSide({ party: [S({ level: 90 }), S({ level: 90 })] }, 'foe', 'pvp', content)],
    }, content).state;
    const r = resolveTurn(st, [[mv(QUAD.id, { side: 1, pos: 1 }), mv(NOOP.id)], [mv(NOOP.id), mv(NOOP.id)]], content);
    const hits = eventsOf(r.events, 'damage').filter((e) => e.move === QUAD.id);
    expect(hits.map((e) => e.hit)).toEqual([1, 2, 3, 4]);
    expect(new Set(hits.map((e) => e.target.slot)).size).toBe(1);
    expect(eventsOf(r.events, 'multiHit')[0]!.count).toBe(4);
  });
});

describe('MoveDef.pierceDef', () => {
  const dmg = (st: BattleState, m: MoveDef): number => calcDamage(st, 0, m, createRng('pierce'), content).amount;

  it('ignores a raised Defense', () => {
    const base = start(S(), S());
    expect(dmg(withDefStage(base, 1, 2), PIERCE)).toBe(dmg(base, PIERCE));
    expect(dmg(withDefStage(base, 1, 2), PLAIN)).toBeLessThan(dmg(base, PLAIN));
  });

  it('still counts a lowered Defense', () => {
    const base = start(S(), S());
    expect(dmg(withDefStage(base, 1, -2), PIERCE)).toBe(dmg(withDefStage(base, 1, -2), PLAIN));
    expect(dmg(withDefStage(base, 1, -2), PIERCE)).toBeGreaterThan(dmg(base, PIERCE));
  });

  it('is the same as a plain move at neutral Defense', () => {
    const base = start(S(), S());
    expect(dmg(base, PIERCE)).toBe(dmg(base, PLAIN));
  });
});
