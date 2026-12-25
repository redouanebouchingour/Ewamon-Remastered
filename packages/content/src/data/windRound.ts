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
      'This is the bell-book. A bell for every badge: seven round the edge of the mountain, and the great one over the square.',
      'Plenty come up for the badge. They look at the door, then at their boots, then they go home. Nobody has rung the bells in forty years.',
      "Here is the last line. 'Wynn, twenty-one, of Stormrook. Seven rung.' She stood looking at the sky, and went down to do something about it.",
      "The eighth is blank. If you'd like to fill it, ask Ottla the spinner first, in the house by the east road. She has the bells in hand.",
    ],
  },
  {
    npc: 'skyrend.astronomer', need: [F.bells], not: [F.oil], sets: F.oil,
    lines: [
      "Was that you? I've had my neck bent the other way since I was a girl. I came out to complain about the noise, and I looked down.",
      'Chart one has seven stars in a ring and one in the middle. They went out before my grandmother. Your bells hang under all eight.',
      "Somebody put them there so we'd remember where to look. So, a lamp in every one. I've poured the oil.",
      'The wicks burn two and a half minutes until all eight are lit together. One round, against the clock. Then they stay.',
    ],
  },
  {
    npc: ROUND_SPINNER, need: [F.lamps], not: [], sets: null,
    lines: ["I can see to knit by the one over the crag. I've started on the next forty. Somebody will want one."],
  },
  {
    npc: ROUND_SPINNER, need: [F.bells], not: [], sets: null,
    lines: ["I had the kettle on. I'd forgotten how low the big one goes. I sat down on a whole jumper."],
  },
  {
    npc: ROUND_SPINNER, need: [F.wool], not: [], sets: null,
    lines: ["Seven round the edge, then the big one. I'd have made them easier to get off, but I was cross."],
  },
  {
    npc: ROUND_SPINNER, need: [F.book], not: [], sets: F.wool,
    lines: [
      'They rang every time the wind turned, all winter, and nobody coming. So I knitted eight socks and we all got some sleep.',
      "I've been sorry since about the Tuesday.",
      'One tug from above and they unravel. You want a bird for that. The roost-keeper saddles one every morning, in case.',
      "And here. I knit a scarf a year for whoever comes next. That makes forty. You're having the red one.",
    ],
  },
  {
    npc: ROUND_SPINNER, need: [], not: [], sets: null,
    lines: ["Mind the wool. It's all wool.", "Forty scarves, yes. It's a long story and Rowan Vane has it in a book. He's by the shrine."],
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
export const ROUND_NOT_YET = "There's a sock on every bell. Ask Rowan Vane, by the shrine, how that came about.";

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
  ...BOX_TITLES,
]);
