/**
 * Asking somebody for a battle or a trade. A "no" (or no answer, or a question taken back) is good for a while: the
 * same trainer asks the same trainer again only after `ASK_WAIT_MS`, and each further one doubles it. A "yes" forgets
 * it all. Pure, one per room; the other way round is never held back, so whoever said no by mistake just asks.
 */
export const ASK_WAIT_MS = 30_000;
export const ASK_WAIT_MAX_MS = 15 * 60_000;

export class Asked {
  private readonly by = new Map<string, { until: number; wait: number }>();

  private static key(from: string, to: string): string {
    return `${from}>${to}`;
  }

  /** How long `from` still leaves `to` alone (ms; 0: they may ask). */
  wait(from: string, to: string, now: number): number {
    return Math.max(0, (this.by.get(Asked.key(from, to))?.until ?? 0) - now);
  }

  /** The question came to nothing. */
  no(from: string, to: string, now: number): void {
    const k = Asked.key(from, to);
    const was = this.by.get(k);
    // left in peace for a while since: it starts small again
    const wait = was === undefined || now - was.until > ASK_WAIT_MAX_MS ? ASK_WAIT_MS : Math.min(ASK_WAIT_MAX_MS, was.wait * 2);
    this.by.set(k, { until: now + wait, wait });
    if (this.by.size > 500) for (const [o, e] of this.by) if (now - e.until > ASK_WAIT_MAX_MS) this.by.delete(o);
  }

  /** They said yes. */
  yes(from: string, to: string): void {
    this.by.delete(Asked.key(from, to));
  }
}
