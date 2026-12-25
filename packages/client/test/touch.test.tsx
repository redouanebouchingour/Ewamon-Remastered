// @vitest-environment jsdom
/**
 * A phone and a tablet (SPEC §20.2.3a): the stick under the left thumb, the look and the pinch under the right, both at once; the buttons on
 * the glass do what the controller's do; who holds the game when a finger, a key or an on-screen keyboard comes in; how sharp it draws.
 */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { startPads } from '../src/pad/driver';
import { padMove, restPadMove } from '../src/pad/sticks';
import { padWordFor } from '../src/pad/glyphs';
import { KeyCap } from '../src/pad/KeyCap';
import { usePadStore } from '../src/pad/store';
import { createInputCapture } from '../src/scene/input';
import type { InputCallbacks, InputCapture } from '../src/scene/input';
import { HudWriter } from '../src/scene/HudWriter';
import { interfaceScale } from '../src/state/interfaceSize';
import { usePromptStore } from '../src/state/prompt';
import { NO_RING, useRingForgeStore } from '../src/state/ringForge';
import { useSessionStore } from '../src/state/session';
import { useThrowUiStore } from '../src/state/throwUi';
import { useUiStore } from '../src/state/ui';
import { TouchControls } from '../src/touch/TouchControls';
import { useBeatKeys } from '../src/battle/useBeatKeys';
import { TOUCH_PIXELS, drawRatio } from '../src/touch/device';
import { STICK_R, startTouchWorld } from '../src/touch/world';
import { menuOpen } from '../src/ui/overlays';
import { creature, meFixture } from './fixtures';

let stops: (() => void)[] = [];
let capture: InputCapture;
let canvas: HTMLCanvasElement;
let aiming = false;
const cb = {
  interact: vi.fn(), openChat: vi.fn(), emote: vi.fn(), challenge: vi.fn(), rotate: vi.fn(), zoom: vi.fn(), jump: vi.fn(), toggleBike: vi.fn(), fieldPower: vi.fn(),
  throwOrb: vi.fn(() => { aiming = true; }), throwRelease: vi.fn(() => { aiming = false; }), aiming: () => aiming, aimMove: vi.fn(), aimCycle: vi.fn(), aimCancel: vi.fn(() => { aiming = false; }),
  leadStrike: vi.fn(), toggleDev: vi.fn(), look: vi.fn(() => false), orbit: vi.fn(), battleOrbit: () => false, blocked: () => menuOpen(),
} satisfies InputCallbacks;

const finger = (type: string, x: number, y: number, id = 1, on: Element = canvas): void =>
  act(() => void on.dispatchEvent(Object.assign(new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y }), { pointerId: id, pointerType: 'touch' })));

beforeEach(() => {
  vi.stubGlobal('innerWidth', 844);
  vi.stubGlobal('innerHeight', 390);
  aiming = false;
  for (const f of Object.values(cb)) if ('mockClear' in f) (f as { mockClear(): void }).mockClear();
  canvas = document.body.appendChild(document.createElement('canvas'));
  canvas.dataset['testid'] = 'gamecanvas';
  capture = createInputCapture(window, canvas, cb);
  stops = [startPads(), startTouchWorld(canvas), () => capture.dispose()];
  restPadMove();
  useUiStore.getState().reset();
  useSessionStore.getState().hydrateFromMe(meFixture({ party: [creature('glimfin', { hp: 20 })] }));
});
afterEach(() => {
  cleanup();
  for (const s of stops) s();
  canvas.remove();
  usePromptStore.setState({ prompt: null });
  useRingForgeStore.setState(NO_RING);
  useThrowUiStore.setState({ aim: null });
  vi.unstubAllGlobals();
});

