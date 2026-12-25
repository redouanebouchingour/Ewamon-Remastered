// @vitest-environment jsdom
/** The ring anvil, the client side (SPEC §3.31): the two readings of a ring agree, the hammer keeps up with the server, and the screen offers what the server will take. */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RING_FLAGS, RING_FORGE, RING_METALS, RING_TEMPERS, newRing, ringCode, ringLook, ringStep, zone } from '@ewa/content';
import type { RingAct, RingWork } from '@ewa/content';
import type { RingForgeEvent } from '@ewa/protocol';
import { RING_METAL, readRingCode } from '@ewa/render';
import type { PlayOpts } from '../src/audio/playOpts';
import { ANVIL_ID, RingForgeViews } from '../src/scene/RingForgeViews';
import type { RingForgeDeps } from '../src/scene/RingForgeViews';
import { InteractionTargets } from '../src/scene/interaction';
import { NO_RING, setRingForgeActions, useRingForgeStore } from '../src/state/ringForge';
import { useSessionStore } from '../src/state/session';
import { RingForgeHud, breathsLine, ironWord } from '../src/world/RingForgeHud';

describe('a ring as a word', () => {
  it('means the same to content and to the renderer', () => {
    for (const m of RING_METALS) expect(RING_METAL[m.code]).toBeDefined();
    for (const t of RING_TEMPERS) { const c = ringCode({ metal: 'b', marks: [3, 2, 1, 0, 3] }, t); expect(readRingCode(c)).toEqual(ringLook(c)); expect(ringLook(c)!.temper).toBe(t); }
    for (const bad of ['', 'c33333', 'c33333j', 'c333334z', 'q333331']) { expect(ringLook(bad)).toBeNull(); expect(readRingCode(bad)).toBeNull(); }
  });
});

function world(flags: readonly string[], team = { standing: true, free: true }) {
  const sent: unknown[] = []; const swings: number[] = []; const irons: unknown[] = []; const lens: number[] = []; const lead = vi.fn(); const firstRing = vi.fn();
  const v = { x: 0, y: 0, z: 0 };
  const fx = { set: vi.fn(), fire: vi.fn(), iron: (l: unknown, h?: number) => { irons.push(l === null ? null : [(l as RingWork).marks.join(','), h]); }, turnTo: vi.fn(), blow: vi.fn(), breathe: vi.fn(), rail: vi.fn(), hammer: vi.fn(), ironAt: () => v, coalsAt: () => v };
  const feet = { x: 3, z: 48.4 }; const sounds: [string, PlayOpts][] = [];
  const d = {
    targets: new InteractionTargets(), interactKey: () => 'E', send: (m: unknown) => { sent.push(m); }, height: () => 0, fx: () => fx, field: vi.fn(), spark: vi.fn(), sound: (id: string, _at: unknown, how?: number | PlayOpts) => { sounds.push([id, typeof how === 'object' ? how : {}]); },
    swing: (t: number) => { swings.push(t); }, wrist: () => true, steer: (_x: number, z: number) => { feet.z += z * 0.2; }, feet: () => feet, lead, standing: () => team.standing, free: () => team.free, leadReach: () => 0.4, leadBreath: vi.fn(),
    lens: (k: number) => { lens.push(k); }, still: () => false, worn: () => '', toast: vi.fn(), firstRing,
  } as unknown as RingForgeDeps;
  const views = new RingForgeViews(d, () => 'Fire');
  views.onZone(zone('cinderhold')); views.sync(new Set(flags));
  let now = 0; const run = (ms: number): void => { for (let t = 0; t < ms; t += 25) { now += 25; views.frame(now, 25); } };
  // the server: the same rules, answering at once
  let w: RingWork | null = null;
  const say = (act: 'start' | RingAct['act'], place: number | null): void => views.onMessage({ type: 'ringForge', event: 'work', act, place, species: 'coalette', ...w!, marks: [...w!.marks] } as RingForgeEvent);
  const serve = (order: string | null): void => { w = newRing(order, 'c'); say('start', null); };
  const doIt = (a: RingAct): void => { w = ringStep(w!, a)!; say(a.act, a.act === 'strike' ? a.place : null); };
  return { views, sent, sounds, swings, irons, fx, lead, firstRing, lens, run, serve, doIt };
}

