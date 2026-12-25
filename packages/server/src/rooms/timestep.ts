/**
 * The 20 Hz room loop: drift-free, the schema patch riding the tick (server IMPLEMENTATION-NOTES N1).
 *
 * Colyseus' `setTimestep` and `patchRate` each run their own `setInterval`, and Node re-arms an interval from the
 * moment its callback starts, so every period is 50 ms plus that timer's lateness: a ZoneRoom measured 50.5–51.3 ms
 * (19.5–19.8 Hz). The client stamps its remote samples `tick × 50` and spends 1000 ms of input budget per real second,
 * so a slow loop drifts the stamps and drains the budget a 50 ms refill per tick was meant to keep level; and two such
 * intervals wander against each other, so a tick reached the wire anywhere from 0 to 50 ms after it ran.
 *
 * `FixedRate` keeps the ideal timeline (period k due at `t0 + k × periodMs`): each time the timer fires it says how
 * many periods have elapsed since the last call (normally 1; after a stall more, and the room advances its tick by
 * that many in ONE run instead of bursting the missed ones back-to-back) and how long to wait for the next one.
 * `RoomLoop` drives a room with it through Colyseus' own `setTimestep` (re-armed every period) and sends the patch at
 * the end of each run. No Colyseus import: the room is structural.
 */
export class FixedRate {
  private t0 = 0;
  /** periods consumed since `t0` */
  private k = 0;

  constructor(readonly periodMs: number) {}

  /** Anchors the timeline at `now`; returns the delay to the first period. */
  start(now: number): number {
    this.t0 = now;
    this.k = 0;
    return this.periodMs;
  }

  /**
   * The timer fired at `now`: the periods elapsed since the previous call, at least 1. Rounded to the nearest period,
   * so a run 0.3 ms early or 20 ms late still counts one, and the stamp error of a late run stays within half a period.
   */
  advance(now: number): number {
    const due = Math.round((now - this.t0) / this.periodMs);
    const steps = due > this.k ? due - this.k : 1;
    this.k += steps;
    return steps;
  }

  /** Whole ms from `now` to the next period (Node timers resolve to the ms), at least 1. */
  delay(now: number): number {
    return Math.max(1, Math.round(this.t0 + (this.k + 1) * this.periodMs - now));
  }
}

/** What the loop needs of a Colyseus `Room`. */
export interface LoopRoom {
  setTimestep(onTick?: (deltaTime: number) => void, delay?: number): void;
  broadcastPatch(): boolean;
  patchRate: number | null;
}

export class RoomLoop {
  private readonly rate: FixedRate;
  private running = false;
  private tellAt = Number.NEGATIVE_INFINITY;

  /**
   * `step(dtMs)` runs once a period with `dtMs` = the periods it stands for × `periodMs`; `patched(ms)` hears how long
   * each patch took to encode and send.
   */
  constructor(
    private readonly room: LoopRoom,
    periodMs: number,
    private readonly step: (dtMs: number) => void,
    private readonly patched: ((ms: number) => void) | null = null,
    private readonly now: () => number = () => performance.now(),
    /** hears a step that threw (at most once a minute): the room goes on, and so does every other room of the process */
    private readonly failed: ((e: unknown) => void) | null = null,
  ) {
    this.rate = new FixedRate(periodMs);
  }

  /**
   * Starts the loop. `patchRate = null` is set after the timestep exists: Colyseus then runs no patch timer of its own,
   * and no 60 Hz clock timer either (it adds one for a room with neither a timestep nor a patch rate).
   */
  start(): void {
    this.running = true;
    this.room.setTimestep(this.run, this.rate.start(this.now()));
    this.room.patchRate = null;
  }

  /** Stops re-arming (onDispose; Colyseus clears the pending timestep itself). */
  stop(): void {
    this.running = false;
  }

  /** One run: the step for every period that passed, its patch at once, then the timestep re-armed for the next period. */
  private readonly run = (): void => {
    if (!this.running) return;
    const steps = this.rate.advance(this.now());
    try {
      this.step(steps * this.rate.periodMs);
    } catch (e) {
      if (this.failed === null) throw e;
      if (this.now() >= this.tellAt) {
        this.tellAt = this.now() + 60_000;
        this.failed(e);
      }
    } finally {
      const p0 = this.now();
      this.room.broadcastPatch();
      this.patched?.(this.now() - p0);
      if (this.running) this.room.setTimestep(this.run, this.rate.delay(this.now()));
    }
  };
}
