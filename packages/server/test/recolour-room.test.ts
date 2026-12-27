/** Bringing the colour back (SPEC §3.38) over the wire: a name needs the list and the Dex, the fourth makes the place whole, and the one that stays goes along once. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { BADGE_ORDER, RECOLOUR, RECOLOUR_LAST, RECOLOUR_LIST_FLAG, RECOLOUR_PLACES, colourFlag, colourFriendFlag, colourSpotFlag, friendId, recolourPlace, spotId, zone } from '@ewa/content';
import { judgeColour } from '../src/game/recolour';
import { enter, ofType, placePlayer, register, sleep, startServer, waitFor } from './helpers';
import type { TestServer } from './helpers';

let s: TestServer;
beforeAll(async () => { s = await startServer(); }, 600_000);
afterAll(async () => { await s?.stop(); }, 60_000);

const SLOW = 30_000;
/** A Champion: all badges, and these flags. */
async function champion(flags: readonly string[], caught: readonly string[] = []) {
  const a = await register(s);
  await s.repos.db.transaction(async (t) => {
    await s.repos.progress.setFlags(t, a.id, ['met_wynn', 'new_column', ...flags], new Date());
    for (const b of BADGE_ORDER) await s.repos.progress.awardBadge(t, a.id, b, new Date());
    for (const c of caught) await s.repos.progress.markCaught(t, a.id, c, false, new Date());
  });
  return a;
}
const ASH = recolourPlace('ash_route')!;

describe('the judge', () => {
  const at = { zoneId: 'ash_route', x: ASH.spots[0].x, z: ASH.spots[0].z };
  const all = new Set(ASH.spots.map((v) => v.species));
  it('wants the story over, the list, the Ewamon in the Dex, and the trainer at the spot', () => {
    const id = spotId('ash_route', 0); const f = (...x: string[]) => new Set(x);
    expect(judgeColour({ ...at, id, flags: f(), caught: all }).kind).toBe('none');
    expect(judgeColour({ ...at, id, flags: f('new_column'), caught: all }).kind).toBe('list');
    expect(judgeColour({ ...at, id, flags: f('new_column', RECOLOUR_LIST_FLAG), caught: new Set() })).toEqual({ kind: 'missing', species: 'flampling' });
    expect(judgeColour({ ...at, x: at.x + RECOLOUR.rangeM + 0.5, id, flags: f('new_column', RECOLOUR_LIST_FLAG), caught: all }).kind).toBe('far');
    expect(judgeColour({ ...at, id, flags: f('new_column', RECOLOUR_LIST_FLAG), caught: all })).toEqual({ kind: 'called', species: 'flampling', flags: [colourSpotFlag('ash_route', 0)] });
    expect(judgeColour({ ...at, id: 'colour:ash_route:9', flags: f('new_column', RECOLOUR_LIST_FLAG), caught: all }).kind).toBe('none');
    // the one that stayed is not there before the place is whole
    expect(judgeColour({ zoneId: 'ash_route', x: ASH.friend.x, z: ASH.friend.z, id: friendId('ash_route'), flags: f('new_column', RECOLOUR_LIST_FLAG), caught: all }).kind).toBe('none');
  });
});

