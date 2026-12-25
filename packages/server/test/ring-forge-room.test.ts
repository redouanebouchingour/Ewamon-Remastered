/**
 * The ring anvil of Cinderhold, live (SPEC §3.31): the story's steps over the wire, the fire the room keeps, the old ring and one's own, whose ring hangs on the
 * rail, what is round the orbs after joining again, the slate, and everything the room refuses.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { matchMaker } from '@colyseus/core';
import { RING_FLAGS, RING_FORGE, RING_ORDERS, ringLook, zone } from '@ewa/content';
import type { ZoneRoom } from '../src/rooms/ZoneRoom';
import { enter, ofType, placePlayer, register, sleep, startServer, waitFor } from './helpers';
import type { TestServer } from './helpers';

let s: TestServer;
beforeAll(async () => { s = await startServer(); }, 600_000);
afterAll(async () => { await s?.stop(); }, 240_000);

/** A shared laptop: what takes 20 ms alone took five seconds beside a dozen others. */
const SLOW = 30_000;
const F = RING_FLAGS;
const AT = RING_FORGE.stand;

async function trainer(flags: readonly string[]) {
  const a = await register(s);
  if (flags.length > 0) await s.repos.db.transaction((tx) => s.repos.progress.setFlags(tx, a.id, flags, new Date()));
  await s.repos.db.transaction((tx) => s.repos.progress.awardBadge(tx, a.id, 'bloom', new Date()));
  await placePlayer(s, a.id, 'cinderhold', AT.x, AT.z);
  const j = await enter(s, a, 'cinderhold');
  const room = matchMaker.getLocalRoomById(j.room.roomId) as unknown as ZoneRoom;
  const ud = room.clientOf(a.id)!.userData!;
  const events = () => ofType(j.msgs, 'ringForge');
  /** One act, and the answer to it. */
  const act = async (m: Record<string, unknown>) => {
    const n = j.msgs.length;
    j.room.send('ringForge', m);
    await waitFor(() => j.msgs.slice(n).some((x) => (x as { type: string }).type === 'ringForge' || (x as { type: string }).type === 'error'), SLOW);
    await sleep(130);   // under ten a second
    const got = j.msgs.slice(n) as { type: string; event?: string; detail?: string; code?: string }[];
    expect(got.filter((x) => x.code === 'rateLimited')).toEqual([]);
    return got;
  };
  const refused = async (m: Record<string, unknown>) => (await act(m)).find((x) => x.type === 'error')?.detail ?? null;
  return { a, j, room, ud, ps: room.state.players.get(a.id)!, events, act, refused };
}
type T = Awaited<ReturnType<typeof trainer>>;
const make = async (t: T, order: string | null, metal: string, steps: readonly ('b' | 'w' | number)[]): Promise<void> => {
  await t.act({ action: 'start', order, metal });
  for (const x of steps) await t.act(x === 'b' ? { action: 'breathe' } : x === 'w' ? { action: 'water' } : { action: 'strike', place: x });
};

