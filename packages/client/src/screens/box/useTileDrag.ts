/** The box screen's one drag (HTML drag and drop, as the Party screen): what is held, what it hangs over, the drop. */
import { useState } from 'react';
import type { DragEvent } from 'react';

export type Side = 'party' | 'box';
export interface Held {
  readonly id: string;
  readonly from: Side;
}

interface DropProps {
  readonly onDragEnter?: (e: DragEvent<HTMLElement>) => void;
  readonly onDragOver?: (e: DragEvent<HTMLElement>) => void;
  readonly onDragLeave?: (e: DragEvent<HTMLElement>) => void;
  readonly onDrop?: (e: DragEvent<HTMLElement>) => void;
}

export function useTileDrag() {
  const [held, setHeld] = useState<Held | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const clear = (): void => {
    setHeld(null);
    setOver(null);
  };
  return {
    held,
    over,
    source: (id: string, from: Side) => ({
      draggable: true,
      onDragStart: (e: DragEvent<HTMLElement>) => {
        setHeld({ id, from });
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', id);
      },
      onDragEnd: clear,
    }),
    /** a place that takes creatures from `from`; for anything else it is no drop target (the cursor says so) */
    target: (key: string, from: Side, drop: (id: string) => void): DropProps => {
      if (held === null || held.from !== from) return {};
      const enter = (e: DragEvent<HTMLElement>): void => {
        e.preventDefault();
        setOver(key);
      };
      return {
        onDragEnter: enter,
        onDragOver: enter,
        onDragLeave: (e) => {
          // onto a child: still over it
          if (e.relatedTarget instanceof Node && e.currentTarget.contains(e.relatedTarget)) return;
          setOver((v) => (v === key ? null : v));
        },
        onDrop: (e) => {
          e.preventDefault();
          clear();
          drop(held.id);
        },
      };
    },
  };
}
