/**
 * The world never feels empty (.design/never-empty.md): the fire a trainer leaves behind and who rested at it, the raid their team helped to
 * win, a flower for a fallen creature, the egg that hatches overnight, and the market's own stall.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { matchMaker } from '@colyseus/core';
import { DAILY_SWARMS, HELP_GIFT, NIGHT_EGG, STALL_ZONES, encounterTableFor, fireTarget, getHeightfield, inEllipse, isWalkable, isWater, nearestWalkable, nightEggFlag, nightEggLevel, stallFlag, stallFor, traceNews, roadDistance, zonePlan } from '@ewa/content';
import { calcMaxHp } from '@ewa/core';
import { dreamPayShare, dreamRewardFor } from '../src/game/dreamrift';
import { eggPool, findNightEgg, hatchNightEgg, pickEgg } from '../src/game/nightEgg';
import { metricOf } from '../src/game/quests';
import { ghostTeam, personTeam } from '../src/game/raidCompanions';
import { campSpot, plantFlower } from '../src/game/traces';
import { DAY_MS, dayKey } from '../src/liveops/schedule';
import { DAILY_MISSIONS } from '../src/liveops/missions';
import { SHADOW_CHECK_MS } from '../src/rooms/ZoneRoom';
import type { ZoneRoom } from '../src/rooms/ZoneRoom';
import { api, content, enter, ofType, placePlayer, register, startServer, waitFor } from './helpers';
import type { Account, Joined, TestServer } from './helpers';

let s: TestServer;
beforeAll(async () => {
  s = await startServer();
}, 120_000);
afterAll(async () => {
  await s?.stop();
}, 60_000);

const roomOf = (j: Joined): ZoneRoom => matchMaker.getLocalRoomById(j.room.roomId) as unknown as ZoneRoom;
const H = getHeightfield('mire_route');

async function onRoute(x: number, z: number): Promise<{ acc: Account; j: Joined }> {
  const acc = await register(s);
  const p = nearestWalkable(H, x, z, 12)!;
  await placePlayer(s, acc.id, 'mire_route', p[0], p[1]);
  return { acc, j: await enter(s, acc, 'mire_route') };
}

/** The room reads its ghosts, fires and flowers once a minute: now. */
async function minute(j: Joined): Promise<void> {
  s.time.advance(SHADOW_CHECK_MS + 1000);
  await waitFor(() => roomOf(j) !== undefined, 1000);
}

