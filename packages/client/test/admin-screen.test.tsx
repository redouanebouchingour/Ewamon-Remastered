// @vitest-environment jsdom
/**
 * SPEC §20.9.12 on screen: the admin page's tabs. A player row opens the inspector (party, bag, online state); Give
 * creature picks a species and posts `/admin/grant/creature`; Give items posts `/admin/grant/item`; the story jump
 * is refused in the dialog while the player is online; the audit tab lists rows; Live ops asks before it announces.
 */
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { RouterProvider, createMemoryRouter } from 'react-router';
import type { RouteObject } from 'react-router';
import { routes } from '../src/app/router';
import { __resetApiForTests, storeTokens } from '../src/net/api';
import { useNotificationsStore } from '../src/state/notifications';
import { useSessionStore } from '../src/state/session';
import { setWorldCapabilityOverride } from '../src/scene/worldHost';
import { creature, inOneHour, json, makeJwt, meFixture } from './fixtures';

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

const TARGET = '22222222-2222-4222-8222-222222222222';
const ROW = { id: TARGET, username: 'misty', email: 'misty@test.ewa', isAdmin: false, bannedAt: null, banReason: null, createdAt: '2026-12-01T10:00:00.000Z', lastSeenAt: '2026-12-19T10:00:00.000Z' };
const detail = (online: boolean) => ({
  player: { ...ROW, money: 4200, trainerExp: 0, trainerLevel: 3, zoneId: 'mirevale', title: null },
  online: online ? { zoneId: 'mirevale', roomId: 'r1', battleId: null } : null,
  party: [creature('glimfin', { id: '33333333-3333-4333-8333-333333333333', ownerId: TARGET, level: 12 })],
  box: [],
  inventory: { potion: 5, spark_orb: 10 },
  badges: ['bloom'],
  dex: { seen: 4, caught: 2, shiny: 0 },
  flags: 9,
});

let posts: { path: string; body: unknown }[] = [];
let online = true;

function respond(url: string, init?: RequestInit): Response {
  const path = url.replace(/^\/api/, '').split('?')[0]!;
  if (init?.method === 'POST' && path.startsWith('/admin/')) {
    const body = JSON.parse(String(init.body)) as Record<string, unknown>;
    posts.push({ path, body });
    if (path === '/admin/grant/creature') return json({ creature: creature(String(body['speciesId']), { ownerId: TARGET, level: Number(body['level']) }), placement: 'party' });
    if (path === '/admin/grant/item') return json({ itemId: body['itemId'], before: 5, after: 15 });
    return new Response(null, { status: 204 });
  }
  if (path === '/me') return json(meFixture({ isAdmin: true }));
  if (path === '/admin/metrics') return json({ rooms: [{ roomId: 'r1', zoneId: 'mirevale', shard: 0, players: 1, tickMsP99: 61.4 }], door: { max: 150, inside: 148, waiting: 23, shut: true, busy: 0.88, lateMs: 40 }, rest: {}, db: { txPerSec: 0, txP99Ms: 0, poolInUse: 0 }, presenceSize: 1, heapMb: 80 });
  if (path === '/admin/stats') return json({ total: 2, banned: 0, online: 1, admins: 1 });
  if (path === '/admin/players') return json({ rows: [ROW], total: 1 });
  if (path === `/admin/players/${TARGET}`) return json(detail(online));
  if (path === '/admin/reports') {
    return json({
      reports: [
        {
          id: 3, reporter: 'brock', target: 'misty', kind: 'chat', note: 'she shouts at people', at: '2026-12-19T09:00:00.000Z', others: 2, mutedUntil: null,
          context: { motto: 'tide first', guild: null, camp: null, nicknames: ['Drip'], zoneId: 'mirevale', chat: [{ at: 1, text: 'go away all of you' }], dms: [{ at: 2, mine: true, text: 'please stop' }] },
        },
      ],
    });
  }
  if (path === '/admin/audit') {
    return json({ rows: [{ id: 7, at: '2026-12-19T09:00:00.000Z', action: 'admin.grantItem', actorId: '11111111-1111-4111-8111-111111111111', actorName: 'boss', subject: TARGET, subjectName: 'misty', detail: { itemId: 'potion' } }], next: null });
  }
  return json({ code: 'NotFound' }, 404);
}

function mount(entry: string) {
  const router = createMemoryRouter(routes as RouteObject[], { initialEntries: [entry] });
  render(<RouterProvider router={router} />);
  return router;
}

