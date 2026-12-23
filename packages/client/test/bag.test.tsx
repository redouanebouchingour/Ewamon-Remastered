// @vitest-environment jsdom
/**
 * Phase C5: `/play/bag`: items grouped consumables / orbs / held / key; Use on a creature → party picker →
 * POST /item/use { item, target, qty } (no-effect creatures disabled with the reason; the picker stays open for the
 * next one, and closes with the last one spent); a TM → Teach → who learns it and which move makes room; a field item uses at once with
 * target null; Give a held item → POST /creature/:id/setup { ability, heldItem }; the `B` key opens the Bag (not Party).
 * Fetch is mocked; every result lands through the one inventory writer.
 */
import { tmItemId } from '@ewa/content';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { RouterProvider, createMemoryRouter } from 'react-router';
import type { RouteObject } from 'react-router';
import { routes } from '../src/app/router';
import { NAV } from '../src/app/TopBar';
import { bagUse, groupBag, matchesItem, noEffectReason } from '../src/data/bag';
import { itemInfo, maxHpOf } from '../src/data/content';
import { __resetApiForTests, storeTokens } from '../src/net/api';
import { __setWorldSessionForTests } from '../src/net/WorldSession';
import type { WorldSession } from '../src/net/WorldSession';
import { setWorldCapabilityOverride } from '../src/scene/worldHost';
import { useNotificationsStore } from '../src/state/notifications';
import { useSessionStore } from '../src/state/session';
import { creature, inOneHour, json, makeJwt, meFixture } from './fixtures';

// the lazy route's first import takes longest on a busy machine: load it before the clock of a test runs
beforeAll(async () => {
  await Promise.all([import('../src/screens/BagScreen'), import('../src/screens/PartyScreen'), import('../src/app/actions'), import('../src/app/PlayShell')]);
}, 60_000);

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

const HURT = creature('bramblecub', { hp: 5, nickname: 'Bramble' });
const FULL = creature('glimfin', { ability: 'Torrent', heldItem: 'Charcoal' });
const FULL_HP = { ...FULL, hp: maxHpOf(FULL) };
const INVENTORY = { potion: 3, repel: 1, spark_orb: 10, Charcoal: 1, 'Oran Berry': 2, 'HM Surf': 1 };

/** what /me answers with, and the server's side of the bag */
let party = [HURT, FULL_HP];
let bag: Record<string, number> = INVENTORY;
/** set to hold the /item/use answers back until released */
let gate: Promise<void> | null = null;

const calls: { path: string; method: string; body: unknown }[] = [];

function respond(url: string, init?: RequestInit): Response {
  const path = url.replace(/^\/api/, '').split('?')[0]!;
  const method = init?.method ?? 'GET';
  if (method === 'POST') calls.push({ path, method, body: JSON.parse(String(init?.body ?? '{}')) });
  if (path === '/me') return json(meFixture({ party: party as never, inventory: bag }));
  if (path === '/auth/refresh') return json({ access: makeJwt(inOneHour()), refresh: 'r2' });
  if (path === '/item/use') {
    const b = JSON.parse(String(init?.body)) as { item: string; target: string | null };
    bag = { ...bag, [b.item]: bag[b.item]! - 1 };
    const events = [{ t: 'itemUsed', item: b.item, target: b.target, qty: 1 }];
    if (b.target === null) return json({ inventory: bag, creaturesUpdated: [], events });
    party = party.map((c) => (c.id === b.target ? { ...c, hp: Math.min(maxHpOf(c), c.hp + 5) } : c));
    return json({ inventory: bag, creaturesUpdated: party.filter((c) => c.id === b.target), events });
  }
  if (path === `/creature/${HURT.id}/setup`) {
    const b = JSON.parse(String(init?.body)) as { ability: string; heldItem: string | null };
    const next = { ...HURT, ability: b.ability, heldItem: b.heldItem };
    return json({ ...next, inventoryDelta: { items: { 'Oran Berry': 1 }, money: null, creaturesAdded: [], creaturesRemoved: [], creaturesUpdated: [next] } });
  }
  const taught = /^\/creature\/([^/]+)\/moves$/.exec(path);
  if (taught !== null) {
    const { moves } = JSON.parse(String(init?.body)) as { moves: string[] };
    return json({ ...party.find((c) => c.id === taught[1])!, moves: moves.map((id) => ({ id, pp: 10, ppMax: 10 })) });
  }
  return json({ message: 'Route not found', error: 'Not Found', statusCode: 404 }, 404);
}