describe('fingers on the world', () => {
  it('a finger on the left is a stick where it lands; the rim is a run, letting go stops', () => {
    finger('pointerdown', 150, 280);
    expect(padMove.x).toBe(0);
    finger('pointermove', 150, 280 - STICK_R * 0.5);
    expect(padMove.y).toBeGreaterThan(0.3);
    expect(padMove.auto).toBe(false);
    finger('pointermove', 150, 280 - STICK_R * 3);
    expect(padMove.y).toBeCloseTo(1);
    expect(padMove.auto).toBe(true);
    // the stick came along: a little way back is already the other way round
    finger('pointermove', 150, 280 - STICK_R * 3 + STICK_R * 1.6);
    expect(padMove.y).toBeLessThan(0);
    finger('pointerup', 150, 280);
    expect([padMove.x, padMove.y]).toEqual([0, 0]);
    expect(cb.orbit).not.toHaveBeenCalled();
  });

  it('a finger on the right turns the camera while the left one walks', () => {
    finger('pointerdown', 150, 280, 1);
    finger('pointermove', 210, 280, 1);
    finger('pointerdown', 600, 200, 2);
    finger('pointermove', 620, 190, 2);
    expect(padMove.x).toBeCloseTo(1);
    expect(cb.orbit).toHaveBeenCalledTimes(1);
    expect(cb.orbit.mock.calls[0]![0]).toBeGreaterThan(20);
    finger('pointerup', 620, 190, 2);
    expect(padMove.x).toBeCloseTo(1);
  });

  it('two fingers bring the camera nearer and further, and do not turn it', () => {
    finger('pointerdown', 560, 200, 1);
    finger('pointerdown', 640, 200, 2);
    finger('pointermove', 639, 200, 2);
    finger('pointermove', 680, 200, 2);
    expect(cb.zoom).toHaveBeenLastCalledWith(-1);
    finger('pointermove', 600, 200, 2);
    expect(cb.zoom).toHaveBeenLastCalledWith(1);
    expect(cb.orbit).not.toHaveBeenCalled();
  });

  it('while an orb is aimed the right thumb aims; in a menu nothing moves', () => {
    aiming = true;
    finger('pointerdown', 600, 200);
    finger('pointermove', 610, 200);
    expect(cb.aimMove).toHaveBeenCalled();
    expect(cb.orbit).not.toHaveBeenCalled();
    finger('pointerup', 610, 200);
    aiming = false;
    const dialog = document.body.appendChild(Object.assign(document.createElement('div'), { ariaModal: 'true' }));
    dialog.setAttribute('aria-modal', 'true');
    finger('pointerdown', 150, 280);
    finger('pointermove', 210, 280);
    expect(padMove.x).toBe(0);
    dialog.remove();
  });
});

describe('who holds the game', () => {
  const device = (): string => usePadStore.getState().device;
  it('a finger takes over, a key takes back, the on-screen keyboard does not', () => {
    expect(device()).toBe('keys');
    finger('pointerdown', 600, 200);
    expect(device()).toBe('touch');
    fireEvent.keyDown(window, { key: 'Unidentified', code: '' });
    expect(device()).toBe('touch');
    const field = document.body.appendChild(document.createElement('input'));
    field.focus();
    fireEvent.keyDown(field, { key: 'a', code: 'KeyA' });
    expect(device()).toBe('touch');
    field.remove();
    fireEvent.keyDown(window, { key: 'w', code: 'KeyW' });
    expect(device()).toBe('keys');
  });

  it('on the glass a key hint is no key: the chip is empty, a sentence names the button', () => {
    finger('pointerdown', 600, 200);
    render(<kbd data-testid="k"><KeyCap action="map" /></kbd>);
    expect(screen.getByTestId('k').textContent).toBe('');
    expect(padWordFor('jump')).toBe('Jump');
  });
});

