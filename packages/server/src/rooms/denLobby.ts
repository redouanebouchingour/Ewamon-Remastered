/**
 * The Giant Den lobby (protocol giantDen.ts, spec §30.4.12): opening a crew (a new `giantDen` room with the leader's
 * seat and a crew code), joining with a code, the reload rejoin, and who a live den holds. The Dreamrift lobby's
 * pattern (rooms/dreamriftLobby.ts) with its own presence keys (`ewa:den:code:<code>`) and the presence flag `den`
 * beside `dream` (a den is outside the world like a dream; the Dreamrift lobby skips it).
 */
import { randomUUID } from 'node:crypto';
import { denKeyOf, denPlan, denWeek } from '@ewa/content';
import { fnv1a32 } from '@ewa/core';
import { DEN_CREW_MAX } from '@ewa/protocol';
import type { DenRestRefusal, SeatReservation } from '@ewa/protocol';
import type { Logger } from '../log';
import { newDreamCode } from './dreamriftLobby';
import { createDenRoom, reserveDenSeat, zoneRoomById } from './matchmaking';
import type { PresenceKV, PresenceMirror } from './presenceMirror';

/** The phases in which a den room still holds its crew (a reload rejoins it; its members are busy). */
export const DEN_LIVE_PHASES: readonly string[] = ['gathering', 'fork', 'chamber'];
export const DEN_CODE_TTL_S = 120;
export const DEN_CODE_REFRESH_MS = 30_000;

export function denCodeKey(code: string): string {
  return `ewa:den:code:${code}`;
}

/** The den room's listing metadata (rooms/DenRoom.ts `setMetadata`). */
export interface DenMeta {
  readonly runId: string;
  readonly code: string;
  readonly week: number;
  readonly phase: string;
  readonly crew: number;
  readonly members: readonly string[];
  readonly leaderName: string;
  /** the chamber floor the room stands on */
  readonly zoneId: string;
}

export interface DenOpenRequest {
  readonly playerId: string;
  readonly name: string;
  readonly body: string;
  readonly now: number;
  /** tests only (NODE_ENV=test): shrink the run (rooms/DenRoom.ts `DenTestOptions`) */
  readonly test?: Record<string, unknown>;
}

export interface DenLobbyDeps {
  readonly clock: () => number;
  readonly log: Logger;
  readonly presenceMirror: PresenceMirror;
  readonly ticket: string;
}

type Refusal = { readonly ok: false; readonly refusal: DenRestRefusal };
type Seated = { readonly ok: true; readonly seat: SeatReservation; readonly code: string; readonly roomId: string; readonly zoneId: string };

export class DenLobby {
  constructor(
    private readonly kv: PresenceKV,
    private readonly deps: DenLobbyDeps,
  ) {}

  private async liveListing(roomId: string): Promise<{ readonly roomId: string; readonly meta: DenMeta } | null> {
    const room = await zoneRoomById(roomId);
    const meta = room?.metadata as Partial<DenMeta> | undefined;
    if (room === null || meta?.phase === undefined || !DEN_LIVE_PHASES.includes(meta.phase) || meta.code === undefined || meta.week === undefined) return null;
    return { roomId: room.roomId, meta: meta as DenMeta };
  }

  /** The den room holding this player in a live phase (presence `den`), or null. */
  async liveRoom(playerId: string): Promise<{ readonly roomId: string; readonly code: string; readonly phase: string; readonly zoneId: string } | null> {
    const p = await this.deps.presenceMirror.lookup(playerId);
    if (p === null || p.den !== true) return null;
    const live = await this.liveListing(p.roomId);
    if (live === null || !live.meta.members.includes(playerId)) return null;
    return { roomId: live.roomId, code: live.meta.code, phase: live.meta.phase, zoneId: live.meta.zoneId };
  }

  /** A friend gathering a den crew right now, or null. */
  async gathering(playerId: string): Promise<{ readonly code: string; readonly crew: number } | null> {
    const live = await this.liveRoom(playerId);
    if (live === null || live.phase !== 'gathering') return null;
    const listing = await this.liveListing(live.roomId);
    if (listing === null || listing.meta.crew >= DEN_CREW_MAX) return null;
    return { code: listing.meta.code, crew: listing.meta.crew };
  }

  async open(req: DenOpenRequest): Promise<Seated | null> {
    try {
      let code = newDreamCode();
      for (let i = 0; i < 12; i++) {
        const taken = await this.kv.get(denCodeKey(code));
        if (typeof taken !== 'string' || taken.length === 0) break;
        code = newDreamCode();
      }
      const runId = randomUUID();
      const key = denKeyOf(fnv1a32(`giantden:${runId}`));
      const week = denWeek(req.now);
      const room = await createDenRoom({
        ticket: this.deps.ticket,
        runId,
        code,
        key,
        week,
        leader: { playerId: req.playerId, name: req.name, body: req.body },
        ...(req.test !== undefined ? { test: req.test } : {}),
      });
      await this.kv.setex(denCodeKey(code), room.roomId, DEN_CODE_TTL_S);
      const seat = await reserveDenSeat(room, this.deps.ticket);
      return { ok: true, seat, code, roomId: room.roomId, zoneId: denPlan(key, week).chambers[0]! };
    } catch (e) {
      this.deps.log.error({ err: e }, 'den room creation failed');
      return null;
    }
  }

  async join(playerId: string, code: string): Promise<Seated | Refusal> {
    const roomId = await this.kv.get(denCodeKey(code));
    if (typeof roomId !== 'string' || roomId.length === 0) return { ok: false, refusal: 'noCode' };
    const room = await zoneRoomById(roomId);
    const meta = room?.metadata as Partial<DenMeta> | undefined;
    if (room === null || meta?.phase === undefined || meta.code !== code) return { ok: false, refusal: 'noCode' };
    if (meta.phase !== 'gathering') return { ok: false, refusal: 'started' };
    const zoneId = meta.zoneId ?? '';
    if ((meta.members ?? []).includes(playerId)) return { ok: true, seat: await reserveDenSeat(room, this.deps.ticket), code, roomId: room.roomId, zoneId };
    if ((meta.crew ?? 0) >= DEN_CREW_MAX) return { ok: false, refusal: 'full' };
    return { ok: true, seat: await reserveDenSeat(room, this.deps.ticket, playerId), code, roomId: room.roomId, zoneId };
  }

  async rejoin(playerId: string): Promise<Seated | null> {
    const live = await this.liveRoom(playerId);
    if (live === null) return null;
    const room = await zoneRoomById(live.roomId);
    if (room === null) return null;
    return { ok: true, seat: await reserveDenSeat(room, this.deps.ticket), code: live.code, roomId: room.roomId, zoneId: live.zoneId };
  }
}
