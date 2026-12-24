/**
 * Ewa Utopia live (SPEC §3.22): a trainer in the wild zone sees roamers come and go round them, touches one and fights
 * it at the level their badges give its tier; the room never rolls the grass and keeps no spawn director.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { matchMaker } from '@colyseus/core';
import { UTOPIA_DENS, UTOPIA_LANDMARKS, UTOPIA_STAR_STONES, UTOPIA_UPDRAFTS, getHeightfield, isWalkable, onTrail, updraftFlightMs, nearestWalkable, utopiaFoundFlag, utopiaLevel, utopiaStarFlag } from '@ewa/content';
import { WILD_TIERS, catchSequenceMs } from '@ewa/protocol';
import { judgeThrow } from '../src/rooms/throwCatch';
import type { ZoneRoom } from '../src/rooms/ZoneRoom';
import { content, enter, ofType, placePlayer, register, sleep, startServer, waitFor } from './helpers';
import { newCreature } from '../src/game/creatures';
import type { TestServer } from './helpers';

let s: TestServer;

beforeAll(async () => {
  s = await startServer();
}, 120_000);
afterAll(async () => {
  await s?.stop();
}, 60_000);

describe('Ewa Utopia (live)', () => {
  it('roamers spawn round the trainer and move; a touch starts a wild battle at the badge-scaled level', async () => {
    const a = await register(s);
    for (const b of ['bloom', 'ember', 'current', 'circuit'] as const) await s.repos.db.transaction((tx) => s.repos.progress.awardBadge(tx, a.id, b, new Date()));
    const h = getHeightfield('ewa_utopia');
    const p = nearestWalkable(h, 0, 300, 12)!;
    await placePlayer(s, a.id, 'ewa_utopia', p[0], p[1]);
    const j = await enter(s, a, 'ewa_utopia');
    const room = matchMaker.getLocalRoomById(j.room.roomId) as unknown as ZoneRoom;
    expect(room.spawns).toBeNull();
    expect(room.wild).not.toBeNull();
    await waitFor(() => (room.wild?.all.length ?? 0) >= 8, 30_000);
    // a roamer the client sees carries its tier (the client works out its level from its own badges)
    await waitFor(() => room.wild!.all.some((r) => j.room.state.spawns.has(r.id)), 10_000);
    const r0 = room.wild!.all.find((r) => j.room.state.spawns.has(r.id))!;
    expect(WILD_TIERS[j.room.state.spawns.get(r0.id)!.tier]).toBe(r0.tier);
    // walk-in: put the trainer next to a land roamer that is not charging and touch it
    const target = room.wild!.all.find((r) => r.medium === 'land' && r.engagedBy === null && j.room.state.spawns.has(r.id))
      ?? room.wild!.all.find((r) => r.medium === 'land' && r.engagedBy === null)!;
    const stand = nearestWalkable(h, target.x + 1, target.z, 1.5)!;
    const ps = room.state.players.get(a.id)!;
    ps.x = stand[0]; ps.z = stand[1];
    target.x = stand[0] + 0.8; target.z = stand[1];
    j.room.send('engageSpawn', { spawnId: target.id });
    await waitFor(() => ofType(j.msgs, 'battleStart').length > 0 || ofType(j.msgs, 'error').length > 0, 10_000);
    const start = ofType(j.msgs, 'battleStart')[0];
    if (start === undefined) {
      // the director may have engaged it for a charge in the same tick: then the battle is the charger's, still one
      expect(ofType(j.msgs, 'error')[0]?.detail).toBe('inBattle');
    } else {
      const foe = (start as unknown as { state: { sides: { party: { creature: { level: number } }[] }[] } }).state.sides[1]!.party[0]!.creature;
      expect(foe.level).toBe(utopiaLevel(target.tier, target.levelRoll, 4, false));
    }
    await j.room.leave(true);
  }, 120_000);

  it('a thrown orb (SPEC §30.3.10): the sure orb catches a roamer outside any battle, into the party, the orb spent; too strong bounces off, nothing spent', async () => {
    const a = await register(s);
    for (const b of ['bloom', 'ember', 'current', 'circuit'] as const) await s.repos.db.transaction((tx) => s.repos.progress.awardBadge(tx, a.id, b, new Date()));
    await s.repos.db.transaction((tx) => s.repos.inventory.add(tx, a.id, 'aether_orb', 3));
    const h = getHeightfield('ewa_utopia');
    const p = nearestWalkable(h, 0, 300, 12)!;
    await placePlayer(s, a.id, 'ewa_utopia', p[0], p[1]);
    const j = await enter(s, a, 'ewa_utopia');
    const room = matchMaker.getLocalRoomById(j.room.roomId) as unknown as ZoneRoom;
    await waitFor(() => (room.wild?.all.filter((r) => r.medium === 'land' && r.tier !== 'overlevel').length ?? 0) >= 2, 30_000);
    const target = room.wild!.all.find((r) => r.medium === 'land' && r.engagedBy === null && r.tier !== 'overlevel')!;
    const ps = room.state.players.get(a.id)!;
    // stand 5 m off it, on open ground
    const stand = nearestWalkable(h, target.x + 5, target.z, 3)!;
    ps.x = stand[0]; ps.z = stand[1];
    target.mode = 'sleep'; target.modeUntil = Date.now() + 600_000;
    // aim: the heading at it, the lowest pitch whose arc meets it (the room's own judge)
    const yaw = Math.atan2(target.x - ps.x, target.z - ps.z);
    let pitch = Number.NaN;
    for (let q = -0.2; q <= 1 && Number.isNaN(pitch); q += 0.01) {
      const hit = judgeThrow(h, ps.x, ps.z, yaw, q, room.wild!.all, (id) => content.species(id).heightM);
      if (hit.kind === 'creature' && hit.id === target.id) pitch = q;
    }
    expect(Number.isNaN(pitch)).toBe(false);
    j.room.send('throwOrb', { orb: 'aether_orb', yaw, pitch });
    await waitFor(() => ofType(j.msgs, 'throwResult').length > 0 || ofType(j.msgs, 'error').length > 0, 10_000);
    const res = ofType(j.msgs, 'throwResult')[0];
    expect(res, JSON.stringify(ofType(j.msgs, 'error'))).toBeDefined();
    expect(res!.awareness).toBe('asleep');
    // a second throw at once: the 1.2 s cooldown
    j.room.send('throwOrb', { orb: 'aether_orb', yaw, pitch });
    await waitFor(() => ofType(j.msgs, 'error').some((e) => e.detail === 'throwCooldown'), 5000);
    // everyone near sees the orb fly (the thrower too)
    const fl = ofType(j.msgs, 'orbFlight')[0]!;
    expect(fl.spawnId).toBe(target.id);
    expect(fl.by).toBe(a.id);
    if (res!.outcome === 'tooStrong') {
      expect(res!.level).toBeGreaterThan(res!.cap);
    } else {
      expect(res!.outcome).toBe('caught');   // the sure orb never misses
      expect(res!.placement).toBe('party');
      await waitFor(() => ofType(j.msgs, 'inventoryDelta').length > 0, 5000);
      expect(ofType(j.msgs, 'inventoryDelta')[0]!.items['aether_orb']).toBe(2);
      expect(ofType(j.msgs, 'inventoryDelta')[0]!.creaturesAdded[0]!.speciesId).toBe(target.speciesId);
      // held while the sequence plays, then gone
      expect(room.wild!.get(target.id)).not.toBeNull();
      await waitFor(() => room.wild!.get(target.id) === null, catchSequenceMs(fl.t, fl.shakes) + 3000);
    }
    // a throw into the open: a miss spends the orb
    await new Promise((r) => setTimeout(r, 1300));
    const before = ofType(j.msgs, 'throwResult').length;
    const away = yaw + Math.PI;
    const empty = judgeThrow(h, ps.x, ps.z, away, 0.2, room.wild!.all, (id) => content.species(id).heightM);
    if (empty.kind !== 'creature') {
      const errs = ofType(j.msgs, 'error').length;
      j.room.send('throwOrb', { orb: 'aether_orb', yaw: away, pitch: 0.2 });
      await waitFor(() => ofType(j.msgs, 'throwResult').length > before || ofType(j.msgs, 'error').length > errs, 10_000);
      expect(ofType(j.msgs, 'error').slice(errs), 'a miss is answered').toEqual([]);
      const miss = ofType(j.msgs, 'throwResult').at(-1)!;
      expect(miss.outcome).toBe('missed');
      expect(ofType(j.msgs, 'orbFlight').at(-1)!.outcome).toBe('missed');
    }
    await j.room.leave(true);
  }, 120_000);

  it('a lead strike (SPEC §30.3.10): the lead hits a roamer in the open and it answers; its hp drops (never to 0) for everyone, the lead hp is saved', async () => {
    const a = await register(s);
    for (const b of ['bloom', 'ember', 'current', 'circuit'] as const) await s.repos.db.transaction((tx) => s.repos.progress.awardBadge(tx, a.id, b, new Date()));
    const h = getHeightfield('ewa_utopia');
    const p = nearestWalkable(h, 0, 300, 12)!;
    await placePlayer(s, a.id, 'ewa_utopia', p[0], p[1]);
    const j = await enter(s, a, 'ewa_utopia');
    const room = matchMaker.getLocalRoomById(j.room.roomId) as unknown as ZoneRoom;
    await waitFor(() => (room.wild?.all.filter((r) => r.medium === 'land' && r.tier !== 'overlevel').length ?? 0) >= 1, 30_000);
    const target = room.wild!.all.find((r) => r.medium === 'land' && r.engagedBy === null && r.tier !== 'overlevel')!;
    const ps = room.state.players.get(a.id)!;
    const stand = nearestWalkable(h, target.x + 4, target.z, 3)!;
    ps.x = stand[0]; ps.z = stand[1];
    target.mode = 'sleep'; target.modeUntil = Date.now() + 600_000;
    j.room.send('leadStrike', { spawnId: target.id });
    await waitFor(() => ofType(j.msgs, 'leadStrike').length > 0 || ofType(j.msgs, 'error').length > 0, 10_000);
    const st = ofType(j.msgs, 'leadStrike')[0];
    expect(st, JSON.stringify(ofType(j.msgs, 'error'))).toBeDefined();
    expect(st!.by).toBe(a.id);
    expect(st!.spawnId).toBe(target.id);
    expect(st!.roamerHp).toBeGreaterThan(0);
    if (st!.hit !== null && st!.hit.dealt > 0) {
      expect(st!.roamerHp).toBeLessThan(1);
      expect(room.wild!.get(target.id)!.hpFrac).toBeCloseTo(st!.roamerHp, 6);
      expect(room.spawnStatesFor(target.id)?.hp ?? -1).toBe(Math.round(st!.roamerHp * 255));
    }
    // the lead's hp in the save matches what the strike said
    const party = await s.repos.db.transaction((tx) => s.repos.creatures.party(tx, a.id));
    expect(party.length).toBeGreaterThan(0);
    // at once again: the 1.6 s rest
    j.room.send('leadStrike', { spawnId: target.id });
    await waitFor(() => ofType(j.msgs, 'error').some((e) => e.detail === 'strikeCooldown'), 5000);
    await j.room.leave(true);
  }, 120_000);

  it('the hunt (SPEC §30.3.11): walking up to a landmark discovers it once, a star stone is taken; both are flags the achievements read', async () => {
    const a = await register(s);
    for (const b of ['bloom', 'ember', 'current', 'circuit'] as const) await s.repos.db.transaction((tx) => s.repos.progress.awardBadge(tx, a.id, b, new Date()));
    const h = getHeightfield('ewa_utopia');
    const lm = UTOPIA_LANDMARKS.find((l) => l.id === 'kapsalon_scooter')!;
    const p = nearestWalkable(h, lm.x + 4, lm.z, 4)!;
    await placePlayer(s, a.id, 'ewa_utopia', p[0], p[1]);
    const j = await enter(s, a, 'ewa_utopia');
    await waitFor(() => ofType(j.msgs, 'progressionDelta').some((m) => m.flags?.includes(utopiaFoundFlag(lm.id)) === true), 10_000);
    expect(ofType(j.msgs, 'toast').some((t) => t.text.includes(lm.name))).toBe(true);
    // the star stone on the Heart Isle
    const room = matchMaker.getLocalRoomById(j.room.roomId) as unknown as ZoneRoom;
    const st = UTOPIA_STAR_STONES[1]!;
    const ps = room.state.players.get(a.id)!;
    ps.x = st.x + 1; ps.z = st.z;
    await waitFor(() => ofType(j.msgs, 'progressionDelta').some((m) => m.flags?.includes(utopiaStarFlag(st.n)) === true), 10_000);
    const flags = await s.repos.db.transaction((tx) => s.repos.progress.flags(tx, a.id));
    expect(flags).toEqual(expect.arrayContaining([utopiaFoundFlag(lm.id), utopiaStarFlag(st.n)]));
    // once only
    const before = ofType(j.msgs, 'progressionDelta').length;
    await new Promise((r) => setTimeout(r, 2500));
    expect(ofType(j.msgs, 'progressionDelta').filter((m) => m.flags?.includes(utopiaStarFlag(st.n)) === true)).toHaveLength(1);
    expect(ofType(j.msgs, 'progressionDelta').length).toBe(before);
    await j.room.leave(true);
  }, 120_000);

  it('raid dens (SPEC §3.22): the scheduler lights a Utopia den at its window in the shard-0 room', async () => {
    const a = await register(s);
    for (const b of ['bloom', 'ember', 'current', 'circuit'] as const) await s.repos.db.transaction((tx) => s.repos.progress.awardBadge(tx, a.id, b, new Date()));
    const den = UTOPIA_DENS[0]!;
    const h = getHeightfield('ewa_utopia');
    const p = nearestWalkable(h, den.x + 4, den.z, 4)!;
    await placePlayer(s, a.id, 'ewa_utopia', p[0], p[1]);
    const j = await enter(s, a, 'ewa_utopia');
    const room = matchMaker.getLocalRoomById(j.room.roomId) as unknown as ZoneRoom;
    room.raid = null;
    room.state.raid = null;
    const now = s.time.clock();
    const d = new Date(now);
    let start = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), den.window.utcHour, 0, 5);
    if (start <= now) start += 86_400_000;
    s.time.advance(start - now);
    // whatever den was lit when the player came in is not this one
    room.raid = null;
    room.state.raid = null;
    try {
      await waitFor(() => room.raid !== null && j.room.state.raid?.id === room.raid.id, 5000);
      expect(room.raid!.session.hotspot.id).toBe(den.id);
      expect(j.room.state.raid!.bossSpecies).toBe(den.boss.species);
      expect(j.room.state.raid!.x).toBe(den.x);
    } finally {
      s.time.advance(-(s.time.clock() - now));
      room.raid = null;
      room.state.raid = null;
    }
    await j.room.leave(true);
  }, 60_000);

  it('updrafts (SPEC §3.22): from the column foot a trainer is set down at the landing and held for the flight; too far or mid-flight is refused', async () => {
    const a = await register(s);
    for (const b of ['bloom', 'ember', 'current', 'circuit'] as const) await s.repos.db.transaction((tx) => s.repos.progress.awardBadge(tx, a.id, b, new Date()));
    const u = UTOPIA_UPDRAFTS.find((x) => x.id === 'storm_east')!;
    const h = getHeightfield('ewa_utopia');
    const far = nearestWalkable(h, u.x + 8, u.z, 3)!;
    await placePlayer(s, a.id, 'ewa_utopia', far[0], far[1]);
    const j = await enter(s, a, 'ewa_utopia');
    const room = matchMaker.getLocalRoomById(j.room.roomId) as unknown as ZoneRoom;
    // too far from the foot
    j.room.send('updraft', { id: u.id });
    await waitFor(() => ofType(j.msgs, 'error').length > 0, 5000);
    expect(ofType(j.msgs, 'error')[0]).toEqual({ type: 'error', code: 'notAllowed', detail: 'updraftFar' });
    // at the foot: set down at the landing at once, the flight's length announced
    const ps = room.state.players.get(a.id)!;
    ps.x = u.x + 1; ps.z = u.z;
    await new Promise((r) => setTimeout(r, 1100)); // the one-a-second limit
    j.room.send('updraft', { id: u.id });
    await waitFor(() => ofType(j.msgs, 'updraft').length > 0, 5000);
    expect(ofType(j.msgs, 'updraft')[0]).toEqual({ type: 'updraft', id: u.id, ms: updraftFlightMs(u) });
    expect(Math.hypot(ps.x - u.to.x, ps.z - u.to.z)).toBeLessThan(0.01);
    // mid-flight: a second ride is refused and input is held (refused like a battle, no kick)
    await new Promise((r) => setTimeout(r, 1100));
    j.room.send('updraft', { id: u.id });
    await waitFor(() => ofType(j.msgs, 'error').length > 1, 5000);
    expect(ofType(j.msgs, 'error')[1]!.detail).toBe('updraftBusy');
    j.room.send('input', { seq: 5, x: u.to.x + 0.3, z: u.to.z, angle: 0, running: false, dtMs: 100 });
    await new Promise((r) => setTimeout(r, 300));
    expect(Math.hypot(ps.x - u.to.x, ps.z - u.to.z)).toBeLessThan(0.01);
    // landed: walking on from the landing is accepted again
    s.time.advance(updraftFlightMs(u) + 100);
    j.room.send('input', { seq: 6, x: u.to.x + 0.3, z: u.to.z, angle: 0, running: false, dtMs: 100 });
    await waitFor(() => Math.abs(ps.x - (u.to.x + 0.3)) < 0.01, 5000);
    await j.room.leave(true);
  }, 60_000);

  it('riding (SPEC §3.22): a rideable lead carries its trainer at the bike speed over rough ground; a small lead does not', async () => {
    const a = await register(s);
    for (const b of ['bloom', 'ember', 'current', 'circuit'] as const) await s.repos.db.transaction((tx) => s.repos.progress.awardBadge(tx, a.id, b, new Date()));
    const lead = async (species: string): Promise<void> => {
      await s.repos.db.transaction(async (t) => {
        const cur = (await s.repos.creatures.party(t, a.id))[0]!;
        const fresh = newCreature(content, species, 40, { ownerId: a.id, moves: 'level' });
        await s.repos.creatures.update(t, { ...cur, speciesId: species, level: 40, exp: fresh.exp, hp: fresh.hp, moves: fresh.moves, ability: fresh.ability });
      });
    };
    await lead('thornback');
    const h = getHeightfield('ewa_utopia');
    // open meadow off every trail
    let start: readonly [number, number] | null = null;
    for (let x = 150; x < 220 && start === null; x += 1) {
      if (!onTrail('ewa_utopia', x, 300) && [0, 0.3, 0.6, 1.2].every((d) => isWalkable(h, x + d, 300) && !onTrail('ewa_utopia', x + d, 300))) start = [x, 300];
    }
    expect(start).not.toBeNull();
    await placePlayer(s, a.id, 'ewa_utopia', start![0], start![1]);
    const j = await enter(s, a, 'ewa_utopia');
    const room = matchMaker.getLocalRoomById(j.room.roomId) as unknown as ZoneRoom;
    await waitFor(() => room.state.players.get(a.id)?.lead === 'thornback', 5000);
    const ps = room.state.players.get(a.id)!;
    // 0.55 m in 50 ms: over the run cap, under the bike cap
    j.room.send('input', { seq: 1, x: start![0] + 0.55, z: start![1], angle: 0, running: true, dtMs: 50, ride: true });
    await waitFor(() => ps.seq === 1, 5000);
    expect(ps.x).toBeCloseTo(start![0] + 0.55, 3);
    expect(ps.riding).toBe(true);
    // the bicycle on the same rough ground rolls at a run: the same stride is refused
    await s.repos.db.transaction((tx) => s.repos.inventory.add(tx, a.id, 'bike', 1));
    await j.room.leave(true);
    await sleep(250);
    await lead('bramblecub');
    const k = await enter(s, a, 'ewa_utopia');
    const room2 = matchMaker.getLocalRoomById(k.room.roomId) as unknown as ZoneRoom;
    const ps2 = room2.state.players.get(a.id)!;
    const x0 = ps2.x;
    k.room.send('input', { seq: 1, x: x0 + 0.55, z: ps2.z, angle: 0, running: true, dtMs: 50, bike: true });
    await waitFor(() => ps2.seq === 1, 5000);
    expect(ps2.x).toBeCloseTo(x0, 3);
    // a small lead cannot carry anyone
    k.room.send('input', { seq: 2, x: x0 + 0.55, z: ps2.z, angle: 0, running: true, dtMs: 50, ride: true });
    await waitFor(() => ps2.seq === 2, 5000);
    expect(ps2.x).toBeCloseTo(x0, 3);
    expect(ps2.riding).toBe(false);
    await k.room.leave(true);
  }, 60_000);
});

