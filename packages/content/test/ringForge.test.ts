/** The ring anvil of Cinderhold (SPEC §3.31): the fire is Karn's hall's, every order can be made, the order of the blows matters, and the story takes its steps in order. */
import { TYPE_NAMES } from '@ewa/core';
import { describe, expect, it } from 'vitest';
import {
  OLD_RING, QUESTS, RING_FLAGS, RING_FORGE, RING_ORDERS, RING_TEMPERS, flagTitlesOf, getHeightfield, isWalkable, leagueHall, markNow, mayMake, newRing, reachFromSpawn, ringCode, ringDone,
  ringJobs, ringLook, ringNext, ringOrder, ringOrderFlags, ringPar, ringProblems, ringStep, ringTalk, ringWrong, zone, TOWNSFOLK,
} from '../src/index';
import type { RingAct, RingWork } from '../src/index';

const F = RING_FLAGS;
const B: RingAct = { act: 'breathe' }; const W: RingAct = { act: 'water' };
const S = (place: number): RingAct => ({ act: 'strike', place });
const run = (w: RingWork, ...acts: RingAct[]): RingWork => acts.reduce((x, a) => { const n = ringStep(x, a); if (n === null) throw new Error(`refused: ${JSON.stringify(a)}`); return n; }, w);

describe('the fire', () => {
  it('is the fire of Karn\'s hall: three degrees, three turns, and water puts it out', () => {
    const rule = leagueHall('blaze_gym')!.hall.rule;
    if (rule.kind !== 'forge') throw new Error('Karn has another rule: the anvil must teach that one');
    expect([rule.heat, rule.turns]).toEqual([RING_FORGE.flareAt, RING_FORGE.flareBlows]);
    const hot = run(newRing(null, 'c'), B, B, B);
    expect(hot.flare).toBe(3);
    expect(ringStep(hot, B)).toBeNull();
    expect(run(hot, W)).toMatchObject({ heat: 0, flare: 0 });
    expect(run(hot, S(0), S(1), S(2))).toMatchObject({ heat: 0, flare: 0, marks: [3, 3, 3, null, null] });
  });

  it('cools a degree with every blow, and marks by how hot it was', () => {
    const w = run(newRing(null, 'c'), B, B);
    expect(markNow(w)).toBe(2);
    expect(run(w, S(0), S(1), S(2))).toMatchObject({ heat: 0, marks: [2, 1, 0, null, null] });
    expect(ringStep(newRing(null, 'c'), W)).toBeNull();
    expect(ringStep(run(w, S(0)), S(0))).toBeNull();
    for (const bad of [-1, 5, 0.5, NaN]) expect(ringStep(w, S(bad))).toBeNull();
  });
});

describe('the orders', () => {
  it('stand on ground a trainer reaches, and can all be made', () => {
    expect(ringProblems()).toEqual([]);
    const h = getHeightfield('cinderhold'); const { x, z } = RING_FORGE.stand;
    expect(isWalkable(h, x, z)).toBe(true);
    expect(reachFromSpawn('cinderhold')[Math.round((z - h.originZ) / h.step) * h.res + Math.round((x - h.originX) / h.step)]).toBe(1);
  });

  it('teach the flare first: the old ring is three breaths and three blows', () => {
    expect(ringPar(OLD_RING)).toBe(3);
    const w = run(newRing('old', 'c'), B, B, B, S(0), S(1), S(2));
    expect(ringDone(w)).toBe(true);
    expect(ringWrong(w)).toBe(-1);
    expect(w.metal).toBe('i');
  });

  it('cost more breaths to whoever strikes them top to foot', () => {
    const topDown = (id: string): number => {
      const o = ringOrder(id)!; let w = newRing(id, o.metal);
      o.marks.forEach((m, i) => {
        while (markNow(w) !== m) w = run(w, markNow(w) > m ? W : B);
        w = run(w, S(i));
      });
      expect(ringWrong(w)).toBe(-1);
      return w.breaths;
    };
    expect(Object.fromEntries(RING_ORDERS.map((o) => [o.id, [ringPar(o), topDown(o.id)]]))).toEqual({ cart: [3, 3], watch: [3, 9], bread: [4, 5], boots: [5, 8], teo: [5, 11] });
  });
});

