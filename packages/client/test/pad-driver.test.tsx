// @vitest-environment jsdom
/** A controller in the page: the world's callbacks, the menus' focus, who takes over from whom, and a pad that goes away. */
import { act, cleanup, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createContentIndex } from '@ewa/content';
import { digestBattleState } from '@ewa/core';
import type { Action, BattleEvent } from '@ewa/core';
import { createBattleController } from '../src/battle/BattleController';
import type { BattleView } from '../src/battle/BattleController';
import { BattleMenu } from '../src/battle/BattleMenu';
import { STEP_MS } from '../src/battle/constants';
import { setBattleActions } from '../src/battle/controllerRef';
import { useSessionStore } from '../src/state/session';
import { createInputCapture } from '../src/scene/input';
import type { InputCallbacks, InputCapture } from '../src/scene/input';
import { padMove } from '../src/pad/sticks';
import { DEFAULT_PAD_SETTINGS, usePadSettings, usePadStore } from '../src/pad/store';
import { RATE } from '../src/pad/driver';
import { useEmoteWheelStore, setEmoteAction } from '../src/state/emotes';
import { useNotificationsStore } from '../src/state/notifications';
import { useUiStore } from '../src/state/ui';
import { EmoteWheel } from '../src/world/EmoteWheel';
import { DialogueBox } from '../src/world/DialogueBox';
import { Segmented, TextField } from '../src/ui/Field';
import { Modal } from '../src/ui/Modal';
import { Panel } from '../src/ui/Panel';
import { Slider } from '../src/ui/Slider';
import { Tabs } from '../src/ui/Tabs';
import { menuOpen } from '../src/ui/overlays';
import { makeCreature, startBattle } from './battleFuzz';
import { DUALSENSE, layOut, padRig } from './padFakes';
import type { FakePad, PadRig } from './padFakes';

let rig: PadRig;
beforeEach(() => {
  useUiStore.getState().reset();
  usePadSettings.setState(DEFAULT_PAD_SETTINGS);
  useNotificationsStore.getState().clear();
  rig = padRig();
});
afterEach(() => {
  rig.stop();
  cleanup();
  useEmoteWheelStore.getState().setOpen(false);
  vi.restoreAllMocks();
});

/** The live world's side of `scene/input.ts`, with every callback a spy. */
function world(o: { blocked?: () => boolean } = {}) {
  let aiming = false;
  const cb = {
    interact: vi.fn(), openChat: vi.fn(), emote: vi.fn(), challenge: vi.fn(), rotate: vi.fn(), zoom: vi.fn(), jump: vi.fn(), toggleBike: vi.fn(), fieldPower: vi.fn(),
    throwOrb: vi.fn(() => { aiming = true; }), throwRelease: vi.fn(() => { aiming = false; }), aiming: () => aiming, aimMove: vi.fn(), aimCycle: vi.fn(), aimCancel: vi.fn(() => { aiming = false; }),
    leadStrike: vi.fn(), toggleDev: vi.fn(), look: vi.fn(() => false), orbit: vi.fn(), battleOrbit: () => false, blocked: o.blocked ?? (() => menuOpen()),
  } satisfies InputCallbacks;
  const capture: InputCapture = createInputCapture(window, null, cb);
  return { cb, capture };
}
const focus = (): string => document.activeElement?.textContent ?? '';

