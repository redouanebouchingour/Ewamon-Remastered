// @vitest-environment jsdom
/**
 * The first hour in the client (.design/first-hour.md): systems that open one at a time, the moments that say so and pay,
 * the First Day with its choice of a partner, and the card for a player who comes back.
 */
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FIRST_DAY } from '@ewa/content';
import { setWorldBoot } from '../src/app/bootProgress';
import { NAV } from '../src/app/TopBar';
import { __resetApiForTests, storeTokens } from '../src/net/api';
import { UNLOCKS, UNLOCKS_SINCE, lockedPanels } from '../src/data/unlocks';
import { FirstDayCard } from '../src/screens/FirstDayCard';
import { UNLOCK_GAP_MS, useMomentsStore } from '../src/state/moments';
import { BACK_HOURS, awayText, useReturnStore } from '../src/state/returnVisit';
import { applyProgressionDelta, toProgressionDelta, useSessionStore } from '../src/state/session';
import { useTutorialStore } from '../src/state/tutorial';
import { useUiStore } from '../src/state/ui';
import { MOMENT_MS, MomentCard } from '../src/world/MomentCard';
import { ReturnCard } from '../src/world/ReturnCard';
import { NEW_MAX, editionTold } from '../src/data/whatsNew';
import { PLAYER_ID, creature, inOneHour, json, makeJwt, meFixture } from './fixtures';

const NEW = new Date(UNLOCKS_SINCE + 3_600_000).toISOString();
const HOUR = 3_600_000;
const claims: unknown[] = [];
const quest = (id: string, ...objectives: [string, number][]) => ({ id, claimed: false, progress: objectives.map(([o, count]) => ({ questId: id, objectiveId: o, count, done: true })) });
const enter = (over: Parameters<typeof meFixture>[0] = {}): void => act(() => useSessionStore.getState().hydrateFromMe(meFixture({ createdAt: NEW, trainerLevel: 1, ...over })));
const locked = (): string[] => [...lockedPanels(useSessionStore.getState()).keys()];
const tick = (ms: number): Promise<void> => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(UNLOCKS_SINCE + 2 * HOUR);
  claims.length = 0;
  setWorldBoot({ ready: true, label: 'Ready', loadedBytes: null, totalBytes: null });
  localStorage.clear();
  __resetApiForTests();
  useSessionStore.getState().clearSession();
  useMomentsStore.setState({ told: {}, account: null, queue: [], shown: null, lastUnlock: -Infinity });
  useReturnStore.getState().close();
  useUiStore.setState({ dialogue: null, battle: null, prompts: [] });
  storeTokens(makeJwt(inOneHour()), 'r1');
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    if (url.includes('/quests/claim')) {
      const body = JSON.parse(String(init?.body)) as { questId: string };
      claims.push(body);
      return json({ inventory: { spark_orb: 15 }, money: 3200, creaturesAdded: [], questProgress: [] });
    }
    if (url.includes('/world/rumours/')) return json({ zoneId: 'mirevale', town: 'Mirevale', day: '2026-12-24', facts: [{ id: 'swarm:x', kind: 'swarm', text: 'Bloomsprite are all over Mire Route today.', zoneId: null, speciesId: null, type: null }] });
    return json({ message: 'no', error: 'Not Found', statusCode: 404 }, 404);
  }));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('systems open one at a time', () => {
  it('a new trainer starts with the basics; each step of the road opens what belongs to it', () => {
    enter();
    const start = NAV.map((n) => n.to).filter((to) => !locked().includes(to));
    expect(start).toEqual(['/play/party', '/play/bag', '/play/map', '/play/quests', '/play/professor', '/play/social', '/play/profile', '/play/settings']);
    enter({ party: [creature('glimfin'), creature('mossling')] });
    expect(locked()).not.toContain('/play/dex');
    expect(locked()).toContain('/play/box');
    enter({ flags: ['met_sable'], badges: ['bloom'] });
    expect(locked()).not.toContain('/play/dreamrift');
    expect(locked()).toContain('/play/den');
    enter({ badges: ['bloom', 'ember', 'current', 'circuit'], flags: ['met_sable'], party: Array.from({ length: 6 }, () => creature('mossling')) });
    // one page waits for the title
    expect(locked()).toEqual(['/play/champion']);
    enter({ badges: ['bloom', 'ember', 'current', 'circuit'], flags: ['met_sable', 'champion:zeon:beaten'], party: Array.from({ length: 6 }, () => creature('mossling')) });
    expect(locked()).toEqual([]);
  });

  it('every closed panel is a real one, and an account from before keeps everything', () => {
    for (const u of UNLOCKS) expect(NAV.some((n) => n.to === u.to), u.to).toBe(true);
    enter({ createdAt: '2026-09-20T10:00:00.000Z' });
    expect(locked()).toEqual([]);
  });
});

