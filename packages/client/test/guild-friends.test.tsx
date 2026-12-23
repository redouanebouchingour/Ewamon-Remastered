// @vitest-environment jsdom
/** The guild's member view and removing a friend (2026-12-23): who sees which button, each asks first, what is sent. */
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { RouterProvider, createMemoryRouter } from 'react-router';
import type { RouteObject } from 'react-router';
import { routes } from '../src/app/router';
import { __resetApiForTests, storeTokens } from '../src/net/api';
import { __setWorldSessionForTests } from '../src/net/WorldSession';
import type { WorldSession } from '../src/net/WorldSession';
import { setWorldCapabilityOverride } from '../src/scene/worldHost';
import { canKick } from '../src/screens/MyGuild';
import { useSessionStore } from '../src/state/session';
import { inOneHour, json, makeJwt, meFixture } from './fixtures';

beforeAll(async () => {
  const Native = globalThis.Request;
  class PatchedRequest extends Native {
    constructor(input: RequestInfo | URL, init: RequestInit = {}) {
      const { signal, ...rest } = init;
      super(input, rest);
      Object.defineProperty(this, 'signal', { value: signal ?? new AbortController().signal });
    }
  }
  globalThis.Request = PatchedRequest as typeof Request;
  await Promise.all([import('../src/app/PlayShell'), import('../src/screens/GuildScreen'), import('../src/screens/SocialScreen')]);
}, 60_000);

const noop = () => () => undefined;
const fakeWorld = {
  room: null, selfId: '', zoneId: null, enter: async () => undefined, send: vi.fn(), onMessage: noop, handover: async () => undefined, leave: async () => undefined,
  onRoom: noop, onReconnected: noop, arenaRoom: null, kind: 'zone', homeZone: null, enterArena: async () => undefined, returnToWorld: async () => undefined, onArena: noop, subscribeState: noop,
} as unknown as WorldSession;

const ID = (n: number): string => `00000000-0000-4000-8000-00000000000${n}`;
const GUILD = '00000000-0000-4000-8000-0000000000aa';
const at = new Date().toISOString();
type Role = 'leader' | 'officer' | 'member';
let roles: readonly Role[] | null;
let friends: string[];
let calls: { path: string; body: unknown }[];

/** The viewer (from /me) is the guild's first member. */
function guild() {
  const me = meFixture({});
  return roles === null ? null : {
    id: GUILD, name: 'The Mire Wardens', tag: 'MIRE', leaderId: ID(1), motd: 'Mind the mud.', memberCount: roles.length, createdAt: at,
    members: roles.map((role, i) => ({ playerId: i === 0 ? me.id : ID(i), username: i === 0 ? me.username : `mate_${i}`, role, joinedAt: at })),
  };
}
const lists = () => ({ friends: friends.map((username, i) => ({ id: ID(i + 1), username, title: '', body: 'ranger_m', online: false, zoneId: null, inBattle: false, lastSeenAt: at })), incoming: [], outgoing: [] });

function respond(url: string, init?: RequestInit): Response {
  const path = url.replace(/^\/api/, '').split('?')[0]!;
  if (init?.method === 'POST' && (path.startsWith('/guilds/') || path === '/friends/remove')) {
    const body = JSON.parse(String(init.body)) as { username?: string };
    calls.push({ path, body });
    if (path === '/friends/remove') {
      friends = friends.filter((f) => f !== body.username);
      return json(lists());
    }
    const { members: _m, ...view } = guild()!;
    if (path.endsWith('/leave')) roles = null;
    return json({ ...view, memberCount: roles === null ? 0 : view.memberCount });
  }
  if (path === '/me') return json(meFixture({}));
  if (path === '/auth/refresh') return json({ access: makeJwt(inOneHour()), refresh: 'r2' });
  if (path === '/guilds') return json([]);
  if (path === '/guilds/mine') return json({ guild: guild() });
  if (path === '/friends') return json(lists());
  return json({ message: 'Route not found', error: 'Not Found', statusCode: 404 }, 404);
}

