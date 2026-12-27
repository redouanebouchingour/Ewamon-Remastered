// @vitest-environment jsdom
/**
 * Phase B3 — the quest journal (`/play/quests`): the route renders the story quests grouped by act from content +
 * the session's progression; Claim → POST /quests/claim (mocked) → the grants and `questsClaimed` land through the
 * two writers and the quest moves to the claimed list; Track drives the guide (`objectiveFor`).
 */
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { RouterProvider, createMemoryRouter } from 'react-router';
import type { RouteObject } from 'react-router';
import { QUESTS } from '@ewa/content';
import { routes } from '../src/app/router';
import { NAV } from '../src/app/TopBar';
import { achievementQuests, objectivesOf, questStatus, readyCount } from '../src/data/quests';
import { __resetApiForTests, storeTokens } from '../src/net/api';
import { __setWorldSessionForTests } from '../src/net/WorldSession';
import type { WorldSession } from '../src/net/WorldSession';
import { objectiveFor } from '../src/guide/objective';
import { setWorldCapabilityOverride } from '../src/scene/worldHost';
import { useNotificationsStore } from '../src/state/notifications';
import { useQuestTracking } from '../src/state/questTracking';
import { useSessionStore } from '../src/state/session';
import type { Progression } from '../src/state/session';
import { inOneHour, json, makeJwt, meFixture } from './fixtures';

// the pages arrive lazily: read from a cold disk they take longer than a test waits for a tab
beforeAll(async () => { await Promise.all([import('../src/app/CanvasHost'), import('../src/app/PlayShell'), import('../src/app/loaders'), import('../src/app/actions'), import('../src/screens/QuestScreen')]); }, 180_000);

beforeAll(() => {
  try {
    new Request('http://localhost/', { signal: new AbortController().signal });
  } catch (_e) {
    const Native = globalThis.Request;
    class PatchedRequest extends Native {
      constructor(input: RequestInfo | URL, init: RequestInit = {}) {
        const { signal, ...rest } = init;
        super(input, rest);
        Object.defineProperty(this, 'signal', { value: signal ?? new AbortController().signal });
      }
    }
    globalThis.Request = PatchedRequest as typeof Request;
  }
});

const fakeWorld: WorldSession = {
  room: null,
  selfId: '',
  zoneId: null,
  enter: vi.fn(async () => undefined),
  send: vi.fn(),
  onMessage: () => () => undefined,
  handover: async () => undefined,
  leave: vi.fn(async () => undefined),
  onRoom: () => () => undefined,
  onReconnected: () => () => undefined,
  // arena PvP seams (unused here)
  arenaRoom: null,
  kind: 'zone',
  homeZone: null,
  enterArena: async () => undefined,
  returnToWorld: async () => undefined,
  onArena: () => () => undefined,
  subscribeState: () => () => undefined,
};

const Q01 = QUESTS.find((q) => q.id === 'q01_first_witness')!;
const Q02 = QUESTS.find((q) => q.id === 'q02_thin_hedgerow')!;

const ME_QUESTS = [
  {
    id: Q01.id,
    progress: [
      { questId: Q01.id, objectiveId: 'reach_mire', count: 1, done: true },
      { questId: Q01.id, objectiveId: 'witness_3', count: 3, done: true },
    ],
    claimed: false,
  },
];

const claims: unknown[] = [];
let meQuests: unknown[] = ME_QUESTS;

function respond(url: string, init?: RequestInit): Response {
  const path = url.replace(/^\/api/, '').split('?')[0]!;
  if (path === '/me') return json(meFixture({ quests: meQuests as typeof ME_QUESTS }));
  if (path === '/auth/refresh') return json({ access: makeJwt(inOneHour()), refresh: 'r2' });
  if (path === '/quests/claim' && init?.method === 'POST') {
    claims.push(JSON.parse(String(init.body)));
    return json({
      inventory: { potion: 8, spark_orb: 10, crest_orb: 3 },
      money: 3600,
      creaturesAdded: [],
      questProgress: ME_QUESTS[0]!.progress,
    });
  }
  return json({ message: 'Route not found', error: 'Not Found', statusCode: 404 }, 404);
}

function progression(over: Partial<Progression> = {}): Progression {
  return {
    badges: [], trainerExp: 0, trainerLevel: 1, rating: 1000, dexSeen: [], dexCaught: [], dexAlpha: [], flags: [],
    quests: {}, questsClaimed: [], missions: [],
    ...over,
  };
}

