import { and, eq, isNotNull, or, sql } from 'drizzle-orm';
import type { Tx } from '../db';
import { bids, bounties, creatureInstances, ghostBattles, listings, players } from '../schema/index';
import { sortIds } from '../util';
import { auditRepo } from './audit';
import { campRepo } from './camps';
import { NOBODY, moderationRepo } from './moderation';
import { playerRepo } from './players';

export interface Erased {
  /** the zone whose camp is free again */
  readonly campZoneId: string | null;
  /** who got money back that was held for something of this player's: a bid, a bounty on their ghost */
  readonly refunds: readonly { readonly playerId: string; readonly amount: number }[];
}

/** Deleting an account for good (migration 0048). */
export const accountRepo = {
  /**
   * The player's row and everything that hangs on it goes. What belongs to others stays whole:
   * - a bid on a listing of theirs, and a bounty somebody put on their ghost, are paid back;
   * - a listing they were the highest bidder on starts again without bids;
   * - their guild goes on under somebody else, an Ewamon they traded away stays with its new trainer;
   * - a trade stays in the other trainer's history, and where their name was written down stands "a trainer".
   * The audit log keeps its rows under the player's id, which leads to nobody any more, without names and typed words.
   */
  async erase(tx: Tx, id: string, now: Date): Promise<Erased> {
    // the market's order: the listing first, then its people
    const open = await tx
      .select()
      .from(listings)
      .where(and(eq(listings.status, 'active'), or(eq(listings.sellerId, id), eq(listings.currentBidderId, id))))
      .orderBy(listings.id)
      .for('update');
    const wanted = await tx.select().from(bounties).where(and(eq(bounties.targetId, id), eq(bounties.status, 'open'), isNotNull(bounties.posterId))).orderBy(bounties.id).for('update');
    const refunds: { playerId: string; amount: number }[] = [];
    for (const l of open) if (l.sellerId === id && l.currentBidderId !== null && l.currentBid !== null) refunds.push({ playerId: l.currentBidderId, amount: l.currentBid });
    for (const b of wanted) if (b.posterId !== null && b.posterId !== id) refunds.push({ playerId: b.posterId, amount: b.reward + b.fee });
    await playerRepo.lockMany(tx, sortIds([...new Set([id, ...refunds.map((r) => r.playerId)])]));
    const me = await playerRepo.lock(tx, id);
    for (const r of refunds) await playerRepo.addMoney(tx, r.playerId, r.amount);

    for (const l of open) {
      if (l.sellerId === id) continue;
      await tx.delete(bids).where(eq(bids.listingId, l.id));
      await tx.update(listings).set({ currentBid: null, currentBidderId: null }).where(eq(listings.id, l.id));
    }
    // sold and ended listings: theirs, and those of an Ewamon that is with them now
    await tx.update(listings).set({ currentBidderId: null }).where(eq(listings.currentBidderId, id));
    await tx.delete(bids).where(eq(bids.bidderId, id));
    await tx.delete(listings).where(or(eq(listings.sellerId, id), sql`${listings.creatureId} in (select id from ${creatureInstances} where owner_id = ${id})`));

    const camp = await campRepo.abandon(tx, id);
    await moderationRepo.leaveGuildFor(tx, id);
    await accountRepo.takeNameDown(tx, id, me.username);
    await auditRepo.write(tx, { actorId: null, action: 'account.delete', subject: id, detail: { refunds: refunds.length } }, now);
    await tx.delete(players).where(eq(players.id, id));
    return { campZoneId: camp?.zoneId ?? null, refunds };
  },

  /**
   * The name in what others keep: rows that name the player by id, and by name where only the name was written. Always one field that is
   * known to hold a trainer's name, never any text that looks like it: a trainer may be called what a zone or an Ewamon is called.
   */
  async takeNameDown(tx: Tx, id: string, username: string): Promise<void> {
    await moderationRepo.writeName(tx, id, NOBODY);
    await tx.update(creatureInstances).set({ originalTrainerName: NOBODY }).where(eq(creatureInstances.originalTrainerId, id));
    await tx.update(ghostBattles).set({ challenger: NOBODY }).where(eq(ghostBattles.challenger, username));
    for (const field of ['trainer', 'from', 'to'] as const) {
      await tx.execute(sql`update creature_events set detail = jsonb_set(detail, array[${field}::text], to_jsonb(${NOBODY}::text))
        where kind in ('met', 'hatched', 'traded', 'sold', 'gift') and detail ->> ${field}::text = ${username}`);
    }
    await tx.execute(sql`update creature_events set detail = jsonb_set(detail, '{target}', to_jsonb(${NOBODY}::text))
      where kind = 'bounty' and detail ->> 'targetKind' = 'ghost' and detail ->> 'target' = ${username}`);
    // their ghost and the guard of their camp were fought under an id that is made of the name (content ghosts.ts, camps.ts)
    for (const prefix of ['ghost:', 'campguard:'] as const) {
      const [was, now] = [prefix + username, prefix + NOBODY];
      await tx.execute(sql`update battle_history set opponent = ${now}, start = replace(start::text, ${JSON.stringify(was)}::text, ${JSON.stringify(now)}::text)::jsonb where opponent = ${was}`);
      await tx.execute(sql`update battle_shares set replay = replace(replay::text, ${JSON.stringify(was)}::text, ${JSON.stringify(now)}::text)::jsonb where replay -> 'labels' ? ${was}`);
      await tx.execute(sql`update companion_memories set detail = jsonb_set(detail, '{foe}', to_jsonb(${now}::text)) where detail ->> 'foe' = ${was}`);
    }
    await tx.execute(sql`update battle_shares set replay = jsonb_set(replay, '{labels}', (select jsonb_agg(case when l = to_jsonb(${username}::text) then to_jsonb(${NOBODY}::text) else l end) from jsonb_array_elements(replay -> 'labels') l))
      where replay ->> 'format' = 'pvp' and replay -> 'labels' ? ${username}`);
    for (const [kind, field] of [['shared', 'with'], ['firstCamp', 'host']] as const) {
      await tx.execute(sql`update companion_memories set detail = jsonb_set(detail, array[${field}::text], to_jsonb(${NOBODY}::text)) where kind = ${kind} and detail ->> ${field}::text = ${username}`);
    }
    await tx.execute(sql`update companion_memories set detail = jsonb_set(detail, '{foe}', to_jsonb(${NOBODY}::text)) where detail ->> 'foeKind' = 'player' and detail ->> 'foe' = ${username}`);
    // "Brought in ann" on a camp's wall, "I brought in ann for a 1,250 bounty." in a journal
    const [label, clean] = [`"Brought in ${username}"`, `"Brought in ${NOBODY}"`];
    await tx.execute(sql`update camps set trophies = replace(trophies::text, ${label}::text, ${clean}::text)::jsonb where strpos(trophies::text, ${label}::text) > 0`);
    const word = `\\m${username}\\M`;
    await tx.execute(sql`update journal_entries set facts = regexp_replace(facts::text, ${word}::text, ${NOBODY}::text, 'g')::jsonb, text = regexp_replace(text, ${word}::text, ${NOBODY}::text, 'g')
      where strpos(facts::text, ${`I brought in ${username} for a `}::text) > 0`);
    // the audit log: the name in other people's rows, and in the player's own what they typed
    for (const [action, field] of [['bounty.refund', 'target'], ['bounty.claim', 'target'], ['bounty.claim', 'poster'], ['bounty.post', 'target'], ['camp.raid', 'owner']] as const) {
      await tx.execute(sql`update audit_log set detail = jsonb_set(detail, array[${field}::text], to_jsonb(${NOBODY}::text)) where action = ${action} and detail ->> ${field}::text = ${username}`);
    }
    await tx.execute(sql`update audit_log set detail = detail - 'name' - 'tag' - 'note' where actor_id = ${id} and action in ('camp.edit', 'guild.create', 'npc.memory')`);
  },
};

export type AccountRepo = typeof accountRepo;
