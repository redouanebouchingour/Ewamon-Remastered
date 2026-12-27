/**
 * Phones and tablets (SPEC §20.2.3a). A touch device is one whose main pointer is a finger; a laptop that also has a touch
 * screen is a desktop. Two marks on the root carry it into the stylesheets, and nothing there changes without them:
 *   :root[data-touch]   a phone or a tablet: targets a finger can hit, nothing that needs a hover
 *   :root[data-phone]   less than `PHONE_H` high: whole-screen panels, a flat battle deck
 *   --keyboard          how much of the page the on-screen keyboard covers
 */
import { useSyncExternalStore } from 'react';
import { barsInTheWay } from './fullScreen';

/** A phone on its side; a tablet has more. */
export const PHONE_H = 500;
/** The least the game folds into, on its side: a small phone with the browser's own bars. */
export const TOUCH_ROOM = { w: 640, h: 300 } as const;

export interface TouchView {
  readonly touch: boolean;
  readonly phone: boolean;
  /** wider than high */
  readonly landscape: boolean;
  /** room for the world */
  readonly room: boolean;
  /** on its side, and the browser's own bars take a part of the height */
  readonly bars: boolean;
}

function fingers(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  if (window.matchMedia('(hover: none) and (pointer: coarse)').matches) return true;
  // an iPad with a trackpad says it has a mouse, and calls itself a Mac; a real Mac has no touch points
  return navigator.maxTouchPoints > 1 && /iPad|Macintosh|Android/.test(navigator.userAgent);
}

const read = (): TouchView => {
  const touch = fingers();
  const w = typeof window === 'undefined' ? 1440 : window.innerWidth;
  const h = typeof window === 'undefined' ? 900 : window.innerHeight;
  const landscape = w > h;
  return { touch, phone: touch && Math.min(w, h) < PHONE_H, landscape, room: landscape && w >= TOUCH_ROOM.w && h >= TOUCH_ROOM.h, bars: touch && landscape && barsInTheWay() };
};

let view: TouchView = read();
const listeners = new Set<() => void>();

function look(): void {
  const next = read();
  const root = document.documentElement;
  root.toggleAttribute('data-touch', next.touch);
  root.toggleAttribute('data-phone', next.phone);
  if ((Object.keys(next) as (keyof TouchView)[]).every((k) => next[k] === view[k])) return;
  view = next;
  for (const l of listeners) l();
}

/** What the on-screen keyboard covers: the page keeps its height, only the visible part shrinks. */
function keyboard(): void {
  const vv = window.visualViewport;
  if (!view.touch || vv === null || vv === undefined) return;
  const covered = Math.max(0, Math.round(window.innerHeight - vv.height * vv.scale - vv.offsetTop));
  document.documentElement.style.setProperty('--keyboard', `${covered > 60 ? covered : 0}px`);
}

/** main.tsx, before the first render; returns a stop for the tests. */
export function startTouchDevice(): () => void {
  look();
  const vv = window.visualViewport ?? null;
  window.addEventListener('resize', look);
  window.addEventListener('orientationchange', look);
  vv?.addEventListener('resize', keyboard);
  return () => {
    window.removeEventListener('resize', look);
    window.removeEventListener('orientationchange', look);
    vv?.removeEventListener('resize', keyboard);
    for (const a of ['data-touch', 'data-phone']) document.documentElement.removeAttribute(a);
    view = { touch: false, phone: false, landscape: true, room: true, bars: false };
  };
}

/** What a notch takes from the sides now (CSS px). */
export function safeSides(): { readonly left: number; readonly right: number } {
  if (!view.touch) return { left: 0, right: 0 };
  const root = getComputedStyle(document.documentElement);
  const px = (k: string): number => Number.parseFloat(root.getPropertyValue(k)) || 0;
  return { left: px('--safe-l'), right: px('--safe-r') };
}

export const touchView = (): TouchView => view;
export const useTouchView = (): TouchView =>
  useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    touchView,
    touchView,
  );

/** The most pixels the world is drawn in on a phone or a tablet: a small screen seen from near does not show more, and the battery does. */
export const TOUCH_PIXELS = 900_000;

/** The pixel ratio to draw at: the display's own, or as much of it as `TOUCH_PIXELS` allows. */
export function drawRatio(dpr: number, cssW: number, cssH: number, touch = view.touch): number {
  if (!touch) return dpr;
  return Math.max(0.75, Math.min(dpr, Math.sqrt(TOUCH_PIXELS / Math.max(1, cssW * cssH))));
}
