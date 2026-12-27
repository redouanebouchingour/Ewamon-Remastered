// @vitest-environment jsdom
/** From the fourth badge to the title and on (.design/third-hour.md): the league hall, the Champion's road, the long ways, the riddles of a hall, the map's mark. */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BADGE_ORDER, LEAGUE, QUESTS, RECOLOUR_FLAG_IDS, STORY, beatDoneFlag, interiorWarps, visitedFlag } from '@ewa/content';
import type { ZoneId } from '@ewa/content';
import { CHALLENGES, RIFT_ORB, nextChallenge } from '../src/guide/champion';
import { objectiveFor, objectivePlace } from '../src/guide/objective';
import { RIDDLE_MS, useGuideStore } from '../src/guide/state';
import { jumpTo } from '../src/guide/zones';
import { maxHpOf } from '../src/data/content';
import { questOffered, storyQuests } from '../src/data/quests';
import { __setWorldSessionForTests } from '../src/net/WorldSession';
import type { WorldSession } from '../src/net/WorldSession';
import { MapScreen } from '../src/screens/MapScreen';
import { useMomentsStore } from '../src/state/moments';
import { useSessionStore } from '../src/state/session';
import type { Progression } from '../src/state/session';
import { useTutorialStore } from '../src/state/tutorial';
import { GuideCard, GuideDriver } from '../src/world/GuideCard';
import { PLAYER_ID, creature, meFixture } from './fixtures';

const beats = (n: string): string[] => STORY.slice(0, STORY.findIndex((b) => b.id === n) + 1).flatMap((b) => [...b.set, beatDoneFlag(b.id)]);
const TOWNS = (['mirevale', 'cinderhold', 'saltmourn', 'stormrook', 'marrowdig', 'vesperveil', 'forgewall', 'skyrend', 'solenne'] as const).map((z) => visitedFlag(z));
const CHARGED = [...beats('wardens_charge'), ...TOWNS];
const won = (id: string): readonly string[] => LEAGUE.find((l) => l.id === id)!.setsFlags;
const CHAMPION = [...beats('rift_edge'), ...TOWNS, ...LEAGUE.flatMap((l) => l.setsFlags)];
const fit = (level: number) => {
  const c = creature('glimfin', { level });
  return { ...c, hp: maxHpOf(c) };
};
const ask = (flags: string[], level: number, zoneId: ZoneId = 'solenne') => {
  const progression: Progression = { badges: [...BADGE_ORDER], trainerExp: 0, trainerLevel: 1, rating: 1000, dexSeen: [], dexCaught: [], dexAlpha: [], flags, quests: {}, questsClaimed: [], missions: [] };
  return objectiveFor({ progression, inventory: { party: [fit(level)] }, tracked: null, zoneId, step: null });
};

describe('the league hall', () => {
  it('has a word for each of the four fights, and for a team that is not up to one', () => {
    expect(ask(CHARGED, 58)).toMatchObject({ id: 'league:veil', title: 'Challenge Warden Veil', place: { zoneId: 'solenne', interior: 'solenne.league' } });
    const last = [...CHARGED, ...won('veil'), ...won('aurelia'), ...won('kirei')];
    expect(ask(last, 58)).toMatchObject({ id: 'league:zeon' });
    // not the capital's park ten levels under it: nobody here answers her, and somebody who does lives one zone west
    expect(ask(CHARGED, 45)).toMatchObject({ id: 'train:veil', place: { zoneId: 'eclipse_shrine' }, count: { value: 45 } });
  });

  it('comes before a scene on the other side of the world, for a save that went to the Spire first', () => {
    expect(ask(CHARGED.filter((f) => f !== beatDoneFlag('restore_the_grove')), 58)!.id).toBe('league:veil');
  });
});

describe('the Champion\'s road', () => {
  it('starts as the credits end, easiest first, and says how much of it there is', () => {
    const o = ask(CHAMPION, 58)!;
    expect(o).toMatchObject({ id: 'road:legend:raikitsune', count: { value: 0, target: CHALLENGES.length } });
    expect(o.why).toContain('Lv 30');
    const some = [...CHAMPION, 'leg_raikitsune', 'leg_bankaiser'];
    expect(ask(some, 58)).toMatchObject({ id: 'road:legend:sunjaw', place: { zoneId: 'ash_route' }, count: { value: 2 } });
    expect(ask(some, 58, 'ash_route')!.place).toMatchObject({ x: expect.any(Number), label: 'A legendary Ewamon' });
    // behind the last name wait the grey places, and behind those nothing
    expect(ask([...CHAMPION, ...CHALLENGES.map((c) => c.flag)], 80)!.id).toBe('colour:list');
    expect(ask([...CHAMPION, ...CHALLENGES.map((c) => c.flag), ...RECOLOUR_FLAG_IDS], 80)).toBeNull();
    // where the credits end lies an orb that never misses
    expect(ask(CHAMPION, 58, 'the_rift')).toMatchObject({ id: 'road:orb', place: { zoneId: 'the_rift', label: 'Aether Orb' } });
    expect(ask([...CHAMPION, RIFT_ORB.flag], 58, 'the_rift')!.id).toBe('road:legend:raikitsune');
  });

  it('is not there before the title', () => {
    expect(nextChallenge('solenne', new Set(CHARGED), new Set())).toBeNull();
  });

  it('every name has a place, and the first fight after the title is one a new Champion can take', () => {
    for (const c of CHALLENGES) expect(objectivePlace({ kind: 'flag', flag: c.flag }, c.zoneId, new Set(CHAMPION)), c.id).toMatchObject({ zoneId: c.zoneId, x: expect.any(Number) });
    expect(CHALLENGES.filter((c) => c.level <= 62).length).toBeGreaterThanOrEqual(9);
  });
});

