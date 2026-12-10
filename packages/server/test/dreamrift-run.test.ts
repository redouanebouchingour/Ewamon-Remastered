/**
 * The Dreamrift's pure run model (rooms/dreamriftRun.ts) and the Deep's raid boss (rooms/raidSession.ts):
 * - gathering: the crew (≤ 4), picks (1..3 distinct party creatures, never a fallen one), ready, the leader's begin
 *   (members away dropped), copies at level 50 healed once with `dream:` ids;
 * - echoes (open → fighting, locked for the crew → beaten; a loss reopens), attrition (hp / pp / status carried),
 *   the stair (opens on the last echo), relics (held on a living copy, run relics' effects), caches (crew-wide),
 *   the descend countdown (refused while anyone fights; no battle during it), the descent's relic effects;
 * - the end: woken, faded, abandoned, cleared, depth and time, the per-recipient view;
 * - the raid: a boss that takes its Majin form keeps its form, its stats and the raid's multiplied hp for every
 *   participant (core resets max hp on a form change; `keepRaidHp` puts it back).
 */
import { describe, expect, it } from 'vitest';
import { FALLEN_RIBBON, createContentIndex } from '@ewa/content';
import type { RaidHotspot } from '@ewa/content';
import { atLevel, calcMaxHp, calcStat, createRng } from '@ewa/core';
import type { Action, BattleEvent, Battler, CreatureInstance } from '@ewa/core';
import { DreamRun, dreamCopyId } from '../src/rooms/dreamriftRun';
import type { DreamFloorPlan } from '../src/rooms/dreamriftRun';
import { RaidSession, holdForForm, keepRaidHp, pendingFormLine } from '../src/rooms/raidSession';
import { newCreature, withSyntheticId } from '../src/game/creatures';
import { DREAM_DEV_SHORT, parseDreamDev } from '../src/game/dreamrift';

const content = createContentIndex();
const DAY = '2026-12-10';