describe('the live world', () => {
  let w: ReturnType<typeof world>;
  let p: FakePad;
  beforeEach(() => {
    w = world();
    p = rig.plug(0);
  });
  afterEach(() => w.capture.dispose());

  it('each button calls what its key calls, once a press', () => {
    p.down('a');
    for (let i = 0; i < 20; i++) rig.frame();
    expect(w.cb.interact).toHaveBeenCalledTimes(1);
    p.up('a');
    rig.tap(p, 'x');
    rig.tap(p, 'y');
    rig.tap(p, 'lb');
    rig.tap(p, 'rb');
    rig.tap(p, 'up');
    rig.tap(p, 'down');
    for (const f of [w.cb.jump, w.cb.toggleBike, w.cb.fieldPower, w.cb.leadStrike]) expect(f).toHaveBeenCalledTimes(1);
    expect(w.cb.zoom.mock.calls).toEqual([[-1], [1]]);
  });

  it('a held button counts while it is held: run, sneak, climb', () => {
    p.down('rt', 'b', 'x');
    rig.frame();
    expect([padMove.run, padMove.sneak, padMove.climb]).toEqual([true, true, true]);
    p.up('rt', 'b', 'x');
    rig.frame();
    expect([padMove.run, padMove.sneak, padMove.climb]).toEqual([false, false, false]);
  });

  it('the left stick walks, up is away', () => {
    p.left(0, -1);
    rig.frame();
    expect(padMove.y).toBe(1);
    p.left(0, 0);
    rig.frame();
    expect(padMove.y).toBe(0);
  });

  it('the right stick turns by time, not by frames, and up can be turned round', () => {
    p.right(1, 0);
    rig.frame();
    w.cb.orbit.mockClear();
    const turned = (ms: number, n: number): number => {
      w.cb.orbit.mockClear();
      for (let i = 0; i < n; i++) rig.frame(ms);
      return (w.cb.orbit.mock.calls as unknown as [number, number][]).reduce((sum, [dx]) => sum + dx, 0);
    };
    expect(turned(10, 48)).toBeCloseTo(turned(40, 12), 3);
    expect(turned(10, 100)).toBeCloseTo(RATE.lookX, 3);
    p.right(0, -1);
    w.cb.orbit.mockClear();
    rig.frame();
    expect((w.cb.orbit.mock.lastCall as unknown as [number, number])[1]).toBeLessThan(0);
    usePadSettings.getState().patch({ invertY: true });
    rig.frame();
    expect((w.cb.orbit.mock.lastCall as unknown as [number, number])[1]).toBeGreaterThan(0);
  });

  it('first person takes the look and the camera stays', () => {
    w.cb.look.mockReturnValue(true);
    p.right(1, 0);
    rig.frame();
    rig.frame();
    expect(w.cb.look).toHaveBeenCalled();
    expect(w.cb.orbit).not.toHaveBeenCalled();
  });

  it('LT aims, the right stick moves the aim, the shoulder picks an orb, RT throws', () => {
    p.down('lt');
    rig.frame();
    expect(w.cb.throwOrb).toHaveBeenCalledTimes(1);
    p.right(0.9, 0);
    rig.frame();
    expect(w.cb.aimMove).toHaveBeenCalled();
    expect(w.cb.orbit).not.toHaveBeenCalled();
    rig.tap(p, 'lb');
    rig.tap(p, 'left');
    expect(w.cb.aimCycle.mock.calls).toEqual([[1], [-1]]);
    expect(w.cb.fieldPower).not.toHaveBeenCalled();
    rig.tap(p, 'rb');
    expect(w.cb.leadStrike).toHaveBeenCalledTimes(1);
    rig.tap(p, 'rt');
    expect(w.cb.throwRelease).toHaveBeenCalledTimes(1);
    p.up('lt');
    rig.frame();
    expect(w.cb.aimCancel).not.toHaveBeenCalled();
  });

  it('letting LT go without a throw puts the orb away', () => {
    rig.tap(p, 'lt');
    expect(w.cb.aimCancel).toHaveBeenCalledTimes(1);
    expect(w.cb.throwRelease).not.toHaveBeenCalled();
  });

  it('the shell hears its own hotkeys: the menu, the map, the camera view', () => {
    const codes: string[] = [];
    const on = (e: KeyboardEvent): void => void codes.push(e.code);
    window.addEventListener('keydown', on);
    rig.tap(p, 'start');
    rig.tap(p, 'back');
    rig.tap(p, 'rs');
    window.removeEventListener('keydown', on);
    expect(codes).toEqual(['Escape', 'KeyM', 'KeyH']);
    // and none of them counted as the player's keyboard
    expect(usePadStore.getState().device).toBe('pad');
  });

  it('a rebound button does the new thing', () => {
    usePadSettings.getState().bind('jump', 'a');
    rig.tap(p, 'a');
    expect(w.cb.jump).toHaveBeenCalledTimes(1);
    expect(w.cb.interact).not.toHaveBeenCalled();
  });

  it('a menu that opens takes the stick: the trainer stands, and the stick has to come back first', () => {
    p.left(0, -1);
    p.down('rt');
    rig.frame();
    expect(padMove.run).toBe(true);
    render(<Modal open title="A gift" onClose={() => undefined}><button type="button">One</button><button type="button">Two</button></Modal>);
    for (let i = 0; i < 100; i++) rig.frame();
    expect([padMove.x, padMove.y, padMove.run]).toEqual([0, 0, false]);
    expect(focus()).toBe('One');
  });

  it('a card over the world: the stick press walks to it, A answers, B leaves it', () => {
    const yes = vi.fn();
    render(<div data-testid="playshell"><header data-testid="topbar"><button type="button">Bar</button></header><aside><button type="button" onClick={yes}>Take a look</button></aside></div>);
    rig.tap(p, 'ls');
    for (let i = 0; i < 10; i++) rig.frame();
    expect(usePadStore.getState().place).toBe('cards');
    expect(focus()).toBe('Take a look');
    for (let i = 0; i < 25; i++) rig.frame();
    rig.tap(p, 'a');
    expect(yes).toHaveBeenCalledTimes(1);
    expect(w.cb.interact).not.toHaveBeenCalled();
    rig.tap(p, 'b');
    rig.tap(p, 'a');
    expect(w.cb.interact).toHaveBeenCalledTimes(1);
  });

  it('a question that is no modal takes the pad by itself, and gives it back when it is put away', () => {
    render(<div data-testid="playshell"><section role="dialog" aria-label="Choose a tunnel"><button type="button">Left</button><button type="button">Right</button></section></div>);
    // walking on when it comes up: the stick is no answer until it has been let go
    p.left(1, 0);
    for (let i = 0; i < 60; i++) rig.frame();
    expect(padMove.x).toBe(0);
    expect(focus()).toBe('Left');
    p.left(0, 0);
    rig.frame();
    rig.tap(p, 'right');
    expect(focus()).toBe('Right');
    rig.tap(p, 'b');
    for (let i = 0; i < 20; i++) rig.frame();
    rig.tap(p, 'a');
    expect(w.cb.interact).toHaveBeenCalledTimes(1);
  });
});