describe('long ways', () => {
  it('offers the town that saves the walk, only one the player has stood in, and not for a stroll', () => {
    const all = new Set<string>(['mirevale', 'cinderhold', 'solenne']);
    expect(jumpTo('solenne', 'mire_route', all)).toEqual({ town: 'mirevale', hops: 2 });
    expect(jumpTo('solenne', 'mire_route', new Set(['solenne']))).toBeNull();
    expect(jumpTo('mirevale', 'ash_route', all)).toBeNull();
  });
});

describe('the journal', () => {
  it('does not tell a new trainer how it ends', () => {
    const none = { quests: {}, questsClaimed: [] };
    const listed = storyQuests().filter((q) => questOffered(q, none)).map((q) => q.id);
    for (const id of ['q11_first_night', 'q14_harmonic_cycle', 'q15_divided_core', 'q16_hands_word_name', 'q17_second_climb']) expect(listed).not.toContain(id);
    expect(listed).toEqual(expect.arrayContaining(['q01_first_witness', 'q06_the_deep_cut', 'q10_restore_the_grove']));
    const champion = { quests: { q17_second_climb: { champion: { count: 1, done: true } } }, questsClaimed: [] };
    expect(questOffered(QUESTS.find((q) => q.id === 'q17_second_climb')!, champion)).toBe(true);
  });
});

describe('as the credits end', () => {
  it('the title pays by itself, and the road, the tower and the shrine\'s count are told', () => {
    const watch = (): void => useMomentsStore.getState().watch(useSessionStore.getState());
    useMomentsStore.setState({ told: {}, account: null, queue: [], shown: null });
    useSessionStore.getState().clearSession();
    useSessionStore.getState().hydrateFromMe(meFixture({ flags: CHARGED, party: [fit(58)] }));
    watch();
    useSessionStore.setState((s) => ({ progression: { ...s.progression!, flags: CHAMPION, quests: { ach_champion: { zeon: { count: 1, done: true } } } } }));
    watch();
    const ids = useMomentsStore.getState().queue.map((m) => m.id);
    expect(ids[0]).toBe('ach_champion');
    expect(ids).toEqual(expect.arrayContaining(['road:champion', 'road:tower', 'road:witness']));
  });
});

describe('on the screen', () => {
  const me = { x: 0, z: 0 };
  const send = vi.fn();
  const world = { zoneId: 'vesperveil' as ZoneId, selfId: PLAYER_ID, send, room: { state: { players: { get: (id: string) => (id === PLAYER_ID ? me : undefined) } } } };
  const tick = (ms = 600): void => act(() => void vi.advanceTimersByTime(ms));
  const save = (flags: string[], badges: number, zoneId: ZoneId): void => {
    useSessionStore.getState().hydrateFromMe(meFixture({ flags, party: [fit(40)] }));
    useSessionStore.setState((s) => ({ progression: { ...s.progression!, badges: BADGE_ORDER.slice(0, badges) }, zoneId }));
    world.zoneId = zoneId;
  };
  beforeEach(() => {
    vi.useFakeTimers();
    send.mockClear();
    __setWorldSessionForTests(world as unknown as WorldSession);
    useSessionStore.getState().clearSession();
    useTutorialStore.getState().finish(PLAYER_ID);
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 404 })));
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('in Vesperveil\'s hall: the medium first, then the rune by name, and after a while by arrow', () => {
    save(beats('grove_gone'), 5, 'vesperveil');
    const door = interiorWarps('vesperveil').find((w) => w.id === 'vesperveil.gym.in')!;
    Object.assign(me, { x: door.toX, z: door.toZ });
    render(<MemoryRouter><GuideDriver /><GuideCard /></MemoryRouter>);
    tick();
    expect(screen.getByTestId('guide-where').textContent).toMatch(/\d+ m.*Medium Orla/);
    useSessionStore.setState((s) => ({ progression: { ...s.progression!, flags: [...s.progression!.flags, 'trainer:vesperveil.gym.t1:beaten'] } }));
    tick();
    expect(screen.getByTestId('guide-where').textContent).toBe('Look for a rune on the floor');
    tick(RIDDLE_MS);
    expect(screen.getByTestId('guide-where').textContent).toMatch(/\d+ m.*a rune on the floor/);
  });

  it('one press goes to the town near the goal, and the map marks it', () => {
    save([...beats('permanence_notice'), ...TOWNS], 8, 'solenne');
    Object.assign(me, { x: -50, z: 0 });
    render(<MemoryRouter><GuideDriver /><GuideCard /></MemoryRouter>);
    tick();
    render(<MemoryRouter><MapScreen /></MemoryRouter>);
    expect(useGuideStore.getState().objective!.id).toBe('beat:restore_the_grove');
    // on the card, and on the map beside the goal nobody can travel to
    expect(screen.getAllByRole('button', { name: 'Travel to Mirevale' })).toHaveLength(2);
    fireEvent.click(screen.getAllByRole('button', { name: 'Travel to Mirevale' })[0]!);
    expect(send).toHaveBeenCalledWith('fastTravel', { zoneId: 'mirevale' });
    expect(screen.getByText('Objective: Talk to Prof. Wynn')).toBeTruthy();
  });
});
