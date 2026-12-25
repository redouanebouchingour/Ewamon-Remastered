// @vitest-environment jsdom
/** The guide on screen: the objective and its reason, the way there from the live avatar, and when it keeps quiet. */
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { beatDoneFlag, interiorWarps } from '@ewa/content';
import type { ZoneId } from '@ewa/content';
import { __setWorldSessionForTests } from '../src/net/WorldSession';
import type { WorldSession } from '../src/net/WorldSession';
import { useGuideStore } from '../src/guide/state';
import { useSessionStore } from '../src/state/session';
import { DEFAULT_SETTINGS, useSettingsStore } from '../src/state/settings';
import { useTutorialStore } from '../src/state/tutorial';
import { useUiStore } from '../src/state/ui';
import { MemoryRouter } from 'react-router';
import { GuideCard, GuideDriver, GuideMarker, WHY_MS } from '../src/world/GuideCard';
import { TutorialCard } from '../src/world/TutorialCard';
import { storeTokens } from '../src/net/api';
import { PLAYER_ID, creature, inOneHour, json, makeJwt, meFixture } from './fixtures';

const me = { x: 0, z: 6 };
const world = { zoneId: 'mirevale' as ZoneId, selfId: PLAYER_ID, onRoom: () => () => undefined, subscribeState: () => () => undefined, room: { state: { players: { get: (id: string) => (id === PLAYER_ID ? me : undefined) } } } };
const flags = ['met_wynn', beatDoneFlag('first_witness')];
const tick = (ms = 300): void => act(() => void vi.advanceTimersByTime(ms));

