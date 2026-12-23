// @vitest-environment jsdom
/**
 * The Box screen: a drag between grid and party strip (deposit, withdraw, swap, the refused last member), Select mode
 * (what fits, one request at a time, one toast, a stop halfway), the one-press swap, the quick filters, the arrow keys
 * and the stat card. The route's real action runs over a faked `apiFetch` that keeps the server's party and box.
 */
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CreatureInstance } from '@ewa/core';
import { FALLEN_RIBBON } from '@ewa/content';

// jsdom's AbortSignal is not the one Node's Request accepts; React Router builds a Request per navigation.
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

vi.mock('../src/net/api', async (importOriginal) => {
  const m = await importOriginal<Record<string, unknown>>();
  return { ...m, apiFetch: vi.fn() };
});

import { apiFetch } from '../src/net/api';
import { ApiFailure } from '../src/net/apiError';
import { BoxScreen } from '../src/screens/BoxScreen';
import { filterBox } from '../src/screens/box/filter';
import { projectMoves, useBoxMoves } from '../src/screens/box/moves';
import { roveTarget } from '../src/screens/box/useRoving';
import { useNotificationsStore } from '../src/state/notifications';
import { useSessionStore } from '../src/state/session';
import { creature, meFixture } from './fixtures';

const api = apiFetch as unknown as ReturnType<typeof vi.fn>;
const named = (nickname: string, over: Partial<CreatureInstance> = {}): CreatureInstance => creature('glimfin', { id: nickname, nickname, ...over });
const ids = (list: readonly CreatureInstance[]): string[] => list.map((c) => c.id);

let server: { party: CreatureInstance[]; box: CreatureInstance[] };
/** move requests as they reach the server, and the ids it refuses */
let calls: string[];
let refuse: Set<string>;
/** set: a request waits here until released */
let gate: Promise<void> | null;

function open(party: CreatureInstance[], box: CreatureInstance[], url = '/play/box') {
  server = { party, box };
  useSessionStore.getState().hydrateFromMe(meFixture({ party, box }));
  const router = createMemoryRouter(
    [
      { path: '/play/box', element: <BoxScreen /> },
      { path: '/play/party', element: <p>party screen</p> },
    ],
    { initialEntries: [url] },
  );
  render(<RouterProvider router={router} />);
  return router;
}

beforeEach(() => {
  calls = [];
  refuse = new Set();
  gate = null;
  api.mockReset();
  api.mockImplementation(async (key: string, opts?: { body?: { id?: string; partyId?: string; boxId?: string } }) => {
    const b = opts?.body ?? {};
    const move = key === 'partySwap' ? { intent: 'swap' as const, partyId: b.partyId!, boxId: b.boxId! } : key === 'partyWithdraw' || key === 'partyDeposit' ? { intent: key === 'partyWithdraw' ? ('withdraw' as const) : ('deposit' as const), id: b.id! } : null;
    if (move === null) return new Promise(() => undefined); // the eggs, a history: never answered here
    calls.push(move.intent === 'swap' ? `swap ${move.partyId} ${move.boxId}` : `${move.intent} ${move.id}`);
    if (gate !== null) await gate;
    if (refuse.has(b.id ?? b.boxId ?? '')) throw new ApiFailure({ status: 409, code: 'inBattle' });
    const next = projectMoves(server, [move]);
    server = { party: [...next.party], box: [...next.box] };
    return server;
  });
});
afterEach(() => {
  cleanup();
  useBoxMoves.setState({ queue: [] });
  useNotificationsStore.getState().clear();
  useSessionStore.getState().clearSession();
});

const strip = (): HTMLElement => screen.getByRole('region', { name: 'Party' });
const grid = (): HTMLElement => screen.getByTestId('box-drop');
const tilesIn = (el: HTMLElement): (string | null)[] => within(el).queryAllByTestId('box-tile').map((t) => t.getAttribute('data-creature'));
const tile = (id: string): HTMLElement => screen.getAllByTestId('box-tile').find((t) => t.getAttribute('data-creature') === id)!;
const card = (id: string): HTMLElement => within(tile(id)).getByTestId('creaturecard');
const toasts = (): string[] => useNotificationsStore.getState().toasts.map((t) => t.text);
const dataTransfer = { setData: () => undefined, effectAllowed: '' };
const settled = (): Promise<void> => waitFor(() => expect(useBoxMoves.getState().queue).toEqual([]));

function dragTo(id: string, to: HTMLElement): void {
  fireEvent.dragStart(tile(id), { dataTransfer });
  fireEvent.dragOver(to, { dataTransfer });
  expect(to.getAttribute('data-drop')).toBe('over');
  fireEvent.drop(to, { dataTransfer });
}

