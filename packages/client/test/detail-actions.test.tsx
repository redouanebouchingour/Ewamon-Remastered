// @vitest-environment jsdom
/**
 * The creature detail's own actions: Evolve shows only while the server would take it and queues the shared prompt;
 * "Known by level" lists what `POST /creature/:id/moves` accepts; ability and held item apply on choosing; every move
 * row can be inspected; the learn-move prompt says where a skipped move is found again.
 */
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router';
import { TRADE_EVOLVE_RIBBON, tmItemId } from '@ewa/content';
import { expToLevel } from '@ewa/core';
import type { CreatureInstance } from '@ewa/core';
import { HELD_ITEMS, move as moveDef } from '../src/data/content';
import { CreatureDetail } from '../src/screens/CreatureDetail';
import { readyEvolution, relearnableMoves, skipHint } from '../src/screens/detail/rules';
import { moveFacts } from '../src/screens/detail/MoveRow';
import type { IntentFetcher, IntentPayload } from '../src/screens/shared';
import { useSessionStore } from '../src/state/session';
import { useUiStore } from '../src/state/ui';
import { PostBattlePrompts } from '../src/world/PostBattlePrompts';
import { creature, meFixture } from './fixtures';

const at = (speciesId: string, level: number, over: Partial<CreatureInstance> = {}): CreatureInstance => creature(speciesId, { level, exp: expToLevel(level), ...over });
const slot = (id: string) => ({ id, pp: 10, ppMax: 10 });

/** A fetcher that stays busy with the last payload until `settle`. */
function fakeFetcher() {
  const sent: IntentPayload[] = [];
  let pending: IntentPayload | null = null;
  const fetcher = (): IntentFetcher => ({
    submit: (p) => { sent.push(p); pending = p; },
    busy: (pred) => pending !== null && (pred?.(pending) ?? true),
    result: undefined,
    idle: pending === null,
  });
  return { sent, fetcher, settle: () => { pending = null; } };
}

function detail(c: CreatureInstance, f: IntentFetcher, layout: 'band' | 'column' = 'band') {
  return <MemoryRouter><CreatureDetail creature={c} fetcher={f} layout={layout} /></MemoryRouter>;
}

beforeEach(() => {
  useUiStore.getState().reset();
  useSessionStore.getState().clearSession();
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ code: 'notFound' }), { status: 404, headers: { 'content-type': 'application/json' } })));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('Evolve', () => {
  it('mirrors the server: level, honor split and a pending trade; never a stone, a fallen one or too low a level', () => {
    expect(readyEvolution(at('bramblecub', 15))).toBeNull();
    expect(readyEvolution(at('bramblecub', 16))).toEqual({ into: 'briarbear', trade: false });
    expect(readyEvolution(at('dustcub', 30, { honor: 2 }))).toEqual({ into: 'lawlander', trade: false });
    expect(readyEvolution(at('dustcub', 30, { honor: -2 }))).toEqual({ into: 'badlander', trade: false });
    expect(readyEvolution(at('glowtent', 40))).toBeNull();
    expect(readyEvolution(at('glowtent', 5, { ribbons: [TRADE_EVOLVE_RIBBON] }))).toEqual({ into: 'toxiveil', trade: true });
    expect(readyEvolution(at('embrock', 60))).toBeNull();
    expect(readyEvolution(at('bramblecub', 16, { ribbons: ['fallen'] }))).toBeNull();
  });

  it.each(['band', 'column'] as const)('the %s layout queues the shared prompt once, also after "Not now"', (layout) => {
    const c = at('bramblecub', 20);
    useSessionStore.getState().hydrateFromMe(meFixture({ party: [c] }));
    render(<>{detail(c, fakeFetcher().fetcher(), layout)}<PostBattlePrompts /></>);
    const open = (): void => { fireEvent.click(screen.getByRole('button', { name: 'Evolve into Briarbear' })); };
    open();
    open();
    expect(useUiStore.getState().prompts).toEqual([{ kind: 'evolve', creatureId: c.id, into: 'briarbear' }]);
    fireEvent.click(screen.getByRole('button', { name: 'Not now' }));
    expect(useUiStore.getState().prompts).toEqual([]);
    open();
    expect(screen.getByTestId('evolveprompt')).toBeTruthy();
  });

  it('is not offered to a creature that is not ready', () => {
    render(detail(at('bramblecub', 15), fakeFetcher().fetcher()));
    expect(screen.queryByRole('button', { name: /^Evolve/ })).toBeNull();
  });
});

