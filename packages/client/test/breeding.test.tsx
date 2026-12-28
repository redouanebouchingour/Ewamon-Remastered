// @vitest-environment jsdom
/**
 * Breeding on the client: the Daycare screen (the pair, the keeper's verdict, the ready egg taken, the creatures to
 * leave), the egg shelf (carried / box, moving one), the hatch reveal (egg, crack, the hatchling's line, Continue),
 * the `eggHatched` message queueing a reveal, the hatched history line, and a bandborn's transform toggle answering
 * the other band at its own hp line.
 */
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BREED_REFUSAL_TEXT, createContentIndex } from '@ewa/content';
import { createBattle, projectBattler } from '@ewa/core';
import type { BandKind, CreatureInstance } from '@ewa/core';
import type { DaycareView } from '@ewa/protocol';

vi.mock('../src/net/api', async (importOriginal) => {
  const m = await importOriginal<Record<string, unknown>>();
  return { ...m, apiFetch: vi.fn() };
});

import { apiFetch } from '../src/net/api';
import { transformOffer } from '../src/battle/transform';
import { routeServerMessage } from '../src/net/messageRouter';
import { eventLine } from '../src/screens/CreatureHistory';
import { DaycareScreen, eggEta, priceLine, verdictLine } from '../src/screens/DaycareScreen';
import { EggShelf } from '../src/screens/EggShelf';
import { useDaycareStore } from '../src/state/daycare';
import { daycareNews, greetFromDaycare, guestsOf, learnsUpTo, lessonLine } from '../src/state/daycareLessons';
import { useMomentsStore } from '../src/state/moments';
import { useReturnStore } from '../src/state/returnVisit';
import { useSessionStore } from '../src/state/session';
import { useUiStore } from '../src/state/ui';
import { setWorldBoot } from '../src/app/bootProgress';
import { CARD_GUARD_MS, HatchReveal } from '../src/world/HatchReveal';
import { STAGE_WAIT_MS, setHatchPlayer } from '../src/app/hatch';
import type { HatchPlayer } from '../src/app/hatch';
import type { HatchBeat } from '@ewa/render';
import { creature, meFixture } from './fixtures';
import { makeCreature } from './battleFuzz';

vi.mock('react-router', async (importOriginal) => {
  const m = await importOriginal<Record<string, unknown>>();
  return { ...m, useNavigate: () => () => undefined };
});

const api = apiFetch as unknown as ReturnType<typeof vi.fn>;
const content = createContentIndex();
const ISO = new Date(Date.now() + 7 * 60_000).toISOString();
const U1 = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

const rex = creature('badlander', { id: 'c-rex', nickname: 'Rex', level: 35 });
const law = creature('lawlander', { id: 'c-law', level: 35 });
const egg = { id: U1, place: 'party' as const, stepsTotal: 900, stepsWalked: 300, bandborn: true, parents: ['Rex', 'Lawlander'] as [string, string], zoneId: 'mirevale', laidAt: ISO };
const view = (over: Partial<DaycareView> = {}): DaycareView => ({
  zoneId: 'mirevale',
  pair: [rex, law] as DaycareView['pair'],
  refusal: null,
  hatches: 'dustcub',
  bandborn: true,
  eggAt: ISO,
  eggReady: false,
  eggs: [egg],
  carryMax: 3,
  eggMax: 12,
  guests: [],
  ...over,
});

beforeEach(() => {
  // the hatch reveal waits until the world is on the screen
  setWorldBoot({ ready: true });
  api.mockReset();
  useDaycareStore.getState().reset();
  useUiStore.getState().reset();
  useSessionStore.getState().hydrateFromMe(meFixture({ party: [creature('bramblecub', { id: 'c-lead' }), creature('dustcub', { id: 'c-cub' })] }));
  useSessionStore.setState({ zoneId: 'mirevale' });
});
afterEach(cleanup);

