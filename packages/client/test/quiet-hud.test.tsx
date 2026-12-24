// @vitest-environment jsdom
/**
 * The quiet HUD (SPEC §20.9.2i): the top bar and the party strip come when something changed and leave again, a battle has the
 * screen, the HUD key and the setting bring everything; one card at a time, never over a town's name; what a status move does.
 */
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MOVES, allZones } from '@ewa/content';
import { HudKeeper } from '../src/app/HudKeeper';
import { setWorldBoot } from '../src/app/bootProgress';
import { worldTime } from '../src/app/TopBar';
import { moveSay } from '../src/data/moveSay';
import { mayHit } from '../src/talk/fists';
import { setZoneBanner, useCardTurn, useCardTurns } from '../src/state/cards';
import type { CardId } from '../src/state/cards';
import { HUD_ARRIVE_MS, HUD_STAY_MS, useQuietHud } from '../src/state/quietHud';
import { RESEARCH_WAIT_MS, noteResearch, researchShown } from '../src/state/researchNews';
import { useNotificationsStore } from '../src/state/notifications';
import { useSessionStore } from '../src/state/session';
import { DEFAULT_SETTINGS, useSettingsStore } from '../src/state/settings';
import { useUiStore } from '../src/state/ui';
import { MoveButton } from '../src/ui/MoveButton';
import { forgetSeen } from '../src/ui/useFresh';
import { creature, meFixture } from './fixtures';

const wait = (ms: number): void => act(() => void vi.advanceTimersByTime(ms));
const now = (): { bar: boolean; party: boolean } => ({ bar: useQuietHud.getState().bar, party: useQuietHud.getState().party });

beforeEach(() => {
  vi.useFakeTimers();
  forgetSeen();
  useUiStore.getState().reset();
  useNotificationsStore.getState().clear();
  useSettingsStore.setState(DEFAULT_SETTINGS);
  useSessionStore.getState().hydrateFromMe(meFixture({ party: [creature('glimfin', { hp: 20 })] }));
  setWorldBoot({ ready: true });
});
afterEach(() => {
  cleanup();
  setZoneBanner(false);
  setWorldBoot({ ready: false });
  vi.useRealTimers();
});

describe('what is on the screen', () => {
  it('everything on arrival, then the world alone, and a change brings its own part back for a while', () => {
    render(<HudKeeper hasPanel={false} />);
    expect(now()).toEqual({ bar: true, party: true });
    wait(HUD_ARRIVE_MS + 50);
    expect(now()).toEqual({ bar: false, party: false });
    act(() => useSessionStore.setState((st) => ({ inventory: { ...st.inventory!, party: st.inventory!.party.map((c) => ({ ...c, hp: 5 })) } })));
    expect(now()).toEqual({ bar: false, party: true });
    wait(HUD_STAY_MS + 50);
    expect(now()).toEqual({ bar: false, party: false });
    act(() => useSessionStore.setState((st) => ({ inventory: { ...st.inventory!, money: st.inventory!.money + 50 } })));
    expect(now()).toEqual({ bar: true, party: false });
    wait(HUD_STAY_MS + 50);
    expect(now().bar).toBe(false);
  });

  it('a panel has the bar without the strip; a lost connection keeps the bar', () => {
    const { rerender } = render(<HudKeeper hasPanel />);
    expect(now()).toEqual({ bar: true, party: false });
    rerender(<HudKeeper hasPanel={false} />);
    wait(HUD_ARRIVE_MS + 50);
    expect(now().bar).toBe(false);
    act(() => useUiStore.getState().setConnection('reconnecting', 1));
    expect(now().bar).toBe(true);
  });

  it('a battle has neither, also with the setting on; what changed in it is told after it', () => {
    render(<HudKeeper hasPanel={false} />);
    wait(HUD_ARRIVE_MS + 50);
    act(() => useSettingsStore.getState().set('accessibility', { hud: 'all' }));
    expect(now()).toEqual({ bar: true, party: true });
    act(() => useUiStore.setState({ battle: { battleId: 'b' } as never }));
    expect(now()).toEqual({ bar: false, party: false });
    act(() => {
      useSettingsStore.getState().set('accessibility', { hud: 'quiet' });
      useSessionStore.setState((st) => ({ inventory: { ...st.inventory!, party: st.inventory!.party.map((c) => ({ ...c, hp: 3 })) } }));
    });
    wait(60_000);
    act(() => useUiStore.setState({ battle: null }));
    expect(now()).toEqual({ bar: false, party: true });
  });

  it('the HUD key goes round: what changes, everything, nothing', () => {
    const at = (): readonly [boolean, boolean] => [useUiStore.getState().hudVisible, useUiStore.getState().hudAll];
    const key = (always = false): void => useUiStore.getState().toggleHud(always);
    expect(at()).toEqual([true, false]);
    key();
    expect(at()).toEqual([true, true]);
    key();
    expect(at()).toEqual([false, false]);
    key();
    expect(at()).toEqual([true, false]);
    key(true);
    expect(at()).toEqual([false, false]);
    key(true);
    expect(at()).toEqual([true, false]);
  });

  it('the pointer at the top edge brings the bar, and lets it go below it', () => {
    render(<HudKeeper hasPanel={false} />);
    wait(HUD_ARRIVE_MS + 50);
    const move = (y: number): void => act(() => void window.dispatchEvent(new MouseEvent('pointermove', { clientY: y })));
    move(400);
    expect(now().bar).toBe(false);
    move(4);
    expect(now().bar).toBe(true);
    move(400);
    expect(now().bar).toBe(false);
  });

  it('the bar tells the time of the world', () => {
    expect(worldTime(0.5)).toBe('Day 12:00');
    expect(worldTime(20.35 / 24)).toBe('Night 20:21');
  });
});