describe('fires', () => {
  it('burn where a trainer stopped, heal a visitor once, and tell the owner who came by', async () => {
    const a = await onRoute(0, 0);
    const b = await onRoute(2, 0);
    const at = { x: a.j.room.state.players.get(a.acc.id)!.x, z: a.j.room.state.players.get(a.acc.id)!.z };
    await a.j.room.leave(true);
    const ghost = async () => s.repos.db.transaction((tx) => s.repos.ghosts.of(tx, a.acc.id));
    for (let i = 0; i < 100 && (await ghost()) === null; i++) await new Promise((r) => setTimeout(r, 50));
    expect((await ghost())!.at!.x).toBeCloseTo(at.x, 1);
    await minute(b.j);
    await waitFor(() => ofType(b.j.msgs, 'traces').some((m) => m.fires.some((f) => f.name === a.acc.username)), 5000);
    const fire = ofType(b.j.msgs, 'traces').at(-1)!.fires.find((f) => f.name === a.acc.username)!;
    expect(fire).toMatchObject({ rested: false });
    expect(fire.team.length).toBeGreaterThan(0);

    // from across the road there is nothing to rest at
    const me = roomOf(b.j).state.players.get(b.acc.id)!;
    me.x = fire.x + 6;
    me.z = fire.z;
    b.j.room.send('interact', { targetId: fireTarget(a.acc.username), kind: 'fire' });
    await waitFor(() => ofType(b.j.msgs, 'error').some((m) => m.detail === 'tooFar'), 5000);
    me.x = fire.x + 1;

    // b's team is hurt, and rests there: healed, once
    const hurt = (await s.repos.db.transaction((tx) => s.repos.creatures.party(tx, b.acc.id)))[0]!;
    await s.repos.db.transaction((tx) => s.repos.creatures.update(tx, { ...hurt, hp: 1 }));
    b.j.room.send('interact', { targetId: fireTarget(a.acc.username), kind: 'fire' });
    await waitFor(() => ofType(b.j.msgs, 'inventoryDelta').some((m) => m.creaturesUpdated.some((c) => c.id === hurt.id && c.hp === calcMaxHp(content.species(hurt.speciesId).baseHp, hurt.level))), 5000);
    await waitFor(() => ofType(b.j.msgs, 'traces').at(-1)!.fires.some((f) => f.name === a.acc.username && f.rested), 5000);
    await s.repos.db.transaction((tx) => s.repos.creatures.update(tx, { ...hurt, hp: 1 }));
    b.j.room.send('interact', { targetId: fireTarget(a.acc.username), kind: 'fire' });
    await waitFor(() => ofType(b.j.msgs, 'toast').some((m) => m.text.startsWith('You already rested')), 5000);
    expect((await s.repos.db.transaction((tx) => s.repos.creatures.party(tx, b.acc.id)))[0]!.hp).toBe(1);

    // a's team also stood in two raids meanwhile; a comes back and hears of all of it once
    for (let i = 0; i < 2; i++) await s.repos.db.transaction((tx) => s.repos.ghosts.record(tx, a.acc.id, b.acc.username, 'mire_route', true, new Date(s.time.clock()), 'raid'));
    const before = (await api(s, 'GET', '/me', a.acc.access)).body.money as number;
    const back = await enter(s, a.acc, 'mire_route');
    await waitFor(() => ofType(back.msgs, 'whileAway').length > 0, 5000);
    const lines = ofType(back.msgs, 'whileAway')[0]!.lines;
    for (const l of traceNews({ beside: [b.acc.username, b.acc.username], guests: [b.acc.username] })) expect(lines).toContain(l);
    expect((await api(s, 'GET', '/me', a.acc.access)).body.money).toBe(before + 2 * HELP_GIFT.money);
    // a raid it helped in is no fight of the ghost's, and no win the bounty board counts
    expect(await s.repos.db.transaction((tx) => s.repos.ghosts.fights(tx, a.acc.id, 10))).toEqual({ fights: [], won: 0, lost: 0 });
    // the fire goes out: its owner is back
    await minute(b.j);
    await waitFor(() => !ofType(b.j.msgs, 'traces').at(-1)!.fires.some((f) => f.name === a.acc.username), 5000);
    await back.room.leave(true);
    const again = await enter(s, a.acc, 'mire_route');
    await new Promise((r) => setTimeout(r, 500));
    expect(ofType(again.msgs, 'whileAway').flatMap((m) => m.lines).some((l) => l.includes(b.acc.username))).toBe(false);
    for (const j of [again, b.j]) await j.room.leave(true);
  }, 60_000);

  it("your own camp never hides somebody else's on the same spot", async () => {
    const a = await onRoute(-30, 30);
    const b = await onRoute(-30, 30);
    await a.j.room.leave(true);
    await new Promise((r) => setTimeout(r, 300));
    await b.j.room.leave(true);
    await new Promise((r) => setTimeout(r, 300));
    const j = await enter(s, b.acc, 'mire_route');
    await minute(j);
    await waitFor(() => ofType(j.msgs, 'traces').some((m) => m.fires.some((f) => f.name === a.acc.username)), 5000);
    expect(ofType(j.msgs, 'traces').at(-1)!.fires.some((f) => f.name === b.acc.username)).toBe(false);
    await j.room.leave(true);
  }, 60_000);

  it('a blocked trainer sees no fire of yours, and nobody sees their own', async () => {
    const a = await onRoute(20, 20);
    const b = await onRoute(26, 20);
    await s.repos.db.transaction((tx) => s.repos.social.block(tx, a.acc.id, b.acc.id, new Date()));
    await b.j.room.leave(true);
    await a.j.room.leave(true);
    const j = await enter(s, b.acc, 'mire_route');
    await minute(j);
    await new Promise((r) => setTimeout(r, 800));
    const names = ofType(j.msgs, 'traces').flatMap((m) => m.fires.map((f) => f.name));
    expect(names).not.toContain(a.acc.username);
    expect(names).not.toContain(b.acc.username);
    await j.room.leave(true);
  }, 60_000);
});

