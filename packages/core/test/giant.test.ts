/**
 * Gigantify (giant raids, `src/giant.ts`): a trainer's battler grows giant by choice (`Action.gigantify`) once per
 * battle, in a raid only, for GIANT_TURNS turns: max hp x1.5 (hp by ratio), damaging moves x1.3, no flinch. A switch,
 * a faint, the battle's end or the third turn's end shrinks it back. A battle that never uses it keeps its exact shape.
 */
import { describe, expect, it } from 'vitest';
import { GIANT_TURNS, canonicalJson, createBattle, creatureOutsideGiant, giantMaxHp, giantPower, resolveTurn, validateAction } from '../src/index';
import type { Action, BandKind, BattleFormDef, BattleFormat, BattleState, MoveDef } from '../src/index';
import { activeOf, content, customMove, eventTypes, eventsOf, makeSide, move, sw } from './helpers';
import type { CreatureSpec } from './helpers';

const MAJIN: BattleFormDef = {
  id: 'majin', name: 'Majin Form', kind: 'majin', hpBelowPct: 50, baseAtk: 120, baseDef: 20, baseSpd: 110,
  onEnter: { clearNegativeStages: true, lowerFoes: null },
  sprite: { front: 'majin_front', back: 'majin_back' },
};
content.withSpecies({ ...content.species('mufflo'), id: 'G:majin', name: 'Majinmon', battleForm: MAJIN });

const sure = (base: string, id: string, patch: Partial<MoveDef> = {}): MoveDef => customMove(base, id, { effectChance: 100, accuracy: null, ...patch });
const NOOP = sure('Growl', 'G:noop', { effect: null });
const TACKLE = sure('Tackle', 'G:tackle', { effect: null });
const QUICK_FLINCH = sure('Tackle', 'G:quickflinch', { effect: 'flinch', priority: 1, power: 10 });
const MOVES = [TACKLE.id, NOOP.id];

const P = (extra: Partial<CreatureSpec> = {}): CreatureSpec => ({ species: 'bramblecub', level: 50, ability: 'Chlorophyll', moves: MOVES, ...extra });
/** the raid boss: a wild side with a big level so it outlasts a few turns */
const BOSS = (extra: Partial<CreatureSpec> = {}): CreatureSpec => ({ species: 'mufflo', level: 90, ability: 'Natural Cure', moves: [NOOP.id], ...extra });

interface Opts { readonly format?: BattleFormat; readonly seed?: string; readonly bands?: readonly BandKind[] }
function start(a: readonly CreatureSpec[], b: CreatureSpec, o: Opts = {}): BattleState {
  const format = o.format ?? 'raid';
  const s0 = makeSide({ party: a }, 'player', format, content);
  const s1 = makeSide({ party: [b], kind: format === 'raid' || format === 'wild' ? 'wild' : 'npc' }, 'foe', format, content);
  return createBattle({
    id: 'giant', format, zoneId: 'mirevale', terrain: 'none', seed: o.seed ?? 'g',
    sides: [{ ...s0, ...(o.bands !== undefined ? { bands: o.bands } : {}) }, s1],
  }, content).state;
}
const gmove = (id: string, extra: Partial<Extract<Action, { kind: 'move' }>> = {}): Action => ({ kind: 'move', move: id, gigantify: true, ...extra });

