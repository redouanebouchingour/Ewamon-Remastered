/** A leader's hall rule as the player reads it, and the staged moments of the fight: `battle/hallRule.ts`, `boss.ts`, the timeline. */
import { describe, expect, it } from 'vitest';
import { LEAGUE, createContentIndex, leagueHall } from '@ewa/content';
import { createBattle, projectBattler, resolveTurn } from '@ewa/core';
import type { BattleEvent, BattleState, CreatureInstance, HallOpts, Ref } from '@ewa/core';
import { BOSS_SHOTS, HALL_KINDS } from '@ewa/render';
import { BOSS_FINISH, BOSS_TURN } from '../src/battle/boss';
import { HALL_SFX, hallGauge, hallLine, hallSfx, readAloud } from '../src/battle/hallRule';
import manifest from '../public/audio/manifest.json';
import { createMoveAnimRegistry } from '../src/battle/moveAnims';
import { buildTimeline } from '../src/battle/timeline';
import type { TimelineCtx } from '../src/battle/timeline';
import { TimelinePlayer } from '../src/battle/TimelinePlayer';
import type { TimelineTargets } from '../src/battle/TimelinePlayer';

const content = createContentIndex();
let n = 0;
const creature = (speciesId: string, level: number, hp?: number): CreatureInstance => {
  const sp = content.species(speciesId);
  const c = { id: `c${++n}`, ownerId: null, speciesId, nickname: null, level, exp: level ** 3, hp: 1, moves: sp.moves.map((id) => ({ id, pp: content.move(id).pp, ppMax: content.move(id).pp })), status: [], ability: sp.abilities[0]!, heldItem: null, variantKey: 'normal' as const, isAlpha: false, caughtAt: null, ribbons: [], favorite: false, locked: false };
  const max = projectBattler({ ...c, hp: 9999 }, content).maxHp;
  return { ...c, hp: hp ?? max };
};
const battle = (hall: HallOpts, foes: readonly CreatureInstance[], mine: readonly CreatureInstance[] = [creature('briarbear', 60), creature('briarbear', 60)]) =>
  createBattle({
    id: 'b', format: 'league', zoneId: 'mirevale', terrain: 'grove', seed: 'gauge', hall,
    sides: [
      { kind: 'player', party: mine.map((c) => projectBattler(c, content)), active: 0, trainerId: 'me', canFlee: false, canCatch: false },
      { kind: 'npc', party: foes.map((c) => projectBattler(c, content)), active: 0, trainerId: 'verdant_gym', canFlee: false, canCatch: false },
    ],
  }, content);
const ctx = (st: BattleState, over: Partial<TimelineCtx> = {}): TimelineCtx => ({
  content, registry: createMoveAnimRegistry(), reduced: false, speciesOf: (r: Ref) => st.sides[r.side].party[r.slot]!.creature.speciesId, activeOf: (s) => st.sides[s].active,
  standing: (r) => st.sides[r.side].party[r.slot]!.creature.hp > 0, sendOutOf: () => true, boss: { turn: true, partySize: st.sides[1].party.length }, ...over,
});

