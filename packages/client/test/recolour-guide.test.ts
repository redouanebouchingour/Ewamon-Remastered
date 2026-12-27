/** Bringing the colour back, as the guide tells it (src/guide/recolour.ts, sides.ts, objective.ts), the card that announces it, its quests in the journal and its scenes. */
import { beforeEach, describe, expect, it } from 'vitest';
import {
  BADGE_ORDER, LEAGUE, QUESTS, RECOLOUR_LAST, RECOLOUR_LAST_QUEST, RECOLOUR_LIST_FLAG, RECOLOUR_PLACES, RECOLOUR_SCENE_IDS, SCENES, STORY, beatDoneFlag, colourFlag, colourFriendFlag, colourSpotFlag, zone as zoneDef,
} from '@ewa/content';
import type { ZoneId } from '@ewa/content';
import { memoriesOf } from '../src/cutscene/memories';
import { questOffered } from '../src/data/quests';
import { POINTERS } from '../src/data/unlocks';
import { CHALLENGES } from '../src/guide/champion';
import { objectiveFor, objectivePlace } from '../src/guide/objective';
import { colourLine, homesOf, isMissing } from '../src/guide/recolour';
import { PathField } from '../src/guide/route';
import { pickSide, sidesFor } from '../src/guide/sides';
import { useMomentsStore } from '../src/state/moments';
import { useSessionStore } from '../src/state/session';
import type { Progression } from '../src/state/session';
import { maxHpOf } from '../src/data/content';
import { creature, meFixture } from './fixtures';

const CHAMPION = [...STORY.flatMap((b) => [...b.set, beatDoneFlag(b.id)]), ...LEAGUE.flatMap((l) => l.setsFlags)];
const ROAD = CHALLENGES.map((c) => c.flag);
const LIST = [...CHAMPION, RECOLOUR_LIST_FLAG];
const FIVE = RECOLOUR_PLACES.map((p) => colourFlag(p.zoneId));
const fit = (() => { const c = creature('glimfin', { level: 90 }); return { ...c, hp: maxHpOf(c) }; })();
const save = (flags: string[], over: Partial<Progression> = {}): Progression => ({ badges: [...BADGE_ORDER], trainerExp: 0, trainerLevel: 1, rating: 1000, dexSeen: [], dexCaught: [], dexAlpha: [], flags, quests: {}, questsClaimed: [], missions: [], ...over });
const NOON = Date.UTC(2026, 11, 27, 12);
const near = (zoneId: ZoneId, flags: string[], over: Partial<Progression> = {}) => sidesFor({ zoneId, now: NOON, progression: save(flags, over), inventory: { party: [fit], items: {} } }).filter((s) => s.id.startsWith('colour'));
const ask = (zoneId: ZoneId, flags: string[], o: { over?: Partial<Progression>; tracked?: string; at?: { x: number; z: number } } = {}) =>
  objectiveFor({ progression: save(flags, o.over), inventory: { party: [fit], box: [] }, tracked: o.tracked ?? null, zoneId, step: null, ...(o.at === undefined ? {} : { at: o.at }) });

