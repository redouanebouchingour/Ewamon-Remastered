// @vitest-environment jsdom
/** ConnectionOverlay's own way back in (SPEC §20.3.4): after a restart or a lost connection the player rejoins without a click. */
import { act, cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AUTO_RETRY_MS, ConnectionOverlay } from '../src/app/ConnectionOverlay';
import { ApiFailure } from '../src/net/apiError';
import { __setWorldSessionForTests, isTransientFailure } from '../src/net/WorldSession';
import type { WorldSession } from '../src/net/WorldSession';
import { useSessionStore } from '../src/state/session';
import { useUiStore } from '../src/state/ui';
import { meFixture } from './fixtures';

const failure = (status: number, code: string): ApiFailure => new ApiFailure({ status, code, detail: null });
const enter = vi.fn<(zone: string, quiet?: boolean) => Promise<void>>();

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(Math, 'random').mockReturnValue(0);
  enter.mockReset();
  useSessionStore.getState().hydrateFromMe(meFixture({}));
  useUiStore.getState().reset();
  __setWorldSessionForTests({ enter } as unknown as WorldSession);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  __setWorldSessionForTests(null);
  useSessionStore.getState().clearSession();
  useUiStore.getState().reset();
});

function mount(): void {
  render(
    <MemoryRouter>
      <ConnectionOverlay />
    </MemoryRouter>,
  );
}
const wait = (ms: number): Promise<void> => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));

describe('ConnectionOverlay', () => {
  it('a server restart: tries again by itself, quietly, until the server takes the player back', async () => {
    mount();
    act(() => useUiStore.getState().setConnection('offline', 0, 'restarted'));
    expect(screen.getByText('The world server restarted')).toBeTruthy();
    expect(screen.getByText(/go back in by yourself/)).toBeTruthy();
    enter.mockRejectedValueOnce(failure(502, 'http502')).mockImplementationOnce(async () => useUiStore.getState().setConnection('connected'));
    await wait(AUTO_RETRY_MS[0]);
    expect(enter).toHaveBeenCalledTimes(1);
    expect(enter).toHaveBeenLastCalledWith(useSessionStore.getState().zoneId, true);
    await wait(AUTO_RETRY_MS[1]);
    expect(enter).toHaveBeenCalledTimes(2);
    expect(screen.queryByTestId('connectionoverlay')).toBeNull();
    await wait(120_000);
    expect(enter).toHaveBeenCalledTimes(2);
  });

  it('a refusal ends the tries; the button stays', async () => {
    mount();
    act(() => useUiStore.getState().setConnection('offline', 0, 'failed'));
    enter.mockRejectedValue(failure(403, 'gated'));
    await wait(AUTO_RETRY_MS[0]);
    await wait(120_000);
    expect(enter).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: /Try again/ })).toBeTruthy();
  });

  it('another tab took over, or the server put the player out: no tries of its own', async () => {
    mount();
    for (const reason of ['replaced', 'kicked'] as const) {
      act(() => useUiStore.getState().setConnection('offline', 0, reason));
      await wait(120_000);
    }
    expect(enter).not.toHaveBeenCalled();
  });

  it('what counts as worth another try', () => {
    expect([0, 429, 500, 502, 503].every((s) => isTransientFailure(failure(s, 'x')))).toBe(true);
    expect([400, 401, 403, 409].some((s) => isTransientFailure(failure(s, 'x')))).toBe(false);
    expect(isTransientFailure(new Error('socket'))).toBe(true);
  });
});
