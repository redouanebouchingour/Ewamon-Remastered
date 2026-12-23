// @vitest-environment jsdom
/**
 * The shop's buying comfort: x5 / x10 / Max and a live total, a quantity that types like a text field, - and + that
 * repeat while held, search + category + column sort, and one question before a big purchase or a bulk sale. Plus the
 * keyboard of the shared Segmented.
 */
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { useState } from 'react';
import { RouterProvider, createMemoryRouter } from 'react-router';
import type { ShopData } from '../src/app/loaders';
import { ShopScreen } from '../src/screens/ShopScreen';
import { resetHaggle } from '../src/state/haggle';
import { useSessionStore } from '../src/state/session';
import { Segmented, Stepper } from '../src/ui/Field';
import { meFixture } from './fixtures';

beforeAll(() => {
  try {
    new Request('http://localhost/', { signal: new AbortController().signal });
  } catch (_e) {
    const Native = globalThis.Request;
    class PatchedRequest extends Native {
      constructor(input: RequestInfo | URL, init: RequestInit = {}) {
        const { signal, ...rest } = init;
        super(input, rest);
        Object.defineProperty(this, 'signal', { value: signal ?? new AbortController().signal });
      }
    }
    globalThis.Request = PatchedRequest as typeof Request;
  }
});

const DATA: ShopData = { kind: 'ok', zoneId: 'mirevale', stock: ['superpotion', 'potion', 'spark_orb'], prices: { superpotion: 700, potion: 300, spark_orb: 200 }, haggle: false };

const sent: unknown[] = [];

async function shop(money: number, inventory: Record<string, number> = {}, path = '/play/shop'): Promise<void> {
  useSessionStore.getState().hydrateFromMe(meFixture({ money, inventory }));
  const action = async ({ request }: { request: Request }): Promise<null> => {
    sent.push(await request.json());
    return null;
  };
  const router = createMemoryRouter([{ path: '/play/shop', loader: () => DATA, action, element: <ShopScreen /> }], { initialEntries: [path] });
  render(<RouterProvider router={router} />);
  await screen.findByRole('table');
}

const row = (item: string): HTMLElement => screen.getByText(item, { selector: 'span' }).closest('tr')!;
const field = (item: string): HTMLInputElement => within(row(item)).getByRole('spinbutton');
const names = (): (string | null | undefined)[] => screen.getAllByRole('row').slice(1).map((r) => within(r).getAllByRole('cell')[0]!.querySelector('span[title]')?.previousElementSibling?.textContent);

beforeEach(() => {
  sent.length = 0;
  resetHaggle();
  useSessionStore.getState().clearSession();
});
afterEach(() => {
  vi.useRealTimers();
  cleanup();
});