describe('where a camp stands', () => {
  it('beside the road on dry, level ground near where they stopped: never on a bridge, in the water, in tall grass or in the road', () => {
    for (const zoneId of ['mire_route', 'ash_route', 'tide_route', 'galvan_route', 'deepcut_route', 'hollow_route', 'siege_route', 'ascent_route'] as const) {
      const h = getHeightfield(zoneId);
      const plan = zonePlan(zoneId);
      let asked = 0;
      let found = 0;
      for (const road of plan.roads) {
        for (const [x, z] of road.points.filter((_, i) => i % 6 === 0)) {
          if (!isWalkable(h, x, z)) continue;
          asked++;
          const s = campSpot(zoneId, h, x, z);
          if (s === null) continue;
          found++;
          expect(isWalkable(h, s.x, s.z) && !isWater(h, s.x, s.z), `${zoneId} ${s.x} ${s.z}`).toBe(true);
          expect(roadDistance(plan.roads, s.x, s.z)).toBeGreaterThan(0.5);
          expect(plan.grassPatches.some((g) => inEllipse(g, s.x, s.z))).toBe(false);
          expect(Math.hypot(s.x - x, s.z - z)).toBeLessThanOrEqual(18.2);
        }
      }
      expect(found / asked, zoneId).toBeGreaterThan(0.9);
    }
  });
});

describe('flowers', () => {
  it('stand where a creature fell, with its species and level and never a nickname', async () => {
    const a = await onRoute(-10, 10);
    const p = nearestWalkable(H, 40, -20, 12)!;
    await s.repos.db.transaction((tx) => plantFlower(tx, s.repos, a.acc.id, { zoneId: 'mire_route', x: p[0], z: p[1] }, { speciesId: 'glimp', level: 7 }, new Date(s.time.clock())));
    await minute(a.j);
    await waitFor(() => ofType(a.j.msgs, 'traces').some((m) => m.flowers.length > 0), 5000);
    expect(ofType(a.j.msgs, 'traces').at(-1)!.flowers).toContainEqual(expect.objectContaining({ name: a.acc.username, speciesId: 'glimp', level: 7 }));
    await a.j.room.leave(true);
  }, 60_000);
});

