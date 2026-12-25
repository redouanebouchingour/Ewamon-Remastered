/**
 * §30.2.6 capacity and sharding — shared by `POST /zone/enter` and the room's handover (§30.2.7 step 2).
 *
 * Join tickets (IMPLEMENTATION-NOTES R2): every seat the server reserves carries `ticket` (a per-process
 * random secret) in its join options. Seat-reservation options never reach the client (`ISeatReservation`
 * has no options), and `ZoneRoom.onCreate`/`onAuth` refuse options without the ticket — so Colyseus' own
 * `/matchmake/*` HTTP routes cannot create shards or join rooms behind the REST gate checks.
 */
import { matchMaker } from '@colyseus/core';
import type { ZoneId } from '@ewa/content';
import type { ArenaDifficulty, ArenaKind, ArenaSeatView, SeatReservation } from '@ewa/protocol';
import { DEN_ROOM } from '@ewa/protocol';

export const ZONE_ROOM = 'zone';

export interface ZoneSeatOptions {
  readonly zoneId: ZoneId;
  readonly shard: number;
  readonly ticket: string;
  readonly handover?: { readonly fromRoomId: string; readonly x: number; readonly z: number };
  /** the tab is from before a release and does not know it (`POST /zone/enter` without `build`): the room tells it once */
  readonly oldTab?: true;
}

type RoomCache = Awaited<ReturnType<typeof matchMaker.createRoom>>;

/** zone → the last pick in line: one at a time per zone in-process, or two players at an empty zone each open shard 0 */
const line = new Map<ZoneId, Promise<unknown>>();

function inLine<T>(zoneId: ZoneId, run: () => Promise<T>): Promise<T> {
  const before = line.get(zoneId) ?? Promise.resolve();
  const p = before.then(run, run);
  line.set(zoneId, p);
  const done = (): void => {
    if (line.get(zoneId) === p) line.delete(zoneId);
  };
  p.then(done, done);
  return p;
}

/**
 * Steps 1 and 2: the room with space that holds most of `friends` (room ids, one entry per friend), else the lowest
 * shard with space, else a new shard (max + 1).
 */
async function pick(zoneId: ZoneId, ticket: string, friends: readonly string[]): Promise<RoomCache> {
  const rooms = (await matchMaker.query({ name: ZONE_ROOM, zoneId } as never)) as RoomCache[];
  const shard = (r: RoomCache): number => Number(r.metadata?.shard ?? 0);
  const holds = (r: RoomCache): number => friends.filter((id) => id === r.roomId).length;
  const open = rooms.filter((r) => r.clients < r.maxClients && r.locked !== true).sort((a, b) => holds(b) - holds(a) || shard(a) - shard(b));
  if (open.length > 0) return open[0]!;
  return matchMaker.createRoom(ZONE_ROOM, { zoneId, shard: rooms.reduce((m, r) => Math.max(m, shard(r)), -1) + 1, ticket });
}

export function pickZoneRoom(zoneId: ZoneId, ticket: string, friends: readonly string[] = []): Promise<RoomCache> {
  return inLine(zoneId, () => pick(zoneId, ticket, friends));
}

/** How often a seat is looked for again when the picked room filled up in between (another process, a returning player). */
const SEAT_TRIES = 3;

/** Steps 1 to 3 in one go: a room of the zone and a seat in it. */
export function takeZoneSeat(zoneId: ZoneId, ticket: string, opts: { readonly friends?: readonly string[]; readonly handover?: ZoneSeatOptions['handover']; readonly oldTab?: true } = {}): Promise<SeatReservation> {
  return inLine(zoneId, async () => {
    for (let i = 1; ; i++) {
      const room = await pick(zoneId, ticket, opts.friends ?? []);
      try {
        return await reserveZoneSeat(room, { zoneId, shard: Number(room.metadata?.shard ?? 0), ticket, ...(opts.handover !== undefined ? { handover: opts.handover } : {}), ...(opts.oldTab === true ? { oldTab: true as const } : {}) });
      } catch (e) {
        if (i >= SEAT_TRIES) throw e;
      }
    }
  });
}

