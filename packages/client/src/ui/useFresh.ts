/**
 * Something that shows itself when it changed: true from the change of `key` until it has been on the screen for `ms`.
 * What was seen is remembered by `name` outside the component: a battle or a panel in between is no news.
 */
import { useEffect, useState } from 'react';

const seenBy = new Map<string, string>();

/** `live`: it can be seen now (a change behind a panel or in a battle waits for its turn). */
export function useFresh(name: string, key: string | null, ms: number, live = true): boolean {
  const [, tick] = useState(0);
  const fresh = key !== null && seenBy.get(name) !== key;
  useEffect(() => {
    if (key === null || !fresh || !live) return;
    const t = setTimeout(() => {
      seenBy.set(name, key);
      tick((n) => n + 1);
    }, ms);
    return () => clearTimeout(t);
  }, [name, key, fresh, live, ms]);
  return fresh;
}

/** Everything is news again: after leaving the game, and between tests. */
export function forgetSeen(): void {
  seenBy.clear();
}
