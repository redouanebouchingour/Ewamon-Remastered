/** Reports, mutes, and a guild that goes on without its leader (migration "moderation"). */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AnyDb } from '../src/db';
import { moderationRepo } from '../src/repos/moderation';
import { socialRepo } from '../src/repos/social';
import { T0, at, mkPlayer, openTestDb } from './helpers';

let db: AnyDb;
beforeAll(async () => {
  db = await openTestDb();
});
afterAll(async () => {
  await db.close();
});

describe('ModerationRepo', () => {
  it('a guild goes to the longest serving officer, then member, and ends with the last one', async () => {
    await db.transaction(async (tx) => {
      const [lead, m1, m2, m3] = [await mkPlayer(tx), await mkPlayer(tx), await mkPlayer(tx), await mkPlayer(tx)];
      const g = await socialRepo.createGuild(tx, { leaderId: lead, name: 'Left Behind', tag: 'LFT', cost: 0 }, T0);
      for (const [i, m] of [m1, m2, m3].entries()) await socialRepo.joinGuild(tx, g.id, m, at(i + 1));
      await socialRepo.setRole(tx, g.id, lead, m2, 'officer');
      expect(await moderationRepo.leaveGuildFor(tx, lead)).toBe(g.id);
      expect((await socialRepo.guildById(tx, g.id))!).toMatchObject({ leaderId: m2, memberCount: 3 });
      await moderationRepo.leaveGuildFor(tx, m2);
      expect((await socialRepo.guildById(tx, g.id))!.leaderId).toBe(m1);
      for (const m of [m3, m1]) await moderationRepo.leaveGuildFor(tx, m);
      expect(await socialRepo.guildById(tx, g.id)).toBeNull();
      expect(await moderationRepo.leaveGuildFor(tx, lead)).toBeNull();
    });
  });

  it('one open report a pair; closing one or all; a mute ends by itself', async () => {
    await db.transaction(async (tx) => {
      const [a, b, c, boss] = [await mkPlayer(tx), await mkPlayer(tx), await mkPlayer(tx), await mkPlayer(tx)];
      const context = { motto: '', guild: null, camp: null, nicknames: [], zoneId: null, chat: [], dms: [] };
      for (const reporterId of [a, a, b]) await moderationRepo.report(tx, { reporterId, targetId: c, kind: 'chat', note: '', context }, T0);
      await moderationRepo.report(tx, { reporterId: c, targetId: a, kind: 'other', note: 'revenge', context }, at(1));
      const open = (await moderationRepo.open(tx)).filter((r) => [a, c].includes(r.targetId));
      expect(open.map((r) => [r.targetId, r.others])).toEqual([[c, 2], [c, 2], [a, 1]]);
      expect(await moderationRepo.close(tx, open[0]!.id, boss, true, at(2))).toBe(2);
      expect(await moderationRepo.close(tx, open[0]!.id, boss, false, at(2))).toBe(0);
      expect((await moderationRepo.open(tx)).filter((r) => r.targetId === c)).toEqual([]);
      await moderationRepo.mute(tx, c, at(60_000), 'shouting', boss, T0);
      expect((await moderationRepo.mutes(tx, T0)).map((m) => m.playerId)).toContain(c);
      expect((await moderationRepo.mutes(tx, at(60_001))).map((m) => m.playerId)).not.toContain(c);
      await moderationRepo.mute(tx, c, null, '', boss, T0);
      expect((await moderationRepo.mutes(tx, T0)).map((m) => m.playerId)).not.toContain(c);
    });
  });
});