/** The listing of one live room (any process), or null — a reload mid-battle rejoins the battle's own room (P3). */
export async function zoneRoomById(roomId: string): Promise<RoomCache | null> {
  const room = (await matchMaker.getRoomById(roomId)) as RoomCache | undefined | null;
  return room ?? null;
}

/** The room itself when it runs in this process, else null. */
export function localRoom(roomId: string): unknown {
  return matchMaker.getLocalRoomById(roomId) ?? null;
}

/** Step 3: reserve a seat; the whole ISeatReservation goes to the client unchanged. */
export async function reserveZoneSeat(room: RoomCache, opts: ZoneSeatOptions): Promise<SeatReservation> {
  const seat = await matchMaker.reserveSeatFor(room, opts, null);
  return { ...seat };
}

// ─── Arena PvP (rooms/ArenaRoom.ts) ─────────────────────────────────────────────────────────────────────────────────

export const ARENA_ROOM = 'arena';

/** One arena match: who fights, at which level, under which rules. The `arena` room is created per match. */
export interface ArenaMatch {
  readonly matchId: string;
  readonly kind: ArenaKind;
  /** ARENA_LEVEL, or null = each creature's own level */
  readonly level: number | null;
  /** the human seats in side order (side 0 = the longer-waiting player / the inviter); training: one */
  readonly players: readonly ArenaSeatView[];
  readonly training?: { readonly difficulty: ArenaDifficulty };
  /** the daily challenge: the UTC day whose puzzle this is (the teams and the seed come from it) */
  readonly daily?: { readonly dayKey: string };
  /** `cup`: the cup in force when the match was made */
  readonly cupId?: string;
  /** server clock ms the match was made (the cup week, the arrival window) */
  readonly createdAt: number;
}

/** Creates the match's `arena` room (server ticket) and reserves one seat per human player (playerId → seat). */
export async function openArenaRoom(match: ArenaMatch, ticket: string): Promise<{ readonly roomId: string; readonly seats: ReadonlyMap<string, SeatReservation> }> {
  const room = await matchMaker.createRoom(ARENA_ROOM, { ticket, match });
  const seats = new Map<string, SeatReservation>();
  for (const p of match.players) seats.set(p.playerId, await reserveArenaSeat(room, ticket));
  return { roomId: room.roomId, seats };
}

/** A seat in a live arena room (the match's players are checked by the room's onAuth when it is consumed). */
export async function reserveArenaSeat(room: RoomCache, ticket: string): Promise<SeatReservation> {
  const seat = await matchMaker.reserveSeatFor(room, { ticket }, null);
  return { ...seat };
}

// ─── the Dreamrift (rooms/DreamriftRoom.ts) ─────────────────────────────────────────────────────────────────────────

export { DREAMRIFT_ROOM } from '@ewa/protocol';

/** Creates a `dreamrift` room (the server ticket rides the create options; see DreamriftRoom.onCreate). */
export async function createDreamRoom(options: Record<string, unknown>): Promise<RoomCache> {
  return matchMaker.createRoom('dreamrift', options);
}

/** A seat in a dream room; `joinAs` (a player id) admits a new crew member while it gathers (checked in onAuth). */
export async function reserveDreamSeat(room: RoomCache, ticket: string, joinAs?: string): Promise<SeatReservation> {
  const seat = await matchMaker.reserveSeatFor(room, { ticket, ...(joinAs !== undefined ? { joinAs } : {}) }, null);
  return { ...seat };
}

// ─── the Giant Den (rooms/DenRoom.ts) ───────────────────────────────────────────────────────────────────────────────

/** Creates a `giantDen` room (the server ticket rides the create options; see DenRoom.onCreate). */
export async function createDenRoom(options: Record<string, unknown>): Promise<RoomCache> {
  return matchMaker.createRoom(DEN_ROOM, options);
}

/** A seat in a den room; `joinAs` admits a new crew member while it gathers. */
export async function reserveDenSeat(room: RoomCache, ticket: string, joinAs?: string): Promise<SeatReservation> {
  const seat = await matchMaker.reserveSeatFor(room, { ticket, ...(joinAs !== undefined ? { joinAs } : {}) }, null);
  return { ...seat };
}
