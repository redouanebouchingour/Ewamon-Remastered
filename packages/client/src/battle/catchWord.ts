/**
 * What an orb is worth now, in one word on its button. The chance is core's own (`battleCatchOdds`, the value the server's roll
 * is made against: HP, status, orb, alpha and the Dex bonus are in it); here are only the words and where one becomes the next.
 */
import { battleCatchOdds } from '@ewa/core';
import type { BattleState, ContentIndex } from '@ewa/core';

export type CatchWord = 'Poor' | 'Fair' | 'Good' | 'Certain';

export const catchWordOf = (chance: number): CatchWord => (chance >= 1 ? 'Certain' : chance >= 0.6 ? 'Good' : chance >= 0.25 ? 'Fair' : 'Poor');

/** The word for throwing orb `orbId` at the creature opposite `seat`; null where nothing can be caught. */
export function catchWord(state: BattleState, seat: 0 | 1, orbId: string, content: ContentIndex): CatchWord | null {
  if (!state.sides[seat].canCatch) return null;
  const foe = state.sides[seat === 0 ? 1 : 0];
  const wild = foe.party[foe.active];
  if (wild === undefined || wild.creature.hp <= 0) return null;
  const { speciesId } = wild.creature;
  try {
    return catchWordOf(battleCatchOdds(wild, content.species(speciesId), content.orb(orbId), state.catchBonus?.[speciesId] ?? 1));
  } catch (_e) {
    return null;                       // an item that is no orb, or a species this build does not know
  }
}
