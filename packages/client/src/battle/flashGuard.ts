/**
 * No more than three flashes in any second, whatever makes them (WCAG 2.3.1): a five-hit move whitens its target every 220 ms,
 * and twice as often at double speed. A flash that would be the fourth is left out; the hit itself (recoil, number, sound)
 * always shows. Two creatures struck in the same moment are one flash. With the Flashes setting off, or under reduced motion, there are none.
 */
import { getEffectiveSettings } from '../state/applySettings';
import { useSettingsStore } from '../state/settings';

export const FLASHES_PER_SECOND = 3;
/** Closer together than this, two are seen as one. */
const SAME_MS = 50;

export function createFlashGuard(on: () => boolean, now: () => number = () => performance.now()): () => boolean {
  const last = new Float64Array(FLASHES_PER_SECOND).fill(Number.NEGATIVE_INFINITY);
  let at = 0;
  let latest = Number.NEGATIVE_INFINITY;
  return () => {
    if (!on()) return false;
    const t = now();
    if (t - latest < SAME_MS) return true;
    // the oldest of the last three: closer than a second, and this one would be the fourth
    if (t - last[at]! < 1000) return false;
    latest = t;
    last[at] = t;
    at = (at + 1) % FLASHES_PER_SECOND;
    return true;
  };
}

export const flashesOn = (): boolean => useSettingsStore.getState().accessibility.screenFlash && !getEffectiveSettings().reduced;

/** One for the whole screen: a flash in the ring and one over the picture count together. */
export const mayFlash = createFlashGuard(flashesOn);
