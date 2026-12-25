/**
 * The seam between the DOM shell (part 1) and the 3D world (part 2, SPEC §20.4.2).
 *
 * `GameCanvas` calls `acquireWorld(canvas)` in its one effect and `releaseWorld()` in the cleanup. The world is a
 * module singleton with a refcount; `releaseWorld` schedules `dispose()` on a `setTimeout(…, 0)` that a
 * re-acquire cancels, so React 19 StrictMode's synthetic unmount/remount costs nothing and the WebGPU device is
 * created once.
 *
 * Part 2 implements World3D and registers its constructor with `setWorldFactory(createWorld3D)` (e.g. from
 * `src/scene/World3D.ts`, imported lazily by GameCanvas so /login costs no three.js). Until then the canvas stays
 * bare and the shell works without it.
 */

import { dropWorldCanvases, parkWorldCanvases } from './worldCanvas';
import { worldFailed } from './worldFailed';

/** What part 2's World3D exposes to the host. `start()` begins the rAF loop; `dispose()` tears everything down. */
export interface WorldInstance {
  start(): void;
  stop(): void;
  dispose(): void;
  /** the guide's eye (guide/state.ts `GuideEye`): a ground point through the camera */
  guideEye?(x: number, z: number): { readonly turn: number; readonly page: { readonly x: number; readonly y: number } | null } | null;
}

/** What is known of the player while the world warms: `opening`, a new account, whose first place is always the opening's. */
export interface WorldHint { readonly opening: boolean }

/** `born`: called with the world as soon as it exists, long before it has started, so that it can be let go meanwhile. */
export type WorldFactory = (canvas: HTMLCanvasElement, born: (w: WorldInstance) => void) => WorldInstance | Promise<WorldInstance>;

let factory: WorldFactory | null = null;
let world: WorldInstance | null = null;
let pending: Promise<WorldInstance> | null = null;
/** the world behind `pending`, once it exists */
let starting: WorldInstance | null = null;
let boundCanvas: HTMLCanvasElement | null = null;
let refs = 0;
let disposeTimer: ReturnType<typeof setTimeout> | null = null;
/** a world is starting or waiting for its page (`prewarmWorld`), and what for */
let warm: WorldHint | null = null;
let capabilityOverride: boolean | null = null;
let capabilityProbed: boolean | null = null;

/** Part 2 registers World3D here. */
export function setWorldFactory(f: WorldFactory | null): void {
  factory = f;
}

/**
 * The capability check that keeps the renderer out of environments that cannot host it (jsdom, old browsers).
 * `test/routes.test.tsx` forces it to false (§50.4.7: no route mounts a WebGPURenderer in jsdom).
 */
export function worldCapability(): boolean {
  if (capabilityOverride !== null) return capabilityOverride;
  if (typeof navigator === 'undefined' || typeof document === 'undefined') return false;
  if ('gpu' in navigator) return true;
  if (capabilityProbed === null) capabilityProbed = probeWebGL2();
  return capabilityProbed;
}

/**
 * Probed once and the context freed at once. The shell calls `worldCapability()` on every render, and each probe used
 * to leave a live WebGL2 context behind: past the browser's cap (16 in Chrome) it drops the oldest one, the world's,
 * which is how opening a menu lost the canvas on the WebGL2 fallback.
 */
function probeWebGL2(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (gl === null) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch (_e) {
    return false;
  }
}

export function setWorldCapabilityOverride(v: boolean | null): void {
  capabilityOverride = v;
}

let pageWatched = false;

/** The part of `window` that `watchPageCache` uses. */
export interface PageLike {
  addEventListener(type: 'pagehide' | 'pageshow', cb: (e: { readonly persisted: boolean }) => void): void;
  readonly location: { reload(): void };
}