describe('slap and kick', () => {
  it('never on a child, never on a leader; on a man at the fence they stay', () => {
    expect(['mirevale.child', 'stormrook.child', 'hollow_route.zaptus_watcher', 'forgewall.child'].filter(mayHit)).toEqual([]);
    expect(allZones().flatMap((z) => z.npcs).some((n) => mayHit(n.id))).toBe(true);
  });
});

describe('one card at a time', () => {
  function Card({ id, wants = true }: { readonly id: CardId; readonly wants?: boolean }) {
    return useCardTurn(id, wants) ? <p>{id}</p> : null;
  }
  const shown = (): (string | null)[] => screen.queryAllByText(/./).filter((e) => e.tagName === 'P').map((e) => e.textContent);

  it('the most important goes first, the next follows, and a town name goes before all of them', () => {
    const { rerender } = render(<><Card id="tutorial" /><Card id="moment" /><Card id="band" /></>);
    expect(shown()).toEqual(['moment']);
    act(() => setZoneBanner(true));
    expect(shown()).toEqual([]);
    act(() => setZoneBanner(false));
    rerender(<><Card id="tutorial" /><Card id="moment" wants={false} /><Card id="band" /></>);
    expect(shown()).toEqual(['tutorial']);
    cleanup();
    expect(useCardTurns.getState().waiting).toEqual([]);
  });
});

describe('research is told after the fight', () => {
  const said = (): string[] => useNotificationsStore.getState().toasts.map((t) => t.text);

  it('outside a fight at once; ahead of one it waits for the end; on a result card it is not said twice', () => {
    noteResearch([{ speciesId: 'glimfin', level: 2 }]);
    wait(RESEARCH_WAIT_MS + 10);
    expect(said()).toEqual(['Glimfin: research level 2.']);
    noteResearch([{ speciesId: 'mossling', level: 1 }]);
    act(() => useUiStore.setState({ battle: { battleId: 'b' } as never }));
    wait(30_000);
    expect(said()).toHaveLength(1);
    act(() => useUiStore.setState({ battle: null }));
    expect(said().at(-1)).toBe('Mossling: research level 1.');
    act(() => useUiStore.setState({ battle: { battleId: 'c' } as never }));
    noteResearch([{ speciesId: 'mossling', level: 2 }]);
    researchShown();
    act(() => useUiStore.setState({ battle: null }));
    expect(said()).toHaveLength(2);
  });
});

describe('a move without power', () => {
  it('says on its card what it does, every one of them, in a few words', () => {
    const status = MOVES.filter((m) => m.power === 0);
    expect(status.length).toBeGreaterThan(20);
    for (const m of status) {
      const say = moveSay(m);
      expect(say, m.id).not.toBeNull();
      expect(say!.length, `${m.id}: ${say}`).toBeLessThanOrEqual(48);
    }
    const growl = MOVES.find((m) => m.id === 'Growl')!;
    render(<MoveButton move={growl} pp={40} ppMax={40} onClick={() => undefined} hotkey="4" size="lg" />);
    const text = screen.getByTestId('movebutton').textContent!;
    expect(text).toContain(moveSay(growl)!);
    expect(text).not.toContain('POW');
  });
  it('an attack keeps its number and says nothing', () => {
    expect(MOVES.filter((m) => m.power > 0).every((m) => moveSay(m) === null)).toBe(true);
  });
});