describe('a leader\'s hall rule', () => {
  it('every hall has a gauge that says where it stands, in all of its first six turns', () => {
    for (const l of LEAGUE) {
      const hall = leagueHall(l.id)!.hall;
      for (const h of [hall, ...(hall.phases ?? []).map((p) => ({ rule: p.rule }))]) {
        let st = battle(h, l.team.map((m) => creature(m.species, 50)), [creature('thornback', 50), creature('briarbear', 50), creature('solpyre', 50)]).state;
        for (let i = 0; i < 6 && st.ended === null; i++) {
          const g = hallGauge(st, 0, content)!;
          expect(g.now.length, `${l.id} ${h.rule.kind}`).toBeGreaterThan(2);
          expect(g.lit).toBeLessThanOrEqual(g.pips);
          expect(g.lit).toBeGreaterThanOrEqual(0);
          expect(g.now).not.toMatch(/undefined|NaN|-\d/);
          const act = st.sides[0].mustSwitch ? { kind: 'switch' as const, to: st.sides[0].party.findIndex((b) => b.creature.hp > 0) } : st.sides[1].mustSwitch ? null : { kind: 'move' as const, move: st.sides[0].party[st.sides[0].active]!.creature.moves[0]!.id };
          st = resolveTurn(st, [act, null], content).state;
        }
      }
    }
  });

  it('the coils count to the charged turn', () => {
    let st = battle(leagueHall('volt_gym')!.hall, [creature('mufflo', 90)]).state;
    const seen: string[] = [];
    for (let i = 0; i < 4; i++) { const g = hallGauge(st, 0, content)!; seen.push(`${g.lit}/${g.pips} ${g.now}`); st = resolveTurn(st, [{ kind: 'move', move: 'Vine Lash' }, null], content).state; if (st.ended) break; }
    expect(seen.slice(0, 3)).toEqual(['1/3 Charged in 2 turns', '2/3 Charged in 1 turn', '3/3 Charged: the first hit takes it']);
  });

  it('Kirei\'s next move is read aloud, and it is the one she makes', () => {
    let st = battle(leagueHall('kirei')!.hall, LEAGUE.find((l) => l.id === 'kirei')!.team.map((m) => creature(m.species, m.level))).state;
    let said = 0;
    for (let i = 0; i < 8 && st.ended === null; i++) {
      const next = readAloud(st, 0, content);
      const act = st.sides[0].mustSwitch ? { kind: 'switch' as const, to: 1 } : st.sides[1].mustSwitch ? null : { kind: 'move' as const, move: st.sides[0].party[st.sides[0].active]!.creature.moves.find((m) => m.pp > 0)!.id };
      const r = resolveTurn(st, [act, null], content);
      const used = r.events.find((e) => e.t === 'moveUsed' && e.who.side === 1);
      if (next !== null && used !== undefined && used.t === 'moveUsed') { said++; expect(used.move).toBe(next); }
      st = r.state;
    }
    expect(said).toBeGreaterThan(1);
  });

  it('every sound a hall asks for exists', () => {
    for (const rule of HALL_KINDS) for (const cue of ['open', 'step', 'on', 'off', 'hit'] as const) for (const num of [0, 1]) { const id = hallSfx({ rule, cue, n: num }); if (id !== null) expect(HALL_SFX).toContain(id); }
    for (const id of HALL_SFX) expect(Object.keys(manifest.sfx)).toContain(id);
  });

  it('no line of the log is an id, and none has a long dash', () => {
    for (const rule of HALL_KINDS) for (const cue of ['open', 'step', 'on', 'off', 'hit'] as const) for (const num of [0, 1, 3]) {
      const l = hallLine({ t: 'hall', rule, cue, n: num, side: 0, who: { side: 0, slot: 0 } }, 'Bramble', true);
      if (l !== null) { expect(l).toMatch(/[.!]$/); expect(l).not.toMatch(/\u2014|undefined/); }
    }
  });
});