describe('beside the road', () => {
  it('Quill has a question from the last scene in Solenne on, and nothing is said before it or anywhere else', () => {
    const quill = zoneDef('solenne').npcs.find((n) => n.id === 'solenne.bursar_quill')!;
    expect(near('solenne', CHAMPION)).toMatchObject([{ id: 'colour:list', title: 'Quill has a question for you', x: quill.x, z: quill.z }]);
    expect(near('solenne', CHAMPION.filter((f) => f !== 'new_column'))).toEqual([]);
    expect(near('ash_route', CHAMPION)).toEqual([]);
    expect(near('solenne', LIST)).toEqual([]);
  });

  it('names the nearest spot not called yet, in any of the five, then the one that stayed, once', () => {
    for (const p of RECOLOUR_PLACES) {
      const all = near(p.zoneId, LIST);
      expect(all).toHaveLength(4);
      for (const s of p.spots) expect(pickSide(all, s.x + 3, s.z, null)).toMatchObject({ x: s.x, z: s.z, title: expect.stringMatching(/^Call back [A-Z]/), note: 'it used to live here' });
      expect(near(p.zoneId, [...LIST, colourSpotFlag(p.zoneId, 2)]).map((s) => s.id)).toEqual([0, 1, 3].map((n) => `colour:${p.zoneId}:${n}`));
      expect(near(p.zoneId, [...LIST, colourFlag(p.zoneId)])).toMatchObject([{ id: `colour:${p.zoneId}:friend`, x: p.friend.x, z: p.friend.z }]);
      expect(near(p.zoneId, [...LIST, colourFlag(p.zoneId), colourFriendFlag(p.zoneId)])).toEqual([]);
    }
  });

  it('once the Dex has been read: who is in it goes first, and who is not is to be caught, with where it lives', () => {
    const all = near('ash_route', LIST, { dexResearch: {}, dexCaught: ['moflame'] });
    const [flampling] = RECOLOUR_PLACES[0]!.spots;
    expect(pickSide(all, flampling.x, flampling.z, null)!.title).toBe('Call back Moflame');
    expect(all.find((s) => s.title.endsWith('Flampling'))!.note).toBe('catch one first. Flampling lives on Ash Route by day');
    expect(isMissing('flampling', {}, null)).toBe(false); // not read yet: not known
    expect(isMissing('flampling', { dexResearch: {}, dexCaught: [] }, { party: [creature('flampling')] })).toBe(false);
  });

  it('Varn waits at the Observatory when all five are back, and not a place sooner', () => {
    expect(near(RECOLOUR_LAST, [...LIST, ...FIVE.slice(1)])).toEqual([]);
    expect(near(RECOLOUR_LAST, [...LIST, ...FIVE])).toMatchObject([{ id: 'colour:varn', title: 'Varn is waiting for you' }]);
    expect(near(RECOLOUR_LAST, [...LIST, ...FIVE, colourFlag(RECOLOUR_LAST)])).toEqual([]);
  });

  it('every spot can be walked to from the way in', () => {
    for (const p of RECOLOUR_PLACES) { const s = zoneDef(p.zoneId).spawn; for (const side of near(p.zoneId, LIST)) expect(new PathField(p.zoneId, side.x, side.z).distance(s.x, s.z), side.id).not.toBeNull(); }
  }, 60_000);
});

describe('the objective', () => {
  it('stays the Champion\'s road while that has a next name', () => {
    for (const z of ['solenne', 'ash_route', 'umbral_observatory'] as const) for (const flags of [CHAMPION, LIST, [...LIST, ...FIVE]]) expect(ask(z, flags)!.id, z).toMatch(/^road:/);
  });

  it('behind that road: Quill, the next place, its nearest spot, Varn, and then it is over', () => {
    expect(ask('forgewall', [...CHAMPION, ...ROAD])).toMatchObject({ title: 'Quill has a question for you', place: { zoneId: 'solenne' } });
    expect(ask('solenne', [...LIST, ...ROAD])).toMatchObject({ title: 'Bring the colour back to Ash Route', why: 'Go there and call back Flampling, Embrock, Coalette and Moflame.', place: { zoneId: 'ash_route', x: null }, count: { value: 0, target: 4 } });
    const [, embrock] = RECOLOUR_PLACES[0]!.spots;
    expect(ask('ash_route', [...LIST, ...ROAD], { at: { x: embrock.x + 9, z: embrock.z } })).toMatchObject({ title: 'Call back Embrock', place: { x: embrock.x, z: embrock.z, label: 'A grey Embrock' } });
    expect(ask('ash_route', [...LIST, ...ROAD, colourSpotFlag('ash_route', 1)], { at: embrock })).toMatchObject({ title: expect.not.stringContaining('Embrock'), count: { value: 1, target: 4 } });
    // the one that has been begun goes first
    expect(ask('solenne', [...LIST, ...ROAD, colourSpotFlag('marrowdig', 0)])!.title).toBe('Bring the colour back to Marrowdig');
    expect(ask('solenne', [...LIST, ...ROAD, ...FIVE])).toMatchObject({ title: 'Go to Varn at the Observatory', place: { zoneId: RECOLOUR_LAST } });
    expect(ask('solenne', [...LIST, ...ROAD, ...FIVE, colourFlag(RECOLOUR_LAST)])).toBeNull();
  });

  it('nobody left who is in the Dex: it leads to where one lives', () => {
    const o = ask('solenne', [...LIST, ...ROAD, ...[0, 1, 3].map((n) => colourSpotFlag('marrowdig', n))], { over: { dexResearch: {} } })!;
    expect(o).toMatchObject({ title: 'Catch a Caldermole', place: { zoneId: 'ash_route' }, count: { value: 3, target: 4 } });
    expect(o.why).toBe('You need one in your Dex to bring the colour back to Marrowdig. Coalette lives on Ash Route, and it grows up to be Caldermole.');
    // the way and the words name the same place
    for (const p of RECOLOUR_PLACES) for (const s of p.spots) expect(homesOf(s.species, p.zoneId), s.species).toHaveLength(1);
  });

  it('follows the quest the player tracks, before the road and in that place', () => {
    const quests = Object.fromEntries([...RECOLOUR_PLACES.map((p) => p.quest), RECOLOUR_LAST_QUEST].map((id) => [id, { list: { count: 1, done: true } }]));
    expect(ask('solenne', LIST, { tracked: 'q25_colour_marrowdig', over: { quests } })!.title).toBe('Bring the colour back to Marrowdig');
    expect(ask('solenne', LIST, { tracked: RECOLOUR_LAST_QUEST, over: { quests } })!.title).toBe('Bring the colour back to Ash Route');
    for (const q of QUESTS.filter((x) => quests[x.id] !== undefined)) for (const o of q.objectives) {
      const far = objectivePlace(o.objective, 'mirevale', new Set(LIST));
      expect(far, `${q.id} ${o.id}`).not.toBeNull();
      if (!FIVE.includes((o.objective as { flag: string }).flag)) expect(objectivePlace(o.objective, far!.zoneId, new Set(LIST)), `${q.id} ${o.id}`).toMatchObject({ x: expect.any(Number) });
    }
  });
});

