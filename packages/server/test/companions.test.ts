/**
 * The player's own Ewamon as companions (.design/companions.md): what the server counts and when, what makes a page of the book, whose book it
 * is after a trade, and that petting, time and a second look write nothing.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { matchMaker } from '@colyseus/core';
import { randomUUID } from 'node:crypto';
import { COMPANION, campOf, campSeat, campWith, companionPoints, companionStage, getHeightfield, nearestWalkable } from '@ewa/content';
import { calcMaxHp } from '@ewa/core';
import type { BattleEvent, BattleState } from '@ewa/core';
import { decodeCompany } from '@ewa/protocol';
import type { CompanionBook } from '@ewa/protocol';
import { campedTogether, companionsOf, lastBlow, pictured, raidedTogether, satTogether, sinceMine, walkedTogether, wonTogether } from '../src/game/companions';
import type { CompanionFight } from '../src/game/companions';
import type { ZoneRoom } from '../src/rooms/ZoneRoom';
import { api, content, enter, ofType, placePlayer, register, startServer, waitFor } from './helpers';
import type { Account, Joined, TestServer } from './helpers';

let s: TestServer;
beforeAll(async () => { s = await startServer(); }, 120_000);
afterAll(async () => { await s?.stop(); }, 60_000);

/** after the database's own `now()`, whenever the suite runs (a starter's history starts then) */
const T0 = new Date(Date.now() + 3_600_000);
const at = (min: number): Date => new Date(T0.getTime() + min * 60_000);
const tx = <R>(f: Parameters<TestServer['repos']['db']['transaction']>[0]): Promise<R> => s.repos.db.transaction(f) as Promise<R>;
const roomOf = (j: Joined): ZoneRoom => matchMaker.getLocalRoomById(j.room.roomId) as unknown as ZoneRoom;
const lead = async (a: Account): Promise<{ id: string; speciesId: string; level: number }> => (await s.repos.db.transaction((t) => s.repos.creatures.party(t, a.id)))[0]!;
const book = async (a: Account, id: string): Promise<CompanionBook> => (await api(s, 'GET', `/creature/${id}/book`, a.access)).body as CompanionBook;

/** A won fight on paper: one creature of ours, one of theirs. */
function fight(a: Account, c: { id: string; level: number }, o: { hp?: number; maxHp?: number; foeLevel?: number; leagueId?: string; events?: BattleEvent[]; foe?: CompanionFight['foe'] } = {}): CompanionFight {
  const side = (party: unknown[]): unknown => ({ active: 0, party });
  const state = {
    sides: [
      side([{ creature: { id: c.id, speciesId: 'mossling', level: c.level, hp: o.hp ?? 30 }, maxHp: o.maxHp ?? 40, participated: true }, { creature: { id: 'bench', speciesId: 'mossling', level: 3, hp: 9 }, maxHp: 9, participated: false }]),
      side([{ creature: { id: 'foe', speciesId: 'ampmite', level: o.foeLevel ?? c.level, hp: 0 }, maxHp: 20, participated: true }]),
    ],
  } as unknown as BattleState;
  return { ownerId: a.id, side: 0, before: state, next: state, events: o.events ?? [], zoneId: 'mire_route', foe: o.foe ?? { kind: 'wild', id: 'ampmite' }, leagueId: o.leagueId ?? null, persisted: (id) => id === c.id };
}

describe('the rule', () => {
  it('the points only add up, and the stages follow them', () => {
    expect(companionPoints({ walkedM: 1499, wins: 2, camps: 1, mends: 1 }, 2)).toBe(2 + 2 + 3 + 2 + 6);
    expect([0, 5, 6, 24, 25, 70, 159, 160, 9999].map(companionStage)).toEqual([0, 0, 1, 1, 2, 3, 3, 4, 4]);
  });

  it('the last blow is the hit that brought the last one down, and nobody\'s when it was poison', () => {
    const hit = (from: number | null, to: number): BattleEvent => ({ t: 'damage', target: { side: 1, slot: to }, source: from === null ? null : { side: 0, slot: from } }) as unknown as BattleEvent;
    const faint = (slot: number): BattleEvent => ({ t: 'faint', who: { side: 1, slot } }) as unknown as BattleEvent;
    expect(lastBlow(0, [hit(0, 2), faint(2), hit(1, 3), faint(3)])).toEqual({ slot: 1, down: 3 });
    expect(lastBlow(0, [hit(1, 3), hit(null, 3), faint(3)])).toBeNull();
    expect(lastBlow(0, [])).toBeNull();
  });

  it('a history is ours from the last change of hands on', () => {
    const e = (kind: string): never => ({ detail: { kind }, at: T0 }) as never;
    expect(sinceMine([e('met'), e('badge'), e('traded'), e('evolved')]).map((x) => x.detail.kind)).toEqual(['traded', 'evolved']);
    expect(sinceMine([e('met'), e('badge')])).toHaveLength(2);
  });
});

