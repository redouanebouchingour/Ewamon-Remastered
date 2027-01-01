// @vitest-environment jsdom
/** Where somebody came from: what a link, an app and a referrer say, when it is counted, and what an admin reads. */
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ARRIVAL_SOURCES } from '@ewa/protocol';
import { FROM_CODES, arrivalLink, arrivalSource, sourceOf, startArrival } from '../src/net/arrival';
import { setRefreshToken } from '../src/net/tokens';
import { ArrivalsTab, perSource } from '../src/screens/admin/ArrivalsTab';

const SAFARI = 'Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) Version/19.0 Safari/604.1';
const of = (search: string, referrer = '', ua = SAFARI) => sourceOf(search, referrer, ua, 'ewamon.com');

const fetched = vi.fn(async (_url: string, _init?: RequestInit) => new Response(null, { status: 204 }));
beforeEach(() => {
  localStorage.clear();
  fetched.mockClear();
  vi.stubGlobal('fetch', fetched);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.history.replaceState(null, '', '/');
});

describe('where somebody came from', () => {
  it('a link says it, before anything else', () => {
    expect(of('?from=tt', 'https://www.google.com/')).toBe('tiktok');
    expect(of('?from=IG')).toBe('instagram');
    expect(of('?from=constructor')).toBe('other');
    expect(new Set(Object.values(FROM_CODES)).size).toBe(ARRIVAL_SOURCES.length - 3); // all but search, other and direct
  });

  it('without one the app they are in and the page before it do', () => {
    expect(of('', '', `${SAFARI} musical_ly_2025 BytedanceWebview`)).toBe('tiktok');
    expect(of('', '', `${SAFARI} Instagram 300.0`)).toBe('instagram');
    expect(of('', 'https://l.instagram.com/?u=x')).toBe('instagram');
    expect(of('', 'https://old.reddit.com/r/x')).toBe('reddit');
    expect(of('', 'https://t.co/abc')).toBe('x');
    expect(of('', 'https://www.google.co.uk/')).toBe('search');
    expect(of('', 'https://notreddit.com/')).toBe('other');
    expect(of('', 'https://ewamon.com/privacy')).toBe('direct');
    expect(of('')).toBe('direct');
  });
});

describe('the count', () => {
  it('goes out once for somebody without an account, and stores nothing in the browser', () => {
    window.history.replaceState(null, '', '/?from=yt');
    startArrival(true);
    expect(fetched).toHaveBeenCalledTimes(1);
    expect(fetched.mock.calls[0]![0]).toBe('/api/arrivals');
    expect(JSON.parse(String(fetched.mock.calls[0]![1]!.body))).toEqual({ from: 'youtube' });
    expect(arrivalSource()).toBe('youtube');
    expect(arrivalLink()).toBe(`${window.location.origin}/?from=yt`);
    expect(localStorage.length + sessionStorage.length + document.cookie.length).toBe(0);
  });

  it('not for a player who is logged in, and not for a reload', () => {
    setRefreshToken('r');
    startArrival(true);
    localStorage.clear();
    vi.spyOn(performance, 'getEntriesByType').mockReturnValueOnce([{ type: 'reload' } as PerformanceNavigationTiming]);
    startArrival(true);
    expect(fetched).not.toHaveBeenCalled();
    expect(arrivalLink()).toBe(window.location.origin);
  });
});

describe('what an admin reads', () => {
  const NOW = Date.parse('2027-01-20T12:00:00Z');
  const row = (day: string, source: 'tiktok' | 'direct', visits: number, signups = 0, battled = 0) => ({ day, source, visits, signups, battled, nextDay: 0, weekLater: 0 });
  const rows = [row('2027-01-20', 'direct', 5), row('2027-01-20', 'tiktok', 40, 4, 3), row('2027-01-14', 'tiktok', 60, 6, 2), row('2027-01-13', 'tiktok', 1000)];

  it('adds the days up per source, today and the six before it', () => {
    expect(perSource(rows, 7, NOW)).toEqual([
      { source: 'tiktok', visits: 100, signups: 10, battled: 5, nextDay: 0, weekLater: 0 },
      { source: 'direct', visits: 5, signups: 0, battled: 0, nextDay: 0, weekLater: 0 },
    ]);
  });

  it('shows the shares and everybody together, and says so when the server does not count yet', () => {
    vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
    try {
      const { rerender } = render(<ArrivalsTab arrivals={{ available: true, data: { rows } }} />);
      const table = screen.getByRole('table');
      expect(within(table).getByText('TikTok')).toBeTruthy();
      expect(within(table).getByText('Everybody')).toBeTruthy();
      expect(within(table).getByText('1100')).toBeTruthy();
      rerender(<ArrivalsTab arrivals={{ available: false }} />);
      expect(screen.getByText('Visitors are not counted yet')).toBeTruthy();
    } finally {
      vi.useRealTimers();
    }
  });
});
