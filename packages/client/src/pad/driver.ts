/**
 * The controller, read once a frame while one is plugged in. Every press goes to the topmost thing that listens:
 *
 *   a rebind    > a dialog > the emote wheel > photo mode > a film or the fishing line > the live world > menus and battles
 *
 * In the world a button calls what its key calls (`port.ts`) and the sticks go to the movement and the camera; everywhere
 * else the pad presses the keyboard's own keys and moves the keyboard's own focus (`keys.ts`, `nav.ts`).
 *
 * Only pads with the browser's "standard" mapping are read: on any other the sticks and buttons sit in unknown places. The
 * pad in hand is the one used last. A pad that has just appeared, or a page that has just come back to the front, starts
 * from what is held at that moment, so nothing held elsewhere counts as a press.
 */
import { cutsceneOpen } from '../cutscene/state';
import { photoOpen, photoStage, usePhotoStore } from '../photo/state';
import { useEmoteWheelStore } from '../state/emotes';
import { useFishingStore } from '../state/fishing';
import { toast } from '../state/notifications';
import { useSettingsStore } from '../state/settings';
import type { InputAction } from '../state/settings';
import { useUiStore } from '../state/ui';
import { isPadKey, sendKey, tapKey } from './keys';
import { PAD_BUTTONS, padActionOf } from './layout';
import type { PadAction, PadButton } from './layout';
import { arrow, cardsScope, choose, focusFirst, focusHeld, goBack, hasTabs, isTextField, menuScope, nextPanel, nextTab, openQuestion, pressIn, pressMenu, scroller, topModal } from './nav';
import type { Scope } from './nav';
import { aimWheel, worldPort } from './port';
import { setRumblePad } from './rumble';
import { HeldArrow, LOOK_SHAPE, MOVE_SHAPE, padMove, restPadMove, setPadMove, shapeStick, stickArrow } from './sticks';
import type { Arrow, Vec2 } from './sticks';
import { padFamily, touchInHand, usePadSettings, usePadStore } from './store';
import type { PadPlace, PadState } from './store';
import { touchView } from '../touch/device';

/** What a full push of the right stick does in a second, in the CSS px a drag would give (the camera turns 0.0042 rad per px). */
export const RATE = { lookX: 690, lookY: 390, aimX: 360, aimY: 260, photoX: 520, photoY: 340, photoMove: 460, scroll: 1500 } as const;
/** A trigger counts as pressed from here. */
const TRIGGER_ON = 0.4;
/** A stick pushed this far (after its dead zone) takes over from the keyboard, or from a pad whose sticks rest. */
const STICK_WAKES = 0.3;
/** After the focus lands somewhere by itself A waits this long: a press meant for what was there before chooses nothing. */
const GUARD_MS = 300;
const LOOK_EVERY_MS = 100;
const FRAME_MAX_MS = 50;
/** The mouse has to really move to take over: a bumped desk does not. */
const MOUSE_PX = 4;

export type Place = 'capture' | 'menu' | 'wheel' | 'photo' | 'film' | 'cards' | 'world';
const ARROW_OF: Partial<Record<PadButton, Arrow>> = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' };
const ARROW_BUTTONS = Object.keys(ARROW_OF) as PadButton[];

/** Each pad's buttons as they were a frame ago; a pad without an entry is new. */
const before = new Map<number, { readonly buttons: readonly boolean[]; readonly pushed: boolean }>();
let active: number | null = null;
let live: Gamepad | null = null;
let isDown: readonly boolean[] = [];
/** what letting go of a held button does */
const letGo = new Map<PadButton, () => void>();
const held = new HeldArrow();
let stick: Arrow | null = null;
let place: Place | null = null;
let cardsOn = false;
/** the question the player put away (it stays answerable with the cards button) */
let passed: HTMLElement | null = null;
let guard = 0;
let looked = -1e9;
/** where the focus last was, and in what */
let lastBox: DOMRect | null = null;
let lastEl: HTMLElement | null = null;
let scrolling: HTMLElement | null = null;
let away = false;
let last = -1;
let raf = 0;
const left: Vec2 = { x: 0, y: 0 };
const right: Vec2 = { x: 0, y: 0 };
const scratch: Vec2 = { x: 0, y: 0 };

