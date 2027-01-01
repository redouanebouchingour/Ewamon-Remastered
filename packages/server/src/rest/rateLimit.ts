/**
 * §30.6.4 Rate limits — pure sliding windows with an injected clock. One table (`LIMITS`) holds every REST
 * and room limit. Room messages use a per-client `RateLimiterState` kept in `userData`; REST uses a
 * `RateLimiter` keyed by scope (ip or playerId): `localRateLimiter` in-process, `presenceRateLimiter`
 * cluster-wide through Colyseus `Presence` when Redis is configured.
 *
 * No Colyseus, DB or wall-clock import (NON-NEGOTIABLE 12): `Presence` is a structural type here.
 */

export interface Limit {
  readonly max: number;
  readonly windowMs: number;
}

export const LIMITS = {
  // the per-IP rows leave room for one address shared by many players (a school, a mobile carrier's NAT): a whole class
  // signs up in one lesson, and every player refreshes once per 15 min and once per page load
  register: { max: 60, windowMs: 3_600_000 }, // per IP
  login: { max: 10, windowMs: 900_000 }, // per username_lower and address: a wrong password, again and again
  loginName: { max: 100, windowMs: 900_000 }, // per username_lower over every address: the guard on one account's password
  loginIp: { max: 150, windowMs: 900_000 }, // per IP
  refresh: { max: 600, windowMs: 900_000 }, // per IP
  // Phase C6 email routes
  forgot: { max: 20, windowMs: 3_600_000 }, // POST /auth/forgot per IP (429 when exceeded)
  forgotEmail: { max: 3, windowMs: 3_600_000 }, // reset mails per address: over it the 204 is answered but nothing is sent
  emailToken: { max: 100, windowMs: 900_000 }, // POST /auth/reset + /auth/verify per IP
  resend: { max: 3, windowMs: 3_600_000 }, // POST /auth/resend per player
  listing: { max: 5, windowMs: 3_600_000 }, // per player (MARKET.listMaxPerHour)
  bid: { max: 30, windowMs: 3_600_000 }, // per player (MARKET.bidMaxPerHour)
  message: { max: 20, windowMs: 60_000 }, // DMs per player
  friendReq: { max: 20, windowMs: 3_600_000 },
  block: { max: 100, windowMs: 3_600_000 }, // POST /social/block: whoever needs it often needs it most
  report: { max: 10, windowMs: 3_600_000 }, // POST /social/report per player
  deleteAccount: { max: 10, windowMs: 900_000 }, // POST /me/delete per player: each one is a try at the password
  feedback: { max: 10, windowMs: 3_600_000 }, // POST /feedback per player
  clientError: { max: 120, windowMs: 3_600_000 }, // POST /client-errors per IP: a class of thirty behind one address with a few faults each
  arrival: { max: 120, windowMs: 3_600_000 }, // POST /arrivals per IP: a school or a phone network behind one address
  guildOp: { max: 10, windowMs: 60_000 },
  restRead: { max: 240, windowMs: 60_000 }, // every GET, per player
  restWrite: { max: 60, windowMs: 60_000 }, // every other POST, per player
  replay: { max: 60, windowMs: 60_000 }, // GET /replay/:token per IP (public, no account)
  weather: { max: 20, windowMs: 60_000 }, // GET /weather/cities per player (each one an Open-Meteo request)
  npcMemory: { max: 12, windowMs: 60_000 }, // POST /npc/memory per player (one per ended conversation)
  journal: { max: 12, windowMs: 60_000 }, // POST /journal/day/:day per player (a day's entry, rewritten now and then)
  llm: { max: 30, windowMs: 60_000 }, // GET /npc/llm/gate per player (each one a call to the NPC model)
  openRun: { max: 6, windowMs: 60_000 }, // POST /dreamrift/open and /den/open per player: each one a room with a floor of its own
  start: { max: 10, windowMs: 3_600_000 }, // POST /start per player (it can succeed once)
  // room messages (per client), from the spine §4.3
  input: { max: 30, windowMs: 1_000 },
  emote: { max: 1, windowMs: 1_500 },
  chat: { max: 4, windowMs: 4_000 },
  interact: { max: 4, windowMs: 1_000 },
  engageSpawn: { max: 2, windowMs: 1_000 },
  battleAction: { max: 4, windowMs: 1_000 },
  /**
   * Phase D6: a doubles battle's position-1 `battleAction` counts in its own window, so the two per-turn actions a
   * client sends back to back (one burst, one timestamp) never starve each other. Used only when the sender is in a
   * doubles battle and names `pos: 1`; singles traffic stays on `battleAction` alone (4 / 1 s, unchanged).
   */
  battleActionPos1: { max: 4, windowMs: 1_000 },
  battleResync: { max: 4, windowMs: 1_000 },
  challenge: { max: 3, windowMs: 5_000 },
  tradeRequest: { max: 3, windowMs: 5_000 },
  raid: { max: 4, windowMs: 1_000 },
  /** Phase C3 fast travel (the 3 s server cooldown answers anything faster with `cooldown`) */
  fastTravel: { max: 4, windowMs: 1_000 },
  /** Phase D9: one Old Rod cast per 1.5 s (protocol CLIENT_MESSAGE_LIMITS.fish) */
  fish: { max: 1, windowMs: 1_500 },
  /** Phase D13: ranked queue join / leave (protocol CLIENT_MESSAGE_LIMITS.rankedQueue) */
  rankedQueue: { max: 4, windowMs: 5_000 },
  /** camp bases: a claim or a raid on the camp here, one per 2 s (protocol CLIENT_MESSAGE_LIMITS.camp) */
  camp: { max: 1, windowMs: 2_000 },
  /** cutscenes: on / off (protocol CLIENT_MESSAGE_LIMITS.sceneState) */
  sceneState: { max: 8, windowMs: 5_000 },
  /** the ring anvil: a quick hand is five blows and three breaths in a second, and none of them may be lost (protocol CLIENT_MESSAGE_LIMITS.ringForge) */
  ringForge: { max: 10, windowMs: 1_000 },
  /** the night line (protocol CLIENT_MESSAGE_LIMITS.nightLine) */
  nightLine: { max: 4, windowMs: 1_000 },
  /** the walk home (protocol CLIENT_MESSAGE_LIMITS.homeward) */
  homeward: { max: 4, windowMs: 1_000 },
  /** every room message the spine gives no row (challengeReply, trade*, handoverAck): the generic 4 / 1 s of protocol's CLIENT_MESSAGE_LIMITS */
  roomOther: { max: 4, windowMs: 1_000 },
} as const satisfies Record<string, Limit>;

