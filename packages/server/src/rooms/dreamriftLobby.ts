/**
 * The Dreamrift lobby (protocol dreamrift.ts, `.design/dreamrift.md` §4): everything about a dream room before and
 * around it — opening a crew (a new `dreamrift` room with the leader's seat and a crew code), joining with a code, the
 * reload rejoin, and what the rest of the server asks (is this player held by a live dream? is a friend gathering?).
 *
 * Crew codes live in presence (`ewa:dream:code:<code>` → roomId, a short TTL the gathering room keeps refreshing and
 * drops at the start), so any process resolves them. A join's seat carries `joinAs` (the player id) in its
 * server-side options: the room's onAuth admits a new member only with it, only while gathering, only with room.
 */
import { randomInt, randomUUID } from 'node:crypto';
import { dreamZoneId } from '@ewa/content';
import { DREAMRIFT_CODE_ALPHABET, DREAMRIFT_CODE_LENGTH, DREAMRIFT_CREW_MAX } from '@ewa/protocol';
import type { DreamriftRestRefusal, SeatReservation } from '@ewa/protocol';
import type { Logger } from '../log';
import { createDreamRoom, reserveDreamSeat, zoneRoomById } from './matchmaking';
import type { PresenceKV, PresenceMirror } from './presenceMirror';

/** The phases in which a dream room still holds its crew (a reload rejoins it; its members are busy). */
export const DREAM_LIVE_PHASES: readonly string[] = ['gathering', 'floor', 'deep'];
/** How long a crew code resolves without a refresh (the gathering room refreshes it every DREAM_CODE_REFRESH_MS). */
export const DREAM_CODE_TTL_S = 120;
export const DREAM_CODE_REFRESH_MS = 30_000;

export function dreamCodeKey(code: string): string {
  return `ewa:dream:code:${code}`;
}

/** The dream room's listing metadata (rooms/DreamriftRoom.ts `setMetadata`). */
export interface DreamMeta {
  readonly runId: string;
  readonly code: string;
  readonly dayKey: string;
  readonly phase: string;
  /** crew size now */
  readonly crew: number;
  /** member player ids */
  readonly members: readonly string[];
  readonly leaderName: string;
  /** the floor the room stands on (its dream zone id) */
  readonly zoneId: string;
}

/** A new crew code (5 letters without look-alikes). */
export function newDreamCode(): string {
  let s = '';
  for (let i = 0; i < DREAMRIFT_CODE_LENGTH; i++) s += DREAMRIFT_CODE_ALPHABET[randomInt(DREAMRIFT_CODE_ALPHABET.length)];
  return s;
}

export interface DreamOpenRequest {
  readonly playerId: string;
  readonly name: string;
  readonly body: string;
  readonly dayKey: string;
  /** tests only (NODE_ENV=test): shrink the run (rooms/DreamriftRoom.ts `DreamTestOptions`) */
  readonly test?: Record<string, unknown>;
}

export interface DreamriftLobbyDeps {
  readonly clock: () => number;
  readonly log: Logger;
  readonly presenceMirror: PresenceMirror;
  readonly ticket: string;
}

type Refusal = { readonly ok: false; readonly refusal: DreamriftRestRefusal };
type Seated = { readonly ok: true; readonly seat: SeatReservation; readonly code: string; readonly roomId: string; readonly zoneId: string };

export class DreamriftLobby {
  constructor(
    private readonly kv: PresenceKV,
    private readonly deps: DreamriftLobbyDeps,
  ) {}

  /** The listing of a live dream room, or null. */
  private async liveListing(roomId: string): Promise<{ readonly roomId: string; readonly meta: DreamMeta } | null> {
    const room = await zoneRoomById(roomId);
    const meta = room?.metadata as Partial<DreamMeta> | undefined;
    if (room === null || meta?.phase === undefined || !DREAM_LIVE_PHASES.includes(meta.phase) || meta.code === undefined) return null;
    return { roomId: room.roomId, meta: meta as DreamMeta };
  }