describe('Gigantify', () => {
  it('raids only, player sides only, once per battle, never with a transformation', () => {
    expect(validateAction(start([P()], BOSS()), 0, gmove(TACKLE.id), content)).toBeNull();
    for (const format of ['wild', 'trainer', 'league', 'pvp'] as const) {
      expect(validateAction(start([P()], BOSS(), { format }), 0, gmove(TACKLE.id), content)).toBe('cannotGigantify');
    }
    // a move the battler does not know is still the move's own error
    expect(validateAction(start([P()], BOSS()), 0, gmove('G:nope'), content)).toBe('unknownMove');
    // with a transformation in the same action
    expect(validateAction(start([P()], BOSS()), 0, gmove(TACKLE.id, { transform: true }), content)).toBe('cannotGigantify');
    // once per battle
    const r = resolveTurn(start([P()], BOSS()), [gmove(TACKLE.id), null], content);
    expect(r.state.sides[0].gigantified).toBe(true);
    expect(validateAction(r.state, 0, gmove(TACKLE.id), content)).toBe('cannotGigantify');
  });

  it('one gimmick a battle: a side that grew giant never transforms, a side that transformed never grows', () => {
    const st = start([{ species: 'G:majin', level: 50, ability: 'Natural Cure', moves: MOVES, hp: 60 }], BOSS(), { bands: ['majin'] });
    expect(validateAction(st, 0, { kind: 'move', move: TACKLE.id, transform: true }, content)).toBeNull();
    const grown = resolveTurn(st, [gmove(TACKLE.id), null], content).state;
    expect(validateAction(grown, 0, { kind: 'move', move: TACKLE.id, transform: true }, content)).toBe('cannotTransform');
    const transformed = resolveTurn(st, [{ kind: 'move', move: TACKLE.id, transform: true }, null], content).state;
    expect(validateAction(transformed, 0, gmove(TACKLE.id), content)).toBe('cannotGigantify');
  });

  it('grows before any move: max hp x1.5, hp by ratio, three turns, then shrinks back by ratio', () => {
    const st = start([P({ hp: 50 })], BOSS());
    const me0 = activeOf(st, 0);
    const r1 = resolveTurn(st, [gmove(TACKLE.id), null], content);
    const types = eventTypes(r1.events);
    expect(types.indexOf('giantStart')).toBeGreaterThan(types.indexOf('turnStart'));
    expect(types.indexOf('giantStart')).toBeLessThan(types.indexOf('moveUsed'));
    const start1 = eventsOf(r1.events, 'giantStart')[0]!;
    expect(start1).toEqual({ t: 'giantStart', who: { side: 0, slot: 0 }, hp: Math.floor((50 * giantMaxHp(me0.maxHp)) / me0.maxHp), maxHp: giantMaxHp(me0.maxHp), turns: GIANT_TURNS });
    const me1 = activeOf(r1.state, 0);
    expect(me1.maxHp).toBe(giantMaxHp(me0.maxHp));
    expect(me1.volatile.giant).toEqual({ turns: GIANT_TURNS - 1, baseMaxHp: me0.maxHp });

    const r2 = resolveTurn(r1.state, [move(TACKLE.id), null], content);
    expect(activeOf(r2.state, 0).volatile.giant?.turns).toBe(1);
    expect(eventsOf(r2.events, 'giantEnd')).toHaveLength(0);
    const r3 = resolveTurn(r2.state, [move(TACKLE.id), null], content);
    const end = eventsOf(r3.events, 'giantEnd');
    expect(end).toHaveLength(1);
    const me3 = activeOf(r3.state, 0);
    expect(me3.maxHp).toBe(me0.maxHp);
    expect(me3.volatile.giant).toBeUndefined();
    expect(end[0]).toEqual({ t: 'giantEnd', who: { side: 0, slot: 0 }, hp: me3.creature.hp, maxHp: me0.maxHp });
    // the boss used a status move only: no damage taken, so the ratio returns the hp it started with
    expect(me3.creature.hp).toBe(50);
  });

  it('a giant battler hits x1.3 with the same rolls', () => {
    const st = start([P()], BOSS());
    const plain = eventsOf(resolveTurn(st, [move(TACKLE.id), null], content).events, 'damage').find((d) => d.target.side === 1)!;
    const giant = eventsOf(resolveTurn(st, [gmove(TACKLE.id), null], content).events, 'damage').find((d) => d.target.side === 1)!;
    expect(giant.amount).toBeGreaterThan(plain.amount);
    expect(giantPower({ volatile: { giant: { turns: 1, baseMaxHp: 1 } } } as never, 40)).toBe(52);
    expect(giantPower({ volatile: {} } as never, 40)).toBe(40);
    expect(giantPower({ volatile: { giant: { turns: 1, baseMaxHp: 1 } } } as never, 0)).toBe(0);
  });

  it('a giant battler never flinches', () => {
    const st = start([P()], BOSS({ moves: [QUICK_FLINCH.id] }));
    const plain = resolveTurn(st, [move(TACKLE.id), null], content);
    expect(eventTypes(plain.events)).toContain('flinch');
    const giant = resolveTurn(st, [gmove(TACKLE.id), null], content);
    expect(eventTypes(giant.events)).not.toContain('flinch');
    expect(eventsOf(giant.events, 'moveUsed').some((m) => m.who.side === 0)).toBe(true);
  });

  it('a switch shrinks it back as it leaves', () => {
    const st = start([P(), P({ species: 'mufflo' })], BOSS());
    const r1 = resolveTurn(st, [gmove(TACKLE.id), null], content);
    const r2 = resolveTurn(r1.state, [sw(1), null], content);
    const types = eventTypes(r2.events);
    expect(types.indexOf('giantEnd')).toBeLessThan(types.indexOf('switchOut'));
    const benched = r2.state.sides[0].party[0]!;
    expect(benched.maxHp).toBe(activeOf(st, 0).maxHp);
    expect(benched.volatile.giant).toBeUndefined();
  });

  it('the battle end shrinks every giant battler before battleEnd', () => {
    const st = start([P({ level: 100 })], BOSS({ level: 5 }));
    const r = resolveTurn(st, [gmove(TACKLE.id), null], content);
    expect(r.state.ended).toEqual({ winner: 0 });
    const types = eventTypes(r.events);
    expect(types.indexOf('giantEnd')).toBeGreaterThan(-1);
    expect(types.indexOf('giantEnd')).toBeLessThan(types.indexOf('battleEnd'));
    expect(activeOf(r.state, 0).volatile.giant).toBeUndefined();
    expect(activeOf(r.state, 0).maxHp).toBe(activeOf(st, 0).maxHp);
  });

  it('creatureOutsideGiant: the creature as a server persists it mid-raid', () => {
    const st = start([P({ hp: 100 })], BOSS());
    const me = activeOf(resolveTurn(st, [gmove(NOOP.id), null], content).state, 0);
    expect(me.creature.hp).toBeGreaterThan(100);
    expect(creatureOutsideGiant(me).hp).toBe(100);
    expect(creatureOutsideGiant(activeOf(st, 0))).toBe(activeOf(st, 0).creature);
  });

  it('a battle that never grows keeps its exact shape (no giant keys)', () => {
    let st = start([P()], BOSS());
    for (let i = 0; i < 3; i++) st = resolveTurn(st, [move(TACKLE.id), null], content).state;
    const json = canonicalJson(st);
    expect(json).not.toContain('"giant":');
    expect(json).not.toContain('"gigantified":');
  });
});
