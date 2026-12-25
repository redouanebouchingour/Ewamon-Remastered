import { and, asc, desc, eq, gt, inArray, sql } from 'drizzle-orm';
import type { Tx } from '../db';
import { bounties, creatureInstances, guildMembers, guilds, playerMutes, playerReports, players, seasonLegends } from '../schema/index';
import type { ReportContext } from '../schema/index';

export interface Report {
  readonly id: number;
  readonly reporter: string;
  readonly target: string;
  readonly targetId: string;
  readonly kind: string;
  readonly note: string;
  readonly context: ReportContext;
  readonly at: Date;
  /** open reports on this player, by different people */
  readonly others: number;
}

/** What stands in for the name of a banned player where a name was written down (a season's first catch, a claimed bounty). */
export const NOBODY = 'a trainer';

/** Reports, mutes, and taking a banned player's name off the walls (migration "moderation"). Who may do what is the server's. */
export const moderationRepo = {
  /** A report, or the renewal of the reporter's open one on the same player. */
  async report(tx: Tx, r: { readonly reporterId: string; readonly targetId: string; readonly kind: string; readonly note: string; readonly context: ReportContext }, now: Date): Promise<void> {
    await tx
      .insert(playerReports)
      .values({ ...r, createdAt: now })
      .onConflictDoUpdate({ target: [playerReports.reporterId, playerReports.targetId], targetWhere: sql`status = 'open'`, set: { kind: r.kind, note: r.note, context: r.context, createdAt: now } });
  },

  /** The open reports, the player most people pointed at first, then the newest. */
  async open(tx: Tx, limit = 100): Promise<Report[]> {
    const rows = await tx.select().from(playerReports).where(eq(playerReports.status, 'open')).orderBy(desc(playerReports.createdAt), desc(playerReports.id)).limit(Math.min(500, Math.max(1, limit)));
    if (rows.length === 0) return [];
    const ids = [...new Set(rows.flatMap((r) => [r.reporterId, r.targetId]))];
    const names = new Map((await tx.select({ id: players.id, username: players.username }).from(players).where(inArray(players.id, ids))).map((p) => [p.id, p.username]));
    const count = new Map<string, number>();
    for (const r of rows) count.set(r.targetId, (count.get(r.targetId) ?? 0) + 1);
    return rows
      .map((r) => ({ id: r.id, reporter: names.get(r.reporterId) ?? '?', target: names.get(r.targetId) ?? '?', targetId: r.targetId, kind: r.kind, note: r.note, context: r.context, at: r.createdAt, others: count.get(r.targetId)! }))
      .sort((a, b) => b.others - a.others || b.at.getTime() - a.at.getTime());
  },

  /** Closes a report (and with `all`, every open one on the same player). Returns how many were closed. */
  async close(tx: Tx, id: number, by: string, all: boolean, now: Date): Promise<number> {
    const [one] = await tx.select({ targetId: playerReports.targetId }).from(playerReports).where(eq(playerReports.id, id)).limit(1);
    if (one === undefined) return 0;
    const rows = await tx
      .update(playerReports)
      .set({ status: 'closed', handledBy: by, handledAt: now })
      .where(and(eq(playerReports.status, 'open'), all ? eq(playerReports.targetId, one.targetId) : eq(playerReports.id, id)))
      .returning({ id: playerReports.id });
    return rows.length;
  },

  /** Silences a player until then; null lets them speak again. */
  async mute(tx: Tx, playerId: string, until: Date | null, reason: string, by: string, now: Date): Promise<void> {
    if (until === null) {
      await tx.delete(playerMutes).where(eq(playerMutes.playerId, playerId));
      return;
    }
    await tx
      .insert(playerMutes)
      .values({ playerId, until, reason, byId: by, at: now })
      .onConflictDoUpdate({ target: playerMutes.playerId, set: { until, reason, byId: by, at: now } });
  },

  /** Everybody who is silenced now. */
  async mutes(tx: Tx, now: Date): Promise<{ playerId: string; until: Date }[]> {
    return tx.select({ playerId: playerMutes.playerId, until: playerMutes.until }).from(playerMutes).where(gt(playerMutes.until, now));
  },

  /** Every nickname of a player's creatures goes back to the species' name. Returns how many there were. */
  async clearNicknames(tx: Tx, ownerId: string): Promise<number> {
    const rows = await tx
      .update(creatureInstances)
      .set({ nickname: null, version: sql`${creatureInstances.version} + 1` })
      .where(and(eq(creatureInstances.ownerId, ownerId), sql`${creatureInstances.nickname} is not null`))
      .returning({ id: creatureInstances.id });
    return rows.length;
  },

  /**
   * A banned player leaves their guild; a guild they led goes to its longest serving officer, else member, and ends
   * when nobody is left. Returns the guild's id (null: they were in none).
   */
  async leaveGuildFor(tx: Tx, playerId: string): Promise<string | null> {
    const [m] = await tx.select().from(guildMembers).where(eq(guildMembers.playerId, playerId)).limit(1);
    if (m === undefined) return null;
    const [g] = await tx.select().from(guilds).where(eq(guilds.id, m.guildId)).for('update');
    if (g === undefined) return null;
    await tx.delete(guildMembers).where(and(eq(guildMembers.guildId, g.id), eq(guildMembers.playerId, playerId)));
    if (g.leaderId !== playerId) return g.id;
    const [next] = await tx
      .select()
      .from(guildMembers)
      .where(eq(guildMembers.guildId, g.id))
      .orderBy(sql`${guildMembers.role} = 'officer' desc`, asc(guildMembers.joinedAt), asc(guildMembers.playerId))
      .limit(1);
    if (next === undefined) await tx.delete(guilds).where(eq(guilds.id, g.id));
    else {
      await tx.update(guilds).set({ leaderId: next.playerId }).where(eq(guilds.id, g.id));
      await tx.update(guildMembers).set({ role: 'leader' }).where(and(eq(guildMembers.guildId, g.id), eq(guildMembers.playerId, next.playerId)));
    }
    return g.id;
  },

  /** Writes `name` wherever this player's name was written down for others to read (a ban: `NOBODY`; its end: their own). */
  async writeName(tx: Tx, playerId: string, name: string): Promise<void> {
    await tx.update(seasonLegends).set({ playerName: name }).where(eq(seasonLegends.playerId, playerId));
    await tx.update(bounties).set({ claimerName: name }).where(eq(bounties.claimerId, playerId));
    await tx.update(bounties).set({ posterName: name }).where(eq(bounties.posterId, playerId));
    await tx.update(bounties).set({ targetName: name }).where(eq(bounties.targetId, playerId));
  },
};

export type ModerationRepo = typeof moderationRepo;
