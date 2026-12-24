/**
 * The first hour on the server (.design/first-hour.md): the First Day checklist from `POST /start` to the partner chosen
 * at its end, the evolution and full-team milestones, and quests that open after their moment has passed.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { FIRST_DAY, quest, visitedFlag } from '@ewa/content';
import { newCreature } from '../src/game/creatures';
import { advanceQuests, catchUpQuests, provenCount, wantedSpecies } from '../src/game/quests';
import { dailyLogin } from '../src/liveops/login';
import { DAY_MS } from '../src/liveops/schedule';
import { api, content, register, startServer } from './helpers';
import type { Account, TestServer } from './helpers';

let s: TestServer;
beforeAll(async () => {
  s = await startServer();
}, 120_000);
afterAll(async () => {
  await s?.stop();
}, 60_000);

const progress = (acc: Account, id: string) => s.repos.db.transaction((tx) => s.repos.progress.quest(tx, acc.id, id));
const done = async (acc: Account, id: string): Promise<string[]> => (await progress(acc, id)).filter((r) => r.done).map((r) => r.objectiveId).sort();
async function finish(acc: Account, id: string): Promise<void> {
  await s.repos.db.transaction(async (tx) => {
    for (const o of quest(id).objectives) await s.repos.progress.advance(tx, acc.id, id, o.id, 'count' in o.objective ? o.objective.count : 1, true);
  });
}
const claim = (acc: Account, body: { readonly questId: string; readonly choice?: string }) => api(s, 'POST', '/quests/claim', acc.access, body);

describe('First Day', () => {
  it('is claimed with a partner of the three, once, and never without a choice', async () => {
    const acc = await register(s);
    expect((await claim(acc, { questId: FIRST_DAY.id, choice: 'glimfin' })).status).toBe(409);
    await finish(acc, FIRST_DAY.id);
    for (const choice of [undefined, 'astaroth']) {
      const no = await claim(acc, { questId: FIRST_DAY.id, ...(choice === undefined ? {} : { choice }) });
      expect(no.status).toBe(400);
      expect(no.body.code).toBe('choiceNeeded');
    }
    const ok = await claim(acc, { questId: FIRST_DAY.id, choice: 'glimfin' });
    expect(ok.status).toBe(200);
    expect(ok.body.creaturesAdded).toMatchObject([{ speciesId: 'glimfin', level: 17 }]);
    expect((await claim(acc, { questId: FIRST_DAY.id, choice: 'cindercap' })).status).toBe(409);
  });

  it('counts the road as it is walked, the team by its size', async () => {
    const acc = await register(s);
    await s.repos.db.transaction((tx) => advanceQuests(tx, s.repos, acc.id, [{ kind: 'win', format: 'wild' }, { kind: 'catch', species: 'mossling' }, { kind: 'party', size: 2 }]));
    expect(await done(acc, FIRST_DAY.id)).toEqual(['catch', 'wild']);
    await s.repos.db.transaction((tx) => advanceQuests(tx, s.repos, acc.id, [{ kind: 'flags', flags: ['met_wynn', 'met_sable'] }, { kind: 'party', size: 4 }, { kind: 'badge', badge: 'bloom' }]));
    expect(await done(acc, FIRST_DAY.id)).toEqual(['bloom', 'catch', 'sable', 'team', 'wild', 'wynn']);
    expect(await done(acc, 'ach_badge_1')).toEqual(['bloom']);
    expect((await progress(acc, 'ach_team_6'))[0]).toMatchObject({ count: 4, done: false });
  });
});

describe('the evolution milestone', () => {
  it('rides the evolve answer', async () => {
    const acc = await register(s);
    const line = content.species('bramblecub').evolution as { into: string; atLevel: number };
    const c = await s.repos.db.transaction((tx) => s.repos.creatures.insert(tx, newCreature(content, 'bramblecub', line.atLevel, { ownerId: acc.id }), { kind: 'party', index: 4 }));
    const res = await api(s, 'POST', `/creature/${c.id}/evolve`, acc.access, { into: line.into });
    expect(res.status).toBe(200);
    expect(res.body.questProgress).toContainEqual({ questId: 'ach_evolve_1', objectiveId: 'evolve', count: 1, done: true });
  });
});

describe('a quest that opens late', () => {
  it('reads what the save already proves, and leaves the rest to be played', () => {
    const held = { flags: new Set(['met_sable', 'trainer:ash_route.kindler:beaten', visitedFlag('mire_route')]), badges: new Set(['ember']), caught: new Set(['fennorange']), party: 3, witnessed: 14 };
    expect(provenCount({ kind: 'earnBadge', badge: 'ember' }, held)).toBe(1);
    expect(provenCount({ kind: 'earnBadge', badge: 'bloom' }, held)).toBe(0);
    expect(provenCount({ kind: 'flag', flag: 'badge:ember' }, held)).toBe(1);
    expect(provenCount({ kind: 'defeatTrainer', trainerId: 'ash_route.kindler' }, held)).toBe(1);
    expect(provenCount({ kind: 'reachZone', zoneId: 'mire_route' }, held)).toBe(1);
    expect(provenCount({ kind: 'catchSpecific', species: 'fennorange' }, held)).toBe(1);
    expect(provenCount({ kind: 'partySize', count: 6 }, held)).toBe(3);
    expect(provenCount({ kind: 'winBattles', format: 'wild', count: 10 }, held)).toBe(0);
    expect(provenCount({ kind: 'catchSpecies', count: 20 }, held)).toBe(14);
  });

  it('The Ember Yard is not a dead end for a player who won the badge first: the claim before it opens it finished', async () => {
    const acc = await register(s);
    const now = new Date();
    await finish(acc, 'q01_first_witness');
    await claim(acc, { questId: 'q01_first_witness' });
    await finish(acc, 'q02_thin_hedgerow');
    await s.repos.db.transaction(async (tx) => {
      await s.repos.progress.awardBadge(tx, acc.id, 'ember', now);
      await s.repos.progress.setFlags(tx, acc.id, ['trainer:ash_route.kindler:beaten'], now);
      await s.repos.progress.markCaught(tx, acc.id, 'fennorange', false, now);
    });
    const res = await claim(acc, { questId: 'q02_thin_hedgerow' });
    expect(res.body.questProgress.filter((p: { questId: string; done: boolean }) => p.questId === 'q03_ember_yard' && p.done)).toHaveLength(quest('q03_ember_yard').objectives.length);
    expect((await claim(acc, { questId: 'q03_ember_yard' })).status).toBe(200);
  });

  it('"bring your count to twenty" starts from the catches of the whole journey, not from the day it was asked', async () => {
    const acc = await register(s);
    const now = new Date();
    const chain = ['q01_first_witness', 'q02_thin_hedgerow', 'q03_ember_yard', 'q04_drowned_harbour', 'q05_static_at_midnight'];
    await s.repos.db.transaction((tx) => s.repos.progress.advance(tx, acc.id, 'ach_catch_200', 'catch', 14, false));
    for (const id of chain) await finish(acc, id);
    for (const id of chain.slice(0, -1)) expect((await claim(acc, { questId: id })).status).toBe(200);
    const res = await claim(acc, { questId: chain[chain.length - 1]! });
    expect(res.body.questProgress).toContainEqual({ questId: 'q06_the_deep_cut', objectiveId: 'witness_30', count: 14, done: false });
    // and the next catches go on from there
    const events = Array.from({ length: 6 }, () => ({ kind: 'catch' as const, species: 'pebfist' }));
    const touched = await s.repos.db.transaction((tx) => advanceQuests(tx, s.repos, acc.id, events, now.getTime()));
    expect(touched).toContainEqual({ questId: 'q06_the_deep_cut', objectiveId: 'witness_30', count: 20, done: true });
    expect(await s.repos.db.transaction((tx) => wantedSpecies(tx, s.repos, acc.id))).toContain('yahit');
  });

  it('a badge won before it had a present gives it at the next login; a TM already owned is not added twice', async () => {
    const acc = await register(s);
    const now = new Date();
    await s.repos.db.transaction(async (tx) => {
      for (const b of ['bloom', 'ember', 'current'] as const) await s.repos.progress.awardBadge(tx, acc.id, b, now);
      await s.repos.inventory.addMany(tx, acc.id, { 'tm:Body Slam': 1 });
      await dailyLogin(tx, s.repos, acc.id, Date.now() + DAY_MS);
    });
    const karn = await claim(acc, { questId: 'ach_badge_2' });
    expect(karn.status).toBe(200);
    expect(karn.body.inventory['tm:Body Slam']).toBe(1);
    expect((await claim(acc, { questId: 'ach_badge_3' })).body.inventory['tm:Scald']).toBe(1);
  });

  it('a save that was stuck is mended by the next daily login, once', async () => {
    const acc = await register(s);
    await s.repos.db.transaction((tx) => s.repos.progress.awardBadge(tx, acc.id, 'bloom', new Date()));
    const g = await s.repos.db.transaction((tx) => dailyLogin(tx, s.repos, acc.id, Date.now() + DAY_MS));
    expect(g!.questProgress).toContainEqual({ questId: 'ach_badge_1', objectiveId: 'bloom', count: 1, done: true });
    expect(await s.repos.db.transaction((tx) => catchUpQuests(tx, s.repos, acc.id))).toEqual([]);
  });
});