describe('drag between the grid and the party', () => {
  it('onto an empty slot withdraws, shown before the server answers', async () => {
    let release = (): void => undefined;
    gate = new Promise((r) => (release = r));
    open([named('Ann')], [named('Bob'), named('Cas')]);
    dragTo('Bob', screen.getAllByTestId('party-slot-empty')[0]!);
    expect(tilesIn(strip())).toEqual(['Ann', 'Bob']);
    expect(tilesIn(grid())).toEqual(['Cas']);
    expect(ids(useSessionStore.getState().inventory!.party)).toEqual(['Ann']);
    expect(strip().querySelector('[data-drop]')).toBeNull();
    release();
    await settled();
    expect(calls).toEqual(['withdraw Bob']);
    expect(ids(useSessionStore.getState().inventory!.party)).toEqual(['Ann', 'Bob']);
  });

  it('onto a party member swaps the two; from the strip to the grid deposits', async () => {
    open([named('Ann'), named('Dee')], [named('Bob')]);
    dragTo('Bob', tile('Dee'));
    expect(tilesIn(strip())).toEqual(['Ann', 'Bob']);
    await settled();
    dragTo('Ann', grid());
    expect(tilesIn(strip())).toEqual(['Bob']);
    await settled();
    expect(calls).toEqual(['swap Dee Bob', 'deposit Ann']);
  });

  it('the last party member stays, and says so; a box tile is no target for a box tile', () => {
    open([named('Ann')], [named('Bob')]);
    dragTo('Ann', grid());
    expect(toasts()).toEqual(['Your party needs at least one creature.']);
    fireEvent.dragStart(tile('Bob'), { dataTransfer });
    fireEvent.dragOver(grid(), { dataTransfer });
    expect(grid().getAttribute('data-drop')).toBeNull();
    fireEvent.dragEnd(tile('Bob'));
    expect(calls).toEqual([]);
  });

  it('a refused move puts the creature back and toasts the reason; a fallen one is never sent', async () => {
    open([named('Ann')], [named('Bob'), named('Fay', { ribbons: [FALLEN_RIBBON] })]);
    refuse.add('Bob');
    dragTo('Bob', screen.getAllByTestId('party-slot-empty')[0]!);
    expect(tilesIn(strip())).toEqual(['Ann', 'Bob']);
    await settled();
    expect(tilesIn(strip())).toEqual(['Ann']);
    expect(toasts()).toEqual(['Finish your battle first.']);
    dragTo('Fay', screen.getAllByTestId('party-slot-empty')[0]!);
    expect(toasts()[1]).toMatch(/Fallen/);
    expect(calls).toEqual(['withdraw Bob']);
  });
});

