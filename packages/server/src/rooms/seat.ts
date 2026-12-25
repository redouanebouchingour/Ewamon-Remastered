/**
 * One player, one seat. Whatever sends a player out of a room goes over `KICK_TOPIC`, to every room of every kind: they
 * joined another room (`exceptRoomId`), a ban, an admin's kick (`notice`), a new password.
 *
 * A seat the server closed stays closed: its messages are dropped from that moment (a socket takes up to half a minute
 * to be gone, and the client chooses the close code), and a place that was being kept for a dropped connection is given
 * up at once, so nobody comes back in on an old reconnection token.
 */
export const KICK_TOPIC = 'ewa:kick';

export interface KickPush {
  readonly playerId: string;
  /** the room they are in now: it keeps them */
  readonly exceptRoomId?: string;
  /** an admin's words, shown before the door closes */
  readonly notice?: string;
}

/** What `allowReconnection` gives back, as far as it is needed here. */
export interface Reconnection {
  readonly reject: (reason?: unknown) => unknown;
  then(onFulfilled?: (value: unknown) => unknown, onRejected?: (reason: unknown) => unknown): Promise<unknown>;
}

/** The places kept for connections that dropped. */
export class HeldSeats {
  private readonly held = new Map<string, Reconnection>();

  keep(playerId: string, r: Reconnection): void {
    this.held.set(playerId, r);
    const over = (): void => {
      if (this.held.get(playerId) === r) this.held.delete(playerId);
    };
    void r.then(over, over);
  }

  /** Gives the place up now (the room's `onLeave` follows). False when none was kept. */
  drop(playerId: string): boolean {
    const r = this.held.get(playerId);
    if (r === undefined) return false;
    this.held.delete(playerId);
    r.reject(new Error('seat closed'));
    return true;
  }
}
