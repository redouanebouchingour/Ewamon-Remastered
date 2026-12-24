/** Controllers for the tests: what `navigator.getGamepads` gives, pressed and pushed by hand, one frame at a time. */
import { act } from '@testing-library/react';
import { vi } from 'vitest';
import { PAD_BUTTONS } from '../src/pad/layout';
import type { PadButton } from '../src/pad/layout';
import { startPads, stepPads } from '../src/pad/driver';

export const XBOX = 'Xbox 360 Controller (XInput STANDARD GAMEPAD)';
export const DUALSENSE = 'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)';

export interface FakePad {
  readonly index: number;
  readonly effects: { duration: number; strongMagnitude: number; weakMagnitude: number }[];
  down(...b: PadButton[]): void;
  up(...b: PadButton[]): void;
  /** x and y as the browser gives them: y runs down */
  left(x: number, y: number): void;
  right(x: number, y: number): void;
}

export function padRig() {
  const slots: (Record<string, unknown> | null)[] = [null, null, null, null];
  let now = 1000;
  let front = true;
  vi.stubGlobal('requestAnimationFrame', () => 1);
  vi.stubGlobal('cancelAnimationFrame', () => undefined);
  Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [...slots] });
  const stop = startPads();
  /** one frame, `ms` after the last */
  const frame = (ms = 16): void => {
    now += ms;
    act(() => stepPads(now));
  };
  const plug = (index: number, id: string = XBOX, mapping = 'standard'): FakePad => {
    const buttons = PAD_BUTTONS.map(() => ({ pressed: false, value: 0, touched: false }));
    const axes = [0, 0, 0, 0];
    const effects: FakePad['effects'] = [];
    slots[index] = { index, id, mapping, connected: true, buttons, axes, timestamp: 0, vibrationActuator: { playEffect: (_t: string, p: FakePad['effects'][number]) => (effects.push(p), Promise.resolve('complete')) } };
    act(() => void window.dispatchEvent(new Event('gamepadconnected')));
    frame();
    const set = (on: boolean) => (...b: PadButton[]): void => b.forEach((x) => Object.assign(buttons[PAD_BUTTONS.indexOf(x)]!, { pressed: on, value: on ? 1 : 0 }));
    return { index, effects, down: set(true), up: set(false), left: (x, y) => void axes.splice(0, 2, x, y), right: (x, y) => void axes.splice(2, 2, x, y) };
  };
  return {
    frame,
    plug,
    /** pressed for one frame, let go in the next */
    tap(p: FakePad, ...b: PadButton[]): void {
      p.down(...b);
      frame();
      p.up(...b);
      frame();
    },
    unplug(p: FakePad): void {
      slots[p.index] = null;
      act(() => void window.dispatchEvent(new Event('gamepaddisconnected')));
    },
    /** the tab goes to the back, or comes to the front */
    show(on: boolean): void {
      front = on;
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => !front });
      act(() => void document.dispatchEvent(new Event('visibilitychange')));
    },
    stop(): void {
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
      act(() => stop());
      Reflect.deleteProperty(navigator, 'getGamepads');
      vi.unstubAllGlobals();
    },
  };
}
export type PadRig = ReturnType<typeof padRig>;

/** Gives the elements a place on the screen (jsdom has no layout): left, top, width, height. */
export function layOut(boxes: ReadonlyMap<Element, readonly [number, number, number, number]>): void {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const [x, y, w, h] = boxes.get(this) ?? (this === document.body ? [0, 0, 1000, 800] : [0, 0, 0, 0]);
    return { x, y, left: x, top: y, width: w, height: h, right: x + w, bottom: y + h, toJSON: () => ({}) };
  });
}
