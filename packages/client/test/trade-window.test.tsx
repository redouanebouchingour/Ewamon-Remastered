// @vitest-environment jsdom
/** The trade window shows the creatures the other trainer puts down, as the server read them. */
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { RouterProvider, createMemoryRouter } from 'react-router';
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

  it('is a swap until both wear a badge: no field for money, and it says when that opens', () => {
    useUiStore.getState().setTrade({
      tradeId: 't1', phase: 'open', offerHash: '00000000', creatures: [], barter: true,
      offers: [{ playerId: 'them', creatureIds: [], money: 0, confirmed: false }, { playerId: '', creatureIds: [], money: 0, confirmed: false }],
    });
    const router = createMemoryRouter([{ path: '/', element: <TradeModal /> }]);
    render(<RouterProvider router={router} />);
    expect(screen.queryByLabelText('Money to offer')).toBeNull();
    expect(screen.getByText(/once you both wear a badge/)).toBeTruthy();
  });
});
