/** The walk home in Vesperveil (SPEC §3.37): the room walks the lantern itself, knows who looked round, says what is heard in the dark, and lets nobody but the right door have it. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { matchMaker } from '@colyseus/core';
import { HOMEWARD, HOMEWARD_FLAGS, HOME_LIGHTS, homeDoor, lightTonight, phaseMs, zone } from '@ewa/content';
import type { ClientPayload, ServerMessage } from '@ewa/protocol';
import { HOMEWARD_SAYS, HomewardRoom } from '../src/rooms/homeward';
import type { Walker } from '../src/rooms/homeward';
import { ZoneRoom } from '../src/rooms/ZoneRoom';
import { enter, ofType, placePlayer, register, sleep, startServer, waitFor } from './helpers';
import type { TestServer } from './helpers';

let s: TestServer;
beforeAll(async () => { s = await startServer(); }, 600_000);
afterAll(async () => { await s?.stop(); }, 60_000);

const SLOW = 30_000;
const F = HOMEWARD_FLAGS;
const NOON = Date.parse('2026-12-20T12:00:00Z');
type Said = Extract<ServerMessage, { type: 'homeward' }>;

/** The room's keeper with a clock of its own: seconds of a walk in no time. */
async function keeper(flags: readonly string[], types: readonly string[] = ['Water']) {
  const a = await register(s); let now = NOON; let night = true;
  let full = false; const me = { id: a.id, x: HOMEWARD.hook.x + 1, z: HOMEWARD.hook.z, angle: 0, busy: false, flags: new Set(flags), types };
  const got: Said[] = []; const seen: Said[] = [];
  const r = new HomewardRoom({
    repos: s.repos, now: () => now, night: () => night, send: (_, m) => { got.push(m as Said); }, others: (_, m) => { seen.push(m as Said); },
    flags: (_tx, _, steps) => (full ? Promise.reject(new Error('the disk is full')) : Promise.resolve(() => { for (const f of steps) me.flags.add(f); })),
  });
  const on = (m: ClientPayload<'homeward'>) => r.on(me as Walker, m);
  const run = (ms: number, here = true): void => { for (let t = 0; t < ms; t += 50) { now += 50; r.tick(50, () => (here ? (me as Walker) : null)); } };
  /** walks to (x, z) with the light behind, waiting while the candle is out */
  const go = (x: number, z: number): void => {
    for (let i = 0; i < 4000; i++) {
      const w = r.walkOf(me.id); const d = Math.hypot(x - me.x, z - me.z);
      if (w === null || d < 0.2) return;
      if (d > 0) me.angle = Math.atan2(x - me.x, z - me.z);
      if (w.lit && Math.hypot(w.x - me.x, w.z - me.z) < 5) { const st = Math.min(d, 0.13); me.x += ((x - me.x) / d) * st; me.z += ((z - me.z) / d) * st; }
      run(50);
    }
  };
  const lit = (): void => { for (let i = 0; i < 1000 && r.walkOf(me.id)?.lit === false; i++) run(50); run(1500); };
  return { a, r, me, got, seen, on, run, go, lit, diskFull: (v: boolean) => { full = v; }, night: (v: boolean) => { night = v; }, day: (n: number) => { now = NOON + n * 86_400_000; }, now: () => now };
}
const last = (l: readonly Said[], e: Said['event']) => l.filter((m) => m.event === e).at(-1);