describe('what is written', () => {
  it('a win is a win for those who fought; the first is a page, the second is not', async () => {
    const a = await register(s); const c = await lead(a);
    await tx((t) => wonTogether(t, s.repos, fight(a, c), at(0)));
    await tx((t) => wonTogether(t, s.repos, fight(a, c, { foe: { kind: 'player', id: 'Kira' } }), at(1)));
    const b = await book(a, c.id);
    expect(b).toMatchObject({ wins: 2, whole: true, stage: 0 });
    expect(b.memories).toEqual([{ kind: 'firstWin', at: at(0).toISOString(), foeKind: 'wild', foe: 'ampmite', zoneId: 'mire_route' }]);
    expect(b.events[0]).toMatchObject({ kind: 'met' });
  });

  it('nobody claims the first win of a creature that was there before the book', async () => {
    const a = await register(s); const c = await lead(a);
    await tx((t) => t.execute(`delete from companions where creature_id = '${c.id}'` as never));
    await tx((t) => wonTogether(t, s.repos, fight(a, c), at(0)));
    expect(await book(a, c.id)).toMatchObject({ wins: 1, whole: false, memories: [] });
  });

  it('a close call is a twentieth or less, not against a weakling, and at most three times', async () => {
    const a = await register(s); const c = await lead(a);
    const strong = { ...c, level: 20 };
    await tx((t) => wonTogether(t, s.repos, fight(a, strong, { hp: 3, maxHp: 40 }), at(0)));
    await tx((t) => wonTogether(t, s.repos, fight(a, strong, { hp: 1, maxHp: 40, foeLevel: 3 }), at(1)));
    expect((await book(a, c.id)).memories.filter((m) => m.kind === 'closeCall')).toEqual([]);
    for (let i = 0; i < 5; i++) await tx((t) => wonTogether(t, s.repos, fight(a, strong, { hp: 2, maxHp: 40 }), at(2 + i)));
    const calls = (await book(a, c.id)).memories.filter((m) => m.kind === 'closeCall');
    expect(calls).toHaveLength(COMPANION.closeCalls);
    expect(calls[0]).toMatchObject({ hp: 2, maxHp: 40 });
  });

  it('the one that brought the leader down has it in its book, once', async () => {
    const a = await register(s); const c = await lead(a);
    const events = [{ t: 'damage', target: { side: 1, slot: 0 }, source: { side: 0, slot: 0 } }, { t: 'faint', who: { side: 1, slot: 0 } }] as unknown as BattleEvent[];
    for (let i = 0; i < 2; i++) await tx((t) => wonTogether(t, s.repos, fight(a, c, { leagueId: 'mira', events, foe: { kind: 'trainer', id: 'mira' } }), at(i)));
    expect((await book(a, c.id)).memories.filter((m) => m.kind === 'leader')).toEqual([{ kind: 'leader', at: at(0).toISOString(), leagueId: 'mira', species: 'ampmite', zoneId: 'mire_route' }]);
  });

  it('the road: the metres, ten kilometres, the summit', async () => {
    const a = await register(s); const c = await lead(a);
    await tx((t) => walkedTogether(t, s.repos, a.id, c.id, 9_950, 'mire_route', at(0)));
    expect((await book(a, c.id)).memories).toEqual([]);
    await tx((t) => walkedTogether(t, s.repos, a.id, c.id, 100, 'ash_route', at(1)));
    await tx((t) => walkedTogether(t, s.repos, a.id, c.id, 100, COMPANION.summitZone, at(2)));
    await tx((t) => walkedTogether(t, s.repos, a.id, c.id, 100, COMPANION.summitZone, at(3)));
    const b = await book(a, c.id);
    expect(b.walkedM).toBe(10_250);
    expect(b.memories.map((m) => m.kind)).toEqual(['road', 'summit']);
    expect(b.memories[0]).toMatchObject({ km: 10, zoneId: 'ash_route' });
  });

  it('an evening at a fire counts again after twenty minutes, and the first is a page', async () => {
    const a = await register(s); const c = await lead(a);
    expect(await tx((t) => campedTogether(t, s.repos, a.id, 'mire_route', 'Kira', at(0)))).toBe(1);
    expect(await tx((t) => campedTogether(t, s.repos, a.id, 'mire_route', null, at(5)))).toBe(0);
    expect(await tx((t) => campedTogether(t, s.repos, a.id, 'mire_route', null, at(21)))).toBe(1);
    const b = await book(a, c.id);
    expect(b.camps).toBe(2);
    expect(b.memories).toEqual([{ kind: 'firstCamp', at: at(0).toISOString(), host: 'Kira', zoneId: 'mire_route' }]);
  });

  it('a giant brought down is a win and a page, each kind of giant once and five at most', async () => {
    const a = await register(s); const c = await lead(a);
    for (const [i, sp] of ['thornback', 'thornback', 'rambull', 'mossling', 'ampmite', 'bloomduck', 'geoboxer'].entries()) await tx((t) => raidedTogether(t, s.repos, a.id, [c.id], sp, 'mire_route', at(i)));
    const b = await book(a, c.id);
    expect(b.wins).toBe(7);
    // one that was let go and one of somebody else are passed over, and the round goes on for the rest
    const other = await lead(await register(s));
    await tx((t) => raidedTogether(t, s.repos, a.id, [randomUUID(), other.id, c.id], 'thornback', 'mire_route', at(9)));
    expect((await book(a, c.id)).wins).toBe(8);
    expect(b.memories.filter((m) => m.kind === 'firstWin')).toHaveLength(1);
    expect(b.memories.flatMap((m) => (m.kind === 'raid' ? [m.species] : []))).toEqual(['thornback', 'rambull', 'mossling', 'ampmite', 'bloomduck']);
  });

  it('an evening with somebody else is a page on both sides, once each, and never for a creature that is not theirs', async () => {
    const a = await register(s); const b = await register(s); const ca = await lead(a); const cb = await lead(b);
    const who = (x: Account, team: string[]): { id: string; name: string; team: string[] } => ({ id: x.id, name: x.username, team });
    for (let i = 0; i < 2; i++) await tx((t) => satTogether(t, s.repos, who(a, [ca.id, cb.id]), who(b, [cb.id]), 'mire_route', at(i)));
    expect((await book(a, ca.id)).memories).toEqual([{ kind: 'shared', at: at(0).toISOString(), with: b.username, zoneId: 'mire_route' }]);
    expect((await book(b, cb.id)).memories).toEqual([{ kind: 'shared', at: at(0).toISOString(), with: a.username, zoneId: 'mire_route' }]);
  });

  it('a picture kept is a line and no more: once per occasion, only for one that is theirs, and what it says happened', async () => {
    const a = await register(s); const b = await register(s); const c = await lead(a);
    const keep = (of: 'first' | 'evolved' | 'shiny' | 'team', id = c.id, fire: string[] = [], who = a, min = 0): Promise<boolean> => tx((t) => pictured(t, s.repos, who.id, of, id, fire, 'mire_route', at(min)));
    expect(await keep('first')).toBe(true);
    expect(await keep('first', c.id, [], a, 1)).toBe(false);
    // it is no shiny and never changed: then it is a picture like any other, and that one is there
    expect(await keep('shiny')).toBe(false); expect(await keep('evolved')).toBe(false); expect(await keep('team')).toBe(false);
    expect(await keep('first', c.id, [], b)).toBe(false);
    await tx((t) => s.repos.creatures.addEvent(t, [c.id], { kind: 'evolved', from: 'mossling', into: 'thornback' } as never, at(5)));
    expect(await keep('evolved', c.id, [], a, 6 + 24 * 60)).toBe(false);
    expect(await keep('evolved', c.id, [], a, 60)).toBe(true);
    expect(await keep('team', c.id, [c.id])).toBe(true);
    const got = await book(a, c.id);
    expect(got.memories.flatMap((m) => (m.kind === 'picture' ? [m.of] : [])).sort()).toEqual(['evolved', 'first', 'team']);
    // nobody gets closer by a camera: the evolution alone is a page that counts
    const [k] = await tx<Awaited<ReturnType<typeof companionsOf>>>((t) => companionsOf(t, s.repos, a.id, [c.id]));
    expect(k!.stage).toBe(companionStage(companionPoints({ walkedM: 0, wins: 0, camps: 0, mends: 0 }, 1)));
  });

  it('nothing goes down by staying away, and reading writes nothing', async () => {
    const a = await register(s); const c = await lead(a);
    await tx((t) => wonTogether(t, s.repos, fight(a, c), at(0)));
    const first = await book(a, c.id);
    s.time.advance(400 * 86_400_000);
    const [again] = await tx<Awaited<ReturnType<typeof companionsOf>>>((t) => companionsOf(t, s.repos, a.id, [c.id]));
    expect(again).toMatchObject({ wins: first.wins, stage: first.stage });
  });
});

