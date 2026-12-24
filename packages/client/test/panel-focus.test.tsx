// @vitest-environment jsdom
/** The keyboard in a panel (SPEC §20.8.6): Tab goes round inside, comes back when what had the focus is gone, and Escape closes from a choice. */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Panel } from '../src/ui/Panel';

afterEach(cleanup);

describe('a panel and the keyboard', () => {
  it('Tab goes round inside, and comes back in when the focused thing was taken away', () => {
    const ui = (claim: boolean) => (
      <>
        <a href="/elsewhere">Outside</a>
        <Panel title="Rewards" onClose={() => undefined}>
          {claim && <button type="button">Claim</button>}
          <button type="button">Last</button>
        </Panel>
      </>
    );
    const { rerender } = render(ui(true));
    screen.getByText('Last').focus();
    fireEvent.keyDown(document.activeElement!, { key: 'Tab' });
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Close panel');
    screen.getByText('Claim').focus();
    rerender(ui(false));
    expect(document.activeElement).toBe(document.body);
    fireEvent.keyDown(document.body, { key: 'Tab' });
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Close panel');
    // whoever went outside on purpose (the top bar) is left alone
    screen.getByText('Outside').focus();
    fireEvent.keyDown(document.activeElement!, { key: 'Tab' });
    expect(document.activeElement?.textContent).toBe('Outside');
  });

  it('Escape closes from a radio or a slider, and only clears a field that holds something', () => {
    const close = vi.fn();
    render(
      <Panel title="Profile" onClose={close}>
        <input type="radio" value="ranger" aria-label="Ranger" />
        <input type="range" defaultValue={3} aria-label="Volume" />
        <input type="text" defaultValue="Bramble" aria-label="Search" />
      </Panel>,
    );
    for (const name of ['Ranger', 'Volume', 'Search']) fireEvent.keyDown(screen.getByLabelText(name), { key: 'Escape' });
    expect(close).toHaveBeenCalledTimes(2);
  });
});
