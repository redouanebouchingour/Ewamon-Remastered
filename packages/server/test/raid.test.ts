/**
 * §50.4.5 raid.test.ts + §30.11 + §30.5.1 #14.
 * Pure `RaidSession`: two participants → a deterministic boss HP after round 1 given the seed (ascending playerId
 * order); phases 0 → 1 → 2 (hpPct < 0.3, atk +2 once) → 3 → 4; one `raidCatch` per participant with damage > 0.
 * In a room: `hpPct` is the only boss HP a client sees (RaidState), `raidEvents` carry digests, rewards ride
 * `battleEnd { battleId: raidId }`, a replayed catch is refused with one orb spent, and the hotspot scheduler opens
 * the raid through the presence election.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { matchMaker } from '@colyseus/core';
import { FACTION_POINTS, RAID_HOTSPOTS, getHeightfield, nearestWalkable, raidDoneFlag, raidMoney, seasonAt } from '@ewa/content';
import type { RaidHotspot } from '@ewa/content';
import { TRAINER_EXP, calcMaxHp, createRng, creatureOutsideGiant, digestBattleState } from '@ewa/core';
import type { Action, CreatureInstance } from '@ewa/core';
import { RaidState } from '@ewa/protocol';
import { newCreature } from '../src/game/creatures';
import { COMPANION_SEAT_HP, GIANT_SEAT_HP, RAID_AGAIN_MS, RAID_CATCH_WINDOW_MS, RAID_ENRAGE_HP, RAID_LINGER_MS, RAID_LOBBY_MS, RAID_MAX_PLAYERS, RaidSession, raidFeedHits } from '../src/rooms/raidSession';
import type { RaidPhase } from '../src/rooms/raidSession';
import type { ZoneRoom } from '../src/rooms/ZoneRoom';
import { api, content, enter, ofType, placePlayer, rawQuery, register, sleep, startServer, waitFor } from './helpers';
import type { Account, Joined, TestServer } from './helpers';

function party(id: string, species: string, level: number): CreatureInstance[] {
  return [{ ...newCreature(content, species, level, { ownerId: id }), id: `00000000-0000-4000-8000-${id.slice(-12).padStart(12, '0')}` }];
}

const WEAK_BOSS: RaidHotspot = { id: 'test_raid', zoneId: 'mire_route', x: 0, z: 0, boss: { species: 'mossling', level: 5, hpMultiplier: 200 }, minBadges: 0, window: { utcHour: 0, minutes: 1440 } };

function firstMove(s: RaidSession, pid: string): Action {
  const side = s.participants.get(pid)!.state.sides[0];
  if (side.mustSwitch) return { kind: 'switch', to: side.party.findIndex((b, i) => i !== side.active && b.creature.hp > 0) };
  return { kind: 'move', move: side.party[side.active]!.creature.moves.find((m) => m.pp > 0)!.id };
}

describe('RaidSession (pure)', () => {
  it('boss HP = floor(calcMaxHp × hpMultiplier); the RaidState view has hpPct and no absolute HP', () => {
    const s = new RaidSession(WEAK_BOSS, createRng('r'), content, 0);
    expect(s.bossBattler.maxHp).toBe(Math.floor(calcMaxHp(content.species('mossling').baseHp, 5) * 200));
    const v = s.toState(0);
    expect(v.hpPct).toBe(1);
    expect(Object.keys(v).sort()).toEqual(['bossLevel', 'bossSpecies', 'damageBoard', 'hpPct', 'id', 'phase', 'roundEndsInMs', 'seats', 'x', 'z']);
    const schemaKeys = Object.keys(new RaidState().toJSON());
    expect(schemaKeys.some((k) => /^(hp|maxHp|bossHp)$/i.test(k))).toBe(false);
  });

  it('two participants: the boss HP after round 1 is a function of the seed and the actions (ascending playerId order)', () => {
    const a = '00000000-0000-4000-8000-00000000000a';
    const b = '00000000-0000-4000-8000-00000000000b';
    const run = (seed: string, joinOrder: readonly string[]): { hp: number; order: readonly string[] } => {
      const s = new RaidSession(WEAK_BOSS, createRng(seed), content, 0);
      // participant seeds are forked in join order, so join order is part of the input — keep it fixed per run
      for (const pid of joinOrder) expect(s.join(pid, party(pid, pid === a ? 'bramblecub' : 'glimfin', 40), 0, 0)).toBe('ok');
      for (const pid of joinOrder) s.ready(pid);
      expect(s.tick(1)).toBe(true);
      expect(s.phase).toBe(1);
      for (const pid of joinOrder) expect(s.action(pid, 1, firstMove(s, pid))).toBeNull();
      const r = s.prepareRound();
      s.commitRound(r, 2);
      return { hp: s.bossBattler.creature.hp, order: r.order };
    };
    const x = run('seed-1', [a, b]);
    expect(run('seed-1', [a, b]).hp).toBe(x.hp);
    expect(x.order).toEqual([a, b]);
    expect(x.hp).toBeLessThan(new RaidSession(WEAK_BOSS, createRng('seed-1'), content, 0).bossBattler.maxHp);
    // b joining first still resolves a first (ascending id), only the forked seeds differ
    expect(run('seed-1', [b, a]).order).toEqual([a, b]);
  });

  it('phases 0 → 1 → 2 (hpPct < 0.3, atk +2 once, enrage event to everyone) → 3 → 4; one catch per participant with damage > 0', () => {
    const a = '00000000-0000-4000-8000-0000000000a1';
    const idle = '00000000-0000-4000-8000-0000000000a2';
    const s = new RaidSession(WEAK_BOSS, createRng('phases'), content, 0);
    s.join(a, party(a, 'bramblecub', 60), 0, 0);
    s.join(idle, party(idle, 'glimfin', 60), 0, 0);
    expect(s.join(a, party(a, 'bramblecub', 60), 0, 0)).toBe('already');
    expect(s.catchAttempt(a, 'spark_orb')).toBe('notParticipant'); // no damage yet
    const seen: RaidPhase[] = [s.phase];
    s.ready(a);
    s.ready(idle);
    s.tick(10);
    expect(s.join('late', [], 0, 10)).toBe('started');
    let now = 10;
    let enrageEvents = 0;
    for (let guard = 0; guard < 200 && s.phase !== 3 && s.phase !== 4; guard++) {
      now += 100;
      // `idle` never acts: the auto-action (first move with pp) fights for it at the deadline
      expect(s.action(a, s.round, firstMove(s, a))).toBeNull();
      expect(s.action(a, s.round, firstMove(s, a))).toBe('alreadySubmitted');
      expect(s.action(a, s.round + 1, firstMove(s, a))).toBe('wrongRound');
      now = s.deadlineAt;
      expect(s.roundDue(now)).toBe(true);
      const r = s.prepareRound();
      for (const pid of r.order) {
        const evs = r.events.get(pid) ?? [];
        enrageEvents += evs.filter((e) => e.t === 'abilityTrigger' && e.detail === 'enraged').length;
        const stage = evs.find((e) => e.t === 'statStage' && e.cause === 'ability' && e.source === null);
        if (stage !== undefined && stage.t === 'statStage') expect(stage).toMatchObject({ target: { side: 1, slot: 0 }, stat: 'atk', delta: 2 });
      }
      s.commitRound(r, now);
      if (seen.at(-1) !== s.phase) seen.push(s.phase);
      if (s.phase === 2) expect(s.hpPct).toBeLessThan(RAID_ENRAGE_HP);
    }
    expect(seen).toEqual([0, 1, 2, 3]);
    expect(enrageEvents).toBe(2); // once, delivered to both participants' round events
    expect(s.participants.get(a)!.damage).toBeGreaterThan(0);
    // #14: one attempt per participant; the orb must be known
    expect(s.catchAttempt(a, 'not_an_orb')).toBe('unknownOrb');
    expect([s.mayTry(a), s.mayTry('00000000-0000-4000-8000-00000000ffff')]).toEqual([true, false]);
    // Phase C1: the catch window's battle (battleResync) can catch until the attempt is spent
    expect(s.catchStateFor(a)).toMatchObject({ ended: null, sides: [{ canCatch: true, mustSwitch: false }, { party: [{ creature: { hp: 1 } }] }] });
    expect(s.catchStateFor('00000000-0000-4000-8000-00000000ffff')).toBeNull();
    expect(s.catchAttempt(a, 'spark_orb')).toBe('ok');
    expect(s.mayTry(a)).toBe(false);
    expect(s.catchStateFor(a)!.sides[0].canCatch).toBe(false);
    const roll = s.rollCatch(a, 'spark_orb');
    expect(roll.events.some((e) => e.t === 'catchThrow')).toBe(true);
    expect(roll.stateDigest).toMatch(/^[0-9a-f]{8}$/);
    expect(roll.creature.speciesId).toBe('mossling');
    expect(s.catchAttempt(a, 'spark_orb')).toBe('already');
    expect(s.catchAttempt('00000000-0000-4000-8000-00000000ffff', 'spark_orb')).toBe('notParticipant');
    s.tick(now + RAID_CATCH_WINDOW_MS);
    expect(s.phase).toBe(4);
  });

  it('everyone leaving before the boss falls ends the raid (phase 4, no catch window)', () => {
    const a = '00000000-0000-4000-8000-0000000000b1';
    const s = new RaidSession(WEAK_BOSS, createRng('leave'), content, 0);
    s.join(a, party(a, 'bramblecub', 10), 0, 0);
    s.ready(a);
    s.tick(1);
    s.leave(a, 2);
    expect(s.phase).toBe(4);
    expect(s.catchAttempt(a, 'spark_orb')).toBe('notParticipant');
  });

  it('minBadges gates join; 4 participants at most (giant raids); an unfit party is refused', () => {
    const s = new RaidSession({ ...WEAK_BOSS, minBadges: 2 }, createRng('g'), content, 0);
    expect(s.join('p', party('000000000001', 'bramblecub', 10), 1, 0)).toBe('badges');
    const t = new RaidSession(WEAK_BOSS, createRng('g'), content, 0);
    expect(RAID_MAX_PLAYERS).toBe(4);
    for (let i = 0; i < 4; i++) expect(t.join(`p${i}`, party(`00000000000${i}`, 'bramblecub', 10), 0, 0)).toBe('ok');
    expect(t.join('p9', party('000000000009', 'bramblecub', 10), 0, 0)).toBe('full');
    const fainted = party('000000000010', 'bramblecub', 10).map((c) => ({ ...c, hp: 0 }));
    expect(new RaidSession(WEAK_BOSS, createRng('g'), content, 0).join('z', fainted, 0, 0)).toBe('noParty');
  });
});

describe('crew raids (pure)', () => {
  it('lobbyFromFirstJoin: a raid opened long before anyone came waits for the crew; the timer runs from the first join', () => {
    const a = '00000000-0000-4000-8000-00000000000a';
    const b = '00000000-0000-4000-8000-00000000000b';
    const late = RAID_LOBBY_MS * 3;
    // a plain lobby: the timer ran out before anyone came, so the first ready starts alone and drops the other
    const plain = new RaidSession(WEAK_BOSS, createRng('c'), content, 0, undefined, undefined, { lateJoin: true });
    plain.join(a, party(a, 'bramblecub', 40), 0, late);
    plain.join(b, party(b, 'glimfin', 40), 0, late);
    plain.ready(a);
    expect(plain.tick(late + 1, [a, b])).toBe(true);
    expect([...plain.participants.keys()]).toEqual([a]);
    // a crew lobby: the same ready waits for the crewmate until the timer has run from the first join
    const crew = new RaidSession(WEAK_BOSS, createRng('c'), content, 0, undefined, undefined, { lateJoin: true, lobbyFromFirstJoin: true });
    crew.join(a, party(a, 'bramblecub', 40), 0, late);
    crew.join(b, party(b, 'glimfin', 40), 0, late + 1000);
    crew.ready(a);
    expect(crew.tick(late + 2000, [a, b])).toBe(false);
    expect(crew.toState(late + 2000).roundEndsInMs).toBe(Math.min(0xffff, RAID_LOBBY_MS - 2000));
    crew.ready(b);
    expect(crew.tick(late + 3000, [a, b])).toBe(true);
    expect([...crew.participants.keys()].sort()).toEqual([a, b]);
    // and the timer still starts it with one ready once it has run from the first join
    const slow = new RaidSession(WEAK_BOSS, createRng('c'), content, 0, undefined, undefined, { lateJoin: true, lobbyFromFirstJoin: true });
    slow.join(a, party(a, 'bramblecub', 40), 0, late);
    slow.join(b, party(b, 'glimfin', 40), 0, late);
    slow.ready(a);
    expect(slow.tick(late + RAID_LOBBY_MS - 1, [a, b])).toBe(false);
    expect(slow.tick(late + RAID_LOBBY_MS, [a, b])).toBe(true);
  });
});

describe('giant raids (pure)', () => {
  const ids = ['00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-0000000000c2', '00000000-0000-4000-8000-0000000000c3'];
  const start = (n: number, scaled: boolean): RaidSession => {
    const s = new RaidSession(WEAK_BOSS, createRng('seats'), content, 0, 'none', undefined, scaled ? { seatScaledHp: true } : {});
    for (const pid of ids.slice(0, n)) {
      s.join(pid, party(pid, 'bramblecub', 50), 0, 0);
      s.ready(pid);
    }
    s.tick(1);
    return s;
  };

  it('seatScaledHp: the boss bar at the fight start follows the fighters present (GIANT_SEAT_HP), full', () => {
    const base = calcMaxHp(content.species('mossling').baseHp, 5) * 200;
    for (const n of [1, 2, 3]) {
      const s = start(n, true);
      expect(s.bossBattler.maxHp).toBe(Math.floor(base * GIANT_SEAT_HP[n - 1]!));
      expect(s.bossBattler.creature.hp).toBe(s.bossBattler.maxHp);
    }
    // without the option (the Dreamrift's Deep) the bar stays the hotspot's own
    expect(start(1, false).bossBattler.maxHp).toBe(Math.floor(base));
  });

  it('the view carries every fighter\'s seat: species, hp share, giant, out', () => {
    const s = start(2, true);
    const v = s.toState(2);
    expect(Object.keys(v.seats).sort()).toEqual(ids.slice(0, 2));
    expect(v.seats[ids[0]!]).toEqual({ species: 'bramblecub', form: '', shiny: false, hpPct: 1, giant: false, fainted: false });
  });

  it('Gigantify in a raid round: the seat reads giant, raidFeedHits says who grew, the creature row keeps its own hp', () => {
    const s = start(2, true);
    const [a, b] = [ids[0]!, ids[1]!];
    const move = firstMove(s, a) as Extract<Action, { kind: 'move' }>;
    expect(s.action(a, 1, { ...move, gigantify: true })).toBeNull();
    expect(s.action(b, 1, firstMove(s, b))).toBeNull();
    const r = s.prepareRound();
    const hits = raidFeedHits(r);
    expect(hits.map((h) => h.playerId)).toEqual([a, b]);
    expect(hits[0]).toMatchObject({ playerId: a, move: move.move, grew: true, giant: true });
    expect(hits[0]!.damage).toBe(r.damage.get(a));
    expect(hits[1]).toMatchObject({ playerId: b, grew: false, giant: false });
    s.commitRound(r, 3);
    const me = s.participants.get(a)!.state.sides[0].party[0]!;
    expect(me.volatile.giant).toBeDefined();
    expect(creatureOutsideGiant(me).hp).toBeLessThanOrEqual(calcMaxHp(content.species('bramblecub').baseHp, 50));
    expect(s.toState(3).seats[a]!.giant).toBe(true);
    // once per raid
    expect(s.action(a, 2, { ...(firstMove(s, a) as Extract<Action, { kind: 'move' }>), gigantify: true })).toBe('cannotGigantify');
  });
});

describe('companions (2026-12-24)', () => {
  const BOSS: RaidHotspot = { ...WEAK_BOSS, boss: { species: 'thornback', level: 30, hpMultiplier: 12 } };
  const mk = (): RaidSession => new RaidSession(BOSS, createRng('companions'), content, 0, 'none', 'x', { seatScaledHp: true, lobbyFromFirstJoin: true });
  const comp = (id: string, ownerId: string | null = null) => ({ id, name: id, ownerId, party: party('c0', 'embrock', 30) });

  it('fill free seats, make room for a trainer, leave with the last one, and step back for their own owner', () => {
    const s = mk();
    expect(s.addCompanion(comp('npc:a'), 0)).toBe(false); // nobody to stand beside
    s.join('p1', party('1', 'embrock', 30), 8, 0);
    for (const c of [comp('ghost:kim', 'p3'), comp('npc:a'), comp('npc:b')]) expect(s.addCompanion(c, 0)).toBe(true);
    expect(s.addCompanion(comp('npc:c'), 0)).toBe(false);
    s.join('p2', party('2', 'embrock', 30), 8, 0);
    expect([...s.participants.keys()]).toEqual(['p1', 'ghost:kim', 'npc:a', 'p2']);
    s.join('p3', party('3', 'embrock', 30), 8, 0);
    expect([...s.participants.keys()]).toEqual(['p1', 'npc:a', 'p2', 'p3']);
    for (const p of ['p1', 'p2', 'p3']) s.leave(p);
    expect(s.participants.size).toBe(0);
  });

  it('add a little to the bar, wait for nobody, act by themselves and grow giant once', () => {
    const s = mk();
    s.join('p1', party('1', 'embrock', 60), 8, 0);
    s.addCompanion(comp('npc:a'), 0);
    s.addCompanion(comp('npc:b'), 0);
    s.ready('p1');
    expect(s.tick(1)).toBe(true);
    const whole = calcMaxHp(content.species('thornback').baseHp, 30) * 12;
    expect(s.bossBattler.maxHp).toBe(Math.floor(whole * (GIANT_SEAT_HP[0]! + 2 * COMPANION_SEAT_HP)));
    let grew = 0;
    for (let i = 0; i < 5 && s.phase < 3; i++) {
      expect(s.allActed()).toBe(false);
      expect(s.action('p1', s.round, firstMove(s, 'p1'))).toBeNull();
      expect(s.allActed()).toBe(true);
      const r = s.prepareRound();
      grew += raidFeedHits(r).filter((h) => h.grew && h.playerId !== 'p1').length;
      s.commitRound(r, i + 2);
    }
    expect(grew).toBe(2);
    expect(s.companions().every((c) => c.damage > 0)).toBe(true);
  });

  it('do not fight on alone: the raid is over when the last trainer is down', () => {
    const s = mk();
    s.join('p1', party('1', 'mossling', 2), 8, 0);
    s.addCompanion(comp('npc:a'), 0);
    s.ready('p1');
    s.tick(1);
    for (let i = 0; i < 10 && s.phase < 4; i++) {
      s.action('p1', s.round, firstMove(s, 'p1'));
      s.commitRound(s.prepareRound(), i + 2);
    }
    expect(s.phase).toBe(4);
    expect(s.participants.get('npc:a')!.spectator).toBe(false);
  });

  it('a giant on a route never heals itself, and the one that is caught still knows how', () => {
    const s = mk();
    expect(s.bossBattler.creature.moves.map((m) => m.id)).not.toContain('Synthesis');
    s.join('p1', party('1', 'embrock', 30), 8, 0);
    expect(s.rollCatch('p1', 'spark_orb').creature.moves.map((m) => m.id)).toContain('Synthesis');
  });
});

// ─── in a room ─────────────────────────────────────────────────────────────────

let s: TestServer;
beforeAll(async () => {
  s = await startServer();
}, 120_000);
afterAll(async () => {
  await s?.stop();
}, 60_000);

async function inRoute(x: number, z: number): Promise<{ acc: Account; j: Joined }> {
  const acc = await register(s);
  const p = nearestWalkable(getHeightfield('mire_route'), x, z, 12)!;
  await placePlayer(s, acc.id, 'mire_route', p[0], p[1]);
  return { acc, j: await enter(s, acc, 'mire_route') };
}

function roomOf(j: Joined): ZoneRoom {
  return matchMaker.getLocalRoomById(j.room.roomId) as unknown as ZoneRoom;
}

describe('raids in the room (§30.4.7)', () => {
  it('join within 8 m, ready, rounds with digests, hpPct only, rewards on defeat, one catch (#14: a replay spends nothing)', async () => {
    const a = await inRoute(0, 0);
    const b = await inRoute(1, 0);
    // Majin vs Tenjin seasons: a rewarded clear earns the trainer's side its points (a sided with the Tenjin)
    const season = seasonAt(s.time.clock()).number;
    await s.repos.db.transaction((tx) => s.repos.factions.join(tx, season, a.acc.id, 'tenjin', new Date(s.time.clock())));
    const room = roomOf(a.j);
    const pa = a.j.room.state.players.get(a.acc.id)!;
    const hotspot: RaidHotspot = { id: 'test_room_raid', zoneId: 'mire_route', x: pa.x, z: pa.z, boss: { species: 'mossling', level: 3, hpMultiplier: 1 }, minBadges: 0, window: { utcHour: 0, minutes: 1440 } };
    const runner = room.openRaid(hotspot, s.time.clock());
    await waitFor(() => a.j.room.state.raid?.id === runner.id && b.j.room.state.raid?.id === runner.id, 3000);
    const view = a.j.room.state.raid!;
    expect(view.hpPct).toBe(1);
    expect(view.phase).toBe(0);
    expect(Object.keys(view.toJSON()).some((k) => /^(hp|maxHp)$/.test(k))).toBe(false);
    // an unknown raid id leaks nothing; joining from far away is refused
    a.j.room.send('raidJoin', { raidId: '00000000-0000-4000-8000-000000000000' });
    await waitFor(() => ofType(a.j.msgs, 'error').some((e) => e.code === 'notFound'), 3000);
    const far = await inRoute(60, 60);
    far.j.room.send('raidJoin', { raidId: runner.id });
    await waitFor(() => ofType(far.j.msgs, 'error').some((e) => e.detail === 'tooFar'), 3000);
    await s.repos.db.transaction(async (tx) => {
      await s.repos.inventory.add(tx, a.acc.id, 'spark_orb', 0);
    });
    for (const p of [a, b]) p.j.room.send('raidJoin', { raidId: runner.id });
    await waitFor(() => runner.session.trainers().length === 2, 3000);
    // two free seats: the two trainers who live on Mire Route step up
    await waitFor(() => a.j.room.state.raid!.damageBoard.size === 4, 3000);
    expect(runner.session.companions().map((c) => c.playerId).sort()).toEqual(['npc:mire_route.bug_catcher', 'npc:mire_route.forager_pim']);
    await sleep(300);
    await sleep(1100); // every raid* message shares the 4 / s window (§30.6.4 `raid`)
    for (const p of [a, b]) p.j.room.send('raidReady', { raidId: runner.id });
    await waitFor(() => a.j.room.state.raid!.phase === 1, 5000);
    // Phase C1: the fight start seeds each client's battle view — battleResync { battleId: raidId } with its private battle
    for (const p of [a, b]) {
      await waitFor(() => ofType(p.j.msgs, 'battleResync').some((m) => m.battleId === runner.id), 3000);
      const r = ofType(p.j.msgs, 'battleResync').find((m) => m.battleId === runner.id)!;
      expect(r.state.format).toBe('raid');
      expect(r.state.turn).toBe(0);
      expect(r.state.sides[0].trainerId).toBe(p.acc.id);
      expect(r.state.sides[0].canCatch).toBe(false);
      expect(r.state.sides[1].party[0]!.creature.speciesId).toBe('mossling');
      expect(r.state.sides[1].party[0]!.creature.hp).toBe(runner.session.bossBattler.maxHp);
      expect(r.stateDigest).toBe(digestBattleState(r.state));
      expect(r.stateDigest).toBe(digestBattleState(runner.session.viewFor(p.acc.id)!));
    }
    expect(ofType(far.j.msgs, 'battleResync')).toHaveLength(0);
    await sleep(1100);
    expect(a.j.room.state.players.get(a.acc.id)!.inBattle).toBe(true);
    // fight: each round both send their first move; raidEvents carry each participant's private digest
    const before = (await api(s, 'GET', '/me', a.acc.access)).body;
    for (let guard = 0; guard < 40 && a.j.room.state.raid!.phase < 3; guard++) {
      const round = runner.session.round;
      for (const p of [a, b]) {
        const part = runner.session.participants.get(p.acc.id);
        if (part === undefined || part.spectator) continue;
        p.j.room.send('raidAction', { raidId: runner.id, round, action: firstMove(runner.session, p.acc.id) });
      }
      await waitFor(() => runner.session.round > round || runner.session.phase >= 3, 5000).catch(() => {
        throw new Error(`round ${round} stalled: a=${JSON.stringify(ofType(a.j.msgs, 'error'))} b=${JSON.stringify(ofType(b.j.msgs, 'error'))} phase=${runner.session.phase}`);
      });
      await sleep(260); // raid messages: 4 / s
    }
    await waitFor(() => a.j.room.state.raid!.phase === 3, 5000);
    expect(a.j.room.state.raid!.hpPct).toBe(0);
    const evs = ofType(a.j.msgs, 'raidEvents');
    expect(evs.length).toBeGreaterThan(0);
    for (const e of evs) expect(e.stateDigest).toMatch(/^[0-9a-f]{8}$/);
    expect(evs.at(-1)!.stateDigest).toBe(digestBattleState(runner.session.participants.get(a.acc.id)!.state));
    // giant raids: every participant hears every fighter's turn (raidFeed), and the seats carry both creatures
    const feed = ofType(a.j.msgs, 'raidFeed');
    expect(feed.length).toBeGreaterThan(0);
    expect(feed.flatMap((f) => f.hits.map((h) => h.playerId))).toContain(a.acc.id < b.acc.id ? a.acc.id : b.acc.id);
    expect(ofType(b.j.msgs, 'raidFeed').length).toBe(feed.length);
    expect([...a.j.room.state.raid!.seats.keys()]).toEqual(expect.arrayContaining([a.acc.id, b.acc.id]));
    expect(a.j.room.state.raid!.seats.get('npc:mire_route.forager_pim')!.name).toBe('Forager Pim');
    expect(a.j.room.state.raid!.seats.get(b.acc.id)!.name).toBe(b.j.room.state.players.get(b.acc.id)!.name);
    expect(ofType(far.j.msgs, 'raidFeed')).toHaveLength(0);
    // rewards: battleEnd with battleId = raidId to every participant with damage > 0; money + raidClear exp persisted
    const damaged = [a, b].filter((p) => runner.session.earns(runner.session.participants.get(p.acc.id)!.damage));
    const pay = raidMoney(3, damaged.length);
    expect(damaged.length).toBeGreaterThan(0);
    for (const p of damaged) {
      await waitFor(() => ofType(p.j.msgs, 'battleEnd').some((m) => m.battleId === runner.id), 3000);
      expect(ofType(p.j.msgs, 'battleEnd').find((m) => m.battleId === runner.id)!.rewards).toMatchObject({ money: pay, trainerExp: TRAINER_EXP.raidClear });
      expect((await api(s, 'GET', '/me', p.acc.access)).body.flags).toContain(raidDoneFlag('test_room_raid', new Date(s.time.clock()).toISOString().slice(0, 10)));
      // Phase D5: the rewarded clear is the `raidClear` event — ach_raid_1 done, ach_raid_10 at 1
      const ach = await rawQuery(s.db, "select quest_id, count, done from quest_progress where player_id = $1 and quest_id in ('ach_raid_1', 'ach_raid_10') order by quest_id", [p.acc.id]);
      expect(ach.map((r) => [r['quest_id'], r['count'], r['done']])).toEqual([['ach_raid_1', 1, true], ['ach_raid_10', 1, false]]);
    }
    const sided = await s.repos.db.transaction((tx) => s.repos.factions.of(tx, season, a.acc.id));
    expect(sided).toEqual({ side: 'tenjin', points: damaged.includes(a) ? FACTION_POINTS.raidClear : 0 });
    expect(await s.repos.db.transaction((tx) => s.repos.factions.of(tx, season, b.acc.id))).toBeNull();
    expect(a.j.room.state.players.get(a.acc.id)!.inBattle).toBe(false);
    // Phase C1: the catch window opens with a second battleResync to every participant (before the round's battleEnd):
    // the §2.15 pre-state — not ended, boss at 1 HP, canCatch only with damage dealt
    for (const p of [a, b]) {
      await waitFor(() => ofType(p.j.msgs, 'battleResync').filter((m) => m.battleId === runner.id).length === 2, 3000);
      const r = ofType(p.j.msgs, 'battleResync').filter((m) => m.battleId === runner.id)[1]!;
      expect(r.state.ended).toBeNull();
      expect(r.state.sides[0].mustSwitch).toBe(false);
      expect(r.state.sides[1].party[0]!.creature.hp).toBe(1);
      expect(r.state.sides[0].canCatch).toBe(runner.session.earns(runner.session.participants.get(p.acc.id)!.damage));
      expect(r.stateDigest).toBe(digestBattleState(r.state));
      const end = p.j.msgs.findIndex((m) => m.type === 'battleEnd' && m.battleId === runner.id);
      if (end >= 0) expect(p.j.msgs.indexOf(r)).toBeLessThan(end);
    }
    // the catch window: one attempt per participant; the replay is refused and spends no second orb (#14)
    const catcher = damaged[0]!;
    const orbs0 = (await api(s, 'GET', '/me', catcher.acc.access)).body.inventory.spark_orb as number;
    catcher.j.room.send('raidCatch', { raidId: runner.id, orb: 'spark_orb' });
    await waitFor(() => ofType(catcher.j.msgs, 'raidEvents').some((e) => e.events.some((x) => x.t === 'catchThrow')), 3000);
    await sleep(300);
    catcher.j.room.send('raidCatch', { raidId: runner.id, orb: 'spark_orb' });
    await waitFor(() => ofType(catcher.j.msgs, 'error').some((e) => e.detail === 'already'), 3000);
    await sleep(200);
    const meAfter = (await api(s, 'GET', '/me', catcher.acc.access)).body;
    expect(meAfter.inventory.spark_orb ?? 0).toBe(orbs0 - 1);
    if (catcher === a) expect(meAfter.money).toBe(before.money + pay);
    // once a day: the same trainer clears it again, and helps for nothing (no money, no quest count, no catch try)
    const again = room.openRaid(hotspot, s.time.clock());
    await sleep(1100);
    catcher.j.room.send('raidJoin', { raidId: again.id });
    await waitFor(() => again.session.trainers().length === 1, 3000);
    expect(again.helpsOnly(catcher.acc.id)).toBe(true);
    catcher.j.room.send('raidReady', { raidId: again.id });
    await waitFor(() => again.session.phase >= 1, 5000);
    for (let guard = 0; guard < 20 && again.session.phase < 3; guard++) {
      const round = again.session.round;
      catcher.j.room.send('raidAction', { raidId: again.id, round, action: firstMove(again.session, catcher.acc.id) });
      await waitFor(() => again.session.round > round || again.session.phase >= 3, 5000);
      await sleep(260);
    }
    expect(again.session.phase).toBe(3);
    await sleep(300);
    for (const m of ofType(catcher.j.msgs, 'battleEnd').filter((e) => e.battleId === again.id)) expect(m.rewards).toMatchObject({ money: 0, trainerExp: 0 });
    expect((await api(s, 'GET', '/me', catcher.acc.access)).body.money).toBe(meAfter.money);
    catcher.j.room.send('raidCatch', { raidId: again.id, orb: 'spark_orb' });
    await waitFor(() => ofType(catcher.j.msgs, 'error').some((e) => e.detail === 'cannotCatch'), 3000);
    for (const p of [a, b, far]) await p.j.room.leave(true);
  }, 120_000);

  it('the scheduler opens the hotspot raid at the window start, and another while the window lasts', async () => {
    const hotspot = RAID_HOTSPOTS.find((h) => h.zoneId === 'mire_route')!;
    const p = await inRoute(0, 0);
    const room = roomOf(p.j);
    room.raid = null;
    room.state.raid = null;
    // jump the server clock to the next window start + 5 s
    const now = s.time.clock();
    const d = new Date(now);
    let start = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), hotspot.window.utcHour, 0, 5);
    if (start <= now) start += 86_400_000;
    s.time.advance(start - now);
    try {
      await waitFor(() => room.raid !== null && p.j.room.state.raid?.id === room.raid.id, 5000);
      expect(room.raid!.session.hotspot.id).toBe(hotspot.id);
      expect(p.j.room.state.raid!.bossSpecies).toBe(hotspot.boss.species);
      // one that is over makes room for the next: whoever comes ten minutes later finds a raid too
      const first = room.raid!.id;
      room.raid!.session.end(s.time.clock());
      s.time.advance(RAID_LINGER_MS + 1000);
      await waitFor(() => room.raid === null, 5000);
      s.time.advance(RAID_AGAIN_MS + 1000);
      await waitFor(() => room.raid !== null && p.j.room.state.raid?.id === room.raid.id, 5000);
      expect(room.raid!.id).not.toBe(first);
      // leaving the window with nobody fighting closes the raid
      s.time.advance(hotspot.window.minutes * 60_000);
      await waitFor(() => p.j.room.state.raid?.phase === 4, 5000);
    } finally {
      s.time.advance(-(s.time.clock() - now));
      room.raid = null;
      room.state.raid = null;
    }
    await p.j.room.leave(true);
  }, 60_000);
});
