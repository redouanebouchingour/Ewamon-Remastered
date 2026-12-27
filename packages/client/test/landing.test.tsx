// @vitest-environment jsdom
/**
 * The landing page (`/`): one call to play, on a computer and on a phone, which a window too narrow for the game or a browser that
 * cannot draw it replaces by a word on where to play; what stands between a page and its reader (`gateFor`); the trailer only with a film on the server; and what the page shows and says is there: every picture on disk, the numbers content's own.
 */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router';
import { FLYABLE_SPECIES, RIDEABLE_SPECIES, SPECIES, UTOPIA_REGIONS, ZONES } from '@ewa/content';
import { ViewportGate, gateFor } from '../src/app/UnsupportedViewport';
import { setWorldCapabilityOverride } from '../src/scene/worldHost';
import { startTouchDevice } from '../src/touch/device';
import type { TouchView } from '../src/touch/device';
import { LandingPage } from '../src/screens/LandingPage';
import { BATTLE, CATCH, DEX_TOTAL, HERO, HERO_TALL, LINE_UP, PARTNERS, PHOTO, RAID, TOWNS, TRAILER, UTOPIA } from '../src/screens/landing';

const PUBLIC = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'public');
let answer: () => Response;

const width = (px: number): void => {
  vi.stubGlobal('matchMedia', (q: string) => ({
    matches: px >= Number(/min-width: (\d+)px/.exec(q)?.[1] ?? 0),
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
};
/** A phone or a tablet of this size, for the length of a test. */
let letGo: () => void = () => undefined;
const phone = (w: number, h: number): void => {
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('pointer: coarse'), addEventListener: () => undefined, removeEventListener: () => undefined }));
  vi.stubGlobal('innerWidth', w);
  vi.stubGlobal('innerHeight', h);
  letGo = startTouchDevice();
};
const mount = () => render(<MemoryRouter><LandingPage /></MemoryRouter>);

beforeEach(() => {
  width(1440);
  setWorldCapabilityOverride(true);
  answer = () => new Response(null, { status: 404 });
  vi.stubGlobal('fetch', vi.fn(async () => answer()));
});
afterEach(() => {
  cleanup();
  letGo();
  letGo = () => undefined;
  setWorldCapabilityOverride(null);
  vi.unstubAllGlobals();
});

describe('the call to play', () => {
  it('leads to a new trainer, at the top and at the end, and an old one logs in', () => {
    mount();
    const play = screen.getAllByRole('link', { name: 'Play free' });
    expect(play).toHaveLength(2);
    for (const a of play) expect(a.getAttribute('href')).toBe('/register');
    expect(screen.getByRole('link', { name: 'Log in' }).getAttribute('href')).toBe('/login');
  });

  it('in a window too narrow for it says where the game is played instead of leading into the "make it wider" message', () => {
    width(390);
    mount();
    expect(screen.queryAllByRole('link').map((a) => a.getAttribute('href'))).toEqual(['/privacy']);
    expect(screen.getAllByTestId('landing-elsewhere')[0]!.textContent).toContain('1280 pixels');
    expect(screen.getAllByRole('button', { name: 'Send the link' })).toHaveLength(2);
  });

  it.each([['upright', 390, 844], ['on its side', 844, 390]])('on a phone %s leads to a new trainer too, and says how it is held', (_name, w, h) => {
    phone(w, h);
    mount();
    expect(screen.getAllByRole('link', { name: 'Play free' }).map((a) => a.getAttribute('href'))).toEqual(['/register', '/register']);
    expect(screen.getByRole('link', { name: 'Log in' })).toBeTruthy();
    expect(screen.queryByTestId('landing-elsewhere')).toBeNull();
    expect(screen.getAllByText(/screen on its side/)).toHaveLength(2);
  });

  it('a computer hears nothing about screens on their side', () => {
    mount();
    expect(screen.queryByText(/screen on its side/)).toBeNull();
  });

  it('a phone that cannot draw the world is told so before it signs up', () => {
    setWorldCapabilityOverride(false);
    phone(390, 844);
    mount();
    expect(screen.queryByRole('link', { name: 'Play free' })).toBeNull();
    expect(screen.getAllByTestId('landing-elsewhere')[0]!.textContent).toContain('cannot draw the world');
    expect(screen.getAllByRole('button', { name: 'Send the link' })).toHaveLength(2);
  });

  it('the width gate lets the landing page through at any width, and nothing else', () => {
    width(390);
    const at = (pathname: string) => ({ state: { location: { pathname } }, subscribe: () => () => undefined });
    const { unmount } = render(<ViewportGate router={at('/')}><p>page</p></ViewportGate>);
    expect(screen.queryByTestId('unsupportedviewport')).toBeNull();
    unmount();
    render(<ViewportGate router={at('/login')}><p>page</p></ViewportGate>);
    expect(screen.getByTestId('unsupportedviewport')).toBeTruthy();
  });
});