function mount(path: string) {
  const router = createMemoryRouter(routes as RouteObject[], { initialEntries: [path] });
  render(<RouterProvider router={router} />);
  return router;
}

beforeEach(() => {
  calls.length = 0;
  party = [HURT, FULL_HP];
  bag = INVENTORY;
  gate = null;
  localStorage.clear();
  __resetApiForTests();
  useSessionStore.getState().clearSession();
  useNotificationsStore.getState().clear();
  setWorldCapabilityOverride(false);
  __setWorldSessionForTests(fakeWorld);
  storeTokens(makeJwt(inOneHour()), 'refresh-1');
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    if (gate !== null && url.includes('/item/use')) await gate;
    return respond(url, init);
  }));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('bag model', () => {
  it('groups owned items by kind, sorted by name, and skips empty stacks', () => {
    const g = groupBag({ ...INVENTORY, superpotion: 0 });
    expect(g.consumable.map((r) => r.info.id)).toEqual(['potion', 'repel']);
    expect(g.orb.map((r) => r.info.id)).toEqual(['spark_orb']);
    expect(g.held.map((r) => r.info.id)).toEqual(['Charcoal', 'Oran Berry']);
    expect(g.key.map((r) => r.info.id)).toEqual(['HM Surf']);
    expect(g.consumable[0]!.count).toBe(3);
  });

  it('how each item is used, and the no-effect reasons the server would answer', () => {
    expect(['potion', 'repel', 'escape_rope', 'spark_orb', 'Charcoal', 'HM Surf', 'nugget', 'rarecandy'].map(bagUse)).toEqual(['creature', 'field', 'field', 'none', 'give', 'none', 'none', 'creature']);
    expect(noEffectReason('potion', HURT)).toBeNull();
    expect(noEffectReason('potion', FULL_HP)).toBe('Already at full HP');
    expect(noEffectReason('potion', { ...HURT, hp: 0 })).toBe('Fainted');
    expect(noEffectReason('revive', HURT)).toBe('Not fainted');
    expect(noEffectReason('revive', { ...HURT, hp: 0 })).toBeNull();
    expect(noEffectReason('antidote', HURT)).toBe('No status to cure');
    expect(noEffectReason('antidote', { ...HURT, status: ['poison'] })).toBeNull();
    expect(noEffectReason('full_heal', { ...HURT, status: ['sleep'] })).toBeNull();
    expect(noEffectReason('rarecandy', { ...HURT, level: 100 })).toBe('Already level 100');
  });

  it('the search reads names and descriptions, every word', () => {
    expect(matchesItem(itemInfo('potion'), '')).toBe(true);
    expect(matchesItem(itemInfo('potion'), ' POT ')).toBe(true);
    expect(matchesItem(itemInfo('potion'), 'potion hp')).toBe(true);
    expect(matchesItem(itemInfo('potion'), 'potion zzz')).toBe(false);
  });

  it('the nav lists the Bag', () => {
    expect(NAV.map((n) => n.to)).toContain('/play/bag');
  });
});