describe('the buttons on the glass', () => {
  const press = (name: string): void => {
    const b = screen.getByRole('button', { name });
    finger('pointerdown', 800, 300, 9, b);
    finger('pointerup', 800, 300, 9, b);
    fireEvent.click(b, { detail: 1 });
  };
  beforeEach(() => finger('pointerdown', 800, 20));

  it('the big one says what E would do and does it; without anything near there is none', () => {
    const { rerender } = render(<TouchControls bare />);
    expect(screen.queryByRole('button', { name: /Sable/ })).toBeNull();
    act(() => usePromptStore.setState({ prompt: { verb: 'Talk to', target: 'Sable' } }));
    press('Talk to Sable');
    expect(cb.interact).toHaveBeenCalledTimes(1);
    // under a panel there are no buttons at all
    rerender(<TouchControls bare={false} />);
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });

  it('Jump is held to climb', () => {
    render(<TouchControls bare />);
    const b = screen.getByRole('button', { name: 'Jump' });
    finger('pointerdown', 800, 300, 9, b);
    expect(cb.jump).toHaveBeenCalledTimes(1);
    expect(padMove.climb).toBe(true);
    finger('pointerup', 800, 300, 9, b);
    expect(padMove.climb).toBe(false);
  });

  it('the ring: Run stays on until it is pressed again, Creep takes its place; only what works here is in it', () => {
    render(<TouchControls bare />);
    press('Actions');
    expect(screen.queryByRole('button', { name: 'Ride' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Throw' })).toBeNull();
    press('Run');
    expect(padMove.run).toBe(true);
    expect(screen.getByRole('button', { name: 'Run' }).getAttribute('aria-pressed')).toBe('true');
    press('Creep');
    expect([padMove.run, padMove.sneak]).toEqual([false, true]);
    press('Creep');
    expect(padMove.sneak).toBe(false);
    press('Chat');
    expect(cb.openChat).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('touch-ring')).toBeNull();
  });

  it('an aimed orb: Throw throws, Put away puts it away', () => {
    render(<TouchControls bare />);
    act(() => useThrowUiStore.setState({ aim: { orbId: 'spark_orb', orbName: 'Spark Orb', orbCount: 3, kinds: 2, target: null, blocked: '' } }));
    aiming = true;
    press('Other orb');
    expect(cb.aimCycle).toHaveBeenCalledWith(1);
    press('Throw');
    expect(cb.throwRelease).toHaveBeenCalledTimes(1);
    aiming = true;
    press('Put away');
    expect(cb.aimCancel).toHaveBeenCalledTimes(1);
  });

  /** The other thumb walks. A phone sends no click for this tap, so neither does the test. */
  const pressWalking = (name: string | RegExp, at = { x: 800, y: 300 }): void => {
    const b = screen.getByRole('button', { name });
    vi.spyOn(b, 'getBoundingClientRect').mockReturnValue(new DOMRect(780, 280, 60, 60));
    finger('pointerdown', 800, 300, 2, b);
    finger('pointerup', at.x, at.y, 2, b);
  };
  it('they work while the other thumb walks, though the browser sends no click then', () => {
    render(<TouchControls bare />);
    act(() => usePromptStore.setState({ prompt: { verb: 'Talk to', target: 'Sable' } }));
    finger('pointerdown', 150, 280, 1);
    finger('pointermove', 210, 280, 1);
    // slid off: no press
    pressWalking('Talk to Sable', { x: 700, y: 300 });
    expect(cb.interact).not.toHaveBeenCalled();
    pressWalking('Talk to Sable');
    expect(cb.interact).toHaveBeenCalledTimes(1);
    expect(padMove.x).toBeCloseTo(1);
    // a browser that sends one after all does not press twice; the next tap counts
    fireEvent.click(screen.getByRole('button', { name: 'Talk to Sable' }), { detail: 1 });
    expect(cb.interact).toHaveBeenCalledTimes(1);
    pressWalking('Jump');
    expect(cb.jump).toHaveBeenCalledTimes(1);
    pressWalking('Actions');
    pressWalking('Run');
    expect(padMove.run).toBe(true);
    finger('pointerup', 210, 280, 1);
    press('Creep');
    expect(padMove.sneak).toBe(true);
  });

  it("a card's own button works then too, and a disabled one stays disabled", () => {
    const does = vi.fn();
    render(<><TouchControls bare /><button onClick={does}>Untie</button><button disabled onClick={does}>Water</button></>);
    finger('pointerdown', 150, 280, 1);
    pressWalking('Untie');
    pressWalking('Water');
    expect(does).toHaveBeenCalledTimes(1);
  });

  it("they are not over the ring anvil's own", () => {
    render(<TouchControls bare />);
    expect(screen.getByRole('button', { name: 'Jump' })).toBeTruthy();
    act(() => useRingForgeStore.setState({ view: 'work' }));
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });

  it('the tap that passes over a last shot does not press the card that comes up under it; the next one does', () => {
    let playing = true;
    const next = vi.fn();
    function Beat() {
      useBeatKeys(true, () => { const was = playing; playing = false; return was; });
      return <button onClick={next}>Continue</button>;
    }
    render(<Beat />);
    const b = screen.getByRole('button', { name: 'Continue' });
    finger('pointerdown', 400, 200, 1);
    finger('pointerup', 400, 200, 1);
    fireEvent.click(b, { detail: 1 });
    expect(next).not.toHaveBeenCalled();
    finger('pointerdown', 400, 200, 1, b);
    finger('pointerup', 400, 200, 1, b);
    fireEvent.click(b, { detail: 1 });
    expect(next).toHaveBeenCalledTimes(1);
  });

  it('the canvas leaves the prompt to the button', () => {
    const seen: (unknown)[] = [];
    const hud = new HudWriter({ set: (m) => { if (m.prompt !== undefined) seen.push(m.prompt); } });
    hud.setPrompt({ key: 'E', verb: 'Talk to', target: 'Sable' });
    hud.flush();
    expect(seen.at(-1)).toBeNull();
    expect(usePromptStore.getState().prompt).toMatchObject({ verb: 'Talk to' });
    fireEvent.keyDown(window, { key: 'w', code: 'KeyW' });
    hud.flush();
    expect(seen.at(-1)).toMatchObject({ target: 'Sable' });
  });
});

describe('a small screen', () => {
  it('draws no more pixels than it can stay cool with; a desktop draws as before', () => {
    expect(drawRatio(1.5, 2560, 1440, false)).toBe(1.5);
    const r = drawRatio(3, 844, 390, true);
    expect(844 * 390 * r * r).toBeLessThanOrEqual(TOUCH_PIXELS * 1.001);
    expect(r).toBeGreaterThan(1.4);
    expect(drawRatio(2, 1180, 820, true)).toBeLessThan(1);
  });
  it('the letters keep their size on a phone', () => {
    expect(interfaceScale('normal', 844, 390, true)).toBe(1);
    expect(interfaceScale('normal', 740, 360, true)).toBe(1);
    expect(interfaceScale('huge', 844, 390, true)).toBeLessThanOrEqual(1.15);
  });
});