export type LimitKey = keyof typeof LIMITS;

export interface RateLimiterState {
  /** key -> sorted timestamps within the window */
  readonly windows: Map<string, number[]>;
  /** key -> timestamp of the last `rateLimited` notification (one per window) */
  readonly notified: Map<string, number>;
}

export function createLimiterState(): RateLimiterState {
  return { windows: new Map(), notified: new Map() };
}

function prune(ts: number[], now: number, windowMs: number): void {
  let drop = 0;
  while (drop < ts.length && ts[drop]! <= now - windowMs) drop++;
  if (drop > 0) ts.splice(0, drop);
}

/** true = allowed (timestamp recorded); false = over limit (not recorded). Prunes timestamps older than windowMs. */
export function allow(s: RateLimiterState, key: LimitKey, now: number, limit: Limit = LIMITS[key]): boolean {
  let ts = s.windows.get(key);
  if (ts === undefined) {
    ts = [];
    s.windows.set(key, ts);
  }
  prune(ts, now, limit.windowMs);
  if (ts.length >= limit.max) return false;
  ts.push(now);
  return true;
}

/**
 * After a refusal: true exactly once per window per key, so the room sends ONE `error { code: 'rateLimited' }`
 * per window and drops the rest silently (§30.6.4, NON-NEGOTIABLE 10).
 */
export function shouldNotify(s: RateLimiterState, key: LimitKey, now: number, limit: Limit = LIMITS[key]): boolean {
  const last = s.notified.get(key);
  if (last !== undefined && now - last < limit.windowMs) return false;
  s.notified.set(key, now);
  return true;
}