describe('/play/bag', () => {
  it('renders the four groups with their rows and actions', async () => {
    mount('/play/bag');
    const panel = await screen.findByTestId('panel', {}, { timeout: 15000 });
    const consumables = await within(panel).findByRole('region', { name: 'Consumables' });
    expect(within(consumables).getByRole('listitem', { name: 'Potion ×3' })).toBeTruthy();
    expect(within(consumables).getByRole('button', { name: 'Use Repel' })).toBeTruthy();
    const orbs = within(panel).getByRole('region', { name: 'Orbs' });
    expect(within(orbs).getByText('Throw in battle')).toBeTruthy();
    // every row shows its item's own sprite: an orb its ported art, a potion its slug, an HM the type-tinted disc
    expect(within(orbs).getByRole('listitem', { name: 'Spark Orb ×10' }).querySelector('img')?.getAttribute('src')).toBe('/items/orbs/spark_orb.webp');
    expect(within(consumables).getByRole('listitem', { name: 'Potion ×3' }).querySelector('img')?.getAttribute('src')).toBe('/items/potion.webp');
    expect(within(within(panel).getByRole('region', { name: 'Key items' })).getByRole('listitem', { name: 'HM Surf ×1' }).querySelector('img')?.getAttribute('src')).toBe('/items/hm_water.webp');
    const held = within(panel).getByRole('region', { name: 'Held items' });
    expect(within(held).getByRole('button', { name: 'Give Oran Berry' })).toBeTruthy();
    // who already holds a Charcoal is shown on its row
    expect(within(within(held).getByRole('listitem', { name: 'Charcoal ×1' })).getByText('Held by Glimfin')).toBeTruthy();
    const key = within(panel).getByRole('region', { name: 'Key items' });
    expect(within(key).getByRole('listitem', { name: 'HM Surf ×1' })).toBeTruthy();
    expect(within(key).queryByRole('button')).toBeNull();
  });

  it('Use a potion: the picker disables a full-HP creature and posts the target; the inventory and creature update', async () => {
    mount('/play/bag');
    const panel = await screen.findByTestId('panel', {}, { timeout: 15000 });
    fireEvent.click(await within(panel).findByRole('button', { name: 'Use Potion' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('button', { name: 'Use Potion on Glimfin' }).hasAttribute('disabled')).toBe(true);
    expect(within(dialog).getByText('Already at full HP')).toBeTruthy();
    await act(async () => {
      fireEvent.click(within(dialog).getByRole('button', { name: 'Use Potion on Bramble' }));
    });
    await waitFor(() => expect(useSessionStore.getState().inventory?.items['potion']).toBe(2));
    expect(calls).toEqual([{ path: '/item/use', method: 'POST', body: { item: 'potion', target: HURT.id, qty: 1 } }]);
    expect(useSessionStore.getState().inventory?.party.find((c) => c.id === HURT.id)?.hp).toBe(10);
    expect(useNotificationsStore.getState().toasts.some((t) => t.text === 'Used Potion on Bramble.')).toBe(true);
    // still open for the next one, with the new count and HP in place
    expect(screen.getByTestId('picker-count').textContent).toBe('×2');
    expect(within(dialog).getAllByRole('meter')[0]!.getAttribute('aria-valuenow')).toBe('10');
  });

  it('several uses in a row: only the own button is busy, they go out one at a time, the last one closes the picker', async () => {
    const other = creature('glimfin', { hp: 1, nickname: 'Second' });
    party = [HURT, other];
    bag = { ...INVENTORY, potion: 2 };
    let release = (): void => undefined;
    gate = new Promise((ok) => {
      release = ok;
    });
    mount('/play/bag');
    const panel = await screen.findByTestId('panel', {}, { timeout: 15000 });
    fireEvent.click(await within(panel).findByRole('button', { name: 'Use Potion' }));
    const first = await screen.findByRole('button', { name: 'Use Potion on Bramble' });
    const second = screen.getByRole('button', { name: 'Use Potion on Second' });
    fireEvent.click(first);
    await waitFor(() => expect(first.getAttribute('aria-busy')).toBe('true'));
    expect(second.hasAttribute('disabled')).toBe(false);
    fireEvent.click(second);
    await waitFor(() => expect(second.getAttribute('aria-busy')).toBe('true'));
    await act(async () => release());
    await waitFor(() => expect(useSessionStore.getState().inventory?.items['potion']).toBeUndefined());
    expect(calls.map((c) => (c.body as { target: string }).target)).toEqual([HURT.id, other.id]);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('a TM teaches from the bag: who can learn it and why not, then the move to replace', async () => {
    const four = creature('bramblecub', { nickname: 'Four', moves: ['Tackle', 'Growl', 'Vine Whip', 'Bite'].map((id) => ({ id, pp: 10, ppMax: 10 })) });
    const knows = creature('glimfin', { nickname: 'Knows', moves: [{ id: 'Body Slam', pp: 10, ppMax: 10 }] });
    party = [four, knows];
    bag = { [tmItemId('Body Slam')]: 1 };
    mount('/play/bag?tab=key');
    const panel = await screen.findByTestId('panel', {}, { timeout: 15000 });
    fireEvent.click(await within(panel).findByRole('button', { name: /^Teach TM/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Teach Body Slam' });
    expect(within(dialog).getByText('Already known')).toBeTruthy();
    expect(within(dialog).getByRole('button', { name: 'Teach Body Slam to Knows' }).hasAttribute('disabled')).toBe(true);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Teach Body Slam to Four' }));
    const moves = await within(dialog).findByRole('group', { name: 'Move to forget' });
    expect(calls).toEqual([]);
    await act(async () => {
      fireEvent.click(within(moves).getByRole('button', { name: /Growl/ }));
    });
    await waitFor(() => expect(calls).toEqual([{ path: `/creature/${four.id}/moves`, method: 'POST', body: { moves: ['Tackle', 'Body Slam', 'Vine Whip', 'Bite'] } }]));
    await waitFor(() => expect(useSessionStore.getState().inventory?.party[0]?.moves.map((m) => m.id)).toContain('Body Slam'));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(useSessionStore.getState().inventory?.items[tmItemId('Body Slam')]).toBe(1);
  });

  it('tabs follow ?tab= and skip empty groups on All; the search narrows the open tab', async () => {
    bag = { potion: 3, repel: 1, spark_orb: 10 };
    const router = mount('/play/bag');
    const panel = await screen.findByTestId('panel', {}, { timeout: 15000 });
    await within(panel).findByRole('region', { name: 'Consumables' });
    expect(within(panel).queryByRole('region', { name: 'Held items' })).toBeNull();
    fireEvent.click(within(panel).getByRole('tab', { name: /^Orbs/ }));
    await waitFor(() => expect(router.state.location.search).toBe('?tab=orb'));
    expect(within(panel).queryByRole('region', { name: 'Consumables' })).toBeNull();
    const search = within(panel).getByRole('searchbox', { name: 'Search items' });
    fireEvent.change(search, { target: { value: 'potion' } });
    expect((search as HTMLInputElement).value).toBe('potion');
    fireEvent.click(await within(panel).findByRole('button', { name: 'Show all items' }));
    expect(await within(panel).findByRole('listitem', { name: 'Potion ×3' })).toBeTruthy();
    expect(within(panel).queryByRole('listitem', { name: /Repel/ })).toBeNull();
  });

  it('Use a field item (Repel) posts at once with no target; the row leaves the bag', async () => {
    mount('/play/bag');
    const panel = await screen.findByTestId('panel', {}, { timeout: 15000 });
    await act(async () => {
      fireEvent.click(await within(panel).findByRole('button', { name: 'Use Repel' }));
    });
    await waitFor(() => expect(useSessionStore.getState().inventory?.items['repel']).toBeUndefined());
    expect(calls).toEqual([{ path: '/item/use', method: 'POST', body: { item: 'repel', target: null, qty: 1 } }]);
    expect(useNotificationsStore.getState().toasts.some((t) => t.text === 'Used Repel.')).toBe(true);
    await waitFor(() => expect(within(screen.getByTestId('panel')).queryByRole('listitem', { name: /Repel/ })).toBeNull());
  });

  it('Give a held item: POST /creature/:id/setup with the current ability; the creature holds it', async () => {
    mount('/play/bag');
    const panel = await screen.findByTestId('panel', {}, { timeout: 15000 });
    fireEvent.click(await within(panel).findByRole('button', { name: 'Give Oran Berry' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Holds nothing')).toBeTruthy();
    expect(within(dialog).getByText('Holds Charcoal')).toBeTruthy();
    await act(async () => {
      fireEvent.click(within(dialog).getByRole('button', { name: 'Give Oran Berry to Bramble' }));
    });
    await waitFor(() => expect(useSessionStore.getState().inventory?.party.find((c) => c.id === HURT.id)?.heldItem).toBe('Oran Berry'));
    expect(calls).toEqual([{ path: `/creature/${HURT.id}/setup`, method: 'POST', body: { ability: HURT.ability, heldItem: 'Oran Berry' } }]);
    expect(useSessionStore.getState().inventory?.items['Oran Berry']).toBe(1);
    expect(useNotificationsStore.getState().toasts.some((t) => t.text === 'Oran Berry given to Bramble.')).toBe(true);
  });
});

describe('the B key', () => {
  it('opens the Bag (not the Party) and closes it again', async () => {
    const router = mount('/play');
    await screen.findByTestId('playshell', {}, { timeout: 15000 });
    fireEvent.keyDown(window, { code: 'KeyB', key: 'b' });
    await waitFor(() => expect(router.state.location.pathname).toBe('/play/bag'));
    await screen.findByRole('region', { name: 'Consumables' }, { timeout: 15000 });
    fireEvent.keyDown(window, { code: 'KeyB', key: 'b' });
    await waitFor(() => expect(router.state.location.pathname).toBe('/play'));
  });
});