describe('the emote wheel', () => {
  it('hold, point the stick, let go', () => {
    const w = world();
    const play = vi.fn();
    setEmoteAction(play);
    // the shell opens the wheel on G
    const shell = (e: KeyboardEvent): void => { if (e.code === 'KeyG') useEmoteWheelStore.getState().setOpen(true); };
    window.addEventListener('keydown', shell);
    render(<EmoteWheel />);
    const p = rig.plug(0);
    p.down('left');
    rig.frame();
    window.removeEventListener('keydown', shell);
    expect(screen.getByTestId('emote-wheel')).toBeTruthy();
    p.left(1, 0);
    rig.frame();
    rig.frame();
    expect(padMove.x).toBe(0);
    expect(screen.getByTestId('emote-13').getAttribute('data-lit')).toBe('true');
    p.left(0, 0);
    rig.frame();
    vi.spyOn(performance, 'now').mockReturnValue(performance.now() + 1000);
    p.up('left');
    rig.frame();
    expect(play).toHaveBeenCalledWith(13);
    setEmoteAction(null);
    w.capture.dispose();
  });
});

describe('menus', () => {
  function Demo({ close, save }: { readonly close: () => void; readonly save: () => void }) {
    const [tab, setTab] = useState<'one' | 'two'>('one');
    const [v, setV] = useState(5);
    const [speed, setSpeed] = useState<'slow' | 'fast'>('slow');
    const [name, setName] = useState('');
    return (
      <div data-panel-slot>
        <Panel title="Demo" onClose={close} toolbar={<Tabs label="Demo" tabs={[{ key: 'one', label: 'One' }, { key: 'two', label: 'Two' }]} value={tab} onChange={setTab} />}>
          <button type="button" onClick={save}>Save {tab}</button>
          <Slider label="Volume" value={v} min={0} max={10} step={1} onChange={setV} />
          <Segmented label="Speed" value={speed} options={[{ value: 'slow', label: 'Slow' }, { value: 'fast', label: 'Fast' }]} onChange={setSpeed} />
          <TextField label="Name" value={name} onChange={setName} />
          <button type="button">Last</button>
        </Panel>
      </div>
    );
  }
  const demo = () => {
    const close = vi.fn();
    const save = vi.fn();
    render(<Demo close={close} save={save} />);
    const slider = screen.getByRole<HTMLInputElement>('slider');
    const field = screen.getByRole<HTMLInputElement>('textbox');
    layOut(new Map<Element, readonly [number, number, number, number]>([
      [screen.getByRole('tab', { name: 'One' }), [0, 40, 80, 30]], [screen.getByRole('tab', { name: 'Two' }), [80, 40, 80, 30]], [screen.getByRole('tablist'), [0, 40, 160, 30]],
      [screen.getByRole('button', { name: 'Close panel' }), [900, 0, 40, 40]],
      [screen.getByRole('button', { name: /Save/ }), [0, 100, 80, 30]], [slider, [0, 150, 900, 20]],
      [screen.getByRole('radio', { name: 'Slow' }), [0, 200, 80, 30]], [screen.getByRole('radio', { name: 'Fast' }), [80, 200, 80, 30]],
      [field, [0, 250, 300, 30]], [screen.getByRole('button', { name: 'Last' }), [0, 300, 80, 30]],
    ]));
    const p = rig.plug(0);
    // the first press only says who is here
    rig.tap(p, 'ls');
    for (let i = 0; i < 25; i++) rig.frame();
    return { p, close, save, slider, field };
  };

  it('something has the focus as soon as a pad is used, and A presses it', () => {
    const { p, save } = demo();
    expect(focus()).toBe('Save one');
    rig.tap(p, 'a');
    expect(save).toHaveBeenCalledTimes(1);
  });

  it('down walks the page, sideways moves the slider and the option row, B goes back', () => {
    const { p, slider, field, close } = demo();
    rig.tap(p, 'down');
    expect(document.activeElement).toBe(slider);
    rig.tap(p, 'right');
    expect(slider.value).toBe('6');
    rig.tap(p, 'left');
    rig.tap(p, 'left');
    expect(slider.value).toBe('4');
    rig.tap(p, 'down');
    expect(focus()).toBe('Slow');
    rig.tap(p, 'right');
    expect(focus()).toBe('Fast');
    expect(screen.getByRole('radio', { name: 'Fast' }).getAttribute('aria-checked')).toBe('true');
    // the option row keeps up and down for itself on a keyboard; a pad has no Tab, so it leaves
    rig.tap(p, 'down');
    expect(document.activeElement).toBe(field);
    for (let i = 0; i < 10; i++) rig.frame();
    expect(usePadStore.getState().place).toBe('typing');
    rig.tap(p, 'down');
    expect(focus()).toBe('Last');
    rig.tap(p, 'up');
    rig.tap(p, 'b');
    expect(document.activeElement).not.toBe(field);
    rig.tap(p, 'up');
    close.mockClear();
    slider.focus();
    rig.tap(p, 'b');
    expect(close).toHaveBeenCalledTimes(1);
  });

  it('held, the focus runs on by itself', () => {
    const { p, slider } = demo();
    rig.tap(p, 'down');
    p.down('right');
    rig.frame();
    expect(slider.value).toBe('6');
    for (let i = 0; i < 60; i++) rig.frame();
    expect(slider.value).toBe('10');
  });

  it('the left stick moves the focus like the d-pad', () => {
    const { p, slider } = demo();
    p.left(0, 1);
    rig.frame();
    p.left(0, 0);
    rig.frame();
    expect(document.activeElement).toBe(slider);
  });

  it('the shoulders change tabs and leave the focus where it was', () => {
    const { p } = demo();
    rig.tap(p, 'rb');
    expect(screen.getByRole('tab', { name: 'Two' }).getAttribute('aria-selected')).toBe('true');
    expect(focus()).toBe('Save two');
    rig.tap(p, 'lb');
    expect(focus()).toBe('Save one');
  });

  it('a dialog on top has the pad to itself', () => {
    const { p, close } = demo();
    const shut = vi.fn();
    render(<Modal open title="Sure?" onClose={shut}><button type="button">Yes</button></Modal>);
    rig.frame(200);
    rig.tap(p, 'rb');
    expect(screen.getByRole('tab', { name: 'One' }).getAttribute('aria-selected')).toBe('true');
    rig.tap(p, 'b');
    expect(shut).toHaveBeenCalledTimes(1);
    expect(close).not.toHaveBeenCalled();
  });
});