let capture: ((b: PadButton) => void) | null = null;
/** The next button goes to `take` alone (the settings' rebinding); returns the undo. */
export function capturePad(take: (b: PadButton) => void): () => void {
  capture = take;
  return () => {
    if (capture === take) capture = null;
  };
}

// ---- which device ------------------------------------------------------------------------------------------

function setDevice(device: PadState['device']): void {
  document.documentElement.dataset['input'] = device;
  if (usePadStore.getState().device !== device) usePadStore.setState({ device });
  if (device !== 'pad') {
    cardsOn = false;
    tell(null, false);
  }
}

function tell(at: PadPlace | null, tabs: boolean): void {
  const s = usePadStore.getState();
  if (s.place !== at || s.tabs !== tabs) usePadStore.setState({ place: at, tabs });
}

/** Lets go of everything the pad holds: another device, another pad, the page left, the pad gone. */
function release(): void {
  const all = [...letGo.values()];
  letGo.clear();
  for (const f of all) f();
  restPadMove();
  held.hold(null);
  stick = null;
  scrolling = null;
  photoStage()?.letGo();
}

const shortName = (id: string): string => id.replace(/\s*\((?:standard gamepad|vendor|xinput).*$/i, '').trim() || 'Controller';

function take(p: Gamepad): void {
  if (active !== p.index) {
    if (active !== null) release();
    active = p.index;
    usePadStore.setState({ family: padFamily(p.id), name: shortName(p.id) });
  }
  live = p;
  setDevice('pad');
}

// ---- where the presses go ----------------------------------------------------------------------------------

const wheelOpen = (): boolean => useEmoteWheelStore.getState().open;
const filming = (): boolean => cutsceneOpen() || useUiStore.getState().evolution !== null || useFishingStore.getState().phase !== 'idle';

export function placeNow(): Place {
  if (capture !== null) return 'capture';
  if (topModal() !== null) return 'menu';
  if (wheelOpen()) return 'wheel';
  if (photoOpen()) return 'photo';
  if (filming()) return 'film';
  const port = worldPort();
  if (port === null || port.blocked() || isTextField(document.activeElement)) return 'menu';
  return cardsOn ? 'cards' : 'world';
}

/** The key the player has on a shell action; the shell's own handler decides whether it may. */
export const pressAction = (a: InputAction): void => void tapKey(useSettingsStore.getState().keybinds[a][0] ?? '');

/** A key that is held as long as the button is. */
function holdKey(b: PadButton, code: string): void {
  sendKey(code);
  letGo.set(b, () => void sendKey(code, { up: true, at: document.activeElement ?? document.body }));
}

/**
 * One thing done in the live world, whoever asks: a button of the controller or one on the glass. `until` gets what letting go does.
 * While an orb is aimed the same things mean what they mean then: run throws, sneak puts it away, the field power takes another orb.
 */
export function worldAction(a: PadAction | null, until: (letGo: () => void) => void): void {
  const port = worldPort();
  if (port === null) return;
  if (port.aiming?.() === true) {
    if (a === 'run') port.throwRelease?.();
    else if (a === 'sneak') port.aimCancel?.();
    else if (a === 'fieldPower') port.aimCycle?.(1);
    else if (a === 'leadStrike') port.leadStrike?.();
    return;
  }
  switch (a) {
    case null: return;
    case 'interact': return port.interact();
    case 'jump':
      padMove.climb = true;
      until(() => { padMove.climb = false; });
      return port.jump();
    case 'run':
    case 'sneak':
      if (touchInHand() || useSettingsStore.getState().accessibility.heldKeys === 'toggle') {
        const on = !padMove[a];
        padMove.run = false;
        padMove.sneak = false;
        padMove[a] = on;
        return;
      }
      padMove[a] = true;
      until(() => { padMove[a] = false; });
      return;
    case 'bike': return port.toggleBike();
    case 'fieldPower': return port.fieldPower();
    case 'leadStrike': return port.leadStrike?.();
    case 'throwOrb':
      port.throwOrb?.();
      // the other trigger throws; letting this one go puts the orb away. A finger lets go to aim: there two buttons decide
      if (!touchInHand()) until(() => { if (port.aiming?.() === true) port.aimCancel?.(); });
      return;
    case 'zoomIn': return port.zoom(-1);
    case 'zoomOut': return port.zoom(1);
    case 'emotes':
      sendKey('KeyG');
      until(() => void sendKey('KeyG', { up: true, at: document.activeElement ?? document.body }));
      return;
    case 'cards': {
      const cards = cardsScope();
      if (cards === null) return;
      cardsOn = true;
      passed = null;
      focusFirst(cards);
      return;
    }
    case 'chat': return port.openChat();
    case 'challenge': return port.challenge();
    default: return pressAction(a);
  }
}

function inWorld(b: PadButton): void {
  if (b === 'start') return pressAction('pause');
  const port = worldPort();
  // while aiming the d-pad picks the orb too
  if (port?.aiming?.() === true && (b === 'left' || b === 'right')) return void port.aimCycle?.(b === 'left' ? -1 : 1);
  worldAction(padActionOf(usePadSettings.getState().binds, b), (f) => letGo.set(b, f));
}

function inFilm(b: PadButton): void {
  // a rebound interact button reels the line in too
  if (b === 'a' || padActionOf(usePadSettings.getState().binds, b) === 'interact') holdKey(b, 'Enter');
  else if (b === 'b' || b === 'start') holdKey(b, 'Escape');
}

function onWheel(b: PadButton): void {
  if (b === 'a') tapKey('Enter');
  else if (b === 'b' || b === 'start') tapKey('Escape');
  else if (b === 'left' || b === 'right') tapKey(ARROW_OF[b]!);
}

const photoScope = (): Scope | null => {
  const el = document.querySelector<HTMLElement>('[data-testid="photo-taken"]') ?? document.querySelector<HTMLElement>('[data-testid="photo-mode"]');
  return el === null ? null : { kind: 'photo', el };
};

function inPhoto(b: PadButton): void {
  const scope = photoScope();
  if (scope === null) return;
  const taken = usePhotoStore.getState().shot !== null;
  const root = document.querySelector('[data-testid="photo-mode"]');
  if (b === 'a' && (taken || focusHeld(scope))) choose(scope);
  else if ((b === 'a' || b === 'x') && !taken) tapKey('Space', { at: root });
  else if (b === 'y' && !taken) tapKey('KeyH', { at: root });
  else if (b === 'b' || b === 'start') tapKey('Escape');
  else if (b === 'lb' || b === 'rb') nextTab(scope, b === 'rb' ? 1 : -1);
  else if ((b === 'lt' || b === 'rt') && !taken) {
    const code = b === 'rt' ? 'KeyR' : 'KeyF';
    photoStage()?.key(code, true);
    letGo.set(b, () => photoStage()?.key(code, false));
  }
}

function putCardsAway(): void {
  cardsOn = false;
  passed = openQuestion();
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
}

function inCards(b: PadButton, now: number): void {
  const scope = cardsScope();
  if (scope === null || b === 'b' || padActionOf(usePadSettings.getState().binds, b) === 'cards') putCardsAway();
  else if (b === 'a') { if (now >= guard) choose(scope); }
  else if (b === 'lb' || b === 'rb') nextTab(scope, b === 'rb' ? 1 : -1);
  else if (b === 'start') {
    putCardsAway();
    pressAction('pause');
  }
}

function inMenu(b: PadButton, now: number): void {
  const scope = menuScope();
  const { kind } = scope;
  switch (b) {
    case 'a': {
      if (now < guard) return;
      return choose(scope);
    }
    case 'b': return goBack(scope);
    case 'lb':
    case 'rb': return nextTab(scope, b === 'rb' ? 1 : -1);
    case 'lt':
    case 'rt': if (kind === 'panel' || kind === 'topbar') nextPanel(b === 'rt' ? 1 : -1); return;
    case 'start': if (kind === 'panel' || kind === 'topbar') pressMenu(); return;
    case 'back': if (kind === 'panel' && !isTextField(document.activeElement)) pressAction('map'); return;
    case 'y':
      if (kind === 'battle') pressIn(scope, 'transform-toggle');
      else if (kind === 'talk' && scope.el.querySelector('[data-testid="mic-button"]') !== null) holdKey(b, useSettingsStore.getState().keybinds.pushToTalk[0] ?? 'Backquote');
      return;
    case 'x': if (kind === 'battle') pressIn(scope, 'giant-toggle'); return;
    case 'rs': if (kind === 'battle') holdKey(b, 'KeyG'); return;
    default: return;
  }
}

function press(b: PadButton, at: Place, now: number): void {
  if (at === 'capture') {
    const to = capture;
    capture = null;
    to?.(b);
  } else if (at === 'world') inWorld(b);
  else if (at === 'wheel') onWheel(b);
  else if (at === 'photo') inPhoto(b);
  else if (at === 'film') inFilm(b);
  else if (at === 'cards') inCards(b, now);
  else inMenu(b, now);
}

// ---- held directions and sticks ------------------------------------------------------------------------------

function step(key: Arrow, at: Place): void {
  if (at === 'film') {
    tapKey(key);
    return;
  }
  const scope = at === 'photo' ? photoScope() : at === 'cards' ? cardsScope() : menuScope();
  // X held: the party's reorder key (Alt with the arrows)
  if (scope !== null) arrow(scope, key, at === 'menu' && scope.kind === 'panel' && isDown[PAD_BUTTONS.indexOf('x')] === true);
}

function sticks(at: Place, dt: number): void {
  const { invertY, lookSpeed } = usePadSettings.getState();
  const s = dt / 1000;
  const flip = invertY ? -1 : 1;
  const port = worldPort();
  // the left stick walks in the live world, and only there
  setPadMove(at === 'world' ? left.x : 0, at === 'world' ? left.y : 0);
  if (at === 'wheel') {
    const v = Math.hypot(left.x, left.y) >= Math.hypot(right.x, right.y) ? left : right;
    if (Math.hypot(v.x, v.y) > 0.5) aimWheel(v.x, -v.y);
    return;
  }
  if (at === 'photo') {
    const stage = photoStage();
    if (stage === null || usePhotoStore.getState().shot !== null) return;
    if (right.x !== 0 || right.y !== 0) stage.orbit(right.x * RATE.photoX * lookSpeed * s, right.y * flip * RATE.photoY * lookSpeed * s);
    if (left.x !== 0) stage.pan(-left.x * RATE.photoMove * s, 0);
    if (left.y !== 0) stage.dolly(-left.y * RATE.photoMove * s);
    return;
  }
  if (right.x === 0 && right.y === 0) {
    scrolling = null;
    return;
  }
  const dx = right.x * lookSpeed * s;
  const dy = -right.y * flip * lookSpeed * s;
  if (port !== null && at === 'world') {
    if (port.aiming?.() === true) port.aimMove?.(dx * RATE.aimX, dy * RATE.aimY);
    else if (port.look?.(dx * RATE.lookX, dy * RATE.lookY) !== true) port.orbit?.(dx * RATE.lookX, dy * RATE.lookY);
    return;
  }
  if (at !== 'menu') return;
  const scope = menuScope();
  // the battle camera swings round the arena
  if (scope.kind === 'battle' && port?.battleOrbit?.() === true) {
    port.orbit?.(dx * RATE.lookX, 0);
    return;
  }
  scrolling ??= scroller(scope);
  scrolling?.scrollBy?.({ top: -right.y * RATE.scroll * s });
}

/** Ten times a second: is there something with the focus, did a question come up, what does the legend say. */
function look(now: number): void {
  const at = placeNow();
  if (at === 'world') {
    const q = openQuestion();
    if (q === null) passed = null;
    else if (q !== passed && cardsScope() !== null) {
      cardsOn = true;
      guard = now + GUARD_MS * 2;
      focusFirst({ kind: 'cards', el: q });
    }
    tell(cardsOn ? 'cards' : cardsScope() !== null ? 'waiting-card' : null, false);
    return;
  }
  if (at === 'cards') {
    const scope = cardsScope();
    if (scope === null) {
      cardsOn = false;
      return;
    }
    if (!focusHeld(scope)) {
      guard = now + GUARD_MS;
      focusFirst(scope);
    }
    tell('cards', hasTabs(scope));
    return;
  }
  if (at === 'photo') {
    const scope = photoScope();
    tell('photo', scope !== null && hasTabs(scope));
    return;
  }
  if (at !== 'menu') {
    tell(null, false);
    return;
  }
  const scope = menuScope();
  const el = document.activeElement;
  if (isTextField(el)) {
    lastBox = null;
    tell('typing', false);
    return;
  }
  // a conversation goes on with A; everywhere else something always has the focus
  if (scope.kind !== 'talk') {
    if (!focusHeld(scope)) {
      const near = lastEl === scope.el ? lastBox : null;
      if (focusFirst(scope, near)) guard = now + GUARD_MS;
    }
    if (focusHeld(scope)) {
      lastBox = document.activeElement!.getBoundingClientRect();
      lastEl = scope.el;
    }
  }
  tell(scope.kind === 'battle' ? null : scope.kind === 'modal' ? 'dialog' : scope.kind === 'talk' ? 'talk' : scope.kind === 'page' ? 'page' : 'panel', hasTabs(scope));
}

// ---- the frame ---------------------------------------------------------------------------------------------

const padsNow = (): Gamepad[] => {
  if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return [];
  return [...navigator.getGamepads()].filter((p): p is Gamepad => p !== null && p.connected);
};
const known = (p: Gamepad): boolean => p.mapping === 'standard';
const buttonsOf = (p: Gamepad): readonly boolean[] => PAD_BUTTONS.map((_, i) => p.buttons[i]?.pressed === true || (p.buttons[i]?.value ?? 0) > TRIGGER_ON);
const pushed = (p: Gamepad): boolean => {
  for (const [i, k] of [[0, MOVE_SHAPE], [2, LOOK_SHAPE]] as const) {
    shapeStick(p.axes[i] ?? 0, p.axes[i + 1] ?? 0, k, scratch);
    if (Math.hypot(scratch.x, scratch.y) > STICK_WAKES) return true;
  }
  return false;
};

/** The pad in hand is gone. */
function lose(rest: readonly Gamepad[]): void {
  release();
  active = null;
  live = null;
  const next = rest.find(known);
  usePadStore.setState({ name: next === undefined ? null : shortName(next.id) });
  if (usePadStore.getState().device !== 'pad') return;
  setDevice('keys');
  toast('warn', next === undefined ? 'Controller disconnected. The keyboard and the mouse work as before.' : 'Controller disconnected. Press a button on the other one to go on with it.');
}

/** One frame at `now` (ms). Exported for the tests; the page runs it from `startPads`. */
export function stepPads(now: number): void {
  const dt = last < 0 ? 0 : Math.min(FRAME_MAX_MS, Math.max(0, now - last));
  last = now;
  const pads = padsNow();
  for (const i of [...before.keys()]) if (!pads.some((p) => p.index === i)) before.delete(i);
  if (active !== null && !pads.some((p) => p.index === active)) lose(pads);
  const unknown = pads.length > 0 && !pads.some(known);
  if (usePadStore.getState().unknown !== unknown) usePadStore.setState({ unknown });
  if (away || document.hidden) return;

  const mine = pads.filter(known);
  const resting = active === null || !mine.some((p) => p.index === active && pushed(p));
  let edges: PadButton[] = [];
  for (const p of mine) {
    const was = before.get(p.index);
    const is = buttonsOf(p);
    const push = pushed(p);
    before.set(p.index, { buttons: is, pushed: push });
    if (p.index === active) {
      live = p;
      isDown = is;
    }
    if (was === undefined) {
      if (usePadStore.getState().name === null) usePadStore.setState({ family: padFamily(p.id), name: shortName(p.id) });
      continue;
    }
    const fresh = PAD_BUTTONS.filter((_, i) => is[i] === true && was.buttons[i] !== true);
    // a press always takes over; a stick when it is pushed anew, and from another pad only while that one rests
    if (fresh.length > 0 || (push && !was.pushed && (p.index === active || resting))) {
      take(p);
      isDown = is;
      edges = fresh;
    }
  }
  if (live === null || usePadStore.getState().device !== 'pad') return;

  // let go first: a button released and another pressed in one frame never overlap
  for (const [b, f] of [...letGo]) {
    if (isDown[PAD_BUTTONS.indexOf(b)] !== true) {
      letGo.delete(b);
      f();
    }
  }
  shapeStick(live.axes[0] ?? 0, -(live.axes[1] ?? 0), MOVE_SHAPE, left);
  shapeStick(live.axes[2] ?? 0, -(live.axes[3] ?? 0), LOOK_SHAPE, right);

  const direction = (): Arrow | null => {
    const b = ARROW_BUTTONS.find((x) => isDown[PAD_BUTTONS.indexOf(x)] === true);
    return b !== undefined ? ARROW_OF[b]! : stick;
  };
  stick = stickArrow(left.x, left.y, stick);
  /** Where the presses of this frame go. A direction held on the way in is no press there, and what was held for the world is over. */
  const enter = (): Place => {
    const to = placeNow();
    if (to === place) return to;
    if (place === 'world') {
      padMove.run = false;
      padMove.sneak = false;
      padMove.climb = false;
    }
    held.hold(edges.some((b) => ARROW_OF[b] !== undefined) ? null : direction());
    scrolling = null;
    place = to;
    looked = -1e9;
    return to;
  };
  let at = enter();
  if (now - looked >= LOOK_EVERY_MS) {
    look(now);
    at = enter();
    looked = now;
  }
  // the d-pad is four buttons in the world, on the wheel and for a rebind; elsewhere it moves the focus, and repeats
  const four = at === 'world' || at === 'capture' || at === 'wheel';
  for (const b of edges) if (four || ARROW_OF[b] === undefined) press(b, at, now);
  if (!four) {
    const key = direction();
    const due = held.step(key, dt);
    // a choice inside a film takes one step a push
    if (key !== null && !(at === 'film' && due.repeat)) for (let i = 0; i < due.n; i++) step(key, at);
  }
  sticks(at, dt);
}

const frame = (now: number): void => {
  raf = 0;
  stepPads(now);
  if (padsNow().length > 0) raf = requestAnimationFrame(frame);
};
const run = (): void => {
  if (raf === 0) raf = requestAnimationFrame(frame);
};

/** The page went to the back, or came to the front again: nothing stays pressed, and nothing held counts as new. */
function leave(e?: Event): void {
  // a field that loses the focus is heard here too
  if (e !== undefined && e.target !== window) return;
  away = true;
  release();
  before.clear();
  place = null;
}
function comeBack(e?: Event): void {
  if (e !== undefined && e.target !== window) return;
  away = false;
  before.clear();
  last = -1;
  run();
}

/** Listens for controllers for as long as the page lives (main.tsx); returns a stop for the tests. */
export function startPads(): () => void {
  const go = (to: 'keys' | 'touch'): void => {
    if (isPadKey() || usePadStore.getState().device === to) return;
    release();
    setDevice(to);
  };
  const onKeys = (): void => go('keys');
  const onKeyDown = (e: Event): void => {
    // the on-screen keyboard names no key, or types into a field: the finger still holds the game
    const { code } = e as KeyboardEvent;
    if (usePadStore.getState().device === 'touch' && (code === '' || code === 'Unidentified' || isTextField(document.activeElement))) return;
    onKeys();
  };
  const onPointer = (e: Event): void => go((e as PointerEvent).pointerType === 'touch' ? 'touch' : 'keys');
  const onMouse = (e: Event): void => {
    const m = e as PointerEvent;
    if (m.pointerType !== 'touch' && Math.abs(m.movementX) + Math.abs(m.movementY) >= MOUSE_PX) onKeys();
  };
  const plugged = (): void => {
    if (padsNow().some(known)) toast('info', 'Controller connected. The settings show its buttons.');
    run();
  };
  // read at once: the frame that would notice may be a long way off in a page at the back
  const pulled = (): void => stepPads(performance.now());
  const onVisible = (): void => (document.hidden ? leave() : comeBack());
  const list: readonly (readonly [EventTarget, string, (e: Event) => void])[] = [
    [window, 'gamepadconnected', plugged], [window, 'gamepaddisconnected', pulled], [window, 'keydown', onKeyDown], [window, 'pointerdown', onPointer],
    [window, 'wheel', onKeys], [window, 'pointermove', onMouse], [window, 'blur', leave], [window, 'focus', comeBack], [document, 'visibilitychange', onVisible],
  ];
  for (const [on, type, f] of list) on.addEventListener(type, f, { capture: true, passive: true });
  setRumblePad(() => (active === null ? null : (padsNow().find((p) => p.index === active) ?? null)));
  setDevice(touchView().touch ? 'touch' : 'keys');
  if (padsNow().length > 0) run();
  return () => {
    for (const [on, type, f] of list) on.removeEventListener(type, f, { capture: true });
    if (raf !== 0) cancelAnimationFrame(raf);
    raf = 0;
    release();
    before.clear();
    active = null;
    live = null;
    isDown = [];
    place = null;
    cardsOn = false;
    passed = null;
    capture = null;
    guard = 0;
    looked = -1e9;
    lastBox = null;
    lastEl = null;
    away = false;
    last = -1;
    usePadStore.setState({ device: 'keys', family: 'xbox', name: null, unknown: false, place: null, tabs: false });
    delete document.documentElement.dataset['input'];
  };
}