describe('whose book', () => {
  it('only its trainer reads it; traded away it starts anew, and back home the old one is there', async () => {
    const a = await register(s); const b = await register(s); const c = await lead(a);
    await tx((t) => wonTogether(t, s.repos, fight(a, c), at(0)));
    expect((await api(s, 'GET', `/creature/${c.id}/book`, b.access)).status).toBe(404);
    // a second creature, so the party is not left empty
    await tx(async (t) => {
      const rec = (await s.repos.creatures.recordById(t, c.id))!;
      const { id: _i, slotKind: _k, slotIndex: _x, ...rest } = rec as never as Record<string, unknown>;
      await s.repos.creatures.insert(t, rest as never, { kind: 'party', index: 1 });
      await s.repos.creatures.transferCreature(t, c.id, a.id, b.id, 'trade', at(5));
    });
    const theirs = await book(b, c.id);
    expect(theirs).toMatchObject({ wins: 0, whole: true, memories: [] });
    expect(theirs.events.map((e) => e.kind)).toEqual(['traded']);
    expect((await api(s, 'GET', `/creature/${c.id}/book`, a.access)).status).toBe(404);
    await tx((t) => s.repos.creatures.transferCreature(t, c.id, b.id, a.id, 'trade', at(9)));
    expect(await book(a, c.id)).toMatchObject({ wins: 1, memories: [{ kind: 'firstWin' }] });
    // walking with a creature that is no longer theirs counts for nobody
    await tx((t) => walkedTogether(t, s.repos, b.id, c.id, 500, 'mire_route', at(10)));
    expect(await book(a, c.id)).toMatchObject({ walkedM: 0 });
  });
});

