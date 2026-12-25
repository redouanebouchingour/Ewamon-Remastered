/**
 * A catch outside a battle (after a raid, an orb thrown in Ewa Utopia) whose transaction failed without a word on whether it was saved: the audit row
 * written with it knows. What it left in the save, or null when nothing of it is there (or nobody answers): then it did not happen, and the try is
 * the player's again. Battles do the same with their history row (rooms/battleSession.ts `closeSaved`).
 */
import type { CreatureInstance } from '@ewa/core';
import type { Db, Repos } from '@ewa/persist';
import { toInstance } from '../rooms/battleSession';

export interface SavedCatch {
  /** orbs of that kind left */
  readonly left: number;
  readonly added: CreatureInstance[];
  readonly placement: Record<string, 'party' | 'box'>;
}

export async function savedCatch(repos: Repos & { readonly db: Db }, playerId: string, action: 'raid.catch' | 'utopia.throw', subject: string, at: Date, orb: string): Promise<SavedCatch | null> {
  return repos.db
    .transaction(async (tx) => {
      if (!(await repos.audit.wrote(tx, playerId, action, subject, at))) return null;
      const got = (await repos.creatures.byOwner(tx, playerId)).filter((c) => c.caughtAt?.at === at.getTime());
      return {
        left: await repos.inventory.qty(tx, playerId, orb),
        added: got.map(toInstance),
        placement: Object.fromEntries(got.map((c) => [c.id, c.slotKind === 'party' ? ('party' as const) : ('box' as const)])),
      };
    })
    .catch(() => null);
}