describe('a conversation', () => {
  it('A pages, B leaves, and the d-pad reaches the other answers', () => {
    const done = vi.fn();
    render(<DialogueBox />);
    const p = rig.plug(0);
    act(() => useUiStore.getState().setDialogue({ speaker: 'Nurse', targetId: 'n', lines: ['1', '2', '3', '4'], index: 0, onFinish: done } as never));
    rig.tap(p, 'a');
    expect(useUiStore.getState().dialogue?.index).toBe(3);
    rig.tap(p, 'left');
    expect(screen.getByTestId('dialoguebox').contains(document.activeElement)).toBe(true);
    rig.tap(p, 'b');
    expect(useUiStore.getState().dialogue).toBeNull();
    expect(done).not.toHaveBeenCalled();
  });
});

describe('who is playing', () => {
  it('a key gives the hints back to the keyboard and lets go of everything the pad held', () => {
    const w = world();
    const p = rig.plug(0);
    p.down('rt');
    p.left(0, -1);
    rig.frame();
    expect(usePadStore.getState().device).toBe('pad');
    expect(document.documentElement.dataset['input']).toBe('pad');
    act(() => void window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW', bubbles: true })));
    expect(usePadStore.getState().device).toBe('keys');
    expect([padMove.y, padMove.run]).toEqual([0, false]);
    // the stick that is still pushed does not take it back; a new press does
    rig.frame();
    expect(usePadStore.getState().device).toBe('keys');
    p.down('a');
    rig.frame();
    expect(usePadStore.getState().device).toBe('pad');
    w.capture.dispose();
  });

  it('what is held while the pad appears is no press', () => {
    const w = world();
    const get = navigator.getGamepads();
    expect(get.every((x) => x === null)).toBe(true);
    const p = rig.plug(0);
    p.down('a');
    rig.unplug(p);
    const again = rig.plug(0);
    again.down('a');
    rig.show(false);
    rig.show(true);
    rig.frame();
    rig.frame();
    expect(w.cb.interact).not.toHaveBeenCalled();
    again.up('a');
    rig.frame();
    rig.tap(again, 'a');
    expect(w.cb.interact).toHaveBeenCalledTimes(1);
    w.capture.dispose();
  });

  it('two pads: the last one pressed plays, with its own pictures; the other one drifting changes nothing', () => {
    const w = world();
    const a = rig.plug(0);
    const b = rig.plug(1, DUALSENSE);
    a.left(0, -1);
    rig.frame();
    expect(usePadStore.getState().family).toBe('xbox');
    b.left(1, 0);
    rig.frame();
    expect([padMove.x, padMove.y]).toEqual([0, 1]);
    rig.tap(b, 'a');
    expect(usePadStore.getState()).toMatchObject({ family: 'playstation', name: 'DualSense Wireless Controller' });
    expect(w.cb.interact).toHaveBeenCalledTimes(1);
    expect(padMove.x).toBe(1);
    w.capture.dispose();
  });

  it('a pad the browser does not know is left alone', () => {
    const w = world();
    const p = rig.plug(0, 'Generic USB Joystick', '');
    rig.tap(p, 'a');
    expect(w.cb.interact).not.toHaveBeenCalled();
    expect(usePadStore.getState()).toMatchObject({ device: 'keys', unknown: true });
    w.capture.dispose();
  });

  it('a pad that goes away in the middle of it: the trainer stops, the keyboard takes over, the player is told', () => {
    const w = world();
    const p = rig.plug(0);
    p.down('lt', 'b');
    p.left(0, -1);
    rig.frame();
    rig.unplug(p);
    expect([padMove.y, padMove.sneak]).toEqual([0, false]);
    expect(w.cb.aimCancel).toHaveBeenCalled();
    expect(usePadStore.getState()).toMatchObject({ device: 'keys', name: null });
    expect(useNotificationsStore.getState().toasts.at(-1)?.text).toMatch(/disconnected/);
    // and back again
    const again = rig.plug(0);
    rig.tap(again, 'a');
    expect(w.cb.interact).toHaveBeenCalledTimes(1);
    w.capture.dispose();
  });

  it('a tab at the back hears nothing and holds nothing', () => {
    const w = world();
    const p = rig.plug(0);
    p.down('rt');
    p.left(0, -1);
    rig.frame();
    rig.show(false);
    expect([padMove.y, padMove.run]).toEqual([0, false]);
    p.down('a');
    rig.frame();
    expect(w.cb.interact).not.toHaveBeenCalled();
    rig.show(true);
    rig.frame();
    rig.frame();
    expect(padMove.y).toBe(1);
    expect(w.cb.interact).not.toHaveBeenCalled();
    w.capture.dispose();
  });
});

describe('a battle', () => {
  const content = createContentIndex();
  const noop = (): undefined => undefined;
  const fight = () => {
    const view: BattleView = {
      enterBattle: noop, exitBattle: noop, setBattler: noop, setPose: noop, hurt: noop, vfx: noop, prewarm: noop, syncFrom: noop,
      setWeather: noop, cue: noop, shake: noop, setTimeScale: noop, hitstopEnabled: () => false, slowmoEnabled: () => false,
      playSfx: noop, setBattleHud: noop, setThreat: noop,
    };
    const sent: Action[] = [];
    const c = createBattleController({
      content, send: (type, payload) => void (type === 'battleAction' && sent.push((payload as unknown as { action: Action }).action)),
      reduced: () => false, instantText: () => true, selfPosition: () => ({ x: 0, z: 0 }), summaryAt: () => null, selfId: () => 'p0', raidId: () => null, view, defer: (fn) => fn(),
    });
    setBattleActions({ submit: (a) => c.submit(a), check: (a) => c.check(a), dismissResult: () => c.dismissResult(), undoPick: () => c.undoPick() });
    const party = [makeCreature(content, content.species('bramblecub'), 20, 'mine-1', 'p0'), makeCreature(content, content.species('glimfin'), 20, 'mine-2', 'p0')];
    useSessionStore.setState({ inventory: { party, box: [], items: { potion: 1 }, money: 0 } as never });
    const r = startBattle(content, 7, 'wild', party, [makeCreature(content, content.species('mossling'), 5, 'wild-1', null)]);
    c.onBattleStart({ type: 'battleStart', battleId: '00000000-0000-4000-8000-00000000d3f2', format: 'wild', seat: 0, state: r.state, events: [...r.events] as BattleEvent[], stateDigest: digestBattleState(r.state) });
    for (let i = 0; i < 4000 && c.player.isPlaying; i++) c.player.step(STEP_MS);
    render(<section data-testid="battleoverlay"><BattleMenu /></section>);
    return sent;
  };
  afterEach(() => {
    setBattleActions(null);
    useSessionStore.getState().clearSession();
  });

  it('the first move is lit but a press already on its way does not choose it; the next one does', () => {
    const sent = fight();
    const p = rig.plug(0);
    rig.tap(p, 'a');
    expect(document.activeElement?.closest('[data-key]')?.getAttribute('data-key')).toBe('1');
    expect(sent).toEqual([]);
    for (let i = 0; i < 25; i++) rig.frame();
    rig.tap(p, 'a');
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ kind: 'move' });
  });

  it('B opens the commands, the d-pad and A open a list, and B goes back', () => {
    const sent = fight();
    const p = rig.plug(0);
    rig.tap(p, 'b');
    expect(screen.getByTestId('battlemenu').dataset['menu']).toBe('root');
    act(() => screen.getByRole('button', { name: /Party/ }).focus());
    for (let i = 0; i < 25; i++) rig.frame();
    rig.tap(p, 'a');
    expect(screen.getByRole('list', { name: 'Switch' })).toBeTruthy();
    expect(focus()).toContain('Glimfin');
    rig.tap(p, 'b');
    expect(screen.getByTestId('battlemenu').dataset['menu']).toBe('moves');
    expect(sent).toEqual([]);
  });

  it('a pad pulled out in the middle sends nothing and leaves the menu to the keyboard', () => {
    const sent = fight();
    const p = rig.plug(0);
    rig.tap(p, 'rt');
    p.down('a');
    rig.unplug(p);
    expect(sent).toEqual([]);
    expect(usePadStore.getState().device).toBe('keys');
    act(() => void window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Digit1', key: '1', bubbles: true, cancelable: true })));
    expect(sent).toHaveLength(1);
  });
});