describe('moments', () => {
  const mount = () => render(<MemoryRouter initialEntries={['/play']}><MomentCard /></MemoryRouter>);

  it('says nothing about what was there already, then celebrates the first catch, pays it, and opens the Dex after it', async () => {
    enter();
    mount();
    await tick(3000);
    expect(screen.queryByTestId('moment-card')).toBeNull();
    enter({ party: [creature('glimfin'), creature('mossling', { caughtAt: { zoneId: 'mire_route', at: Date.now() } })], quests: [quest('ach_catch_1', ['catch', 1])] });
    await tick(2000);
    const card = screen.getByTestId('moment-card');
    expect(card.textContent).toContain('Your first catch');
    expect(card.textContent).toContain('You caught Mossling');
    expect(claims).toEqual([{ questId: 'ach_catch_1' }]);
    expect(card.textContent).toContain('+200');
    // the Dex is on this card, not on one of its own; the shop is told in a town, not in the wood
    expect(card.textContent).toContain('Its page in the Dex');
    expect(screen.getByRole('button', { name: 'See its page' })).toBeTruthy();
    act(() => useSessionStore.getState().setZone('mire_route'));
    await tick(MOMENT_MS + UNLOCK_GAP_MS);
    expect(screen.queryByTestId('moment-card')).toBeNull();
    act(() => useSessionStore.getState().setZone('mirevale'));
    await tick(2000);
    expect(screen.getByTestId('moment-card').textContent).toContain('Shop');
    fireEvent.click(screen.getByRole('button', { name: 'Later' }));
    await tick(UNLOCK_GAP_MS + 5000);
    expect(screen.queryByTestId('moment-card')).toBeNull();
    expect(claims).toHaveLength(1);
  });

  it('waits for the world to be quiet, and a reload does not tell it twice', async () => {
    enter();
    const view = mount();
    await tick(1000);
    act(() => useUiStore.getState().setDialogue({ speaker: 'Mira', lines: ['The Bloom Badge.'], index: 0, targetId: 'x' }));
    act(() => applyProgressionDelta({ ...toProgressionDelta({ questProgress: [{ questId: 'ach_badge_1', objectiveId: 'bloom', count: 1, done: true }] }), badges: ['bloom'] }));
    await tick(5000);
    expect(screen.queryByTestId('moment-card')).toBeNull();
    act(() => useUiStore.getState().setDialogue(null));
    await tick(2000);
    expect(screen.getByTestId('moment-card').textContent).toContain('One of eight');
    view.unmount();
    // the badge was on the screen, the Dreamrift was still waiting: only that one is told after the reload
    act(() => useMomentsStore.setState({ queue: [], shown: null, account: null }));
    mount();
    await tick(3000);
    expect(screen.getByTestId('moment-card').textContent).not.toContain('One of eight');
    expect(useMomentsStore.getState().queue.map((m) => m.id)).not.toContain('ach_badge_1');
  });

  it('a finished quest pays by itself and names the next one, also on a save that never claimed it; one that gives a creature waits to be collected', async () => {
    const wins = quest('q13_unaligned_pup', ['wins_3', 3], ['witness_5', 5]);
    enter({ createdAt: '2026-11-01T10:00:00.000Z', badges: ['bloom', 'ember'], quests: [quest('q01_first_witness', ['reach_mire', 1], ['witness_3', 3])] });
    mount();
    await tick(2000);
    const card = screen.getByTestId('moment-card');
    expect(card.textContent).toContain('Catch Three Ewamon');
    expect(card.textContent).toContain('Next: By Day and by Night');
    expect(claims).toEqual([{ questId: 'q01_first_witness' }]);
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    act(() => applyProgressionDelta(toProgressionDelta({ questProgress: wins.progress })));
    await tick(2000);
    expect(screen.getByTestId('moment-card').textContent).toContain('Elemutt is waiting for you');
    expect(screen.getByRole('button', { name: 'Collect' })).toBeTruthy();
    expect(claims).toHaveLength(1);
  });

  it('waits for the loading screen to go', async () => {
    act(() => setWorldBoot({ ready: false, label: 'Loading', loadedBytes: null, totalBytes: null }));
    enter({ badges: ['bloom'], quests: [quest('q01_first_witness', ['reach_mire', 1], ['witness_3', 3])] });
    mount();
    await tick(20_000);
    expect(claims).toEqual([]);
    act(() => setWorldBoot({ ready: true, label: 'Ready', loadedBytes: null, totalBytes: null }));
    await tick(2000);
    expect(screen.getByTestId('moment-card').textContent).toContain('Catch Three Ewamon');
    expect(claims).toHaveLength(1);
  });

  it('each badge has its own card; of several at once only the last is told', async () => {
    enter({ badges: ['bloom'] });
    mount();
    await tick(1500);
    enter({ badges: ['bloom', 'ember', 'current'], quests: [quest('ach_badge_2', ['ember', 1]), quest('ach_badge_3', ['current', 1])] });
    await tick(2000);
    expect(screen.getByTestId('moment-card').textContent).toContain('Three of eight');
    expect(claims).toEqual([{ questId: 'ach_badge_3' }]);
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    await tick(3000);
    expect(claims).toHaveLength(1);
  });

  it('the road is told as it is reached, and never to somebody far past it', async () => {
    enter({ badges: ['bloom'] });
    mount();
    await tick(1500);
    enter({ badges: ['bloom'], flags: ['visited:cinderhold'] });
    await tick(2000);
    expect(screen.getByTestId('moment-card').textContent).toContain('Fast travel');
    act(() => useMomentsStore.setState({ told: { [PLAYER_ID]: [] }, queue: [], shown: null, lastUnlock: -Infinity }));
    enter({ createdAt: '2026-09-20T10:00:00.000Z', badges: ['bloom', 'ember', 'current', 'circuit', 'fault', 'wraith', 'anvil', 'ascend'], flags: ['visited:cinderhold', 'visited:saltmourn', 'visited:stormrook'] });
    expect(useMomentsStore.getState().queue.filter((m) => m.id.startsWith('road:'))).toEqual([]);
  });
});

