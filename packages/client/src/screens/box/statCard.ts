import type { CreatureInstance } from '@ewa/core';
import { displayName, itemInfo, maxHpOf, speciesName, typesOf } from '../../data/content';

/** A tile's hover / focus card, one fact per line: the text of its `title`, which the app's tooltip shows as a slab. */
export function statCard(c: CreatureInstance): string {
  return [
    `${displayName(c)}${c.nickname !== null ? ` (${speciesName(c.speciesId)})` : ''} · Lv ${c.level}`,
    typesOf(c).join(' / '),
    `HP ${c.hp} / ${maxHpOf(c)}${c.hp <= 0 ? ' · Fainted' : ''}`,
    ...(c.heldItem !== null ? [`Holding ${itemInfo(c.heldItem).name}`] : []),
    ...c.moves.map((m) => `• ${m.id}`),
  ].join('\n');
}