/** Remaining ms until the oldest timestamp leaves the window (for `retry-after`). */
export function retryAfterMs(s: RateLimiterState, key: LimitKey, now: number, limit: Limit = LIMITS[key]): number {
  const ts = s.windows.get(key);
  if (ts === undefined || ts.length === 0) return 0;
  return Math.max(0, ts[0]! + limit.windowMs - now);
}

/**
 * The scope an address counts under: an IPv6 address by its /64 (one subscriber holds all of it, so a limit per address
 * would be none), an IPv4-mapped one as IPv4, anything else as it is.
 */
export function ipScope(ip: string): string {
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(ip);
  if (mapped !== null) return mapped[1]!;
  if (!ip.includes(':')) return ip;
  const [head = '', tail] = ip.toLowerCase().split('%')[0]!.split('::');
  const left = head === '' ? [] : head.split(':');
  const right = tail === undefined || tail === '' ? [] : tail.split(':');
  const groups = tail === undefined ? left : [...left, ...Array<string>(Math.max(0, 8 - left.length - right.length)).fill('0'), ...right];
  return groups.slice(0, 4).map((g) => g.replace(/^0+(?=.)/, '')).join(':');
}

/**
 * The address a socket comes from: the last hop of `X-Forwarded-For`, the one our own proxy (Caddy) wrote. Colyseus'
 * `context.ip` believes `X-Real-IP` first, which Caddy passes on as the client sent it, so anyone could count as
 * somebody else.
 */
export function socketIp(context: { readonly headers: Headers; readonly ip?: string | undefined }): string {
  const hop = context.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim();
  return ipScope(hop !== undefined && hop !== '' ? hop : (context.ip ?? ''));
}

export interface RateLimiter {
  /** scope = ip or playerId */
  allow(scope: string, key: LimitKey, now?: number): Promise<boolean>;
}

/** In-process `Map<scope, RateLimiterState>`, swept every 60 s by the caller (`sweep`). */
export function localRateLimiter(clock: () => number): RateLimiter & { sweep(now?: number): number; readonly size: number } {
  const scopes = new Map<string, RateLimiterState>();
  return {
    async allow(scope, key, now = clock()) {
      let s = scopes.get(scope);
      if (s === undefined) {
        s = createLimiterState();
        scopes.set(scope, s);
      }
      return allow(s, key, now);
    },
    /** Drops scopes whose every window is empty. Returns the number removed. */
    sweep(now = clock()) {
      let removed = 0;
      for (const [scope, s] of scopes) {
        let live = false;
        for (const [key, ts] of s.windows) {
          prune(ts, now, LIMITS[key as LimitKey]?.windowMs ?? 0);
          if (ts.length > 0) live = true;
        }
        if (!live) {
          scopes.delete(scope);
          removed++;
        }
      }
      return removed;
    },
    get size() {
      return scopes.size;
    },
  };
}

/** The slice of Colyseus `Presence` this module needs (structural — no Colyseus import). */
export interface CounterPresence {
  hincrbyex(key: string, field: string, value: number, expireInSeconds: number): Promise<number>;
  hgetall(key: string): Promise<{ [key: string]: string }>;
}

/**
 * Cluster-wide limiter: fixed 1 s sub-buckets in one hash per (scope, key), summed over the window.
 * Slightly more permissive than the sliding window at bucket edges (≤ 1 s of slack), which the spec accepts.
 */
export function presenceRateLimiter(p: CounterPresence, clock: () => number): RateLimiter {
  return {
    async allow(scope, key, now = clock()) {
      const limit = LIMITS[key];
      const hashKey = `ewa:rl:${scope}:${key}`;
      const bucket = Math.floor(now / 1000);
      const oldest = Math.floor((now - limit.windowMs) / 1000);
      const ttl = Math.ceil(limit.windowMs / 1000) + 1;
      // counted first and read after, so a hundred at the same instant are a hundred; one too many is taken off again
      await p.hincrbyex(hashKey, String(bucket), 1, ttl);
      const all = await p.hgetall(hashKey);
      let sum = 0;
      for (const [field, v] of Object.entries(all ?? {})) {
        if (Number(field) > oldest) sum += Number(v);
      }
      if (sum <= limit.max) return true;
      await p.hincrbyex(hashKey, String(bucket), -1, ttl);
      return false;
    },
  };
}
