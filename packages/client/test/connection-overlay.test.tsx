// @vitest-environment jsdom
/** ConnectionOverlay's own way back in (SPEC §20.3.4): after a restart or a lost connection the player rejoins without a click. */
import { act, cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AUTO_RETRY_MS, AWAY_TAB_MS, ConnectionOverlay } from '../src/app/ConnectionOverlay';
import { SHOWN, TIPS, howLong } from '../src/app/WaitingLine';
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

  // ---- a full world ------------------------------------------------------------------------------------------------

  type Line = NonNullable<ReturnType<typeof useUiStore.getState>['line']>;
  const at = (ahead: number, over: Partial<Line> = {}): Line => ({ returning: false, ahead, waiting: ahead + 4, etaS: 240, pollS: 3, ...over });
  /** the server's answer while the world is full: the session puts it in the store and rejects */
  const full = (line: Line) => async (): Promise<void> => {
    useUiStore.getState().setLine(line);
    throw failure(503, 'worldFull');
  };

  it('a full world: the place, an estimate, and in by itself when it is our turn', async () => {
    mount();
    const title = (document.title = 'Ewamon');
    act(() => useUiStore.getState().setLine(at(12)));
    expect(screen.getByText('The world is full right now')).toBeTruthy();
    expect(screen.getByText('12')).toBeTruthy();
    expect(screen.getByText('About 4 minutes to go.')).toBeTruthy();
    expect(document.title).toBe(`12 before you · ${title}`);
    expect(screen.getByText(`+${12 - SHOWN}`)).toBeTruthy();
    enter.mockImplementationOnce(full(at(0, { etaS: null })));
    await wait(3_000);
    expect(enter).toHaveBeenLastCalledWith(useSessionStore.getState().zoneId, true);
    expect(screen.getByText('You are next')).toBeTruthy();
    expect(screen.getByText('Nobody can say yet how long it takes.')).toBeTruthy();
    enter.mockImplementationOnce(async () => useUiStore.getState().setConnection('connected'));
    await wait(3_000);
    expect(screen.queryByTestId('waitingline')).toBeNull();
    expect(useUiStore.getState().line).toBeNull();
    expect(document.title).toBe(title);
    await wait(120_000);
    expect(enter).toHaveBeenCalledTimes(2);
  });

  it('it waits as long as it takes, and a server that is away for a moment does not end it', async () => {
    mount();
    act(() => useUiStore.getState().setLine(at(3)));
    enter.mockImplementation(full(at(3)));
    await wait(5 * 60_000);
    expect(enter.mock.calls.length).toBeGreaterThan(90);
    enter.mockReset().mockRejectedValue(failure(0, 'network'));
    await wait(30_000);
    expect(screen.getByText(/We cannot reach the world for a moment/)).toBeTruthy();
    enter.mockReset().mockImplementation(full(at(2)));
    await wait(30_000);
    expect(screen.getByText('2')).toBeTruthy();
    expect(screen.queryByText(/cannot reach/)).toBeNull();
  });

  it('coming back after a restart is no line: a card that says when', async () => {
    mount();
    act(() => useUiStore.getState().setConnection('offline', 0, 'restarted'));
    enter.mockImplementationOnce(full(at(40, { returning: true, etaS: 14, pollS: 14 })));
    await wait(AUTO_RETRY_MS[0]);
    expect(screen.getByText('Welcome back')).toBeTruthy();
    expect(screen.getByText(/about 14 seconds/)).toBeTruthy();
    expect(screen.queryByTestId('waitingline')).toBeNull();
    // not before the server's turn for us
    await wait(13_000);
    expect(enter).toHaveBeenCalledTimes(1);
    enter.mockImplementationOnce(async () => useUiStore.getState().setConnection('connected'));
    await wait(1_000);
    expect(screen.queryByTestId('connectionoverlay')).toBeNull();
  });

  it('a turn a few seconds away gets no screen', () => {
    mount();
    act(() => useUiStore.getState().setLine(at(1, { etaS: 2 })));
    expect(screen.queryByTestId('waitingline')).toBeNull();
    act(() => useUiStore.getState().setLine(at(1, { etaS: 60 })));
    expect(screen.getByTestId('waitingline')).toBeTruthy();
    // once it is there it stays until we are in
    act(() => useUiStore.getState().setLine(at(0, { etaS: 1 })));
    expect(screen.getByTestId('waitingline')).toBeTruthy();
  });

  it('a tab nobody looks at for long stops asking, and asks at once when it is looked at again', async () => {
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
    const look = (away: boolean): void => {
      hidden.mockReturnValue(away);
      document.dispatchEvent(new Event('visibilitychange'));
    };
    mount();
    act(() => useUiStore.getState().setLine(at(3)));
    enter.mockImplementation(full(at(3)));
    look(true);
    await wait(AWAY_TAB_MS - 5_000);
    const asked = enter.mock.calls.length;
    expect(asked).toBeGreaterThan(100);
    await wait(10 * 60_000);
    expect(enter.mock.calls.length).toBeLessThan(asked + 5);
    const slept = enter.mock.calls.length;
    enter.mockImplementation(full(at(30)));
    await act(async () => look(false));
    expect(enter).toHaveBeenCalledTimes(slept + 1);
    expect(screen.getByText(/your place went to somebody else/)).toBeTruthy();
  });

  it('the partner has something to say, and the words for a wait are ones a person uses', () => {
    mount();
    act(() => useUiStore.getState().setLine(at(3)));
    expect(screen.getByText(TIPS[0]!)).toBeTruthy();
    act(() => screen.getByTestId('line-partner').click());
    expect(screen.getByText(TIPS[1]!)).toBeTruthy();
    expect([null, 20, 60, 61, 9 * 60, 13 * 60, 54 * 60, 5000].map(howLong)).toEqual([
      'Nobody can say yet how long it takes.', 'Less than a minute to go.', 'About a minute to go.', 'About 2 minutes to go.', 'About 9 minutes to go.',
      'About 15 minutes to go.', 'About 55 minutes to go.', 'This may take more than an hour.',
    ]);
  });
});
