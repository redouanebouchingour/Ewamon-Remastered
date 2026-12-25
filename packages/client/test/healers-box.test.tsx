// @vitest-environment jsdom
/** The box for the Healers on the shop counter: what is in it, who gave most, an amount to add; over half of the money it asks first. */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { __resetApiForTests, storeTokens } from '../src/net/api';
import { HealersBox } from '../src/screens/shop/HealersBox';
import { useSessionStore } from '../src/state/session';
import { inOneHour, makeJwt, meFixture } from './fixtures';

const VIEW = { season: 2, endsAt: '2027-01-31T00:00:00.000Z', all: 3_412_000, list: [{ name: 'Misty', total: 1_200_000 }, { name: 'Brock', total: 40_000 }], you: { season: 60_000, total: 60_000 } };
const gave: number[] = [];

beforeEach(() => {
  __resetApiForTests();
  storeTokens(makeJwt(inOneHour()), 'refresh');
  gave.length = 0;
  vi.stubGlobal('fetch', vi.fn(async (_url: string, init?: RequestInit) => {
    if (init?.method !== 'POST') return Response.json(VIEW);
    const { amount } = JSON.parse(String(init.body)) as { amount: number };
    gave.push(amount);
    return Response.json({ ...VIEW, all: VIEW.all + amount, you: { season: 60_000 + amount, total: 60_000 + amount }, money: 90_000 - amount, flags: amount >= 40_000 ? ['healers:gave_1'] : [] });
  }));
  useSessionStore.getState().hydrateFromMe(meFixture({ money: 90_000 }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('the box on the counter', () => {
  it('says what is in it and what comes next, and takes a gift', async () => {
    render(<HealersBox />);
    expect(await screen.findByText('3,412,000 this season')).toBeTruthy();
    expect(screen.getAllByRole('listitem').map((x) => x.textContent)).toEqual(['Misty1,200,000', 'Brock40,000']);
    expect(screen.getByText(/You gave 60,000 so far.*At 100,000/).textContent).toContain('Open Hand');
    fireEvent.click(screen.getByRole('button', { name: '10,000' }));
    fireEvent.click(screen.getByRole('button', { name: 'Give' }));
    await waitFor(() => expect(gave).toEqual([10_000]));
    expect(await screen.findByText(/You gave 70,000 so far/)).toBeTruthy();
    expect(useSessionStore.getState().inventory!.money).toBe(80_000);
  });

  it('asks before more than half of the money goes, and takes no more than there is', async () => {
    render(<HealersBox />);
    const field = await screen.findByLabelText('Put in');
    expect(screen.getByRole('button', { name: '100,000' }).hasAttribute('disabled')).toBe(true);
    fireEvent.change(field, { target: { value: '50' } });
    expect(screen.getByRole('button', { name: 'Give' }).hasAttribute('disabled')).toBe(true);
    fireEvent.change(field, { target: { value: '50000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Give' }));
    expect(gave).toEqual([]);
    fireEvent.click(await screen.findByRole('button', { name: 'Give 50,000' }));
    await waitFor(() => expect(gave).toEqual([50_000]));
  });
});
