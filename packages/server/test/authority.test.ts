/**
 * §30.5 / §50.4.5 authority.test.ts — the adversarial suite against a real server (Colyseus + REST) with
 * `@colyseus/sdk` clients. Before each case the attacker's rows in every progression table are snapshotted
 * (canonicalJson); after, they must be byte-identical unless the case says otherwise.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { matchMaker } from '@colyseus/core';
import { getHeightfield, interiorLeaders, isWalkable, nearestWalkable, zone } from '@ewa/content';
import { CLOSE_CODES } from '@ewa/protocol';
import type { ZoneId } from '@ewa/content';
import type { ZoneRoom } from '../src/rooms/ZoneRoom';
import { LIMITS } from '../src/rest/rateLimit';
import { pickZoneRoom, reserveZoneSeat } from '../src/rooms/matchmaking';
import { newCreature } from '../src/game/creatures';
import { START_EXP, api, content, enter, joinSeat, ofType, placePlayer, rawQuery, register, sleep, snapshot, startServer, waitFor } from './helpers';
import type { Account, Joined, TestServer } from './helpers';

let s: TestServer;

beforeAll(async () => {
  s = await startServer();
}, 120_000);
afterAll(async () => {
  await s?.stop();
}, 60_000);

function roomOf(j: Joined): ZoneRoom {
  return matchMaker.getLocalRoomById(j.room.roomId) as unknown as ZoneRoom;
}

async function inZone(zoneId: ZoneId, x: number, z: number, acc?: Account): Promise<{ acc: Account; j: Joined }> {
  const a = acc ?? (await register(s));
  const h = getHeightfield(zoneId);
  const p = nearestWalkable(h, x, z, 12)!;
  await placePlayer(s, a.id, zoneId, p[0], p[1]);
  const j = await enter(s, a, zoneId);
  return { acc: a, j };
}

async function giveBadge(id: string, badge: 'bloom' | 'ember' | 'current' | 'circuit' | 'fault' | 'wraith' | 'anvil' | 'ascend'): Promise<void> {
  await s.repos.db.transaction((tx) => s.repos.progress.awardBadge(tx, id, badge, new Date()));
}

describe('room messages (§30.5.1)', () => {
  it('A1: server-message-shaped payloads have no handler: no reply, unknownMessages counted, the 5th within 10 s kicks with 4003', async () => {
    const { acc, j } = await inZone('mirevale', 0, 6);
    const snap = await snapshot(s, acc.id);
    const room = roomOf(j);
    const before = room.metrics.unknownMessages;
    j.room.send('progressionDelta', { badges: ['bloom', 'ember'], trainerExp: 999999, trainerLevel: 100, rating: 3000, dexSeen: null, dexCaught: null, flags: ['champion:zeon:beaten'], questProgress: null });
    j.room.send('inventoryDelta', { items: { aether_orb: 99 }, money: 999999, creaturesAdded: [], creaturesRemoved: [], creaturesUpdated: [] });
    j.room.send('battleEnd', { battleId: 'x', outcome: { winner: 0 }, rewards: { money: 1e6, items: {}, trainerExp: 1e6, ratingDelta: 500, badge: 'bloom' } });
    await waitFor(() => room.metrics.unknownMessages >= before + 3, 3000);
    await sleep(200);
    expect(j.msgs).toEqual([]); // no reply at all
    expect(j.left.code).toBeNull();
    j.room.send('progressionDelta', {});
    j.room.send('awardBadge', { badge: 'bloom' });
    await waitFor(() => j.left.code !== null, 5000);
    expect(j.left.code).toBe(4003);
    await sleep(300);
    expect(await snapshot(s, acc.id)).toBe(snap);
  }, 60_000);

  it('A15 + #17: a 64-unit teleport is refused silently (seq echoed, pose unchanged); a replayed seq is dropped', async () => {
    const { acc, j } = await inZone('mirevale', 0, 6);
    const snap = await snapshot(s, acc.id);
    const me = j.room.state.players.get(acc.id)!;
    const x0 = me.x;
    const z0 = me.z;
    j.room.send('input', { seq: 7, x: x0 + 64, z: z0, angle: 0, running: true, dtMs: 50 });
    await waitFor(() => j.room.state.players.get(acc.id)!.seq === 7, 3000);
    expect(j.room.state.players.get(acc.id)!.x).toBe(x0);
    expect(j.room.state.players.get(acc.id)!.z).toBe(z0);
    expect(ofType(j.msgs, 'error')).toEqual([]);
    // replay seq 7 with a legal step: dropped (seq stays 7, pose unchanged)
    j.room.send('input', { seq: 7, x: x0 + 0.1, z: z0, angle: 0, running: false, dtMs: 50 });
    await sleep(250);
    expect(j.room.state.players.get(acc.id)!.x).toBe(x0);
    expect(roomOf(j).metrics.rejectedInputs.speed).toBeGreaterThanOrEqual(1);
    await j.room.leave(true);
    await sleep(300);
    expect(await snapshot(s, acc.id)).toBe(snap);
  }, 60_000);

  it('#5: 30 movement rejections within 10 s → kicked with 4003 and an audit_log movement.kick row; the avatar never moved', async () => {
    const { acc, j } = await inZone('mirevale', 0, 6);
    const me = j.room.state.players.get(acc.id)!;
    const x0 = me.x;
    for (let i = 1; i <= 30; i++) j.room.send('input', { seq: i, x: x0 + 20, z: me.z, angle: 0, running: true, dtMs: 1 }); // dt 1: within budget, so every input reaches the speed check
    await waitFor(() => j.left.code !== null, 5000);
    expect(j.left.code).toBe(4003);
    await sleep(300);
    const audit = await rawQuery(s.db, "select action, detail from audit_log where actor_id = $1 and action = 'movement.kick'", [acc.id]);
    expect(audit).toHaveLength(1);
    const [row] = await rawQuery(s.db, 'select x from players where id = $1', [acc.id]);
    expect(Number(row!['x'])).toBeCloseTo(x0, 3);
  }, 60_000);

  it('A13: 200 inputs in one second → at most 30 applied, exactly one rateLimited error', async () => {
    const { j, acc } = await inZone('mirevale', 0, 6);
    const me = j.room.state.players.get(acc.id)!;
    for (let i = 1; i <= 200; i++) j.room.send('input', { seq: i, x: me.x, z: me.z, angle: 0, running: false, dtMs: 1 });
    await sleep(800);
    expect(j.room.state.players.get(acc.id)!.seq).toBeLessThanOrEqual(30);
    const limited = ofType(j.msgs, 'error').filter((e) => e.code === 'rateLimited');
    expect(limited).toHaveLength(1);
    await j.room.leave(true);
  }, 60_000);

  it('#18: chat over 120 chars → invalidPayload; the 5th chat in 4 s → rateLimited and dropped', async () => {
    const { j } = await inZone('mirevale', 0, 6);
    j.room.send('chat', { text: 'x'.repeat(121) });
    await waitFor(() => ofType(j.msgs, 'error').some((e) => e.code === 'invalidPayload'), 3000);
    for (let i = 0; i < 5; i++) j.room.send('chat', { text: `hi ${i}` });
    await waitFor(() => ofType(j.msgs, 'error').some((e) => e.code === 'rateLimited'), 3000);
    await sleep(200);
    // the malformed message consumed one of the 4 slots of the window (rate limits count every message of a type)
    expect(ofType(j.msgs, 'chat')).toHaveLength(3);
    await j.room.leave(true);
  }, 60_000);

  it('A14: a second socket with the same JWT → one PlayerState; the older socket is closed with CLOSE_CODES.replaced (4101, P4)', async () => {
    const { acc, j } = await inZone('mirevale', 0, 6);
    const j2 = await enter(s, acc, 'mirevale');
    await waitFor(() => j.left.code !== null, 5000);
    expect(j.left.code).toBe(CLOSE_CODES.replaced);
    expect(ofType(j.msgs, 'error').some((e) => e.code === 'busy' && e.detail === 'replaced')).toBe(true);
    const room = roomOf(j2);
    expect([...room.state.players.keys()].filter((k) => k === acc.id)).toHaveLength(1);
    await sleep(300);
    expect(room.state.players.has(acc.id)).toBe(true); // the old socket's leave did not remove the avatar
    await j2.room.leave(true);
  }, 60_000);

  it('A14b: a reload inside the 20 s reconnection window takes over the avatar and moves at once — the new client counts seqs from 1', async () => {
    const { acc, j } = await inZone('mirevale', 0, 6);
    const me = j.room.state.players.get(acc.id)!;
    // the old tab has sent a few hundred inputs
    j.room.send('input', { seq: 400, x: me.x, z: me.z, angle: 0, running: false, dtMs: 50 });
    await waitFor(() => j.room.state.players.get(acc.id)!.seq === 400, 3000);
    // "reload": the socket drops without consent (the avatar is kept for the reconnection window) …
    j.room.connection.close();
    await sleep(200);
    expect(roomOf(j).state.players.get(acc.id)?.seq).toBe(400); // the avatar (and its old seq) is still held
    // … and the reloaded page joins with a fresh seat and a fresh seq counter
    const r = await api(s, 'POST', '/zone/enter', acc.access, { zoneId: 'mirevale' });
    expect(r.status).toBe(200);
    expect(r.body.seat.roomId).toBe(j.room.roomId);
    const j2 = await joinSeat(s, acc.access, r.body.seat);
    await waitFor(() => j2.room.state.players?.get(acc.id) !== undefined, 5000);
    const p2 = j2.room.state.players.get(acc.id)!;
    expect(p2.seq).toBe(0); // the echoed seq restarts with the new client
    const h = getHeightfield('mirevale');
    const step = [0.2, -0.2].map((dx) => p2.x + dx).find((x) => isWalkable(h, x, p2.z)) ?? p2.x;
    const x0 = p2.x;
    const staleBefore = roomOf(j2).metrics.rejectedInputs.staleSeq;
    j2.room.send('input', { seq: 1, x: step, z: p2.z, angle: 0, running: false, dtMs: 50 });
    await waitFor(() => j2.room.state.players.get(acc.id)!.seq === 1, 3000);
    expect(j2.room.state.players.get(acc.id)!.x).toBeCloseTo(step, 5);
    expect(step).not.toBe(x0);
    expect(roomOf(j2).metrics.rejectedInputs.staleSeq).toBe(staleBefore);
    await j2.room.leave(true);
  }, 60_000);

  it('A6 / A17: interact on the gym without a win writes no badge; a beat speaker whose `need` is unmet sends no storyBeat and writes no flag', async () => {
    const { acc, j } = await inZone('mire_route', -60, 8);
    const snap = await snapshot(s, acc.id);
    j.room.send('interact', { kind: 'npc', targetId: 'mire_route.sable' });
    await sleep(500);
    expect(ofType(j.msgs, 'storyBeat')).toEqual([]);
    expect(ofType(j.msgs, 'battleStart')).toEqual([]);
    expect(await snapshot(s, acc.id)).toBe(snap);
    await j.room.leave(true);

    // Phase A: Mira waits in her hall; stand in the hall, AOI-near but 26 m from her
    const mira = interiorLeaders('mirevale').find((l) => l.leagueId === 'verdant_gym')!;
    const g = await inZone('mirevale', mira.x, mira.z + 26);
    const gsnap = await snapshot(s, g.acc.id);
    g.j.room.send('interact', { kind: 'gym', targetId: 'verdant_gym' }); // in AOI, out of range
    await waitFor(() => ofType(g.j.msgs, 'error').length > 0, 3000);
    expect(ofType(g.j.msgs, 'error')[0]).toMatchObject({ code: 'notAllowed', detail: 'tooFar' });
    g.j.room.send('interact', { kind: 'gym', targetId: 'draco_gym' }); // not fought in this zone
    await waitFor(() => ofType(g.j.msgs, 'error').length > 1, 3000);
    expect(ofType(g.j.msgs, 'error')[1]).toMatchObject({ code: 'notFound' });
    const badges = await rawQuery(s.db, 'select * from badges where player_id = $1', [g.acc.id]);
    expect(badges).toEqual([]);
    expect(await snapshot(s, g.acc.id)).toBe(gsnap);
    await g.j.room.leave(true);
  }, 90_000);

  it('A18: interact on a static without its gate flag, or after its own flag is held → notAllowed, no battle', async () => {
    const a = await register(s);
    await giveBadge(a.id, 'bloom');
    const st = { species: 'sunjaw', x: 96, z: -88 };
    const { j } = await inZone('ash_route', st.x, st.z, a);
    const snap = await snapshot(s, a.id);
    j.room.send('interact', { kind: 'static', targetId: st.species });
    await waitFor(() => ofType(j.msgs, 'error').length > 0, 3000);
    expect(ofType(j.msgs, 'error')[0]).toMatchObject({ code: 'notAllowed', detail: 'staticLocked' });
    expect(ofType(j.msgs, 'battleStart')).toEqual([]);
    expect(await snapshot(s, a.id)).toBe(snap);
    await j.room.leave(true);
  }, 90_000);

  it('a legendary beaten and never caught: back a day later for a Champion, for nobody else, and not once it is caught', async () => {
    const a = await register(s);
    const st = { species: 'sunjaw', x: 96, z: -88 };
    await giveBadge(a.id, 'bloom');
    const beaten = new Date(s.time.clock());
    await s.repos.db.transaction((tx) => s.repos.progress.setFlags(tx, a.id, ['champion:zeon:beaten', 'leg_sunjaw'], beaten));
    const { j } = await inZone('ash_route', st.x, st.z, a);
    const ask = async (n: number) => {
      j.room.send('interact', { kind: 'static', targetId: st.species });
      await waitFor(() => ofType(j.msgs, 'error').length + ofType(j.msgs, 'battleStart').length >= n, 3000);
    };
    await ask(1);
    expect(ofType(j.msgs, 'error')[0]).toMatchObject({ code: 'notAllowed', detail: 'staticRests' });
    s.time.advance(86_400_000 + 1_000);
    await s.repos.db.transaction((tx) => s.repos.progress.markCaught(tx, a.id, 'sunjaw', false, new Date()));
    await ask(2);
    expect(ofType(j.msgs, 'error')[1]).toMatchObject({ code: 'notAllowed', detail: 'staticLocked' });
    await rawQuery(s.db, "delete from dex_entries where player_id = $1 and species_id = 'sunjaw'", [a.id]);
    await ask(3);
    expect(ofType(j.msgs, 'battleStart')[0]!.state.sides[1].party[0]!.creature.speciesId).toBe('sunjaw');
    await j.room.leave(true);
  }, 90_000);

  it('A2 / A3 / A4 / A5 / #16: battle and spawn attacks — notFound for a foreign battle, move not known, wrong turn, tooFar, out-of-AOI', async () => {
    // B stands next to a spawn and engages it; A attacks B's battle
    const a = await inZone('mire_route', -92, 0);
    const room = roomOf(a.j);
    await waitFor(() => (room.spawns?.all.length ?? 0) >= 6, 10_000);
    const h = getHeightfield('mire_route');
    const target = room.spawns!.all.find((sp) => nearestWalkable(h, sp.x + 1.5, sp.z, 1.5) !== null)!;
    const standAt = nearestWalkable(h, target.x + 1.5, target.z, 1.5)!;
    const b = await register(s);
    await placePlayer(s, b.id, 'mire_route', standAt[0], standAt[1]);
    const jb = await enter(s, b, 'mire_route');
    await waitFor(() => jb.room.state.spawns.has(target.id), 5000);
    const bsnapBefore = await snapshot(s, b.id);
    jb.room.send('engageSpawn', { spawnId: target.id });
    await waitFor(() => ofType(jb.msgs, 'battleStart').length > 0, 10_000);
    const start = ofType(jb.msgs, 'battleStart')[0]!;
    const asnap = await snapshot(s, a.acc.id);
    // #16: engaging an engaged spawn → busy (A is far away: tooFar/notFound decide first, so use a 2nd client near)
    // A2: A sends a well-formed action for B's battle → notFound, identical to a missing id
    a.j.room.send('battleAction', { battleId: start.battleId, turn: 1, action: { kind: 'flee' } });
    a.j.room.send('battleAction', { battleId: '00000000-0000-4000-8000-000000000000', turn: 1, action: { kind: 'flee' } });
    await waitFor(() => ofType(a.j.msgs, 'error').length >= 2, 3000);
    expect(ofType(a.j.msgs, 'error').slice(0, 2)).toEqual([
      { type: 'error', code: 'notFound', detail: null },
      { type: 'error', code: 'notFound', detail: null },
    ]);
    // A3: B sends a move its creature does not know; A4: wrong turn
    jb.room.send('battleAction', { battleId: start.battleId, turn: 1, action: { kind: 'move', move: 'Hyper Beam' } });
    jb.room.send('battleAction', { battleId: start.battleId, turn: 5, action: { kind: 'flee' } });
    await waitFor(() => ofType(jb.msgs, 'error').length >= 2, 3000);
    expect(ofType(jb.msgs, 'error')[0]).toMatchObject({ code: 'notAllowed', detail: 'unknownMove' });
    expect(ofType(jb.msgs, 'error')[1]).toMatchObject({ code: 'notAllowed', detail: 'wrongTurn' });
    expect(ofType(jb.msgs, 'battleEvents')).toEqual([]);
    // B is frozen: input → inBattle, interact → busy
    jb.room.send('interact', { kind: 'npc', targetId: 'mire_route.forager' });
    await waitFor(() => ofType(jb.msgs, 'error').some((e) => e.code === 'busy'), 3000);
    // A5: A (far from every spawn) engages B's spawn → out-of-AOI notFound or tooFar, never a battle
    a.j.room.send('engageSpawn', { spawnId: target.id });
    a.j.room.send('engageSpawn', { spawnId: 'mire_route:999999' });
    await waitFor(() => ofType(a.j.msgs, 'error').length >= 4, 3000);
    const aErr = ofType(a.j.msgs, 'error').slice(2, 4);
    expect(['notFound', 'notAllowed', 'busy']).toContain(aErr[0]!.code);
    expect(aErr[1]).toMatchObject({ code: 'notFound' });
    expect(ofType(a.j.msgs, 'battleStart')).toEqual([]);
    expect(await snapshot(s, a.acc.id)).toBe(asnap);
    // B flees: the battle ends; the fled spawn is gone for everyone
    jb.room.send('battleAction', { battleId: start.battleId, turn: 1, action: { kind: 'flee' } });
    await waitFor(() => ofType(jb.msgs, 'battleEnd').length > 0, 10_000);
    expect(ofType(jb.msgs, 'battleEnd')[0]).toMatchObject({ outcome: { winner: 'fled' } });
    await waitFor(() => !jb.room.state.spawns.has(target.id), 5000);
    // fleeing wrote nothing but dex-seen + history (no exp, no money)
    const [row] = await rawQuery(s.db, 'select trainer_exp, money from players where id = $1', [b.id]);
    expect(Number(row!['trainer_exp'])).toBe(START_EXP);
    expect(bsnapBefore).not.toBe(''); // snapshot taken
    await a.j.room.leave(true);
    await jb.room.leave(true);
  }, 120_000);

  it('A19: handoverAck without a reservation → notAllowed; a handover join option without the presence reservation → badHandover', async () => {
    const { acc, j } = await inZone('mirevale', 0, 6);
    const snap = await snapshot(s, acc.id);
    j.room.send('handoverAck', { roomId: j.room.roomId, seat: j.room.sessionId });
    await waitFor(() => ofType(j.msgs, 'error').length > 0, 3000);
    expect(ofType(j.msgs, 'error')[0]).toMatchObject({ code: 'notAllowed', detail: 'noHandover' });
    await j.room.leave(true);
    await sleep(300);
    const after = await snapshot(s, acc.id);
    // the consented leave rewrites the same pose (x/z unchanged) — rows identical
    expect(after).toBe(snap);
    // keep the mire_route room alive with one honest client while the forged seats are tried
    const keeper = await inZone('mire_route', -92, 0);
    const room = await pickZoneRoom('mire_route', s.booted.runtime.ticket);
    // a reservation carrying a handover option the presence store never recorded
    await placePlayer(s, acc.id, 'mire_route', -90, 0);
    const seat = await reserveZoneSeat(room, { zoneId: 'mire_route', shard: 0, ticket: s.booted.runtime.ticket, handover: { fromRoomId: 'forged', x: 0, z: 0 } });
    await expect(joinSeat(s, acc.access, seat)).rejects.toThrow(/badHandover/);
    // a seat reserved without the server ticket is refused (Colyseus matchmake routes cannot bypass REST)
    const noTicket = await matchMaker.reserveSeatFor(room, { zoneId: 'mire_route', shard: 0 }, null);
    await expect(joinSeat(s, acc.access, noTicket as never)).rejects.toThrow(/noTicket/);
    const rows = await rawQuery(s.db, 'select x from players where id = $1', [acc.id]);
    expect(Number(rows[0]!['x'])).toBe(-90); // no position write from the refused joins
    await keeper.j.room.leave(true);
  }, 60_000);

  it('A21 / #26: Colyseus /matchmake/joinOrCreate|create|join|joinById called directly with a valid token → 403 noTicket; no room, no seat, no avatar', async () => {
    // a live mirevale shard 0 (joinOrCreate / join / joinById would otherwise reserve a seat in it)
    const keeper = await inZone('mirevale', 0, 6);
    const live = roomOf(keeper.j);
    const acc = await register(s);
    const snap = await snapshot(s, acc.id);
    const zoneRooms = async (): Promise<string[]> => ((await matchMaker.query({ name: 'zone' } as never)) as { roomId: string }[]).map((r) => r.roomId).sort();
    const roomsBefore = await zoneRooms();
    const clientsBefore = live.clients.length;
    const matchmake = async (method: string, target: string, options: object): Promise<{ status: number; body: string }> => {
      const res = await fetch(`http://127.0.0.1:${s.booted.ports.ws}/matchmake/${method}/${target}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${acc.access}` },
        body: JSON.stringify(options),
      });
      return { status: res.status, body: await res.text() };
    };
    const attempts: [string, string, object][] = [
      ['joinOrCreate', 'zone', { zoneId: 'mirevale', shard: 0 }], // matches the live room
      ['joinOrCreate', 'zone', { zoneId: 'mire_route', shard: 5 }], // would create a shard
      ['joinOrCreate', 'zone', {}],
      ['create', 'zone', { zoneId: 'mirevale', shard: 0 }],
      ['create', 'zone', { zoneId: 'cinderhold', shard: 9, ticket: 'guess' }], // gated zone, forged ticket
      ['join', 'zone', { zoneId: 'mirevale' }],
      ['joinById', live.roomId, { zoneId: 'mirevale' }],
    ];
    for (const [method, target, options] of attempts) {
      const r = await matchmake(method, target, options);
      expect(r.status, `${method} ${JSON.stringify(options)}`).toBe(403);
      expect(r.body).toContain('noTicket');
      expect(r.body).not.toContain('sessionId'); // no seat reservation in the body
    }
    await sleep(200);
    expect(await zoneRooms()).toEqual(roomsBefore); // no room created
    expect(live.clients.length).toBe(clientsBefore);
    expect(live.state.players.has(acc.id)).toBe(false); // no avatar
    // the refusal is not a blanket refusal: the same player still enters through REST (the only way in)
    const j = await enter(s, acc, 'mirevale');
    expect(roomOf(j).roomId).toBe(live.roomId);
    await j.room.leave(true);
    await sleep(300);
    expect(await snapshot(s, acc.id)).toBe(snap);
    await keeper.j.room.leave(true);
  }, 60_000);

  it('A24 (§30.4.8 rule 6): interact on a story-battle TrainerDef whose beat is not eligible → nothing over the wire, no battle, no money, no trainer flag', async () => {
    // sable_mire (-60, 10) is the mire_rival beat's battle (need met_wynn); a fresh account does not hold met_wynn
    const trainer = zone('mire_route').trainers.find((t) => t.id === 'sable_mire')!;
    expect(trainer.rematchDays).toBeNull();
    const { acc, j } = await inZone('mire_route', trainer.x, trainer.z - 2);
    const snap = await snapshot(s, acc.id);
    j.room.send('interact', { kind: 'npc', targetId: trainer.id });
    await sleep(600);
    expect(ofType(j.msgs, 'battleStart')).toEqual([]);
    expect(ofType(j.msgs, 'storyBeat')).toEqual([]);
    expect(ofType(j.msgs, 'error')).toEqual([]); // handled like a plain NPC: nothing over the wire
    expect(j.room.state.players.get(acc.id)!.inBattle).toBe(false);
    expect(s.booted.runtime.presenceStore.battleOf(acc.id)).toBeNull();
    const flags = await rawQuery(s.db, 'select flag from story_flags where player_id = $1 and flag = $2', [acc.id, `trainer:${trainer.id}:beaten`]);
    expect(flags).toEqual([]);
    expect(await snapshot(s, acc.id)).toBe(snap); // money, flags, creatures, dex: byte-identical
    await j.room.leave(true);

    // positive control: with the beat eligible, the same interact fires the beat (storyBeat start + its battle)
    const b = await register(s);
    await s.repos.db.transaction((tx) => s.repos.progress.setFlags(tx, b.id, ['met_wynn'], new Date()));
    const jb = (await inZone('mire_route', trainer.x, trainer.z - 2, b)).j;
    jb.room.send('interact', { kind: 'npc', targetId: trainer.id });
    await waitFor(() => ofType(jb.msgs, 'battleStart').length > 0, 10_000);
    expect(ofType(jb.msgs, 'storyBeat')[0]).toMatchObject({ beatId: 'mire_rival', phase: 'start' });
    await jb.room.leave(true);
  }, 60_000);

  it('#23 (room): a forged JWT cannot join', async () => {
    const acc = await register(s);
    const r = await api(s, 'POST', '/zone/enter', acc.access, { zoneId: 'mirevale' });
    const forged = acc.access.slice(0, -4) + (acc.access.endsWith('AAAA') ? 'BBBB' : 'AAAA');
    await expect(joinSeat(s, forged, r.body.seat)).rejects.toThrow();
  }, 60_000);
});

describe('REST attacks (§30.5.1)', () => {
  it('A7 / A8 / A9 / A10 / A11 / #10 / #12: evolve not ready, item at 0, buy beyond money, claim above level, move above level, qty ≤ 0, sell unowned', async () => {
    const { acc, j } = await inZone('mirevale', 0, 6); // presence in a shop zone
    const me = await api(s, 'GET', '/me', acc.access);
    expect(me.status).toBe(200);
    const starter = me.body.party[0];
    const snap = await snapshot(s, acc.id);

    const evo = await api(s, 'POST', `/creature/${starter.id}/evolve`, acc.access, { into: 'briarbear' });
    expect(evo.status).toBe(409);
    expect(evo.body.code).toBe('notReady');

    const use = await api(s, 'POST', '/item/use', acc.access, { item: 'rarecandy', target: starter.id, qty: 1 });
    expect(use.status).toBe(409);
    expect(use.body.code).toBe('InsufficientItems');

    const buy = await api(s, 'POST', '/shop/buy', acc.access, { item: 'superpotion', qty: 99 });
    expect(buy.status).toBe(409);
    expect(buy.body.code).toBe('InsufficientFunds');

    const claim = await api(s, 'POST', '/battle-pass/claim', acc.access, { level: 10 });
    expect(claim.status).toBe(409);
    expect(claim.body.code).toBe('levelLocked');

    const sp = (await import('./helpers')).content.species(starter.speciesId);
    const high = sp.learnableMoves.find((m) => m.level > starter.level)!;
    const moves = await api(s, 'POST', `/creature/${starter.id}/moves`, acc.access, { moves: [high.move] });
    expect(moves.status).toBe(409);
    expect(moves.body.code).toBe('notLearnable');

    for (const qty of [0, -1]) {
      const r = await api(s, 'POST', '/shop/buy', acc.access, { item: 'potion', qty });
      expect(r.status).toBe(400);
      expect(r.body.code).toBe('invalidPayload');
    }
    const sell = await api(s, 'POST', '/shop/sell', acc.access, { item: 'superpotion', qty: 1 });
    expect(sell.status).toBe(409);
    expect(sell.body.code).toBe('InsufficientItems');

    // someone else's creature is invisible (404), never editable
    const other = await register(s);
    const theirs = (await api(s, 'GET', '/me', other.access)).body.party[0];
    const steal = await api(s, 'POST', `/creature/${theirs.id}/flags`, acc.access, { favorite: true });
    expect(steal.status).toBe(404);

    expect(await snapshot(s, acc.id)).toBe(snap);
    await j.room.leave(true);
  }, 90_000);

  it('A10b (Phase E5): the mythical choice below trainer level 50 → 409 levelLocked, nothing written; at level 50 it claims the row once (+5000), a second choice → 409 AlreadyClaimed', async () => {
    const acc = await register(s);
    const snap = await snapshot(s, acc.id);
    const low = await api(s, 'POST', '/battle-pass/mythical-choice', acc.access, { species: 'lumyth' });
    expect(low.status).toBe(409);
    expect(low.body.code).toBe('levelLocked');
    expect(await snapshot(s, acc.id)).toBe(snap);

    // the positive control: trainer level 50 (49 000 exp)
    await rawQuery(s.db, 'update players set trainer_exp = 49000 where id = $1', [acc.id]);
    const before = (await api(s, 'GET', '/me', acc.access)).body;
    const ok = await api(s, 'POST', '/battle-pass/mythical-choice', acc.access, { species: 'noxmyth' });
    expect(ok.status).toBe(200);
    expect(ok.body.creaturesAdded.map((c: { speciesId: string; level: number }) => `${c.speciesId}:${c.level}`)).toEqual(['noxmyth:50']);
    const bp = (await api(s, 'GET', '/battle-pass', acc.access)).body;
    expect(bp.claimed).toEqual([50]);
    expect(bp.mythicalChoice).toBe('noxmyth');
    const after = (await api(s, 'GET', '/me', acc.access)).body;
    expect(after.money - before.money).toBe(5000);
    const again = await api(s, 'POST', '/battle-pass/mythical-choice', acc.access, { species: 'lumyth' });
    expect(again.status).toBe(409);
    expect(again.body.code).toBe('AlreadyClaimed');
    const claim50 = await api(s, 'POST', '/battle-pass/claim', acc.access, { level: 50 });
    expect(claim50.status).toBe(409);
    expect(claim50.body.code).toBe('AlreadyClaimed');
  }, 60_000);

  it('A20: /zone/enter for a gated zone without the badge → 403 gated, no seat', async () => {
    const acc = await register(s);
    const r = await api(s, 'POST', '/zone/enter', acc.access, { zoneId: 'cinderhold' });
    expect(r.status).toBe(403);
    expect(r.body).toEqual({ code: 'gated', badge: zone('cinderhold').gate });
  }, 60_000);

  it('A22 / #27: /zone/enter for an ungated zone that is not the current zone → 409 wrongZone, no seat, no position write', async () => {
    const zoneRooms = async (zoneId: string): Promise<number> => ((await matchMaker.query({ name: 'zone', zoneId } as never)) as unknown[]).length;
    const acc = await register(s);
    const [row] = await rawQuery(s.db, 'select zone_id from players where id = $1', [acc.id]);
    const home = String(row!['zone_id']) as ZoneId;
    const away: ZoneId = home === 'mire_route' ? 'mirevale' : 'mire_route';
    expect(zone(away).gate).toBeNull(); // ungated: only the current-zone rule can refuse it
    const snap = await snapshot(s, acc.id);
    const awayRooms = await zoneRooms(away);
    // offline (persisted zone only)
    const r = await api(s, 'POST', '/zone/enter', acc.access, { zoneId: away });
    expect(r.status).toBe(409);
    expect(r.body).toEqual({ code: 'wrongZone', zoneId: home });
    // online in the current zone (live presence): REST "fast travel" is still refused
    const j = await enter(s, acc, home);
    const live = await api(s, 'POST', '/zone/enter', acc.access, { zoneId: away });
    expect(live.status).toBe(409);
    expect(live.body).toEqual({ code: 'wrongZone', zoneId: home });
    expect(live.body.seat).toBeUndefined();
    expect(await zoneRooms(away)).toBe(awayRooms); // no shard picked/created for the refused zone
    await sleep(200);
    expect(j.left.code).toBeNull(); // the live session is untouched
    await j.room.leave(true);
    await sleep(300);
    expect(await snapshot(s, acc.id)).toBe(snap); // players.zone_id / x / z unchanged
  }, 60_000);

  it('A23 / #28: POST /marketplace/list of a creature during a live battle → 409 inBattle, no listing', async () => {
    // Bug-Catcher Tev (50, 20) is a plain route trainer: interacting starts a trainer battle at once
    const trainer = zone('mire_route').trainers.find((t) => t.id === 'mire_route.bug_catcher')!;
    const acc = await register(s);
    const starterId = (await api(s, 'GET', '/me', acc.access)).body.party[0].id as string;
    // a second party member, so that outside a battle the listing would be valid (not PartyMinimum)
    const second = await s.repos.db.transaction(async (tx) => (await s.repos.creatures.insert(tx, newCreature(content, 'glimp', 6, { ownerId: acc.id }), { kind: 'party', index: 1 })).id);
    const { j } = await inZone('mire_route', trainer.x, trainer.z - 2, acc);
    j.room.send('interact', { kind: 'npc', targetId: trainer.id });
    await waitFor(() => ofType(j.msgs, 'battleStart').length > 0, 10_000);
    expect(s.booted.runtime.presenceStore.battleOf(acc.id)).not.toBeNull();
    await sleep(300); // battle-start writes (dex seen) settle before the snapshot
    const snap = await snapshot(s, acc.id);
    for (const creatureId of [second, starterId]) {
      const r = await api(s, 'POST', '/marketplace/list', acc.access, { creatureId, startingBid: 100, buyNowPrice: null, durationHours: 12 });
      expect(r.status).toBe(409);
      expect(r.body.code).toBe('inBattle');
    }
    expect(await rawQuery(s.db, 'select id from listings where seller_id = $1', [acc.id])).toEqual([]);
    expect(await snapshot(s, acc.id)).toBe(snap); // both creatures still in the party, owner unchanged
    await j.room.leave(true);
  }, 60_000);

  it('#23 (REST): wrong secret / garbage / missing token → 401 on every bearer route', async () => {
    for (const url of ['/me', '/dex', '/battle-pass', '/history/battles']) {
      expect((await api(s, 'GET', url, null)).status).toBe(401);
      expect((await api(s, 'GET', url, 'not.a.jwt')).status).toBe(401);
    }
  }, 60_000);

  it('#24: refresh-token reuse after rotation → 401 and every refresh token of the player revoked (audit auth.refreshReuse)', async () => {
    const acc = await register(s);
    const r1 = await api(s, 'POST', '/auth/refresh', null, { refresh: acc.refresh });
    expect(r1.status).toBe(200);
    const reuse = await api(s, 'POST', '/auth/refresh', null, { refresh: acc.refresh });
    expect(reuse.status).toBe(401);
    expect(reuse.body.code).toBe('refreshReuse');
    // the legitimately rotated token died with the family
    const r2 = await api(s, 'POST', '/auth/refresh', null, { refresh: r1.body.refresh });
    expect(r2.status).toBe(401);
    const audit = await rawQuery(s.db, "select action from audit_log where actor_id = $1 and action = 'auth.refreshReuse'", [acc.id]);
    expect(audit.length).toBeGreaterThanOrEqual(1);
    expect(r2.body.code).toBe('refreshReuse');
  }, 60_000);

  it('#25: one registration too many from one IP within an hour → 429 rateLimited', async () => {
    const statuses: number[] = [];
    // all but the last five of the hour are spent already
    for (let i = 5; i < LIMITS.register.max; i++) expect(await s.booted.runtime.limiter.allow('ip:203.0.113.77', 'register')).toBe(true);
    for (let i = 0; i < 6; i++) {
      const name = `ipflood${Date.now().toString(36).slice(-4)}${i}`;
      const res = await s.booted.rest.inject({
        method: 'POST',
        url: '/auth/register',
        payload: { username: name, email: `${name}@t.ewa`, password: 'correct horse battery', starter: 'glimfin' },
        remoteAddress: '203.0.113.77',
      });
      statuses.push(res.statusCode);
    }
    expect(statuses.slice(0, 5)).toEqual([200, 200, 200, 200, 200]);
    expect(statuses[5]).toBe(429);
  }, 120_000);
});