describe('in the world', () => {
  it('the lead walks along, the travellers\' fire is a camp, and the healer sees who was worn', async () => {
    const a = await register(s); const c = await lead(a);
    const fire = campOf('mire_route')!.fire;
    const p = nearestWalkable(getHeightfield('mire_route'), fire.x + 2, fire.z, 6)!;
    await placePlayer(s, a.id, 'mire_route', p[0], p[1]);
    const j = await enter(s, a, 'mire_route');
    const me = roomOf(j).state.players.get(a.id)!;
    const x0 = me.x;
    me.x = x0 + 30;
    j.room.send('interact', { targetId: campSeat('mire_route'), kind: 'camp' });
    await waitFor(() => ofType(j.msgs, 'error').some((m) => m.detail === 'tooFar'), 5000);
    j.room.send('interact', { targetId: campSeat('ash_route'), kind: 'camp' });
    await waitFor(() => ofType(j.msgs, 'error').some((m) => m.code === 'notFound'), 5000);
    me.x = x0;
    j.room.send('interact', { targetId: campSeat('mire_route'), kind: 'camp' });
    let b = await book(a, c.id);
    for (let i = 0; i < 60 && b.camps === 0; i++) { await new Promise((r) => setTimeout(r, 50)); b = await book(a, c.id); }
    expect(b.camps).toBe(1);
    expect(b.memories[0]).toMatchObject({ kind: 'firstCamp', host: null });
    expect((await api(s, 'GET', '/companions', a.access)).body).toEqual({ companions: [{ creatureId: c.id, stage: companionStage(6) }] });
    // the road is written when they leave
    (roomOf(j) as unknown as { road: { step(p: string, c: string, d: number): void } }).road.step(a.id, c.id, 42.7);
    await j.room.leave(true);
    for (let i = 0; i < 60 && b.walkedM === 0; i++) { await new Promise((r) => setTimeout(r, 50)); b = await book(a, c.id); }
    expect(b.walkedM).toBe(42);
  });

  it('healed after a hard fight counts; healed for nothing does not', async () => {
    const a = await register(s); const c = await lead(a);
    await placePlayer(s, a.id, 'mirevale', 0, 0);
    const j = await enter(s, a, 'mirevale');
    const max = calcMaxHp(content.species(c.speciesId).baseHp, c.level);
    const heal = async (hp: number): Promise<number> => {
      await tx(async (t) => s.repos.creatures.update(t, { ...(await s.repos.creatures.party(t, a.id))[0]!, hp }));
      expect((await api(s, 'POST', '/heal', a.access, {})).status).toBe(200);
      return (await book(a, c.id)).mends;
    };
    expect(await heal(max)).toBe(0);
    expect(await heal(Math.ceil(max * 0.6))).toBe(0);
    expect(await heal(1)).toBe(1);
    await j.room.leave(true);
  });

  it('the others see who sits at the fire and who is petted, sit down there too, and see them get up', async () => {
    const a = await register(s); const b = await register(s); const ca = await lead(a); const cb = await lead(b);
    const fire = campOf('mire_route')!.fire;
    const p = nearestWalkable(getHeightfield('mire_route'), fire.x + 2, fire.z, 6)!;
    for (const x of [a, b]) await placePlayer(s, x.id, 'mire_route', p[0], p[1]);
    const ja = await enter(s, a, 'mire_route'); const jb = await enter(s, b, 'mire_route');
    const room = roomOf(ja); const pa = room.state.players.get(a.id)!; const pb = room.state.players.get(b.id)!;
    // nobody sits there yet
    jb.room.send('interact', { targetId: campWith(a.id), kind: 'camp' });
    await waitFor(() => ofType(jb.msgs, 'error').some((m) => m.code === 'notFound'), 5000);
    expect(pb.company).toBe('');
    ja.room.send('interact', { targetId: campSeat('mire_route'), kind: 'camp' });
    await waitFor(() => pa.company !== '', 5000);
    expect(decodeCompany(pa.company)).toMatchObject({ fire: campSeat('mire_route'), team: [[ca.id, ca.speciesId, 0, companionStage(6)]] });
    jb.room.send('interact', { targetId: campWith(a.id), kind: 'camp' });
    await waitFor(() => pb.company !== '', 5000);
    expect(decodeCompany(pb.company)).toMatchObject({ fire: campSeat('mire_route'), x: decodeCompany(pa.company)!.x });
    let mine = await book(a, ca.id);
    for (let i = 0; i < 60 && !mine.memories.some((m) => m.kind === 'shared'); i++) { await new Promise((r) => setTimeout(r, 50)); mine = await book(a, ca.id); }
    expect(mine.memories.map((m) => m.kind)).toEqual(['firstCamp', 'shared']);
    expect((await book(b, cb.id)).memories.map((m) => m.kind)).toEqual(['firstCamp', 'shared']);
    // a hand on it: the other one hears of it, the trainer does not, and somebody else's creature is nobody's to show
    ja.room.send('interact', { targetId: cb.id, kind: 'pet' });
    s.time.advance(5_000);
    ja.room.send('interact', { targetId: ca.id, kind: 'pet' });
    await waitFor(() => ofType(jb.msgs, 'petted').length > 0, 5000);
    expect(ofType(jb.msgs, 'petted')).toEqual([{ type: 'petted', by: a.id, creatureId: ca.id, speciesId: ca.speciesId, stage: companionStage(6) }]);
    expect(ofType(ja.msgs, 'petted')).toEqual([]);
    pa.x += 20;
    await waitFor(() => pa.company === '', 5000);
    expect(pb.company).not.toBe('');
    await ja.room.leave(true); await jb.room.leave(true);
  });
});
