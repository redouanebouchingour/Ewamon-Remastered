/**
 * The door to the world: how many players are in at once (`MAX_PLAYERS`), and the line in front of it (SPEC §30.2.6).
 *
 * Only `POST /zone/enter` asks here. Once in, a player is in: crossings, fast travel, arenas, dreams and dens never ask.
 *
 * Who gets in, in this order:
 * - whoever is in already (a second tab, a reload), and an admin: at once, always;
 * - whoever was in less than `BACK_MS` ago (a lost connection, a restart, a way out of an arena): over the cap if need be, but one
 *   after another at `RATE_PER_S`, for a restart sends everybody back in the same seconds. Their place is held for `HOLD_MS`
 *   (`RESTART_HOLD_MS` after a restart), so the line does not get it in the meantime;
 * - everybody else by the line, first come first served, at the same rate, while there is room and the server is not short of breath
 *   (`strain`).
 *
 * The line is made of accounts: a reload keeps the place, a second tab shares it. A place lives as long as somebody asks after it:
 * `AWAY_MS` of silence gives it up.
 *
 * Pure: the clock is injected, and `snapshot` / `restore` carry the door over a restart (server.ts keeps them in `DATA_DIR/door.json`).
 * One process, one door: with `REDIS_URL` and several processes the cap counts for each.
 */

/** People let in per second, everybody together. A join costs the live server about a tenth of a second of its one thread. */
export const RATE_PER_S = 3;
/** So many may follow each other at once when nobody came for a while. */
export const BURST = 8;
/** Coming back within this time needs no place in the line. */
export const BACK_MS = 5 * 60_000;
/** How long the place of somebody who just left stays theirs (they already had 20 s of reconnection in the room). */
export const HOLD_MS = 40_000;
export const RESTART_HOLD_MS = 2 * 60_000;
/** A place nobody asked after for this long is given up. Browsers let a hidden tab speak once a minute. */
export const AWAY_MS = 2 * 60_000 + 30_000;
/** Let in, but not in the world yet: the seat runs out after 15 s, a slow computer asks again. */
export const ENTERING_MS = 30_000;
/** Asking again keeps that place, but not for ever: whoever has not come in by now stands in the line again. */
export const ENTERING_MAX_MS = 90_000;
/** Silent for this long, somebody in the line lets the ones behind go first (a closed tab holds nobody up); the place stays theirs. */
export const ASLEEP_MS = 70_000;
/** The estimate looks back this far, and says nothing before `ETA_MIN_SAMPLES` places came free. */
export const ETA_WINDOW_MS = 15 * 60_000;
export const ETA_MIN_SAMPLES = 3;
/** A snapshot older than this is another evening's. */
export const SNAPSHOT_MAX_AGE_MS = 15 * 60_000;

/** The one thread's share in use (0..1, smoothed over about ten seconds): from the first number on nobody new gets in, below the second again. */
export const STRAIN_CLOSE = 0.85;
export const STRAIN_OPEN = 0.7;
/**
 * The same for the longest pause of each second (ms, smoothed): a machine short of memory or disk is late without being busy. A busy
 * machine with a game that runs fine has pauses of 100 ms every second; a quarter of a second, every second, is what a player feels.
 */
export const LATE_CLOSE_MS = 250;
export const LATE_OPEN_MS = 120;
/** One long pause (garbage, a big save) is a hiccup: it counts for no more than this. */
const LATE_MAX_MS = 500;

export interface Waiting {
  readonly in: false;
  /** was in the world a moment ago: the place is kept, this is only the order of coming back */
  readonly returning: boolean;
  /** how many are before them */
  readonly ahead: number;
  /** how many wait in all, this one included */
  readonly waiting: number;
  /** seconds, or null when nobody can say yet */
  readonly etaS: number | null;
  /** ask again after so many seconds */
  readonly pollS: number;
}
export type Answer = { readonly in: true } | Waiting;

export interface DoorSnapshot {
  readonly at: number;
  readonly inside: readonly string[];
  readonly recent: readonly (readonly [id: string, leftAt: number])[];
  readonly line: readonly string[];
}

