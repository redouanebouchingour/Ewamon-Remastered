/**
 * A crew and whoever stands still in it (rooms/crew.ts), on both runs, pure: before the start the leader chooses who comes; after it the crew may go
 * on without somebody who has done nothing for three minutes; a depth pays whoever took part in the floor (the chamber) that made it.
 */
import { describe, expect, it } from 'vitest';
import { createContentIndex, denPlan } from '@ewa/content';
import type { CreatureInstance } from '@ewa/core';
import { newCreature, withSyntheticId } from '../src/game/creatures';
import { CREW_IDLE_MS } from '../src/rooms/crew';
import { DenRun } from '../src/rooms/denRun';
import { DreamRun } from '../src/rooms/dreamriftRun';

const content = createContentIndex();
let n = 0;
const mon = (): CreatureInstance => withSyntheticId(newCreature(content, 'titanox', 30), `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`);
const who = (id: string) => ({ playerId: id, name: id.toUpperCase(), body: 'ranger_f' });
const T0 = 1_000;
const DESCEND_MS = 8_000;

const dream = (): DreamRun =>
  new DreamRun({
    runId: '11111111-1111-4111-8111-111111111111', code: 'ABCDE', dayKey: '2026-12-25', content, descendMs: DESCEND_MS,
    floors: [0, 1, 2, 3].map((i) => ({ index: i, zoneId: `dream_20261225_${i}`, deep: i === 3, echoes: i === 3 ? [] : [`e${i}`], caches: [], relics: [] })),
  }, who('a'));
const den = (): DenRun => new DenRun({ runId: 'aaaaaaaa-0000-4000-8000-000000000001', code: 'ABCDE', plan: denPlan('0badc0de', 100), content }, who('a'));

/** a leads; everybody of `ids` picked one and is ready. */
function gather<R extends DreamRun | DenRun>(run: R, ids: readonly string[]): Map<string, CreatureInstance[]> {
  const parties = new Map<string, CreatureInstance[]>();
  for (const id of ids) {
    if (id !== 'a') expect(run.join(who(id))).toBe('ok');
    const party = [mon()];
    parties.set(id, party);
    run.setPresent(id, true);
    expect(run.pick(id, [party[0]!.id], party).ok).toBe(true);
    expect(run.ready(id, true).ok).toBe(true);
  }
  return parties;
}

describe.each([['the Dreamrift', dream], ['the Giant Den', den]] as const)('%s', (_name, make) => {
  it('before the start the leader sends somebody home, and the code does not let them back in', () => {
    const run = make();
    gather(run, ['a', 'b', 'c']);
    expect(run.sendHome('b', 'c', 0)).toEqual({ ok: false, refusal: 'notLeader' });
    expect(run.sendHome('a', 'a', 0)).toEqual({ ok: false, refusal: 'phase' });
    expect(run.sendHome('a', 'nobody', 0)).toEqual({ ok: false, refusal: 'phase' });
    expect(run.sendHome('a', 'c', 0)).toEqual({ ok: true });
    run.leave('c', 0);
    expect(run.closedTo('c')).toBe(true);
    expect(run.closedTo('d')).toBe(false);
    expect(run.join(who('c'))).toBe('full');
    expect(run.crew.map((m) => m.playerId)).toEqual(['a', 'b']);
  });

  it('after it, only who has done nothing for three minutes; anybody may when that is the leader', () => {
    const run = make();
    expect(run.begin('a', gather(run, ['a', 'b', 'c']), T0).ok).toBe(true);
    expect(run.sendHome('a', 'b', T0 + 1)).toEqual({ ok: false, refusal: 'notIdle' });
    const later = T0 + CREW_IDLE_MS;
    run.acted('a', later);
    run.acted('c', later, false); // a word: they are there
    expect(run.idleOnes(later)).toBe('b');
    expect(run.toView('a', later).crew.map((m) => m.idle ?? false)).toEqual([false, true, false]);
    expect(run.sendHome('c', 'b', later)).toEqual({ ok: false, refusal: 'notLeader' });
    // who fights is not asleep, however long the turn takes; who lost the connection has their own time to come back
    run.setInBattle('b', true);
    expect(run.sendHome('a', 'b', later)).toEqual({ ok: false, refusal: 'notIdle' });
    run.setInBattle('b', false);
    run.setPresent('b', false);
    expect(run.idleOnes(later)).toBe('');
    run.setPresent('b', true);
    expect(run.sendHome('a', 'b', later)).toEqual({ ok: true });
    run.leave('b', later);
    expect(run.inRun().map((m) => m.playerId)).toEqual(['a', 'c']);
    // the leader falls asleep: c may
    const last = later + CREW_IDLE_MS;
    run.acted('c', last);
    expect(run.sendHome('c', 'a', last)).toEqual({ ok: true });
    run.leave('a', last);
    expect(run.leaderId).toBe('c');
    expect(run.toBePaid().map((m) => m.playerId)).toEqual(['a', 'b', 'c']);
  });

  it('who leaves of their own accord is not paid, as before', () => {
    const run = make();
    expect(run.begin('a', gather(run, ['a', 'b']), T0).ok).toBe(true);
    run.leave('b', T0 + 1);
    expect(run.toBePaid().map((m) => m.playerId)).toEqual(['a']);
  });
});

describe('a depth pays who took part in it', () => {
  it('the Dreamrift: the floor before the stair, and the Deep for a clear', () => {
    const run = dream();
    expect(run.begin('a', gather(run, ['a', 'b', 'c']), T0).ok).toBe(true);
    let now = T0;
    for (let floor = 0; floor < 3; floor++) {
      run.acted('a', now);
      if (floor === 0) run.acted('b', now);
      run.acted('c', now, false); // talks, and does nothing
      run.beatAllEchoes();
      expect(run.requestDescend('a', now).ok).toBe(true);
      now += DESCEND_MS;
      expect(run.tick(now).descended).toBe(true);
    }
    run.acted('a', now);
    run.clear(now);
    expect(run.outcome()).toMatchObject({ depth: 4, cleared: true });
    const depths = (id: string) => [1, 2, 3, 4].filter((d) => run.tookPart(id, d));
    expect([depths('a'), depths('b'), depths('c')]).toEqual([[1, 2, 3, 4], [1], []]);
  });

  it('the Giant Den: the chamber, its vote with it', () => {
    const run = den();
    expect(run.begin('a', gather(run, ['a', 'b']), T0).ok).toBe(true);
    run.acted('a', T0);
    run.vote('a', 0, T0);
    run.tick(T0 + run.voteMs);
    expect(run.phase).toBe('chamber');
    run.chamberOver(true, T0 + run.voteMs);
    expect(run.phase).toBe('fork');
    run.acted('b', T0 + run.voteMs);
    expect([run.tookPart('a', 1), run.tookPart('b', 1), run.tookPart('b', 2)]).toEqual([true, false, true]);
  });
});