describe('the ring anvil (live)', () => {
  it('takes the story step by step: the smith, the tongs, the old ring, one of your own; it is round your orbs, and still is tomorrow', async () => {
    const t = await trainer([]);
    const talk = async (id: string): Promise<void> => {
      const n = zone('cinderhold').npcs.find((x) => x.id === id)!;
      t.ps.x = n.x + 1; t.ps.z = n.z; t.ud.moved = true; await sleep(200); t.j.room.send('interact', { targetId: id, kind: 'npc' }); await sleep(400);
    };
    expect(await t.refused({ action: 'start', order: 'old', metal: 'c' })).toBe('ringNotYet');
    await talk('cinderhold.yardmaster');
    expect(t.ud.flags.has(F.tongs)).toBe(false);
    await talk('cinderhold.smith');
    await waitFor(() => t.ud.flags.has(F.heard), SLOW);
    await talk('cinderhold.yardmaster');
    await waitFor(() => t.ud.flags.has(F.tongs), SLOW);
    // out of reach of the anvil
    expect(await t.refused({ action: 'start', order: 'old', metal: 'c' })).toBe('ringFar');
    t.ps.x = AT.x; t.ps.z = AT.z;
    // not one's own before the old one is done
    expect(await t.refused({ action: 'start', order: null, metal: 'c' })).toBe('ringNotYet');
    await make(t, 'old', 'c', ['b', 'b', 'b']);
    expect(t.events().at(-1)).toMatchObject({ event: 'work', heat: 3, flare: 3, marks: [null, null, null, 1, 0], metal: 'i' });
    expect(await t.refused({ action: 'breathe' })).toBe('ringCannot');
    expect(await t.refused({ action: 'strike', place: 3 })).toBe('ringCannot');
    for (const place of [2, 0, 1]) await t.act({ action: 'strike', place });
    await waitFor(() => t.events().some((e) => e.event === 'made'), SLOW);
    expect(t.ud.flags.has(F.old)).toBe(true);
    expect(t.events().find((e) => e.event === 'made')).toMatchObject({ order: 'old', breaths: 3, par: 3, first: true });
    expect(t.ps.ring).toBe('');
    await make(t, null, 's', ['b', 'b', 0, 1, 2, 3, 4]);
    await waitFor(() => t.ud.flags.has(F.own), SLOW);
    expect(ringLook(t.ps.ring)).toMatchObject({ metal: 's', marks: [2, 1, 0, 0, 0] });
    const quest = await s.repos.db.transaction((tx) => s.repos.progress.quest(tx, t.a.id, 'q19_own_ring'));
    expect(quest.filter((q) => q.done)).toHaveLength(4);
    expect(t.room.state.players.get(t.a.id)!.ring).toBe(t.ps.ring);
    const code = t.ps.ring;
    await t.j.room.leave();
    await sleep(300);
    const again = await enter(s, t.a, 'cinderhold');
    const room = matchMaker.getLocalRoomById(again.room.roomId) as unknown as ZoneRoom;
    expect(room.state.players.get(t.a.id)!.ring).toBe(code);
    await again.room.leave();
  }, 240_000);

  it('hangs the last ring of everybody else on the rail, and lets nobody wear one that is not theirs', async () => {
    const a = await trainer([F.tongs, F.old]); const b = await trainer([F.tongs, F.old]);
    await make(a, null, 'c', [0, 1, 2, 3, 4]);
    const done = (n: number) => waitFor(() => a.events().filter((e) => e.event === 'made').length === n, SLOW);
    await done(1);
    const first = a.ps.ring;
    await make(a, null, 'b', ['b', 0, 1, 2, 3, 4]);
    await done(2);
    expect(a.ps.ring).not.toBe(first);
    // whoever stands by sees the work, never whose turn it is to say what came of it
    expect(b.events().some((e) => e.event === 'seen' && e.by === a.a.id && e.act === 'breathe')).toBe(true);
    expect(a.events().some((e) => e.event === 'seen' && e.by === a.a.id)).toBe(false);
    const railOf = async (t: T) => (await t.act({ action: 'rail' })).find((x) => x.event === 'rail') as unknown as { rings: { name: string; code: string }[]; mine: { id: string; code: string; worn: boolean }[] };
    expect((await railOf(b)).rings.filter((r) => r.name === a.a.username)).toEqual([expect.objectContaining({ code: a.ps.ring })]);
    const mine = (await railOf(a)).mine;
    expect(mine.map((m) => [m.code, m.worn])).toEqual([[a.ps.ring, true], [first, false]]);
    expect(await b.refused({ action: 'wear', id: mine[0]!.id })).toBe('ringNone');
    await a.act({ action: 'wear', id: mine[1]!.id });
    expect(a.ps.ring).toBe(first);
    await a.act({ action: 'wear', id: null });
    expect(a.ps.ring).toBe('');
    await a.j.room.leave(); await b.j.room.leave();
  }, 240_000);

  it('keeps no more than its shelf holds, and never drops the one that is worn', async () => {
    const a = await trainer([F.tongs, F.old]);
    const { db } = s.repos;
    await db.transaction(async (tx) => { for (let i = 0; i < RING_FORGE.keep + 4; i++) await s.repos.rings.add(tx, a.a.id, `c0000${i % 4}1`, 'coalette', RING_FORGE.keep, new Date(Date.now() + i * 1000)); });
    let mine = await db.transaction((tx) => s.repos.rings.mine(tx, a.a.id));
    expect(mine).toHaveLength(RING_FORGE.keep);
    const oldest = mine.at(-1)!;
    await db.transaction((tx) => s.repos.rings.wear(tx, a.a.id, oldest.id));
    expect(await db.transaction((tx) => s.repos.rings.worn(tx, a.a.id))).toBe(oldest.code);
    mine = await db.transaction((tx) => s.repos.rings.mine(tx, a.a.id));
    expect(mine.filter((m) => m.worn)).toHaveLength(1);
    await a.j.room.leave();
  }, 240_000);

  it('gives the slate its orders, melts down what went wrong, and clears the anvil when somebody walks off', async () => {
    const last = RING_ORDERS.find((o) => o.id === 'cart')!;
    const t = await trainer([F.tongs, F.old, F.own, ...RING_ORDERS.filter((o) => o !== last && o.id !== 'teo').map((o) => o.flag), 'ring:teo']);
    await make(t, 'cart', 'c', [0]);
    expect(await t.refused({ action: 'breathe' })).toBe('ringCannot');
    await make(t, 'cart', 'c', [1, 3, 'b', 0, 'b', 2, 'b', 4]);
    await waitFor(() => t.events().some((e) => e.event === 'made'), SLOW);
    expect(t.ud.flags.has(F.slate)).toBe(true);
    expect(t.events().filter((e) => e.event === 'made').at(-1)).toMatchObject({ order: 'cart', breaths: 3, par: 3 });
    // an order hangs with whoever asked for it
    expect(t.ps.ring).toBe('');
    await t.act({ action: 'start', order: null, metal: 'i' });
    t.ps.x = 0; t.ps.z = 0;
    await waitFor(() => t.events().at(-1)?.event === 'end', SLOW);
    expect(await t.refused({ action: 'breathe' })).toBe('ringFar');
    await t.j.room.leave();
  }, 240_000);
});