interface Recent {
  readonly leftAt: number;
  readonly holdUntil: number;
  /** their turn in the order of coming back */
  turnAt: number | null;
  /** the place went to the count of places that came free (`eta`) */
  freed: boolean;
}

export class Door {
  /** in the world, an arena, a dream or a den (mirrors the presence store) */
  private readonly inside = new Set<string>();
  private readonly entering = new Map<string, { readonly since: number; readonly until: number }>();
  private readonly recent = new Map<string, Recent>();
  /** id → when they last asked; insertion order is the order of the line */
  private readonly line = new Map<string, number>();
  /** when places came free for good, for the estimate */
  private freed: number[] = [];
  private readonly since: number;
  private tokens = BURST;
  private tokensAt: number;
  private load = 0;
  private late = 0;
  private shut = false;

  constructor(
    /** 0 = no cap, no line, no guard */
    readonly max: number,
    private readonly clock: () => number,
  ) {
    this.tokensAt = this.since = clock();
  }

  // ─── who is in ──────────────────────────────────────────────────────────────

  entered(id: string): void {
    if (this.max === 0) return;
    this.inside.add(id);
    this.entering.delete(id);
    this.recent.delete(id);
    this.line.delete(id);
  }

  left(id: string): void {
    if (!this.inside.delete(id)) return;
    const now = this.clock();
    this.recent.set(id, { leftAt: now, holdUntil: now + HOLD_MS, turnAt: null, freed: false });
  }

  // ─── the question ───────────────────────────────────────────────────────────

  ask(id: string, admin = false): Answer {
    if (this.max === 0 || this.inside.has(id)) return { in: true };
    const now = this.clock();
    this.sweep(now);
    const coming = this.entering.get(id);
    if (admin || (coming !== undefined && now - coming.since < ENTERING_MAX_MS)) return this.letIn(id, now);
    this.entering.delete(id);
    const back = this.recent.get(id);
    if (back !== undefined) {
      if (back.turnAt === null) {
        // a turn may lie in the future: the bucket goes below zero, and whoever comes next waits behind
        this.tokens -= 1;
        back.turnAt = this.tokens >= 0 ? now : now + (-this.tokens / RATE_PER_S) * 1000;
      }
      if (now >= back.turnAt) return this.letIn(id, now);
      const s = Math.max(1, Math.ceil((back.turnAt - now) / 1000));
      const others = [...this.recent.values()].filter((r) => r.turnAt !== null && r.turnAt > now);
      return { in: false, returning: true, ahead: others.filter((r) => r.turnAt! < back.turnAt!).length, waiting: others.length, etaS: s, pollS: s };
    }
    this.line.set(id, now);
    const { ahead, awake } = this.placeOf(id, now);
    if (awake < Math.min(this.room(), Math.floor(this.tokens))) {
      this.tokens -= 1;
      return this.letIn(id, now);
    }
    return { in: false, returning: false, ahead, waiting: this.line.size, etaS: this.eta(ahead), pollS: ahead < 5 ? 3 : Math.min(20, 5 + Math.floor(ahead / 10)) };
  }

  private letIn(id: string, now: number): Answer {
    this.line.delete(id);
    this.recent.delete(id);
    this.entering.set(id, { since: this.entering.get(id)?.since ?? now, until: now + ENTERING_MS });
    return { in: true };
  }

  /** How many stand before `id`, and how many of those are awake. */
  private placeOf(id: string, now: number): { ahead: number; awake: number } {
    let ahead = 0;
    let awake = 0;
    for (const [k, seen] of this.line) {
      if (k === id) break;
      ahead++;
      if (now - seen < ASLEEP_MS) awake++;
    }
    return { ahead, awake };
  }

  /** Places free for the line now: none while the server is short of breath. */
  private room(): number {
    return this.shut ? 0 : Math.max(0, this.max - this.taken());
  }

  /** In, on the way in, and held for whoever just left. */
  private taken(): number {
    const now = this.clock();
    let held = 0;
    for (const r of this.recent.values()) if (r.holdUntil > now) held++;
    return this.inside.size + this.entering.size + held;
  }

