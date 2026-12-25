/**
 * Fingers on the world's canvas (SPEC §20.2.3a). A finger that lands on the left part of the live world is a thumb stick, where
 * it landed; any other turns the camera, two of them bring it nearer or further. They go where the controller's sticks go: the stick to
 * `padMove`, the rest to the callbacks of `scene/input.ts` (pad/port.ts). What stands over the canvas keeps its own fingers.
 */
import { placeNow } from '../pad/driver';
import { tapKey } from '../pad/keys';
import { worldPort } from '../pad/port';
import { setPadMove, shapeStick } from '../pad/sticks';
import type { StickShape, Vec2 } from '../pad/sticks';
import { usePadSettings } from '../pad/store';
import { useFishingStore } from '../state/fishing';

/** The part of the width, from the left, where a finger becomes the stick. */
export const STICK_ZONE = 0.42;
/** How far the thumb goes from rest to a full push (CSS px); past it the stick comes along. */
export const STICK_R = 58;
/** A thumb lies, it does not rest: a small dead middle, and no worn rim. */
const SHAPE: StickShape = { inner: 0.12, outer: 1, power: 1 };
/** A finger's drag against a mouse's: the glass is small. */
const LOOK_GAIN = 1.5;
/** The fingers have to part or close this much for one step of distance. */
export const PINCH_STEP = 1.22;

export interface StickView { readonly x: number; readonly y: number; readonly dx: number; readonly dy: number }
type Watch = (s: StickView | null) => void;
let watch: Watch | null = null;
/** The picture of the stick follows it without React; returns the undo. */
export function watchStick(w: Watch): () => void {
  watch = w;
  return () => {
    if (watch === w) watch = null;
  };
}

interface Finger { readonly as: 'stick' | 'look'; x: number; y: number }

export function startTouchWorld(canvas: HTMLElement): () => void {
  const fingers = new Map<number, Finger>();
  const home: Vec2 = { x: 0, y: 0 };
  const push: Vec2 = { x: 0, y: 0 };
  let apart = 0;

  const looks = (): Finger[] => [...fingers.values()].filter((f) => f.as === 'look');
  const letStick = (): void => {
    setPadMove(0, 0);
    watch?.(null);
  };
  const inWorld = (): boolean => placeNow() === 'world';

  const down = (e: PointerEvent): void => {
    if (e.pointerType !== 'touch') return;
    e.preventDefault();
    // an open field closes its keyboard, as a click beside it would
    if (document.activeElement instanceof HTMLElement && document.activeElement !== document.body) document.activeElement.blur();
    if (useFishingStore.getState().phase !== 'idle') {
      tapKey('Enter');
      return;
    }
    const live = inWorld();
    if (!live && worldPort()?.battleOrbit?.() !== true) return;
    const stick = live && e.clientX < window.innerWidth * STICK_ZONE && ![...fingers.values()].some((f) => f.as === 'stick');
    fingers.set(e.pointerId, { as: stick ? 'stick' : 'look', x: e.clientX, y: e.clientY });
    canvas.setPointerCapture?.(e.pointerId);
    if (stick) {
      home.x = e.clientX;
      home.y = e.clientY;
      watch?.({ x: home.x, y: home.y, dx: 0, dy: 0 });
    }
    apart = 0;
  };

  const move = (e: PointerEvent): void => {
    const f = fingers.get(e.pointerId);
    if (f === undefined) return;
    const dx = e.clientX - f.x;
    const dy = e.clientY - f.y;
    f.x = e.clientX;
    f.y = e.clientY;
    if (f.as === 'stick') {
      if (!inWorld()) {
        letStick();
        return;
      }
      let px = f.x - home.x;
      let py = f.y - home.y;
      const far = Math.hypot(px, py);
      if (far > STICK_R) {
        // the stick comes along, so that turning back works at once
        const over = 1 - STICK_R / far;
        home.x += px * over;
        home.y += py * over;
        px = f.x - home.x;
        py = f.y - home.y;
      }
      shapeStick(px / STICK_R, -py / STICK_R, SHAPE, push);
      setPadMove(push.x, push.y);
      watch?.({ x: home.x, y: home.y, dx: px, dy: py });
      return;
    }
    const port = worldPort();
    if (port === null) return;
    const two = looks();
    if (two.length === 2) {
      const now = Math.hypot(two[0]!.x - two[1]!.x, two[0]!.y - two[1]!.y);
      if (apart === 0) apart = now;
      else if (now > apart * PINCH_STEP) {
        port.zoom(-1);
        apart = now;
      } else if (now < apart / PINCH_STEP) {
        port.zoom(1);
        apart = now;
      }
      return;
    }
    const { lookSpeed, invertY } = usePadSettings.getState();
    const gx = dx * LOOK_GAIN * lookSpeed;
    const gy = dy * LOOK_GAIN * lookSpeed * (invertY ? -1 : 1);
    if (port.aiming?.() === true) port.aimMove?.(gx, gy);
    else if (port.blocked()) {
      if (port.battleOrbit?.() === true) port.orbit?.(gx, 0);
    } else if (port.look?.(gx, gy) !== true) port.orbit?.(gx, gy);
  };

  const up = (e: PointerEvent): void => {
    const f = fingers.get(e.pointerId);
    if (f === undefined) return;
    fingers.delete(e.pointerId);
    apart = 0;
    if (f.as === 'stick') letStick();
  };

  const quiet = (e: Event): void => e.preventDefault();
  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  // a long press is a long press, not a menu
  canvas.addEventListener('contextmenu', quiet);
  return () => {
    canvas.removeEventListener('pointerdown', down);
    canvas.removeEventListener('pointermove', move);
    canvas.removeEventListener('pointerup', up);
    canvas.removeEventListener('pointercancel', up);
    canvas.removeEventListener('contextmenu', quiet);
    if ([...fingers.values()].some((f) => f.as === 'stick')) letStick();
    fingers.clear();
  };
}
