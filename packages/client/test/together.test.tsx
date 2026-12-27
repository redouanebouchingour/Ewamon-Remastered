// @vitest-environment jsdom
/** Playing together in the client (.design/together.md): the guild's ground follows what the room says, a wave is one press, a call one more. */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GUILD_GROUND, GUILD_WORK, guildStageText } from '@ewa/content';
import { installMessageRouter } from '../src/net/messageRouter';
import { __setWorldSessionForTests } from '../src/net/WorldSession';
import type { WorldSession } from '../src/net/WorldSession';
import { GUILD_TARGET, GuildViews } from '../src/scene/GuildViews';
import { InteractionTargets } from '../src/scene/interaction';
import { useNotificationsStore } from '../src/state/notifications';
import { ANSWER_MS, heardTogether, useTogether } from '../src/state/together';
import { useUiStore } from '../src/state/ui';
import { TogetherPrompt } from '../src/world/TogetherPrompt';

const send = vi.fn();
const WORK = { type: 'guildWork', week: 2920, work: 'well', points: 84, stage: 2, built: ['well'], up: false } as const;
beforeEach(() => {
  vi.useFakeTimers();
  send.mockClear();
  __setWorldSessionForTests({ send } as unknown as WorldSession);
  useTogether.setState({ work: null, waver: null, call: null });
  useUiStore.getState().reset();
  useNotificationsStore.getState().clear();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  __setWorldSessionForTests(null);
});

describe("the guild's ground", () => {
  it('is what the room says, and ends with the room: the next one tells a member again', () => {
    let room: (r: object | null) => void = () => undefined;
    const none = (): (() => void) => () => undefined;
    const off = installMessageRouter({ room: null, onMessage: none, onRoom: (cb: typeof room) => { room = cb; return () => undefined; }, onArena: none, onState: none } as unknown as WorldSession);
    const [first, second] = [{}, {}];
    room(first);
    heardTogether(WORK);
    // the same room again (a connection back, another floor) changes nothing
    room(first);
    expect(useTogether.getState().work).not.toBeNull();
    room(second);
    expect(useTogether.getState().work).toBeNull();
    off();
  });

  it('goes when the player leaves the guild, with the call that hung there', () => {
    heardTogether(WORK);
    heardTogether({ type: 'guildCall', fromId: 'p2', from: 'misty', zoneId: 'mire_route', raid: null, until: Date.now() + 60_000 });
    heardTogether({ type: 'guildLeft' });
    expect(useTogether.getState()).toMatchObject({ work: null, call: null });
  });

  it('stands in Mirevale for a member, grows with the messages, and is nobody else\'s', () => {
    const shown: unknown[] = [];
    const glow: unknown[] = [];
    const fx: string[] = [];
    const targets = new InteractionTargets(() => undefined);
    const v = new GuildViews({ targets, interactKey: () => 'E', ground: () => ({ set: (g) => void shown.push(g) }), height: () => 0, fx: (k) => void fx.push(k), glow: (at) => void glow.push(at), sitting: () => false });
    v.onZone('mirevale');
    expect(shown.at(-1)).toBeNull();
    expect(targets.dynamicEntry(GUILD_TARGET)).toBeUndefined();
    heardTogether(WORK);
    expect(shown.at(-1)).toEqual({ built: ['well'], work: 'well', stage: 2 });
    expect(targets.dynamicEntry(GUILD_TARGET)).toBeDefined();
    v.frame(1000, GUILD_GROUND.x + 5, GUILD_GROUND.z);
    expect([fx.length, glow.length]).toEqual([1, 1]);
    v.frame(1200, GUILD_GROUND.x + 100, GUILD_GROUND.z);
    expect(glow.at(-1)).toBeNull();
    v.onZone('mire_route');
    expect(shown.at(-1)).toBeNull();
    expect(targets.dynamicEntry(GUILD_TARGET)).toBeUndefined();
    v.dispose();
  });

  it('a stage is said once, in words about the work', () => {
    heardTogether(WORK);
    expect(useNotificationsStore.getState().toasts).toEqual([]);
    heardTogether({ ...WORK, up: true });
    expect(useNotificationsStore.getState().toasts.map((t) => t.text)).toEqual([guildStageText(WORK.stage, GUILD_WORK[WORK.work])]);
  });
});

describe('the prompt', () => {
  it('somebody waves: one press answers, and it leaves by itself', () => {
    render(<TogetherPrompt />);
    act(() => heardTogether({ type: 'waved', fromId: 'p2', from: 'misty', back: false, gift: null }));
    expect(screen.getByTestId('wave-prompt').textContent).toContain('misty waves at you.');
    fireEvent.click(screen.getByRole('button', { name: /Wave back/ }));
    expect(send).toHaveBeenCalledWith('interact', { targetId: 'p2', kind: 'wave' });
    expect(screen.queryByTestId('wave-prompt')).toBeNull();
    act(() => heardTogether({ type: 'waved', fromId: 'p3', from: 'brock', back: false, gift: null }));
    act(() => void vi.advanceTimersByTime(ANSWER_MS + 1000));
    expect(screen.queryByTestId('wave-prompt')).toBeNull();
  });

  it('a call says where and what for; never over a battle', () => {
    render(<TogetherPrompt />);
    act(() => heardTogether({ type: 'guildCall', fromId: 'p2', from: 'misty', zoneId: 'mire_route', raid: 'thornback', until: Date.now() + 300_000 }));
    expect(screen.getByTestId('call-prompt').textContent).toContain('misty calls the guild to Mire Route: Thornback is up.');
    fireEvent.click(screen.getByRole('button', { name: 'Go there' }));
    expect(send).toHaveBeenCalledWith('fastTravel', { zoneId: 'mire_route', beside: 'p2' });
    expect(screen.queryByTestId('call-prompt')).toBeNull();
  });
});
