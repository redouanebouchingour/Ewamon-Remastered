// @vitest-environment jsdom
/** Menus and the keyboard (2026-12-23): the world yields its keys, drafts lose no letter, panels are left as they were. */
import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { menuStep } from '../src/screens/MainMenu';
import { NAV, NAV_GROUPS, NAV_PRIMARY } from '../src/app/TopBar';
import { forgetPanels, panelHref, rememberPanel } from '../src/state/panelMemory';
import { DEFAULT_KEYBINDS } from '../src/state/settings';
import { Segmented } from '../src/ui/Field';
import { Modal } from '../src/ui/Modal';
import { ghostExit } from '../src/ui/ghostExit';
import { menuOpen, setPanelOpen } from '../src/ui/overlays';
import { pressSound } from '../src/ui/sound';
import { useDraft } from '../src/ui/useDraft';

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  forgetPanels();
  setPanelOpen(false);
  vi.useRealTimers();
});

describe('the world leaves the keys to an open menu', () => {
  it('while a panel is open', () => {
    expect(menuOpen()).toBe(false);
    setPanelOpen(true);
    expect(menuOpen()).toBe(true);
  });

  it('while any dialog is on screen, and not after', () => {
    const { rerender, unmount } = render(<Modal open title="Use Potion" onClose={() => undefined}>x</Modal>);
    expect(menuOpen()).toBe(true);
    rerender(<Modal open={false} title="Use Potion" onClose={() => undefined}>x</Modal>);
    expect(menuOpen()).toBe(false);
    unmount();
    expect(menuOpen()).toBe(false);
  });
});

describe('useDraft', () => {
  it('shows every letter at once and commits once, after the last', () => {
    const commit = vi.fn();
    const { result } = renderHook(() => useDraft('', commit, 100));
    for (const v of ['b', 'br', 'bra']) act(() => result.current[1](v));
    expect(result.current[0]).toBe('bra');
    expect(commit).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(100));
    expect(commit.mock.calls).toEqual([['bra']]);
  });

  it('follows a change from outside, but not the owner trimming a space', () => {
    const { result, rerender } = renderHook(({ v }) => useDraft(v, () => undefined, 100), { initialProps: { v: '' } });
    act(() => result.current[1]('giant '));
    act(() => vi.advanceTimersByTime(100));
    rerender({ v: 'giant' });
    expect(result.current[0]).toBe('giant ');
    rerender({ v: '' });
    expect(result.current[0]).toBe('');
  });
});

describe('an option row with consequences', () => {
  it('the arrows walk it without choosing; a click chooses', () => {
    const pick = vi.fn();
    const options = [{ value: 'normal', label: 'Normal' }, { value: 'nuzlocke', label: 'Nuzlocke' }] as const;
    render(<Segmented manual label="Challenge run" value={'normal' as 'normal' | 'nuzlocke'} options={options} onChange={pick} />);
    screen.getByText('Normal').focus();
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(screen.getByText('Nuzlocke'));
    expect(pick).not.toHaveBeenCalled();
    fireEvent.click(document.activeElement!);
    expect(pick).toHaveBeenCalledWith('nuzlocke');
  });
});

describe('panel memory', () => {
  it('leads back to the filters a panel was left with, until the next session', () => {
    rememberPanel('/play/dex', '?q=bram');
    rememberPanel('/play/rumours', '?town=mirevale');
    expect(panelHref('/play/dex')).toBe('/play/dex?q=bram');
    expect(panelHref('/play/rumours')).toBe('/play/rumours'); // always the town the player stands in
    forgetPanels();
    expect(panelHref('/play/dex')).toBe('/play/dex');
  });
});

describe('menu sounds', () => {
  it('tabs, closing and buttons differ; links and disabled buttons are quiet', () => {
    render(
      <>
        <button type="button">Buy</button>
        <button type="button" disabled>Sell</button>
        <button type="button" role="tab">Held items</button>
        <button type="button" aria-label="Close dialog">x</button>
        <a href="/play/bag">Bag</a>
      </>,
    );
    expect(pressSound(screen.getByText('Buy'))).toBe('ui_click');
    expect(pressSound(screen.getByText('Sell'))).toBeNull();
    expect(pressSound(screen.getByRole('tab'))).toBe('ui_tab');
    expect(pressSound(screen.getByLabelText('Close dialog'))).toBe('ui_back');
    expect(pressSound(screen.getByText('Bag'))).toBeNull();
    fireEvent.click(screen.getByText('Buy'));
  });
});

describe('the main menu', () => {
  it('holds every panel once, in five groups', () => {
    expect(new Set(NAV.map((n) => n.to)).size).toBe(NAV.length);
    expect(NAV_GROUPS.map((g) => NAV.filter((n) => n.group === g.key).length)).toEqual([4, 7, 5, 4, 4]);
    expect(NAV_PRIMARY.map((n) => n.label)).toEqual(['Party', 'Box', 'Bag', 'Dex', 'Map', 'Quests']);
  });

  it('arrow keys wrap in a column and keep the row across columns', () => {
    const cols = [4, 5, 4];
    expect(menuStep(cols, [0, 3], 'ArrowDown')).toEqual([0, 0]);
    expect(menuStep(cols, [0, 0], 'ArrowUp')).toEqual([0, 3]);
    expect(menuStep(cols, [1, 4], 'ArrowRight')).toEqual([2, 3]);
    expect(menuStep(cols, [0, 1], 'ArrowLeft')).toEqual([2, 1]);
    expect(menuStep(cols, [0, 1], 'Enter')).toBeNull();
  });

  it('no two actions share a default key', () => {
    const all = Object.values(DEFAULT_KEYBINDS).flat();
    expect(new Set(all).size).toBe(all.length);
  });
});

describe('the closing copy', () => {
  const proto = Element.prototype as { animate?: unknown };
  afterEach(() => {
    delete proto.animate;
    document.documentElement.style.removeProperty('--motion-exit');
    document.body.innerHTML = '';
  });

  it('is inert, keeps the real canvas, and goes when the fade ends; none under reduced motion', async () => {
    vi.useRealTimers();
    let finish: () => void = () => undefined;
    proto.animate = () => ({ finished: new Promise<void>((r) => (finish = r)) });
    document.body.innerHTML = '<div id="slot"><section data-testid="panel"><canvas></canvas></section></div>';
    const slot = document.getElementById('slot')!;
    const panel = slot.querySelector('section')!;
    const canvas = panel.querySelector('canvas')!;
    const close = (): void => {
      ghostExit(panel, slot, { opacity: 0 });
      panel.remove();
    };
    document.documentElement.style.setProperty('--motion-exit', '120ms');
    close();
    await Promise.resolve();
    const ghost = slot.querySelector('[data-ghost]')!;
    expect(ghost.getAttribute('aria-hidden')).toBe('true');
    expect(ghost.hasAttribute('data-testid')).toBe(false);
    expect(ghost.querySelector('canvas')).toBe(canvas);
    finish();
    await new Promise((r) => setTimeout(r, 0));
    expect(slot.children).toHaveLength(0);

    slot.appendChild(panel);
    document.documentElement.style.setProperty('--motion-exit', '0ms');
    close();
    await Promise.resolve();
    expect(slot.children).toHaveLength(0);
  });
});
