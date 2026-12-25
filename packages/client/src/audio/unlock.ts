/**
 * The sound unlock: a browser only lets an AudioContext run after a user gesture, and the AudioDirector does not exist
 * before the 3D engine has booted. `installAudioUnlock` (main.tsx) catches the first gesture anywhere in the app (the
 * sign-up click), creates and resumes the context there, and keeps it for the director created later, which then starts
 * at once (`AudioDirector.armOnGesture`).
 *
 * Not every event that arrives here counts as a gesture for the browser (Escape, a touch's pointerdown), so the
 * listeners stay until the context really runs. They come back when it stops running: a phone call, an alarm or a locked
 * screen takes the sound away ('interrupted' on iOS Safari), and often only a gesture gives it back.
 *
 * The director owns a context it took and closes it when it is disposed; the next director gets a fresh one without
 * waiting for another gesture. Nothing here throws without an AudioContext.
 */
type GestureTarget = Pick<Window, 'addEventListener' | 'removeEventListener'>;

const GESTURES = ['pointerdown', 'pointerup', 'keydown'] as const;

let target: GestureTarget | null = null;
let listening = false;
let gestured = false;
let ctx: AudioContext | null = null;

/** A new AudioContext, or null when the browser has none (or refuses another one). */
export function newAudioContext(): AudioContext | null {
  try {
    return typeof AudioContext !== 'undefined' ? new AudioContext() : null;
  } catch (_e) {
    return null;
  }
}

function listen(on: boolean): void {
  if (target === null || listening === on) return;
  listening = on;
  // capture: a handler that stops propagation does not hide the gesture
  for (const g of GESTURES) {
    if (on) target.addEventListener(g, onGesture, { capture: true });
    else target.removeEventListener(g, onGesture, { capture: true });
  }
}

/** Creates the context if needed and asks it to run; the listeners go once it does. */
function open(): void {
  if (ctx === null || ctx.state === 'closed') {
    ctx = newAudioContext();
    if (ctx !== null) watch(ctx);
  }
  const c = ctx;
  if (c === null) return listen(false);
  listen(true);
  c.resume().then(
    () => {
      if (c === ctx && c.state === 'running') listen(false);
    },
    () => undefined,
  );
}

function watch(c: AudioContext): void {
  c.onstatechange = () => {
    if (c === ctx && c.state !== 'closed') listen(c.state !== 'running');
  };
}

function onGesture(): void {
  gestured = true;
  open();
}

/** Listens for the first gesture on `on` (once per app); returns the reset, which also forgets the context. */
export function installAudioUnlock(on: GestureTarget = window): () => void {
  if (target === null) {
    target = on;
    listen(true);
  }
  return () => {
    listen(false);
    target = null;
    gestured = false;
    ctx = null;
  };
}

/** Asks a context that stands still to run again: now, and at every gesture until it does. */
export function wakeAudioContext(c: AudioContext): void {
  if (c === ctx) open();
  else c.resume().catch(() => undefined);
}

/** The director is about to close this context: the next one asked for is new (closing takes a moment). */
export function releaseAudioContext(c: AudioContext): void {
  if (ctx === c) ctx = null;
}

/** The context of a gesture made earlier (a new one when that was closed); null while there has been no gesture. */
export function unlockedAudioContext(): AudioContext | null {
  if (!gestured) return null;
  if (ctx === null || ctx.state === 'closed') open();
  return ctx;
}
