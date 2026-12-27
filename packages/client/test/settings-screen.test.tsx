// @vitest-environment jsdom
/**
 * The settings screen (SPEC §20.9.11): seven tabs, comfort first; every control has a name and one line, applies at once and is
 * seen in the preview; every key binding stands in one group; nothing raises the music.
 */
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BIND_GROUPS, SettingsScreen } from '../src/screens/SettingsScreen';
import { startApplySettings } from '../src/state/applySettings';
import { DEFAULT_SETTINGS, INPUT_ACTIONS, useSettingsStore } from '../src/state/settings';

let stop: () => void;
beforeEach(() => {
  useSettingsStore.setState(DEFAULT_SETTINGS);
  stop = startApplySettings();
});
afterEach(() => {
  cleanup();
  stop();
  useSettingsStore.setState(DEFAULT_SETTINGS);
});
const mount = (tab = ''): void => {
  const router = createMemoryRouter([{ path: '/play/settings', element: <SettingsScreen /> }], { initialEntries: [`/play/settings${tab === '' ? '' : `?tab=${tab}`}`] });
  render(<RouterProvider router={router} />);
};
const choose = (group: string, option: string): void => void act(() => fireEvent.click(within(screen.getByRole('radiogroup', { name: group })).getByRole('radio', { name: option })));
const a11y = () => useSettingsStore.getState().accessibility;

describe('settings', () => {
  it('opens on comfort; sizes, subtitles and flashes apply at once and show in the preview', () => {
    mount();
    expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual(['Comfort', 'Battle', 'Sound', 'Picture', 'Controls', 'Players', 'World', 'Account']);
    choose('Interface size', 'Small');
    expect(document.documentElement.style.getPropertyValue('--interface-scale')).toBe('0.9');
    choose('Subtitle size', 'Huge');
    expect(screen.getByTestId('comfort-preview').querySelector('[data-size="huge"]')).not.toBeNull();
    act(() => void fireEvent.click(screen.getByRole('switch', { name: 'Dark bar behind subtitles' })));
    expect(a11y().subtitleBacking).toBe(true);
    act(() => void fireEvent.click(screen.getByRole('switch', { name: 'Flashes' })));
    expect(a11y().screenFlash).toBe(false);
    choose('Run and sneak', 'Press once');
    expect(a11y().heldKeys).toBe('toggle');
    // nothing is told by colour alone: the preview has the marks and the words
    const preview = screen.getByTestId('comfort-preview');
    for (const word of ['Super effective', 'Not very effective', 'No effect', 'BRN', 'PSN', 'SLP']) expect(preview.textContent).toContain(word);
  });

  it('battle and text speed', () => {
    mount('battle');
    choose('Battle speed', 'Double');
    choose('Battle text speed', 'Fast');
    expect(a11y()).toMatchObject({ battleSpeed: '2', battleTextSpeed: 'fast' });
  });

  it('a slider for each kind of sound, and music where it was', () => {
    mount('audio');
    expect(screen.getAllByRole('slider').map((x) => (x as HTMLInputElement).labels?.[0]?.textContent)).toEqual(['Everything', 'Music', 'Sound effects', 'Surroundings', 'Voices', 'Menu sounds']);
    expect(DEFAULT_SETTINGS.audio.music).toBe(0.1);
  });

  it('every binding is in exactly one group', () => {
    expect(BIND_GROUPS.flatMap((g) => g.actions).sort()).toEqual([...INPUT_ACTIONS].sort());
  });

  it.each(['accessibility', 'battle', 'audio', 'graphics', 'controls', 'world', 'account'])('every control of %s has a name', (tab) => {
    mount(tab);
    for (const el of screen.getByTestId('panel').querySelectorAll<HTMLElement>('button, input, select, a')) {
      const name = el.getAttribute('aria-label') ?? el.textContent?.trim() ?? '';
      const label = 'labels' in el ? ((el as HTMLInputElement).labels?.[0]?.textContent ?? '') : '';
      expect(name !== '' || label !== '', el.outerHTML.slice(0, 160)).toBe(true);
    }
  });
});
