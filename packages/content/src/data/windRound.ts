/**
 * The bells of Skyrend (.design/skyrend.md, SPEC §3.28): eight tall poles round the town, the wind that swings over them, the bird that is lent,
 * and what the people of the town say while the story of the bells goes on.
 *
 * A layer of its own, like `utopiaTravel.ts`: nothing here is read by the plan, the sculpt or the heightfield. A pole is thin enough to walk
 * through, most stand on ground nobody walks. The rules (wind, bells passed, story steps) are pure functions in `../windRound.ts`.
 */
import { TOWER_TITLES } from './tower';
import { BOX_TITLES } from './healersBox';
import type { EncounterSlot, InteriorDef } from '../types';
import { LINE_TITLES } from './nightLine';
import { HOMEWARD_TITLES } from './homeward';
import { RECOLOUR_TITLES } from './recolour';
import { RING_TITLES } from './ringForge';

/** One bell: where its pole stands and how high over the ground it hangs. */
export interface RoundBell {
  readonly id: string;
  /** as the interface names it */
  readonly name: string;
  readonly x: number;
  readonly z: number;
  /** the bell over its own ground (m) */
  readonly up: number;
  /** its note, as a share of the great bell's playing speed: seven steps up a scale */
  readonly note: number;
}

/** Seven round the edge of the mountain, in any order. */
export const ROUND_BELLS: readonly RoundBell[] = Object.freeze([
  { id: 'southhill', name: 'the south hill', x: -41, z: 64, up: 11, note: 1.5 },
  { id: 'southcrag', name: 'the south crag', x: 28, z: 47, up: 11, note: 1.68 },
  { id: 'eastcrag', name: 'the east crag', x: 57, z: 14, up: 13, note: 1.89 },
  { id: 'eastroad', name: 'the Ascent road', x: 60, z: -14, up: 13, note: 2 },
  { id: 'highcrag', name: 'the high crag', x: 43, z: -37, up: 13, note: 2.25 },
  { id: 'ridge', name: 'the ridge', x: -6, z: -70, up: 11, note: 2.52 },
  // the one nearest to where the road from the west comes in, tall enough to stand over the trees
  { id: 'westcrag', name: 'the west crag', x: -47, z: 28, up: 14, note: 2.83 },
]);

/** The great one over the square: it counts once the seven have rung, and it stops the clock. */
export const GREAT_BELL: RoundBell = Object.freeze({ id: 'great', name: 'the great bell', x: 0, z: 0, up: 13.5, note: 1 });

export const ALL_BELLS: readonly RoundBell[] = Object.freeze([...ROUND_BELLS, GREAT_BELL]);

export const ROUND = Object.freeze({
  zoneId: 'skyrend' as const,
  /** the perch by the roost-keeper: where a flight begins, facing the town, on open snow, nothing before the lens */
  perch: Object.freeze({ x: 30, z: 27, angle: -Math.PI / 2 }),
  /** a trainer this close (m) to the perch may start */
  useM: 3.5,
  /** held on the perch before the wind takes them (ms) */
  readyMs: 3000,
  /** the wind swings round this often (ms), like the hall's every two turns */
  swingMs: 7000,
  /** flying within 60 degrees of the wind is flying with it (cosine) */
  withCos: 0.5,
  /** a bell this near (m) rings */
  ringM: 5,
  /** a flier stays inside |x|, |z| <= this (m): the town's field ends at 80 */
  limitM: 74,
  /** the wicks burn this long: a round against the clock that takes longer is over (ms) */
  wickMs: 150_000,
  /** a flight is called home after this (ms), so a borrowed bird is not kept all day */
  homeMs: 600_000,
  /** the bird that is lent to whoever has no flier in front */
  loan: 'hoarfrowl',
  /** what the roost-keeper once did it in (ms): the time to beat (`ROUND_FLAGS.downwind`) */
  keeperMs: 41_000,
  /** names on the board */
  boardRows: 10,
});

/** How far the bells have come for a trainer. No gate, beat or league row reads any of these. */
export const ROUND_FLAGS = Object.freeze({
  /** Rowan Vane has shown the book */
  book: 'skyrend:book',
  /** Ottla has said how the socks come off (and given the scarf) */
  wool: 'skyrend:wool',
  /** all eight rung, without a clock */
  bells: 'skyrend:bells',
  /** the astronomer has asked for the lamps */
  oil: 'skyrend:oil',
  /** all eight on one round against the clock: the lamps burn for good */
  lamps: 'skyrend:lamps',
  /** faster than the roost-keeper */
  downwind: 'skyrend:downwind',
});
export const ROUND_FLAG_IDS: readonly string[] = Object.freeze([ROUND_FLAGS.book, ROUND_FLAGS.wool, ROUND_FLAGS.bells, ROUND_FLAGS.oil, ROUND_FLAGS.lamps, ROUND_FLAGS.downwind]);

export const ROUND_SPINNER = 'skyrend.house2.spinner';
export const ROUND_SPINNER_HOUSE = 'skyrend.house2';
/** What Ottla hands over with the first of forty scarves. */
export const ROUND_SCARF = 'Speed Scarf';

