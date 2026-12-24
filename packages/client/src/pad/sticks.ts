/**
 * Sticks: the dead zones, the response curve, the left stick as a gait, and a held direction that repeats. Pure but for
 * `padMove`, the left stick as the world's movement reads it every frame (`LocalPlayerController.sample`).
 */
import { MOVEMENT } from '@ewa/protocol';

/** `inner`: a stick at rest, `outer`: a worn stick that never reaches its rim, `power`: finer near the middle. */
export interface StickShape { readonly inner: number; readonly outer: number; readonly power: number }
export const MOVE_SHAPE: StickShape = { inner: 0.18, outer: 0.95, power: 1 };
export const LOOK_SHAPE: StickShape = { inner: 0.14, outer: 0.95, power: 1.7 };

export interface Vec2 { x: number; y: number }

/** Radial: the direction stays as it is pushed (no snapping to the axes), the length runs 0..1 between the two zones. */
export function shapeStick(x: number, y: number, k: StickShape, out: Vec2): Vec2 {
  const m = Math.hypot(x, y);
  if (!(m > k.inner)) {
    out.x = 0;
    out.y = 0;
    return out;
  }
  const t = Math.min(1, (m - k.inner) / (k.outer - k.inner)) ** k.power;
  out.x = (x / m) * t;
  out.y = (y / m) * t;
  return out;
}

/** Pushed past here the trainer runs; it takes a little less to keep running, so the edge never flickers. */
export const RUN_ON = 0.78;
export const RUN_OFF = 0.7;

/**
 * The left stick now. `x` / `y`: right and up, 0..1 long. On foot the push is a speed: up to the walk at `RUN_ON`, on to the
 * full run at the rim, with no step between the gaits; `foot` turns the push into the share of the gait's speed that gives
 * it. `auto`: pushed far enough to run. The rest are held buttons.
 */
export const padMove = { x: 0, y: 0, foot: 1, auto: false, run: false, sneak: false, climb: false };

export function setPadMove(x: number, y: number): void {
  const p = padMove;
  p.x = x;
  p.y = y;
  const m = Math.min(1, Math.hypot(x, y));
  p.auto = m >= (p.auto ? RUN_OFF : RUN_ON);
  if (m === 0) {
    p.foot = 1;
    return;
  }
  const { walkSpeed: walk, runSpeed: run } = MOVEMENT;
  const speed = m <= RUN_ON ? (walk * m) / RUN_ON : walk + ((run - walk) * (m - RUN_ON)) / (1 - RUN_ON);
  p.foot = speed / (p.auto ? run : walk) / m;
}

export function restPadMove(): void {
  setPadMove(0, 0);
  padMove.run = false;
  padMove.sneak = false;
  padMove.climb = false;
}

export type Arrow = 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight';

const ENGAGE = 0.55;
const RELEASE = 0.35;
/** The axis already in use wins this much of a diagonal. */
const STICKY = 1.35;

/** The stick as a d-pad: one direction at a time, let go a good way before it is taken again. */
export function stickArrow(x: number, y: number, was: Arrow | null): Arrow | null {
  if (Math.hypot(x, y) < (was === null ? ENGAGE : RELEASE)) return null;
  const upright = was === 'ArrowUp' || was === 'ArrowDown';
  const vertical = Math.abs(y) * (upright ? STICKY : 1) > Math.abs(x) * (was !== null && !upright ? STICKY : 1);
  return vertical ? (y > 0 ? 'ArrowUp' : 'ArrowDown') : x > 0 ? 'ArrowRight' : 'ArrowLeft';
}

export const REPEAT = { delayMs: 380, firstMs: 150, ratio: 0.86, minMs: 45, perFrame: 4 } as const;

/** A direction held: once at once, again after a pause, then faster and faster. Time decides, not frames. */
export class HeldArrow {
  private key: Arrow | null = null;
  private left = 0;
  private gap = 0;
  private waits = false;

  /** How many steps are due for `key` this frame; `repeat` says whether they come from holding. */
  step(key: Arrow | null, dtMs: number): { readonly n: number; readonly repeat: boolean } {
    if (this.waits) {
      if (key !== null) return { n: 0, repeat: false };
      this.waits = false;
    }
    if (key !== this.key) {
      this.key = key;
      this.left = REPEAT.delayMs;
      this.gap = REPEAT.firstMs;
      return { n: key === null ? 0 : 1, repeat: false };
    }
    if (key === null) return { n: 0, repeat: false };
    this.left -= dtMs;
    let n = 0;
    while (this.left <= 0 && n < REPEAT.perFrame) {
      n++;
      this.left += this.gap;
      this.gap = Math.max(REPEAT.minMs, this.gap * REPEAT.ratio);
    }
    if (this.left < 0) this.left = 0;
    return { n, repeat: true };
  }

  /** Starts over. A direction already held (`key`) was meant for something else: it has to be let go first. */
  hold(key: Arrow | null): void {
    this.key = null;
    this.waits = key !== null;
  }
}
