// @vitest-environment jsdom
/** The Party screen's ways around: arrow keys over the lineup (Alt + arrows still reorder), empty slots and the header open the box. */
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

// jsdom's AbortSignal is not the one Node's Request accepts; React Router builds a Request per navigation.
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

vi.mock('../src/net/api', async (importOriginal) => {
  const m = await importOriginal<Record<string, unknown>>();
  return { ...m, apiFetch: vi.fn(() => new Promise(() => undefined)) };
});

import { partyAction } from '../src/app/actions';
import { PartyScreen } from '../src/screens/PartyScreen';
import { useSessionStore } from '../src/state/session';
import { startTouchDevice } from '../src/touch/device';
import { creature, meFixture } from './fixtures';

function open() {
  const router = createMemoryRouter(
    [
      { path: '/play/party', element: <PartyScreen />, action: partyAction },
      { path: '/play/box', element: <p>box screen</p> },
    ],
    { initialEntries: ['/play/party'] },
  );
  render(<RouterProvider router={router} />);
  return router;
}
const rove = (id: string): HTMLElement => document.querySelector<HTMLElement>(`[data-rove="${id}"]`)!;
const order = (): (string | null)[] => [...document.querySelectorAll('[data-rove]')].map((e) => e.getAttribute('data-rove'));

beforeEach(() => {
  useSessionStore.getState().hydrateFromMe(meFixture({ party: ['A', 'B'].map((id) => creature('glimfin', { id, nickname: id })), box: [creature('glimfin', { id: 'C' })] }));
});
afterEach(() => {
  cleanup();
  useSessionStore.getState().clearSession();
});

describe('the party lineup', () => {
  it('the arrows walk the cards and the empty slots; Alt + arrow reorders at once', async () => {
    open();
    [...document.querySelectorAll<HTMLElement>('[data-rove]')].forEach((t, k) => (t.getBoundingClientRect = () => ({ left: k * 80 }) as DOMRect));
    act(() => rove('A').focus());
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' });
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(rove('empty-3'));
    expect(rove('empty-3').tabIndex).toBe(0);
    expect(rove('A').tabIndex).toBe(-1);
    act(() => rove('A').focus());
    await act(async () => void fireEvent.keyDown(rove('A'), { key: 'ArrowRight', altKey: true }));
    expect(order().slice(0, 2)).toEqual(['B', 'A']);
  });

  it.each(['Empty slot 3: open the box', 'Box'])('%s opens the box', async (name) => {
    const router = open();
    fireEvent.click(screen.getByRole('button', { name }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/play/box'));
  });

  it('with nothing in the box the first empty place says so once, and none of them leads there', () => {
    useSessionStore.getState().hydrateFromMe(meFixture({ party: [creature('glimfin', { id: 'A' })] }));
    open();
    expect(screen.getAllByText('Catch another to walk with you')).toHaveLength(1);
    expect(screen.queryByText('Fill from your box')).toBeNull();
    expect(order()).toEqual(['A']);
  });

  it('by finger two buttons move the creature along the row, nothing is dragged, and it stays the one in hand', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('coarse'), addEventListener: () => undefined, removeEventListener: () => undefined }));
    const stop = startTouchDevice();
    try {
      open();
      expect(document.querySelector('li[draggable="true"]')).toBeNull();
      expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Move one place forward' }).disabled).toBe(true);
      await act(async () => void fireEvent.click(screen.getByRole('button', { name: 'Move one place back' })));
      expect(order().slice(0, 2)).toEqual(['B', 'A']);
      expect(rove('A').getAttribute('aria-pressed')).toBe('true');
    } finally {
      stop();
      vi.unstubAllGlobals();
    }
  });
});