/**
 * The browser keeps a page left through a link frozen for "back" (the back/forward cache), with its GPU device and all it
 * holds: 1.4 GB per page with a world, 0.5 without it (render IMPLEMENTATION-NOTES, "Pages the browser keeps"). So it goes when the
 * page is put away, and a page that comes back starts over. A reload or a closed tab is not kept (`persisted` false).
 */
export function watchPageCache(win: PageLike): void {
  if (pageWatched) return;
  pageWatched = true;
  let gone = false;
  win.addEventListener('pagehide', (e) => {
    if (!e.persisted || (world === null && pending === null)) return;
    gone = true;
    letGo();
  });
  win.addEventListener('pageshow', (e) => {
    if (e.persisted && gone) win.location.reload();
  });
}

/** How long a warmed world waits for the page after its form has gone. */
const WARM_GRACE_MS = 5000;

/**
 * Starts the world before there is a page for it: the renderer, its shaders and, for a new account, the first zone, while somebody
 * fills in the form. `acquireWorld` takes it over; without that `endPrewarm` lets it go. It draws nothing until then.
 */
export function prewarmWorld(hint: WorldHint): void {
  if (disposeTimer !== null && refs === 0 && warm !== null) {   // from log in to sign up: the same world
    clearTimeout(disposeTimer);
    disposeTimer = null;
  }
  if (factory === null || !worldCapability() || refs > 0 || world !== null || pending !== null) return;
  if (typeof window !== 'undefined') watchPageCache(window);
  warm = hint;
  begin(parkWorldCanvases().world);
}

/** The form is gone. When no page has taken the world by the end of the grace, it goes too. */
export function endPrewarm(): void {
  if (warm === null || refs > 0) return;
  scheduleDispose(WARM_GRACE_MS);
}

/** What the world being warmed is for; null once a page holds it. */
export function worldHint(): WorldHint | null {
  return warm;
}

/**
 * The world goes now, started or still starting. A world holds the page's hooks (the battle's buttons, emotes, the loading screen) from its
 * first moment, so the last one must be gone before the next begins: one that finished late used to take them from the world that ran.
 */
function letGo(): void {
  const w = world ?? starting;
  world = null;
  starting = null;
  pending = null;
  boundCanvas = null;
  w?.stop();
  w?.dispose();
}

function scheduleDispose(ms: number): void {
  if (disposeTimer !== null) clearTimeout(disposeTimer);
  disposeTimer = setTimeout(() => {
    disposeTimer = null;
    if (refs > 0) return;
    warm = null;
    letGo();
    dropWorldCanvases();
  }, ms);
}

export function acquireWorld(canvas: HTMLCanvasElement): void {
  if (typeof window !== 'undefined') watchPageCache(window);
  refs += 1;
  if (disposeTimer !== null) {
    clearTimeout(disposeTimer);
    disposeTimer = null;
  }
  warm = null;
  if (factory === null || !worldCapability()) return;
  if ((world !== null || pending !== null) && boundCanvas === canvas) {
    world?.start();   // warmed: it starts drawing now (a running one stays as it is)
    return;
  }
  begin(canvas);
}

function begin(canvas: HTMLCanvasElement): void {
  if (factory === null) return;
  letGo();
  boundCanvas = canvas;
  const mine = Promise.resolve(factory(canvas, (w) => { starting = w; }));
  pending = mine;
  void mine.then(
    (w) => {
      if (pending !== mine) {   // let go meanwhile
        w.dispose();
        return;
      }
      pending = null;
      starting = null;
      world = w;
      if (refs > 0) w.start();
    },
    (e: unknown) => {
      if (pending !== mine) return;
      letGo();
      if (refs > 0) worldFailed('start', e);
      else dropWorldCanvases();   // behind a form: the page tries again, on canvases of its own, and says so when it cannot
    },
  );
}

export function releaseWorld(): void {
  refs = Math.max(0, refs - 1);
  if (refs > 0) return;
  scheduleDispose(0);
}

export function currentWorld(): WorldInstance | null {
  return world;
}