beforeEach(() => {
  localStorage.clear();
  __resetApiForTests();
  useSessionStore.getState().clearSession();
  setWorldCapabilityOverride(false);
  __setWorldSessionForTests(fakeWorld);
  storeTokens(makeJwt(inOneHour()), 'refresh-1');
  calls = [];
  roles = null;
  friends = [];
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => respond(url, init)));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const LONG = { timeout: 15_000 };
async function mount(path: string, title: string): Promise<HTMLElement> {
  render(<RouterProvider router={createMemoryRouter(routes as RouteObject[], { initialEntries: [path] })} />);
  return screen.findByRole('region', { name: title }, LONG);
}
const press = async (el: HTMLElement): Promise<void> => {
  await act(async () => void fireEvent.click(el));
};
const names = (root: HTMLElement): string[] => within(root).getAllByRole('button').map((b) => b.getAttribute('aria-label') ?? b.textContent ?? '');

describe('the own guild', () => {
  it('the leader promotes and removes, and must hand over before leaving', { timeout: 30_000 }, async () => {
    roles = ['leader', 'officer', 'member'];
    const panel = await mount('/play/guild', 'Guild');
    expect(within(panel).getByText('Mind the mud.')).toBeTruthy();
    expect(names(panel)).toEqual(expect.arrayContaining(['Make mate_1 the leader', 'Remove mate_1 from the guild', 'Make mate_2 an officer', 'Remove mate_2 from the guild']));
    expect((within(panel).getByRole('button', { name: 'Leave guild' }) as HTMLButtonElement).disabled).toBe(true);

    await press(within(panel).getByRole('button', { name: 'Make mate_1 the leader' }));
    const dialog = screen.getByRole('dialog', { name: 'New leader' });
    // the safe answer has the focus
    expect(document.activeElement?.textContent).toBe('Cancel');
    await press(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(calls).toEqual([]);

    await press(within(panel).getByRole('button', { name: 'Remove mate_2 from the guild' }));
    await press(within(screen.getByRole('dialog', { name: 'Remove mate_2' })).getByRole('button', { name: 'Remove' }));
    await waitFor(() => expect(calls).toEqual([{ path: `/guilds/${GUILD}/kick`, body: { playerId: ID(2) } }]), LONG);
  });

  it('an officer removes members only; a member just leaves', { timeout: 30_000 }, async () => {
    roles = ['officer', 'leader', 'officer', 'member'];
    const panel = await mount('/play/guild', 'Guild');
    expect(names(panel).filter((n) => /mate_/.test(n))).toEqual(['Remove mate_3 from the guild']);
    await press(within(panel).getByRole('button', { name: 'Leave guild' }));
    await press(within(screen.getByRole('dialog', { name: 'Leave guild' })).getByRole('button', { name: 'Leave' }));
    // out of the guild: the search and founding are back
    await waitFor(() => expect(screen.getByRole('button', { name: /^Found for/ })).toBeTruthy(), LONG);
    expect(calls.map((c) => c.path)).toEqual([`/guilds/${GUILD}/leave`]);
  });

  it('the last member disbands it', { timeout: 30_000 }, async () => {
    roles = ['leader'];
    const panel = await mount('/play/guild', 'Guild');
    await press(within(panel).getByRole('button', { name: 'Disband guild' }));
    expect(screen.getByRole('dialog', { name: 'Disband guild' }).textContent).toContain('gone for good');
  });

  it('kicking follows the server: nobody the leader, an officer only members', () => {
    expect([canKick('leader', 'officer'), canKick('leader', 'member'), canKick('officer', 'member')]).toEqual([true, true, true]);
    expect([canKick('officer', 'officer'), canKick('officer', 'leader'), canKick('member', 'member')]).toEqual([false, false, false]);
  });
});

describe('friends', () => {
  it('a friend is removed after a question', { timeout: 30_000 }, async () => {
    friends = ['ace', 'bea'];
    const panel = await mount('/play/social', 'Friends');
    await press(within(panel).getByRole('button', { name: 'Remove ace from your friends' }));
    expect(calls).toEqual([]);
    await press(within(screen.getByRole('dialog', { name: 'Remove friend' })).getByRole('button', { name: 'Remove' }));
    await waitFor(() => expect(within(panel).queryByText('ace')).toBeNull(), LONG);
    expect(calls).toEqual([{ path: '/friends/remove', body: { username: 'ace' } }]);
    expect(within(panel).getByText('bea')).toBeTruthy();
  });
});
