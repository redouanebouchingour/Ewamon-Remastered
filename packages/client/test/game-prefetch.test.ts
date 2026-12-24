// @vitest-environment jsdom
/** The form that leads into the game asks for the game's files (`app/gamePrefetch.ts`), and only where it is about to be played. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

let asked: string[];
const page = (files: unknown): void => {
  document.head.innerHTML = files === null ? '' : `<script type="application/json" id="ewa-files">${JSON.stringify(files)}</script>`;
};
const scripts = (): (string | null)[] => [...document.head.querySelectorAll('link[rel=modulepreload]')].map((l) => l.getAttribute('href'));
const GAME = { landing: [], game: ['/assets/World3D-1.js', '/assets/PlayShell-1.css'] };
const run = async (): Promise<void> => {
  vi.resetModules();
  const m = await import('../src/app/gamePrefetch');
  m.prefetchGame();
  m.prefetchGame();
};

beforeEach(() => {
  asked = [];
  vi.stubGlobal('fetch', vi.fn(async (u: string) => { asked.push(u); return new Response(''); }));
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
});
afterEach(() => vi.unstubAllGlobals());

describe('the game\'s files behind the sign-up form', () => {
  it('are asked for once: the scripts, the transcoder, the lists', async () => {
    page(GAME);
    await run();
    expect(scripts()).toEqual(['/assets/World3D-1.js']);
    expect(asked).toEqual(['/basis/basis_transcoder.js', '/basis/basis_transcoder.wasm', '/creatures/creatures.manifest.json', '/materials/materials.manifest.json', '/people/people.json']);
  });

  it('are left alone in the dev server, with a data saver and in a window the game does not run in', async () => {
    for (const files of [null, { landing: [], game: [] }]) { page(files); await run(); }
    page(GAME);
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    await run();
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    vi.stubGlobal('navigator', { connection: { saveData: true } });
    await run();
    expect(scripts()).toEqual([]);
    expect(asked).toEqual([]);
  });
});
