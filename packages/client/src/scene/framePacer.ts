/**
 * Frame pacing for `graphics.frameCap` (performance round 2026-12-10). Pure, React-free and allocation-free: World3D
 * hands it every requestAnimationFrame timestamp and draws only the frames it answers `true` for.
 *
 * A cap draws every n-th display refresh, n = the whole number of refreshes closest to the cap's interval, so the
 * drawn frames are evenly spaced: 60 on a 60 / 120 / 240 Hz display, 72 on 144 Hz, 55 on 165 Hz, 75 on 75 Hz. The
 * previous rule kept the cap's average on a time grid, which on a 144 Hz display drew 13.9 / 20.8 ms frames in turn: a
 * steady judder. The refresh interval is the median of the last `WINDOW` gaps between rAF callbacks (rAF timestamps
 * are the display's frame times); a frame is drawn once at least n − ½ refreshes passed since the last one, so a late
 * callback (a slow frame, a dropped refresh) draws at once instead of waiting another n.
 */

/** Gaps (ms) the refresh estimate is the median of. */
export const PACER_WINDOW = 32;
/** A gap longer than this (a hidden tab, a load, a breakpoint) is not a refresh. */
const MAX_REFRESH_MS = 100;

export class FramePacer {
  private readonly gaps = new Float64Array(PACER_WINDOW);
  private readonly scratch = new Float64Array(PACER_WINDOW);
  private count = 0;
  private head = 0;
  private lastCallback = -1;
  private lastDrawn = -1;
  /**
   * The display's refresh interval (ms), NaN until a few callbacks were seen: the shortest median so far, since callbacks come late
   * while the GPU is behind (every second or third refresh) but never early. Forgotten on `reset` (another display, perhaps).
   */
  refreshMs = Number.NaN;

  /** Back to "draw the next frame" (start, a visible tab again), and the refresh is looked at anew. */
  reset(): void {
    this.lastCallback = -1;
    this.lastDrawn = -1;
    this.count = 0;
    this.head = 0;
    this.refreshMs = Number.NaN;
  }

  /**
   * One rAF callback at `now`; true = draw this frame. `cap` is frames per second (0: every refresh, < 0: unlimited,
   * every call is drawn).
   */
  frame(now: number, cap: number): boolean {
    if (cap < 0) {
      // unlimited: frames are posted tasks, not refreshes — they say nothing about the display
      this.lastCallback = -1;
      this.lastDrawn = now;
      return true;
    }
    this.observe(now);
    if (!(cap > 0) || this.lastDrawn < 0) {
      this.lastDrawn = now;
      return true;
    }
    const capMs = 1000 / cap;
    const refresh = this.refreshMs;
    // no estimate yet: the cap's own interval, with a millisecond of slack for timestamp jitter
    const due = Number.isNaN(refresh) ? capMs - 1 : (Math.max(1, Math.round(capMs / refresh)) - 0.5) * refresh;
    if (now - this.lastDrawn < due) return false;
    this.lastDrawn = now;
    return true;
  }

  /** How many display refreshes one drawn frame spans at `cap` (1 without an estimate or a cap). */
  refreshesPerFrame(cap: number): number {
    if (!(cap > 0) || Number.isNaN(this.refreshMs)) return 1;
    return Math.max(1, Math.round(1000 / cap / this.refreshMs));
  }

  private observe(now: number): void {
    const prev = this.lastCallback;
    this.lastCallback = now;
    if (prev < 0) return;
    const gap = now - prev;
    if (!(gap > 0) || gap > MAX_REFRESH_MS) return;
    this.gaps[this.head] = gap;
    this.head = (this.head + 1) % PACER_WINDOW;
    if (this.count < PACER_WINDOW) this.count++;
    if (this.count < 4) return;
    // insertion sort of ≤ 32 values into the scratch (no allocation)
    const n = this.count;
    const s = this.scratch;
    for (let i = 0; i < n; i++) {
      const v = this.gaps[i]!;
      let j = i - 1;
      while (j >= 0 && s[j]! > v) {
        s[j + 1] = s[j]!;
        j--;
      }
      s[j + 1] = v;
    }
    const median = n % 2 === 1 ? s[(n - 1) >> 1]! : (s[n / 2 - 1]! + s[n / 2]!) / 2;
    this.refreshMs = Number.isNaN(this.refreshMs) ? median : Math.min(this.refreshMs, median);
  }
}