beforeEach(() => {
  vi.useFakeTimers();
  Object.assign(me, { x: 0, z: 6 });
  world.zoneId = 'mirevale';
  __setWorldSessionForTests(world as unknown as WorldSession);
  useUiStore.getState().setDialogue(null);
  useSettingsStore.setState(DEFAULT_SETTINGS);
  useSessionStore.getState().clearSession();
  useSessionStore.getState().hydrateFromMe(meFixture({ flags, party: [creature('glimfin', { hp: 20 })] }));
  useTutorialStore.getState().finish(PLAYER_ID);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('the guide card', () => {
  it('says what, why and which way, and counts the metres down as the player walks', () => {
    render(<MemoryRouter><GuideDriver /><GuideCard /></MemoryRouter>);
    tick();
    expect(screen.getByRole('heading').textContent).toBe('Talk to Sable');
    expect(screen.getByText(/Your rival waits on the road/)).toBeTruthy();
    expect(screen.getByTestId('guide-where').textContent).toContain('Mire Route');
    const far = useGuideStore.getState().metres!;
    Object.assign(me, { x: 40, z: 0 });
    tick();
    expect(useGuideStore.getState().metres!).toBeLessThan(far);
    world.zoneId = 'mire_route';
    Object.assign(me, { x: -92, z: 0 });
    tick(600);
    expect(screen.getByTestId('guide-where').textContent).toMatch(/\d+ m.*Sable/);
    Object.assign(me, { x: -60, z: 8 });
    tick();
    expect(screen.getByText('Sable: right here')).toBeTruthy();
  });

  it('one in front that is nearly down gets its potion from the card, and the tutorial waits meanwhile', async () => {
    const calls: unknown[] = [];
    storeTokens(makeJwt(inOneHour()), 'r1');
    vi.stubGlobal('fetch', vi.fn(async (_url: string, init?: RequestInit) => {
      calls.push(JSON.parse(String(init?.body)));
      return json({ inventory: { potion: 4 }, creaturesUpdated: [creature('glimfin', { id: 'g1', hp: 20 })], events: [] });
    }));
    useTutorialStore.setState({ accounts: {} });
    useSessionStore.getState().hydrateFromMe(meFixture({ flags, party: [creature('glimfin', { id: 'g1', hp: 3 })], inventory: { potion: 5 } }));
    world.zoneId = 'mire_route';
    Object.assign(me, { x: -60, z: 8 });
    render(<MemoryRouter initialEntries={['/play']}><GuideDriver /><GuideCard /><TutorialCard /></MemoryRouter>);
    tick();
    expect(screen.getByText('Glimfin needs a rest')).toBeTruthy();
    expect(screen.queryByLabelText('Tutorial')).toBeNull();
    await act(async () => { screen.getByRole('button', { name: 'Give Glimfin a Potion' }).click(); await vi.advanceTimersByTimeAsync(600); });
    expect(calls).toEqual([{ item: 'potion', target: 'g1', qty: 1 }]);
    expect(screen.queryByText('Glimfin needs a rest')).toBeNull();
    expect(screen.getByLabelText('Tutorial')).toBeTruthy();
    vi.unstubAllGlobals();
  });

  it('folds the reason away after a while, and opens it for the next objective', () => {
    render(<MemoryRouter><GuideDriver /><GuideCard /></MemoryRouter>);
    tick();
    expect(screen.getByTestId('guide-card').dataset['fresh']).toBe('true');
    tick(WHY_MS);
    expect(screen.getByTestId('guide-card').dataset['fresh']).toBeUndefined();
    act(() => useSessionStore.getState().hydrateFromMe(meFixture({ flags: [...flags, 'met_sable', beatDoneFlag('mire_rival')], party: [creature('glimfin', { hp: 20 })] })));
    tick();
    expect(screen.getByRole('heading').textContent).toBe('Talk to Mira Thornwell');
    expect(screen.getByTestId('guide-card').dataset['fresh']).toBe('true');
  });

  it('goes away on its own button with the pin, stays away for the next objective, and comes back on the small one', () => {
    render(<MemoryRouter><GuideDriver /><GuideCard /><GuideMarker /></MemoryRouter>);
    tick();
    expect(screen.getByTestId('guide-marker')).toBeTruthy();
    act(() => screen.getByRole('button', { name: 'Hide objective' }).click());
    expect(screen.queryByTestId('guide-card')).toBeNull();
    expect(screen.queryByTestId('guide-marker')).toBeNull();
    expect(useSettingsStore.getState().accessibility.objective).toBe(false);
    act(() => useSessionStore.getState().hydrateFromMe(meFixture({ flags: [...flags, 'met_sable', beatDoneFlag('mire_rival')], party: [creature('glimfin', { hp: 20 })] })));
    tick(WHY_MS);
    expect(screen.queryByTestId('guide-card')).toBeNull();
    // the small map keeps showing the way
    expect(useGuideStore.getState().leg).not.toBeNull();
    act(() => screen.getByRole('button', { name: 'Show objective' }).click());
    expect(screen.getByRole('heading').textContent).toBe('Talk to Mira Thornwell');
    // nobody has seen it yet: its reason is open
    expect(screen.getByTestId('guide-card').dataset['fresh']).toBe('true');
    expect(screen.getByTestId('guide-marker')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Show objective' })).toBeNull();
  });

  it('hidden, its word about healing does not keep the tutorial waiting', () => {
    useTutorialStore.setState({ accounts: {} });
    useSettingsStore.getState().set('accessibility', { objective: false });
    useSessionStore.getState().hydrateFromMe(meFixture({ flags, party: [creature('glimfin', { id: 'g1', hp: 3 })], inventory: { potion: 5 } }));
    world.zoneId = 'mire_route';
    Object.assign(me, { x: -60, z: 8 });
    render(<MemoryRouter initialEntries={['/play']}><GuideDriver /><GuideCard /><TutorialCard /></MemoryRouter>);
    tick();
    expect(useGuideStore.getState().objective?.id).toBe('heal:tired');
    expect(screen.queryByTestId('guide-card')).toBeNull();
    expect(screen.getByLabelText('Tutorial')).toBeTruthy();
  });

  it('leads out of a hall, keeps quiet in a talk, and lets Prof. Wynn finish first', () => {
    const w = interiorWarps('mirevale').find((v) => v.id === 'mirevale.healer.in')!;
    Object.assign(me, { x: w.toX, z: w.toZ });
    render(<MemoryRouter><GuideDriver /><GuideCard /></MemoryRouter>);
    tick();
    expect(screen.getByTestId('guide-where').textContent).toContain('Way out');
    act(() => useUiStore.getState().setDialogue({ speaker: 'Sable', lines: ['No.'], index: 0, targetId: 'x' }));
    expect(screen.queryByTestId('guide-card')).toBeNull();
    act(() => {
      useUiStore.getState().setDialogue(null);
      useTutorialStore.setState({ accounts: {} });
    });
    expect(screen.queryByTestId('guide-card')).toBeNull();
  });
});
