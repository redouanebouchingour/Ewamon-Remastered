/**
 * How large the interface is drawn (SPEC §20.8.4). It is designed for a window of 1440 by 900; a larger window gives it part
 * of what it gains (a 1080p screen 10 %, a 1440p one 35 %: the same words, read from the same chair), and the player's own
 * choice goes on top. A small window never makes it smaller than designed, and no choice makes it so large that the panels
 * run out of room: `ROOM` is the least they fold into.
 *
 * The number becomes the root's font size (`applySettings.ts`); vite/interfaceScale.ts turns the stylesheets' px into rem.
 */
export type InterfaceSize = 'small' | 'normal' | 'large' | 'huge';

export const INTERFACE_SIZE: Readonly<Record<InterfaceSize, number>> = { small: 0.9, normal: 1, large: 1.2, huge: 1.4 };
const DESIGNED = { w: 1440, h: 900 } as const;
/** the share of the extra room that goes to larger things; the rest shows more */
const SHARE = 0.6;
const ROOM = { w: 1024, h: 576 } as const;
/** on a phone, whose own stylesheets fold further (`:root[data-phone]`) */
const PHONE_ROOM = { w: 740, h: 350 } as const;
const STEP = 0.05;

export function interfaceScale(size: InterfaceSize, w: number, h: number, phone = false): number {
  const room = Math.min(w / DESIGNED.w, h / DESIGNED.h);
  const own = room > 1 ? 1 + (room - 1) * SHARE : 1;
  const least = phone ? PHONE_ROOM : ROOM;
  const most = Math.max(0.9, Math.min(w / least.w, h / least.h));
  const k = Math.min(own * (INTERFACE_SIZE[size] ?? 1), most);
  return Number((Math.floor(k / STEP + 1e-6) * STEP).toFixed(2));
}
