/**
 * Who may speak, and what was said a moment ago.
 *
 * - `Mutes`: players an admin silenced until a time (persist `player_mutes`), kept per process like the bans and read
 *   again with them. A silenced player's chat, messages and guild message are refused; they play on.
 * - `RecentChat`: the last lines of everybody who spoke in the last half hour, in memory and nowhere else. World chat is
 *   never stored; when somebody is reported, the lines that made somebody do it go into the report.
 */
import type { Db, Repos } from '@ewa/persist';

export class Mutes {
  private until = new Map<string, number>();

  constructor(
    private readonly repos: Repos & { readonly db: Db },
    private readonly clock: () => number,
  ) {}

  /** When the player may speak again (ms), or null when nothing holds them. */
  mutedUntil(playerId: string): number | null {
    const at = this.until.get(playerId);
    return at !== undefined && at > this.clock() ? at : null;
  }

  set(playerId: string, until: number | null): void {
    if (until === null) this.until.delete(playerId);
    else this.until.set(playerId, until);
  }

  async refresh(): Promise<void> {
    const rows = await this.repos.db.transaction((tx) => this.repos.moderation.mutes(tx, new Date(this.clock())));
    this.until = new Map(rows.map((r) => [r.playerId, r.until.getTime()]));
  }
}

export const RECENT_LINES = 10;
export const RECENT_MS = 30 * 60_000;

export class RecentChat {
  private readonly by = new Map<string, { readonly at: number; readonly text: string }[]>();

  constructor(private readonly clock: () => number) {}

  said(playerId: string, text: string): void {
    const now = this.clock();
    const mine = this.by.get(playerId) ?? [];
    mine.push({ at: now, text });
    if (mine.length > RECENT_LINES) mine.shift();
    // the map keeps who spoke last at its end, so the ones to forget are at its front
    this.by.delete(playerId);
    this.by.set(playerId, mine);
    for (const [id, lines] of this.by) {
      if (now - lines.at(-1)!.at <= RECENT_MS) break;
      this.by.delete(id);
    }
  }

  of(playerId: string): readonly { readonly at: number; readonly text: string }[] {
    const now = this.clock();
    return (this.by.get(playerId) ?? []).filter((l) => now - l.at <= RECENT_MS);
  }
}

/** "for 12 more minutes", as the refused player reads it. */
export function muteText(untilMs: number, nowMs: number): string {
  const min = Math.max(1, Math.ceil((untilMs - nowMs) / 60_000));
  const left = min < 90 ? `${min} minute${min === 1 ? '' : 's'}` : min < 48 * 60 ? `${Math.round(min / 60)} hours` : `${Math.round(min / 1440)} days`;
  return `An admin has muted you. You can talk to others again in ${left}.`;
}
