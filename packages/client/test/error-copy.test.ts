/** What a page that will not open says (app/RouteError.tsx): no status code, and nothing the engine says about itself. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { errorCopy } from '../src/app/RouteError';

afterEach(() => { vi.restoreAllMocks(); });

describe('a page that will not open', () => {
  it('has words for a page that is not there, a broken one, and a game that was updated meanwhile', () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const page = (status: number) => ({ status, statusText: 'Internal Server Error', internal: true, data: null });
    const all = [errorCopy(page(404)), errorCopy(page(500)), errorCopy(new TypeError('Failed to fetch dynamically imported module: http://ewa/src/app/PlayShell.tsx')), errorCopy(new Error('x is undefined'))];
    expect(all.map((c) => c.title)).toEqual(['Nothing here', 'That did not work', 'The game was updated', 'Something broke']);
    for (const c of all) expect(`${c.title} ${c.detail}`).not.toMatch(/\d{3}|undefined|module|http|Server Error/);
  });
});
