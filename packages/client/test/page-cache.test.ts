// @vitest-environment jsdom
/**
 * A page left through a link stays frozen in the browser's back/forward cache with its GPU device: the world goes when the
 * page is put away (`pagehide` persisted), and a page brought back starts over. A reload is not kept and disposes nothing.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type * as WorldHost from '../src/scene/worldHost';
import type { PageLike, WorldInstance } from '../src/scene/worldHost';

type Handler = (e: { readonly persisted: boolean }) => void;

function fakePage(): { win: PageLike; reload: ReturnType<typeof vi.fn>; fire(type: string, persisted: boolean): void; count(): number } {
  const on: { type: string; cb: Handler }[] = [];
  const reload = vi.fn();
  return {
    win: { addEventListener: (type, cb) => { on.push({ type, cb }); }, location: { reload } },
    reload,
    fire: (type, persisted) => { for (const h of on) if (h.type === type) h.cb({ persisted }); },
    count: () => on.length,
  };
}

const fakeWorld = () => ({ start: vi.fn(), stop: vi.fn(), dispose: vi.fn() }) satisfies WorldInstance;
const flush = (): Promise<void> => new Promise((r) => setTimeout(r, 0));

describe('the world and the back/forward cache', () => {
  let host: typeof WorldHost;
  const canvas = {} as HTMLCanvasElement;
  beforeEach(async () => {
    vi.resetModules();
    host = await import('../src/scene/worldHost');
    host.setWorldCapabilityOverride(true);
  });
  afterEach(() => host.setWorldCapabilityOverride(null));

  it('disposes the world of a page the browser keeps, and reloads when it comes back', async () => {
    const page = fakePage();
    const w = fakeWorld();
    host.watchPageCache(page.win);
    host.setWorldFactory(() => w);
    host.acquireWorld(canvas);
    await flush();
    expect(host.currentWorld()).toBe(w);
    page.fire('pagehide', true);
    expect(w.stop).toHaveBeenCalledTimes(1);
    expect(w.dispose).toHaveBeenCalledTimes(1);
    expect(host.currentWorld()).toBeNull();
    expect(page.reload).not.toHaveBeenCalled();
    page.fire('pageshow', true);
    expect(page.reload).toHaveBeenCalledTimes(1);
  });

  it('disposes a world that was still booting once it arrives', async () => {
    const page = fakePage();
    const w = fakeWorld();
    let arrive!: (x: WorldInstance) => void;
    host.watchPageCache(page.win);
    host.setWorldFactory(() => new Promise<WorldInstance>((r) => { arrive = r; }));
    host.acquireWorld(canvas);
    page.fire('pagehide', true);
    arrive(w);
    await flush();
    expect(w.dispose).toHaveBeenCalledTimes(1);
    expect(w.start).not.toHaveBeenCalled();
    expect(host.currentWorld()).toBeNull();
  });

  it('leaves a reload, a closed tab and a page without a world alone, and subscribes once', async () => {
    const page = fakePage();
    host.watchPageCache(page.win);
    host.watchPageCache(page.win);
    expect(page.count()).toBe(2);
    page.fire('pageshow', false);                       // the first show of every page
    page.fire('pagehide', true);
    page.fire('pageshow', true);                        // the login page: nothing to give back, nothing to reload
    const w = fakeWorld();
    host.setWorldFactory(() => w);
    host.acquireWorld(canvas);
    await flush();
    page.fire('pagehide', false);
    expect(w.dispose).not.toHaveBeenCalled();
    expect(page.reload).not.toHaveBeenCalled();
  });
});
