/**
 * Arena presence across processes (HANDOFF item 7): two "processes", each with its own PresenceStore, PresenceMirror,
 * ArenaLobby and RedisPresence connection, share one Redis the way two server processes behind `REDIS_URL` do.
 * - a player present on process 2 is online (and free) on process 1 through the mirror key; an unknown one is offline
 * - the busy flags set on process 2 (a tower run held between fights, a zone crossing in flight) are busy on process 1
 * - a push from process 2 reaches the player's topic subscribed on process 1
 * - the queue spans both: one matcher leads; a busy side is told `idle / busy` and the free side keeps its place; once
 *   both are free they are matched once, each told `matched` on their own process
 *
 * Needs a Redis: `docker compose up -d redis` and `EWA_TEST_REDIS_URL=redis://localhost:6379` (CI has both). Skipped
 * without it. Only the keys this file writes are removed; the rest of the database is left alone.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import type { RedisPresence } from '@colyseus/redis-presence';
import { ARENA_MODES } from '@ewa/protocol';
import type { ServerMessage } from '@ewa/protocol';
import { ArenaLobby } from '../src/rooms/arenaLobby';
import { ARENA_LEADER_KEY, arenaQueueKey, arenaTopic } from '../src/rooms/arenaQueue';
import { PresenceMirror, presenceKey } from '../src/rooms/presenceMirror';
import { PresenceStore } from '../src/rooms/presenceStore';
import { sleep } from './helpers';

const REDIS_URL = process.env['EWA_TEST_REDIS_URL'];

interface Proc {
  readonly presence: RedisPresence;
  readonly mirror: PresenceMirror;
  readonly lobby: ArenaLobby;
}

const quiet = { error() {}, warn() {}, info() {}, debug() {}, child() { return quiet; } };

describe.skipIf(REDIS_URL === undefined)('arena presence over Redis (two processes)', () => {
  const procs: Proc[] = [];
  const a = randomUUID();
  const b = randomUUID();
  const inbox = new Map<string, ServerMessage[]>();

  async function cleanup(p: Proc): Promise<void> {
    for (const m of ARENA_MODES) for (const id of [a, b]) await p.presence.hdel(arenaQueueKey(m), id);
    await p.presence.del(ARENA_LEADER_KEY);
    for (const id of [a, b]) await p.presence.del(presenceKey(id));
  }

  beforeAll(async () => {
    const { RedisPresence } = await import('@colyseus/redis-presence');
    for (let i = 0; i < 2; i++) {
      const presence = new RedisPresence(REDIS_URL);
      const mirror = new PresenceMirror(new PresenceStore(), presence);
      const lobby = new ArenaLobby(presence, { repos: {} as never, clock: () => Date.now(), log: quiet as never, presenceMirror: mirror, ticket: 'test' });
      // no Colyseus server here: a match "opens" a room by handing out one fake seat per player
      lobby.open = async (match) => new Map(match.players.map((p) => [p.playerId, { name: 'arena', roomId: `room:${match.matchId}`, sessionId: p.playerId, processId: `p${i}` } as never]));
      procs.push({ presence, mirror, lobby });
    }
    await cleanup(procs[0]!);
    // each player's pushes are read on the process that holds them (a on 1, b on 2)
    for (const [id, p] of [[a, procs[0]!], [b, procs[1]!]] as const) {
      inbox.set(id, []);
      await p.presence.subscribe(arenaTopic(id), (msg: ServerMessage) => void inbox.get(id)!.push(msg));
    }
    const at = Date.now();
    procs[0]!.mirror.enter(a, { roomId: 'zone-a', zoneId: 'mirevale', shard: 0, battleId: null, tradeId: null, since: at });
    procs[1]!.mirror.enter(b, { roomId: 'zone-b', zoneId: 'mire_route', shard: 0, battleId: null, tradeId: null, since: at });
    await eventually(async () => (await procs[0]!.lobby.availability(b)) === null && (await procs[1]!.lobby.availability(a)) === null, true);
  });

  afterAll(async () => {
    if (procs.length > 0) await cleanup(procs[0]!);
    for (const p of procs) {
      p.lobby.dispose();
      p.presence.shutdown();
    }
  });

  const until = async (cond: () => boolean, ms = 3000): Promise<void> => {
    const end = Date.now() + ms;
    while (!cond()) {
      if (Date.now() > end) throw new Error('timed out');
      await sleep(20);
    }
  };

  /** mirror writes are fire-and-forget: poll until another process reads the expected answer */
  const eventually = async <T>(read: () => Promise<T>, want: T, ms = 5000): Promise<void> => {
    const end = Date.now() + ms;
    let got = await read();
    while (got !== want) {
      if (Date.now() > end) expect(got).toBe(want);
      await sleep(25);
      got = await read();
    }
  };

  it('online, offline and busy are the same on every process (tower run, crossing)', async () => {
    const [p1, p2] = [procs[0]!, procs[1]!];
    expect(await p1.mirror.lookup(b)).toMatchObject({ roomId: 'zone-b', zoneId: 'mire_route' });
    expect(await p1.lobby.availability(b)).toBeNull();
    expect(await p2.lobby.availability(a)).toBeNull();
    expect(await p1.lobby.availability(randomUUID())).toBe('offline');

    p2.mirror.setFlag(b, 'tower', true);
    await eventually(() => p1.lobby.availability(b), 'busy');
    p2.mirror.setFlag(b, 'tower', false);
    await eventually(() => p1.lobby.availability(b), null);

    p1.mirror.setFlag(a, 'crossing', true);
    await eventually(() => p2.lobby.availability(a), 'busy');
    // the destination's fresh entry carries no flag (a completed crossing)
    p1.mirror.enter(a, { roomId: 'zone-a2', zoneId: 'mire_route', shard: 0, battleId: null, tradeId: null, since: Date.now() });
    await eventually(() => p2.lobby.availability(a), null);
  });

  it('a push from process 2 reaches a player held on process 1', async () => {
    procs[1]!.lobby.notify(a, { type: 'toast', level: 'info', text: 'hello from p2' });
    await until(() => inbox.get(a)!.some((m) => m.type === 'toast'));
  });

  it('the queue spans both processes: one leader, a busy side is told, then one match with a seat each', async () => {
    const [p1, p2] = [procs[0]!, procs[1]!];
    await p1.lobby.queue.join('standard', { playerId: a, name: 'A', rating: 1000, joinedAt: Date.now() - 2 });
    await p2.lobby.queue.join('standard', { playerId: b, name: 'B', rating: 1000, joinedAt: Date.now() - 1 });
    expect((await p2.lobby.queue.entries('standard')).map((e) => e.playerId).sort()).toEqual([a, b].sort());

    // b is between two tower fights: the pair is broken up, b is told busy, a keeps its place and its wait
    p2.mirror.setFlag(b, 'tower', true);
    await eventually(() => p1.lobby.availability(b), 'busy');
    const made = (await p1.lobby.queue.tick()) + (await p2.lobby.queue.tick());
    expect(made).toBe(1);
    await until(() => inbox.get(b)!.some((m) => m.type === 'arenaStatus' && m.state === 'idle' && m.reason === 'busy'));
    expect((await p1.lobby.queue.entries('standard')).map((e) => e.playerId)).toEqual([a]);
    expect(inbox.get(a)!.some((m) => m.type === 'arenaStatus')).toBe(false);

    // free again: b queues once more and both are matched, exactly once across the two processes
    p2.mirror.setFlag(b, 'tower', false);
    await eventually(() => p1.lobby.availability(b), null);
    await p2.lobby.queue.join('standard', { playerId: b, name: 'B', rating: 1000, joinedAt: Date.now() });
    expect((await p1.lobby.queue.tick()) + (await p2.lobby.queue.tick())).toBe(1);
    const matched = (id: string) => inbox.get(id)!.filter((m) => m.type === 'arenaStatus' && m.state === 'matched');
    await until(() => matched(a).length === 1 && matched(b).length === 1);
    const [ma, mb] = [matched(a)[0]!, matched(b)[0]!];
    if (ma.type !== 'arenaStatus' || mb.type !== 'arenaStatus') throw new Error('unreachable');
    expect(ma.seat?.roomId).toBe(mb.seat?.roomId);
    expect(ma.opponent?.name).toBe('B');
    expect(mb.opponent?.name).toBe('A');
    expect(await p2.lobby.queue.entries('standard')).toEqual([]);
  });
});
