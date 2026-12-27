/**
 * The kitchen with twelve mugs (2026-12-25): a house in Skyrend where somebody cooks, and a board by the wall with eleven enamel mugs and one
 * Marmug, asleep in its place among them. Nobody says so on the way in. The creature and the board are a row of `ambientCreatures.ts`; this is the house.
 *
 * A redress of an ordinary house hall, like the spinner's (same template, size, walls, entry and exit: no pocket moves, the heightfield stays
 * byte-identical).
 */
import type { InteriorDef } from '../types';

export const MUG_HOUSE = 'skyrend.house1';

const LINES: readonly string[] = [
  "There are twelve mugs on that board. Look closely: one of them has ears! That's a Marmug, an Ewamon that looks like a mug.",
  'It just came in one day and went to sleep between my mugs. My brother is the guide on the Ascent, and he has one too!',
  'I wash the other eleven. I once washed Marmug by mistake, and it was angry with me for a whole week.',
];

export function withMugs(def: InteriorDef): InteriorDef {
  const who = def.npcs[0];
  if (def.id !== MUG_HOUSE || who === undefined) return def;
  // a cook has pots where another house has books, and stands by them: from the door one looks past her at the board
  return { ...def, label: 'the kitchen', npcs: [{ ...who, name: 'Bette, the cook', lines: LINES, lx: -2.9, lz: -2.2 }], props: def.props.map((p) => (p.kind === 'bookshelf' ? { ...p, kind: 'shelf' } : p)) };
}
