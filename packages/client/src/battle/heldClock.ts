/**
 * Holds every CSS animation under an overlay at the battle timeline's clock, so its captions stay on the staged
 * sequence's beats when the world steps slower than real time (hitstop, a loaded machine). Without a clock the
 * animations run on their own and the overlay ends after `totalMs`.
 */
import { useEffect, useRef } from 'react';
import type { RefObject } from 'react';

/** A clock that has not moved for this long (wall ms) ends the overlay. */
const STALL_MS = 5000;

/** `id`: the cue on screen (null: none); a new one starts over. `done` is called once, when its time is up. */
export function useHeldClock(id: number | string | null, clock: (() => number) | undefined, totalMs: number, done: () => void): RefObject<HTMLDivElement | null> {
  const root = useRef<HTMLDivElement | null>(null);
  const end = useRef(done);
  end.current = done;
  useEffect(() => {
    if (id === null) return;
    if (clock === undefined) {
      const t = setTimeout(() => end.current(), totalMs);
      return () => clearTimeout(t);
    }
    let raf = 0;
    let last = -1;
    let movedAt = performance.now();
    const tick = (): void => {
      const t = clock();
      const now = performance.now();
      if (t !== last) {
        last = t;
        movedAt = now;
      }
      const el = root.current;
      if (el !== null && typeof el.getAnimations === 'function') {
        for (const a of el.getAnimations({ subtree: true })) {
          if (a.playState !== 'paused') a.pause();
          a.currentTime = t;
        }
      }
      if (t >= totalMs || now - movedAt > STALL_MS) end.current();
      else raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [id, clock, totalMs]);
  return root;
}