describe('Known by level', () => {
  const cub = at('bramblecub', 6, { moves: [slot('Tackle'), slot('Growl')] });

  it('lists the level-up moves up to its level that it does not know', () => {
    expect(relearnableMoves(cub).map((m) => m.move)).toEqual(['Vine Lash', 'Nature Drain', 'Leaf Blade']); // Synthesis is level 15
  });

  it('teaches one: added with a free slot, else in place of the picked move', () => {
    const f = fakeFetcher();
    const view = render(detail(cub, f.fetcher()));
    const list = within(screen.getByRole('list', { name: 'Known by level' }));
    fireEvent.click(list.getByRole('button', { name: 'Teach Leaf Blade to Bramblecub' }));
    expect(f.sent.at(-1)).toMatchObject({ intent: 'teach', id: cub.id, moves: ['Tackle', 'Growl', 'Leaf Blade'] });
    f.settle();
    const full = { ...cub, moves: ['Tackle', 'Growl', 'Vine Lash', 'Nature Drain'].map(slot) };
    view.rerender(detail(full, f.fetcher()));
    fireEvent.click(screen.getByRole('button', { name: 'Teach Leaf Blade to Bramblecub' }));
    const dialog = within(screen.getByRole('dialog', { name: 'Teach Leaf Blade' }));
    fireEvent.click(dialog.getAllByTestId('movebutton')[1]!);
    expect(f.sent.at(-1)).toMatchObject({ intent: 'teach', moves: ['Tackle', 'Leaf Blade', 'Vine Lash', 'Nature Drain'] });
  });

  it('a TM for a move it may know by level gives one row, not two', () => {
    const hat = at('nerohat', 21);
    useSessionStore.getState().hydrateFromMe(meFixture({ party: [hat], inventory: { [tmItemId('Shadow Ball')]: 1, [tmItemId('Ice Beam')]: 1 } }));
    render(detail(hat, fakeFetcher().fetcher()));
    expect(screen.getAllByRole('button', { name: /^Teach Shadow Ball/ })).toHaveLength(1);
    expect(within(screen.getByRole('list', { name: 'Your TMs' })).getAllByTestId('moverow')).toHaveLength(1);
  });

  it('the learn-move prompt says where a skipped move is found, and until which evolution', () => {
    const c = at('bramblecub', 6, { moves: ['Tackle', 'Growl', 'Vine Lash', 'Nature Drain'].map(slot) });
    useSessionStore.getState().hydrateFromMe(meFixture({ party: [c] }));
    useUiStore.getState().enqueuePrompt({ kind: 'learnMove', creatureId: c.id, move: 'Leaf Blade' });
    render(<PostBattlePrompts />);
    expect(screen.getByTestId('learnmoveprompt').textContent).toContain('teach it later in Party or Box, under Teach, Known by level');
    expect(skipHint(c, 'Synthesis')).toBeNull(); // the server would refuse it at this level
    const hat = at('nerohat', 21);
    const child = readyEvolution(at('nerohat', 22))!.into;
    const kept = relearnableMoves(at(child, 100, { moves: [] })).some((m) => m.move === 'Shadow Ball');
    expect(skipHint(hat, 'Shadow Ball')!.includes('until it evolves')).toBe(!kept);
  });
});

describe('move rows', () => {
  it.each(['band', 'column'] as const)('%s: power, accuracy and PP in the row, the description on hover and focus', (layout) => {
    const c = at('bramblecub', 6, { moves: [{ id: 'Tackle', pp: 3, ppMax: 35 }] });
    render(detail(c, fakeFetcher().fetcher(), layout));
    const row = within(screen.getByRole('list', { name: 'Moves' })).getByTestId('moverow');
    const def = moveDef('Tackle')!;
    expect(row.textContent).toContain(moveFacts(def));
    expect(row.textContent).toContain('3/35 PP');
    expect(row.getAttribute('title')).toBe(def.description);
    expect(row.tabIndex).toBe(0);
    // a teachable row is reached through its button, which carries the same description
    const teach = screen.getByRole('button', { name: /^Teach Leaf Blade/ });
    expect(teach.getAttribute('title')).toBe(moveDef('Leaf Blade')!.description);
  });
});

describe('Setup', () => {
  const [a, b] = HELD_ITEMS;
  const items = { [a!.id]: 1, [b!.id]: 1 };

  it('applies a held item on choosing; a second choice waits for the first; the nickname draft stays', () => {
    const c = at('bramblecub', 6, { nickname: 'Bram' });
    useSessionStore.getState().hydrateFromMe(meFixture({ party: [c], inventory: items }));
    const f = fakeFetcher();
    const view = render(detail(c, f.fetcher()));
    fireEvent.change(screen.getByLabelText('Nickname'), { target: { value: 'Bramble' } });
    const held = (): HTMLSelectElement => screen.getByLabelText('Held item');
    fireEvent.change(held(), { target: { value: a!.id } });
    expect(f.sent).toEqual([{ intent: 'setup', id: c.id, ability: c.ability, heldItem: a!.id }]);
    expect(held().value).toBe(a!.id);
    view.rerender(detail(c, f.fetcher()));
    fireEvent.change(held(), { target: { value: b!.id } });
    expect(f.sent).toHaveLength(1);
    act(() => f.settle());
    view.rerender(detail({ ...c, heldItem: a!.id }, f.fetcher()));
    expect(f.sent.at(-1)).toEqual({ intent: 'setup', id: c.id, ability: c.ability, heldItem: b!.id });
    expect(held().value).toBe(b!.id);
    expect((screen.getByLabelText('Nickname') as HTMLInputElement).value).toBe('Bramble');
    expect(screen.queryByRole('button', { name: 'Save setup' })).toBeNull();
  });

  it('shows the real item again after a refusal, and a waiting choice survives selecting another creature', () => {
    const c = at('bramblecub', 6);
    const other = at('mossling', 6);
    useSessionStore.getState().hydrateFromMe(meFixture({ party: [c, other], inventory: items }));
    const f = fakeFetcher();
    const view = render(detail(c, f.fetcher()));
    const held = (): HTMLSelectElement => screen.getByLabelText('Held item');
    fireEvent.change(held(), { target: { value: a!.id } });
    view.rerender(detail(c, f.fetcher()));
    f.settle();
    view.rerender(detail(c, f.fetcher()));
    expect(held().value).toBe('');
    fireEvent.change(held(), { target: { value: a!.id } });
    view.rerender(detail(c, f.fetcher()));
    fireEvent.change(held(), { target: { value: b!.id } });
    view.rerender(detail(other, f.fetcher()));
    expect(f.sent.at(-1)).toMatchObject({ id: c.id, heldItem: b!.id });
    expect(held().value).toBe('');
  });
});