describe('the lantern behind somebody', () => {
  it('sets out only for who has heard of it, at the hook, after dark', async () => {
    const k = await keeper([]);
    expect(await k.on({ action: 'start' })).toBe('homeNotYet'); k.me.flags.add(F.asked);
    k.me.x += 9; expect(await k.on({ action: 'start' })).toBe('homeFar'); k.me.x -= 9;
    k.night(false); expect(await k.on({ action: 'start' })).toBe('homeDay'); k.night(true);
    expect(await k.on({ action: 'ask', door: 'thatch' })).toBe('homeNone');
    expect(await k.on({ action: 'start' })).toBeNull();
    expect(k.got.at(-1)).toMatchObject({ event: 'walk', why: 'start', lit: true, heard: [] }); expect(k.seen.at(-1)).toMatchObject({ state: 'lit', by: k.a.id });
    expect(await k.on({ action: 'start' })).toBe('homeBusy');
  });

  it('is walked home: a wrong door costs the candle, two things heard are enough, and the name hangs on the cord', async () => {
    const k = await keeper([F.asked]); await k.on({ action: 'start' });
    k.go(-10, 10); const shop = homeDoor('shop')!; const home = homeDoor('thatch')!;
    expect(await k.on({ action: 'ask', door: 'shop' })).toBe('homeFar');
    k.go(shop.x, shop.z - 1.5); k.lit();
    expect(await k.on({ action: 'ask', door: 'shop' })).toBeNull();
    expect(k.got.at(-1)).toMatchObject({ event: 'walk', why: 'door', lit: false });
    expect(await k.on({ action: 'ask', door: 'shop' })).toBe('homeDark');
    k.run(HOMEWARD.hearMs + 100);
    const heard = last(k.got, 'heard'); expect(heard).toMatchObject({ heard: HOME_LIGHTS[0]!.order.slice(0, heard?.event === 'heard' ? heard.heard.length : 0) });
    k.go(6, 8); k.go(home.x - 1, home.z + 1); k.lit();
    expect(await k.on({ action: 'ask', door: 'thatch' })).toBeNull();
    expect(last(k.got, 'home')).toMatchObject({ light: 'linnet', door: 'thatch', front: false, first: true });
    expect([k.me.flags.has(F.walked), k.me.flags.has(F.front)]).toEqual([true, false]);
    expect(k.seen.at(-1)).toMatchObject({ state: 'off' });
    // the name hangs there, and tonight nobody else is out
    expect(await k.on({ action: 'cord', door: 'thatch' })).toBeNull();
    const cord = last(k.got, 'cord'); expect(cord).toMatchObject({ door: 'thatch' }); if (cord?.event === 'cord') { expect(cord.names).toContain(k.a.username); expect(cord.walks).toBeGreaterThan(0); }
    k.me.x = HOMEWARD.hook.x; k.me.z = HOMEWARD.hook.z; expect(await k.on({ action: 'start' })).toBe('homeAllIn');
    k.day(1); expect(await k.on({ action: 'start' })).toBeNull();
    // somebody else, whom two others of the seven doors know nothing of
    expect(lightTonight(k.me.flags, k.now() / 86_400_000).id).not.toBe('linnet');
  });

  it('goes out when they look round, or run; what was heard is remembered, a clean walk is not to be had that night any more', async () => {
    const k = await keeper([F.asked]); await k.on({ action: 'start' });
    k.go(-16, 17); k.lit(); k.run(phaseMs(true)); k.run(HOMEWARD.hearMs + 200);
    const n = last(k.got, 'heard'); if (n?.event !== 'heard') throw new Error('nothing was heard');
    // in the dark there is nothing to see
    const w = k.r.walkOf(k.me.id)!; expect(w.lit).toBe(false);
    k.me.angle = Math.atan2(w.x - k.me.x, w.z - k.me.z); k.run(2000); expect(k.r.walkOf(k.me.id)).not.toBeNull();
    k.run(phaseMs(false)); expect(last(k.got, 'end')).toMatchObject({ why: 'looked' });
    k.me.x = HOMEWARD.hook.x; k.me.z = HOMEWARD.hook.z; k.me.angle = 0; expect(await k.on({ action: 'start' })).toBeNull();
    const again = last(k.got, 'walk'); if (again?.event === 'walk') expect(again.heard.length).toBeGreaterThanOrEqual(n.heard.length);
    k.me.x += 30; k.run(50); expect(last(k.got, 'end')).toMatchObject({ why: 'lost' });
  });

  it('waits where it is while a connection is gone for a moment, and says so when there is nobody behind them', async () => {
    const k = await keeper([F.asked]); await k.on({ action: 'start' });
    k.go(-16, 17); const w = { ...k.r.walkOf(k.me.id)! }; const n = k.got.length;
    k.run(4000, false); expect(k.r.walkOf(k.me.id)).toEqual(w); expect(k.got).toHaveLength(n);
    k.go(-10, 10); expect(k.r.walkOf(k.me.id)).not.toBeNull();
    for (let i = 0; i < 2; i++) { expect(await k.on({ action: 'leave' })).toBeNull(); expect(k.got.at(-1)).toMatchObject({ event: 'end', why: 'left' }); }
    expect(await k.on({ action: 'light' })).toBe('homeNone'); expect(k.got.at(-1)).toMatchObject({ event: 'end' }); expect(k.got.filter((m) => m.event === 'end')).toHaveLength(3); expect(HOMEWARD_SAYS.homeNone).toBeTruthy();
  });

  it('keeps the walk and the step of the story together: without the one, the other is not written either', async () => {
    const k = await keeper([F.asked]); await k.on({ action: 'start' }); const home = homeDoor('thatch')!;
    k.go(-10, 10); k.go(6, 8); k.go(home.x - 1, home.z + 1); k.lit(); if (k.r.walkOf(k.me.id)?.lit !== true) k.lit();
    k.diskFull(true);
    await expect(k.on({ action: 'ask', door: 'thatch' })).rejects.toThrow('the disk is full'); k.diskFull(false);
    expect(await s.repos.db.transaction((tx) => s.repos.homeWalks.done(tx, k.a.id, new Date(k.now()).toISOString().slice(0, 10)))).toBe(false);
    k.me.x = HOMEWARD.hook.x; k.me.z = HOMEWARD.hook.z; expect(await k.on({ action: 'start' })).toBeNull();
  });

  it('is helped by what helps in Nyx\'s hall', async () => {
    const k = await keeper([F.asked], ['Fire']); await k.on({ action: 'start' });
    k.run(phaseMs(true) + 100); expect(k.r.walkOf(k.me.id)?.lit).toBe(false);
    expect(await k.on({ action: 'light' })).toBeNull(); expect(k.got.at(-1)).toMatchObject({ event: 'walk', why: 'light', lit: true });
    k.me.types = ['Water']; expect(await k.on({ action: 'light' })).toBe('homeNoLight');
    k.me.busy = true; k.run(50); expect(last(k.got, 'end')).toMatchObject({ why: 'left' });
  });
});