describe('the egg by the fire', () => {
  it('one a day, rests eight hours whether anybody plays or not, and hatches at a level that can walk along', async () => {
    const acc = await register(s);
    const t0 = s.time.clock();
    const find = (now: number) => s.repos.db.transaction((tx) => findNightEgg(tx, s.repos, content, acc.id, 'mire_route', 'w', now));
    const r = (await find(t0))!;
    expect(r.flag).toBe(nightEggFlag(dayKey(t0)));
    expect(await find(t0)).toBeNull();
    // the next day nothing is found either: the first one still rests, for as long as it takes
    expect(await find(t0 + 3 * DAY_MS)).toBeNull();
    const view = (await api(s, 'GET', '/daycare', acc.access)).body;
    expect(view.eggs).toHaveLength(1);
    expect(Date.parse(view.eggs[0].readyAt)).toBe(r.egg.laidAt.getTime() + NIGHT_EGG.restMs);
    expect(JSON.stringify(view)).not.toContain(r.egg.speciesId);
    expect((await api(s, 'POST', `/eggs/${r.egg.id}/hatch`, acc.access)).body.code).toBe('eggResting');
    expect((await api(s, 'POST', `/eggs/${r.egg.id}/move`, acc.access, { place: 'party' })).body.code).toBe('eggResting');
    s.time.advance(NIGHT_EGG.restMs);
    try {
      const h = await api(s, 'POST', `/eggs/${r.egg.id}/hatch`, acc.access);
      expect(h.status).toBe(200);
      expect(h.body).toMatchObject({ placement: 'party', zoneId: 'mire_route', creature: { speciesId: r.egg.speciesId, level: nightEggLevel(5) } });
      expect(h.body.party.map((c: { id: string }) => c.id)).toContain(h.body.creature.id);
      expect((await api(s, 'POST', `/eggs/${r.egg.id}/hatch`, acc.access)).status).toBe(404);
      const history = (await api(s, 'GET', `/creature/${h.body.creature.id}/history`, acc.access)).body;
      expect(history.events[0]).toMatchObject({ kind: 'hatched', parents: [NIGHT_EGG.parent, NIGHT_EGG.parent] });
    } finally {
      s.time.advance(-NIGHT_EGG.restMs);
    }
    // and the next day's first win finds a new one
    expect(await find(t0 + DAY_MS)).not.toBeNull();
  }, 60_000);

  it('holds the first stage of what lives where the trainer has been or one zone further, rather one they miss; none in a challenge run', async () => {
    const pool = eggPool(content, new Set(['visited:mirevale', 'visited:mire_route']));
    expect(pool).toContain('mossling');
    for (const id of pool) {
      expect(content.species(id).legendary).toBe(false);
      const lives = (['mire_route', 'ash_route'] as const).some((z) => encounterTableFor(z)!.slots.some((x) => x.species === id || eggPool(content, new Set([`visited:${z}`])).includes(id)));
      expect(lives, id).toBe(true);
    }
    expect(pool.length).toBeLessThan(eggPool(content, new Set(['visited:mire_route', 'visited:ash_route', 'visited:tide_route', 'visited:galvan_route'])).length);
    let k = 0;
    const steps = { next: () => (k++ % 100) / 100 } as unknown as Parameters<typeof pickEgg>[2];
    const got = Array.from({ length: 100 }, () => pickEgg(['a', 'b'], new Set(['a']), steps));
    expect(got.filter((x) => x === 'b').length).toBeGreaterThan(80);
    const acc = await register(s);
    await s.repos.db.transaction((tx) => s.repos.progress.setFlags(tx, acc.id, ['challenge:nuzlocke'], new Date()));
    expect(await s.repos.db.transaction((tx) => findNightEgg(tx, s.repos, content, acc.id, 'mire_route', 'w', s.time.clock()))).toBeNull();
    expect(await s.repos.db.transaction((tx) => hatchNightEgg(tx, s.repos, content, acc.id, '00000000-0000-4000-8000-000000000000', s.time.clock()))).toBe('challenge');
  }, 60_000);
});

describe('raid companions', () => {
  it('a ghost stands at most as high as the giant and no lower than a local with its three best, a person of the world with three grown creatures', () => {
    const h = { id: 'x', zoneId: 'ash_route' as const, x: 0, z: 0, boss: { species: 'moblaze', level: 26, hpMultiplier: 8 }, minBadges: 1, window: { utcHour: 0, minutes: 30 } };
    const rng = { next: () => 0.5, int: () => 0 } as unknown as Parameters<typeof personTeam>[3];
    const person = personTeam(content, ['flampling', 'pebfist'], h, rng);
    expect(person.length).toBeGreaterThanOrEqual(2);
    expect(person.every((c) => c.level === 23 && c.hp > 0)).toBe(true);
    const mk = (level: number, id: string) => ({ ...person[0]!, id, level, hp: 1 });
    const team = ghostTeam(content, [mk(12, 'a'), mk(60, 'b'), mk(24, 'c'), mk(20, 'd')], h);
    expect(team.map((c) => c.level)).toEqual([26, 24, 23]);
    expect(team.every((c) => c.hp > 1)).toBe(true);
  });
});