let n = 0;
const uuid = (): string => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`;
function mon(species: string, level = 20, over: Partial<CreatureInstance> = {}): CreatureInstance {
  return { ...withSyntheticId(newCreature(content, species, level), uuid()), ...over };
}

function floors(echoes = 2): DreamFloorPlan[] {
  return [0, 1, 2, 3].map((i) => {
    const zoneId = `dream_20261210_${i}`;
    const deep = i === 3;
    return {
      index: i,
      zoneId,
      deep,
      echoes: deep ? [] : Array.from({ length: echoes }, (_, k) => `${zoneId}.echo${k}`),
      caches: [
        { id: `${zoneId}.cache0`, kind: (['spring', 'ether', 'ember'] as const)[i % 3] },
        { id: `${zoneId}.cache1`, kind: (['ember', 'spring', 'ether'] as const)[i % 3] },
      ],
      relics: deep ? [] : ['dream_lucid_fang', 'dream_spring', 'dream_second_wind'],
    };
  });
}

const A = { playerId: 'a', name: 'Ada', body: 'ranger_f' };
const B = { playerId: 'b', name: 'Bo', body: 'ranger_m' };
const C = { playerId: 'c', name: 'Cy', body: 'ranger_m' };
const D = { playerId: 'd', name: 'Di', body: 'ranger_f' };
const E = { playerId: 'e', name: 'Ed', body: 'ranger_m' };

function newRun(o: { echoes?: number; maxRunMs?: number } = {}): DreamRun {
  return new DreamRun({ runId: '11111111-1111-4111-8111-111111111111', code: 'ABCDE', dayKey: DAY, floors: floors(o.echoes), content, descendMs: 8_000, ...(o.maxRunMs !== undefined ? { maxRunMs: o.maxRunMs } : {}) }, A);
}

/** A begun run of `who`, each with the given party (all picked); returns the parties. */
function begun(who: readonly (typeof A)[], o: { echoes?: number; maxRunMs?: number } = {}, at = 1_000): { run: DreamRun; parties: Map<string, CreatureInstance[]> } {
  const run = newRun(o);
  const parties = new Map<string, CreatureInstance[]>();
  for (const p of who) {
    if (p.playerId !== A.playerId) expect(run.join(p)).toBe('ok');
    const party = [mon('bramblecub', 12), mon('glimfin', 70), mon('cindercap', 30)];
    parties.set(p.playerId, party);
    run.setPresent(p.playerId, true);
    expect(run.pick(p.playerId, party.map((c) => c.id), party)).toEqual({ ok: true });
    expect(run.ready(p.playerId, true)).toEqual({ ok: true });
  }
  expect(run.begin(A.playerId, parties, at)).toEqual({ ok: true });
  return { run, parties };
}

const maxHp = (c: CreatureInstance): number => calcMaxHp(content.species(c.speciesId).baseHp, c.level);
/** The member's copies with every hp set to `hp(c)` (a battle's result). */
const after = (run: DreamRun, pid: string, f: (c: CreatureInstance, i: number) => Partial<CreatureInstance>): CreatureInstance[] => run.member(pid)!.copies.map((c, i) => ({ ...c, ...f(c, i) }));

describe('dreamrift run: gathering', () => {
  it('a crew of at most four; picks are 1..3 distinct, standing party creatures; ready needs picks', () => {
    const run = newRun();
    expect(run.join(B)).toBe('ok');
    expect(run.join(B)).toBe('already');
    expect(run.join(C)).toBe('ok');
    expect(run.join(D)).toBe('ok');
    expect(run.join(E)).toBe('full');
    const party = [mon('bramblecub'), mon('glimfin'), mon('cindercap'), mon('bramblecub', 9, { ribbons: [FALLEN_RIBBON] })];
    expect(run.ready('b', true)).toEqual({ ok: false, refusal: 'notReady' });
    expect(run.pick('b', [], party)).toEqual({ ok: false, refusal: 'badPicks' });
    expect(run.pick('b', party.slice(0, 3).map((c) => c.id).concat(party[0]!.id), party)).toEqual({ ok: false, refusal: 'badPicks' });
    expect(run.pick('b', [party[0]!.id, party[0]!.id], party)).toEqual({ ok: false, refusal: 'badPicks' });
    expect(run.pick('b', ['nope'], party)).toEqual({ ok: false, refusal: 'badPicks' });
    expect(run.pick('b', [party[3]!.id], party)).toEqual({ ok: false, refusal: 'badPicks' });
    expect(run.pick('b', [party[1]!.id], party)).toEqual({ ok: true });
    expect(run.ready('b', true)).toEqual({ ok: true });
    // the leader leaving the gathering hands the lead on
    run.leave('a', 0);
    expect(run.leaderId).toBe('b');
    expect(run.crew.map((m) => m.playerId)).toEqual(['b', 'c', 'd']);
  });

  it('begin: the leader only, every present member ready; members away are dropped; copies at 50, healed, dream ids', () => {
    const run = newRun();
    run.join(B);
    run.join(C);
    const pa = [mon('bramblecub', 5, { hp: 1, status: ['burn'] }), mon('glimfin', 80)];
    const pb = [mon('cindercap', 50)];
    run.setPresent('a', true);
    run.setPresent('b', true);
    run.pick('a', pa.map((c) => c.id), pa);
    const parties = new Map([
      ['a', pa],
      ['b', pb],
    ]);
    expect(run.begin('b', parties, 10)).toEqual({ ok: false, refusal: 'notLeader' });
    expect(run.begin('a', parties, 10)).toEqual({ ok: false, refusal: 'notReady' });
    run.ready('a', true);
    run.pick('b', [pb[0]!.id], pb);
    run.ready('b', true);
    // a pick that left the party since is refused at the start
    expect(run.begin('a', new Map([['a', pa.slice(1)], ['b', pb]]), 10)).toEqual({ ok: false, refusal: 'badPicks' });
    expect(run.begin('a', parties, 10)).toEqual({ ok: true });
    expect(run.phase).toBe('floor');
    expect(run.startedAt).toBe(10);
    expect(run.crew.map((m) => m.playerId)).toEqual(['a', 'b']); // c was never in the room
    const copies = run.member('a')!.copies;
    expect(copies.map((c) => c.id)).toEqual(pa.map((c) => dreamCopyId(c.id)));
    for (const c of copies) {
      expect(c.level).toBe(50);
      expect(c.hp).toBe(maxHp(c));
      expect(c.status).toEqual([]);
      expect(c.moves.every((m) => m.pp === m.ppMax)).toBe(true);
    }
    expect(run.join(D)).toBe('started');
    expect(run.pick('a', [pa[0]!.id], pa)).toEqual({ ok: false, refusal: 'phase' });
  });
});

describe('dreamrift run: a floor', () => {
  it('echoes lock for the crew while fought; a loss reopens, a win beats it; hp / pp / status carry', () => {
    const { run } = begun([A, B]);
    const e0 = 'dream_20261210_0.echo0';
    expect(run.claimEcho('a', e0)).toEqual({ ok: true });
    run.setInBattle('a', true);
    expect(run.claimEcho('b', e0)).toEqual({ ok: false, refusal: 'echoBusy' });
    expect(run.claimEcho('a', 'dream_20261210_0.echo1')).toEqual({ ok: false, refusal: 'inBattle' });
    expect(run.toView('b', 5).echoes[0]).toEqual({ id: e0, state: 'fighting', by: 'Ada' });
    // lost: the copies as the battle left them (confusion never outlives a battle), the echo open again
    const lost = after(run, 'a', (c, i) => ({ hp: i === 0 ? 0 : 7, status: i === 1 ? ['poison', 'confuse'] : [], moves: c.moves.map((m) => ({ ...m, pp: m.pp - 1 })) }));
    expect(run.endBattle('a', lost, false, e0, 100)).toBe(false);
    const copies = run.member('a')!.copies;
    expect(copies.map((c) => c.hp)).toEqual([0, 7, 7]);
    expect(copies[1]!.status).toEqual(['poison']);
    expect(copies[0]!.moves.every((m) => m.pp === m.ppMax - 1)).toBe(true);
    expect(run.echoState(e0)).toBe('open');
    expect(run.member('a')!.inBattle).toBe(false);
    // won by b
    expect(run.claimEcho('b', e0)).toEqual({ ok: true });
    run.endBattle('b', run.member('b')!.copies, true, e0, 200);
    expect(run.echoState(e0)).toBe('beaten');
    expect(run.claimEcho('a', e0)).toEqual({ ok: false, refusal: 'beaten' });
    expect(run.toView('a', 300).echoes[0]).toEqual({ id: e0, state: 'beaten', by: 'Bo' });
    expect(run.stairOpen).toBe(false);
  });

  it('the last echo opens the stair: every living member is offered the floor relics; held relics need a standing copy', () => {
    const { run } = begun([A, B]);
    expect(run.requestDescend('a', 0)).toEqual({ ok: false, refusal: 'sealed' });
    for (const e of ['dream_20261210_0.echo0', 'dream_20261210_0.echo1']) {
      run.claimEcho('a', e);
      run.endBattle('a', run.member('a')!.copies, true, e, 10);
    }
    expect(run.stairOpen).toBe(true);
    expect(run.relicOffer).toEqual(['dream_lucid_fang', 'dream_spring', 'dream_second_wind']);
    expect(run.toView('a', 11).crew.map((m) => m.relicPending)).toEqual([true, true]);
    expect(run.chooseRelic('a', 'dream_deep_breath', null)).toEqual({ ok: false, refusal: 'noRelic' });
    expect(run.chooseRelic('a', 'dream_lucid_fang', null)).toEqual({ ok: false, refusal: 'badHolder' });
    const holder = run.member('a')!.copies[1]!.id;
    expect(run.chooseRelic('a', 'dream_lucid_fang', holder)).toEqual({ ok: true });
    expect(run.member('a')!.copies[1]!.heldItem).toBe('dream_lucid_fang');
    expect(run.toView('a', 12).crew[0]!.picks[1]!.relic).toBe('dream_lucid_fang');
    expect(run.chooseRelic('a', 'dream_spring', null)).toEqual({ ok: false, refusal: 'noRelic' });
    expect(run.chooseRelic('b', 'dream_spring', null)).toEqual({ ok: true });
    expect(run.toView('b', 12).crew.map((m) => m.relics)).toEqual([['dream_lucid_fang'], ['dream_spring']]);
  });

  it('run relics: Dream Spring heals after a win, Kinship when a crewmate beats an echo; Hush Lantern is asked for', () => {
    const { run } = begun([A, B], { echoes: 3 });
    for (const e of ['dream_20261210_0.echo0', 'dream_20261210_0.echo1', 'dream_20261210_0.echo2']) {
      run.claimEcho('a', e);
      run.endBattle('a', run.member('a')!.copies, true, e, 10);
    }
    run.chooseRelic('a', 'dream_spring', null);
    run.member('b')!.relics.push('dream_kinship');
    run.member('b')!.relicPending = false;
    // a's battle in the grass, won with damage taken: spring heals 15 % of max (a fainted copy stays down)
    const hurt = after(run, 'a', (c, i) => ({ hp: i === 0 ? 0 : 10 }));
    run.endBattle('a', hurt, true, null, 20);
    const ca = run.member('a')!.copies;
    expect(ca[0]!.hp).toBe(0);
    expect(ca[1]!.hp).toBe(10 + Math.floor(maxHp(ca[1]!) * 0.15));
    // kinship: b heals 10 % when a crewmate beats an echo (here on the next floor's echo)
    run.requestDescend('a', 30);
    run.tick(30 + 8_000);
    expect(run.floor).toBe(1);
    run.member('b')!.copies = after(run, 'b', () => ({ hp: 5 }));
    run.claimEcho('a', 'dream_20261210_1.echo0');
    run.endBattle('a', run.member('a')!.copies, true, 'dream_20261210_1.echo0', 40_000);
    expect(run.member('b')!.copies.map((c) => c.hp)).toEqual(run.member('b')!.copies.map((c) => 5 + Math.max(1, Math.floor(maxHp(c) * 0.1))));
    expect(run.hasRelic('a', 'dream_hush_lantern')).toBe(false);
  });

  it('an echo, beaten, gives back what it took (a copy that fell in it stands again); a lost echo and the grass do not', () => {
    const { run } = begun([A]);
    const start = run.member('a')!.copies.map((c) => ({ ...c, hp: Math.floor(maxHp(c) * 0.8) }));
    run.member('a')!.copies = start;
    // the grass: what it takes stays taken
    run.endBattle('a', after(run, 'a', (c) => ({ hp: c.hp - 10 })), true, null, 10);
    expect(run.member('a')!.copies.map((c) => c.hp)).toEqual(start.map((c) => c.hp - 10));
    const before = run.member('a')!.copies.map((c) => c.hp);
    // an echo won with one copy down and one hurt: everything comes back
    run.claimEcho('a', 'dream_20261210_0.echo0');
    run.endBattle('a', after(run, 'a', (c, i) => ({ hp: i === 0 ? 0 : i === 1 ? 1 : c.hp, status: i === 0 ? ['burn'] : [] })), true, 'dream_20261210_0.echo0', 20);
    expect(run.member('a')!.copies.map((c) => c.hp)).toEqual(before);
    expect(run.member('a')!.copies[0]!.status).toEqual([]);
    // an echo lost: nothing comes back (a member left with a standing copy)
    run.claimEcho('a', 'dream_20261210_0.echo1');
    run.endBattle('a', after(run, 'a', (c, i) => ({ hp: i === 2 ? c.hp : 0 })), false, 'dream_20261210_0.echo1', 30);
    expect(run.member('a')!.copies.map((c) => c.hp)).toEqual([0, 0, before[2]]);
    expect(run.echoState('dream_20261210_0.echo1')).toBe('open');
  });

  it('caches act on every living member once: spring 30 %, ether pp and status, ember wakes one at 25 %', () => {
    const { run } = begun([A, B, C]);
    // c is woken: no cache reaches them, and they cannot take one
    run.endBattle('c', after(run, 'c', () => ({ hp: 0 })), false, null, 5);
    for (const pid of ['a', 'b']) run.member(pid)!.copies = after(run, pid, (c, i) => ({ hp: i === 0 ? 0 : 1, status: ['burn'], moves: c.moves.map((m) => ({ ...m, pp: 0 })) }));
    expect(run.takeCache('c', 'dream_20261210_0.cache0')).toEqual({ ok: false, refusal: 'woken' });
    expect(run.takeCache('a', 'dream_20261210_0.cache0')).toEqual({ ok: true }); // spring
    expect(run.takeCache('b', 'dream_20261210_0.cache0')).toEqual({ ok: false, refusal: 'beaten' });
    for (const pid of ['a', 'b']) {
      const cs = run.member(pid)!.copies;
      expect(cs[0]!.hp).toBe(0);
      expect(cs[1]!.hp).toBe(1 + Math.floor(maxHp(cs[1]!) * 0.3));
    }
    expect(run.member('c')!.copies.every((x) => x.hp === 0)).toBe(true);
    expect(run.takeCache('b', 'dream_20261210_0.cache1')).toEqual({ ok: true }); // ember
    for (const pid of ['a', 'b']) expect(run.member(pid)!.copies[0]!.hp).toBe(Math.floor(maxHp(run.member(pid)!.copies[0]!) * 0.25));
    expect(run.toView('a', 6).caches).toEqual([
      { id: 'dream_20261210_0.cache0', takenBy: 'Ada' },
      { id: 'dream_20261210_0.cache1', takenBy: 'Bo' },
    ]);
    // floor 1's first cache is ether: pp back, status cured on the standing copies
    run.beatAllEchoes();
    run.requestDescend('a', 10);
    run.tick(10 + 8_000);
    expect(run.takeCache('a', 'dream_20261210_1.cache0')).toEqual({ ok: true });
    for (const c of run.member('a')!.copies) {
      expect(c.moves.every((m) => m.pp === m.ppMax)).toBe(true);
      if (c.hp > 0) expect(c.status).toEqual([]);
    }
  });

  it('descend: a countdown at the open stair, refused while anyone fights; no battle while it runs; the descent', () => {
    const { run } = begun([A, B]);
    run.beatAllEchoes();
    run.setInBattle('b', true);
    expect(run.requestDescend('a', 100)).toEqual({ ok: false, refusal: 'inBattle' });
    run.setInBattle('b', false);
    expect(run.requestDescend('a', 100)).toEqual({ ok: true });
    expect(run.descendAt).toBe(8_100);
    expect(run.requestDescend('b', 200)).toEqual({ ok: true });
    expect(run.descendAt).toBe(8_100);
    expect(run.canFight('b')).toEqual({ ok: false, refusal: 'phase' });
    expect(run.tick(8_099)).toEqual({ descended: false, ended: false });
    // b never chose: the first relic is taken for them (a held relic on the first standing copy)
    run.chooseRelic('a', 'dream_second_wind', null);
    run.member('a')!.copies = after(run, 'a', (_c, i) => ({ hp: i === 2 ? 0 : 3, status: ['burn'] }));
    run.member('b')!.copies = after(run, 'b', (c, i) => ({ hp: i === 0 ? 0 : i === 1 ? 2 : maxHp(c) - 1, status: i === 0 ? ['poison'] : [] }));
    expect(run.tick(8_100)).toEqual({ descended: true, ended: false });
    expect(run.floor).toBe(1);
    expect(run.deepest).toBe(1);
    expect(run.stairOpen).toBe(false);
    expect(run.descendAt).toBeNull();
    expect(run.relicOffer).toEqual([]);
    expect(run.member('b')!.relics).toEqual(['dream_lucid_fang']);
    // on b's first standing copy (the first fell)
    expect(run.member('b')!.copies[1]!.heldItem).toBe('dream_lucid_fang');
    // the dream shifts: every copy, a fallen one too, comes back to half its hp (more stays more); Second Wind: to full
    const half = (c: CreatureInstance): number => Math.floor(maxHp(c) * 0.5);
    const cb = run.member('b')!.copies;
    expect(cb.map((c) => c.hp)).toEqual([half(cb[0]!), half(cb[1]!), maxHp(cb[2]!) - 1]);
    expect(cb[0]!.status).toEqual([]);
    for (const c of run.member('a')!.copies) expect(c.hp).toBe(maxHp(c));
    // a standing copy keeps its status (only a fallen one stands up cured)
    expect(run.member('a')!.copies[0]!.status).toEqual(['burn']);
    expect(run.member('a')!.copies[2]!.status).toEqual([]);
    expect(run.toView('a', 9_000).echoes.map((e) => e.id)).toEqual(['dream_20261210_1.echo0', 'dream_20261210_1.echo1']);
    expect(run.toView('a', 9_000).zoneId).toBe('dream_20261210_1');
    // floors 1 and 2, then the Deep
    run.beatAllEchoes();
    run.requestDescend('a', 10_000);
    run.tick(18_000);
    run.beatAllEchoes();
    run.requestDescend('a', 20_000);
    run.tick(28_000);
    expect(run.phase).toBe('deep');
    expect(run.depth).toBe(3);
    expect(run.toView('a', 28_000).echoes).toEqual([]);
    expect(run.requestDescend('a', 28_001)).toEqual({ ok: false, refusal: 'phase' });
    run.clear(30_000);
    expect(run.outcome()).toEqual({ reason: 'cleared', depth: 4, cleared: true, timeMs: 29_000 });
  });
});

describe('dreamrift run: review fixes', () => {
  it('the Deep: a boss felled in the round the crew\'s last copy fell is a clear, not a waking', () => {
    const { run } = begun([A]);
    for (let f = 0; f < 3; f++) {
      run.beatAllEchoes();
      run.requestDescend('a', 10_000 * (f + 1));
      run.tick(10_000 * (f + 1) + 8_000);
    }
    expect(run.phase).toBe('deep');
    const fallen = after(run, 'a', () => ({ hp: 0 }));
    expect(run.raidUpdate([{ playerId: 'a', after: fallen }], true, 60_000)).toBe(true);
    expect(run.outcome()).toMatchObject({ reason: 'cleared', depth: 4, cleared: true });
    // without the fall, the same copies wake the member
    const { run: other } = begun([A]);
    for (let f = 0; f < 3; f++) {
      other.beatAllEchoes();
      other.requestDescend('a', 10_000 * (f + 1));
      other.tick(10_000 * (f + 1) + 8_000);
    }
    expect(other.raidUpdate([{ playerId: 'a', after: after(other, 'a', () => ({ hp: 0 })) }], false, 60_000)).toBe(true);
    expect(other.outcome()?.reason).toBe('woken');
  });

  it('a crew-wide effect reaching a member in battle lands on top of their battle result (cache, Kinship, the raid)', () => {
    const { run } = begun([A, B]);
    run.member('b')!.copies = after(run, 'b', (c) => ({ hp: Math.floor(maxHp(c) / 2) }));
    run.setInBattle('b', true);
    expect(run.takeCache('a', 'dream_20261210_0.cache0')).toEqual({ ok: true }); // spring 30 %
    // nothing yet: b fights
    const fighting = run.member('b')!.copies.map((c) => c.hp);
    expect(fighting).toEqual(run.member('b')!.copies.map((c) => Math.floor(maxHp(c) / 2)));
    // b's battle took 10 from each: the heal lands on what the battle left
    const res = after(run, 'b', (c) => ({ hp: c.hp - 10 }));
    run.endBattle('b', res, false, null, 100);
    expect(run.member('b')!.copies.map((c) => c.hp)).toEqual(res.map((c) => Math.min(maxHp(c), c.hp + Math.floor(maxHp(c) * 0.3))));
    // the raid: queued while fighting, landed by the update after the fight
    const r2 = begun([A, B]).run;
    r2.member('b')!.copies = after(r2, 'b', () => ({ hp: 5 }));
    r2.setInBattle('b', true);
    r2.takeCache('a', 'dream_20261210_0.cache0');
    r2.updateCopies('b', after(r2, 'b', () => ({ hp: 4 })), 10);
    expect(r2.member('b')!.copies.every((c) => c.hp === 4)).toBe(true);
    r2.setInBattle('b', false);
    r2.updateCopies('b', after(r2, 'b', () => ({ hp: 3 })), 20);
    expect(r2.member('b')!.copies.map((c) => c.hp)).toEqual(r2.member('b')!.copies.map((c) => 3 + Math.floor(maxHp(c) * 0.3)));
  });

  it('a run that did not clear is timed to the moment it reached its deepest floor', () => {
    const { run } = begun([A], {}, 1_000);
    run.beatAllEchoes();
    run.requestDescend('a', 5_000);
    run.tick(13_000);
    expect(run.floor).toBe(1);
    // the crew lingers, then wakes much later: the board keeps the reach time
    run.endBattle('a', after(run, 'a', () => ({ hp: 0 })), false, null, 600_000);
    expect(run.outcome()).toEqual({ reason: 'woken', depth: 1, cleared: false, timeMs: 12_000 });
  });

  it('the Deep\'s lobby waits for the standing crew before an early start; a late member may join the fight', () => {
    const hotspot: RaidHotspot = { id: 'dream:test', zoneId: 'mirevale', x: 0, z: 12, boss: { species: 'infernomorel', level: 30, hpMultiplier: 4 }, minBadges: 0, window: { utcHour: 0, minutes: 0 } };
    const team = (): CreatureInstance[] => [mon('glimfin', 50)];
    const raid = new RaidSession(hotspot, createRng('late'), content, 0, 'rift', undefined, { catchWindow: false, lateJoin: true });
    expect(raid.join('p1', team(), 0, 0)).toBe('ok');
    raid.ready('p1');
    // p2 (standing, in the room) has not joined: no early start
    expect(raid.tick(1_000, ['p1', 'p2'])).toBe(false);
    expect(raid.join('p2', team(), 0, 1_000)).toBe('ok');
    expect(raid.tick(1_100, ['p1', 'p2'])).toBe(false);
    raid.ready('p2');
    expect(raid.tick(1_200, ['p1', 'p2'])).toBe(true);
    expect(raid.phase).toBe(1);
    // a third member arrives late: in, ready, fighting
    expect(raid.join('p3', team(), 0, 2_000)).toBe('ok');
    expect(raid.participants.get('p3')!.ready).toBe(true);
    expect(raid.active().map((p) => p.playerId)).toContain('p3');
    // the lobby timer still starts a raid with one ready while someone dawdles
    const slow = new RaidSession(hotspot, createRng('slow'), content, 0, 'rift', undefined, { catchWindow: false, lateJoin: true });
    slow.join('p1', team(), 0, 0);
    slow.ready('p1');
    expect(slow.tick(89_000, ['p1', 'p2'])).toBe(false);
    expect(slow.tick(90_000, ['p1', 'p2'])).toBe(true);
    // a zone raid never takes a late joiner
    const zone = new RaidSession(hotspot, createRng('zone'), content, 0);
    zone.join('p1', team(), 0, 0);
    zone.ready('p1');
    zone.tick(1);
    expect(zone.join('p2', team(), 0, 2)).toBe('started');
  });
});

describe('dreamrift dev shrink (env DREAMRIFT_DEV)', () => {
  it('short and key=value pairs into the test options; a typo throws', () => {
    const sp = (id: string) => content.species(id);
    expect(parseDreamDev('short', sp)).toEqual(DREAM_DEV_SHORT);
    expect(parseDreamDev('short, encounterRate=0.3 ,bossLevel=30', sp)).toEqual({ ...DREAM_DEV_SHORT, encounterRate: 0.3, bossLevel: 30 });
    expect(parseDreamDev('bossSpecies=infernomorel,echoesPerFloor=2', sp)).toEqual({ bossSpecies: 'infernomorel', echoesPerFloor: 2 });
    expect(() => parseDreamDev('echoLevle=5', sp)).toThrow(/DREAMRIFT_DEV/);
    expect(() => parseDreamDev('echoLevel=-1', sp)).toThrow(/DREAMRIFT_DEV/);
    expect(() => parseDreamDev('bossSpecies=nobody', sp)).toThrow();
  });
});

describe('dreamrift run: the end', () => {
  it('woken: every copy fainted; a woken member watches; everyone woken ends the run', () => {
    const { run } = begun([A, B]);
    expect(run.endBattle('a', after(run, 'a', () => ({ hp: 0 })), false, null, 5_000)).toBe(false);
    const v = run.toView('b', 5_000);
    expect(v.crew[0]).toMatchObject({ woken: true });
    expect(run.canFight('a')).toEqual({ ok: false, refusal: 'woken' });
    expect(run.endBattle('b', after(run, 'b', () => ({ hp: 0 })), false, null, 9_000)).toBe(true);
    expect(run.outcome()).toEqual({ reason: 'woken', depth: 0, cleared: false, timeMs: 8_000 });
    expect(run.toView('a', 9_000).result).toBeNull();
    run.setResult('a', { reason: 'woken', depth: 0, cleared: false, timeMs: 8_000, rank: null, rewards: null });
    expect(run.toView('a', 9_000).result).toMatchObject({ reason: 'woken' });
    expect(run.toView('b', 9_000).result).toBeNull();
  });

  it('the dream fades at maxRunMs; the crew leaving abandons it; a leaver is out (shown woken)', () => {
    const faded = begun([A], { maxRunMs: 60_000 }, 0).run;
    expect(faded.tick(59_999).ended).toBe(false);
    expect(faded.tick(60_000)).toEqual({ descended: false, ended: true });
    expect(faded.outcome()).toEqual({ reason: 'faded', depth: 0, cleared: false, timeMs: 60_000 });
    expect(faded.toView('a', 60_000).fadesAt).toBe(60_000);

    const { run } = begun([A, B]);
    expect(run.leave('a', 2_000)).toBe(false);
    expect(run.leaderId).toBe('b');
    expect(run.toView('b', 2_000).crew[0]).toMatchObject({ present: false, woken: true, leader: false });
    expect(run.leave('b', 3_000)).toBe(true);
    expect(run.outcome()?.reason).toBe('abandoned');
  });

  it('the view: phase, floor, clock, crew with their copies, and the gathering picks as level-50 copies', () => {
    const run = newRun();
    const party = [mon('glimfin', 9)];
    run.setPresent('a', true);
    run.pick('a', [party[0]!.id], party);
    const v = run.toView('a', 77, new Map([['a', party]]));
    expect(v).toMatchObject({ type: 'dreamState', code: 'ABCDE', phase: 'gathering', floor: 0, zoneId: 'dream_20261210_0', startedAt: null, fadesAt: null, now: 77, stairOpen: false, descendAt: null, relicOffer: [], result: null });
    expect(v.crew).toHaveLength(1);
    expect(v.crew[0]).toMatchObject({ playerId: 'a', name: 'Ada', leader: true, ready: false, present: true, woken: false, inBattle: false, relics: [], relicPending: false });
    expect(v.crew[0]!.picks).toEqual([{ id: dreamCopyId(party[0]!.id), speciesId: 'glimfin', nickname: null, level: 50, hp: calcMaxHp(content.species('glimfin').baseHp, 50), maxHp: calcMaxHp(content.species('glimfin').baseHp, 50), status: null, relic: null }]);
  });
});

describe('the Deep: a raid boss in its Majin form', () => {
  it('keepRaidHp: a form change mid-turn keeps the raid max hp and recounts hp from the events', () => {
    const boss = { maxHp: 300, creature: { hp: 160 } } as unknown as Battler;
    const changed = { maxHp: 100, form: 'majin', creature: { hp: 90 } } as unknown as Battler;
    const ev = (e: Partial<BattleEvent> & { t: BattleEvent['t'] }) => e as BattleEvent;
    const events = [
      ev({ t: 'damage', target: { side: 1, slot: 0 }, amount: 20, hpAfter: 140, maxHp: 300 } as never),
      ev({ t: 'formChange', who: { side: 1, slot: 0 }, form: 'majin', atk: 1, def: 1, spd: 1 } as never),
      ev({ t: 'damage', target: { side: 1, slot: 0 }, amount: 10, hpAfter: 90, maxHp: 100 } as never),
    ];
    expect(keepRaidHp(boss, changed, events)).toMatchObject({ maxHp: 300, form: 'majin', creature: { hp: 130 } });
    expect(keepRaidHp(boss, { ...changed, creature: { hp: 0 } } as unknown as Battler, events).creature.hp).toBe(0);
    const same = { maxHp: 300, creature: { hp: 100 } } as unknown as Battler;
    expect(keepRaidHp(boss, same, [])).toBe(same);
  });

  it('the boss below half hp takes its Majin form; form, stats and the multiplied hp hold for every participant', () => {
    const level = 30;
    const mult = 4;
    const hotspot: RaidHotspot = { id: 'dream:test', zoneId: 'mirevale', x: 0, z: 12, boss: { species: 'infernomorel', level, hpMultiplier: mult }, minBadges: 0, window: { utcHour: 0, minutes: 0 } };
    const raid = new RaidSession(hotspot, createRng('deep'), content, 0, 'rift', undefined, { catchWindow: false });
    const M = Math.floor(calcMaxHp(content.species('infernomorel').baseHp, level) * mult);
    const base = calcMaxHp(content.species('infernomorel').baseHp, level);
    expect(raid.bossBattler.maxHp).toBe(M);
    const team = (): CreatureInstance[] => [mon('glimfin', 100), mon('glimfin', 100), mon('glimfin', 100)];
    expect(raid.join('p1', team(), 0, 0)).toBe('ok');
    expect(raid.join('p2', team(), 0, 0)).toBe('ok');
    raid.ready('p1');
    raid.ready('p2');
    expect(raid.tick(1)).toBe(true);
    let changedAt = -1;
    for (let r = 0; r < 40 && raid.phase !== 4; r++) {
      const round = raid.prepareRound();
      raid.commitRound(round, 1_000 * (r + 2));
      if (raid.bossBattler.form !== undefined && changedAt < 0) {
        changedAt = r;
        const b = raid.bossBattler;
        expect(b.form).toBe('majin');
        expect(b.maxHp).toBe(M);
        // not reset to a fresh bar: the hp left is what the raid's damage left
        const dealt = [...raid.participants.values()].reduce((s, p) => s + p.damage, 0);
        if (b.creature.hp > 0) expect(b.creature.hp).toBe(M - dealt);
        expect(b.creature.hp).toBeLessThan(M / 2);
        if (b.creature.hp > base) expect(raid.hpPct).toBeLessThan(0.5);
        expect(b.atk).toBe(calcStat(146, level));
        // every participant's private battle sees the same changed boss
        for (const pid of ['p1', 'p2']) {
          const seen = raid.viewFor(pid)!.sides[1].party[0]!;
          expect(seen.form).toBe('majin');
          expect(seen.maxHp).toBe(M);
          expect(seen.atk).toBe(b.atk);
          expect(seen.creature.hp).toBe(b.creature.hp);
        }
      }
    }
    expect(changedAt).toBeGreaterThanOrEqual(0);
    // no catch window in the Deep: the boss beaten ends the raid at once
    if (raid.bossBattler.creature.hp <= 0) expect(raid.phase).toBe(4);
  });

  it('a blow that would fell the boss from above its line leaves it just below, in its form (never a skipped phase)', () => {
    // level-50 legendaries against a level-30 Infernomorel at ×6: this seed's first round felled it from a full bar
    const hotspot: RaidHotspot = { id: 'dream:test', zoneId: 'mirevale', x: 0, z: 12, boss: { species: 'infernomorel', level: 30, hpMultiplier: 6 }, minBadges: 0, window: { utcHour: 0, minutes: 0 } };
    const raid = new RaidSession(hotspot, createRng('s0').fork(), content, 0, 'rift', undefined, { catchWindow: false });
    const copy = (sp: string, i: string): CreatureInstance => ({ ...atLevel(mon(sp, 60), 50, content), id: `dream:${i}` });
    expect(pendingFormLine(raid.bossBattler, content)).toBe(50);
    raid.join('p0', [copy('titanox', 'a'), copy('necrion', 'b')], 0, 0);
    raid.join('p1', [copy('titanox', 'c')], 0, 0);
    raid.ready('p0');
    raid.ready('p1');
    raid.tick(1);
    const best = (pid: string): Action => {
      const st = raid.viewFor(pid)!;
      const moves = st.sides[0].party[st.sides[0].active]!.creature.moves.filter((m) => m.pp > 0);
      moves.sort((x, y) => (content.move(y.id).power ?? 0) - (content.move(x.id).power ?? 0));
      return { kind: 'move', move: moves[0]!.id };
    };
    const M = raid.bossBattler.maxHp;
    let form = false;
    for (let r = 0; r < 20 && raid.phase !== 4; r++) {
      for (const pid of ['p0', 'p1']) if (raid.viewFor(pid)!.ended === null) raid.action(pid, raid.round, best(pid));
      const round = raid.prepareRound();
      if ([...round.events.values()].some((evs) => evs.some((e) => e.t === 'formChange'))) {
        form = true;
        expect(round.boss.form).toBe('majin');
      }
      // the boss falls only once it stands in its form
      if (round.boss.creature.hp <= 0) expect(form).toBe(true);
      raid.commitRound(round, 1_000 * (r + 2));
      // the first round's first blow would have felled it from a full bar: it was held below the line, in its form
      if (r === 0) {
        expect(form).toBe(true);
        expect(raid.bossBattler.maxHp).toBe(M);
      }
    }
    expect(form).toBe(true);
    // a boss without a form left to take (or already below its line) falls as core says
    expect(pendingFormLine({ ...raid.bossBattler, form: 'majin' }, content)).toBeNull();
    expect(holdForForm({ ...raid.bossBattler, form: 'majin' }, content, () => { throw new Error('not resolved'); })).toBeNull();
  });
});
