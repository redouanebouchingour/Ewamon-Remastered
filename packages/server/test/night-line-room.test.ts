/** The night line of Stormrook, live (SPEC §3.33): the story over the wire, knots tied only where somebody stands, the metres the room counts, the tally, and everybody else who sees it. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { matchMaker } from '@colyseus/core';
import { LINE, LINE_FLAGS, lineBest, lineLength, linePost, zone } from '@ewa/content';
import type { ZoneRoom } from '../src/rooms/ZoneRoom';
import { toDm } from '../src/rooms/nightLine';
import { enter, ofType, placePlayer, register, sleep, startServer, waitFor } from './helpers';
import type { TestServer } from './helpers';

let s: TestServer;
beforeAll(async () => { s = await startServer(); }, 600_000);
afterAll(async () => { await s?.stop(); }, 60_000);

/** A shared laptop: what takes 20 ms alone took five seconds beside a dozen others. */
const SLOW = 30_000;
const F = LINE_FLAGS;

async function trainer(flags: readonly string[]) {
  const a = await register(s);
  if (flags.length > 0) await s.repos.db.transaction((tx) => s.repos.progress.setFlags(tx, a.id, flags, new Date()));
  await s.repos.db.transaction((tx) => s.repos.progress.awardBadge(tx, a.id, 'current', new Date()));
  await placePlayer(s, a.id, 'stormrook', LINE.start.x + 2, LINE.start.z);
  const j = await enter(s, a, 'stormrook');
  const room = matchMaker.getLocalRoomById(j.room.roomId) as unknown as ZoneRoom;
  const ud = room.clientOf(a.id)!.userData!; const ps = room.state.players.get(a.id)!;
  const events = () => ofType(j.msgs, 'nightLine');
  const act = async (m: Record<string, unknown>) => {
    const n = j.msgs.length;
    j.room.send('nightLine', m);
    await waitFor(() => j.msgs.slice(n).some((x) => { const y = x as { type: string; event?: string }; return (y.type === 'nightLine' && y.event !== 'seen') || y.type === 'error'; }), SLOW);
    await sleep(280);   // under four a second
    return j.msgs.slice(n) as { type: string; event?: string; detail?: string; path?: string[]; dm?: number }[];
  };
  const refused = async (m: Record<string, unknown>) => (await act(m)).find((x) => x.type === 'error')?.detail ?? null;
  const go = (x: number, z: number) => { ps.x = x + 0.9; ps.z = z; };
  const tie = async (id: string) => { const p = linePost(id)!; go(p.x, p.z); return act({ action: 'tie', post: id }); };
  return { a, j, room, ud, ps, events, act, refused, go, tie };
}

describe('the night line (live)', () => {
  it('goes from the map of the dark to the lamps, and counts its own metres', async () => {
    const t = await trainer([]); const by = await trainer([]);
    const talk = async (id: string): Promise<void> => { const n = zone('stormrook').npcs.find((x) => x.id === id)!; t.go(n.x, n.z); t.ud.moved = true; await sleep(200); t.j.room.send('interact', { targetId: id, kind: 'npc' }); await sleep(400); };
    expect(await t.refused({ action: 'start' })).toBe('lineNotYet');
    await talk('stormrook.linekeeper');
    expect(t.ud.flags.has(F.reel)).toBe(false);
    await talk('stormrook.child'); await waitFor(() => t.ud.flags.has(F.dark), SLOW);
    await talk('stormrook.linekeeper'); await waitFor(() => t.ud.flags.has(F.reel), SLOW);
    // the drum is on the tower
    expect(await t.refused({ action: 'start' })).toBe('lineFar');
    t.go(LINE.start.x, LINE.start.z);
    expect((await t.act({ action: 'start' })).find((x) => x.type === 'nightLine')).toMatchObject({ event: 'line', path: [], dm: 0 });
    // nobody ties a post they do not stand at
    expect(await t.refused({ action: 'tie', post: 'gymwest' })).toBe('lineFar');
    const best = lineBest();
    for (const id of best.path) await t.tie(id);
    await waitFor(() => t.events().some((e) => e.event === 'whole'), SLOW);
    expect(t.events().find((e) => e.event === 'whole')).toMatchObject({ dm: toDm(best.m), best: toDm(best.m), before: null, first: true, path: best.path });
    expect([F.strung, F.tam].every((f) => t.ud.flags.has(f))).toBe(true);
    expect(t.ud.flags.has(F.lit)).toBe(false);
    // somebody at the other end of the town saw it grow, and saw it go
    const seen = by.events().flatMap((e) => (e.event === 'seen' && e.by === t.a.id ? [e.path.length] : []));
    expect(Math.max(...seen)).toBe(best.path.length); expect(seen.at(-1)).toBe(0);
    await talk('stormrook.meter_reader'); await waitFor(() => t.ud.flags.has(F.lit), SLOW);
    const quest = await s.repos.db.transaction((tx) => s.repos.progress.quest(tx, t.a.id, 'q20_night_line'));
    expect(quest.filter((q) => q.done)).toHaveLength(4);
    await t.j.room.leave(); await by.j.room.leave();
  }, 240_000);

  it('refuses what the current cannot do, unties, and keeps the shorter of two lines', async () => {
    const t = await trainer([F.dark, F.reel]);
    t.go(LINE.start.x, LINE.start.z); await t.act({ action: 'start' });
    await t.tie('well'); await t.tie('gymwest');
    const gate = linePost('gate')!; t.go(gate.x, gate.z);
    expect(await t.refused({ action: 'tie', post: 'gate' })).toBe('lineCoil');
    // the last knot is undone where it was tied
    expect(await t.refused({ action: 'untie' })).toBe('lineFar');
    const w = linePost('gymwest')!; t.go(w.x, w.z);
    expect((await t.act({ action: 'untie' })).find((x) => x.type === 'nightLine')).toMatchObject({ event: 'line', path: ['well'] });
    expect(await t.refused({ action: 'tie', post: 'nothing' })).toBe('lineNone');
    await t.act({ action: 'leave' });
    expect(t.events().at(-1)).toMatchObject({ event: 'end', why: 'left' });
    // a long one, then a short one, then the long one again: the short one stays
    const long = ['south', 'west', 'dial', 'gymwest', 'gymeast', 'north', 'span', 'meter', 'shop'];
    const whole = async (path: readonly string[]) => { t.go(LINE.start.x, LINE.start.z); await t.act({ action: 'start' }); const n = t.events().filter((e) => e.event === 'whole').length; for (const id of path) await t.tie(id); await waitFor(() => t.events().filter((e) => e.event === 'whole').length === n + 1, SLOW); return t.events().filter((e) => e.event === 'whole').at(-1)!; };
    const m1 = await whole(long); const m2 = await whole(lineBest().path); const m3 = await whole(long);
    expect(m1).toMatchObject({ dm: toDm(lineLength(long)), before: null });
    expect(m2).toMatchObject({ before: toDm(lineLength(long)), best: toDm(lineBest().m) });
    expect(m3).toMatchObject({ dm: toDm(lineLength(long)), best: toDm(lineBest().m) });
    if (m3.event === 'whole') expect(m3.board.mine).toMatchObject({ path: lineBest().path });
    const names = m3.event === 'whole' ? m3.board.rows.map((r) => r.name) : [];
    expect(names.filter((n) => n === t.a.username)).toHaveLength(1);
    await t.j.room.leave();
  }, 240_000);
});
