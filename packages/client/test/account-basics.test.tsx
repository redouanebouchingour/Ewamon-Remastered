// @vitest-environment jsdom
/** The launch basics in the client: deleting the account, a word to us, faults that report themselves, and the privacy page for everybody. */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { RouterProvider, createMemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DisclaimerGate } from '../src/app/Disclaimer';
import { gateFor } from '../src/app/UnsupportedViewport';
import { __resetApiForTests, storeTokens } from '../src/net/api';
import { ApiFailure } from '../src/net/apiError';
import { pageOf, reportFault, startCrashReports } from '../src/net/crashReports';
import { hasRefreshToken } from '../src/net/tokens';
import { AccountTab } from '../src/screens/AccountTab';
import { PrivacyPage } from '../src/screens/PrivacyPage';
import { useNotificationsStore } from '../src/state/notifications';
import { useSessionStore } from '../src/state/session';
import { inOneHour, json, makeJwt, meFixture } from './fixtures';

// jsdom's AbortSignal is not the one Node's Request accepts; React Router builds a Request per navigation (as in routes.test)
const Native = globalThis.Request;
class PatchedRequest extends Native {
  constructor(input: RequestInfo | URL, init: RequestInit = {}) {
    const { signal, ...rest } = init;
    super(input, rest);
    Object.defineProperty(this, 'signal', { value: signal ?? new AbortController().signal });
  }
}
globalThis.Request = PatchedRequest as typeof Request;

const posts: { path: string; body: Record<string, unknown> }[] = [];
let answer: (path: string) => Response = () => new Response(null, { status: 204 });

beforeEach(() => {
  localStorage.clear();
  __resetApiForTests();
  storeTokens(makeJwt(inOneHour()), 'refresh');
  useSessionStore.getState().hydrateFromMe(meFixture());
  posts.length = 0;
  answer = () => new Response(null, { status: 204 });
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    const path = url.replace(/^\/api/, '');
    posts.push({ path, body: JSON.parse(String(init?.body ?? '{}')) as Record<string, unknown> });
    return answer(path);
  }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const mount = () => {
  const router = createMemoryRouter([{ path: '/play/settings', element: <AccountTab /> }, { path: '/login', element: <p>log in here</p> }], { initialEntries: ['/play/settings'] });
  render(<RouterProvider router={router} />);
};

describe('deleting the account', () => {
  it('asks for the password, says so when it is wrong, and ends on the log-in page with nothing left to log in with', async () => {
    mount();
    fireEvent.click(screen.getByRole('button', { name: 'Delete account' }));
    const go = screen.getByRole('button', { name: 'Delete for good' }) as HTMLButtonElement;
    expect(go.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('Your password'), { target: { value: 'nope' } });
    answer = () => json({ code: 'wrongPassword' }, 403);
    fireEvent.click(go);
    await screen.findByText('That is not your password.');
    expect(hasRefreshToken()).toBe(true);

    answer = () => new Response(null, { status: 204 });
    fireEvent.change(screen.getByLabelText('Your password'), { target: { value: 'right one' } });
    fireEvent.click(go);
    await screen.findByText('log in here');
    expect(posts.at(-1)).toEqual({ path: '/me/delete', body: { password: 'right one' } });
    expect(hasRefreshToken()).toBe(false);
    expect(useSessionStore.getState().profile).toBeNull();
    await waitFor(() => expect(useNotificationsStore.getState().toasts.map((t) => t.text)).toEqual(['Your account was deleted.']));
  });
});

describe('a word to us', () => {
  it('goes with the page and the version, and needs a few letters', async () => {
    mount();
    fireEvent.click(screen.getByRole('button', { name: 'Write to us' }));
    const send = screen.getByRole('button', { name: 'Send' }) as HTMLButtonElement;
    fireEvent.change(screen.getByLabelText(/What went wrong/), { target: { value: ' a ' } });
    expect(send.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText(/What went wrong/), { target: { value: ' the door is shut ' } });
    fireEvent.click(send);
    await waitFor(() => expect(screen.queryByTestId('feedback')).toBeNull());
    expect(posts).toMatchObject([{ path: '/feedback', body: { kind: 'bug', text: 'the door is shut', page: '/play/settings' } }]);
  });
});

describe('faults report themselves', () => {
  it('each once, ours only, and at most ten a visit', () => {
    const stop = startCrashReports(true);
    for (let i = 0; i < 3; i++) window.dispatchEvent(new ErrorEvent('error', { error: new TypeError('x is not a function') }));
    reportFault('promise', new ApiFailure({ status: 500, code: 'internal' }));
    reportFault('error', new TypeError('Failed to fetch'));
    reportFault('promise', new DOMException('left', 'AbortError'));
    reportFault('error', 'ResizeObserver loop completed with undelivered notifications.');
    expect(posts.map((p) => [p.path, p.body['message']])).toEqual([['/client-errors', 'TypeError: x is not a function']]);
    for (let i = 0; i < 20; i++) reportFault('error', new Error(`fault ${i}`));
    expect(posts).toHaveLength(10);
    stop();
    reportFault('error', new Error('after the end'));
    expect(posts).toHaveLength(10);
  });

  it('names a page and never whose it is', () => {
    expect(['/', '/play', '/play/players/ann', '/reset'].map(pageOf)).toEqual(['/', '/play', '/play/players/:id', '/reset']);
  });
});

describe('the privacy page', () => {
  it('is open to everybody, on any screen, before the first-visit notice', () => {
    localStorage.clear();
    const router = createMemoryRouter([{ path: '/privacy', element: <PrivacyPage /> }], { initialEntries: ['/privacy'] });
    render(<DisclaimerGate router={router}><RouterProvider router={router} /></DisclaimerGate>);
    expect(screen.getByRole('heading', { name: 'Privacy' })).toBeTruthy();
    expect(gateFor('/privacy', false, { touch: true, phone: true, landscape: false, room: false, bars: true }, false)).toBe('open');
    expect(gateFor('/privacy', false, { touch: false, phone: false, landscape: true, room: true, bars: false }, false)).toBe('open');
  });
});
