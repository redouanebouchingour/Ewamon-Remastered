/**
 * The team learns together (`BattleState.teamExp`): the standing bench gets its share, whoever stands below the beaten
 * creature learns faster. Absent, the state, its digest, every event and every number are what they were before.
 */
import { describe, expect, it } from 'vitest';
import { createBattle, digestBattleState, expGain, resolveTurn, teamExpGain } from '../src/index';
import type { BattleEvent, CreateBattleOpts, TeamExp } from '../src/index';
import { content, makeSide } from './helpers';

const RULE: TeamExp = { bench: 50, catchUp: 20, catchUpMax: 200 };

const opts = (teamExp?: TeamExp, format: 'wild' | 'trainer' = 'wild'): CreateBattleOpts => ({
  id: 'team-exp', format, zoneId: 'mirevale', terrain: 'grove', seed: 7,
  sides: [
    makeSide({ party: [{ species: 'bramblecub', level: 60 }, { species: 'glimfin', level: 5 }, { species: 'mossling', level: 20 }, { species: 'cindercap', level: 9, hp: 0 }] }, 'player', format, content),
    makeSide({ party: [{ species: 'smellduck', level: 10 }] }, 'foe', format, content),
  ],
  ...(teamExp !== undefined ? { teamExp } : {}),
});

/** exp gained per slot over a won fight */
function fight(o: CreateBattleOpts): { readonly gains: Record<number, number>; readonly events: BattleEvent[] } {
  let st = createBattle(o, content).state;
  const events: BattleEvent[] = [];
  for (let i = 0; i < 40 && st.ended === null; i++) {
    const r = resolveTurn(st, [{ kind: 'move', move: st.sides[0].party[0]!.creature.moves[0]!.id }, null], content);
    st = r.state;
    events.push(...r.events);
  }
  expect(st.ended).toEqual({ winner: 0 });
  const gains: Record<number, number> = {};
  for (const e of events) if (e.t === 'expGain') gains[e.who.slot] = (gains[e.who.slot] ?? 0) + e.amount;
  return { gains, events };
}

describe('teamExpGain', () => {
  it('a participant never learns less than the plain gain; levels below add, up to the most; the bench gets its share', () => {
    expect(teamExpGain(100, 10, 10, true, RULE)).toBe(100);
    expect(teamExpGain(100, 40, 10, true, RULE)).toBe(100);
    expect(teamExpGain(100, 7, 10, true, RULE)).toBe(160);
    expect(teamExpGain(100, 1, 60, true, RULE)).toBe(300);
    expect(teamExpGain(100, 10, 10, false, RULE)).toBe(50);
    expect(teamExpGain(100, 7, 10, false, RULE)).toBe(80);
    expect(teamExpGain(1, 10, 10, false, RULE)).toBe(0);
  });
});

describe('a battle with teamExp', () => {
  const plain = expGain(content.species('smellduck'), 10, false);

  it('teaches the standing bench by its own level, and never the fainted', () => {
    const { gains } = fight(opts(RULE));
    expect(gains[0]).toBe(plain);
    expect(gains[1]).toBe(Math.floor(Math.floor((plain * 200) / 100) / 2)); // Lv 5 against Lv 10: +100 %, half
    expect(gains[2]).toBe(Math.floor(plain / 2));
    expect(gains[3]).toBeUndefined();
  });

  it('absent: participants only, the same state and digest as ever; present: the digest covers it', () => {
    expect(fight(opts()).gains).toEqual({ 0: plain });
    const a = createBattle(opts(), content).state;
    const b = createBattle(opts(RULE), content).state;
    expect('teamExp' in a).toBe(false);
    expect(b.teamExp).toEqual(RULE);
    expect(digestBattleState(b)).not.toBe(digestBattleState(a));
  });

  it('is carried through a doubles battle and its turns', () => {
    const o = opts(RULE, 'trainer');
    const foe = makeSide({ party: [{ species: 'smellduck', level: 10 }, { species: 'glimp', level: 10 }] }, 'foe', 'trainer', content);
    const d = createBattle({ ...o, sides: [o.sides[0], foe], slots: 2 }, content).state;
    expect(d.teamExp).toEqual(RULE);
  });
});
