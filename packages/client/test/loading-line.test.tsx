// @vitest-environment jsdom
/** The loading screens speak for the world: one line, no machine words, no counts; the next load takes the next line. */
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { setWorldBoot } from '../src/app/bootProgress';
import { LOADING_LINES } from '../src/app/loadingLine';
import { WorldBoot } from '../src/app/WorldBoot';
import { displayName } from '../src/data/content';
import { useSessionStore } from '../src/state/session';
import { meFixture } from './fixtures';

afterEach(cleanup);
const said = (): string | undefined => LOADING_LINES.find((l) => screen.getByTestId('worldboot').textContent!.includes(l));

describe('the loading line', () => {
  it('stands through every step of a load, without a count or a machine word', () => {
    setWorldBoot({ ready: false, label: 'Setting up the light', compile: { loaded: 1, total: 13 }, error: null });
    render(<WorldBoot />);
    const first = said();
    expect(first).toBeDefined();
    act(() => setWorldBoot({ label: 'Calling the creatures', compile: null, loadedBytes: 1e6, totalBytes: 4e6 }));
    expect(said()).toBe(first);
    expect(screen.getByTestId('worldboot').textContent).not.toMatch(/\d|shader|render|\bMB\b/i);
    act(() => setWorldBoot({ ready: true }));
    act(() => setWorldBoot({ ready: false, label: 'Travelling to Ash Route' }));
    expect(said()).toBeDefined();
    expect(said()).not.toBe(first);
  });

  it('fits two rows', () => {
    for (const l of LOADING_LINES) expect(l.length).toBeLessThanOrEqual(72);
  });
});

describe('who is waiting there', () => {
  it('shows the player\'s own team by name, and nothing for somebody who has none yet', async () => {
    useSessionStore.setState({ inventory: null });
    setWorldBoot({ ready: false, error: null });
    render(<WorldBoot />);
    await act(async () => { await import('../src/app/BootTeam'); });
    expect(screen.queryByTestId('bootteam')).toBeNull();
    act(() => useSessionStore.getState().hydrateFromMe(meFixture()));
    const party = useSessionStore.getState().inventory!.party;
    expect(party.length).toBeGreaterThan(0);
    const team = await screen.findByTestId('bootteam');
    expect(team.children).toHaveLength(party.length);
    expect([...team.children].map((li) => li.getAttribute('aria-label'))).toEqual(party.map((c) => displayName(c)));
  });
});