beforeEach(() => {
  posts = [];
  online = true;
  localStorage.clear();
  __resetApiForTests();
  useSessionStore.getState().clearSession();
  useNotificationsStore.getState().clear();
  setWorldCapabilityOverride(false);
  storeTokens(makeJwt(inOneHour()), 'refresh-1');
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => respond(url, init)));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('admin page', () => {
  it('a player row opens the inspector with the save and where they are', async () => {
    const router = mount('/admin');
    await screen.findByTestId('admin', {}, { timeout: 10_000 });
    fireEvent.click(await screen.findByText('misty'));
    await waitFor(() => expect(router.state.location.search).toContain(`player=${TARGET}`));
    const insp = await screen.findByTestId('admin-inspector');
    expect(within(insp).getByText('Online in Mirevale')).toBeTruthy();
    expect(within(insp).getByText('4,200')).toBeTruthy();
    expect(within(insp).getByText('Party')).toBeTruthy();
    expect(within(insp).getByText('Bag (2)')).toBeTruthy();
  });

  it('Give creature posts the picked species, level and shiny', async () => {
    mount(`/admin?player=${TARGET}`);
    const insp = await screen.findByTestId('admin-inspector', {}, { timeout: 10_000 });
    fireEvent.click(within(insp).getByRole('button', { name: /Give creature/ }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText('Species'), { target: { value: 'cindercap' } });
    fireEvent.click(await within(dialog).findByRole('button', { name: /Cindercap/, pressed: false }));
    fireEvent.change(within(dialog).getByLabelText('Level'), { target: { value: '25' } });
    fireEvent.click(within(dialog).getByRole('switch', { name: /Shiny/ }));
    fireEvent.click(within(dialog).getByRole('button', { name: 'Give Cindercap Lv 25' }));
    await waitFor(() => expect(posts).toHaveLength(1));
    expect(posts[0]).toEqual({ path: '/admin/grant/creature', body: { username: 'misty', speciesId: 'cindercap', level: 25, shiny: true, toBox: false } });
  });

  it('Give items posts the item and quantity; the story jump is held while the player is online', async () => {
    mount(`/admin?player=${TARGET}`);
    const insp = await screen.findByTestId('admin-inspector');
    fireEvent.click(within(insp).getByRole('button', { name: /Give items/ }));
    let dialog = await screen.findByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText('Item'), { target: { value: 'potion' } });
    fireEvent.click((await within(dialog).findAllByRole('button', { pressed: false })).find((b) => b.textContent === 'Potion')!);
    fireEvent.change(within(dialog).getByLabelText('Quantity'), { target: { value: '10' } });
    expect(within(dialog).getByText(/holds 5 now, 15 after/)).toBeTruthy();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Give 10 x Potion' }));
    await waitFor(() => expect(posts).toHaveLength(1));
    expect(posts[0]).toEqual({ path: '/admin/grant/item', body: { username: 'misty', itemId: 'potion', qty: 10, set: false } });

    fireEvent.click(within(await screen.findByTestId('admin-inspector')).getByRole('button', { name: /Story jump/ }));
    dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/is online\. Kick them first/)).toBeTruthy();
    expect((within(dialog).getByRole('button', { name: 'Replace progression' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('the reports tab shows what was said, and what can be done about it', async () => {
    mount('/admin?tab=reports');
    const tab = await screen.findByTestId('admin-reports', {}, { timeout: 10_000 });
    for (const text of ['go away all of you', 'please stop', 'tide first', 'Drip', '2 reports', 'Mirevale']) expect(within(tab).getByText(text, { exact: false })).toBeTruthy();
    fireEvent.click(within(tab).getByRole('button', { name: 'Mute 1 day' }));
    await waitFor(() => expect(posts).toEqual([{ path: '/admin/mute', body: { username: 'misty', minutes: 1_440 } }]));
    fireEvent.click(await screen.findByRole('button', { name: 'Close all' }));
    await waitFor(() => expect(posts.at(-1)).toEqual({ path: '/admin/reports/close', body: { id: 3, all: true } }));
  });

  it('the audit tab lists rows; Live ops asks before it announces', async () => {
    mount('/admin?tab=audit');
    const audit = await screen.findByTestId('admin-audit', {}, { timeout: 10_000 });
    const table = within(audit).getByRole('table');
    expect(within(table).getByText('admin.grantItem')).toBeTruthy();
    expect(within(table).getByText('boss')).toBeTruthy();
    cleanup();
    mount('/admin?tab=live');
    const live = await screen.findByTestId('admin-live');
    fireEvent.change(within(live).getByLabelText('Message'), { target: { value: 'Restart at six' } });
    fireEvent.click(within(live).getByRole('button', { name: /Send to everyone/ }));
    const dialog = await screen.findByRole('dialog');
    expect(posts).toHaveLength(0);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Send' }));
    await waitFor(() => expect(posts).toEqual([{ path: '/admin/announce', body: { text: 'Restart at six' } }]));
  });

  it('a busy evening on one page: who waits, whether the server is out of breath, and which room is slow', async () => {
    mount('/admin?tab=live');
    const door = await screen.findByTestId('admin-door', {}, { timeout: 10_000 });
    expect(door.textContent).toContain('148 of 150 are in the world. 23 wait in line.');
    expect(door.textContent).toContain('out of breath');
    expect(within(screen.getByTestId('admin-live')).getByText('61 ms')).toBeTruthy();
    const stats = screen.getByRole('region', { name: 'Player stats' });
    expect(stats.textContent).toContain('In line23');
    expect(stats.textContent).toContain('Server busy88 %');
  });
});