describe('Ash Route', () => {
  it('comes back spot by spot, and Moblaze goes along once', async () => {
    const { repos } = s; const a = await champion([], ['flampling']);
    await placePlayer(s, a.id, 'ash_route', ASH.spots[0].x + 1, ASH.spots[0].z);
    const j = await enter(s, a, 'ash_route');
    const errors = () => ofType(j.msgs, 'error').map((m) => m.detail);
    const press = (id: string): void => { j.room.send('interact', { kind: 'npc', targetId: id }); };
    press(spotId('ash_route', 0)); await waitFor(() => errors().includes('colourList'), SLOW);
    await repos.db.transaction((t) => repos.progress.setFlags(t, a.id, [RECOLOUR_LIST_FLAG], new Date()));
    press(spotId('ash_route', 0)); press(spotId('ash_route', 0));
    const told = (): string[] => ofType(j.msgs, 'progressionDelta').flatMap((m) => m.flags ?? []);
    await waitFor(() => told().includes(colourSpotFlag('ash_route', 0)), SLOW); await sleep(300);
    expect(told().filter((f) => f === colourSpotFlag('ash_route', 0))).toHaveLength(1);
    expect(told()).not.toContain(colourFlag('ash_route'));
    // the one after it is not in the Dex, and is too far besides
    press(spotId('ash_route', 1)); await waitFor(() => errors().includes('tooFar'), SLOW);
    await j.room.leave();

    // the last of the four, by somebody who has the other three
    await repos.db.transaction(async (t) => { await repos.progress.setFlags(t, a.id, [1, 2].map((n) => colourSpotFlag('ash_route', n)), new Date()); });
    await placePlayer(s, a.id, 'ash_route', ASH.spots[3].x, ASH.spots[3].z + 1);
    const k = await enter(s, a, 'ash_route'); const kFlags = (): string[] => ofType(k.msgs, 'progressionDelta').flatMap((m) => m.flags ?? []);
    k.room.send('interact', { kind: 'npc', targetId: spotId('ash_route', 3) }); await waitFor(() => ofType(k.msgs, 'error').some((m) => m.detail === 'colourMissing'), SLOW);
    await repos.db.transaction((t) => repos.progress.markCaught(t, a.id, 'moflame', false, new Date()));
    k.room.send('interact', { kind: 'npc', targetId: spotId('ash_route', 3) }); await waitFor(() => kFlags().includes(colourFlag('ash_route')), SLOW);
    expect(kFlags()).toContain(colourSpotFlag('ash_route', 3));
    await k.room.leave();

    await placePlayer(s, a.id, 'ash_route', ASH.friend.x + 1, ASH.friend.z);
    const l = await enter(s, a, 'ash_route'); const added = () => ofType(l.msgs, 'inventoryDelta').flatMap((m) => m.creaturesAdded);
    l.room.send('interact', { kind: 'npc', targetId: friendId('ash_route') }); l.room.send('interact', { kind: 'npc', targetId: friendId('ash_route') });
    await waitFor(() => added().length > 0, SLOW); await sleep(500);
    expect(added().map((c) => [c.speciesId, c.level])).toEqual([['moblaze', RECOLOUR.friendLevel]]);
    const mine = await repos.db.transaction((t) => repos.creatures.byOwner(t, a.id));
    expect(mine.filter((c) => c.speciesId === 'moblaze')).toHaveLength(1);
    expect(await repos.db.transaction((t) => repos.progress.flags(t, a.id))).toContain(colourFriendFlag('ash_route'));
    await l.room.leave();
  }, 240_000);
});

describe('Quill and Varn', () => {
  it('give the list and end it, each once', async () => {
    const { repos } = s; const a = await champion(['ledger_read', 'saw_holding', 'observatory_open', RECOLOUR_LIST_FLAG, ...RECOLOUR_PLACES.slice(1).map((p) => colourFlag(p.zoneId))]);
    const varn = zone(RECOLOUR_LAST).npcs.find((n) => n.id === 'umbral_observatory.comptroller_varn')!;
    await placePlayer(s, a.id, RECOLOUR_LAST, varn.x + 1.5, varn.z + 1);
    const j = await enter(s, a, RECOLOUR_LAST); const got = () => ofType(j.msgs, 'progressionDelta').flatMap((m) => m.flags ?? []);
    j.room.send('interact', { kind: 'npc', targetId: varn.id }); await sleep(800); expect(got()).not.toContain(colourFlag(RECOLOUR_LAST));
    await j.room.leave();
    await repos.db.transaction((t) => repos.progress.setFlags(t, a.id, [colourFlag('ash_route')], new Date()));
    const k = await enter(s, a, RECOLOUR_LAST); const flags = () => ofType(k.msgs, 'progressionDelta').flatMap((m) => m.flags ?? []);
    k.room.send('interact', { kind: 'npc', targetId: varn.id }); await waitFor(() => flags().includes(colourFlag(RECOLOUR_LAST)), SLOW);
    await k.room.leave();
  }, 240_000);
});
