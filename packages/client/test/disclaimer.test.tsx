// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DisclaimerGate } from '../src/app/Disclaimer';
import type { GateRouter } from '../src/app/UnsupportedViewport';

function routerAt(pathname: string): GateRouter & { go(to: string): void } {
  const subs = new Set<() => void>();
  let state = { location: { pathname } };
  return {
    get state() { return state; },
    subscribe(cb) { subs.add(cb); return () => subs.delete(cb); },
    go(to) { state = { location: { pathname: to } }; for (const cb of subs) cb(); },
  };
}

describe('first-visit disclaimer', () => {
  beforeEach(() => localStorage.clear());
  afterEach(cleanup);

  it('covers the app until acknowledged, then never shows again', () => {
    render(<DisclaimerGate router={routerAt('/login')}>app</DisclaimerGate>);
    expect(screen.getByTestId('disclaimer').textContent).toMatch(/school project.*fair use/);
    expect(screen.queryByText('app')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /continue/i }));
    expect(screen.getByText('app')).toBeTruthy();
    cleanup();
    render(<DisclaimerGate router={routerAt('/play')}>app</DisclaimerGate>);
    expect(screen.queryByTestId('disclaimer')).toBeNull();
  });

  it('leaves the front page free, and comes up on every way into the game', () => {
    for (const to of ['/register', '/login', '/play', '/verify']) {
      const router = routerAt('/');
      render(<DisclaimerGate router={router}>app</DisclaimerGate>);
      expect(screen.queryByTestId('disclaimer')).toBeNull();
      expect(screen.getByText('app')).toBeTruthy();
      act(() => router.go(to));
      expect(screen.getByTestId('disclaimer'), to).toBeTruthy();
      expect(screen.queryByText('app')).toBeNull();
      // looking back at the front page is not a yes
      act(() => router.go('/'));
      expect(screen.queryByTestId('disclaimer')).toBeNull();
      cleanup();
    }
  });
});
