/**
 * §30.7.4 distributed half of presence: every `enter` / `leave` / `setBattle` / `setTrade` on the process-local
 * `PresenceStore` also writes `ewa:presence:<playerId>` (90 s TTL, refreshed by the 30 s presence sweep), so REST on
 * any process answers `online / zoneId / inBattle` with one `get`. With `LocalPresence` the key lives in this
 * process and the store is the cache in front of it.
 *
 * The key/value store is structural (`PresenceKV`), so this wrapper stays free of Colyseus imports.
 */
import type { ZoneId } from '@ewa/content';
import type { PresenceEntry, PresenceFlag, PresenceStore } from './presenceStore';

export interface PresenceKV {
  setex(key: string, value: string, seconds: number): unknown;
  get(key: string): Promise<string | null | undefined> | string | null | undefined;
  del(key: string): unknown;
}

/** What any process can learn about a player from the mirror key. */
export interface RemotePresence {
  readonly roomId: string;
  readonly zoneId: ZoneId;
  readonly shard: number;
  readonly battleId: string | null;
  readonly tradeId: string | null;
  /** Arena PvP: `roomId` is an `arena` room (the player is outside the world) */
  readonly arena?: true;
  /** a battle tower run is held between fights (busy for the arena) */
  readonly tower?: true;
  /** a zone crossing is in flight (busy for the arena) */
  readonly crossing?: true;
  /** watching a cutscene (busy for invites, held in the match queues) */
  readonly scene?: true;
  /** the Dreamrift: `roomId` is a `dreamrift` room (the player is outside the world) */
  readonly dream?: true;
  /** the Giant Den: with `dream`, `roomId` is a `giantDen` room (outside the world like a dream) */
  readonly den?: true;
}

function remoteOf(e: { readonly roomId: string; readonly zoneId: ZoneId; readonly shard: number; readonly battleId: string | null; readonly tradeId: string | null; readonly arena?: unknown; readonly tower?: unknown; readonly crossing?: unknown; readonly scene?: unknown; readonly dream?: unknown; readonly den?: unknown }): RemotePresence {
  return {
    roomId: e.roomId,
    zoneId: e.zoneId,
    shard: e.shard,
    battleId: e.battleId,
    tradeId: e.tradeId,
    ...(e.arena === true ? { arena: true as const } : {}),
    ...(e.tower === true ? { tower: true as const } : {}),
    ...(e.crossing === true ? { crossing: true as const } : {}),
    ...(e.scene === true ? { scene: true as const } : {}),
    ...(e.dream === true ? { dream: true as const } : {}),
    ...(e.den === true ? { den: true as const } : {}),
  };
}

export const PRESENCE_TTL_S = 90;

export function presenceKey(playerId: string): string {
  return `ewa:presence:${playerId}`;
}

export class PresenceMirror {
  constructor(
    readonly store: PresenceStore,
    private readonly kv: PresenceKV,
  ) {}

  /** PresenceStore.enter + mirror write. Returns the previous entry when it was in ANOTHER room (caller kicks it). */
  enter(playerId: string, e: PresenceEntry): PresenceEntry | null {
    const prev = this.store.enter(playerId, e);
    this.write(playerId);
    return prev;
  }

  /** false when the player is in a different room now (stale leave — ignored, the newer key stays). */
  leave(playerId: string, roomId: string): boolean {
    const left = this.store.leave(playerId, roomId);
    if (left) void this.kv.del(presenceKey(playerId));
    return left;
  }

  setBattle(playerId: string, battleId: string | null): void {
    this.store.setBattle(playerId, battleId);
    this.write(playerId);
  }

  setTrade(playerId: string, tradeId: string | null): void {
    this.store.setTrade(playerId, tradeId);
    this.write(playerId);
  }

  setFlag(playerId: string, flag: PresenceFlag, on: boolean): void {
    this.store.setFlag(playerId, flag, on);
    this.write(playerId);
  }

  /** Rewrites the key of every present player (the 30 s presenceSweep keeps the 90 s TTL alive). */
  sweep(): void {
    for (const id of this.store.playerIds()) this.write(id);
  }

  /** Local entry first; otherwise the mirror key another process wrote. */
  async lookup(playerId: string): Promise<RemotePresence | null> {
    const local = this.store.get(playerId);
    if (local !== null) return remoteOf(local);
    const raw = await this.kv.get(presenceKey(playerId));
    if (typeof raw !== 'string' || raw.length === 0) return null;
    try {
      const v = JSON.parse(raw) as Partial<RemotePresence>;
      if (typeof v.roomId !== 'string' || typeof v.zoneId !== 'string') return null;
      return remoteOf({ ...v, roomId: v.roomId, zoneId: v.zoneId, shard: Number(v.shard ?? 0), battleId: v.battleId ?? null, tradeId: v.tradeId ?? null });
    } catch (_e) {
      return null;
    }
  }

  private write(playerId: string): void {
    const e = this.store.get(playerId);
    if (e === null) return;
    void this.kv.setex(presenceKey(playerId), JSON.stringify(remoteOf(e)), PRESENCE_TTL_S);
  }
}