describe('the work', () => {
  afterEach(() => { setRingForgeActions(null); useRingForgeStore.setState(NO_RING, true); });

  it('starts on the ring that lies there, with the lead behind the bellows, and lets go of everything at the end', () => {
    const t = world([RING_FLAGS.tongs]);
    t.views.activate({ id: ANVIL_ID } as never);
    expect(t.sent).toContainEqual({ action: 'start', order: 'old', metal: 'i' });
    expect(t.lead).toHaveBeenLastCalledWith(expect.objectContaining({ y: expect.any(Number) }));
    expect(t.views.walking).toBe(true);
    t.run(1700);
    expect(t.views.walking).toBe(false);
    expect(t.views.facing).toBe(RING_FORGE.stand.angle);
    useRingForgeStore.getState();
    t.views.onMessage({ type: 'ringForge', event: 'end', why: 'left' });
    expect(t.lead).toHaveBeenLastCalledWith(null);
    expect(t.views.open).toBe(false);
    t.run(1000);
    expect(t.lens.at(-1)).toBe(0);
  });

  it('shows every blow the server took, in order, however fast they came: two taps in the middle, one at the crown', () => {
    const t = world([RING_FLAGS.tongs, RING_FLAGS.old]);
    t.views.activate({ id: ANVIL_ID } as never); t.run(1700);
    t.serve(null);
    for (const a of [{ act: 'breathe' }, { act: 'breathe' }, { act: 'breathe' }, { act: 'strike', place: 0 }, { act: 'strike', place: 1 }, { act: 'water' }] as RingAct[]) t.doIt(a);
    expect(useRingForgeStore.getState().work).toMatchObject({ heat: 0, flare: 0 });
    t.run(9000);
    expect(t.fx.breathe).toHaveBeenCalledTimes(3);
    expect(t.fx.blow).toHaveBeenCalledTimes(3);
    expect(t.irons.at(-1)).toEqual(['3,3,,,', 0]);
  });

  it('sounds like what it does: every breath brighter than the last, hot iron dull and short, cold iron open', () => {
    const t = world([RING_FLAGS.tongs, RING_FLAGS.old]);
    t.views.activate({ id: ANVIL_ID } as never); t.run(1700);
    t.serve(null);
    for (const a of [{ act: 'strike', place: 0 }, { act: 'breathe' }, { act: 'breathe' }, { act: 'breathe' }, { act: 'strike', place: 1 }, { act: 'water' }] as RingAct[]) t.doIt(a);
    t.run(9000);
    expect(t.sounds.map((s) => s[0])).toEqual(['hall_anvil', 'anvil_strike', 'hall_forge', 'hall_forge', 'hall_forge', 'hall_anvil', 'hall_anvil', 'hall_quench']);
    const breaths = t.sounds.filter((s) => s[0] === 'hall_forge').map((s) => s[1]);
    for (const k of ['rate', 'gainDb'] as const) expect(breaths[0]![k]!).toBeLessThan(breaths[2]![k]!);
    const [cold, hot] = t.sounds.filter((s) => s[0] === 'hall_anvil').map((s) => s[1]);
    expect([cold!.lowpassHz, cold!.lengthS]).toEqual([undefined, undefined]);
    expect(hot!.lowpassHz).toBeLessThan(2000); expect(hot!.lengthS).toBeLessThan(0.7);
    // blows come faster than the ring of one dies: each takes over from the last
    for (const [id, o] of t.sounds) if (id === 'hall_anvil' || id === 'hall_forge') expect(o.cut).toBe(true);
  });

  it('waits with "done" until the last blow has landed, and with Karn until the player steps back', () => {
    const t = world([RING_FLAGS.tongs, RING_FLAGS.old]);
    t.views.activate({ id: ANVIL_ID } as never); t.run(1700);
    t.serve(null); for (const place of [0, 1, 2, 3, 4]) t.doIt({ act: 'strike', place });
    t.views.onMessage({ type: 'ringForge', event: 'made', order: null, code: 'c000001', breaths: 0, par: null, first: true });
    t.run(200); expect(useRingForgeStore.getState().view).toBe('work');
    t.run(9000); expect(useRingForgeStore.getState().view).toBe('made');
    expect(t.firstRing).not.toHaveBeenCalled();
    t.views.onMessage({ type: 'ringForge', event: 'end', why: 'left' });
    expect(t.firstRing).toHaveBeenCalledTimes(1);
  });
});