describe('a ring as a word', () => {
  it('says the metal, the marks and who was at the bellows, and nothing else passes for one', () => {
    const w = run(newRing(null, 's'), B, B, B, S(0), S(2), S(4), S(1), S(3));
    const code = ringCode(w, 'Fire');
    expect(code).toBe('s303031');
    expect(ringLook(code)).toEqual({ metal: 's', marks: [3, 0, 3, 0, 3], temper: 'Fire' });
    for (const bad of ['', 'x303031', 's303', 's3030310', 's403031', 's30303z', 'S303031']) expect(ringLook(bad), bad).toBeNull();
    expect([...RING_TEMPERS].sort()).toEqual([...TYPE_NAMES].sort());
    for (const t of TYPE_NAMES) expect(ringLook(ringCode(w, t))?.temper).toBe(t);
  });
});

describe('the story', () => {
  it('goes the smith, Brann, the anvil, the anvil', () => {
    const flags = new Set<string>(); const seen: (string | null)[] = [];
    for (let i = 0; i < 9; i++) {
      const next = ringNext(flags);
      if (next === null) break;
      seen.push(next.npc);
      if (next.npc !== null) expect(ringTalk(next.npc, flags)?.sets).toBe(next.flag);
      flags.add(next.flag);
    }
    expect(seen).toEqual(['cinderhold.smith', 'cinderhold.yardmaster', null, null]);
  });

  it('never keeps anybody from their own lines: every row is said once', () => {
    const flags = new Set<string>(['ring:teo', F.old, F.own]);
    for (const npc of ['cinderhold.smith', 'cinderhold.yardmaster', 'cinderhold.sable_neighbour', 'solenne.hospital_nurse']) {
      for (let i = 0; i < 6; i++) { const t = ringTalk(npc, flags); if (t !== null) { expect(t.sets).not.toBeNull(); flags.add(t.sets!); } }
      expect(ringTalk(npc, flags), npc).toBeNull();
      const [zoneId] = npc.split('.'); const who = zone(zoneId as 'cinderhold').npcs.find((n) => n.id === npc)!;
      expect([who.when, who.until]).toEqual([null, null]);
    }
  });

  it('opens the anvil step by step', () => {
    expect(ringJobs(new Set([F.heard]))).toEqual({ old: false, own: false, orders: [] });
    expect(mayMake('old', new Set([F.tongs]))).toBe(true);
    expect(mayMake(null, new Set([F.tongs]))).toBe(false);
    const own = new Set<string>([F.tongs, F.old]);
    expect(mayMake(null, own)).toBe(true);
    expect(mayMake('old', own)).toBe(false);
    expect(mayMake('cart', own)).toBe(false);
    own.add(F.own);
    expect(ringJobs(own).orders.map((o) => o.id)).toEqual(['cart', 'watch', 'bread', 'boots']);
    expect(mayMake('teo', own)).toBe(false);
    expect(mayMake('nobody', own)).toBe(false);
  });

  it('pays the slate with its last order', () => {
    const held = new Set(RING_ORDERS.slice(1).map((o) => o.flag));
    expect(ringOrderFlags(RING_ORDERS[1]!, new Set())).toEqual([RING_ORDERS[1]!.flag]);
    expect(ringOrderFlags(RING_ORDERS[0]!, held)).toEqual([RING_ORDERS[0]!.flag, F.slate]);
    expect(ringOrderFlags(OLD_RING, new Set(RING_ORDERS.map((o) => o.flag)))).toEqual([F.old]);
    expect(flagTitlesOf(new Set([F.own, F.slate]))).toEqual(['Ringmaker', 'By Appointment']);
  });

  it('is told by a quest that gates nothing, and by the people it was for', () => {
    const q = QUESTS.find((x) => x.id === 'q19_own_ring')!;
    expect(q.objectives.flatMap((o) => (o.objective.kind === 'flag' ? [o.objective.flag] : []))).toEqual([F.heard, F.tongs, F.old, F.own]);
    expect(QUESTS.some((x) => x.requires.includes(q.id))).toBe(false);
    const since = TOWNSFOLK.filter((t) => t.zoneId === 'cinderhold').flatMap((t) => (t.since?.flag.startsWith('ring:') === true ? [t.since.flag] : []));
    expect(since.sort()).toEqual(RING_ORDERS.filter((o) => o.id !== 'teo').map((o) => o.flag).sort());
  });
});