describe('what stands between a page and its reader', () => {
  const computer: TouchView = { touch: false, phone: false, landscape: true, room: true, bars: false };
  const upright: TouchView = { touch: true, phone: true, landscape: false, room: false, bars: false };
  const side: TouchView = { touch: true, phone: true, landscape: true, room: true, bars: false };
  const tiny: TouchView = { ...side, room: false };

  it.each<[string, string, boolean, TouchView, boolean, ReturnType<typeof gateFor>]>([
    ['the front page is open to everybody', '/', false, upright, false, 'open'],
    ['a computer with a wide window plays', '/play', true, computer, true, 'open'],
    ['a narrow window on a computer', '/play', false, computer, true, 'wider'],
    ['a narrow window on a computer, at a form', '/login', false, computer, true, 'wider'],
    ['a phone fills in a form upright', '/register', false, upright, true, 'open'],
    ['with the link from an email', '/reset', false, upright, true, 'open'],
    ['and on its side', '/login', false, tiny, true, 'open'],
    ['the world upright', '/play', false, upright, true, 'turn'],
    ['a menu of the world upright', '/play/bag', false, upright, true, 'turn'],
    ['the world on its side', '/play', false, side, true, 'open'],
    ['on its side with too little left of it', '/play', false, tiny, true, 'small'],
    ['no graphics, before an account is made', '/register', true, computer, false, 'cannot'],
    ['no graphics, at the world, however it is held', '/play', false, upright, false, 'cannot'],
    ['no graphics, logging in', '/login', false, upright, false, 'open'],
  ])('%s', (_name, path, wide, view, draws, gate) => {
    expect(gateFor(path, wide, view, draws)).toBe(gate);
  });

  it('a new trainer whose phone is still upright is asked to turn it, with the world kept underneath', () => {
    phone(390, 844);
    const router = { state: { location: { pathname: '/play' } }, subscribe: () => () => undefined };
    render(<ViewportGate router={router}><p>world</p></ViewportGate>);
    const gate = screen.getByTestId('unsupportedviewport');
    expect(gate.dataset['gate']).toBe('turn');
    expect(gate.textContent).toContain('on its side');
    // jsdom cannot turn a page, like an iPhone: the hand does it, and the lock is the usual reason that nothing happens
    expect(screen.getByTestId('turnhelp').textContent).toContain('Auto-rotate');
    expect(screen.getByText('world')).toBeTruthy();
  });

  it.each(['/play', '/play/bag', '/register'])('a computer that cannot draw the world is told so at %s', (pathname) => {
    setWorldCapabilityOverride(false);
    width(1440);
    render(<ViewportGate router={{ state: { location: { pathname } }, subscribe: () => () => undefined }}><p>world</p></ViewportGate>);
    expect(screen.getByTestId('unsupportedviewport').dataset['gate']).toBe('cannot');
  });
});

describe('the trailer', () => {
  it.each([
    ['no file', () => new Response(null, { status: 404 })],
    ['the page itself for an unknown address', () => new Response('<!doctype html>', { headers: { 'content-type': 'text/html' } })],
  ])('is not on the page: %s', async (_name, a) => {
    answer = a;
    mount();
    await waitFor(() => expect(fetch).toHaveBeenCalledWith(TRAILER.src, { method: 'HEAD' }));
    await Promise.resolve();
    expect(screen.queryByTestId('landing-trailer')).toBeNull();
    expect(document.querySelector('video')).toBeNull();
  });

  it('comes up once the film is there', async () => {
    answer = () => new Response(null, { headers: { 'content-type': 'video/mp4' } });
    mount();
    await screen.findByTestId('landing-trailer');
    expect(document.querySelector('video source')?.getAttribute('src')).toBe(TRAILER.src);
  });
});

describe('what it shows is there', () => {
  it('every picture is on disk in every width, and has a description', () => {
    for (const p of [HERO, HERO_TALL, ...TOWNS.map((t) => t.picture), CATCH, BATTLE, RAID, UTOPIA, PHOTO]) {
      expect(p.alt.length, p.name).toBeGreaterThan(20);
      for (const w of p.widths) expect(existsSync(`${PUBLIC}/landing/${p.name}-${w}.avif`), `${p.name}-${w}`).toBe(true);
    }
    for (const c of LINE_UP) expect(existsSync(`${PUBLIC}/landing/lineup/${c.id}.webp`), c.id).toBe(true);
    for (const c of PARTNERS) expect(existsSync(`${PUBLIC}/landing/lineup/${c.id}-big.webp`), c.id).toBe(true);
  });

  it('the numbers and names in its text are the content\'s', () => {
    for (const c of LINE_UP) {
      const sp = SPECIES.find((x) => x.id === c.id);
      expect([sp?.name, sp?.heightM], c.id).toEqual([c.name, c.heightM]);
    }
    // the smallest and the tallest there are: "from 20 cm to four metres"
    const h = SPECIES.map((x) => x.heightM);
    expect([Math.min(...h), Math.max(...h)]).toEqual([0.2, 4]);
    expect(DEX_TOTAL).toBe(SPECIES.length);
    // the share card's words count them too
    expect(readFileSync(resolve(PUBLIC, '..', 'index.html'), 'utf8')).toContain(`train ${SPECIES.length} Ewamon`);
    const kinds = (k: string): number => ZONES.filter((z) => z.kind === k).length;
    expect([kinds('town'), kinds('route')]).toEqual([9, 8]);
    expect([UTOPIA_REGIONS.length, RIDEABLE_SPECIES.length, FLYABLE_SPECIES.length]).toEqual([11, 15, 11]);
    for (const t of TOWNS) expect(ZONES.some((z) => z.name === t.place.zone), t.place.zone).toBe(true);
  });
});

describe('what a search engine finds', () => {
  const read = (name: string): string => readFileSync(resolve(PUBLIC, name), 'utf8');

  it('the front page is open, the admin page and the game are not', () => {
    const lines = read('robots.txt').split(/\r?\n/);
    expect(lines).not.toContain('Disallow: /');
    expect(lines).toEqual(expect.arrayContaining(['User-agent: *', 'Allow: /', 'Disallow: /admin', 'Disallow: /play', 'Disallow: /api/']));
    const map = lines.find((l) => l.startsWith('Sitemap: '))!.slice('Sitemap: '.length);
    expect(map).toBe('https://ewamon.com/sitemap.xml');
    expect(read('sitemap.xml')).toContain('<loc>https://ewamon.com/</loc>');
  });
});
