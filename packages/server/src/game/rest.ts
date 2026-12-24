/** The healer's work, wherever it is asked for: everyone in the party back to full, the fallen of a challenge run left as they are. */
import { isFallen } from '@ewa/content';
import type { ContentIndex, CreatureInstance } from '@ewa/core';
import type { Repos, Tx } from '@ewa/persist';
import { worn } from './companions';
import { healed } from './creatures';
import { toInstance } from '../rooms/battleSession';

/** The whole party after it, in its order. */
export async function healParty(tx: Tx, repos: Pick<Repos, 'creatures' | 'companions'>, content: ContentIndex, playerId: string, now: Date): Promise<CreatureInstance[]> {
  const party = (await repos.creatures.party(tx, playerId)).map(toInstance);
  await repos.companions.add(tx, playerId, worn(content, party), { mends: 1 }, now);
  const out: CreatureInstance[] = [];
  for (const c of party) {
    const h = isFallen(c) ? c : healed(content, c);
    if (h !== c) await repos.creatures.update(tx, h);
    out.push(h);
  }
  return out;
}
