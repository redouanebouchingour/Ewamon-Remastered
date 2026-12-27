// @vitest-environment jsdom
/** The walk home, the client side (SPEC §3.37): what `E` offers, a lantern that goes on between two words of the server, the way to its cord and the scene, and a card that never says which door. */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HOMEWARD, HOMEWARD_FLAGS, HOME_DOORS, HOME_LIGHTS, homeDoor, homeSign, homewardAt, homewardStep, zone } from '@ewa/content';
import { HOMEWARD_REFUSALS } from '@ewa/protocol';
import type { HomewardEvent } from '@ewa/protocol';
import { HOME_VIEW, HOOK_ID, HomewardViews } from '../src/scene/HomewardViews';
import type { HomewardDeps } from '../src/scene/HomewardViews';
import { InteractionTargets } from '../src/scene/interaction';
import { npcDialogue } from '../src/scene/dialogue';
import { NOT_WALKING, setHomewardActions, useHomewardStore } from '../src/state/homeward';
import { HomewardHud, candleWord } from '../src/world/HomewardHud';
import { routeServerMessage } from '../src/net/messageRouter';
import { useNotificationsStore } from '../src/state/notifications';

afterEach(() => { cleanup(); setHomewardActions(null); useHomewardStore.setState(NOT_WALKING, true); });
const F = HOMEWARD_FLAGS;

function world(flags: readonly string[], types: readonly string[] = ['Water']) {
  const sent: unknown[] = []; const me = { x: HOMEWARD.hook.x + 1, z: HOMEWARD.hook.z, angle: 0 }; const people = new Map<string, { x: number; z: number; angle: number }>(); let night = true;
  const fx = { set: vi.fn(), own: vi.fn(), hook: vi.fn(), hung: vi.fn(), other: vi.fn() }; const targets = new InteractionTargets(); const allIn = vi.fn(); const sounds: string[] = [];
  const d = { targets, interactKey: () => 'E', send: (m: unknown) => { sent.push(m); }, height: () => 0, fx: () => fx, sound: (id: string) => { sounds.push(id); }, me: () => me, person: (id: string) => people.get(id) ?? null, lead: () => ({ name: 'Drop', types }), night: () => night, allIn } as unknown as HomewardDeps;
  const v = new HomewardViews(d); v.sync(new Set(flags)); v.onZone(zone('vesperveil'));
  const offered = (): { id: string; verb: string }[] => (targets as unknown as { dynList: { id: string; prompt: { verb: string } }[] }).dynList.map((e) => ({ id: e.id, verb: e.prompt.verb }));
  let now = 1000; const run = (ms: number): void => { for (let t = 0; t < ms; t += 50) { now += 50; v.frame(now, 50); } };
  return { v, sent, me, people, fx, allIn, sounds, offered, run, say: (m: Partial<HomewardEvent> & { event: string }) => { v.onMessage({ type: 'homeward', ...m } as HomewardEvent, now); }, day: () => { night = false; } };
}
const start = { event: 'walk', why: 'start', lit: true, x: HOMEWARD.hook.x, z: HOMEWARD.hook.z, heard: [] } as const;

