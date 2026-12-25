/**
 * The pieces fair play stands on: a reward that fits as far as it fits, a creature read behind its owner's lock, a slot
 * asked again under it, and what was given and written counted from the rows.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { AnyDb } from '../src/db';
import { INVENTORY_MAX_QTY, inventoryRepo } from '../src/repos/inventory';
import { auditRepo } from '../src/repos/audit';
import { creatureRepo } from '../src/repos/creatures';
import { socialRepo } from '../src/repos/social';
import { T0, at, expectPersistError, mkCreature, mkPlayer, openTestDb } from './helpers';

let db: AnyDb;
beforeAll(async () => {
  db = await openTestDb();
});
afterAll(async () => {
  await db.close();
});

describe('InventoryRepo.grant', () => {
  it('fills a stack to its edge and never throws for a full one; a purchase still does', async () => {
    await db.transaction(async (tx) => {
      const p = await mkPlayer(tx);
      expect(await inventoryRepo.grant(tx, p, 'potion', 3)).toBe(3);
      expect(await inventoryRepo.grant(tx, p, 'potion', INVENTORY_MAX_QTY - 4)).toBe(INVENTORY_MAX_QTY - 1);
      expect(await inventoryRepo.grantMany(tx, p, { potion: 5, revive: 2 })).toEqual({ potion: INVENTORY_MAX_QTY, revive: 2 });
      expect(await inventoryRepo.grant(tx, p, 'crest_orb', 5_000)).toBe(INVENTORY_MAX_QTY);
      expect(await inventoryRepo.grant(tx, p, 'super', 0)).toBe(0);
      await expectPersistError('InventoryOverflow', () => inventoryRepo.add(tx, p, 'potion', 1));
      await expectPersistError('InvalidArgument', () => inventoryRepo.grant(tx, p, 'potion', -1));
      await expectPersistError('InvalidArgument', () => inventoryRepo.grant(tx, p, 'potion', 0.5));
    });
  });
});

describe('CreatureRepo.lockOwned / moveToSlot from', () => {
  it('gives the owner their creature, nobody else, and nothing that is on the market or at the Daycare', async () => {
    await db.transaction(async (tx) => {
      const [a, b] = [await mkPlayer(tx), await mkPlayer(tx)];
      await mkCreature(tx, a, { kind: 'party', index: 0 });
      const c = await mkCreature(tx, a, { kind: 'box', index: 0 });
      expect((await creatureRepo.lockOwned(tx, a, c.id))!.id).toBe(c.id);
      expect(await creatureRepo.lockOwned(tx, b, c.id)).toBeNull();
      await expectPersistError('InvalidSlot', () => creatureRepo.moveToSlot(tx, c.id, 'box', 'nextBox', ['listing']));
      await creatureRepo.moveToSlot(tx, c.id, 'listing', 'nextBox', ['party', 'box']);
      await expectPersistError('InvalidSlot', () => creatureRepo.lockOwned(tx, a, c.id));
      await expectPersistError('InvalidSlot', () => creatureRepo.moveToSlot(tx, c.id, 'party', 1, ['box']));
    });
  });
});

describe('counting from the rows', () => {
  it("adds up a player's own rows since a moment", async () => {
    await db.transaction(async (tx) => {
      const [a, b] = [await mkPlayer(tx), await mkPlayer(tx)];
      for (const [actorId, amount, when] of [[a, 100, T0], [a, 250, at(10)], [a, 50, at(20)], [b, 900, at(20)]] as const) await auditRepo.write(tx, { actorId, action: 'npc.giveMoney', subject: 'x', detail: { amount } }, when);
      await auditRepo.write(tx, { actorId: a, action: 'npc.takeMoney', subject: 'x', detail: { amount: 7 } }, at(20));
      expect(await auditRepo.tally(tx, a, 'npc.giveMoney', at(10))).toEqual({ n: 2, sum: 300 });
      expect(await auditRepo.tally(tx, a, 'npc.giveCreature', T0)).toEqual({ n: 0, sum: 0 });
    });
  });

  it('messages since the other last wrote back; who is blocked is out of the list', async () => {
    await db.transaction(async (tx) => {
      const [a, b] = [await mkPlayer(tx), await mkPlayer(tx)];
      for (let i = 0; i < 4; i++) await socialRepo.sendMessage(tx, a, b, `m${i}`, at(i));
      expect(await socialRepo.unanswered(tx, a, b, 10)).toBe(4);
      expect(await socialRepo.unanswered(tx, a, b, 3)).toBe(3);
      await socialRepo.sendMessage(tx, b, a, 'yes?', at(5));
      expect(await socialRepo.unanswered(tx, a, b, 10)).toBe(0);
      await socialRepo.sendMessage(tx, a, b, 'hi', at(6));
      expect(await socialRepo.unanswered(tx, a, b, 10)).toBe(1);
      expect(await socialRepo.conversations(tx, b, 10)).toHaveLength(1);
      expect(await socialRepo.unreadCounts(tx, b)).toEqual({ [a]: 5 });
      await socialRepo.block(tx, b, a, at(7));
      expect(await socialRepo.conversations(tx, b, 10)).toEqual([]);
      expect(await socialRepo.unreadCounts(tx, b)).toEqual({});
      expect(await socialRepo.conversations(tx, a, 10)).toHaveLength(1);
    });
  });
});
