// @vitest-environment jsdom
// A world that does not come says so on the loading screen, with a button, and whoever asks again gets another try.
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { WorldInstance } from '../src/scene/worldHost';

const world = (): WorldInstance => ({ start: vi.fn(), stop: vi.fn(), dispose: vi.fn() });

/** The page of the world, with World3D's module as given; everything fresh, as after a load. */
async function page() {
  const host = await import('../src/scene/worldHost');
  host.setWorldCapabilityOverride(true);
  const { GameCanvas } = await import('../src/scene/GameCanvas');
  const { WorldBoot } = await import('../src/app/WorldBoot');
  const { WORLD_FAILED } = await import('../src/scene/worldFailed');
  const { ensureWorldFactory } = await import('../src/scene/registerWorld');
  return { host, WORLD_FAILED, ensureWorldFactory, show: () => render(<><GameCanvas /><WorldBoot /></>) };
}
const noNetwork = (): void => vi.doMock('../src/scene/World3D', () => { throw new TypeError('Failed to fetch dynamically imported module'); });
const arrives = (createWorld3D: unknown): void => vi.doMock('../src/scene/World3D', () => ({ createWorld3D }));

beforeEach(() => {
  vi.resetModules();
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});
afterEach(() => {
  cleanup();
  vi.doUnmock('../src/scene/World3D');
  vi.restoreAllMocks();
});

describe('a world that does not come', () => {
  it('lost behind the form, its scripts are asked for again by the page', async () => {
    noNetwork();
    const p = await page();
    await expect(p.ensureWorldFactory()).rejects.toThrow();
    const w = world();
    arrives(async () => w);
    p.show();
    await waitFor(() => expect(p.host.currentWorld()).toBe(w));
    expect(w.start).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('The world could not start')).toBeNull();
  });

  it('says so when its scripts do not arrive', async () => {
    noNetwork();
    const p = await page();
    p.show();
    expect(await screen.findByText(p.WORLD_FAILED.files)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
  });

  it('says so when it cannot start, after the world has cleared the loading screen behind itself', async () => {
    const { setWorldBoot } = await import('../src/app/bootProgress');
    const w: WorldInstance = { ...world(), dispose: () => setWorldBoot({ ready: false, error: null }) };
    arrives(async (_c: HTMLCanvasElement, born: (x: WorldInstance) => void) => { born(w); await Promise.resolve(); w.dispose(); throw new Error('no adapter'); });
    const p = await page();
    p.show();
    expect(await screen.findByText(p.WORLD_FAILED.start)).toBeTruthy();
    expect(screen.queryByText('no adapter')).toBeNull();
  });
});