describe('in the world', () => {
  it('asks who waits, offers the hook and the cords, and at the doors something else while somebody is behind you', () => {
    const t = world([F.asked]);
    expect(t.sent).toEqual([{ action: 'look' }]);
    expect(t.offered()).toHaveLength(HOME_DOORS.length + 1); expect(t.offered().find((e) => e.id === HOOK_ID)?.verb).toBe('Turn your back on');
    t.run(50); expect(t.fx.hook).toHaveBeenLastCalledWith(true); expect(t.fx.hung).toHaveBeenLastCalledWith([], true);
    t.v.activate({ id: HOOK_ID } as never); t.v.activate({ id: 'home:cord:shop' } as never); expect(t.sent.slice(1)).toEqual([{ action: 'start' }, { action: 'cord', door: 'shop' }]);
    t.say(start); t.run(50); expect(t.fx.hook).toHaveBeenLastCalledWith(null);
    expect(t.offered().map((e) => e.verb)).toEqual(HOME_DOORS.map(() => 'Ask at'));
    t.v.activate({ id: 'home:cord:shop' } as never); expect(t.sent.at(-1)).toEqual({ action: 'ask', door: 'shop' });
    t.say({ event: 'end', why: 'looked' }); expect(t.offered()).toHaveLength(HOME_DOORS.length + 1); expect(t.fx.own).toHaveBeenLastCalledWith(null);
  });

  it('walks the lantern itself, but leaves the candle to the server', () => {
    const t = world([F.asked]); t.say(start);
    for (let i = 0; i < 100; i++) { t.me.z -= 0.06; t.me.angle = Math.PI; t.run(50); }
    const at = t.fx.own.mock.calls.at(-1)![0] as { x: number; z: number; lit: boolean };
    const d = Math.hypot(at.x - t.me.x, at.z - t.me.z); expect(d).toBeGreaterThan(HOMEWARD.gapM - 0.5); expect(d).toBeLessThan(HOMEWARD.gapM + 1.5);
    expect(t.sounds.filter((s) => s === 'step_stone').length).toBeGreaterThan(3);
    // far past the time: it still burns, because nobody said otherwise
    t.run(HOMEWARD.beatMs * 3); expect((t.fx.own.mock.calls.at(-1)![0] as { lit: boolean }).lit).toBe(true);
    t.me.angle = 0; t.run(100); expect(useHomewardStore.getState().looking).toBe(true); expect(useHomewardStore.getState().walking).toBe(true);
    t.say({ ...start, why: 'clock', lit: false }); t.run(50); expect((t.fx.own.mock.calls.at(-1)![0] as { lit: boolean }).lit).toBe(false); expect(useHomewardStore.getState().looking).toBe(false);
  });

  it('keeps the pace of the one the server walks, at sixty frames a second: whoever runs leaves it behind on the screen too', () => {
    const t = world([F.asked]); t.say(start); t.me.angle = Math.PI;
    const server = homewardAt(start.x, start.z); let ms = 0;
    for (let i = 1; i <= 240; i++) {
      t.me.z -= (4.2 * 1000) / 60 / 1000;
      t.v.frame(1000 + (i * 1000) / 60, 1000 / 60);
      if (i % 3 === 0) { ms += 50; homewardStep(server, t.me, 50, false); }
    }
    expect(ms).toBe(4000);
    const at = t.fx.own.mock.calls.at(-1)![0] as { x: number; z: number };
    expect(Math.hypot(server.x - t.me.x, server.z - t.me.z)).toBeGreaterThan(HOMEWARD.gapM + 3);
    expect(Math.hypot(at.x - server.x, at.z - server.z)).toBeLessThan(0.3);
  });

  it('goes to its cord, and the scene comes once; whoever has walked her home sees her there every night', () => {
    const t = world([F.asked]); t.say(start); t.say({ event: 'home', light: 'linnet', door: 'thatch', front: true, first: true });
    t.run(HOME_VIEW.hangMs - 100); expect(t.allIn).not.toHaveBeenCalled();
    const door = homeDoor('thatch')!; const at = t.fx.own.mock.calls.at(-1)![0] as { x: number; z: number }; expect(Math.hypot(at.x - door.x, at.z - door.z)).toBeLessThan(1);
    t.run(800); expect(t.allIn).toHaveBeenCalledTimes(1); expect(useHomewardStore.getState().card).toBeNull();
    t.v.sync(new Set([F.asked, F.walked])); t.run(100); expect(t.fx.hung).toHaveBeenLastCalledWith(['thatch'], true); expect(t.fx.hook).toHaveBeenLastCalledWith(null);
    const later = world([F.asked, F.walked]); later.say({ event: 'hook', waiting: true }); later.run(50); expect(later.fx.hung).toHaveBeenLastCalledWith(['thatch'], true); expect(later.fx.hook).toHaveBeenLastCalledWith(true);
    later.say(start); later.say({ event: 'home', light: 'ina', door: 'shop', front: false, first: false }); later.run(3000); expect(later.allIn).not.toHaveBeenCalled(); expect(later.fx.hung).toHaveBeenLastCalledWith(['thatch', 'shop'], true);
    expect(useHomewardStore.getState().card).toMatchObject({ light: 'ina' });
    later.day(); later.run(50); expect(later.fx.hung).toHaveBeenLastCalledWith(['thatch', 'shop'], false);
  });

  it('draws the lanterns behind other people, and lets go of them', () => {
    const t = world([]); t.people.set('b', { x: 5, z: 5, angle: 0 });
    t.say({ event: 'seen', by: 'b', state: 'lit' }); t.run(50); expect(t.fx.other).toHaveBeenLastCalledWith(0, expect.objectContaining({ lit: true }));
    t.say({ event: 'seen', by: 'b', state: 'dark' }); t.run(50); expect(t.fx.other).toHaveBeenLastCalledWith(0, expect.objectContaining({ lit: false }));
    t.fx.other.mockClear(); t.say({ event: 'seen', by: 'b', state: 'off' }); expect(t.fx.other).toHaveBeenCalledWith(0, null);
  });
});

