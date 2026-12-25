// @vitest-environment jsdom
/** Where the nearest shop is: the menu greys Shop where nobody sells, and the shop's page says the same. And the menu's Log out. */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { zoneName } from '../src/data/content';
import { hasShop, nearestShop } from '../src/guide/zones';
import { MainMenu } from '../src/screens/MainMenu';
import { ShopScreen } from '../src/screens/ShopScreen';
import { useSessionStore } from '../src/state/session';
import { meFixture } from './fixtures';

// jsdom's AbortSignal is not the one Node's Request takes, and React Router builds a Request per navigation (as routes.test)
beforeAll(() => {
  const Native = globalThis.Request;
  class PatchedRequest extends Native {
    constructor(input: RequestInfo | URL, init: RequestInit = {}) {
      const { signal, ...rest } = init;
      super(input, rest);
      Object.defineProperty(this, 'signal', { value: signal ?? new AbortController().signal });
    }
  }
  globalThis.Request = PatchedRequest as typeof Request;
});

const BADGES = ['bloom', 'forge', 'current', 'spark', 'fault', 'wraith', 'steel'];

function mount(path: string) {
  const zoneId = useSessionStore.getState().zoneId;
  // the loader's answer comes with the page: jsdom's AbortSignal is not the one the router's Request takes
  const data = { kind: 'noShop', zoneId };
  const router = createMemoryRouter(
    [
      { path: '/play/menu', element: <MainMenu /> },
      { path: '/login', element: <p>Log in here</p> },
      { id: 'shop', path: '/play/shop', element: <ShopScreen />, loader: () => data },
    ],
    { initialEntries: [path], ...(path === '/play/shop' ? { hydrationData: { loaderData: { shop: data } } } : {}) },
  );
  render(<RouterProvider router={router} />);
}

function standIn(zoneId: string, badges: readonly string[] = BADGES) {
  useSessionStore.getState().hydrateFromMe(meFixture());
  const p = useSessionStore.getState().progression!;
  useSessionStore.setState({ zoneId: zoneId as never, progression: { ...p, badges: badges as never } });
}

afterEach(() => {
  cleanup();
  useSessionStore.getState().clearSession();
});

describe('the nearest shop', () => {
  it('is one crossing from a route between two towns, and never behind a gate that is still shut', () => {
    expect(hasShop('mirevale')).toBe(true);
    expect(hasShop('siege_route')).toBe(false);
    expect(nearestShop('mirevale', [])).toEqual({ zoneId: 'mirevale', hops: 0 });
    expect(nearestShop('mire_route', [])).toEqual({ zoneId: 'mirevale', hops: 1 });
    expect(nearestShop('siege_route', BADGES)!.hops).toBe(1);
    // a dream floor lies on no road
    expect(nearestShop('den_00000000_0', [])).toBeNull();
  });

  it('greys the menu entry and names the town, on the screen and to a screen reader', async () => {
    standIn('mire_route');
    mount('/play/menu');
    const town = zoneName(nearestShop('mire_route', BADGES)!.zoneId);
    const entry = await screen.findByRole('button', { name: `Shop. There is no shop here. Nearest in ${town}.` });
    expect(entry.getAttribute('aria-disabled')).toBe('true');
    expect(entry.textContent).toContain(`Nearest in ${town}`);
    expect(screen.queryByRole('link', { name: /^Shop/ })).toBeNull();
    cleanup();
    standIn('mirevale');
    mount('/play/menu');
    expect((await screen.findByRole('link', { name: /^Shop/ })).getAttribute('href')).toContain('/play/shop');
  });

  it('has Log out last under You, on the second press', async () => {
    standIn('mirevale');
    mount('/play/menu');
    const out = await screen.findByRole('button', { name: /^Log out/ });
    expect(out.closest('section')?.getAttribute('aria-label')).toBe('You');
    fireEvent.click(out);
    expect(out.textContent).toContain('Press again to leave');
    expect(screen.queryByText('Log in here')).toBeNull();
    fireEvent.click(out);
    expect(await screen.findByText('Log in here')).toBeTruthy();
  });

  it('the page itself says where to go', async () => {
    standIn('mire_route');
    mount('/play/shop');
    const town = zoneName(nearestShop('mire_route', BADGES)!.zoneId);
    await waitFor(() => expect(screen.getByTestId('emptystate').textContent).toContain(`The nearest one is in ${town}, the next place along the road.`));
  });
});