describe('the staged moments of a leader\'s fight', () => {
  it('render holds the same beats', () => {
    expect(BOSS_SHOTS.turn).toMatchObject({ faceMs: BOSS_TURN.faceMs, hallMs: BOSS_TURN.hallMs, totalMs: BOSS_TURN.totalMs });
    expect(BOSS_SHOTS.finish.totalMs).toBe(BOSS_FINISH.totalMs);
  });

  const lastOut = (): { st: BattleState; events: readonly BattleEvent[] } => {
    // two of three down: the replacement that follows brings out the last one
    const first = battle({ rule: { kind: 'hold' } }, [creature('mossling', 5, 1), creature('mossling', 5), creature('mossling', 5)]).state;
    let st: BattleState = { ...first, sides: [first.sides[0], { ...first.sides[1], party: first.sides[1].party.map((b, i) => (i === 1 ? { ...b, creature: { ...b.creature, hp: 0 } } : b)) }] };
    st = resolveTurn(st, [{ kind: 'move', move: 'Vine Lash' }, null], content).state;
    expect(st.sides[1].mustSwitch).toBe(true);
    return { st, events: resolveTurn(st, [null, null], content).events };
  };

  it('the turning point plays before the last one comes out, once, and not under reduced effects', () => {
    const { st, events } = lastOut();
    const tl = buildTimeline(events, ctx(st));
    const at = tl.frames.findIndex((f) => f.k === 'boss');
    const orb = tl.frames.findIndex((f) => f.k === 'sendOut');
    expect(at).toBeGreaterThanOrEqual(0);
    expect(orb).toBeGreaterThan(at);
    expect(tl.frames[orb]!.at - tl.frames[at]!.at).toBe(BOSS_TURN.totalMs);
    expect(buildTimeline(events, ctx(st, { reduced: true })).frames.some((f) => f.k === 'boss')).toBe(false);
    expect(buildTimeline(events, ctx(st, { boss: { turn: false, partySize: 3 } })).frames.some((f) => f.k === 'boss')).toBe(false);
    // two still on the bench: no turning point yet
    const early = battle({ rule: { kind: 'hold' } }, [creature('mossling', 5, 1), creature('mossling', 5), creature('mossling', 5)]).state;
    const ko = resolveTurn(early, [{ kind: 'move', move: 'Vine Lash' }, null], content).state;
    expect(buildTimeline(resolveTurn(ko, [null, null], content).events, ctx(ko)).frames.some((f) => f.k === 'boss')).toBe(false);
  });

  it('a won fight ends on the finish, a lost one does not', () => {
    const st = battle({ rule: { kind: 'count', den: 12 } }, [creature('mossling', 5, 1)]).state;
    const won = resolveTurn(st, [{ kind: 'move', move: 'Vine Lash' }, null], content);
    expect(won.state.ended).toEqual({ winner: 0 });
    expect(buildTimeline(won.events, ctx(st)).frames.filter((f) => f.k === 'boss').map((f) => f.k === 'boss' && f.beat)).toEqual(['finish']);
    const lost = resolveTurn(st, [{ kind: 'forfeit' }, null], content);
    expect(buildTimeline(lost.events, ctx(st)).frames.some((f) => f.k === 'boss')).toBe(false);
  });

  it('a key passes over it: the orb leaves at once, and nothing else is lost', () => {
    const { st, events } = lastOut();
    const seen: string[] = [];
    const t = new Proxy({} as TimelineTargets, { get: (_x, k) => (k === 'arrived' || k === 'hitstopEnabled' || k === 'slowmoEnabled' ? () => true : (a: unknown) => { seen.push(k === 'boss' ? `boss:${String(a)}` : String(k)); }) });
    const p = new TimelinePlayer(t);
    p.play(buildTimeline(events, ctx(st)));
    for (let i = 0; i < 12; i++) p.step(1000 / 60);
    expect(p.inBeat).toBe(true);
    expect(seen).not.toContain('sendOut');
    expect(p.skipBeat()).toBe(true);
    p.step(1000 / 60);
    expect(seen.filter((s) => s.startsWith('boss'))).toEqual(['boss:turn', 'boss:clear', 'bossOver']);
    expect(seen).toContain('sendOut');
    expect(p.skipBeat()).toBe(false);
  });

  it('says when a staged moment has played out, before the end of the fight is told', () => {
    const st = battle({ rule: { kind: 'count', den: 12 } }, [creature('mossling', 5, 1)]).state;
    const seen: string[] = [];
    const t = new Proxy({} as TimelineTargets, { get: (_x, k) => (k === 'arrived' || k === 'hitstopEnabled' || k === 'slowmoEnabled' ? () => true : () => { seen.push(String(k)); }) });
    const p = new TimelinePlayer(t);
    p.play(buildTimeline(resolveTurn(st, [{ kind: 'move', move: 'Vine Lash' }, null], content).events, ctx(st)));
    for (let i = 0; i < 6000 && p.isPlaying; i++) p.step(1000 / 60);
    expect(seen.filter((s) => s === 'boss' || s === 'bossOver' || s === 'ended')).toEqual(['boss', 'bossOver', 'ended']);
  });

  it('the charge runs into the attacker before the blow', () => {
    let st = battle(leagueHall('volt_gym')!.hall, [creature('mufflo', 90)]).state;
    for (let i = 0; i < 2; i++) st = resolveTurn(st, [{ kind: 'move', move: 'Vine Lash' }, null], content).state;
    const r = resolveTurn(st, [{ kind: 'move', move: 'Vine Lash' }, null], content);
    const f = buildTimeline(r.events, ctx(st)).frames;
    const charge = f.findIndex((x) => x.k === 'hall' && x.cue === 'hit');
    const lunge = f.findIndex((x) => x.k === 'pose' && (x.pose === 'lunge' || x.pose === 'windup'));
    expect(charge).toBeGreaterThanOrEqual(0);
    expect(charge).toBeLessThan(f.findIndex((x) => x.k === 'hp'));
    expect(f[charge]!.at).toBeLessThanOrEqual(f[lunge]!.at + 1);
    expect(f.filter((x) => x.k === 'hall' && x.cue === 'hit')).toHaveLength(1);
  });
});