describe('on the screen', () => {
  it('tells what is heard, names what was heard before, and never a door', () => {
    render(<HomewardHud />);
    act(() => useHomewardStore.setState({ walking: true, lit: false, now: 'step', heard: ['bowl', 'step'] }));
    const text = document.body.textContent!; expect(text).toContain(homeSign('step')!.heard); expect(text).toContain(homeSign('bowl')!.name); expect(text).not.toContain(homeSign('bowl')!.heard);
    for (const d of HOME_DOORS) expect(text).not.toContain(d.name);
    act(() => useHomewardStore.setState({ lit: true, now: null, looking: true })); expect(screen.getByRole('status').textContent).toBe("Don't look round.");
    expect(candleWord({ lit: false, looking: false, wrong: true, behind: false, help: null, partner: '' })).toContain('This is the wrong house');
  });

  it('lets an Ewamon make light, by button and by key, only in the dark and only if it can', () => {
    const light = vi.fn(); setHomewardActions({ light, leave: vi.fn(), close: vi.fn() }); render(<HomewardHud />);
    act(() => useHomewardStore.setState({ walking: true, lit: true, help: 'light', partner: 'Coal' })); fireEvent.keyDown(window, { code: 'KeyQ' }); expect(light).not.toHaveBeenCalled();
    act(() => useHomewardStore.setState({ lit: false })); fireEvent.keyDown(window, { code: 'KeyQ' }); fireEvent.click(screen.getByText(/Coal, a light/)); expect(light).toHaveBeenCalledTimes(2);
    act(() => useHomewardStore.setState({ help: null })); expect(screen.queryByText(/a light/)).toBeNull();
  });

  it('reads a cord, and says who is home', () => {
    render(<HomewardHud />);
    act(() => useHomewardStore.setState({ card: { type: 'homeward', event: 'cord', door: 'thatch', names: ['Ringer'], walks: 1 } })); expect(document.body.textContent).toContain('LINNET'); expect(screen.getByText('Ringer')).toBeTruthy();
    act(() => useHomewardStore.setState({ card: { type: 'homeward', event: 'home', light: 'somebody', door: 'medium', front: true, first: false } })); expect(document.body.textContent).toContain(HOME_LIGHTS.at(-1)!.bye);
  });
});

describe('the words round it', () => {
  it('come from the people of the town, also in its bad week', () => {
    const maker = zone('vesperveil').npcs.find((n) => n.id === 'vesperveil.lantern_maker')!;
    expect(npcDialogue('vesperveil', maker, new Set(['badge:fault'])).lines[0]).toContain('leaves its hook by itself');
    expect(npcDialogue('vesperveil', maker, new Set(['badge:fault', F.asked])).lines).toEqual(maker.lines);
  });

  it('are said once when something cannot be done', () => {
    const n = useNotificationsStore.getState().toasts.length;
    for (const detail of HOMEWARD_REFUSALS) routeServerMessage({ type: 'error', code: 'notAllowed', detail }, { selfId: 'me', handover: () => {} } as never);
    expect(useNotificationsStore.getState().toasts).toHaveLength(n);
  });
});
