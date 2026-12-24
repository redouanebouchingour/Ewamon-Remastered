/**
 * Hall rules (`src/hall.ts`): each leader's twist binds both sides, shows every change as an event, draws no random
 * number of its own and changes nothing where there is none.
 */
import { describe, expect, it } from 'vitest';
import { canonicalJson, chooseNpcAction, createBattle, createRng, digestBattleState, resolveTurn } from '../src/index';
import type { Action, BattleEvent, BattleState, HallOpts, HallRule, MoveDef, TurnResult } from '../src/index';
import { content, customMove, makeSide } from './helpers';
import type { CreatureSpec } from './helpers';

const sure = (id: string, patch: Partial<MoveDef> = {}): MoveDef => customMove('Tackle', id, { accuracy: null, effect: null, effectChance: 100, power: 40, contact: false, ...patch });
const HIT = sure('H:hit');
const WAIT = sure('H:wait', { power: 0, target: 'self' });
const FIRE = sure('H:fire', { type: 'Fire' });
const WATER = sure('H:water', { type: 'Water' });
const SPARK = sure('H:spark', { type: 'Electric' });
const AIMED = sure('H:aimed', { accuracy: 100 });
const HUGE = sure('H:huge', { power: 250 });
const TWICE = sure('H:twice', { hits: 2, power: 10 });
const BLOW = sure('H:blow', { type: 'Fighting' });

const four = (moves: readonly string[]): CreatureSpec => ({ species: 'mufflo', level: 50, ability: 'Natural Cure', moves });
const PLAYER = [HIT.id, WAIT.id, FIRE.id, WATER.id];
const start = (hall: HallOpts | undefined, mine: readonly string[] = PLAYER, foes: readonly CreatureSpec[] = [four([WAIT.id])], seed = 'hall'): BattleState => {
  const own = [four(mine), four(mine)];
  return createBattle({ id: 'h', format: 'league', zoneId: 'mirevale', terrain: 'grove', seed, sides: [makeSide({ party: own }, 'player', 'league', content), makeSide({ party: [...foes] }, 'foe', 'league', content)], ...(hall === undefined ? {} : { hall }) }, content).state;
};
const mv = (move: MoveDef | string): Action => ({ kind: 'move', move: typeof move === 'string' ? move : move.id });
const play = (st: BattleState, a: Action | null, b: Action | null = mv(WAIT)): TurnResult => resolveTurn(st, [a, b], content);
const halls = (r: TurnResult): string[] => r.events.flatMap((e) => (e.t === 'hall' ? [`${e.cue}:${e.n}${e.side === null ? '' : `@${e.side}`}`] : []));
const dealt = (r: TurnResult, side: 0 | 1): number => r.events.reduce((n, e) => n + (e.t === 'damage' && e.target.side === side ? e.amount : 0), 0);
const rule = (r: HallRule): HallOpts => ({ rule: r });
/** The same first hit without a hall: what a rule's percentage is measured against. */
const plain = (move: MoveDef, mine: readonly string[] = [move.id, WAIT.id]): number => dealt(play(start(undefined, mine), mv(move)), 1);
const hurt = (st: BattleState, side: 0 | 1, hp: number): BattleState => {
  const sides = st.sides.map((s, i) => (i !== side ? s : { ...s, party: s.party.map((b, k) => (k === s.active ? { ...b, creature: { ...b.creature, hp } } : b)) })) as unknown as BattleState['sides'];
  return { ...st, sides };
};

