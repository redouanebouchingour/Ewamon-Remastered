// @vitest-environment jsdom
/** The top bar (six everyday panels and Menu) and the main menu behind Menu / Esc. */
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { RouterProvider, createMemoryRouter } from 'react-router';
import type { RouteObject } from 'react-router';
import { routes } from '../src/app/router';
import { NAV, NAV_PRIMARY, keyLabel } from '../src/app/TopBar';
import { __resetApiForTests, storeTokens } from '../src/net/api';
import { __setWorldSessionForTests } from '../src/net/WorldSession';
import type { WorldSession } from '../src/net/WorldSession';
import { setWorldCapabilityOverride } from '../src/scene/worldHost';
import { useNotificationsStore } from '../src/state/notifications';
import { useSessionStore } from '../src/state/session';
import { DEFAULT_SETTINGS, useSettingsStore } from '../src/state/settings';
import { useUiStore } from '../src/state/ui';
import { UNLOCKS_SINCE } from '../src/data/unlocks';
import { inOneHour, json, makeJwt, meFixture } from './fixtures';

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

// The shell is a lazy route: on a busy machine its first import alone outlasts the wait for the bar.
beforeAll(async () => {
  await Promise.all([import('../src/app/CanvasHost'), import('../src/app/PlayShell')]);
}, 300_000);

const fakeWorld: WorldSession = {
  room: null,
  selfId: '',
  zoneId: null,
  enter: vi.fn(async () => undefined),
  send: vi.fn() as WorldSession['send'],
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

function respond(url: string): Response {
  const path = url.replace(/^\/api/, '').split('?')[0]!;
  if (path === '/me') return json(meFixture({}));
  if (path === '/auth/refresh') return json({ access: makeJwt(inOneHour()), refresh: 'r2' });
  return json({ message: 'Route not found', error: 'Not Found', statusCode: 404 }, 404);
}

beforeEach(() => {
  localStorage.clear();
  __resetApiForTests();
  useSessionStore.getState().clearSession();
  useNotificationsStore.getState().clear();
  setWorldCapabilityOverride(false);
  __setWorldSessionForTests(fakeWorld);
  storeTokens(makeJwt(inOneHour()), 'refresh-1');
  vi.stubGlobal('fetch', vi.fn(async (url: string) => respond(url)));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function mount(path: string) {
  const router = createMemoryRouter(routes as RouteObject[], { initialEntries: [path] });
  render(<RouterProvider router={router} />);
  return router;
}

describe('the top bar', () => {
  it('key chips spell codes as the tutorial card does', () => {
    expect(['KeyP', 'Escape', 'Digit1', undefined].map(keyLabel)).toEqual(['P', 'Esc', '1', '']);
  });

  it('shows the six everyday panels, and Menu with the other panels\' counts rolled up', { timeout: 30_000 }, async () => {
    mount('/play');
    const bar = await screen.findByTestId('topbar', {}, { timeout: 15000 });
    // once /me hydrated the store (hydration seeds the counts from the profile, so seed after it)
    await waitFor(() => expect(useSessionStore.getState().profile).not.toBeNull());
    act(() => useNotificationsStore.getState().seed({ unreadDm: { ace: 2 }, friendRequests: 1, pendingBattlePassClaims: 4 }));
    const nav = within(bar).getByRole('navigation', { name: 'Menus' });
    expect(within(nav).getAllByRole('link')).toHaveLength(NAV_PRIMARY.length + 1);
    expect(within(nav).getByRole('link', { name: /Box/ }).textContent).toContain('I');
    // Friends 2 + 1, Pass 4
    const menu = within(nav).getByRole('link', { name: /Menu/ });
    await waitFor(() => expect(within(menu).getByLabelText('7 new')).toBeTruthy());
  });
});

describe('the main menu', () => {
  it('Escape opens it from the world, arrows walk it, a link opens its panel, Escape goes back', { timeout: 40_000 }, async () => {
    const router = mount('/play');
    await screen.findByTestId('topbar', {}, { timeout: 15000 });
    fireEvent.keyDown(window, { key: 'Escape', code: 'Escape' });
    const panel = await screen.findByRole('region', { name: 'Menu' }, { timeout: 15000 });
    expect(router.state.location.pathname).toBe('/play/menu');
    expect(within(panel).getAllByRole('link')).toHaveLength(NAV.length);
    const at = (): string => document.activeElement?.textContent ?? '';
    expect(at()).toContain('Party');
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' });
    expect(at()).toContain('Map');
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowDown' });
    expect(at()).toContain('Quests');

    await act(async () => {
      fireEvent.click(within(panel).getByRole('link', { name: /Settings/ }));
    });
    await waitFor(() => expect(router.state.location.pathname).toBe('/play/settings'), { timeout: 15000 });
    await waitFor(() => expect(within(screen.getByTestId('topbar')).getByRole('link', { name: /Menu/ }).textContent).toContain('current: Settings'), { timeout: 5000 });
    await screen.findByRole('region', { name: 'Settings' }, { timeout: 15000 });
    await act(async () => undefined); // the panel's Escape listener is an effect
    fireEvent.keyDown(window, { key: 'Escape', code: 'Escape' });
    await waitFor(() => expect(router.state.location.pathname).toBe('/play'), { timeout: 5000 });
  });
});

describe('a new trainer', () => {
  it('sees a short bar and menu that say what comes next, and a closed panel\'s key answers in words', { timeout: 40_000 }, async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => (url.includes('/me') ? json(meFixture({ createdAt: new Date(UNLOCKS_SINCE + 1).toISOString(), trainerLevel: 1 })) : respond(url))));
    const router = mount('/play');
    const bar = await screen.findByTestId('topbar', {}, { timeout: 15000 });
    const nav = within(bar).getByRole('navigation', { name: 'Menus' });
    await waitFor(() => expect(within(nav).getAllByRole('link').map((a) => a.textContent)).toEqual(['PParty', 'BBag', 'MMap', 'Quests', 'EscMenu']));
    fireEvent.keyDown(window, { key: 'n', code: 'KeyN' });
    expect(router.state.location.pathname).toBe('/play');
    expect(useNotificationsStore.getState().toasts.map((t) => t.text)).toContain('Dreamrift opens after your first badge.');
    fireEvent.keyDown(window, { key: 'Escape', code: 'Escape' });
    const panel = await screen.findByRole('region', { name: 'Menu' }, { timeout: 15000 });
    expect(within(panel).getByText(/16 more open as you travel/).textContent).toContain('Next: Shop, after your first win.');
  });
});

describe('the fps chip', () => {
  afterEach(() => useSettingsStore.getState().set('graphics', { showFps: DEFAULT_SETTINGS.graphics.showFps }));

  it('shows the last second\'s frames only while Settings › Graphics › Show FPS is on', { timeout: 30_000 }, async () => {
    mount('/play');
    const bar = await screen.findByTestId('topbar', {}, { timeout: 15000 });
    expect(within(bar).queryByTestId('fps-chip')).toBeNull();
    act(() => {
      useSettingsStore.getState().set('graphics', { showFps: true });
      useUiStore.getState().setFps(58);
    });
    expect(within(bar).getByTestId('fps-chip').textContent).toBe('58 fps');
    act(() => useSettingsStore.getState().set('graphics', { showFps: false }));
    expect(within(bar).queryByTestId('fps-chip')).toBeNull();
  });
});
