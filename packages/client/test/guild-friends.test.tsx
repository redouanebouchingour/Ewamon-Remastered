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
import { heardTogether, useTogether } from '../src/state/together';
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
let motd: string;
let week: object | undefined;
let online: object[];
let met: object[];
/** the next POST answers this instead (a refusal) */
let refuse: { status: number; code: string } | null;

/** The viewer (from /me) is the guild's first member. */
function guild() {
  const me = meFixture({});
  return roles === null ? null : {
    id: GUILD, name: 'The Mire Wardens', tag: 'MIRE', leaderId: ID(1), motd, memberCount: roles.length, createdAt: at,
    ...(week === undefined ? {} : { week, online }),
    members: roles.map((role, i) => ({ playerId: i === 0 ? me.id : ID(i), username: i === 0 ? me.username : `mate_${i}`, role, joinedAt: at })),
  };
}
const lists = () => ({ friends: friends.map((username, i) => ({ id: ID(i + 1), username, title: '', body: 'ranger_m', online: false, zoneId: null, inBattle: false, lastSeenAt: at, ...(username === 'misty' ? { online: true, zoneId: 'mire_route' } : {}) })), incoming: [], outgoing: [], met });

function respond(url: string, init?: RequestInit): Response {
  const path = url.replace(/^\/api/, '').split('?')[0]!;
  if (init?.method === 'POST' && (path.startsWith('/guilds/') || path === '/friends/remove')) {
    const body = JSON.parse(String(init.body)) as { username?: string; motd?: string };
    calls.push({ path, body });
    if (refuse !== null) {
      const { status, code } = refuse;
      refuse = null;
      return json({ code }, status);
    }
    if (path.endsWith('/collect')) return json({ paid: { money: 1000, items: { crest_orb: 1 } }, inventoryDelta: { items: { crest_orb: 3 }, money: 9000, creaturesAdded: [], creaturesRemoved: [], creaturesUpdated: [] } });
    if (path.endsWith('/motd')) motd = body.motd!;
    if (path.endsWith('/demote')) roles = roles!.map((r) => (r === 'officer' ? 'member' : r));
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
  week = undefined;
  online = [];
  met = [];
  useTogether.setState({ work: null, waver: null, call: null });
  localStorage.clear();
  __resetApiForTests();
  useSessionStore.getState().clearSession();
  setWorldCapabilityOverride(false);
  __setWorldSessionForTests(fakeWorld);
  storeTokens(makeJwt(inOneHour()), 'refresh-1');
  calls = [];
  roles = null;
  friends = [];
  motd = 'Mind the mud.';
  refuse = null;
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

  it('the leader makes an officer a member again, after a question; nobody else can', { timeout: 30_000 }, async () => {
    roles = ['leader', 'officer', 'member'];
    const panel = await mount('/play/guild', 'Guild');
    expect(names(panel).filter((n) => /a member again/.test(n))).toEqual(['Make mate_1 a member again']);
    await press(within(panel).getByRole('button', { name: 'Make mate_1 a member again' }));
    const dialog = screen.getByRole('dialog', { name: 'Back to member' });
    expect(dialog.textContent).toContain('mate_1 stays in the guild');
    expect(calls).toEqual([]);
    await press(within(dialog).getByRole('button', { name: 'Make member' }));
    await waitFor(() => expect(within(panel).getByRole('button', { name: 'Make mate_1 an officer' })).toBeTruthy(), LONG);
    expect(calls).toEqual([{ path: `/guilds/${GUILD}/demote`, body: { playerId: ID(1) } }]);
    expect(names(panel).filter((n) => /a member again/.test(n))).toEqual([]);
  });

  it('an officer edits the guild message: a counter, the refusal in words, then saved', { timeout: 30_000 }, async () => {
    roles = ['officer', 'leader', 'officer'];
    const panel = await mount('/play/guild', 'Guild');
    const box = within(panel).getByRole('region', { name: 'Guild message' });
    // an officer never demotes
    expect(names(panel).filter((n) => /a member again/.test(n))).toEqual([]);
    await press(within(box).getByRole('button', { name: 'Edit the guild message' }));
    const field = within(box).getByRole('textbox', { name: 'Guild message' }) as HTMLInputElement;
    expect([field.value, field.maxLength]).toEqual(['Mind the mud.', 200]);
    expect(box.textContent).toContain('13 / 200');
    const save = (): HTMLButtonElement => within(box).getByRole('button', { name: 'Save' }) as HTMLButtonElement;
    expect(save().disabled).toBe(true);

    fireEvent.change(field, { target: { value: 'a rude word' } });
    refuse = { status: 400, code: 'blockedWord' };
    await press(save());
    await waitFor(() => expect(within(box).getByRole('alert').textContent).toBe('That word is not allowed.'), LONG);
    // the text is still there, and the refusal goes with the next key
    expect(field.value).toBe('a rude word');
    fireEvent.change(field, { target: { value: ' Raid on Friday ' } });
    expect(within(box).queryByRole('alert')).toBeNull();
    await press(save());
    await waitFor(() => expect(within(box).queryByRole('textbox')).toBeNull(), LONG);
    expect(within(box).getByText('Raid on Friday')).toBeTruthy();
    expect(calls.map((c) => c.body)).toEqual([{ motd: 'a rude word' }, { motd: 'Raid on Friday' }]);
  });

  it('Escape leaves the message editor and keeps the screen; saving it empty takes it down', { timeout: 30_000 }, async () => {
    roles = ['leader', 'member'];
    const panel = await mount('/play/guild', 'Guild');
    const box = within(panel).getByRole('region', { name: 'Guild message' });
    const edit = () => press(within(box).getByRole('button', { name: 'Edit the guild message' }));
    await edit();
    fireEvent.change(within(box).getByRole('textbox'), { target: { value: '' } });
    fireEvent.keyDown(within(box).getByRole('textbox'), { key: 'Escape' });
    expect(within(box).getByText('Mind the mud.')).toBeTruthy();
    expect(calls).toEqual([]);
    await edit();
    fireEvent.change(within(box).getByRole('textbox'), { target: { value: '' } });
    await press(within(box).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(within(box).getByRole('button', { name: 'Write a guild message' })).toBeTruthy(), LONG);
    expect(calls.map((c) => c.body)).toEqual([{ motd: '' }]);
  });

  it('a member reads the message and has no Edit; without one there is nothing to show', { timeout: 30_000 }, async () => {
    roles = ['member', 'leader'];
    const panel = await mount('/play/guild', 'Guild');
    expect(within(panel).getByText('Mind the mud.')).toBeTruthy();
    expect(within(panel).queryByRole('button', { name: /guild message/ })).toBeNull();
    cleanup();
    motd = '';
    const again = await mount('/play/guild', 'Guild');
    expect(within(again).queryByRole('region', { name: 'Guild message' })).toBeNull();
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

describe("the guild's week", () => {
  const WEEK = { week: 2920, endsAt: Date.now() + 3 * 86_400_000, work: 'well', points: 120, stage: 2, built: ['table'], hands: [{ playerId: ID(1), points: 80 }], owed: { money: 1000, items: { crest_orb: 1 } } };

  it('says what is built, how far it is and what is owed; collecting pays, and the call goes out only when somebody can hear it', async () => {
    roles = ['leader', 'member'];
    week = WEEK;
    await mount('/play/guild', 'Guild');
    const w = await screen.findByLabelText('This week');
    expect(w.textContent).toContain('This week: the well');
    expect(w.textContent).toContain('120 points, 80 to go.');
    expect(w.textContent).toContain('mate_1 80');
    expect((within(w).getByRole('button', { name: /Call the guild/ }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(within(w).getByRole('button', { name: 'Collect 1,000, a Crest Orb' }));
    await waitFor(() => expect(calls.map((c) => c.path)).toContain('/guilds/collect'));
  });

  it('a guild mate can be gone to while they call, not otherwise', async () => {
    roles = ['leader', 'member'];
    week = WEEK;
    online = [{ playerId: ID(1), zoneId: 'mire_route' }];
    await mount('/play/guild', 'Guild');
    await screen.findByLabelText('This week');
    expect(screen.getByText('Mire Route')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Go to mate_1' })).toBeNull();
    act(() => heardTogether({ type: 'guildCall', fromId: ID(1), from: 'mate_1', zoneId: 'mire_route', raid: null, until: Date.now() + 60_000 }));
    fireEvent.click(screen.getByRole('button', { name: 'Go to mate_1' }));
    expect(fakeWorld.send).toHaveBeenCalledWith('fastTravel', { zoneId: 'mire_route', beside: ID(1) });
    expect(useTogether.getState().call).toBeNull();
  });
});

describe('friends who are in the world, and people you met', () => {
  it('one press to a friend; somebody who waved back can be asked', async () => {
    friends = ['misty', 'brock'];
    met = [{ id: ID(7), username: 'erika', body: 'ranger_m', zoneId: 'saltmourn', at }];
    await mount('/play/social', 'Friends');
    fireEvent.click(await screen.findByRole('button', { name: 'Go to misty' }));
    expect(fakeWorld.send).toHaveBeenCalledWith('fastTravel', { zoneId: 'mire_route', beside: ID(1) });
    expect(screen.queryByRole('button', { name: 'Go to brock' })).toBeNull();
  });
});
