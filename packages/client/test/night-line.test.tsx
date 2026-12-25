// @vitest-environment jsdom
/** The night line, the client side (SPEC §3.33): what can be tied to, the wire in the hand, the switch-on inside its scene, and a plan that shows what the server will take. */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LINE, LINE_FLAGS, LINE_POSTS, lineBest, lineRefusal, zone } from '@ewa/content';
import type { NightLineEvent } from '@ewa/protocol';
import { DRUM_ID, LINE_VIEW, NightLineViews } from '../src/scene/NightLineViews';
import type { NightLineDeps } from '../src/scene/NightLineViews';
import { InteractionTargets } from '../src/scene/interaction';
import { NO_LINE, metres, setNightLineActions, useNightLineStore } from '../src/state/nightLine';
import { NightLineHud, countWord } from '../src/world/NightLineHud';
import { routeServerMessage } from '../src/net/messageRouter';
import { useNotificationsStore } from '../src/state/notifications';
import { LINE_REFUSALS, RING_REFUSALS, ROUND_REFUSALS } from '@ewa/protocol';

afterEach(() => { cleanup(); setNightLineActions(null); useNightLineStore.setState(NO_LINE, true); });

function world(flags: readonly string[]) {
  const sent: unknown[] = []; const lights: [boolean, boolean][] = []; const feet = { x: 0, z: 0 }; let scene = false; const sounds: string[] = [];
  const fx = { set: vi.fn(), line: vi.fn(), others: vi.fn(), carry: vi.fn(), light: (on: boolean, o = false) => { lights.push([on, o]); }, knotAt: (_: string, v: { set(x: number, y: number, z: number): unknown }) => { v.set(0, 5, 0); return v; } };
  const targets = new InteractionTargets(); const firstLight = vi.fn();
  const d = { targets, interactKey: () => 'E', send: (m: unknown) => { sent.push(m); }, height: () => 0, fx: () => fx, sound: (id: string) => { sounds.push(id); }, spark: vi.fn(), feet: () => feet, hand: () => true, firstLight, inScene: () => scene } as unknown as NightLineDeps;
  const v = new NightLineViews(d); v.sync(new Set(flags)); v.onZone(zone('stormrook'));
  const posts = (): string[] => (targets as unknown as { dynList: { id: string }[] }).dynList.filter((e) => e.id.startsWith('line:post:')).map((e) => e.id);
  return { v, sent, sounds, fx, feet, lights, firstLight, posts, scene: (on: boolean) => { scene = on; } };
}
const say = (path: string[], dm = 0): NightLineEvent => ({ type: 'nightLine', event: 'line', path, dm });