describe('ShopScreen quantities', () => {
  it('x5, x10 and Max set the quantity; Max is what the player can afford; the total follows', async () => {
    await shop(2_500);
    const potion = row('Potion');
    fireEvent.click(within(potion).getByRole('button', { name: '5 × Potion' }));
    expect(field('Potion').value).toBe('5');
    expect(potion.textContent).toContain('1,500');
    expect(within(potion).getByRole('button', { name: '10 × Potion' }).hasAttribute('disabled')).toBe(true);
    fireEvent.click(within(potion).getByRole('button', { name: 'Max Potion' }));
    expect(field('Potion').value).toBe('8');
    expect(potion.textContent).toContain('2,400');
  });

  it('a small purchase is one click', async () => {
    await shop(3_000);
    fireEvent.click(screen.getByRole('button', { name: 'Buy Potion' }));
    await waitFor(() => expect(sent).toEqual([{ intent: 'buy', item: 'potion', qty: 1 }]));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('more than half the money (and at least 5,000) asks once', async () => {
    await shop(10_000);
    fireEvent.change(field('Potion'), { target: { value: '20' } });
    fireEvent.click(screen.getByRole('button', { name: 'Buy Potion' }));
    const dialog = await screen.findByRole('dialog', { name: 'Buy 20 × Potion?' });
    expect(dialog.textContent).toContain('4,000'); // money after
    expect(sent).toEqual([]);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Buy for 6,000' }));
    await waitFor(() => expect(sent).toEqual([{ intent: 'buy', item: 'potion', qty: 20 }]));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('selling 10 or more asks; 9 does not; Cancel sells nothing', async () => {
    await shop(0, { potion: 12 }, '/play/shop?tab=sell');
    const sell = screen.getByRole('button', { name: 'Sell Potion' });
    fireEvent.click(within(row('Potion')).getByRole('button', { name: 'Max Potion' }));
    fireEvent.click(sell);
    fireEvent.click(within(await screen.findByRole('dialog', { name: 'Sell 12 × Potion?' })).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(sent).toEqual([]);
    fireEvent.change(field('Potion'), { target: { value: '9' } });
    fireEvent.click(sell);
    await waitFor(() => expect(sent).toEqual([{ intent: 'sell', item: 'potion', qty: 9 }]));
  });
});

describe('ShopScreen finding things', () => {
  it('sorts by a column, both ways', async () => {
    await shop(1_000);
    expect(names()).toEqual(['Super Potion', 'Potion', 'Spark Orb']); // the stall's own order
    fireEvent.click(screen.getByRole('button', { name: 'Price' }));
    expect(names()).toEqual(['Spark Orb', 'Potion', 'Super Potion']);
    fireEvent.click(screen.getByRole('button', { name: 'Price' }));
    expect(names()).toEqual(['Super Potion', 'Potion', 'Spark Orb']);
  });

  it('filters by kind and by text; Clear filters brings everything back', async () => {
    await shop(1_000);
    fireEvent.change(screen.getByRole('combobox', { name: 'Category' }), { target: { value: 'orb' } });
    expect(names()).toEqual(['Spark Orb']);
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search items' }), { target: { value: 'super' } });
    fireEvent.click(await screen.findByRole('button', { name: 'Clear filters' }));
    expect(names()).toHaveLength(3);
  });
});

function Qty({ max = 99 }: { readonly max?: number }) {
  const [v, setV] = useState(3);
  return (
    <>
      <Stepper label="Qty" value={v} min={1} max={max} onChange={setV} />
      <output>{v}</output>
    </>
  );
}
const value = (): string | null => screen.getByRole('status').textContent;

describe('Stepper', () => {
  it('types like a text field: empty for a moment, clamped on blur or Enter', () => {
    render(<Qty />);
    const input = screen.getByRole<HTMLInputElement>('spinbutton');
    fireEvent.change(input, { target: { value: '' } });
    expect(input.value).toBe('');
    fireEvent.change(input, { target: { value: '150' } });
    expect(input.value).toBe('150');
    expect(value()).toBe('99');
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(input.value).toBe('99');
    fireEvent.change(input, { target: { value: '' } });
    fireEvent.blur(input);
    expect(input.value).toBe('99');
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(value()).toBe('98');
  });

  it('repeats while held, stops on release and at the limit; the closing click does not count', () => {
    vi.useFakeTimers();
    render(<Qty max={12} />);
    const plus = screen.getByRole('button', { name: 'Increase Qty' });
    fireEvent.click(plus, { detail: 1 });
    expect(value()).toBe('4');
    fireEvent.pointerDown(plus, { button: 0 });
    for (let i = 0; i < 8; i++) act(() => void vi.advanceTimersByTime(100));
    const held = Number(value());
    expect(held).toBeGreaterThan(5);
    fireEvent.pointerUp(window);
    fireEvent.click(plus, { detail: 1 });
    act(() => void vi.advanceTimersByTime(1_000));
    expect(value()).toBe(String(held));
    fireEvent.pointerDown(plus, { button: 0 });
    for (let i = 0; i < 30; i++) act(() => void vi.advanceTimersByTime(100));
    expect(value()).toBe('12');
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('Segmented', () => {
  it('is one tab stop; the arrows, Home and End choose', () => {
    function Pick() {
      const [v, setV] = useState<'a' | 'b' | 'c'>('a');
      return <Segmented label="Pick" value={v} options={[{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }, { value: 'c', label: 'C' }]} onChange={setV} />;
    }
    render(<Pick />);
    const radios = screen.getAllByRole('radio');
    expect(radios.map((r) => r.tabIndex)).toEqual([0, -1, -1]);
    radios[0]!.focus();
    fireEvent.keyDown(radios[0]!, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(radios[1]);
    expect(radios[1]!.getAttribute('aria-checked')).toBe('true');
    fireEvent.keyDown(radios[1]!, { key: 'End' });
    fireEvent.keyDown(radios[2]!, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(radios[0]);
    fireEvent.keyDown(radios[0]!, { key: 'ArrowLeft' });
    expect(radios.map((r) => r.tabIndex)).toEqual([-1, -1, 0]);
  });
});