/** Something somebody says at one point of the story; `sets` is the step that talking to them takes. */
export interface RoundTalk {
  readonly npc: string;
  readonly need: readonly string[];
  readonly not: readonly string[];
  readonly sets: string | null;
  readonly lines: readonly string[];
}

const F = ROUND_FLAGS;
/**
 * The first row that fits speaks. In the street these go before a person's quest and other lines, so there is a row only where the story has
 * something new; Ottla has no other lines, so she has a row for every stretch.
 */
export const ROUND_TALK: readonly RoundTalk[] = Object.freeze([
  {
    npc: 'skyrend.shrinekeeper', need: [], not: [F.book], sets: F.book,
    lines: [
      'Hello! This is the book of our eight bells. Seven hang around the edge of the mountain, and the great bell hangs over the square.',
      "There's one for every gym badge. Trainers used to fly past and ring them all, but nobody has done it for forty years.",
      'Look who came last: Wynn, twenty-one years old! She rang seven. Then she saw how few stars are left, and went home to find out why.',
      'Would you like to ring all eight? Go to Ottla the spinner first, in the house by the east road. She put a sock on every bell!',
    ],
  },
  {
    npc: 'skyrend.astronomer', need: [F.bells], not: [F.oil], sets: F.oil,
    lines: [
      'Did you ring those bells? I came outside to complain about the noise. I always look up at the stars, but this time I looked down.',
      'The oldest map of our sky has eight stars that went out long ago. And your eight bells hang in exactly the same pattern!',
      "I'd like to put a lamp in every bell, so we never forget those stars. The oil is already in. Will you light them for me?",
      "You have to light all eight in one flight, in two and a half minutes. If you do it in time, they'll stay lit for ever.",
    ],
  },
  {
    npc: ROUND_SPINNER, need: [F.lamps], not: [], sets: null,
    lines: ["Your lamps give so much light that I can knit by my window at night! I'm already making scarves for the next trainers."],
  },
  {
    npc: ROUND_SPINNER, need: [F.bells], not: [], sets: null,
    lines: ["I heard all eight bells! I'd forgotten how loud the great one is. I jumped, and then I sat down on my own knitting."],
  },
  {
    npc: ROUND_SPINNER, need: [F.wool], not: [], sets: null,
    lines: ['Go to the perch by the roost-keeper and fly up. Do the seven bells around the edge first, and then the great one.'],
  },
  {
    npc: ROUND_SPINNER, need: [F.book], not: [], sets: F.wool,
    lines: [
      'The bells rang every time the wind turned, all winter long, and nobody could sleep. So I knitted a sock for each of them.',
      "It was nice and quiet. But I've been sorry about it for forty years, because they're such beautiful bells!",
      "If you fly past a bell, you can pull its sock off. If your Ewamon can't fly, the roost-keeper will lend you a bird.",
      "And this is for you: a Speed Scarf! I've made one every year for the next trainer who comes for the bells. That makes forty.",
    ],
  },
  {
    npc: ROUND_SPINNER, need: [], not: [], sets: null,
    lines: ["Come in, come in! I'm Ottla, and I spin and knit. Watch your feet, there's wool all over the floor.", "Yes, those are forty scarves! They're for whoever rings our bells. Rowan Vane, by the shrine, can tell you about it."],
  },
]);

/** The spinner's house: a redress of an ordinary house hall, like the relic shrines (same template, size, entry and exit: no pocket moves). */
export function withSpinner(def: InteriorDef): InteriorDef {
  const who = def.npcs[0];
  if (def.id !== ROUND_SPINNER_HOUSE || who === undefined) return def;
  const lines = ROUND_TALK.filter((r) => r.npc === ROUND_SPINNER).pop()!.lines;
  return { ...def, label: "the spinner's house", npcs: [{ ...who, id: ROUND_SPINNER, name: 'Ottla, the spinner', look: 'casual_female', lines }] };
}

/** What the roost-keeper says when somebody asks for the bird before Ottla has been heard. */
export const ROUND_NOT_YET = "There's a sock on every bell, so you can't ring them yet. Ask Rowan Vane, by the shrine. He knows all about it.";

/**
 * A serpyre cannot leave a lamp alone (its Dex page): once the eight burn, some come over from the Ascent, at the Ascent's own levels. They are in
 * the grass for whoever lit the lamps (`lampGuests`), never in the zone's table.
 */
export const LAMP_GUEST: EncounterSlot = Object.freeze({ species: 'serpyre', weight: 3, levelMin: 39, levelMax: 42, timeOfDay: 'any', tier: 'rare', medium: 'land' });
/** One encounter in this many is one of them (a quest that asks for one meets it more often, like everywhere). */
export const LAMP_GUEST_ONE_IN = 12;

/** Titles a flag earns (the profile offers them, the server checks the flag). */
export const FLAG_TITLES: readonly { readonly title: string; readonly flag: string }[] = Object.freeze([
  ...TOWER_TITLES,
  { title: 'Bellringer', flag: F.lamps },
  { title: 'Downwind', flag: F.downwind },
  ...RING_TITLES,
  ...LINE_TITLES,
  ...HOMEWARD_TITLES,
  ...RECOLOUR_TITLES,
  ...BOX_TITLES,
]);
