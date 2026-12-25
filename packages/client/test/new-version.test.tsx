// @vitest-environment jsdom
/** A tab open over a release (state/newVersion.ts): it notices by the page's entry script, says so once, never in a battle, and forces nothing. */
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NotificationHost } from '../src/app/NotificationHost';
import { entryOf, ownBuild, useNewVersion, watchVersion } from '../src/state/newVersion';
import { useUiStore } from '../src/state/ui';

const page = (entry: string): string => `<!doctype html><html><head><script>window.x = 1</script><script type="module" crossorigin src="/assets/${entry}"></script></head><body></body></html>`;
let served = 'index-aaaa.js';
beforeEach(() => {
  vi.useFakeTimers();
  useNewVersion.setState({ due: false, told: false });
  const own = document.createElement('script');
  own.type = 'module';
  own.setAttribute('src', '/assets/index-aaaa.js');
  document.head.append(own);
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, text: async () => page(served) })));
});
afterEach(() => {
  cleanup();
  document.head.querySelectorAll('script').forEach((x) => x.remove());
  vi.unstubAllGlobals();
  vi.useRealTimers();
  useUiStore.setState({ battle: null });
});

describe('a new version', () => {
  it('is another entry script, and the server hears which one this tab runs', () => {
    expect(entryOf(new DOMParser().parseFromString(page('index-bbbb.js'), 'text/html'))).toBe('/assets/index-bbbb.js');
    expect(ownBuild()).toBe('/assets/index-aaaa.js');
  });

  it('is told once, outside a battle, and may wait', async () => {
    let enter: (room: unknown) => void = () => undefined;
    const off = watchVersion({ onRoom: (cb) => { enter = cb as typeof enter; return () => undefined; } });
    render(<NotificationHost />);
    served = 'index-aaaa.js';
    enter({});
    await act(async () => { await vi.advanceTimersByTimeAsync(200_000); });
    expect(screen.queryByTestId('new-version')).toBeNull();
    // the release: the server restarts, everybody enters again, and the page is another one a moment later
    enter({});
    await act(async () => { await vi.advanceTimersByTimeAsync(21_000); });
    served = 'index-bbbb.js';
    useUiStore.setState({ battle: {} as never });
    await act(async () => { await vi.advanceTimersByTimeAsync(180_000); });
    expect(screen.queryByTestId('new-version')).toBeNull();
    act(() => useUiStore.setState({ battle: null }));
    expect(screen.getByTestId('new-version').textContent).toContain('There is a new version of Ewamon. Reload when it suits you.');
    act(() => screen.getByRole('button', { name: 'Later' }).click());
    expect(screen.queryByTestId('new-version')).toBeNull();
    enter({});
    await act(async () => { await vi.advanceTimersByTimeAsync(200_000); });
    expect(screen.queryByTestId('new-version')).toBeNull();
    off();
  });
});
