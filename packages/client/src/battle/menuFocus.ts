/** Arrow keys over the battle menu: from the focused control to the nearest one that way, the command rail included. */

export interface Box {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

const ARROWS: Readonly<Record<string, readonly [number, number]>> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

export const isArrow = (key: string): boolean => key in ARROWS;

/** Index of the box nearest to `from` in the arrow's direction (sideways distance weighs more), or -1. */
export function nearest(from: Box, boxes: readonly Box[], key: string): number {
  const dir = ARROWS[key];
  if (dir === undefined) return -1;
  const cx = from.left + from.width / 2;
  const cy = from.top + from.height / 2;
  let best = -1;
  let bestScore = Number.POSITIVE_INFINITY;
  boxes.forEach((b, i) => {
    const dx = b.left + b.width / 2 - cx;
    const dy = b.top + b.height / 2 - cy;
    const along = dx * dir[0] + dy * dir[1];
    if (along <= 1) return;
    const score = along + 3 * Math.abs(dx * dir[1] + dy * dir[0]);
    if (score < bestScore) {
      best = i;
      bestScore = score;
    }
  });
  return best;
}

const CONTROLS = 'button:not(:disabled), [role="button"]';

/** The option an open list starts on: the preferred one if it can be chosen, else the first that can. */
export function firstOption(root: HTMLElement): HTMLElement | null {
  const live = [...root.querySelectorAll<HTMLElement>('[data-key]')].map((o) => ({ prefer: o.dataset['prefer'] !== undefined, el: o.matches(CONTROLS) ? o : o.querySelector<HTMLElement>(CONTROLS) })).filter((o) => o.el !== null);
  return (live.find((o) => o.prefer) ?? live[0])?.el ?? null;
}

/** Moves the focus for an arrow key; false when there is nothing that way. */
export function moveFocus(root: HTMLElement, key: string): boolean {
  const here = document.activeElement;
  const from = here instanceof HTMLElement && here !== root && root.contains(here) ? here : null;
  if (from === null) {
    const to = firstOption(root) ?? root.querySelector<HTMLElement>(CONTROLS);
    to?.focus();
    return to !== null;
  }
  const others = [...root.querySelectorAll<HTMLElement>(CONTROLS)].filter((el) => el !== from);
  let to = others[nearest(from.getBoundingClientRect(), others.map((el) => el.getBoundingClientRect()), key)];
  // into the command rail: onto the open command, not whichever slab is level with the option
  const rail = to?.closest('nav') ?? null;
  if (rail !== null && !rail.contains(from)) to = rail.querySelector<HTMLElement>('[aria-current]:not(:disabled)') ?? to;
  to?.focus();
  return to !== undefined;
}

/** Presses the option that carries number `n`; false when there is none or it cannot be chosen. */
export function pressOption(root: HTMLElement, n: number): boolean {
  const o = root.querySelector<HTMLElement>(`[data-key="${n}"]`);
  const el = o === null ? null : o.matches(CONTROLS) ? o : o.querySelector<HTMLElement>(CONTROLS);
  el?.click();
  return el !== null;
}
