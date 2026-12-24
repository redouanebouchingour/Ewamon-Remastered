/** @vitest-environment jsdom */
/**
 * The book of one Ewamon (.design/companions.md): every line is something the server sent, in the order it happened, and a short book says it is short.
 */
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CompanionBook } from '@ewa/protocol';
import { STAGE_LINE, bookPages, countLine, trainerNameOf } from '../src/companion/book';
import { InteractionTargets, makeInteractable } from '../src/scene/interaction';
import { CreatureBookScreen } from '../src/screens/CreatureBookScreen';
import { useSessionStore } from '../src/state/session';

const net = vi.hoisted(() => ({ book: null as unknown }));
vi.mock('../src/net/api', () => ({ apiFetch: async () => { if (net.book === null) throw new Error('down'); return net.book; } }));
afterEach(() => { cleanup(); net.book = null; });

const ID = '00000000-0000-4000-8000-000000000001';
const day = (n: number, h = 12): string => new Date(Date.UTC(2026, 10, n, h)).toISOString();
const BOOK: CompanionBook = {
  creatureId: ID, stage: 3, walkedM: 12_340, wins: 31, camps: 1, mends: 2, whole: true,
  events: [
    { kind: 'met', at: day(1), how: 'caught', speciesId: 'mossling', level: 4, zoneId: 'mire_route', trainer: 'Kim' },
    { kind: 'badge', at: day(3), badge: 'bloom' },
  ],
  memories: [
    { kind: 'firstWin', at: day(1, 13), foeKind: 'wild', foe: 'ampmite', zoneId: 'mire_route' },
    { kind: 'leader', at: day(3), leagueId: 'mira', species: 'verdatide', zoneId: 'thornwood' },
    { kind: 'closeCall', at: day(4), foeKind: 'player', foe: 'Kira', hp: 2, maxHp: 41, zoneId: 'ash_route' },
    { kind: 'firstCamp', at: day(5), host: 'Kira', zoneId: 'ash_route' },
    { kind: 'road', at: day(6), km: 10, zoneId: 'ash_route' },
    { kind: 'summit', at: day(7), zoneId: 'umbral_observatory' },
  ],
};

describe('the pages', () => {
  it('one sentence each, in the order it happened: the blow before the badge it was for', () => {
    const p = bookPages(BOOK);
    expect(p.map((x) => x.kind)).toEqual(['met', 'firstWin', 'leader', 'badge', 'closeCall', 'firstCamp', 'road', 'summit']);
    expect(p[0]!.text).toBe('You met on Mire Route. It was level 4.');
    expect(p[1]!.text).toBe('The first fight you won together: against a wild Ampmite, on Mire Route.');
    expect(p[4]!.text).toBe('It beat Kira with 2 of its 41 HP left.');
    expect(p[5]!.text).toContain("The fire was Kira's");
    for (const x of p) { expect(x.text).toMatch(/\.$/); expect(x.text).not.toMatch(/\u2014|!|undefined|null/); expect(x.text.length).toBeLessThan(140); }
  });

  it('names a trainer nobody knows any more without guessing', () => {
    expect(trainerNameOf('no_such_trainer')).toBe('another trainer');
  });

  it('counts what there is, and leaves out what there is not', () => {
    expect(countLine(BOOK)).toEqual(['12.3 km on the road', '31 fights won', '1 evening at a fire', '2 times patched up']);
    expect(countLine({ walkedM: 40, wins: 0, camps: 0, mends: 0 })).toEqual([]);
  });
});

describe('the screen', () => {
  const open = (): void => {
    const c = { id: ID, speciesId: 'mossling', nickname: 'Pip', level: 12, heldItem: null, isShiny: false } as never;
    useSessionStore.setState({ inventory: { party: [c], box: [], items: {}, money: 0 } as never });
    render(<MemoryRouter initialEntries={[`/play/book/${ID}`]}><Routes><Route path="/play/book/:id" element={<CreatureBookScreen />} /></Routes></MemoryRouter>);
  };

  it('says what it is like between the two, what was noticed, and every page', async () => {
    net.book = BOOK; open();
    await waitFor(() => expect(screen.getByTestId('companion-book')).toBeTruthy());
    expect(screen.getByText('Pip’s book')).toBeTruthy();
    expect(screen.getByText(STAGE_LINE[3]!)).toBeTruthy();
    expect(screen.getByTestId('companion-book').children).toHaveLength(8);
    expect(screen.getByLabelText('What you have noticed about it').children).toHaveLength(3);
  });

  it('one from before the book says so, and claims no meeting nobody wrote down', async () => {
    net.book = { ...BOOK, stage: 0, whole: false, events: [], memories: [] }; open();
    await waitFor(() => expect(screen.getByText('Nobody wrote down how you met.')).toBeTruthy());
    expect(screen.getByText(/go back further than this book/)).toBeTruthy();
    expect(screen.queryByLabelText('What you have noticed about it')).toBeNull();
  });

  it('no answer: it says so and offers another try', async () => {
    open();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy());
  });
});

describe('E', () => {
  it('means one\'s own Ewamon only when nothing else is there; at a fire it means the Ewamon, not the fire', () => {
    const said: (string | null)[] = [];
    const t = new InteractionTargets((p) => said.push(p?.target ?? null));
    const own = makeInteractable('companion:lead', 'companion', 0, 0, 'Pet', 'Pip', 'E');
    t.offerOwn(own); t.step(0, 0, false);
    expect(t.current?.id).toBe('companion:lead');
    t.addDynamic(makeInteractable('n', 'npc', 2, 0, 'Talk to', 'Oda', 'E')); t.step(0, 0, false);
    expect(t.current?.id).toBe('n');
    t.removeDynamic('n'); t.addDynamic(makeInteractable('camp:fire', 'camp', 1, 0, 'Visit', 'the camp', 'E')); t.step(0, 0, false);
    expect(t.current?.id).toBe('camp:fire');
    t.offerOwn(own, true); t.offerOwn(null); t.offerOwn(own, true); t.step(0, 0, false);
    expect(t.current?.id).toBe('companion:lead');
    t.offerOwn(null); t.step(0, 0, false);
    expect(t.current?.id).toBe('camp:fire');
  });
});