beforeEach(() => {
  claims.length = 0;
  meQuests = ME_QUESTS;
  localStorage.clear();
  __resetApiForTests();
  useSessionStore.getState().clearSession();
  useNotificationsStore.getState().clear();
  useQuestTracking.getState().setTracked(null);
  setWorldCapabilityOverride(false);
  __setWorldSessionForTests(fakeWorld);
  storeTokens(makeJwt(inOneHour()), 'refresh-1');
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => respond(url, init)));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('quest model', () => {
  it('status: active without progress, ready when every objective is done, locked behind requires, claimed', () => {
    expect(questStatus(Q01, progression())).toBe('active');
    expect(questStatus(Q02, progression())).toBe('locked');
    const p = progression({ quests: { [Q01.id]: { reach_mire: { count: 1, done: true }, witness_3: { count: 3, done: true } } } });
    expect(questStatus(Q01, p)).toBe('ready');
    expect(readyCount(p)).toBe(1);
    const c = progression({ questsClaimed: [Q01.id] });
    expect(questStatus(Q01, c)).toBe('claimed');
    expect(questStatus(Q02, c)).toBe('active');
    expect(objectivesOf(Q01, progression({ quests: { [Q01.id]: { witness_3: { count: 2, done: false } } } })).map((o) => `${o.id} ${o.count}/${o.target}`)).toEqual(['reach_mire 0/1', 'witness_3 2/3']);
  });

  it('hint: the tracked quest first undone objective (with a count), then claim, else the default hint', () => {
    const p = progression({ quests: { [Q01.id]: { reach_mire: { count: 1, done: true }, witness_3: { count: 1, done: false } } } });
    const guide = (progression: typeof p | null, tracked: string | null) => objectiveFor({ progression, inventory: null, tracked, zoneId: null, step: null });
    expect(guide(p, Q01.id)).toMatchObject({ title: 'Catch 3 Ewamon', count: { value: 1, target: 3 } });
    const ready = progression({ quests: { [Q01.id]: { reach_mire: { count: 1, done: true }, witness_3: { count: 3, done: true } } } });
    expect(guide(ready, Q01.id)?.title).toBe('Claim "Catch Three Ewamon"');
    // a locked / claimed / unknown tracked id falls back to the untracked hint
    expect(guide(p, Q02.id)).toEqual(guide(p, null));
    expect(guide(p, 'nope')).toEqual(guide(p, null));
    expect(guide(null, Q01.id)).toBeNull();
  });

  it('the nav lists the journal', () => {
    expect(NAV.map((n) => n.to)).toContain('/play/quests');
  });
});

describe('/play/quests', () => {
  const ready = (q: (typeof QUESTS)[number]) => ({ id: q.id, progress: q.objectives.map((o) => ({ questId: q.id, objectiveId: o.id, count: 1_000, done: true })), claimed: false });
  const mount = (path: string) => {
    const router = createMemoryRouter(routes as RouteObject[], { initialEntries: [path] });
    render(<RouterProvider router={router} />);
    return router;
  };
  const tabOn = async () => (await screen.findByRole('tab', { selected: true }, { timeout: 15000 })).textContent;

  it('opens on the tab with something to claim, an explicit tab wins, and Claim all takes everything in one press', async () => {
    const two = achievementQuests().filter((q) => q.rewards.creature === null).slice(0, 2);
    meQuests = two.map(ready);
    mount('/play/quests?tab=story');
    expect(await tabOn()).toContain('Story');
    cleanup();
    mount('/play/quests');
    expect(await tabOn()).toContain('Achievements');
    fireEvent.click(screen.getByRole('button', { name: 'Claim all 2' }));
    await waitFor(() => expect(useSessionStore.getState().progression?.questsClaimed).toEqual(expect.arrayContaining(two.map((q) => q.id))));
    expect(claims).toEqual(two.map((q) => ({ questId: q.id })));
    // nothing left, and the page did not turn
    await waitFor(() => expect(screen.queryByRole('button', { name: /^Claim all/ })).toBeNull());
    expect(await tabOn()).toContain('Achievements');
  });

  it('renders the journal by act; Claim posts once and moves the quest to Claimed; Track drives the hint', async () => {
    const router = createMemoryRouter(routes as RouteObject[], { initialEntries: ['/play/quests'] });
    render(<RouterProvider router={router} />);
    const panel = await screen.findByTestId('panel', {}, { timeout: 15000 });
    expect(within(panel).getByText('Quests')).toBeTruthy();
    expect(within(panel).getByRole('region', { name: 'Act I' })).toBeTruthy();
    expect(within(panel).getByText('1 ready to claim')).toBeTruthy();
    const card = within(panel).getByRole('listitem', { name: 'Catch Three Ewamon, ready to claim' });
    expect(within(card).getByText('Go to Mire Route')).toBeTruthy();
    expect(within(card).getByText('3 / 3')).toBeTruthy();
    // q02 waits for q01
    expect(within(panel).getByRole('listitem', { name: 'By Day and by Night, locked' })).toBeTruthy();

    fireEvent.click(within(card).getByRole('button', { name: 'Claim' }));
    await waitFor(() => expect(useSessionStore.getState().progression?.questsClaimed).toContain(Q01.id));
    expect(claims).toEqual([{ questId: Q01.id }]);
    expect(useSessionStore.getState().inventory?.money).toBe(3600);
    expect(useSessionStore.getState().inventory?.items['crest_orb']).toBe(3);
    const claimedList = await within(panel).findByRole('region', { name: 'Claimed' });
    expect(within(claimedList).getByText('Catch Three Ewamon')).toBeTruthy();
    expect(useNotificationsStore.getState().toasts.some((t) => t.text === 'Catch Three Ewamon complete. Rewards claimed.')).toBe(true);

    // q02 is now open: track it and the hint follows its first objective
    const q02 = await within(panel).findByRole('listitem', { name: 'By Day and by Night, in progress' });
    await act(async () => {
      fireEvent.click(within(q02).getByRole('button', { name: 'Track By Day and by Night' }));
    });
    expect(useQuestTracking.getState().tracked).toBe(Q02.id);
    expect(within(q02).getByRole('button', { name: 'Untrack By Day and by Night' }).getAttribute('aria-pressed')).toBe('true');
    expect(objectiveFor({ progression: useSessionStore.getState().progression, inventory: null, tracked: useQuestTracking.getState().tracked, zoneId: null, step: null })?.title).toBe('Catch a Seedrift (by day)');
  });
});