describe('select mode', () => {
  const four = (): CreatureInstance[] => ['P1', 'P2', 'P3', 'P4'].map((n) => named(n));

  it('moves up to the free slots, one request at a time, with one toast; the rest stays picked', async () => {
    let release = (): void => undefined;
    gate = new Promise((r) => (release = r));
    open(four(), [named('Bob'), named('Cas'), named('Eve')]);
    fireEvent.click(screen.getByRole('button', { name: 'Select' }));
    for (const id of ['Bob', 'Cas', 'Eve']) fireEvent.click(card(id));
    expect(screen.getByRole('status').textContent).toBe('3 selected · 2 of 3 fit in your party');
    fireEvent.click(screen.getByRole('button', { name: 'Move 2 to party' }));
    expect(tilesIn(strip())).toEqual(['P1', 'P2', 'P3', 'P4', 'Bob', 'Cas']);
    await waitFor(() => expect(calls).toEqual(['withdraw Bob']));
    release();
    await settled();
    expect(calls).toEqual(['withdraw Bob', 'withdraw Cas']);
    expect(toasts()).toEqual(['Moved 2 creatures to your party.']);
    expect(screen.getByRole('status').textContent).toBe('1 selected · your party is full');
    expect((screen.getByRole('button', { name: 'Move to party' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('stops where the server refuses and says how far it got', async () => {
    open([named('Ann')], [named('Bob'), named('Cas'), named('Eve')]);
    refuse.add('Cas');
    fireEvent.click(card('Bob'), { ctrlKey: true });
    fireEvent.click(card('Cas'), { shiftKey: true });
    fireEvent.click(card('Eve'));
    fireEvent.click(screen.getByRole('button', { name: 'Move 3 to party' }));
    await settled();
    expect(calls).toEqual(['withdraw Bob', 'withdraw Cas']);
    expect(tilesIn(strip())).toEqual(['Ann', 'Bob']);
    expect(toasts()).toEqual(['Finish your battle first.', 'Moved 1 of 3 to your party. The other 2 stayed where they were.']);
  });

  it('party tiles move to the box, one always stays; Escape leaves the mode', async () => {
    open([named('Ann'), named('Dee')], []);
    fireEvent.click(screen.getByRole('button', { name: 'Select' }));
    fireEvent.click(card('Ann'));
    fireEvent.click(card('Dee'));
    expect(screen.getByRole('status').textContent).toBe('2 selected · one must stay in your party');
    fireEvent.click(screen.getByRole('button', { name: 'Move 1 to box' }));
    await settled();
    expect(calls).toEqual(['deposit Ann']);
    expect(toasts()).toEqual(['Moved 1 creature to the box.']);
    fireEvent.keyDown(card('Dee'), { key: 'Escape' });
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.getByRole('button', { name: 'Select' }).getAttribute('aria-pressed')).toBe('false');
  });
});

describe('the selected creature', () => {
  it('a full party: one press on a member swaps it for the selected one', async () => {
    open(['P1', 'P2', 'P3', 'P4', 'P5', 'P6'].map((n) => named(n)), [named('Bob')], '/play/box?c=Bob');
    const members = within(screen.getByRole('group', { name: 'Swap in for' })).getAllByRole('button');
    expect(members).toHaveLength(6);
    fireEvent.click(members[2]!);
    expect(tilesIn(strip())).toEqual(['P1', 'P2', 'Bob', 'P4', 'P5', 'P6']);
    await settled();
    expect(calls).toEqual(['swap P3 Bob']);
    expect(screen.getByRole('button', { name: 'Deposit to box' })).toBeTruthy();
  });

  it('the header leads to the party', async () => {
    const router = open([named('Ann')], []);
    fireEvent.click(screen.getByRole('button', { name: 'Party' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/play/party'));
  });
});

describe('filters', () => {
  const box = [named('Shy', { isShiny: true }), named('Both', { isShiny: true, heldItem: 'Choice Band' }), named('Big', { isAlpha: true }), named('Fav', { favorite: true })];

  it('combine, in the box and in the URL', () => {
    expect(ids(filterBox(box, '', '', 'level', ['shiny', 'held']))).toEqual(['Both']);
    const router = open([named('Ann')], box);
    fireEvent.click(screen.getByRole('button', { name: 'Shiny' }));
    expect(tilesIn(grid())).toEqual(['Shy', 'Both']);
    fireEvent.click(screen.getByRole('button', { name: 'Holding an item' }));
    expect(tilesIn(grid())).toEqual(['Both']);
    expect(router.state.location.search).toBe('?shiny=1&held=1');
    fireEvent.click(screen.getByRole('button', { name: 'Alpha' }));
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(tilesIn(grid())).toHaveLength(4);
  });

  it('the search field shows a key at once and filters just after', async () => {
    const router = open([named('Ann')], box);
    const field = screen.getByRole('searchbox') as HTMLInputElement;
    fireEvent.change(field, { target: { value: 'big' } });
    expect(field.value).toBe('big');
    expect(router.state.location.search).toBe('');
    await waitFor(() => expect(tilesIn(grid())).toEqual(['Big']));
    expect(router.state.location.search).toBe('?q=big');
  });
});

describe('tiles', () => {
  it('the hover and focus card: name, level, types, HP and moves', () => {
    open([named('Ann')], [creature('glimfin', { id: 'g', nickname: 'Pip', level: 12, hp: 9, moves: [{ id: 'Tackle', pp: 1, ppMax: 35 }, { id: 'Ember', pp: 1, ppMax: 25 }] })]);
    expect(card('g').getAttribute('title')).toMatch(/^Pip \(Glimfin\) · Lv 12\nWater \/ Electric\nHP 9 \/ \d+\n• Tackle\n• Ember$/);
  });

  it('the arrows move focus and the one Tab stop; Enter selects', () => {
    const router = open([named('Ann')], ['A', 'B', 'C', 'D', 'E'].map((n) => named(n)));
    // three columns
    for (const [k, t] of within(grid()).getAllByTestId('creaturecard').entries()) t.getBoundingClientRect = () => ({ left: (k % 3) * 80 }) as DOMRect;
    act(() => card('A').focus());
    const go = (key: string): string | null => {
      fireEvent.keyDown(document.activeElement!, { key });
      return document.activeElement!.getAttribute('data-rove');
    };
    expect([go('ArrowRight'), go('ArrowDown'), go('ArrowUp'), go('ArrowRight'), go('ArrowDown'), go('Home')]).toEqual(['B', 'E', 'B', 'C', 'E', 'A']);
    go('ArrowRight');
    expect(within(grid()).getAllByTestId('creaturecard').map((t) => t.tabIndex)).toEqual([-1, 0, -1, -1, -1]);
    fireEvent.keyDown(document.activeElement!, { key: 'Enter' });
    expect(router.state.location.search).toBe('?c=B');
  });

  it('no arrow leaves the grid', () => {
    expect([roveTarget('ArrowLeft', 0, 5, 3), roveTarget('ArrowRight', 4, 5, 3), roveTarget('ArrowUp', 1, 5, 3), roveTarget('ArrowDown', 4, 5, 3), roveTarget('a', 0, 5, 3)]).toEqual([0, 4, 1, 4, null]);
  });
});
