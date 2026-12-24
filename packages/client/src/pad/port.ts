/**
 * Where the controller meets the live world. `scene/input.ts` hands over the callbacks its own keys call, so a button does
 * exactly what the key does, behind the same `blocked()`. The emote wheel listens here for the stick.
 */
import type { InputCallbacks } from '../scene/input';

let port: InputCallbacks | null = null;

export const worldPort = (): InputCallbacks | null => port;

/** The world registers its input; returns the undo. */
export function bindWorldPort(cb: InputCallbacks): () => void {
  port = cb;
  return () => {
    if (port === cb) port = null;
  };
}

type Aim = (x: number, y: number) => void;
let wheel: Aim | null = null;

/** The open emote wheel takes the stick's direction (screen axes: y down); returns the undo. */
export function onWheelAim(aim: Aim): () => void {
  wheel = aim;
  return () => {
    if (wheel === aim) wheel = null;
  };
}
export const aimWheel: Aim = (x, y) => wheel?.(x, y);
