/** The box's filters and sort (every one a URL param, so a filtered box survives a reload and combines freely). */
import type { CreatureInstance, TypeName } from '@ewa/core';
import { displayName, species, speciesName } from '../../data/content';
import type { IconName } from '../../ui/Icon';

export type SortKey = 'level' | 'dex' | 'recent';

/** The one-click filters: `?shiny=1&held=1` shows what passes both. */
export const QUICK_FILTERS = [
  { key: 'shiny', label: 'Shiny', icon: 'sparkle', test: (c) => c.isShiny === true },
  { key: 'alpha', label: 'Alpha', icon: 'alpha', test: (c) => c.isAlpha },
  { key: 'fav', label: 'Favourite', icon: 'star', test: (c) => c.favorite },
  { key: 'held', label: 'Holding an item', icon: 'bag', test: (c) => c.heldItem !== null },
] as const satisfies readonly { readonly key: string; readonly label: string; readonly icon: IconName; readonly test: (c: CreatureInstance) => boolean }[];
export type QuickKey = (typeof QUICK_FILTERS)[number]['key'];

export function filterBox(box: readonly CreatureInstance[], q: string, type: TypeName | '', sort: SortKey, quick: readonly QuickKey[] = []): CreatureInstance[] {
  const needle = q.trim().toLowerCase();
  const tests = QUICK_FILTERS.filter((f) => quick.includes(f.key));
  const out = box.filter((c) => {
    if (type !== '' && !(species(c.speciesId)?.types as readonly string[] | undefined)?.includes(type)) return false;
    if (!tests.every((f) => f.test(c))) return false;
    if (needle.length === 0) return true;
    return displayName(c).toLowerCase().includes(needle) || speciesName(c.speciesId).toLowerCase().includes(needle);
  });
  const dex = (c: CreatureInstance): number => species(c.speciesId)?.dexNumber ?? 999;
  out.sort((a, b) => {
    if (a.favorite !== b.favorite) return a.favorite ? -1 : 1;
    if (sort === 'level') return b.level - a.level || dex(a) - dex(b);
    if (sort === 'dex') return dex(a) - dex(b) || b.level - a.level;
    return (b.caughtAt?.at ?? 0) - (a.caughtAt?.at ?? 0);
  });
  return out;
}
