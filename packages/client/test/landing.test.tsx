// @vitest-environment jsdom
/**
 * The landing page (`/`): one call to play, which a window too narrow for the game replaces by a word on where to play; the trailer
 * only with a film on the server; and what the page shows and says is there: every picture on disk, the numbers content's own.
 */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router';
import { FLYABLE_SPECIES, RIDEABLE_SPECIES, SPECIES, UTOPIA_REGIONS, ZONES } from '@ewa/content';
import { ViewportGate } from '../src/app/UnsupportedViewport';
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
const mount = () => render(<MemoryRouter><LandingPage /></MemoryRouter>);

beforeEach(() => {
  width(1440);
  answer = () => new Response(null, { status: 404 });
  vi.stubGlobal('fetch', vi.fn(async () => answer()));
});
afterEach(() => {
  cleanup();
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

  it('on a phone says where the game is played instead of leading into the "make it wider" message', () => {
    width(390);
    mount();
    expect(screen.queryAllByRole('link')).toHaveLength(0);
    expect(screen.getAllByTestId('landing-elsewhere')[0]!.textContent).toContain('1280 pixels');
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