  /** From the pace places really came free at; no guess without one. While there is room, only the order of going in. */
  private eta(ahead: number): number | null {
    if (ahead < this.room()) return Math.max(1, Math.ceil((ahead + 1 - this.tokens) / RATE_PER_S));
    if (this.shut || this.freed.length < ETA_MIN_SAMPLES) return null;
    const spanS = Math.min(ETA_WINDOW_MS, this.clock() - this.since) / 1000;
    return Math.max(1, Math.ceil(((ahead + 1 - this.room()) * spanS) / this.freed.length));
  }

  private sweep(now: number): void {
    this.tokens = Math.min(BURST, this.tokens + ((now - this.tokensAt) / 1000) * RATE_PER_S);
    this.tokensAt = now;
    for (const [id, e] of this.entering) if (e.until <= now) this.entering.delete(id);
    for (const [id, r] of this.recent) {
      if (!r.freed && r.holdUntil <= now) {
        r.freed = true;
        this.freed.push(r.holdUntil);
      }
      if (now - r.leftAt >= BACK_MS) this.recent.delete(id);
    }
    for (const [id, seen] of this.line) if (now - seen >= AWAY_MS) this.line.delete(id);
    this.freed = this.freed.filter((t) => now - t < ETA_WINDOW_MS);
  }

  // ─── the guard ──────────────────────────────────────────────────────────────

  /** Once a second: the share of the thread in use since the last call, and its longest pause. True when the door opened or shut. */
  strain(busy: number, lateMs: number): boolean {
    this.load += (busy - this.load) * 0.2;
    this.late += (Math.min(LATE_MAX_MS, Math.max(0, lateMs)) - this.late) * 0.2;
    const was = this.shut;
    if (this.load > STRAIN_CLOSE || this.late > LATE_CLOSE_MS) this.shut = true;
    else if (this.load < STRAIN_OPEN && this.late < LATE_OPEN_MS) this.shut = false;
    return was !== this.shut;
  }

  get stats(): { max: number; inside: number; entering: number; held: number; waiting: number; shut: boolean; busy: number; lateMs: number } {
    this.sweep(this.clock());
    return {
      max: this.max,
      inside: this.inside.size,
      entering: this.entering.size,
      held: this.taken() - this.inside.size - this.entering.size,
      waiting: this.line.size,
      shut: this.shut,
      busy: Math.round(this.load * 100) / 100,
      lateMs: Math.round(this.late),
    };
  }

  // ─── over a restart ─────────────────────────────────────────────────────────

  snapshot(): DoorSnapshot {
    const now = this.clock();
    this.sweep(now);
    return {
      at: now,
      inside: [...this.inside, ...this.entering.keys()],
      recent: [...this.recent].map(([id, r]) => [id, r.leftAt] as const),
      line: [...this.line.keys()],
    };
  }

  /** Whoever was in comes back without a place in the line, their places held for a while; the line stands as it stood. */
  restore(s: DoorSnapshot): void {
    const now = this.clock();
    if (this.max === 0 || now - s.at > SNAPSHOT_MAX_AGE_MS) return;
    for (const id of s.inside) this.recent.set(id, { leftAt: now, holdUntil: now + RESTART_HOLD_MS, turnAt: null, freed: true });
    // somebody who left before the stop has the rest of their time, counted without the time the server was away
    for (const [id, leftAt] of s.recent) if (!this.recent.has(id)) this.recent.set(id, { leftAt: now - (s.at - leftAt), holdUntil: 0, turnAt: null, freed: true });
    for (const id of s.line) if (!this.recent.has(id)) this.line.set(id, now);
  }
}

/** A snapshot read back from disk, or null when it is not one. */
export function parseSnapshot(text: string): DoorSnapshot | null {
  try {
    const v = JSON.parse(text) as Partial<DoorSnapshot> | null;
    const ids = (x: unknown): x is string[] => Array.isArray(x) && x.every((i) => typeof i === 'string');
    if (v === null || typeof v !== 'object' || typeof v.at !== 'number' || !ids(v.inside) || !ids(v.line) || !Array.isArray(v.recent)) return null;
    if (!v.recent.every((r) => Array.isArray(r) && typeof r[0] === 'string' && typeof r[1] === 'number')) return null;
    return v as DoorSnapshot;
  } catch (_e) {
    return null;
  }
}