describe('the First Day', () => {
  const p = (quests: Record<string, Record<string, { count: number; done: boolean }>>) => ({ quests, questsClaimed: [] as string[] });
  const fetcher = { busy: () => false, submit: vi.fn() } as unknown as Parameters<typeof FirstDayCard>[0]['fetcher'];

  it('lists the road, then offers the three partners, and claims with the one picked', () => {
    enter({ party: [creature('glimfin')] });
    const view = render(<FirstDayCard p={p({ [FIRST_DAY.id]: { wynn: { count: 1, done: true }, three: { count: 2, done: false } } })} fetcher={fetcher} />);
    const card = screen.getByTestId('first-day');
    expect(card.textContent).toContain('1 / 7');
    expect(card.textContent).toContain('2 / 3');
    expect(within(card).queryAllByRole('radio')).toHaveLength(0);
    view.rerender(<FirstDayCard p={p({ [FIRST_DAY.id]: Object.fromEntries(FIRST_DAY.objectives.map((o) => [o.id, { count: 9, done: true }])) })} fetcher={fetcher} />);
    const partners = within(screen.getByTestId('first-day')).getAllByRole('radio');
    expect(partners.map((b) => b.textContent!.includes('Already with you'))).toEqual([false, true, false]);
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Choose one' }).disabled).toBe(true);
    fireEvent.click(partners[2]!);
    fireEvent.click(screen.getByRole('button', { name: 'Walk with Cindercap' }));
    expect(fetcher.submit).toHaveBeenCalledWith({ intent: 'claim', questId: FIRST_DAY.id, choice: 'cindercap' });
  });
});

describe('coming back', () => {
  it('after a few hours: the news, what is ready, and it leaves on its own word; not after a short break', async () => {
    editionTold(PLAYER_ID);
    enter({ flags: ['met_wynn'], badges: ['bloom'], quests: [quest('ach_catch_1', ['catch', 1])] });
    useTutorialStore.getState().finish(PLAYER_ID);
    render(<MemoryRouter initialEntries={['/play']}><ReturnCard /></MemoryRouter>);
    const now = Date.now();
    act(() => useReturnStore.getState().arrived(now - HOUR, now, 'mirevale'));
    expect(screen.queryByTestId('return-card')).toBeNull();
    act(() => useReturnStore.getState().arrived(now - (BACK_HOURS + 20) * HOUR, now, 'mirevale'));
    await tick(50);
    const card = screen.getByTestId('return-card');
    expect(card.textContent).toContain('a day away');
    expect(card.textContent).toContain('Bloomsprite are all over Mire Route today.');
    expect(within(card).getByRole('link', { name: /1 reward to claim/ }).getAttribute('href')).toBe('/play/quests');
    expect(within(card).getByRole('link', { name: /new dream/ })).toBeTruthy();
    // a Lv 5 team is not sent to a raid
    expect(within(card).queryByRole('link', { name: /Raid/ })).toBeNull();
    fireEvent.click(within(card).getByRole('button', { name: 'Off we go' }));
    expect(screen.queryByTestId('return-card')).toBeNull();
    expect([awayText(5 * HOUR), awayText(30 * HOUR), awayText(80 * HOUR)]).toEqual(['5 hours', 'a day', '3 days']);
  });

  it('the first time after a release it tells what is new instead of the news of the day, and never again', async () => {
    localStorage.clear();
    enter({ flags: ['met_wynn'], badges: ['bloom'], quests: [quest('ach_catch_1', ['catch', 1])] });
    useTutorialStore.getState().finish(PLAYER_ID);
    render(<MemoryRouter initialEntries={['/play']}><ReturnCard /></MemoryRouter>);
    const now = Date.now();
    const back = async (): Promise<HTMLElement> => { act(() => useReturnStore.getState().arrived(now - 30 * HOUR, now, 'mirevale')); await tick(50); return screen.getByTestId('return-card'); };
    const card = await back();
    expect(card.textContent).toContain('New since you were here');
    expect(card.textContent).toContain('You can make your own ring for your orbs, on an anvil in Cinderhold.');
    expect(card.textContent).not.toContain('all over Mire Route');
    expect(card.textContent).not.toContain('Worth doing now');
    expect(within(card).getAllByRole('listitem').length).toBeLessThanOrEqual(NEW_MAX + 2);
    fireEvent.click(within(card).getByRole('button', { name: 'Off we go' }));
    expect((await back()).textContent).toContain('all over Mire Route');
  });
});
