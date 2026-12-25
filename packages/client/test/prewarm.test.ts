// @vitest-environment jsdom
// The world warmed behind the sign-up form (scene/worldHost.ts prewarmWorld): one world, drawn into one canvas, taken over by the page or let go.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { showWorldCanvases, worldCanvases } from '../src/scene/worldCanvas';
import { acquireWorld, currentWorld, endPrewarm, prewarmWorld, releaseWorld, setWorldCapabilityOverride, setWorldFactory, worldHint } from '../src/scene/worldHost';
import type { WorldInstance } from '../src/scene/worldHost';

type Made = WorldInstance & { start: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn>; dispose: ReturnType<typeof vi.fn>; readonly canvas: HTMLCanvasElement };
const made: Made[] = [];
let hold: Promise<void> = Promise.resolve();
/** the hook every world takes when it is made and clears when it goes, as World3D does with the battle's buttons */
let hook: Made | null = null;
const settle = async (): Promise<void> => { for (let i = 0; i < 6; i++) await Promise.resolve(); };
/** what GameCanvas does when it mounts */
const mount = (): void => { const host = document.body.appendChild(document.createElement('div')); acquireWorld(showWorldCanvases(host).world); };

beforeEach(() => {
  vi.useFakeTimers();
  made.length = 0;
  hold = Promise.resolve();
  setWorldCapabilityOverride(true);
  setWorldFactory(async (canvas, born) => {
    let gone = false;
    const w: Made = { canvas, start: vi.fn(), stop: vi.fn(), dispose: vi.fn(() => { if (!gone) hook = null; gone = true; }) };
    made.push(w);
    hook = w;
    born(w);
    await hold;
    return w;
  });
});
afterEach(() => {
  releaseWorld();
  endPrewarm();
  vi.runAllTimers();
  vi.useRealTimers();
  setWorldFactory(null);
  setWorldCapabilityOverride(null);
  document.body.replaceChildren();
});

describe('a world warmed behind the form', () => {
  it('starts once, draws nothing until the page takes it, and keeps its canvas', async () => {
    prewarmWorld({ opening: true });
    await settle();
    expect(made).toHaveLength(1);
    expect(worldHint()).toEqual({ opening: true });
    expect(made[0]!.start).not.toHaveBeenCalled();
    expect(made[0]!.canvas.isConnected).toBe(true);
    endPrewarm();
    mount();
    vi.runAllTimers();
    expect(made).toHaveLength(1);
    expect(made[0]!.start).toHaveBeenCalledTimes(1);
    expect(made[0]!.dispose).not.toHaveBeenCalled();
    expect(worldHint()).toBeNull();
    expect(document.querySelectorAll('canvas')).toHaveLength(2);
  });

  it('a page that comes while it still starts gets the same world', async () => {
    let go = (): void => undefined;
    hold = new Promise<void>((r) => { go = r; });
    prewarmWorld({ opening: true });
    mount();
    go();
    await settle();
    expect(made).toHaveLength(1);
    expect(made[0]!.start).toHaveBeenCalledTimes(1);
  });

  it('goes when its form is left, started or not, and the next world has a canvas of its own', async () => {
    prewarmWorld({ opening: false });
    await settle();
    endPrewarm();
    vi.advanceTimersByTime(4000);
    expect(made[0]!.dispose).not.toHaveBeenCalled();
    vi.advanceTimersByTime(2000);
    expect(made[0]!.dispose).toHaveBeenCalledTimes(1);
    expect(currentWorld()).toBeNull();
    let go = (): void => undefined;
    hold = new Promise<void>((r) => { go = r; });
    prewarmWorld({ opening: false });
    endPrewarm();
    vi.advanceTimersByTime(6000);
    expect(made[1]!.dispose).toHaveBeenCalledTimes(1);   // still starting: it goes now, not when it is done
    go();
    await settle();
    mount();
    await settle();
    expect(made).toHaveLength(3);
    expect(made[2]!.canvas).not.toBe(made[0]!.canvas);
    expect(made[2]!.canvas).toBe(worldCanvases().world);
  });

  it('from log in to sign up it stays', async () => {
    prewarmWorld({ opening: false });
    await settle();
    endPrewarm();
    prewarmWorld({ opening: true });
    vi.runAllTimers();
    expect(made).toHaveLength(1);
    expect(made[0]!.dispose).not.toHaveBeenCalled();
  });

  it('given up while it starts and done late, it takes nothing from the world that came after', async () => {
    let go = (): void => undefined;
    hold = new Promise<void>((r) => { go = r; });
    prewarmWorld({ opening: true });
    endPrewarm();                          // to "Forgot your password?"
    vi.advanceTimersByTime(6000);
    hold = Promise.resolve();
    prewarmWorld({ opening: false });      // and back: another one warms
    expect(made).toHaveLength(2);
    mount();
    await settle();
    expect(currentWorld()).toBe(made[1]);
    go();
    await settle();
    expect(made[0]!.start).not.toHaveBeenCalled();
    expect(currentWorld()).toBe(made[1]);
    expect(hook).toBe(made[1]);
    expect(made[1]!.dispose).not.toHaveBeenCalled();
  });
});