  /** The dream room holding this player in a live phase (presence `dream`), or null. */
  async liveRoom(playerId: string): Promise<{ readonly roomId: string; readonly code: string; readonly phase: string; readonly zoneId: string } | null> {
    const p = await this.deps.presenceMirror.lookup(playerId);
    if (p === null || p.dream !== true || p.den === true) return null;
    const live = await this.liveListing(p.roomId);
    if (live === null || !live.meta.members.includes(playerId)) return null;
    return { roomId: live.roomId, code: live.meta.code, phase: live.meta.phase, zoneId: live.meta.zoneId ?? '' };
  }

  /** A friend gathering a crew right now (their room is gathering and has room), or null. */
  async gathering(playerId: string): Promise<{ readonly code: string; readonly crew: number } | null> {
    const live = await this.liveRoom(playerId);
    if (live === null || live.phase !== 'gathering') return null;
    const listing = await this.liveListing(live.roomId);
    if (listing === null || listing.meta.crew >= DREAMRIFT_CREW_MAX) return null;
    return { code: listing.meta.code, crew: listing.meta.crew };
  }

  /** A new crew: the room (this player its leader), the leader's seat and the code. */
  async open(req: DreamOpenRequest): Promise<Seated | null> {
    try {
      let code = newDreamCode();
      for (let i = 0; i < 12; i++) {
        const taken = await this.kv.get(dreamCodeKey(code));
        if (typeof taken !== 'string' || taken.length === 0) break;
        code = newDreamCode();
      }
      const room = await createDreamRoom({
        ticket: this.deps.ticket,
        runId: randomUUID(),
        code,
        dayKey: req.dayKey,
        leader: { playerId: req.playerId, name: req.name, body: req.body },
        ...(req.test !== undefined ? { test: req.test } : {}),
      });
      await this.kv.setex(dreamCodeKey(code), room.roomId, DREAM_CODE_TTL_S);
      const seat = await reserveDreamSeat(room, this.deps.ticket);
      return { ok: true, seat, code, roomId: room.roomId, zoneId: dreamZoneId(req.dayKey, 0) };
    } catch (e) {
      this.deps.log.error({ err: e }, 'dream room creation failed');
      return null;
    }
  }

  /** A seat in the gathering crew of `code` for a new member (`noCode`, `started`, `full`). */
  async join(playerId: string, code: string): Promise<Seated | Refusal> {
    const roomId = await this.kv.get(dreamCodeKey(code));
    if (typeof roomId !== 'string' || roomId.length === 0) return { ok: false, refusal: 'noCode' };
    const room = await zoneRoomById(roomId);
    const meta = room?.metadata as Partial<DreamMeta> | undefined;
    if (room === null || meta?.phase === undefined || meta.code !== code) return { ok: false, refusal: 'noCode' };
    if (meta.phase !== 'gathering') return { ok: false, refusal: 'started' };
    const zoneId = meta.zoneId ?? '';
    if ((meta.members ?? []).includes(playerId)) return { ok: true, seat: await reserveDreamSeat(room, this.deps.ticket), code, roomId: room.roomId, zoneId };
    if ((meta.crew ?? 0) >= DREAMRIFT_CREW_MAX) return { ok: false, refusal: 'full' };
    return { ok: true, seat: await reserveDreamSeat(room, this.deps.ticket, playerId), code, roomId: room.roomId, zoneId };
  }

  /** A fresh seat in the live dream room this player belongs to (a reload), or null. */
  async rejoin(playerId: string): Promise<Seated | null> {
    const live = await this.liveRoom(playerId);
    if (live === null) return null;
    const room = await zoneRoomById(live.roomId);
    if (room === null) return null;
    return { ok: true, seat: await reserveDreamSeat(room, this.deps.ticket), code: live.code, roomId: room.roomId, zoneId: live.zoneId };
  }
}