describe('the journal, the card and the memories', () => {
  it('lists the six quests from the moment Quill has given the list', () => {
    const six = QUESTS.filter((q) => /^q2[2-7]_colour/.test(q.id));
    expect(six).toHaveLength(6);
    for (const q of six) {
      expect(questOffered(q, save(CHAMPION)), q.id).toBe(false);
      expect(questOffered(q, save(LIST, { quests: { [q.id]: { list: { count: 1, done: true } } } })), q.id).toBe(true);
      expect(questOffered(q, save(LIST, { questsClaimed: [q.id] })), q.id).toBe(true);
    }
  });

  beforeEach(() => { useMomentsStore.setState({ told: {}, account: null, queue: [], shown: null, lastUnlock: -Infinity, announced: [] }); useSessionStore.getState().clearSession(); });

  it('is announced once, as the last scene in Solenne ends', () => {
    const at = (flags: string[]) => { useSessionStore.getState().hydrateFromMe(meFixture({ flags, badges: [...BADGE_ORDER] })); useMomentsStore.getState().watch(useSessionStore.getState()); };
    const queued = () => useMomentsStore.getState().queue.filter((m) => m.id === 'road:colour');
    at(CHAMPION.filter((f) => f !== 'new_column'));
    expect(queued()).toEqual([]);
    at(CHAMPION);
    expect(queued()).toMatchObject([{ title: 'Five places are still grey', to: '/play/map' }]);
    expect(queued()[0]!.line).toContain('Quill');
    useMomentsStore.setState({ queue: queued() });
    expect(useMomentsStore.getState().next(NOON)!.id).toBe('road:colour');
    useMomentsStore.getState().dismiss();
    at(LIST);
    expect(queued()).toEqual([]);
    expect(POINTERS.find((p) => p.id === 'colour')!.when({ badges: 8, money: 0, items: {}, behind: 0, visited: () => true, flag: () => true })).toBe(false);
  });

  it('keeps the six scenes under one heading, each from the moment its place is back', () => {
    const group = (flags: string[]) => memoriesOf(new Set(flags)).find((g) => g.title === 'Bringing the colour back')!;
    const there = SCENES.filter((s) => RECOLOUR_SCENE_IDS.includes(s.id)).map((s) => s.id);
    expect(group(LIST)).toMatchObject({ scenes: [], total: there.length });
    expect(group([...LIST, colourFlag('tide_route')]).scenes.map((s) => s.id)).toEqual(there.filter((id) => id === 'colour_tide_route'));
    expect(group([...LIST, ...FIVE, colourFlag(RECOLOUR_LAST)]).scenes).toHaveLength(there.length);
  });

  it('the map\'s card knows the last place waits for the other five', () => {
    expect(colourLine(RECOLOUR_LAST, new Set(CHAMPION))).toBe('Still grey. Bring back the other five first');
    expect(colourLine(RECOLOUR_LAST, new Set([...LIST, ...FIVE]))).toBe('Still grey. Varn is waiting for you there');
    expect(colourLine('the_rift', new Set(LIST))).toBeNull();
    expect(colourLine('ash_route', new Set())).toBeNull();
  });
});
