/**
 * Trainer pairs (content `TRAINER_PAIRS`, HANDOFF open item 6): two trainers of one zone fight one doubles battle
 * together. The faced trainer's team comes first and its lead takes position 0, the partner's lead position 1; one win
 * beats both (both flags, both rewards, a `defeatTrainer` for each). One usable creature → the faced trainer alone in
 * singles. The room decides who joins: a first fight while the mate is unbeaten, a rematch only while both are due.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { TRAINER_PAIRS, foosballTrainers, getHeightfield, nearestWalkable, trainerPairOf, trainerPartnerId, zone } from '@ewa/content';
import type { TrainerDef } from '@ewa/content';
import { chooseNpcDoubles, createBattle, createRng, digestBattleState, resolveTurn } from '@ewa/core';
import type { CreateBattleOpts, RngState, SideChoice } from '@ewa/core';
import type { AnyDb, Db, Repos } from '@ewa/persist';
import type { ServerMessage } from '@ewa/protocol';
import { newCreature } from '../src/game/creatures';
import { silentLogger } from '../src/log';
import { createRoomMetrics } from '../src/metrics';
import { BattleCoordinator } from '../src/rooms/battleSession';
import type { BattleHost } from '../src/rooms/battleSession';
import { pairPartner } from '../src/rooms/interactables';
import { content, enter, ofType, openRepos, placePlayer, register, startServer, uniqueName, waitFor } from './helpers';
import type { TestServer } from './helpers';

const ZONE = 'mire_route' as const;
const klaas = (): TrainerDef => foosballTrainers(ZONE).find((t) => t.id === 'mire_route.foosball_klaas')!;
const mogu = (): TrainerDef => foosballTrainers(ZONE).find((t) => t.id === 'mire_route.foosball_mogu')!;
const STRONG = [
  { species: 'thornback', level: 45 },
  { species: 'caldermole', level: 45 },
  { species: 'bogmaw', level: 45 },
];

describe('trainer pairs: content', () => {
  it('the foosball forwards are a pair, both ways; an unpaired trainer has no partner', () => {
    expect(TRAINER_PAIRS.length).toBeGreaterThan(0);
    expect(trainerPartnerId('mire_route.foosball_klaas')).toBe('mire_route.foosball_mogu');
    expect(trainerPartnerId('mire_route.foosball_mogu')).toBe('mire_route.foosball_klaas');
    expect(trainerPartnerId('mire_route.foosball_mercedes')).toBeNull();
    expect(trainerPairOf('mire_route.foosball_klaas')?.zoneId).toBe(ZONE);
    expect(pairPartner(zone(ZONE), 'mire_route.foosball_klaas')?.id).toBe('mire_route.foosball_mogu');
    // the pair stays a layer beside the ZoneDef: neither member is in zone.trainers
    expect(zone(ZONE).trainers.some((t) => t.id === 'mire_route.foosball_klaas')).toBe(false);
  });
});

describe('trainer pairs: coordinator', () => {
  let db: AnyDb;
  let repos: Repos & { readonly db: Db };
  const now = 1_900_000_000_000;
  beforeAll(async () => {
    ({ db, repos } = await openRepos());
  }, 120_000);
  afterAll(async () => {
    await db?.close();
  });

  interface Recorder extends BattleHost {
    readonly msgs: Map<string, ServerMessage[]>;
  }
  const recorder = (): Recorder => {
    const msgs = new Map<string, ServerMessage[]>();
    return { msgs, send: (pid, m) => void (msgs.get(pid) ?? msgs.set(pid, []).get(pid)!).push(m), onStart: () => undefined, onEnd: () => undefined, onProgress: () => undefined };
  };
  const coordinator = (host: Recorder): BattleCoordinator =>
    new BattleCoordinator(createRng('pairs'), { repos, content, clock: () => now, log: silentLogger(), zone: zone(ZONE), host, metrics: createRoomMetrics('r', ZONE, 0) });
  const mkPlayer = async (party: { species: string; level: number; hp?: number }[]): Promise<string> =>
    repos.db.transaction(async (tx) => {
      const name = uniqueName('tp');
      const { id } = await repos.players.create(tx, { username: name, email: `${name}@tp.test`, passwordHash: 'x' }, new Date(now));
      for (let i = 0; i < party.length; i++) {
        const c = newCreature(content, party[i]!.species, party[i]!.level, { ownerId: id });
        await repos.creatures.insert(tx, party[i]!.hp === undefined ? c : { ...c, hp: party[i]!.hp! }, { kind: 'party', index: i });
      }
      return id;
    });
  const settle = async (c: BattleCoordinator, id: string): Promise<void> => {
    for (let i = 0; i < 200 && c.get(id)?.resolving; i++) await new Promise((r) => setTimeout(r, 5));
  };

  it('both teams on one side, leads on positions 0 and 1; one win beats both, pays both, replays from history', async () => {
    const host = recorder();
    const c = coordinator(host);
    const pid = await mkPlayer(STRONG);
    const a = klaas();
    const b = mogu();
    const res = await c.startNpc({ playerId: pid, sessionId: 's' }, { kind: 'trainer', trainer: a, rematch: false, partner: b }, null, { x: 0, z: 0 });
    if (!res.ok) throw new Error(res.detail);
    const s = res.session;
    expect(s.state.slots).toBe(2);
    expect(s.npc).toEqual({ trainerId: a.id, reward: a.reward + b.reward, leagueId: null, partnerId: b.id });
    const foes = s.state.sides[1];
    expect(foes.party.map((x) => x.creature.id)).toEqual([...a.team.map((_, i) => `npc:${a.id}:${i}`), ...b.team.map((_, i) => `npc:${b.id}:${i}`)]);
    expect(foes.actives).toEqual([0, a.team.length]);
    expect(foes.party[foes.actives![1]]!.creature.speciesId).toBe(b.team[0]!.species);
    const rng = createRng('pairs-player');
    for (let guard = 0; guard < 80 && c.get(s.id) !== null; guard++) {
      const cur = c.get(s.id)!;
      const pair = chooseNpcDoubles(cur.state, 0, content, rng);
      for (const p of [0, 1] as const) if (pair[p] !== null) expect(c.action(pid, cur.id, cur.state.turn + 1, pair[p]!, p)).toBeNull();
      await settle(c, cur.id);
    }
    const end = (host.msgs.get(pid) ?? []).find((m): m is Extract<ServerMessage, { type: 'battleEnd' }> => m.type === 'battleEnd')!;
    expect(end).toMatchObject({ outcome: { winner: 0 }, rewards: { money: a.reward + b.reward } });
    const flags = await repos.db.transaction((tx) => repos.progress.flags(tx, pid));
    expect(flags).toEqual(expect.arrayContaining([`trainer:${a.id}:beaten`, `trainer:${b.id}:beaten`]));
    const row = (await repos.db.transaction((tx) => repos.history.battleById(tx, pid, s.id)))!;
    const opts: CreateBattleOpts = {
      id: row.battleId,
      format: row.format,
      zoneId: row.start!.zoneId,
      terrain: row.start!.terrain as CreateBattleOpts['terrain'],
      seed: row.seed as RngState,
      sides: row.start!.sides as CreateBattleOpts['sides'],
      slots: 2,
    };
    let replay = createBattle(opts, content).state;
    for (const acts of row.actions) replay = resolveTurn(replay, acts as [SideChoice, SideChoice], content).state;
    expect(digestBattleState(replay)).toBe(row.finalDigest);
  }, 60_000);

  it('one usable creature: the faced trainer fights alone in singles, the partner is not beaten', async () => {
    const host = recorder();
    const c = coordinator(host);
    const pid = await mkPlayer([{ species: 'thornback', level: 45 }, { species: 'bogmaw', level: 45, hp: 0 }]);
    const res = await c.startNpc({ playerId: pid, sessionId: 's' }, { kind: 'trainer', trainer: klaas(), rematch: false, partner: mogu() }, null, { x: 0, z: 0 });
    if (!res.ok) throw new Error(res.detail);
    expect(res.session.state.slots).toBeUndefined();
    expect(res.session.state.sides[1].party).toHaveLength(klaas().team.length);
    expect(res.session.npc).toEqual({ trainerId: klaas().id, reward: klaas().reward, leagueId: null });
  });

  it('a rematch pair pays half of each reward', async () => {
    const host = recorder();
    const c = coordinator(host);
    const pid = await mkPlayer(STRONG);
    const res = await c.startNpc({ playerId: pid, sessionId: 's' }, { kind: 'trainer', trainer: mogu(), rematch: true, partner: klaas() }, null, { x: 0, z: 0 });
    if (!res.ok) throw new Error(res.detail);
    expect(res.session.npc?.reward).toBe(Math.floor(mogu().reward / 2) + Math.floor(klaas().reward / 2));
    expect(res.session.state.sides[1].party[0]!.creature.id).toBe(`npc:${mogu().id}:0`);
  });
});

describe('trainer pairs: room', () => {
  let srv: TestServer;
  beforeAll(async () => {
    srv = await startServer();
  }, 120_000);
  afterAll(async () => {
    await srv?.stop();
  }, 60_000);

  const join = async (beaten: readonly string[]): Promise<Awaited<ReturnType<typeof enter>>> => {
    const t = klaas();
    const acc = await register(srv);
    await srv.repos.db.transaction(async (tx) => {
      for (const [i, m] of STRONG.entries()) {
        if (i === 0) continue;
        await srv.repos.creatures.insert(tx, newCreature(content, m.species, m.level, { ownerId: acc.id }), { kind: 'party', index: i });
      }
      if (beaten.length > 0) await srv.repos.progress.setFlags(tx, acc.id, beaten.map((id) => `trainer:${id}:beaten`), new Date());
    });
    // Klaas plays from the table's west side: stand a step further west
    const p = nearestWalkable(getHeightfield(ZONE), t.x - 1.6, t.z, 3)!;
    await placePlayer(srv, acc.id, ZONE, p[0], p[1]);
    return enter(srv, acc, ZONE);
  };

  it('talking to one forward starts a 2-on-2 against both', async () => {
    const j = await join([]);
    j.room.send('interact', { kind: 'npc', targetId: klaas().id });
    await waitFor(() => ofType(j.msgs, 'battleStart').length > 0 || ofType(j.msgs, 'error').length > 0, 10_000);
    expect(ofType(j.msgs, 'error')).toEqual([]);
    const start = ofType(j.msgs, 'battleStart')[0]!;
    expect(start.state.slots).toBe(2);
    expect(start.state.sides[1].party).toHaveLength(klaas().team.length + mogu().team.length);
    expect(start.state.sides[1].actives).toEqual([0, klaas().team.length]);
    await j.room.leave(true);
  }, 60_000);

  it('with the partner already beaten, the faced forward fights alone', async () => {
    const j = await join([mogu().id]);
    j.room.send('interact', { kind: 'npc', targetId: klaas().id });
    await waitFor(() => ofType(j.msgs, 'battleStart').length > 0 || ofType(j.msgs, 'error').length > 0, 10_000);
    expect(ofType(j.msgs, 'error')).toEqual([]);
    const start = ofType(j.msgs, 'battleStart')[0]!;
    expect(start.state.slots).toBeUndefined();
    expect(start.state.sides[1].party).toHaveLength(klaas().team.length);
    await j.room.leave(true);
  }, 60_000);
});
