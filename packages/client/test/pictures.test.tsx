/** @vitest-environment jsdom */
/** Moments worth a picture: read off the party, offered once for good, one line that leaves by itself; and the page to show a friend. */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CreatureInstance } from '@ewa/core';
import type { BookPage } from '../src/companion/book';
import { setWorldBoot } from '../src/app/bootProgress';
import { bindPhotoStage } from '../src/photo/state';
import type { PhotoStage } from '../src/photo/state';
import { PAGE, bestPages, drawPage, metOn, wrapText } from '../src/photo/page';
import { useCardTurns } from '../src/state/cards';
import { useCompanionStore } from '../src/state/companions';
import { SETTLE_AT_FIRE_MS, forgetParty, usePictures, watchParty } from '../src/state/pictures';
import { useSessionStore } from '../src/state/session';
import { PICTURE_LINE_MS, PictureLine } from '../src/world/PictureLine';

const c = (id: string, speciesId: string, o: Partial<CreatureInstance> = {}): CreatureInstance => ({ id, speciesId, nickname: null, level: 9, hp: 20, heldItem: null, isAlpha: false, isShiny: false, ribbons: [], status: null, ...o }) as unknown as CreatureInstance;
const offer = () => usePictures.getState().offer;

beforeEach(() => { forgetParty(); usePictures.setState({ told: {}, offer: null }); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe('what is worth one', () => {
  it('the first look at a party says nothing, whatever is in it', () => {
    watchParty('p', [c('a', 'mossling', { isShiny: true })], 0);
    expect(offer()).toBeNull();
  });

  it('one that changed, one with a coat of its own; a swap out of the Box is neither', () => {
    watchParty('p', [c('a', 'mossling')], 0);
    watchParty('p', [c('b', 'rambull'), c('a', 'mossling')], 1);
    expect(offer()).toBeNull();
    watchParty('p', [c('b', 'thornback'), c('a', 'mossling')], 2);
    expect(offer()).toMatchObject({ moment: 'evolved', wish: { about: 'The day it became a Thornback', who: 'lead', creatureId: 'b' } });
    usePictures.getState().drop();
    watchParty('p', [c('b', 'thornback'), c('a', 'mossling'), c('s', 'ampmite', { isShiny: true })], 3);
    expect(offer()).toMatchObject({ moment: 'shiny', wish: { who: 'team', creatureId: 's' } });
  });

  it('once per account, for good; another trainer on this computer has their own', () => {
    usePictures.getState().shown('p', 'evolved');
    watchParty('p', [c('a', 'mossling')], 0); watchParty('p', [c('a', 'thornback')], 1);
    expect(offer()).toBeNull();
    watchParty('q', [c('z', 'mossling')], 2); expect(offer()).toBeNull();
    watchParty('q', [c('z', 'thornback')], 3); expect(offer()?.moment).toBe('evolved');
  });
});

describe('what was offered, in the browser', () => {
  it('has a version, and what was stored before it had one still counts', async () => {
    usePictures.getState().shown('me', 'shiny');
    expect(JSON.parse(localStorage.getItem('ewa-pictures')!)).toEqual({ state: { told: { me: ['shiny'] } }, version: 1 });
    localStorage.setItem('ewa-pictures', JSON.stringify({ state: { told: { me: ['team'] } }, version: 0 }));
    await usePictures.persist.rehydrate(); expect(usePictures.getState().told).toEqual({ me: ['team'] });
  });
});

describe('the line', () => {
  const party = ['mossling', 'rambull', 'ampmite'].map((sp, i) => c(`c${i}`, sp));
  const request = vi.fn();
  let undo: () => void;
  beforeEach(() => {
    vi.useFakeTimers();
    request.mockClear();
    undo = bindPhotoStage({ request } as unknown as PhotoStage);
    useCardTurns.setState({ waiting: [], banner: false });
    useSessionStore.setState({ profile: { id: 'p' }, inventory: { party, box: [] } } as never);
    useCompanionStore.setState({ camping: false, petting: false });
    act(() => setWorldBoot({ ready: true }));
  });
  afterEach(() => undo());
  const show = () => render(<MemoryRouter initialEntries={['/play']}><PictureLine /></MemoryRouter>);
  const line = () => screen.queryByTestId('picture-line');

  it('comes when everybody has lain down, says one thing, goes by itself and never comes again', () => {
    show();
    act(() => useCompanionStore.setState({ camping: true }));
    act(() => void vi.advanceTimersByTime(SETTLE_AT_FIRE_MS - 100)); expect(line()).toBeNull();
    act(() => void vi.advanceTimersByTime(200)); expect(line()!.textContent).toContain('All three of your Ewamon are sitting round the fire.');
    act(() => void vi.advanceTimersByTime(PICTURE_LINE_MS + 10)); expect(line()).toBeNull();
    act(() => useCompanionStore.setState({ camping: false })); act(() => useCompanionStore.setState({ camping: true }));
    act(() => void vi.advanceTimersByTime(SETTLE_AT_FIRE_MS + 1000)); expect(line()).toBeNull();
    expect(usePictures.getState().told).toEqual({ p: ['team'] });
  });

  it('opens photo mode for that picture; waits for a card and for a hand', () => {
    show();
    act(() => useCompanionStore.setState({ camping: true, petting: true }));
    act(() => useCardTurns.setState({ waiting: ['moment'], banner: false }));
    act(() => void vi.advanceTimersByTime(SETTLE_AT_FIRE_MS + 100)); expect(line()).toBeNull();
    act(() => useCompanionStore.setState({ petting: false })); expect(line()).toBeNull();
    act(() => useCardTurns.setState((st) => ({ waiting: st.waiting.filter((w) => w !== 'moment') }))); expect(line()).not.toBeNull();
    fireEvent.click(line()!);
    expect(request).toHaveBeenCalledWith({ about: 'The whole team, by the fire', who: 'team', moment: 'team', creatureId: null });
  });
});

describe('the page for a friend', () => {
  const page = (kind: BookPage['kind'], at: number, text: string = kind): BookPage => ({ kind, at, text, speciesId: null });
  const book = [page('met', 1), page('firstWin', 2), page('closeCall', 3), page('closeCall', 5), page('leader', 4), page('picture', 6), page('road', 7)];

  it('has the three best lines, no two of a kind, in the order they happened; never a line about a picture', () => {
    expect(bestPages(book).map((p) => [p.kind, p.at])).toEqual([['leader', 4], ['closeCall', 5], ['road', 7]]);
    expect(bestPages([page('picture', 1)])).toEqual([]);
    expect(metOn(book)).toBe(1); expect(metOn([page('road', 7)])).toBeNull();
  });

  /** A context where a letter is as wide as half its size. */
  const recorder = () => {
    const texts: { t: string; x: number; y: number; w: number }[] = [];
    const c2 = new Proxy({ font: '10px x' } as Record<string, unknown>, {
      get: (o, k: string) => k === 'measureText' ? (t: string) => ({ width: t.length * Number(/(\d+(\.\d+)?)px/.exec(o['font'] as string)![1]) * 0.42 })
        : k === 'fillText' ? (t: string, x: number, y: number) => void texts.push({ t, x, y, w: t.length * Number(/(\d+(\.\d+)?)px/.exec(o['font'] as string)![1]) * 0.42 })
          : k in o ? o[k] : () => undefined,
      set: (o, k: string, v) => { o[k] = v; return true; },
    });
    return { c: c2 as unknown as CanvasRenderingContext2D, texts };
  };

  it('wraps by words and cuts the last line', () => {
    const { c: x } = recorder();
    expect(wrapText(x, 'aa bb cc dd', 22, 2)).toEqual(['aa bb', 'cc dd']);
    expect(wrapText(x, 'aa bb cc dd ee ff', 26, 2)[1]!.endsWith('…')).toBe(true);
  });

  it('keeps every word on the sheet, with the longest names and lines there are', () => {
    vi.stubGlobal('Path2D', class {});
    const long = 'It landed the last blow on Comptroller Varn of the Office of Remembrance and Provision’s Zenryuthunderclaw, on the Long Forgewall Crossing.';
    const { c: x, texts } = recorder();
    drawPage(x, { name: 'Bartholomew the Third', species: 'Zenryu', trainer: 'A_very_long_name_123', types: ['Dragon', 'Steel'], shiny: true, since: Date.UTC(2026, 10, 3), between: 'It shuts its eyes when you lay a hand on it.', counts: ['1,204.5 km on the road', '12,031 fights won', '312 evenings at a fire', '99 times patched up'], pages: [page('leader', 1, long), page('closeCall', 2, long), page('raid', 3, long)] },
      { picture: null, sprite: null, spriteFilter: '', colour: '#444' });
    for (const t of texts) { expect(t.x + t.w, t.t).toBeLessThanOrEqual(PAGE.width); expect(t.y, t.t).toBeLessThan(PAGE.height - 20); }
    const foot = texts.at(-1)!; const above = texts.at(-2)!;
    expect(above.y + 30).toBeLessThan(foot.y);
    vi.unstubAllGlobals();
  });
});