describe('in the world', () => {
  it('offers the posts only while there is a wire, and not the ones that are tied', () => {
    const t = world([LINE_FLAGS.reel]);
    expect(t.posts()).toHaveLength(0);
    t.v.activate({ id: DRUM_ID } as never); expect(t.sent.at(-1)).toEqual({ action: 'start' });
    t.v.onMessage(say([]), 0); expect(t.posts()).toHaveLength(LINE_POSTS.length);
    t.v.onMessage(say(['gymwest'], 293), 0); expect(t.sounds.slice(-2)).toEqual(['step_metal', 'step_metal']); expect(t.posts()).toHaveLength(LINE_POSTS.length - 1);
    t.v.activate({ id: 'line:post:dial' } as never); expect(t.sent.at(-1)).toEqual({ action: 'tie', post: 'dial' });
    const p = LINE_POSTS.find((x) => x.id === 'gymwest')!; t.feet.x = p.x + 1; t.feet.z = p.z;
    t.v.frame(1); expect(useNightLineStore.getState()).toMatchObject({ undo: true, at: null });
    expect(t.fx.carry).toHaveBeenLastCalledWith('gymwest', expect.anything());
    t.v.onMessage({ type: 'nightLine', event: 'end', why: 'left' }, 2); expect(t.posts()).toHaveLength(0); expect(t.fx.carry).toHaveBeenLastCalledWith(null, null);
  });

  it('throws the switch inside the scene, one lamp after the other; whoever has it on already finds it burning', () => {
    const t = world([LINE_FLAGS.reel, LINE_FLAGS.strung]);
    t.v.onMessage({ type: 'nightLine', event: 'board', board: { rows: [], mine: { dm: 2109, rank: 1, path: [...lineBest().path] } } }, 0);
    expect(useNightLineStore.getState().board).toBeNull();
    expect(t.fx.line).toHaveBeenLastCalledWith(lineBest().path);
    t.v.sync(new Set([LINE_FLAGS.reel, LINE_FLAGS.strung, LINE_FLAGS.lit]));
    t.v.frame(100); expect(t.firstLight).toHaveBeenCalledTimes(1);
    t.scene(true); t.v.frame(1500); t.v.frame(1500 + LINE_VIEW.litAtMs - 100); expect(t.lights.some(([on]) => on)).toBe(false);
    t.v.frame(1500 + LINE_VIEW.litAtMs); expect(t.lights.at(-1)).toEqual([true, true]);
    const again = world([LINE_FLAGS.lit, LINE_FLAGS.strung]); expect(again.lights.at(-1)).toEqual([true, false]); expect(again.firstLight).not.toHaveBeenCalled();
  });

  it('lights them without a scene when none comes', () => {
    const t = world([LINE_FLAGS.strung]); t.v.sync(new Set([LINE_FLAGS.strung, LINE_FLAGS.lit]));
    t.v.frame(100); t.v.frame(100 + LINE_VIEW.patienceMs); expect(t.lights.at(-1)).toEqual([true, true]);
  });
});

describe('on the screen', () => {
  it('counts to three and marks exactly the posts that can be next', () => {
    render(<NightLineHud />);
    act(() => useNightLineStore.setState({ path: ['well', 'gymwest'], dm: 471 }));
    expect(screen.getByRole('status').textContent).toBe('Now a coil.');
    expect(document.querySelectorAll('svg circle[r="4.4"]').length).toBe(LINE_POSTS.filter((p) => lineRefusal(['well', 'gymwest'], p.id) === null).length);
    expect(countWord([])).toContain('two posts'); expect(countWord(['well'])).toContain('One more');
    expect(document.body.textContent).toContain(`47.1 of ${LINE.reelM} m`);
  });

  it('unties with a key only at the last knot', () => {
    const untie = vi.fn(); setNightLineActions({ untie, leave: vi.fn(), close: vi.fn() });
    render(<NightLineHud />);
    act(() => useNightLineStore.setState({ path: ['well'], undo: false }));
    fireEvent.keyDown(window, { code: 'KeyQ' }); expect(untie).not.toHaveBeenCalled();
    act(() => useNightLineStore.setState({ undo: true }));
    fireEvent.keyDown(window, { code: 'KeyQ' }); expect(untie).toHaveBeenCalledTimes(1);
  });

  it('never says a line is shorter than it is', () => { expect(metres(2109)).toBe('210.9'); expect(metres(2100)).toBe('210.0'); });
});

describe('a refusal', () => {
  it('is said once: the room says it, the error that comes with it says nothing more', () => {
    const said = (): number => useNotificationsStore.getState().toasts.length;
    const n = said();
    for (const detail of [...LINE_REFUSALS, ...RING_REFUSALS, ...ROUND_REFUSALS]) routeServerMessage({ type: 'error', code: 'notAllowed', detail }, { selfId: 'me', handover: () => {} } as never);
    expect(said()).toBe(n);
    // and a throw without a clear way still has its own words
    routeServerMessage({ type: 'error', code: 'notAllowed', detail: 'noLine' }, { selfId: 'me', handover: () => {} } as never);
    expect(said()).toBe(n + 1);
  });
});
