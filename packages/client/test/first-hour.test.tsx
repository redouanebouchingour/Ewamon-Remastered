// @vitest-environment jsdom
/**
 * The first hour in the client (.design/first-hour.md): systems that open one at a time, the moments that say so and pay,
 * the First Day with its choice of a partner, and the card for a player who comes back.
 */
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FIRST_DAY } from '@ewa/content';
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
    expect(card.textContent).toContain('Mossling is with you');
    expect(claims).toEqual([{ questId: 'ach_catch_1' }]);
    expect(card.textContent).toContain('+200');
    await tick(MOMENT_MS + 1000);
    expect(screen.getByTestId('moment-card').textContent).toContain('Shop');
    // the next one leaves room
    fireEvent.click(screen.getByRole('button', { name: 'Later' }));
    await tick(5000);
    expect(screen.queryByTestId('moment-card')).toBeNull();
    await tick(UNLOCK_GAP_MS);
    expect(screen.getByTestId('moment-card').textContent).toContain('Dex');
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
    act(() => useMomentsStore.setState({ queue: [], shown: null, account: null }));
    mount();
    await tick(3000);
    expect(screen.queryByTestId('moment-card')).toBeNull();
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
    fireEvent.click(within(card).getByRole('button', { name: 'Off we go' }));
    expect(screen.queryByTestId('return-card')).toBeNull();
    expect([awayText(5 * HOUR), awayText(30 * HOUR), awayText(80 * HOUR)]).toEqual(['5 hours', 'a day', '3 days']);
  });
});
