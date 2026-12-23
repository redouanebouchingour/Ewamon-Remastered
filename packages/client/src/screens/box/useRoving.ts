/**
 * Arrow keys over a grid of tiles: one tile is the Tab stop, the arrows (and Home / End) move focus between the
 * elements marked `data-rove="<id>"`. The columns are read from the layout, so a grid may reflow freely.
 */
import { useState } from 'react';
import type { FocusEvent, KeyboardEvent } from 'react';

/** Where a key leads from tile `at` of `n` in rows of `cols`; null = not a key of the grid. */
export function roveTarget(key: string, at: number, n: number, cols: number): number | null {
  switch (key) {
    case 'ArrowLeft':
      return Math.max(0, at - 1);
    case 'ArrowRight':
      return Math.min(n - 1, at + 1);
    case 'ArrowUp':
      return at >= cols ? at - cols : at;
    case 'ArrowDown':
      if (at + cols < n) return at + cols;
      // a short last row: its last tile
      return Math.floor(at / cols) < Math.floor((n - 1) / cols) ? n - 1 : at;
    case 'Home':
      return 0;
    case 'End':
      return n - 1;
    default:
      return null;
  }
}

/** Tiles in the first row: the row ends where a tile no longer sits to the right of the one before it. */
function columnsOf(tiles: readonly HTMLElement[]): number {
  let left = tiles[0]?.getBoundingClientRect().left ?? 0;
  for (let k = 1; k < tiles.length; k++) {
    const next = tiles[k]!.getBoundingClientRect().left;
    if (next <= left) return k;
    left = next;
  }
  return Math.max(1, tiles.length);
}

export interface Roving {
  readonly tabIndexOf: (id: string) => 0 | -1;
  readonly container: { readonly onFocus: (e: FocusEvent<HTMLElement>) => void; readonly onKeyDown: (e: KeyboardEvent<HTMLElement>) => void };
}

/** `preferred` (the selected tile) is the Tab stop until a tile has had focus. */
export function useRoving(ids: readonly string[], preferred: string | null): Roving {
  const [last, setLast] = useState<string | null>(null);
  const stop = [last, preferred].find((id) => id !== null && ids.includes(id)) ?? ids[0] ?? null;
  return {
    tabIndexOf: (id) => (id === stop ? 0 : -1),
    container: {
      onFocus: (e) => {
        const id = e.target.closest('[data-rove]')?.getAttribute('data-rove');
        if (id !== null && id !== undefined) setLast(id);
      },
      onKeyDown: (e) => {
        // Alt + arrows reorder the party
        if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
        const tiles = [...e.currentTarget.querySelectorAll<HTMLElement>('[data-rove]')];
        const at = tiles.findIndex((t) => t === e.target);
        if (at < 0) return;
        const to = roveTarget(e.key, at, tiles.length, columnsOf(tiles));
        if (to === null) return;
        e.preventDefault();
        tiles[to]?.focus();
      },
    },
  };
}
