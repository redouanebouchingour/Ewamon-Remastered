/**
 * Cutscene protection (client message `sceneState`, SPEC §30.3.12): who in this room is watching a scene, and for how
 * long the room leaves them alone. Pure: the caller passes the clock.
 *
 * A scene protects for `SCENE.maxMs` from its last accepted `on`. The same scene may renew it `SCENE.renewals` times, and
 * a scene that ran out may not come straight back. Over any `SCENE.windowMs` a player gets `SCENE.budgetMs` of protection
 * in all, whatever ids they send, so nobody can hide behind films. The ledger outlives a reload (it is keyed by player).
 */
export const SCENE = { maxMs: 180_000, renewals: 1, budgetMs: 600_000, windowMs: 1_800_000 } as const;

interface Running {
  readonly id: string;
  readonly since: number;
  until: number;
  renewals: number;
}

interface Ledger {
  /** protected spans that ended inside the window */
  spans: { readonly from: number; readonly to: number }[];
  /** the scene whose protection ran out, and when */
  ranOut: { readonly id: string; readonly at: number } | null;
}

export class SceneGuard {
  private readonly running = new Map<string, Running>();
  private readonly ledgers = new Map<string, Ledger>();

  active(playerId: string, now: number): boolean {
    const r = this.running.get(playerId);
    return r !== undefined && now < r.until;
  }

  /**
   * `on`: starts or renews the protection. 'spent' leaves things as they are (a running scene keeps its own end). The
   * caller runs `expire(now)` first, so a scene still running here is still protected.
   */
  start(playerId: string, id: string, now: number): 'ok' | 'spent' {
    const cur = this.running.get(playerId);
    const ledger = this.ledger(playerId, now);
    const left = SCENE.budgetMs - ledger.spans.reduce((sum, s) => sum + s.to - Math.max(s.from, now - SCENE.windowMs), 0) - (cur === undefined ? 0 : now - cur.since);
    if (left <= 0) return 'spent';
    const until = now + Math.min(SCENE.maxMs, left);
    if (cur?.id === id) {
      if (cur.renewals >= SCENE.renewals) return 'spent';
      cur.renewals += 1;
      cur.until = until;
      return 'ok';
    }
    if (ledger.ranOut?.id === id) return 'spent';
    if (cur !== undefined) this.close(playerId, cur.since, now);
    this.running.set(playerId, { id, since: now, until, renewals: 0 });
    return 'ok';
  }

  /** Ends the running scene: `id` null ends whichever runs, else only that one (a late `off` of an earlier scene). */
  end(playerId: string, id: string | null, now: number): boolean {
    const r = this.running.get(playerId);
    if (r === undefined || (id !== null && r.id !== id)) return false;
    this.close(playerId, r.since, Math.min(now, r.until));
    return true;
  }

  /** Players whose protection ran out by `now` (ended here). Drops ledgers with nothing left in the window. */
  expire(now: number): string[] {
    const out: string[] = [];
    for (const [playerId, r] of [...this.running]) {
      if (now < r.until) continue;
      this.runOut(playerId, r);
      out.push(playerId);
    }
    for (const playerId of [...this.ledgers.keys()]) {
      const l = this.ledger(playerId, now);
      if (l.spans.length === 0 && l.ranOut === null) this.ledgers.delete(playerId);
    }
    return out;
  }

  private runOut(playerId: string, r: Running): void {
    this.close(playerId, r.since, r.until);
    this.ledgers.get(playerId)!.ranOut = { id: r.id, at: r.until };
  }

  private close(playerId: string, from: number, to: number): void {
    this.running.delete(playerId);
    this.ledger(playerId, to).spans.push({ from, to });
  }

  /** The player's ledger, pruned to the window. */
  private ledger(playerId: string, now: number): Ledger {
    let l = this.ledgers.get(playerId);
    if (l === undefined) {
      l = { spans: [], ranOut: null };
      this.ledgers.set(playerId, l);
    }
    const oldest = now - SCENE.windowMs;
    l.spans = l.spans.filter((s) => s.to > oldest);
    if (l.ranOut !== null && l.ranOut.at <= oldest) l.ranOut = null;
    return l;
  }
}
