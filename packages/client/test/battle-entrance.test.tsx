// @vitest-environment jsdom
/**
 * A battle opens on creatures, not on an empty ring: the timeline waits at an entrance until the battler can be drawn (and not for ever),
 * and what the battle says beside it (toasts) stays off the command deck.
 */
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { NotificationHost } from '../src/app/NotificationHost';
import { ENTRANCE_WAIT_MS, TimelinePlayer } from '../src/battle/TimelinePlayer';
import type { TimelineTargets } from '../src/battle/TimelinePlayer';
import type { Keyframe, Timeline } from '../src/battle/timeline';
import { useNotificationsStore } from '../src/state/notifications';
import { useUiStore } from '../src/state/ui';

const A = { side: 0, slot: 0 } as const;
const B = { side: 1, slot: 0 } as const;
const STEP = 1000 / 60;

function setup(arrived?: (side: 0 | 1) => boolean) {
  const calls: string[] = [];
  const noop = (): undefined => undefined;
  const targets: TimelineTargets = {
    setPose: (r, pose) => calls.push(`${pose} ${r.side}`), hurt: noop, vfx: noop, setWeather: noop, cue: noop, shake: noop, setTimeScale: noop,
    hitstopEnabled: () => false, slowmoEnabled: () => false, playSfx: noop, hp: noop, status: noop, stage: noop, form: noop, orb: noop, enter: noop,
    log: (t) => calls.push(t), inputLock: noop, commit: noop, ended: () => calls.push('ended'), sendOut: (r) => calls.push(`orb ${r.side}`),
    ...(arrived === undefined ? {} : { arrived: (r: { side: 0 | 1 }) => arrived(r.side) }),
  };
  const player = new TimelinePlayer(targets);
  const run = (ms: number): void => { for (let t = 0; t < ms; t += STEP) player.step(STEP); };
  return { calls, player, run };
}
function opening(orbs: boolean): Timeline {
  const frames: Keyframe[] = [
    { at: 0, k: 'log', text: 'Go!', tone: 'neutral' } as Keyframe,
    ...(orbs ? [{ at: 50, k: 'sendOut', who: B, pos: 0, ms: 300 } as Keyframe] : []),
    { at: 100, k: 'pose', who: A, pose: 'enter' } as Keyframe,
    { at: 400, k: 'pose', who: B, pose: 'enter' } as Keyframe,
    { at: 900, k: 'end' } as Keyframe,
  ];
  return { frames, durationMs: 900 } as Timeline;
}

describe('the first entrance of a battle', () => {
  it('waits for the creature it brings in, then plays on; the end (which opens the menu) comes after both stand there', () => {
    const here = { 0: false, 1: false };
    const f = setup((side) => here[side]);
    f.player.play(opening(false));
    f.run(1500);
    expect(f.calls).toEqual(['Go!']);
    here[0] = true;
    f.run(1000);
    expect(f.calls).toEqual(['Go!', 'enter 0']);
    expect(f.player.isPlaying).toBe(true);
    here[1] = true;
    f.run(1000);
    expect(f.calls).toEqual(['Go!', 'enter 0', 'enter 1', 'ended']);
  });

  it('an orb is not thrown for a creature that is not there yet; the viewer’s seat decides which one that is', () => {
    const here = { 0: true, 1: false };
    const f = setup((side) => here[side]);
    f.player.play(opening(true), 0);
    f.run(1000);
    expect(f.calls).toEqual(['Go!']);
    const g = setup((side) => here[side]);
    g.player.play(opening(true), 1);
    g.run(80);
    expect(g.calls).toEqual(['Go!', 'orb 0']);
  });

  it('a creature that never loads holds the battle for a while, not for ever, and a battle without a stage not at all', () => {
    const f = setup(() => false);
    f.player.play(opening(false));
    f.run(ENTRANCE_WAIT_MS - 200);
    expect(f.calls).not.toContain('ended');
    f.run(1500);
    expect(f.calls).toContain('ended');
    const g = setup();
    g.player.play(opening(true));
    g.run(950);
    expect(g.calls).toContain('ended');
  });
});

describe('toasts in a battle', () => {
  afterEach(() => { cleanup(); act(() => { useUiStore.setState({ battle: null }); useNotificationsStore.setState({ toasts: [] }); }); });
  it('stand above the command deck while one is on, in their corner otherwise', () => {
    render(<NotificationHost />);
    const host = screen.getByTestId('notificationhost');
    expect(host.dataset.battle).toBeUndefined();
    act(() => useUiStore.setState({ battle: { battleId: 'b' } as never }));
    expect(host.dataset.battle).toBe('true');
    act(() => useUiStore.setState({ battle: null }));
    expect(host.dataset.battle).toBeUndefined();
  });
});