describe('away from it before the work is done', () => {
  afterEach(() => { setRingForgeActions(null); useRingForgeStore.setState(NO_RING, true); });
  const atWork = (team?: { standing: boolean; free: boolean }) => { const t = world([RING_FLAGS.tongs, RING_FLAGS.old], team); t.views.activate({ id: ANVIL_ID } as never); t.run(1700); expect(t.lens.at(-1)).toBe(1); return t; };

  it('another zone gets the lens and the lead back at once, and its room is told nothing about an anvil', () => {
    const t = atWork(); const n = t.sent.length;
    t.views.onZone(zone('stormrook')); t.run(1000);
    expect(t.lens.at(-1)).toBe(0); expect(t.lead).toHaveBeenLastCalledWith(null); expect(t.views.open).toBe(false); expect(t.sent).toHaveLength(n);
  });

  it('a battle gets the lens back at once and keeps it, whatever was open', () => {
    const t = atWork(); t.views.leave();
    expect(t.lens.at(-1)).toBe(0); expect(t.views.open).toBe(false); expect(t.sent).toContainEqual({ action: 'leave' });
    const n = t.lens.length; t.run(2000); expect(t.lens.slice(n).every((k) => k === 0)).toBe(true);
  });

  it('a battle over the finished ring puts Karn off, and does not lose him', () => {
    const team = { standing: true, free: true }; const t = atWork(team);
    t.serve(null); t.views.onMessage({ type: 'ringForge', event: 'made', order: null, code: 'c000001', breaths: 0, par: null, first: true });
    t.run(1500); expect(useRingForgeStore.getState().view).toBe('made');
    team.free = false; t.views.leave(); t.run(3000); expect(t.firstRing).not.toHaveBeenCalled();
    team.free = true; t.run(100); expect(t.firstRing).toHaveBeenCalledTimes(1);
  });

  it('does not open for a team that is worn out: the room says why, for the old ring and for one of their own', () => {
    for (const [flags, order] of [[[RING_FLAGS.tongs], 'old'], [[RING_FLAGS.tongs, RING_FLAGS.old], null]] as const) {
      const t = world(flags, { standing: false, free: true });
      t.views.activate({ id: ANVIL_ID } as never);
      expect(t.sent.at(-1)).toMatchObject({ action: 'start', order }); expect(t.views.open).toBe(false); expect(t.views.walking).toBe(false); expect(t.lead).not.toHaveBeenCalledWith(expect.objectContaining({ x: expect.any(Number) }));
    }
  });
});

describe('the screen', () => {
  const calls: unknown[][] = [];
  beforeEach(() => {
    calls.length = 0; const say = (n: string) => (...a: unknown[]) => { calls.push([n, ...a]); };
    setRingForgeActions({ start: say('start'), breathe: say('breathe'), water: say('water'), strike: say('strike'), again: say('again'), wear: say('wear'), close: say('close') });
  });
  afterEach(() => { cleanup(); setRingForgeActions(null); useRingForgeStore.setState(NO_RING, true); });

  it('says how hot the iron is, what a blow leaves, and only offers what can be done', () => {
    render(<RingForgeHud />);
    const old = newRing('old', 'i');
    act(() => useRingForgeStore.setState({ view: 'work', work: old, species: 'coalette' }));
    expect((screen.getByRole('button', { name: /water/i }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.keyDown(window, { code: 'KeyE' }); fireEvent.keyDown(window, { code: 'Digit2' });
    expect(calls).toEqual([['breathe'], ['strike', 1]]);
    const hot = [1, 2, 3].reduce<RingWork>((w) => ringStep(w, { act: 'breathe' })!, old);
    act(() => useRingForgeStore.setState({ work: hot }));
    expect(screen.getByRole('status').textContent).toContain('White for 3 more blows');
    expect((screen.getByRole('button', { name: /breath$/i }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole('button', { name: /hips/i }) as HTMLButtonElement).disabled).toBe(true);
    const bad = ringStep(old, { act: 'strike', place: 0 })!;
    act(() => useRingForgeStore.setState({ work: bad }));
    expect(screen.getByRole('status').textContent).toContain('not what they asked for');
    fireEvent.click(screen.getByRole('button', { name: 'Melt it down' }));
    expect(calls.at(-1)).toEqual(['start', 'old', 'i']);
  });

  it('has a way out while the old ring waits to be laid on, and another try', () => {
    useSessionStore.setState({ progression: { flags: [RING_FLAGS.tongs], badges: [] } as never });
    render(<RingForgeHud />); act(() => useRingForgeStore.setState({ view: 'jobs' }));
    fireEvent.click(screen.getByRole('button', { name: 'Lay it on' })); fireEvent.click(screen.getByRole('button', { name: 'Leave the anvil' }));
    expect(calls).toEqual([['start', 'old', 'i'], ['close']]);
    useSessionStore.setState({ progression: null });
  });

  it('has the right word for a breath too many', () => {
    expect(breathsLine(3, 3)).toContain('cannot be done in fewer');
    expect(breathsLine(9, 5)).toContain('It can be done in 5');
    expect(ironWord({ heat: 3, flare: 1 }).line).toContain('1 more blow,');
    expect(ironWord({ heat: 2, flare: 0 })).toEqual({ word: 'Orange', line: 'A blow takes it down to red.' });
  });
});
