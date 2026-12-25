/**
 * What the guilds in one room did this week (SPEC §3.36), read twice a minute with one query for everybody here: a member hears when their guild reached
 * a stage, wherever they are, and on the ground itself (`GUILD_GROUND`) every change is sent, so it grows while you stand there. Holds nothing that a
 * restart would miss.
 */
import { GUILD_GROUND, guildStage, guildWeek, guildWorkOf } from '@ewa/content';
import type { ZoneId } from '@ewa/content';
import type { Db, Repos } from '@ewa/persist';
import type { ServerMessage } from '@ewa/protocol';
import { builtBy } from '../game/guildWork';

export const GUILD_LOOK_MS = 20_000;

type GuildWorkMessage = Extract<ServerMessage, { type: 'guildWork' }>;
type GuildLeftMessage = Extract<ServerMessage, { type: 'guildLeft' }>;

export class GuildLook {
  private readonly told = new Map<string, { readonly guildId: string; readonly week: number; readonly points: number; readonly stage: number }>();
  private next = 0;
  private busy = false;
  private again = false;

  constructor(private readonly d: { readonly repos: Pick<Repos, 'guildWork'> & { readonly db: Db }; readonly zoneId: ZoneId; send(playerId: string, m: GuildWorkMessage | GuildLeftMessage): boolean }) {}

  due(now: number): boolean {
    return !this.busy && now >= this.next;
  }

  /** They came in or went: a page that starts anew has heard nothing yet, however well this room remembers them. */
  forget(playerId: string): void {
    this.told.delete(playerId);
  }

  /** `here`: who is in the room, and their guild; whoever was told of one and has none now hears that too. `force`: a look for somebody who just came in. */
  async look(now: number, here: ReadonlyMap<string, string>, force = false): Promise<void> {
    if (this.busy) {
      // the look under way began without them: another right after it
      if (force) this.again = true;
      return;
    }
    if (!force && now < this.next) return;
    this.next = now + GUILD_LOOK_MS;
    // (a connection gone for a moment: nobody to tell yet, so it waits here until they are back or gone for good, `forget`)
    for (const id of this.told.keys()) if (!here.has(id) && this.d.send(id, { type: 'guildLeft' })) this.told.delete(id);
    if (here.size === 0) return;
    this.busy = true;
    try {
      const week = guildWeek(now);
      const ground = this.d.zoneId === GUILD_GROUND.zoneId;
      const { totals, built } = await this.d.repos.db.transaction(async (tx) => {
        const ids = [...new Set(here.values())];
        const totals = await this.d.repos.guildWork.totals(tx, ids, week);
        const built = new Map<string, GuildWorkMessage['built']>();
        for (const id of ids) built.set(id, await builtBy(tx, this.d.repos, id));
        return { totals, built };
      });
      for (const [playerId, guildId] of here) {
        const points = totals.get(guildId) ?? 0;
        const stage = guildStage(points);
        const was = this.told.get(playerId);
        const known = was !== undefined && was.guildId === guildId && was.week === week;
        if (known && (ground ? was.points === points : was.stage === stage)) continue;
        const sent = this.d.send(playerId, { type: 'guildWork', week, work: guildWorkOf(guildId, week).id, points, stage, built: [...built.get(guildId)!], up: known && stage > was.stage });
        if (sent) this.told.set(playerId, { guildId, week, points, stage });
      }
    } finally {
      this.busy = false;
      if (this.again) this.next = 0;
      this.again = false;
    }
  }
}
