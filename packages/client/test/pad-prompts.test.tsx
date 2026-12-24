// @vitest-environment jsdom
/** Every key hint follows the device in use at once: the chips, the world's prompt, the legend, rumble, the settings. */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { HudModel } from '@ewa/render';
import { KeyChip } from '../src/app/TopBar';
import { createAudioDirector } from '../src/audio/AudioDirector';
import { Ticker } from '../src/battle/BattleMenu';
import { ControllerSection } from '../src/pad/ControllerSection';
import { PAD_BUTTONS } from '../src/pad/layout';
import { keyWord, padIcon, padWord } from '../src/pad/glyphs';
import type { PadGlyphId } from '../src/pad/glyphs';
import { PadLegend } from '../src/pad/PadLegend';
import { DEFAULT_PAD_SETTINGS, usePadSettings } from '../src/pad/store';
import { HudWriter } from '../src/scene/HudWriter';
import { startApplySettings } from '../src/state/applySettings';
import { useSettingsStore } from '../src/state/settings';
import { useUiStore } from '../src/state/ui';
import { DUALSENSE, padRig } from './padFakes';
import type { PadRig } from './padFakes';

let rig: PadRig;
let stopSettings: () => void;
beforeEach(() => {
  useUiStore.getState().reset();
  usePadSettings.setState(DEFAULT_PAD_SETTINGS);
  stopSettings = startApplySettings();
  rig = padRig();
});
afterEach(() => {
  rig.stop();
  stopSettings();
  cleanup();
  useSettingsStore.getState().set('accessibility', { reducedMotion: 'system' });
});
const key = (): void => act(() => void window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW', bubbles: true })));
const drawn = (el: HTMLElement): (string | null)[] => [...el.querySelectorAll('svg[data-pad]')].map((x) => x.getAttribute('aria-label'));

describe('the key chips', () => {
  it('show the key, then the pad\'s own button, then the key again', () => {
    const { container } = render(<KeyChip action="map" />);
    expect(container.textContent).toBe('M');
    const p = rig.plug(0);
    // plugged in is not in use
    expect(container.textContent).toBe('M');
    rig.tap(p, 'rt');
    expect(container.textContent).toBe('');
    expect(drawn(container)).toEqual(['View']);
    const ps = rig.plug(1, DUALSENSE);
    rig.tap(ps, 'rt');
    expect(drawn(container)).toEqual(['Create']);
    key();
    expect(container.textContent).toBe('M');
  });

  it('follow a rebind, and stay empty for what has no button', () => {
    const { container } = render(<><KeyChip action="jump" /><KeyChip action="party" /></>);
    const p = rig.plug(0);
    rig.tap(p, 'rt');
    expect(drawn(container)).toEqual(['X']);
    act(() => usePadSettings.getState().bind('jump', 'y'));
    expect(drawn(container)).toEqual(['Y']);
  });

  it('a battle\'s hints: a list is chosen with A, the arrows are the d-pad', () => {
    const { container } = render(<Ticker log={[]} hints={[['1–4', 'Move'], ['Arrows', 'Choose'], ['T', 'Majin'], ['Esc', 'Back'], ['G', 'Emote']]} />);
    expect(container.textContent).toContain('1–4');
    const p = rig.plug(0);
    rig.tap(p, 'rt');
    expect(drawn(container)).toEqual(['A', 'D-pad', 'Y', 'B', 'Right stick press']);
  });

  it('a sentence names the button', () => {
    expect(keyWord('interact')).toBe('E');
    const p = rig.plug(0, DUALSENSE);
    rig.tap(p, 'rt');
    expect(keyWord('interact')).toBe('Cross');
  });

  it('every button of both families has a drawing and a name of its own', () => {
    const ids: PadGlyphId[] = [...PAD_BUTTONS, 'dpad', 'lstick', 'rstick'];
    for (const family of ['xbox', 'playstation'] as const) {
      expect(new Set(ids.map((id) => padIcon(family, id).d)).size).toBe(ids.length);
      expect(new Set(ids.map((id) => padWord(family, id))).size).toBe(ids.length);
      for (const id of ids) expect(padIcon(family, id).d).toMatch(/^M[-\d. MLHVAZ]+$/);
    }
  });
});

describe('the world\'s prompt', () => {
  it('changes its chip with the device, once', () => {
    const calls: Partial<HudModel>[] = [];
    const hud = new HudWriter({ set: (m) => calls.push({ ...m }) });
    const E = { key: 'E', verb: 'Talk to', target: 'Wynn' };
    hud.setPrompt(E);
    hud.flush();
    expect(calls.at(-1)?.prompt).toEqual(E);
    const p = rig.plug(0);
    rig.tap(p, 'rt');
    hud.flush();
    expect(calls.at(-1)?.prompt).toEqual({ key: 'A', verb: 'Talk to', target: 'Wynn', icon: padIcon('xbox', 'a') });
    const n = calls.length;
    for (let i = 0; i < 60; i++) {
      hud.setPrompt(E);
      hud.flush();
    }
    expect(calls).toHaveLength(n);
    key();
    hud.flush();
    expect(calls.at(-1)?.prompt).toEqual(E);
  });
});

describe('the legend', () => {
  it('says to type while a text field has the focus, and is gone with the pad', () => {
    render(<><input aria-label="Name" /><button type="button">Go</button><PadLegend /></>);
    const p = rig.plug(0);
    act(() => screen.getByLabelText('Name').focus());
    rig.tap(p, 'rt');
    for (let i = 0; i < 10; i++) rig.frame();
    expect(screen.getByTestId('pad-legend').textContent).toContain('Type on your keyboard');
    expect(document.activeElement).toBe(screen.getByLabelText('Name'));
    rig.tap(p, 'b');
    for (let i = 0; i < 10; i++) rig.frame();
    expect(screen.getByTestId('pad-legend').dataset['place']).toBe('page');
    key();
    expect(screen.queryByTestId('pad-legend')).toBeNull();
  });
});

describe('rumble', () => {
  it('goes with the sound of a hit; not with the keyboard, the setting off, or reduced motion', () => {
    const audio = createAudioDirector();
    const p = rig.plug(0);
    audio.play('hit_super', null);
    expect(p.effects).toHaveLength(0);
    rig.tap(p, 'rt');
    audio.play('hit_super', null);
    audio.play('ui_click', null);
    expect(p.effects).toHaveLength(1);
    expect(p.effects[0]!.duration).toBeLessThanOrEqual(250);
    usePadSettings.getState().patch({ rumble: false });
    audio.play('hit_super', null);
    usePadSettings.getState().patch({ rumble: true });
    act(() => useSettingsStore.getState().set('accessibility', { reducedMotion: 'on' }));
    audio.play('hit_super', null);
    expect(p.effects).toHaveLength(1);
  });
});

describe('the settings', () => {
  it('ask for a button, trade it, and refuse the menu button', () => {
    render(<ControllerSection />);
    expect(screen.getByTestId('controller-state').textContent).toMatch(/None yet/);
    const p = rig.plug(0);
    expect(screen.getByTestId('controller-state').textContent).toBe('Xbox 360 Controller');
    rig.tap(p, 'rt');
    fireEvent.click(screen.getByTestId('pad-bind-jump'));
    expect(screen.getByTestId('pad-bind-jump').textContent).toBe('Press a button');
    rig.tap(p, 'a');
    expect(usePadSettings.getState().binds).toMatchObject({ jump: 'a', interact: 'x' });
    fireEvent.click(screen.getByTestId('pad-bind-jump'));
    rig.tap(p, 'start');
    expect(usePadSettings.getState().binds.jump).toBe('a');
    expect(screen.getByText('Menu always opens the menu.')).toBeTruthy();
    // the button it already has clears it
    fireEvent.click(screen.getByTestId('pad-bind-jump'));
    rig.tap(p, 'a');
    expect(usePadSettings.getState().binds.jump).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Reset the buttons/ }));
    expect(usePadSettings.getState().binds).toEqual(DEFAULT_PAD_SETTINGS.binds);
  });

  it('keep the layout in the browser', () => {
    act(() => usePadSettings.getState().patch({ lookSpeed: 1.4, invertY: true }));
    expect(JSON.parse(localStorage.getItem('ewa.controller')!)).toMatchObject({ state: { lookSpeed: 1.4, invertY: true } });
  });

  it('the picture choice wins over the pad\'s name', () => {
    render(<KeyChip action="interact" />);
    const p = rig.plug(0);
    rig.tap(p, 'rt');
    act(() => usePadSettings.getState().patch({ pictures: 'playstation' }));
    expect(drawn(document.body)).toEqual(['Cross']);
    vi.clearAllMocks();
  });
});
