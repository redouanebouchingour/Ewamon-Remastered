/**
 * The Giant Den's run, pure (rooms/denRun.ts): the crew and its picks, `begin` and the level-55 copies, the fork
 * votes (all voted, the timeout, a tie to the leader), the chambers in order and the legend's, a chamber won heals
 * 25 % and stands the fainted, a catch offers a swap (none after the legend), a lost chamber ends the run, leaving,
 * the time limit, and the view.
 */
import { describe, expect, it } from 'vitest';
import { GIANT_DEN, createContentIndex, denPlan } from '@ewa/content';
import { calcMaxHp } from '@ewa/core';
import type { CreatureInstance } from '@ewa/core';
import { DenStateMsg } from '@ewa/protocol';
import { DenRun, denCopyId } from '../src/rooms/denRun';
import { newCreature, withSyntheticId } from '../src/game/creatures';

const content = createContentIndex();
let n = 0;
const uuid = (): string => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`;
const mk = (species: string, level: number): CreatureInstance => withSyntheticId(newCreature(content, species, level), uuid());
const plan = denPlan('0badc0de', 100);
const A = { playerId: 'a', name: 'Ann', body: 'b0' };
const B = { playerId: 'b', name: 'Bo', body: 'b1' };

function crew(over: { voteMs?: number; maxRunMs?: number } = {}) {
  const run = new DenRun({ runId: 'aaaaaaaa-0000-4000-8000-000000000001', code: 'ABCDE', plan, content, ...over }, A);
  run.join(B);
  run.setPresent('a', true);
  run.setPresent('b', true);
  const pa = [mk('titanox', 30), mk('necrion', 70), mk('bramblecub', 12)];
  const pb = [mk('infernomorel', 40)];
  const parties = new Map([['a', pa], ['b', pb]]);
  return { run, pa, pb, parties };
}

function begun(over: { voteMs?: number; maxRunMs?: number } = {}) {
  const c = crew(over);
  expect(c.run.pick('a', [c.pa[0]!.id, c.pa[1]!.id], c.pa).ok).toBe(true);
  expect(c.run.pick('b', [c.pb[0]!.id], c.pb).ok).toBe(true);
  c.run.ready('a', true);
  c.run.ready('b', true);
  expect(c.run.begin('a', c.parties, 1_000).ok).toBe(true);
  return c;
}

describe('the Giant Den run', () => {
  it('gathers: picks 1..3 distinct party creatures, ready needs picks, only the leader begins when all are ready', () => {
    const { run, pa, pb, parties } = crew();
    expect(run.pick('a', [], pa)).toEqual({ ok: false, refusal: 'badPicks' });
    expect(run.pick('a', [pa[0]!.id, pa[0]!.id], pa)).toEqual({ ok: false, refusal: 'badPicks' });
    expect(run.pick('a', [pb[0]!.id], pa)).toEqual({ ok: false, refusal: 'badPicks' });
    expect(run.ready('a', true)).toEqual({ ok: false, refusal: 'notReady' });
    expect(run.pick('a', pa.map((c) => c.id), pa).ok).toBe(true);
    run.ready('a', true);
    expect(run.begin('a', parties, 0)).toEqual({ ok: false, refusal: 'notReady' });
    run.pick('b', [pb[0]!.id], pb);
    run.ready('b', true);
    expect(run.begin('b', parties, 0)).toEqual({ ok: false, refusal: 'notLeader' });
    expect(run.join({ playerId: 'c', name: 'C', body: 'b0' })).toBe('ok');
    expect(run.join({ playerId: 'd', name: 'D', body: 'b0' })).toBe('ok');
    expect(run.join({ playerId: 'e', name: 'E', body: 'b0' })).toBe('full');
    // c and d never came into the room: begin drops them
    expect(run.begin('a', parties, 0).ok).toBe(true);
    expect(run.crew.map((m) => m.playerId)).toEqual(['a', 'b']);
    expect(run.join({ playerId: 'f', name: 'F', body: 'b0' })).toBe('started');
  });

  it('begin copies each pick at level 55, full hp, with a den id; the party rows are untouched', () => {
    const { run, pa } = begun();
    const copies = run.member('a')!.copies;
    expect(copies.map((c) => c.id)).toEqual([denCopyId(pa[0]!.id), denCopyId(pa[1]!.id)]);
    for (const c of copies) {
      expect(c.level).toBe(55);
      expect(c.hp).toBe(calcMaxHp(content.species(c.speciesId).baseHp, 55));
    }
    expect(pa[1]!.level).toBe(70);
    expect(run.phase).toBe('fork');
    expect(run.chamber).toBe(0);
    expect(run.voteEndsAt).toBe(1_000 + GIANT_DEN.voteMs);
  });

  it('a fork closes when everyone voted (majority), on the timeout, and a tie goes to the leader', () => {
    const { run } = begun();
    run.vote('a', 1, 2_000);
    expect(run.phase).toBe('fork');
    run.vote('b', 1, 2_000);
    expect(run.phase).toBe('chamber');
    expect(run.path).toEqual([1]);
    expect(run.giant?.species).toBe(plan.forks[0]![1].species);
    expect(run.zoneId).toBe(plan.chambers[0]);
    run.chamberOver(true, 3_000);
    // a tie (1 vs 0 from the two members): the leader's vote
    run.vote('b', 1, 3_100);
    run.vote('a', 0, 3_100);
    expect(run.path).toEqual([1, 0]);
    run.chamberOver(true, 4_000);
    // nobody votes: the timeout takes the leader's (none) → tunnel 0
    expect(run.tick(4_000 + GIANT_DEN.voteMs - 1).voteClosed).toBe(false);
    expect(run.tick(4_000 + GIANT_DEN.voteMs).voteClosed).toBe(true);
    expect(run.path).toEqual([1, 0, 0]);
    expect(run.phase).toBe('chamber');
  });

  it('after the third chamber the legend: no fork, the legend chamber, then cleared at depth 4', () => {
    const { run } = begun();
    for (let i = 0; i < 3; i++) {
      run.vote('a', 0, 0);
      run.vote('b', 0, 0);
      expect(run.chamber).toBe(i);
      run.chamberOver(true, 10 + i);
    }
    expect(run.phase).toBe('chamber');
    expect(run.chamber).toBe(3);
    expect(run.isLegendChamber).toBe(true);
    expect(run.giant).toEqual(plan.legend);
    expect(run.zoneId).toBe(plan.chambers[3]);
    run.chamberOver(true, 50_000);
    expect(run.outcome()).toEqual({ reason: 'cleared', depth: 4, cleared: true, timeMs: 49_000 });
  });

  it('a won chamber heals every copy by half and stands the fainted; a lost one ends the run with its depth', () => {
    const { run } = begun();
    run.vote('a', 0, 0);
    run.vote('b', 0, 0);
    const [c0, c1] = run.member('a')!.copies;
    run.raidUpdate([{ playerId: 'a', after: [{ ...c0!, hp: 0, status: ['burn'] }, { ...c1!, hp: 10 }] }]);
    expect(run.living(run.member('a')!)).toBe(true);
    run.chamberOver(true, 5_000);
    const max0 = calcMaxHp(content.species(c0!.speciesId).baseHp, 55);
    const max1 = calcMaxHp(content.species(c1!.speciesId).baseHp, 55);
    expect(run.member('a')!.copies[0]!.hp).toBe(Math.floor(max0 * GIANT_DEN.chamberHeal));
    expect(run.member('a')!.copies[0]!.status).toEqual([]);
    expect(run.member('a')!.copies[1]!.hp).toBe(Math.min(max1, 10 + Math.floor(max1 * GIANT_DEN.chamberHeal)));
    run.vote('a', 1, 6_000);
    run.vote('b', 1, 6_000);
    run.chamberOver(false, 9_000);
    expect(run.outcome()).toEqual({ reason: 'lost', depth: 1, cleared: false, timeMs: 8_000 });
  });

  it('a catch is recorded and offers a level-55 copy to swap in (or keep the team); none after the legend', () => {
    const { run } = begun();
    run.vote('a', 0, 0);
    run.vote('b', 0, 0);
    const giant = { ...mk(plan.forks[0]![0].species, 58) };
    run.caught('a', giant);
    const m = run.member('a')!;
    expect(m.caught).toEqual([{ speciesId: giant.speciesId, level: 58, shiny: false, chamber: 0 }]);
    expect(m.swapOffer?.level).toBe(55);
    expect(run.swap('b', null)).toEqual({ ok: false, refusal: 'noOffer' });
    expect(run.swap('a', 'nope')).toEqual({ ok: false, refusal: 'badCopy' });
    const out = m.copies[1]!.id;
    expect(run.swap('a', out).ok).toBe(true);
    expect(m.copies[1]!.speciesId).toBe(giant.speciesId);
    expect(m.copies[1]!.id).toBe(denCopyId(giant.id));
    expect(m.swapOffer).toBeNull();
    // keep the team
    run.caught('b', giant);
    expect(run.swap('b', null).ok).toBe(true);
    expect(run.member('b')!.copies[0]!.speciesId).toBe('infernomorel');
    for (let i = 0; i < 3; i++) {
      if (run.phase === 'fork') {
        run.vote('a', 0, 0);
        run.vote('b', 0, 0);
      }
      run.chamberOver(true, 100 + i);
    }
    expect(run.isLegendChamber).toBe(true);
    run.caught('b', mk(plan.legend.species, 65));
    expect(run.member('b')!.swapOffer).toBeNull();
    expect(run.legendHeldBy('b')).toBe(true);
    expect(run.legendHeldBy('a')).toBe(false);
  });

  it('leaving: in a fork the vote closes without the leaver; the last one out abandons; the time limit fades the run', () => {
    const { run } = begun();
    run.vote('b', 1, 0);
    expect(run.leave('a', 10)).toBe(false);
    expect(run.leaderId).toBe('b');
    expect(run.phase).toBe('chamber');
    expect(run.path).toEqual([1]);
    expect(run.leave('b', 20)).toBe(true);
    expect(run.outcome()?.reason).toBe('abandoned');

    const t = begun({ maxRunMs: 60_000 });
    expect(t.run.tick(60_999).ended).toBe(false);
    expect(t.run.tick(61_000).ended).toBe(true);
    expect(t.run.outcome()?.reason).toBe('faded');
  });

  it('a member leaving while gathering is removed and the leader passes on', () => {
    const { run } = crew();
    run.leave('a', 0);
    expect(run.crew.map((m) => m.playerId)).toEqual(['b']);
    expect(run.leaderId).toBe('b');
  });

  it('the view parses as denState: tunnels show their type, the species only once taken; picks preview the copies', () => {
    const c = crew();
    c.run.pick('a', [c.pa[1]!.id], c.pa);
    const v0 = c.run.toView('a', 0, c.parties);
    expect(DenStateMsg.parse(v0).crew[0]!.picks[0]!.level).toBe(55);
    expect(v0.forks.every((f) => f.tunnels.every((t) => t.species === null))).toBe(true);
    const { run } = begun();
    run.vote('a', 1, 0);
    run.vote('b', 1, 0);
    const v = DenStateMsg.parse(run.toView('a', 0));
    expect(v.forks[0]!.chosen).toBe(1);
    expect(v.forks[0]!.tunnels[1]!.species).toBe(plan.forks[0]![1].species);
    expect(v.forks[0]!.tunnels[0]!.species).toBeNull();
    expect(v.forks[0]!.tunnels[0]!.type).toBe(plan.forks[0]![0].type);
    expect(v.giant).toEqual({ species: plan.forks[0]![1].species, level: plan.forks[0]![1].level });
    expect(v.crew.map((m) => m.picks.length)).toEqual([2, 1]);
    expect(v.legend.species).toBe(plan.legend.species);
  });
});