describe('the market stall and the jobs of the day', () => {
  it('sells the same three all day, one of them rare, once each, for money, into the box', async () => {
    const acc = await register(s);
    const day = dayKey(s.time.clock());
    const v = (await api(s, 'GET', '/marketplace/stall', acc.access)).body;
    const offers = stallFor(day, 0, STALL_ZONES.map((z) => encounterTableFor(z)!), (id) => content.species(id).legendary);
    expect(v).toMatchObject({ dayKey: day, offers: offers.map((o) => ({ ...o, sold: false })) });
    expect(v.nextAt % DAY_MS).toBe(0);
    const o = v.offers[2];
    await s.repos.db.transaction((tx) => s.repos.players.addMoney(tx, acc.id, 100_000));
    const before = (await api(s, 'GET', '/me', acc.access)).body.money as number;
    expect((await api(s, 'POST', '/marketplace/stall/buy', acc.access, { slot: 2, dayKey: '2020-01-01' })).body.code).toBe('stallGone');
    const b = await api(s, 'POST', '/marketplace/stall/buy', acc.access, { slot: 2, dayKey: day });
    expect(b.status).toBe(200);
    expect(b.body.stall.offers[2].sold).toBe(true);
    expect(b.body.inventoryDelta).toMatchObject({ money: before - o.price });
    expect(b.body.inventoryDelta.creaturesAdded[0]).toMatchObject({ speciesId: o.speciesId, level: o.level });
    expect((await api(s, 'POST', '/marketplace/stall/buy', acc.access, { slot: 2, dayKey: day })).body.code).toBe('stallGone');
    const me = (await api(s, 'GET', '/me', acc.access)).body;
    expect(me.flags).toContain(stallFlag(day, 2));
    const poor = await register(s);
    await s.repos.db.transaction(async (tx) => s.repos.players.addMoney(tx, poor.id, -(await s.repos.players.byId(tx, poor.id))!.money));
    expect((await api(s, 'POST', '/marketplace/stall/buy', poor.access, { slot: 0, dayKey: day })).body.code).toBe('InsufficientFunds');
  }, 60_000);

  it('every day and at every badge there are three, never a legendary, dearer the rarer and the higher', () => {
    const tables = STALL_ZONES.map((z) => encounterTableFor(z)!);
    const seen = new Set<string>();
    for (let d = 0; d < 60; d++) {
      for (const badges of [0, 2, 4, 8]) {
        const o = stallFor(`2027-01-${d}`, badges, tables, (id) => content.species(id).legendary);
        expect(new Set(o.map((x) => x.speciesId)).size).toBe(3);
        for (const x of o) {
          expect(content.species(x.speciesId).legendary).toBe(false);
          expect(x.price).toBeGreaterThanOrEqual(500);
          seen.add(x.speciesId);
        }
      }
    }
    expect(seen.has('wraithtide')).toBe(true);
    expect(DAILY_SWARMS).toHaveLength(7);
  });

  it('no job of the day waits for somebody else to be online', () => {
    expect(metricOf({ kind: 'raidClear' })).toBe('pvpBattles');
    expect(metricOf({ kind: 'stall' })).toBe('tradesCompleted');
    for (const m of DAILY_MISSIONS.filter((x) => x.metric === 'pvpBattles' || x.metric === 'tradesCompleted')) expect(m.title).toMatch(/raid|stall/);
  });

  it('a cleared dream pays by the badges, and no Big Nugget', () => {
    expect([1, 4, 8].map((b) => dreamRewardFor([1, 2, 3, 4], b).money)).toEqual([2340, 4680, 7800]);
    expect(dreamPayShare(0)).toBe(0.2);
    expect(dreamRewardFor([4], 8).items).toEqual({ rarecandy: 1 });
  });
});
