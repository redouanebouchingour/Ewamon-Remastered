// @vitest-environment jsdom
/** After a defeat (SPEC §3.30, world/rest.ts): no fight on offer that nobody can fight, and one press back onto their feet. */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FALLEN_RIBBON, STORY, beatDoneFlag, visitedFlag } from '@ewa/content';
import type { ZoneId } from '@ewa/content';
import { maxHpOf } from '../src/data/content';
import { __setWorldSessionForTests } from '../src/net/WorldSession';
import type { WorldSession } from '../src/net/WorldSession';
import { InteractionTargets, makeInteractable } from '../src/scene/interaction';
import { useNotificationsStore } from '../src/state/notifications';
import { useSessionStore } from '../src/state/session';
import { useTutorialStore } from '../src/state/tutorial';
import { useUiStore } from '../src/state/ui';
import { DialogueBox } from '../src/world/DialogueBox';
import { GuideCard, GuideDriver } from '../src/world/GuideCard';
import { WAKE_LINES, rest, restLabel, restLine, restOffer, teamOutTalk, wake } from '../src/world/rest';
import { PLAYER_ID, creature, meFixture } from './fixtures';

const send = vi.fn();
const me = { x: 0, z: 0 };
const world = { zoneId: 'mire_route' as ZoneId, selfId: PLAYER_ID, send, room: { state: { players: { get: (id: string) => (id === PLAYER_ID ? me : undefined) } } } };
const flags = STORY.slice(0, 2).flatMap((b) => [...b.set, beatDoneFlag(b.id)]);
const down = () => ({ ...creature('glimfin'), hp: 0 });

function stand(zoneId: ZoneId, party = [down(), down()]): void {
  useSessionStore.getState().hydrateFromMe(meFixture({ flags: [...flags, visitedFlag('mirevale')], party }));
  useSessionStore.setState({ zoneId });
  world.zoneId = zoneId;
}
const up = (): void => useSessionStore.setState((s) => ({ inventory: { ...s.inventory!, party: s.inventory!.party.map((c) => ({ ...c, hp: maxHpOf(c) })) } }));
const toasts = (): string[] => useNotificationsStore.getState().toasts.map((t) => t.text);

beforeEach(() => {
  vi.useFakeTimers();
  send.mockClear();
  __setWorldSessionForTests(world as unknown as WorldSession);
  useSessionStore.getState().clearSession();
  useUiStore.setState({ dialogue: null, battle: null });
  useNotificationsStore.setState({ toasts: [] });
  useTutorialStore.getState().finish(PLAYER_ID);
  vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 404 })));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('what is offered', () => {
  it('nothing while somebody can fight, while only the fallen are left, or in a dream', () => {
    stand('mire_route', [down(), creature('glimfin')]);
    expect(restOffer()).toBeNull();
    stand('mire_route', [{ ...down(), ribbons: [FALLEN_RIBBON] }]);
    expect(restOffer()).toBeNull();
    stand('mire_route');
    useSessionStore.setState({ zoneId: 'dreamrift_1_2' as ZoneId });
    expect(restOffer()).toBeNull();
  });
  it('names where it brings you, and that it is free', () => {
    stand('mire_route');
    expect(restLabel(restOffer()!)).toBe('Rest in Mirevale');
    stand('solenne');
    expect(restLabel(restOffer()!)).toBe('Heal the team');
    expect(restLine(restOffer()!)).toContain('costs nothing');
  });
});

describe('before the winner', () => {
  it('the trainer offers the way back up: Enter takes it, Not now leaves it', () => {
    stand('solenne');
    useUiStore.getState().setDialogue(teamOutTalk('Champion Zeon', 'zeon')!);
    render(<MemoryRouter><DialogueBox /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: /Not now/ }));
    expect(useUiStore.getState().dialogue).toBeNull();
    expect(send).not.toHaveBeenCalled();
    act(() => useUiStore.getState().setDialogue(teamOutTalk('Champion Zeon', 'zeon')!));
    expect(screen.getByRole('button', { name: /Heal the team/ })).toBeTruthy();
    fireEvent.keyDown(window, { code: 'Enter' });
    expect(send.mock.calls).toEqual([['rest', { to: 'healer' }]]);
    act(up);
    expect(toasts()).toEqual([expect.stringContaining('Your team is healed')]);
    // up again: the fight is his to give
    expect(teamOutTalk('Champion Zeon', 'zeon')).toBeNull();
  });
  it('the prompt is said again when the team stands, without a step away and back', () => {
    const said: (string | null)[] = [];
    const t = new InteractionTargets((p) => said.push(p?.verb ?? null));
    t.setStatics([makeInteractable('zeon', 'gym', 0, 0, 'Challenge', 'Zeon', 'E')]);
    t.step(0, 0, false);
    t.step(0, 0, false);
    t.refresh();
    t.step(0, 0, false);
    expect(said).toEqual([null, 'Challenge', 'Challenge']);
  });
});

describe('on the road', () => {
  it('the objective carries the button, for whoever chose to stay', () => {
    stand('mire_route');
    render(<MemoryRouter><GuideDriver /><GuideCard /></MemoryRouter>);
    act(() => void vi.advanceTimersByTime(600));
    fireEvent.click(screen.getByRole('button', { name: 'Rest in Mirevale' }));
    expect(send).toHaveBeenCalledWith('rest', { to: 'healer' });
  });
  it('the healer speaks once when they wake there, and not to somebody who came on foot', () => {
    vi.advanceTimersByTime(61_000);
    stand('mire_route');
    wake('mirevale');
    expect(useUiStore.getState().dialogue).toBeNull();
    rest();
    up();
    wake('mirevale');
    expect(WAKE_LINES.map((l) => l.join())).toContain(useUiStore.getState().dialogue!.lines.join());
    useUiStore.getState().setDialogue(null);
    wake('mirevale');
    expect(useUiStore.getState().dialogue).toBeNull();
  });
  it('a word that never comes leaves nothing waiting', () => {
    stand('solenne');
    rest();
    vi.advanceTimersByTime(11_000);
    up();
    expect(toasts()).toEqual([]);
  });
});
