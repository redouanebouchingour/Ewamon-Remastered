/**
 * A key or a click passes over a staged moment of a battle (boss.ts, a catch). `skip` says whether one was playing; only then is the
 * press used up, so a key that finds none does what it always does.
 */
import { useEffect, useRef } from 'react';
import { swallowTap } from '../touch/tap';

const KEYS: ReadonlySet<string> = new Set([' ', 'Enter', 'Escape']);

export function useBeatKeys(on: boolean, skip: () => boolean): void {
  const fn = useRef(skip);
  fn.current = skip;
  useEffect(() => {
    if (!on) return;
    const key = (e: KeyboardEvent): void => {
      if (KEYS.has(e.key) && !e.repeat && fn.current()) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    // the last shot gone, the result may stand under the finger before it lifts
    const click = (e: PointerEvent): void => {
      if (fn.current() && e.pointerType === 'touch') swallowTap();
    };
    window.addEventListener('keydown', key, true);
    window.addEventListener('pointerdown', click, true);
    return () => {
      window.removeEventListener('keydown', key, true);
      window.removeEventListener('pointerdown', click, true);
    };
  }, [on]);
}
