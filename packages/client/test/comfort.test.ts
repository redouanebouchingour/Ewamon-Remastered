// @vitest-environment jsdom
/**
 * The comfort settings (SPEC §20.8): the interface size (the window's share, the player's choice, the room it needs), the
 * stylesheets' px as rem and their window queries as page queries, never more than three flashes in a second, and run and sneak
 * from press to press.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createFlashGuard, FLASHES_PER_SECOND } from '../src/battle/flashGuard';
import { MULTI_HIT_GAP_MS } from '../src/battle/timeline';
import { createInputCapture, HELD } from '../src/scene/input';
import type { InputCallbacks, InputCapture } from '../src/scene/input';
import { interfaceScale } from '../src/state/interfaceSize';
import { startApplySettings } from '../src/state/applySettings';
import { DEFAULT_SETTINGS, useSettingsStore } from '../src/state/settings';
import { toPageQuery, toRem } from '../vite/interfaceScale';

describe('interface size', () => {
  it('is the design at 1440 by 900 and below, and grows with a larger window', () => {
    expect(interfaceScale('normal', 1280, 720)).toBe(1);
    expect(interfaceScale('normal', 1440, 900)).toBe(1);
    expect(interfaceScale('normal', 1920, 1080)).toBe(1.1);
    expect(interfaceScale('normal', 2560, 1440)).toBe(1.35);
    // a very wide window is not a large one
    expect(interfaceScale('normal', 3440, 900)).toBe(1);
  });
  it('the choice goes on top, as far as the window has room', () => {
    expect(interfaceScale('large', 1440, 900)).toBe(1.2);
    expect(interfaceScale('small', 1440, 900)).toBe(0.9);
    expect(interfaceScale('huge', 1280, 720)).toBe(1.25);
    expect(interfaceScale('huge', 2560, 1440)).toBeCloseTo(1.9, 1);
  });
  it('is the root font size; the text size stays its own', () => {
    const stop = startApplySettings();
    const root = document.documentElement;
    Object.assign(window, { innerWidth: 1440, innerHeight: 900 });
    useSettingsStore.getState().set('accessibility', { interfaceSize: 'large', uiScale: 1.1 });
    expect(root.style.getPropertyValue('--interface-scale')).toBe('1.2');
    expect(root.style.getPropertyValue('--ui-scale')).toBe('1.1');
    useSettingsStore.getState().set('accessibility', DEFAULT_SETTINGS.accessibility);
    expect(root.style.getPropertyValue('--interface-scale')).toBe('1');
    stop();
  });
});

describe('px become rem on the way out', () => {
  it('lengths do, hairlines and other values do not', () => {
    expect(toRem('12px solid var(--line-1)')).toBe('0.75rem solid var(--line-1)');
    expect(toRem('inset 0 0 0 1px red, 0 18px 48px rgb(0 0 0 / 0.5)')).toBe('inset 0 0 0 1px red, 0 1.125rem 3rem rgb(0 0 0 / 0.5)');
    expect(toRem('translate(-20px, 8px)')).toBe('translate(-1.25rem, 0.5rem)');
    expect(toRem('min(1120px, 100vw - 2 * 32px)')).toBe('min(70rem, 100vw - 2 * 2rem)');
    expect(toRem('url("a-16px.png")')).toBe('url("a-16px.png")');
    expect(toRem('var(--pad-16px)')).toBe('var(--pad-16px)');
  });
  it('a question to the window becomes one to the page, in rem', () => {
    expect(toPageQuery('(max-width: 1100px)')).toBe('page (max-width: 68.75rem)');
    expect(toPageQuery('(prefers-reduced-motion: reduce)')).toBeNull();
  });
});

describe('flashes', () => {
  it('never more than three begin within a second, even in a five-hit move at double speed', () => {
    let t = 0;
    const may = createFlashGuard(() => true, () => t);
    const seen: number[] = [];
    for (let i = 0; i < 40; i++) {
      if (may()) seen.push(t);
      t += MULTI_HIT_GAP_MS / 2;
    }
    for (const a of seen) expect(seen.filter((b) => b >= a && b < a + 1000).length).toBeLessThanOrEqual(FLASHES_PER_SECOND);
    expect(seen.length).toBeGreaterThan(9);
  });
  it('two in the same moment are one, and off means none', () => {
    let t = 0;
    const may = createFlashGuard(() => true, () => t);
    expect([may(), may()]).toEqual([true, true]);
    t = 400;
    expect(may()).toBe(true);
    t = 800;
    expect(may()).toBe(true);
    t = 900;
    expect(may()).toBe(false);
    expect(createFlashGuard(() => false)()).toBe(false);
  });
});

describe('run and sneak', () => {
  let input: InputCapture;
  const cb = { blocked: () => false } as unknown as InputCallbacks;
  const key = (type: 'keydown' | 'keyup', code: string, repeat = false): void => void window.dispatchEvent(new KeyboardEvent(type, { code, repeat, bubbles: true }));
  const held = (): [number, number] => [input.held[HELD.run]!, input.held[HELD.sneak]!];
  beforeEach(() => {
    input = createInputCapture(window, null, cb);
  });
  afterEach(() => {
    input.dispose();
    useSettingsStore.getState().set('accessibility', { heldKeys: 'hold' });
  });

  it('hold: as long as the key is down', () => {
    key('keydown', 'ShiftLeft');
    expect(held()).toEqual([1, 0]);
    key('keyup', 'ShiftLeft');
    expect(held()).toEqual([0, 0]);
  });
  it('press once: from one press to the next, one of the two at a time', () => {
    useSettingsStore.getState().set('accessibility', { heldKeys: 'toggle' });
    key('keydown', 'ShiftLeft');
    key('keydown', 'ShiftLeft', true);
    key('keyup', 'ShiftLeft');
    expect(held()).toEqual([1, 0]);
    key('keydown', 'KeyZ');
    key('keyup', 'KeyZ');
    expect(held()).toEqual([0, 1]);
    key('keydown', 'KeyZ');
    expect(held()).toEqual([0, 0]);
    key('keydown', 'ShiftLeft');
    useSettingsStore.getState().set('accessibility', { heldKeys: 'hold' });
    expect(held()).toEqual([0, 0]);
  });
});
