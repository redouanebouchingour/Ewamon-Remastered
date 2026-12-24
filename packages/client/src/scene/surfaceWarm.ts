/**
 * The ground of the zones around, laid out before anybody needs it (frame rate, 2026-12-24): a prepared zone's spec asks for its own
 * surface and its neighbours' (the skirt continues into them), up to four builds of 20 to 120 ms that used to fall into one
 * frame while walking up to an edge. content's `zoneSurfaceSteps` builds in pieces; here a few milliseconds of them run after each
 * frame. Finished surfaces stay in content's memo; whoever asks for one half-way gets it at once, as before.
 */
import { zone as zoneDef, zoneSurfaceSteps } from '@ewa/content';
import type { ZoneId } from '@ewa/content';

/** Work per frame (ms): a slice ends after the step that crosses it, and a step is at most a few ms. */
export const WARM_SLICE_MS = 4;
/** No frame for this long (a hidden tab): the next slice runs anyway. */
const STALL_MS = 250;

/** `id` and the zones its edges lead to. */
export function surfacesOf(id: ZoneId): ZoneId[] {
  return [id, ...Object.values(zoneDef(id).links)] as ZoneId[];
}

/** Resolves in a task right after the next frame was drawn: on a GPU-bound frame the main thread idles there. */
function afterFrame(): Promise<void> {
  if (typeof requestAnimationFrame !== 'function') return new Promise((r) => setTimeout(r, 0));
  return new Promise((resolve) => {
    const stall = setTimeout(resolve, STALL_MS);
    requestAnimationFrame(() => { clearTimeout(stall); setTimeout(resolve, 0); });
  });
}

/** Builds the surfaces of `ids` in slices. False when `cancelled` said so first. */
export async function warmSurfaces(ids: readonly ZoneId[], cancelled: () => boolean, wait: () => Promise<void> = afterFrame, now: () => number = () => performance.now()): Promise<boolean> {
  for (const id of ids) {
    const steps = zoneSurfaceSteps(id);
    let t0 = now();
    while (steps.next().done !== true) {
      if (now() - t0 < WARM_SLICE_MS) continue;
      await wait();
      if (cancelled()) return false;
      t0 = now();
    }
  }
  return !cancelled();
}