describe('in the town (live)', () => {
  it('begins with the lantern-maker, follows the trainer the room knows, and everybody sees it', async () => {
    // midnight, by the room's own clock
    s.time.advance(ZoneRoom.DAY_LENGTH_MS - (s.time.clock() % ZoneRoom.DAY_LENGTH_MS) + 1000);
    const joined = async () => {
      const a = await register(s); await s.repos.db.transaction((tx) => s.repos.progress.setFlags(tx, a.id, ['badge:fault'], new Date()));
      await s.repos.db.transaction((tx) => s.repos.progress.awardBadge(tx, a.id, 'fault', new Date()));
      await placePlayer(s, a.id, 'vesperveil', HOMEWARD.hook.x + 1, HOMEWARD.hook.z);
      const j = await enter(s, a, 'vesperveil'); const room = matchMaker.getLocalRoomById(j.room.roomId) as unknown as ZoneRoom;
      return { a, j, ud: room.clientOf(a.id)!.userData!, ps: room.state.players.get(a.id)! };
    };
    const t = await joined(); const by = await joined();
    const n = zone('vesperveil').npcs.find((x) => x.id === 'vesperveil.lantern_maker')!; const hook = { x: t.ps.x, z: t.ps.z };
    t.ps.x = n.x + 0.9; t.ps.z = n.z; t.ud.moved = true; await sleep(200);
    t.j.room.send('interact', { targetId: n.id, kind: 'npc' }); await waitFor(() => t.ud.flags.has(F.asked), SLOW);
    t.ps.x = HOMEWARD.hook.x + 1; t.ps.z = HOMEWARD.hook.z; t.ps.angle = 0; void hook; await sleep(300);
    t.j.room.send('homeward', { action: 'start' });
    await waitFor(() => ofType(t.j.msgs, 'homeward').some((m) => m.event === 'walk'), SLOW);
    await waitFor(() => ofType(by.j.msgs, 'homeward').some((m) => m.event === 'seen' && m.by === t.a.id && m.state === 'lit'), SLOW);
    // the room sees them look round
    t.ps.x += 3; t.ps.angle = -Math.PI / 2;
    await waitFor(() => ofType(t.j.msgs, 'homeward').some((m) => m.event === 'end' && m.why === 'looked'), SLOW);
    await waitFor(() => ofType(by.j.msgs, 'homeward').some((m) => m.event === 'seen' && m.state === 'off'), SLOW);
    await t.j.room.leave(); await by.j.room.leave();
  }, 240_000);
});
