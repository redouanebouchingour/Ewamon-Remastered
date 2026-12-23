/**
 * The starter kit (§30.6.2), granted by the two ways an account gets its first Ewamon: registration with a starter, and
 * `POST /start` for an account that chose it in the opening. Runs inside the caller's transaction.
 */
import type { ContentIndex } from '@ewa/core';
import type { Repos, Tx } from '@ewa/persist';
import type { StarterId } from '@ewa/protocol';
import { newCreature } from './creatures';

/** Level 5, species default moves, ability index 0, full hp; potion ×5, spark_orb ×10. */
export const STARTER_LEVEL = 5;
export const STARTER_ITEMS: Readonly<Record<string, number>> = { potion: 5, spark_orb: 10 };

/** The starter as the party's first member, its items and its dex marks. */
export async function grantStarter(tx: Tx, repos: Pick<Repos, 'creatures' | 'inventory' | 'progress'>, content: ContentIndex, playerId: string, starter: StarterId, now: Date): Promise<void> {
  await repos.creatures.insert(tx, newCreature(content, starter, STARTER_LEVEL, { ownerId: playerId, moves: 'default' }), { kind: 'party', index: 0 });
  await repos.inventory.addMany(tx, playerId, STARTER_ITEMS);
  await repos.progress.markSeen(tx, playerId, starter, now);
  await repos.progress.markCaught(tx, playerId, starter, false, now);
}