describe('the Daycare screen', () => {
  it('the keeper\'s verdict reads as one line', () => {
    expect(verdictLine(view({ pair: [] }))).toContain('Leave two');
    expect(verdictLine(view({ pair: [rex] as DaycareView['pair'] }))).toContain('One is here');
    expect(verdictLine(view({ refusal: 'unrelated', hatches: null }))).toContain('share a type');
    expect(verdictLine(view({ refusal: 'legendary', hatches: null }))).toBe(BREED_REFUSAL_TEXT.legendary);
    expect(verdictLine(view())).toBe('They get along. Their eggs hatch into Dustcub.');
    expect(eggEta(new Date(Date.now() + 30_000).toISOString(), Date.now())).toBe('in under a minute');
    expect(eggEta(new Date(Date.now() + 6.5 * 60_000).toISOString(), Date.now())).toBe('in about 7 min');
  });

  it('shows the pair, the bandborn verdict and the eggs; a ready egg is taken', async () => {
    api.mockResolvedValue(view({ eggReady: true }));
    render(<DaycareScreen />);
    const d = await screen.findByTestId('daycare');
    expect(d.textContent).toContain('Rex');
    expect(d.textContent).toContain('Lawlander');
    expect(screen.getByTestId('daycare-verdict').textContent).toContain('Bandborn');
    expect(screen.getAllByTestId('egg-card')).toHaveLength(1);
    // two are left: nothing more can be left
    expect(d.textContent).toContain('The keeper minds two at a time');
    api.mockResolvedValue({ daycare: view({ eggs: [egg, { ...egg, id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' }] }), party: [creature('bramblecub', { id: 'c-lead' })], box: [] });
    fireEvent.click(screen.getByRole('button', { name: /take the egg/i }));
    await waitFor(() => expect(screen.getAllByTestId('egg-card')).toHaveLength(2));
    expect(api).toHaveBeenCalledWith('daycareCollect', { body: {} });
    expect(useSessionStore.getState().inventory?.party.map((c) => c.id)).toEqual(['c-lead']);
  });

  it('leaves a creature from the party or the box (the last party member stays)', async () => {
    api.mockResolvedValue(view({ pair: [], hatches: null, bandborn: false, eggAt: null, eggs: [] }));
    render(<DaycareScreen />);
    await screen.findByTestId('daycare');
    const leave = screen.getAllByRole('button', { name: 'Leave' });
    expect(leave).toHaveLength(2);
    api.mockResolvedValue({ daycare: view({ pair: [creature('dustcub', { id: 'c-cub' })] as DaycareView['pair'], hatches: null, bandborn: false, eggAt: null, eggs: [] }), party: [creature('bramblecub', { id: 'c-lead' })], box: [] });
    fireEvent.click(leave[1]!);
    await waitFor(() => expect(api).toHaveBeenCalledWith('daycareLeave', { body: { id: 'c-cub' } }));
    await waitFor(() => expect(screen.getByTestId('daycare-verdict').textContent).toContain('One is here'));
  });
});

describe('lessons with the keeper', () => {
  const HALF_HOUR = 30 * 60_000;
  const cub = creature('dustcub', { id: 'c-cub', level: 20, nickname: 'Pip' });
  /** Pip, `h` half hours with the keeper, beside a best of `best` */
  const stay = (h: number, best = 50, over: Partial<DaycareView> = {}): DaycareView =>
    view({ pair: [cub] as DaycareView['pair'], hatches: null, bandborn: false, eggAt: null, eggs: [], guests: [{ id: 'c-cub', leftAt: new Date(Date.now() - h * HALF_HOUR - 1000).toISOString(), best }], ...over });
  const line = (v: DaycareView): string => lessonLine(guestsOf(v, Date.now())[0]!, Date.now());

  it('says what it learned, when the next level comes, why none does, and what it costs before anything is pressed', () => {
    expect(line(stay(0))).toBe('Learns its first level in about 30 min.');
    expect(line(stay(2.5))).toBe('2 levels learned. The next one in about 15 min.');
    expect(line(stay(9))).toBe('8 levels learned. That is all for one stay.');
    expect(line(stay(9, 26))).toBe('1 level learned. She stops 5 under your best.');
    expect(line(stay(9, 22))).toBe('Too close to your best to learn here.');
    const g = guestsOf(stay(3), Date.now())[0]!;
    expect(priceLine(g, 5000)).toBe('Take it back at Lv 23 for 900.');
    expect(priceLine(g, 100)).toBe('The lessons cost 900 and you have 100. Taken back now, it is still Lv 20.');
    expect(priceLine(guestsOf(stay(0), Date.now())[0]!, 0)).toBeNull();
    expect(learnsUpTo(cub, [cub, creature('moblaze', { id: 'b', level: 30 })])).toBe(25);
    expect(learnsUpTo(cub, [cub, creature('moblaze', { id: 'b', level: 22 })])).toBe(20);
  });

  it('one button: with the money it brings the lessons on the screen, without it the creature as it was', async () => {
    const grown = { ...cub, level: 23 };
    const res = { daycare: view({ pair: [], hatches: null, bandborn: false, eggAt: null, eggs: [] }), party: [creature('bramblecub', { id: 'c-lead' }), grown], box: [], money: 100, lessons: { id: 'c-cub', from: 20, to: 23, paid: 900, learned: [], offered: ['Bulldoze'] } };
    useSessionStore.setState((st) => ({ inventory: { ...st.inventory!, money: 1000 } }));
    api.mockResolvedValue(stay(3));
    const { unmount } = render(<DaycareScreen />);
    await screen.findByText('Take it back at Lv 23 for 900.');
    api.mockResolvedValue(res);
    fireEvent.click(screen.getByRole('button', { name: 'Take back' }));
    await waitFor(() => expect(useSessionStore.getState().inventory?.money).toBe(100));
    expect(api).toHaveBeenCalledWith('daycareTake', { body: { id: 'c-cub', levels: 3 } });
    // no room for the move: said later, the way the bench says it
    expect(useUiStore.getState().prompts).toEqual([{ kind: 'learnMove', creatureId: 'c-cub', move: 'Bulldoze', bench: true }]);
    unmount();
    api.mockResolvedValue(stay(3));
    render(<DaycareScreen />);
    await screen.findByText(/still Lv 20/);
    api.mockResolvedValue({ ...res, lessons: null });
    fireEvent.click(screen.getByRole('button', { name: 'Take back' }));
    await waitFor(() => expect(api).toHaveBeenLastCalledWith('daycareTake', { body: { id: 'c-cub' } }));
  });

  it('from another town you can look and not touch', async () => {
    useSessionStore.setState({ zoneId: 'solenne' });
    api.mockResolvedValue(stay(3));
    render(<DaycareScreen />);
    expect((await screen.findByRole('button', { name: 'Take back' })).hasAttribute('disabled')).toBe(true);
    expect(screen.getByText(/go to Nan Hob in Mirevale/)).toBeTruthy();
  });

  it('is told once on coming back, not again for the same guest, and not beside the welcome-back card', () => {
    localStorage.clear();
    const now = Date.now();
    const titles = (): string[] => useMomentsStore.getState().queue.map((m) => m.title);
    useMomentsStore.setState({ queue: [], shown: null, announced: [] });
    greetFromDaycare(stay(3), now);
    expect(titles()).toEqual([]);
    const done = stay(9);
    expect(daycareNews(done, now)).toBe('Pip has learned enough with Nan Hob');
    greetFromDaycare(done, now);
    expect(useMomentsStore.getState().queue).toMatchObject([{ title: 'School is out', line: 'Pip is up 8 levels. Nan Hob has it ready for you at the Daycare.', to: '/play/daycare' }]);
    useMomentsStore.setState({ queue: [], announced: [] });
    greetFromDaycare(done, now);
    expect(titles()).toEqual([]);
    useReturnStore.setState({ away: 9 * 3_600_000 });
    greetFromDaycare(stay(0, 50, { eggAt: new Date(now - 1000).toISOString() }), now);
    expect(titles()).toEqual([]);
    useReturnStore.setState({ away: null });
    expect(daycareNews(stay(9, 50, { eggAt: new Date(now - 1000).toISOString() }), now)).toBe('Pip has learned enough with Nan Hob, and there is an egg');
  });
});

describe('the egg shelf', () => {
  it('lists the carried eggs with their steps; one goes to the box', async () => {
    api.mockResolvedValue(view());
    render(<EggShelf place="party" title="Eggs you carry" />);
    const sec = await screen.findByTestId('eggs-party');
    expect(sec.textContent).toContain('1 / 3 carried');
    expect(sec.textContent).toContain('600 steps to go');
    expect(sec.textContent).toContain('Rex × Lawlander');
    api.mockResolvedValue({ daycare: view({ eggs: [{ ...egg, place: 'box' }] }), party: [creature('bramblecub', { id: 'c-lead' })], box: [] });
    fireEvent.click(screen.getByRole('button', { name: 'To box' }));
    await waitFor(() => expect(screen.queryByTestId('eggs-party')).toBeNull());
    expect(api).toHaveBeenCalledWith('eggMove', { params: { id: U1 }, body: { place: 'box' } });
  });
});

describe('the hatch', () => {
  it('eggHatched queues the reveal: the egg, then the hatchling and its line; Continue closes it', async () => {
    vi.useFakeTimers();
    try {
      api.mockResolvedValue(view({ eggs: [] }));
      const born = creature('dustcub', { id: 'c-born', level: 1, bandborn: true, isShiny: true });
      routeServerMessage({ type: 'eggHatched', eggId: U1, creature: born, placement: 'party', parents: ['Rex', 'Lawlander'], zoneId: 'mirevale' }, { handover: async () => undefined, selfId: 'p' });
      expect(useDaycareStore.getState().hatches).toHaveLength(1);
      render(<HatchReveal />);
      expect(screen.getByTestId('hatch-reveal').getAttribute('data-phase')).toBe('wobble');
      expect(screen.getByTestId('egg').getAttribute('data-bandborn')).toBe('true');
      await act(async () => {
        vi.advanceTimersByTime(3000);
      });
      const layer = screen.getByTestId('hatch-reveal');
      expect(layer.getAttribute('data-phase')).toBe('reveal');
      expect(layer.textContent).toContain('Dustcub hatched!');
      expect(layer.textContent).toContain('From Rex and Lawlander');
      expect(layer.textContent).toContain('Shiny');
      expect(layer.textContent).toContain('Bandborn');
      expect(layer.textContent).toContain('joined your party');
      fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
      expect(screen.queryByTestId('hatch-reveal')).toBeNull();
      expect(useDaycareStore.getState().hatches).toHaveLength(0);
    } finally {
      vi.useRealTimers();
    }
  });

  describe('on its 3D stage', () => {
    interface Play { onBeat: (b: HatchBeat) => void; end: (how: 'done' | 'cancelled') => void; tap: ReturnType<typeof vi.fn>; skip: ReturnType<typeof vi.fn>; leave: ReturnType<typeof vi.fn>; cancel: ReturnType<typeof vi.fn> }
    let plays: Play[];
    const stage = (over: Partial<HatchPlayer> = {}): void => setHatchPlayer({
      prepare: async () => undefined,
      ready: () => true,
      ...over,
      play: (_h, onBeat) => {
        let end: Play['end'] = () => undefined;
        const done = new Promise<'done' | 'cancelled'>((res) => { end = res; });
        const p: Play = { onBeat, end, tap: vi.fn(), skip: vi.fn(), leave: vi.fn(), cancel: vi.fn(() => end('cancelled')) };
        plays.push(p);
        return { tap: p.tap, skip: p.skip, leave: p.leave, cancel: p.cancel, done };
      },
    });
    const queue = (id: string, over: Partial<CreatureInstance> = {}): void => useDaycareStore.getState().pushHatch({ eggId: id, creature: creature('dustcub', { id: `c-${id}`, level: 1, ...over }), placement: 'party', parents: ['Rex', 'Lawlander'], zoneId: 'mirevale' });
    const layer = (): HTMLElement => screen.getByTestId('hatch-reveal');
    const beat = (phase: HatchBeat['phase'], n = 0, tier: HatchBeat['tier'] = 'common'): void => act(() => plays.at(-1)!.onBeat({ phase, n, tier }));
    const settle = async (f: () => void): Promise<void> => { await act(async () => { f(); await Promise.resolve(); await Promise.resolve(); }); };

    beforeEach(() => { plays = []; stage(); vi.useFakeTimers(); });
    afterEach(() => { cleanup(); setHatchPlayer(null); useUiStore.getState().setBattle(null); vi.useRealTimers(); });

    it('nothing covers the picture; taps, Space and Enter crack, Escape and Skip go to the burst', () => {
      queue('e1');
      render(<HatchReveal />);
      expect(plays).toHaveLength(1);
      expect(useUiStore.getState().hatching).toBe(true);
      expect(layer().hasAttribute('data-staged')).toBe(true);
      expect(screen.queryByTestId('egg')).toBeNull();
      expect(layer().textContent).toContain('Your egg is moving');
      beat('rock', 1);
      expect(layer().textContent).toContain('Tap to crack');
      expect(screen.getByTestId('pips').getAttribute('data-lit')).toBe('1');
      fireEvent.click(layer());
      fireEvent.click(screen.getByRole('button', { name: /Tap to crack/ }));
      const crack = screen.getByRole('button', { name: /Tap to crack/ });
      expect(document.activeElement).toBe(crack);
      fireEvent.keyDown(crack, { key: ' ' });
      fireEvent.keyDown(crack, { key: ' ', repeat: true });            // a held key cracks once
      fireEvent.keyDown(layer(), { key: 'Enter' });
      expect(plays[0]!.tap).toHaveBeenCalledTimes(4);
      expect(plays[0]!.skip).not.toHaveBeenCalled();
      fireEvent.keyDown(crack, { key: 'Escape' });
      fireEvent.click(screen.getByRole('button', { name: /Skip/ }));
      expect(plays[0]!.skip).toHaveBeenCalledTimes(2);
      expect(plays[0]!.tap).toHaveBeenCalledTimes(4);
      beat('burst', 3);
      fireEvent.click(layer());
      expect(plays[0]!.skip).toHaveBeenCalledTimes(3);
    });

    it('an egg that hatches before the stage stands waits for it, and is never the drawn one', async () => {
      let built: () => void = () => undefined;
      let up = false;
      const prepare = vi.fn((_now?: boolean) => new Promise<void>((res) => { built = () => { up = true; res(); }; }));
      stage({ prepare, ready: () => up });
      queue('e1');
      render(<HatchReveal />);
      expect(prepare.mock.calls).toEqual([[true]]);                   // before the zone's own programs
      await settle(() => vi.advanceTimersByTime(20_000));             // longer than the 3D hatch itself would wait
      expect(screen.queryByTestId('hatch-reveal')).toBeNull();
      expect(useUiStore.getState().hatching).toBe(false);             // the player walks on
      expect(plays).toHaveLength(0);
      await settle(() => built());
      expect(plays).toHaveLength(1);
      expect(layer().hasAttribute('data-staged')).toBe(true);
    });

    it('a stage that never comes holds no egg back for good', async () => {
      stage({ prepare: () => new Promise<void>(() => undefined), ready: () => false });
      queue('e1');
      render(<HatchReveal />);
      await settle(() => vi.advanceTimersByTime(STAGE_WAIT_MS - 1));
      expect(plays).toHaveLength(0);
      await settle(() => vi.advanceTimersByTime(1));
      expect(plays).toHaveLength(1);
    });

    it('the card says what came out; Continue leaves first and lets go of the egg once the world is back, then the next egg', async () => {
      queue('e1', { isShiny: true, bandborn: true });
      queue('e2');
      render(<HatchReveal />);
      expect(screen.queryByTestId('hatch-card')).toBeNull();
      beat('reveal', 3, 'rare');
      const card = screen.getByTestId('hatch-card');
      for (const t of ['Hatched', 'Dustcub', 'From Rex and Lawlander', 'joined your party', 'Shiny', 'Bandborn']) expect(card.textContent).toContain(t);
      expect(card.querySelectorAll('[data-testid="typebadge"]').length).toBeGreaterThan(0);
      expect(screen.getByRole('img', { name: /of 3 stars/ })).toBeTruthy();
      // the last press meant for the egg does not close the card
      fireEvent.click(screen.getByRole('button', { name: 'Continue' }), { detail: 0 });
      fireEvent.click(layer());
      expect(plays[0]!.leave).not.toHaveBeenCalled();
      act(() => { vi.advanceTimersByTime(CARD_GUARD_MS + 1); });
      expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Continue' }));
      fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
      fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
      expect(plays[0]!.leave).toHaveBeenCalledTimes(1);
      expect(useDaycareStore.getState().hatches).toHaveLength(2);
      await settle(() => plays[0]!.end('done'));
      expect(useDaycareStore.getState().hatches.map((h) => h.eggId)).toEqual(['e2']);
      expect(plays).toHaveLength(2);
      expect(useUiStore.getState().hatching).toBe(true);
      beat('reveal', 3);
      act(() => { vi.advanceTimersByTime(CARD_GUARD_MS + 1); });
      fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
      await settle(() => plays[1]!.end('done'));
      expect(useUiStore.getState().hatching).toBe(false);
      expect(screen.queryByTestId('hatch-reveal')).toBeNull();
    });

    it('a battle cuts it off and it plays again after; anything else that ends it leaves the drawn egg', async () => {
      queue('e1');
      render(<HatchReveal />);
      await settle(() => useUiStore.getState().setBattle({ battleId: 'b1' } as unknown as Parameters<ReturnType<typeof useUiStore.getState>['setBattle']>[0]));
      expect(plays[0]!.cancel).toHaveBeenCalled();
      expect(screen.queryByTestId('hatch-reveal')).toBeNull();
      expect(useUiStore.getState().hatching).toBe(false);
      expect(useDaycareStore.getState().hatches).toHaveLength(1);
      await settle(() => useUiStore.getState().setBattle(null));
      expect(plays).toHaveLength(2);
      await settle(() => plays[1]!.end('cancelled'));
      expect(layer().hasAttribute('data-staged')).toBe(false);
      expect(screen.getByTestId('egg')).toBeTruthy();
      expect(useUiStore.getState().hatching).toBe(false);
      expect(useDaycareStore.getState().hatches).toHaveLength(1);
    });
  });

  it('a click skips to the reveal', () => {
    useDaycareStore.getState().pushHatch({ eggId: U1, creature: creature('dustcub', { id: 'c-b', level: 1 }), placement: 'box', parents: ['A', 'B'], zoneId: 'mirevale' });
    render(<HatchReveal />);
    fireEvent.click(screen.getByTestId('hatch-reveal'));
    expect(screen.getByTestId('hatch-reveal').textContent).toContain('went to your box');
  });

  it('the history says where it hatched and from whom', () => {
    expect(eventLine({ kind: 'hatched', at: ISO, speciesId: 'dustcub', zoneId: 'mirevale', parents: ['Rex', 'Lawlander'], trainer: 'ash' })).toBe('Hatched by ash at Mirevale from Rex and Lawlander.');
  });
});

describe('a bandborn in battle', () => {
  function state(c: CreatureInstance, bands: readonly BandKind[]) {
    const foe = makeCreature(content, content.species('mossling'), 40, 'f-0', null);
    const side = (party: CreatureInstance[], kind: 'player' | 'npc', id: string) => ({ kind, party: party.map((x) => projectBattler(x, content)), active: 0, trainerId: id, canFlee: false, canCatch: false });
    return createBattle({ id: 'bb', format: 'trainer', zoneId: 'mirevale', terrain: 'grove', seed: 7, sides: [{ ...side([c], 'player', 'p0'), bands }, side([foe], 'npc', 'n')] }, content).state;
  }

  it('its Majin form answers the Tenjin Band while healthy; a plain one does not', () => {
    const base = makeCreature(content, content.species('badlander'), 40, 'm-0', 'p0');
    const healthy = { ...base, bandborn: true as const };
    const st = state(healthy, ['tenjin']);
    expect(transformOffer(st, 0, st.sides[0].party[0])).toEqual({ kind: 'tenjin', enabled: true, reason: null });
    const plain = state(base, ['tenjin']);
    expect(transformOffer(plain, 0, plain.sides[0].party[0])).toBeNull();
  });
});
