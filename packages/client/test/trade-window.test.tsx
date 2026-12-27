// @vitest-environment jsdom
/** The trade window shows the creatures the other trainer puts down, as the server read them. */
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { PURSE_TRADE_TEXT } from '@ewa/content';
import { useSessionStore } from '../src/state/session';
import { useUiStore } from '../src/state/ui';
import { TradeModal } from '../src/world/TradeModal';
import { creature } from './fixtures';

afterEach(() => {
  cleanup();
  useUiStore.getState().setTrade(null);
});

describe('the trade window', () => {
  it('names what the other trainer gives', () => {
    const given = creature('titanox', { id: '33333333-3333-4333-8333-333333333333', level: 44 });
    useUiStore.getState().setTrade({
      tradeId: 't1', phase: 'open', offerHash: '00000000', creatures: [given],
      offers: [{ playerId: 'them', creatureIds: [given.id], money: 0, confirmed: false }, { playerId: '', creatureIds: [], money: 0, confirmed: false }],
    });
    const router = createMemoryRouter([{ path: '/', element: <TradeModal /> }]);
    render(<RouterProvider router={router} />);
    const list = screen.getByRole('list', { name: /gives$/ });
    expect(within(list).getAllByRole('listitem')).toHaveLength(1);
    expect(within(list).getByText(/Titanox/)).toBeTruthy();
    expect(within(list).getByText(/44/)).toBeTruthy();
    expect(screen.getByLabelText('Money to offer')).toBeTruthy();
  });

  it('keeps what is picked and typed when the other side changes its offer, and follows the server when our own changes', () => {
    const mine = creature('mufflo', { level: 12 });
    const was = useSessionStore.getState().inventory;
    useSessionStore.setState({ inventory: { items: {}, money: 900, party: [mine], box: [] } });
    const offer = (theirs: number, ours: readonly string[] = [], money = 0) => useUiStore.getState().setTrade({
      tradeId: 't1', phase: 'open', offerHash: '00000000', creatures: [],
      offers: [{ playerId: 'them', creatureIds: [], money: theirs, confirmed: false }, { playerId: '', creatureIds: [...ours], money, confirmed: false }],
    });
    offer(0);
    render(<RouterProvider router={createMemoryRouter([{ path: '/', element: <TradeModal /> }])} />);
    const cash = (): string => (screen.getByLabelText('Money to offer') as HTMLInputElement).value;
    const update = (): HTMLButtonElement => screen.getByRole('button', { name: 'Update offer' });
    fireEvent.click(within(screen.getByRole('region', { name: 'Your offer' })).getByText(/Mufflo/));
    fireEvent.change(screen.getByLabelText('Money to offer'), { target: { value: '50' } });
    act(() => offer(250));
    expect(cash()).toBe('50');
    expect(update().disabled).toBe(false);
    // the server has it now
    act(() => offer(250, [mine.id], 50));
    expect(update().disabled).toBe(true);
    act(() => offer(250));
    expect(cash()).toBe('0');
    useSessionStore.setState({ inventory: was });
  });

  it('is a swap until both wear a badge: no field for money, and it says when that opens', () => {
    useUiStore.getState().setTrade({
      tradeId: 't1', phase: 'open', offerHash: '00000000', creatures: [], barter: true,
      offers: [{ playerId: 'them', creatureIds: [], money: 0, confirmed: false }, { playerId: '', creatureIds: [], money: 0, confirmed: false }],
    });
    const router = createMemoryRouter([{ path: '/', element: <TradeModal /> }]);
    render(<RouterProvider router={router} />);
    expect(screen.queryByLabelText('Money to offer')).toBeNull();
    expect(screen.getByText((t) => t.startsWith(PURSE_TRADE_TEXT))).toBeTruthy();
  });
});