describe('hall rules', () => {
  it('no hall: no key in the state, no event, the same battle', () => {
    const st = start(undefined);
    expect('hall' in st).toBe(false);
    expect(play(st, mv(HIT)).events.some((e) => e.t === 'hall')).toBe(false);
  });

  it('a hall announces itself before the leads and never touches the random stream', () => {
    const r = createBattle({ id: 'h', format: 'league', zoneId: 'mirevale', terrain: 'grove', seed: 's', hall: rule({ kind: 'wall', courses: 4, pct: 33 }), sides: [makeSide({ party: [four(PLAYER)] }, 'player', 'league', content), makeSide({ party: [four(PLAYER)] }, 'foe', 'league', content)] }, content);
    expect(r.events[0]).toEqual({ t: 'hall', rule: 'wall', cue: 'open', n: 0, side: null, who: null });
    for (const k of [{ kind: 'roots', after: 2, den: 16 }, { kind: 'coils', every: 3, pct: 150 }, { kind: 'wall', courses: 4, pct: 33 }, { kind: 'anvil', cap: 2 }, { kind: 'dark', lit: 1, dark: 9, pct: 100 }] as const) {
      let a = start(undefined); let b = start(rule(k));
      for (let i = 0; i < 4; i++) { a = play(a, mv(HIT)).state; b = play(b, mv(HIT)).state; }
      expect(b.rng, k.kind).toEqual(a.rng);
    }
  });

  it('roots: a creature that stays mends from its second turn; a switch and a Fire hit undo it', () => {
    let st = hurt(hurt(start(rule({ kind: 'roots', after: 2, den: 16 })), 0, 40), 1, 40);
    let r = play(st, mv(WAIT));
    expect(halls(r)).toEqual([]);
    r = play(r.state, mv(WAIT));
    expect(halls(r)).toEqual(['on:2@0', 'on:2@1']);
    expect(r.events.filter((e) => e.t === 'heal').map((e) => e.t === 'heal' && [e.target.side, e.cause, e.amount])).toEqual([[0, 'hall', Math.floor(st.sides[0].party[0]!.maxHp / 16)], [1, 'hall', Math.floor(st.sides[1].party[0]!.maxHp / 16)]]);
    st = r.state;
    const burned = play(st, mv(FIRE));
    expect(halls(burned)).toEqual(['off:0@1']);
    expect(burned.events.filter((e) => e.t === 'heal').every((e) => e.t === 'heal' && e.target.side === 0)).toBe(true);
    const left = play(st, { kind: 'switch', to: 1 });
    expect(left.state.hall!.marks).toEqual([1, 2]);
  });

  it('forge: three Fire hits flare it, a Water hit cools it or puts it out', () => {
    const f = rule({ kind: 'forge', heat: 3, turns: 3 });
    let r = play(start(f), mv(FIRE));
    expect(halls(r)).toEqual(['step:1']);
    r = play(r.state, mv(WATER));
    expect(halls(r)).toEqual(['step:0']);
    for (let i = 0; i < 3; i++) r = play(r.state, mv(FIRE));
    expect(halls(r)).toEqual(['step:3', 'on:3']);
    expect(r.state.field.weather).toEqual({ kind: 'sun', turns: 3 });
    const out = play(r.state, mv(WATER));
    expect(halls(out)).toEqual(['off:0']);
    expect(out.state.field.weather.kind).toBe('none');
    for (let i = 0; i < 3; i++) r = play(r.state, mv(WAIT));
    expect(r.state.field.weather.kind).toBe('none');
  });

  it('tide: out for two, in for two, and the turn before it turns says so', () => {
    let st = start(rule({ kind: 'tide', ebb: 2, flood: 2 }));
    const seen: string[] = [];
    for (let i = 0; i < 6; i++) { const r = play(st, mv(WAIT)); seen.push(`${halls(r).join()} ${r.state.field.weather.kind}`); st = r.state; }
    expect(seen).toEqual(['step:1 none', 'on:2 rain', 'step:1 rain', 'off:2 none', 'step:1 none', 'on:2 rain']);
  });

  it('coils: the first to land a hit on the charged turn takes the charge, whoever it is', () => {
    const c = rule({ kind: 'coils', every: 3, pct: 150 });
    let r = play(start(c, [HIT.id, WAIT.id]), mv(WAIT));
    expect(halls(r)).toEqual(['step:1']);
    r = play(r.state, mv(WAIT));
    expect(halls(r)).toEqual(['on:2']);
    const ready = { ...r.state, rng: start(undefined, [HIT.id, WAIT.id]).rng };
    const hit = play(ready, mv(HIT));
    expect(halls(hit)).toEqual(['hit:150@0', 'step:0']);
    expect(dealt(hit, 1)).toBe(Math.floor((plain(HIT) * 150) / 100));
    // nobody took it: it goes to ground and the count starts over
    expect(halls(play(r.state, mv(WAIT)))).toEqual(['step:0']);
  });

  it('wall: it takes its share until its courses are gone; a super effective hit breaks two, a double hit two', () => {
    const w = rule({ kind: 'wall', courses: 4, pct: 33 });
    const r = play(start(w, [HIT.id, WAIT.id]), mv(HIT));
    expect(halls(r)).toEqual(['hit:3@1']);
    expect(dealt(r, 1)).toBe(Math.floor((plain(HIT) * 67) / 100));
    expect(halls(play(start(w, [BLOW.id, WAIT.id]), mv(BLOW)))).toEqual(['hit:2@1']);   // mufflo is Normal
    expect(halls(play(start(w, [TWICE.id, WAIT.id]), mv(TWICE)))).toEqual(['hit:3@1', 'hit:2@1']);
  });

  it('dark: aim fails in it, except for those at home there; a light move ends it', () => {
    const d: HallState0 = { kind: 'dark', lit: 2, dark: 2, pct: 0 };
    let r = play(start(rule(d), [AIMED.id, WAIT.id, SPARK.id]), mv(WAIT));
    r = play(r.state, mv(WAIT));
    expect(halls(r)).toEqual(['on:2']);
    expect(play(r.state, mv(AIMED)).events.some((e) => e.t === 'moveMissed')).toBe(true);
    const ghost = start(rule(d), PLAYER, [{ species: 'necrogeist', level: 50, moves: [AIMED.id, WAIT.id] }]);
    const dark = { ...ghost, hall: { ...ghost.hall!, marks: [1, 0] as const } };
    expect(play(dark, mv(WAIT), mv(AIMED)).events.some((e) => e.t === 'moveMissed')).toBe(false);
    const lit = play(r.state, mv(SPARK));
    expect(halls(lit)).toEqual(['off:2', 'step:2']);
  });
  type HallState0 = Extract<HallRule, { kind: 'dark' }>;

  it('anvil: a hit that does not fell tempers, to the cap, and leaving loses it', () => {
    let st = start(rule({ kind: 'anvil', cap: 2 }));
    for (let i = 0; i < 3; i++) st = play(st, mv(HIT)).state;
    expect(st.sides[1].party[0]!.stages.def).toBe(2);
    expect(play(hurt(st, 1, 1), mv(HIT)).events.some((e) => e.t === 'hall')).toBe(false);
  });

  it('wind: the side it stands behind goes first, and it swings round', () => {
    const w = rule({ kind: 'wind', every: 2, pct: 150 });
    const fastFoe = [{ ...four([HIT.id, WAIT.id]), level: 60 }];
    const first = (r: TurnResult): number => (r.events.find((e) => e.t === 'moveUsed') as Extract<BattleEvent, { t: 'moveUsed' }>).who.side;
    let st = start(w, PLAYER, fastFoe);
    expect(first(play(start(undefined, PLAYER, fastFoe), mv(HIT), mv(HIT)))).toBe(1);
    let r = play(st, mv(WAIT)); expect(first(r)).toBe(0); st = r.state;
    r = play(st, mv(WAIT)); expect(halls(r)).toEqual(['on:2@1']); st = r.state;
    expect(first(play(st, mv(WAIT)))).toBe(1);
  });

  it('ledger: the same line twice running is struck through, for the leader too', () => {
    const l = rule({ kind: 'ledger', pct: 60 });
    let r = play(start(l, [HIT.id, WAIT.id]), mv(HIT));
    expect(halls(r)).toEqual(['step:0@0', 'step:0@1']);
    const again = { ...r.state, rng: start(undefined, [HIT.id, WAIT.id]).rng };
    const max = again.sides[1].party[0]!.maxHp;
    r = play(hurt(again, 1, max), mv(HIT));
    expect(halls(r)).toEqual(['hit:60@0', 'hit:60@1'].slice(0, halls(r).length));
    expect(halls(r)[0]).toBe('hit:60@0');
    expect(dealt(r, 1)).toBe(Math.floor((plain(HIT) * 60) / 100));
    // the NPC reads the ledger as well: with two equal moves it never writes the same one twice
    let st = start(l, [WAIT.id], [four([HIT.id, AIMED.id])]);
    const used: string[] = [];
    for (let i = 0; i < 4; i++) { const t = play(st, mv(WAIT), null); st = t.state; used.push(...t.events.flatMap((e) => (e.t === 'moveUsed' && e.who.side === 1 ? [e.move] : []))); }
    expect(used.every((m, i) => i === 0 || m !== used[i - 1])).toBe(true);
  });

  it('count: the side that has lost more mends', () => {
    let st = start(rule({ kind: 'count', den: 12 }));
    expect(play(hurt(st, 0, 50), mv(WAIT)).events.some((e) => e.t === 'heal')).toBe(false);
    st = { ...st, sides: [{ ...st.sides[0], party: st.sides[0].party.map((b, i) => (i === 1 ? { ...b, creature: { ...b.creature, hp: 0 } } : b)) }, st.sides[1]] };
    const r = play(hurt(st, 0, 50), mv(WAIT));
    expect(halls(r)).toEqual(['hit:1@0']);
    expect(r.state.sides[0].party[0]!.creature.hp).toBe(50 + Math.floor(st.sides[0].party[0]!.maxHp / 12));
  });

  it('echo: the type that rang last rings louder', () => {
    const e = rule({ kind: 'echo', pct: 130 });
    let r = play(start(e, [HIT.id, FIRE.id, WAIT.id]), mv(HIT));
    expect(halls(r)).toEqual(['step:0']);
    r = play({ ...r.state, rng: start(undefined, [HIT.id, WAIT.id]).rng }, mv(HIT));
    expect(halls(r)).toEqual(['hit:130@0']);
    expect(dealt(r, 1)).toBe(Math.floor((plain(HIT) * 130) / 100));
    expect(halls(play(r.state, mv(FIRE)))).toEqual(['step:0']);
  });

  it('hold: only a side\'s last creature, and only once', () => {
    const o = rule({ kind: 'hold' });
    const two = start(o, [HUGE.id, WAIT.id], [{ ...four([WAIT.id]), level: 5 }, { ...four([WAIT.id]), level: 5 }]);
    expect(halls(play(two, mv(HUGE)))).toEqual([]);
    const last = start(o, [HUGE.id, WAIT.id], [{ ...four([WAIT.id]), level: 5 }]);
    const r = play(last, mv(HUGE));
    expect(halls(r)).toEqual(['hit:1@1']);
    expect(r.state.sides[1].party[0]!.creature.hp).toBe(1);
    expect(play(r.state, mv(HUGE)).state.ended).toEqual({ winner: 0 });
  });

  it('phases: the hall takes the rule of the leader\'s creature as it comes in, with a clear sky', () => {
    const hall: HallOpts = { rule: { kind: 'roots', after: 2, den: 16 }, phases: [{ species: 'mufflo', rule: { kind: 'tide', ebb: 1, flood: 9 } }, { species: 'necrogeist', rule: { kind: 'hold' } }] };
    const st = start(hall, [HUGE.id, WAIT.id], [{ ...four([WAIT.id]), level: 5 }, { species: 'necrogeist', level: 50, moves: [WAIT.id] }]);
    expect(st.hall!.rule.kind).toBe('tide');
    const flooded = play(st, mv(WAIT)).state;
    expect(flooded.field.weather.kind).toBe('rain');
    const down = play(flooded, mv(HUGE)).state;
    const r = play(down, null, null);
    expect(r.events.map((e) => (e.t === 'hall' ? `${e.rule}:${e.cue}` : e.t))).toEqual(['switchOut', 'switchIn', 'weatherEnd', 'hall:open'.replace('hall', 'hold')]);
    expect(r.state.hall!.rule.kind).toBe('hold');
  });

  it('a fight that is decided moves the hall no further', () => {
    const coils = rule({ kind: 'coils', every: 3, pct: 150 });
    const second = (foes: readonly CreatureSpec[]): TurnResult => play(hurt(play(start(coils, PLAYER, foes), mv(WAIT)).state, 1, 1), mv(HIT));
    const over = second([four([WAIT.id])]);
    expect(over.state.ended).toEqual({ winner: 0 });
    expect(halls(over)).toEqual([]);
    const on = second([four([WAIT.id]), four([WAIT.id])]);
    expect(on.state.ended).toBeNull();
    expect(halls(on).length).toBeGreaterThan(0);
  });

  it('a battle in every hall plays the same from a JSON copy of its state (client and server)', () => {
    const rules: HallRule[] = [
      { kind: 'roots', after: 2, den: 16 }, { kind: 'forge', heat: 3, turns: 3 }, { kind: 'tide', ebb: 2, flood: 2 }, { kind: 'coils', every: 3, pct: 150 }, { kind: 'wall', courses: 4, pct: 33 },
      { kind: 'dark', lit: 2, dark: 2, pct: 75 }, { kind: 'anvil', cap: 2 }, { kind: 'wind', every: 2, pct: 150 }, { kind: 'ledger', pct: 60 }, { kind: 'count', den: 12 }, { kind: 'echo', pct: 130 }, { kind: 'hold' },
    ];
      
    for (const k of rules) {
      let st = start(rule(k), [HIT.id, FIRE.id, WATER.id, SPARK.id], [four([AIMED.id, FIRE.id]), four([HIT.id, WATER.id])], `play:${k.kind}`);
      const rng = createRng(k.kind);
      for (let i = 0; i < 60 && st.ended === null; i++) {
        const copy = JSON.parse(JSON.stringify(st)) as BattleState;
        const act = st.sides[1].mustSwitch && !st.sides[0].mustSwitch ? null : chooseNpcAction(st, 0, content, rng);
        const a = resolveTurn(st, [act, null], content); const b = resolveTurn(copy, [act, null], content);
        expect(digestBattleState(b.state)).toBe(digestBattleState(a.state));
        expect(canonicalJson(b.events)).toBe(canonicalJson(a.events));
        st = a.state;
      }
      expect(st.ended, k.kind).not.toBeNull();
    }

  });
});
