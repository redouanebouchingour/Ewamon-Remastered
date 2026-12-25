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
  'Twelve mugs on that board. Now count the ones with ears.',
  "My brother's the guide up on the Ascent. One of his has it too. I think it runs in the crockery.",
  'I wash eleven. That one goes round the tap once, looks at me for a week, and goes back to sleep.',
];

export function withMugs(def: InteriorDef): InteriorDef {
  const who = def.npcs[0];
  if (def.id !== MUG_HOUSE || who === undefined) return def;
  // a cook has pots where another house has books, and stands by them: from the door one looks past her at the board
  return { ...def, label: 'the kitchen', npcs: [{ ...who, name: 'Bette, the cook', lines: LINES, lx: -2.9, lz: -2.2 }], props: def.props.map((p) => (p.kind === 'bookshelf' ? { ...p, kind: 'shelf' } : p)) };
}
