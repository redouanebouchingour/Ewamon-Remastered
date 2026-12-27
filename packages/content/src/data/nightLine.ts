/**
 * The night line of Stormrook (.design/stormrook.md, SPEC §3.33): the posts of the town's own old line, the reel that is carried from one to the next, and what the
 * people say about the street that has been dark since the third line went up.
 *
 * A layer of its own, like `windRound.ts`: nothing here is read by the plan, the sculpt or the heightfield. The rules (what a post takes, how long a line is, when it is
 * whole) are pure functions in `../nightLine.ts`, used by the server and the client alike.
 */
import type { RoundTalk } from './windRound';

export interface LinePost {
  readonly id: string;
  /** as the interface names it */
  readonly name: string;
  readonly x: number;
  readonly z: number;
  /** a coil: it charges what comes in, so the count starts again */
  readonly coil: boolean;
  /** whose lamp hangs there; null = nobody's, a post on the way */
  readonly home: string | null;
}

/** Fourteen posts: four coils, five with somebody's lamp, five on the way. */
export const LINE_POSTS: readonly LinePost[] = Object.freeze([
  { id: 'dial', name: 'the night dial', x: -30, z: -24, coil: true, home: null },
  { id: 'west', name: 'the west house', x: -33, z: -3, coil: false, home: 'the woman whose clock runs fast' },
  { id: 'gate', name: 'the west road', x: -44, z: -14, coil: false, home: null },
  { id: 'gymwest', name: 'the west side of the gym', x: -12, z: -22, coil: false, home: null },
  { id: 'gymeast', name: 'the east side of the gym', x: 12, z: -36, coil: true, home: null },
  { id: 'north', name: "the linekeeper's house", x: 31, z: -26, coil: false, home: 'Dov Marrat' },
  { id: 'east', name: 'the post by the big power line', x: 46, z: -8, coil: false, home: null },
  { id: 'span', name: 'the east road', x: 36, z: 1, coil: true, home: null },
  { id: 'meter', name: "the meter-reader's house", x: 33, z: 17, coil: false, home: 'the meter-reader' },
  { id: 'shop', name: 'the shop', x: 17, z: 34, coil: false, home: 'the shop, and the flat over it' },
  { id: 'lane', name: 'the south lane', x: -4, z: 40, coil: true, home: null },
  { id: 'south', name: 'the last house', x: -20, z: 27, coil: false, home: 'the child' },
  { id: 'well', name: 'the clothes line', x: -14, z: 8, coil: false, home: null },
  { id: 'yard', name: 'the yard', x: 45, z: 30, coil: false, home: null },
]);

export const LINE = Object.freeze({
  zoneId: 'stormrook' as const,
  /** the drum on the coil tower where every line begins */
  start: Object.freeze({ x: 2.6, z: 3.4 }),
  /** as many posts as the current goes without a coil: the third has to be one (Zia's hall: `COILS`, every 3rd turn) */
  carry: 2,
  /** the wire hangs no further than this from post to post (m) */
  spanM: 36,
  /** what is on the reel (m) */
  reelM: 300,
  /** a trainer ties and unties from this near a post (m) */
  useM: 3.5,
  /** a line is taken down after this long without a knot (ms) */
  idleMs: 420_000,
  /** rows on the board */
  boardRows: 8,
  /** Tam Ossory's own, when he had the word for it (m): the one to beat */
  tamM: 217,
});

/** How far the line has come for a trainer. No gate, beat or league row reads any of these. */
export const LINE_FLAGS = Object.freeze({
  /** the child has shown the map of the dark */
  dark: 'line:dark',
  /** Dov Marrat has given the reel */
  reel: 'line:reel',
  /** all five lamps on one line */
  strung: 'line:strung',
  /** the meter-reader has looked at the dial: the switch is on, every night from now */
  lit: 'line:lit',
  /** shorter than Tam's */
  tam: 'line:tam',
  /** said once, after it */
  child: 'line:child', tamTold: 'line:tam_told',
});
export const LINE_FLAG_IDS: readonly string[] = Object.freeze(Object.values(LINE_FLAGS).sort());

const F = LINE_FLAGS;
/** What people have to say about it, each once (every row sets a step). The first row that fits speaks. */
export const LINE_TALK: readonly RoundTalk[] = Object.freeze([
  {
    npc: 'stormrook.child', need: [], not: [F.dark], sets: F.dark,
    lines: [
      'Look, I drew a map of our street in the dark! Our lamps go off at eight every night, so I need to know where everything is.',
      "The Office needs the power for its big telescope, so our street has to go without. It's always our street.",
      "Dov says our street used to have its own power line. He's the linekeeper, over by the gym. He still has the wire! Will you ask him?",
    ],
  },
  {
    npc: 'stormrook.linekeeper', need: [F.dark], not: [F.reel], sets: F.reel,
    lines: [
      'Yes, that street had its own line: five lamps on one wire. The old posts are still standing, and I kept the wire. Here, take it!',
      'Power only gets past two posts. The third one has to have a copper coil, to make it strong again. So count: one, two, coil!',
      'Start at the drum in the middle of town, and tie the wire past all five lamps. Three hundred metres is all there is, so plan ahead.',
    ],
  },
  {
    npc: 'stormrook.meter_reader', need: [F.strung], not: [F.lit], sets: F.lit,
    lines: [
      "Five lamps? Let me check the meter. This big number is the Office, with forty per cent. And you're this tiny line here.",
      'Your lamps only use half of one per cent of our power. I had to put my glasses on to see it!',
      "Nobody will ever miss that. I have to write it down, but I'll write it very small. I'll tell Dov to switch your lamps on!",
    ],
  },
  {
    npc: 'stormrook.child', need: [F.lit], not: [F.child], sets: F.child,
    lines: ["I'm drawing a new map, because now I can see everything! There's a cat in our street. It must have been there the whole time!"],
  },
  {
    npc: 'galvan_route.lineman', need: [F.lit], not: [F.tamTold], sets: F.tamTold,
    lines: [
      'You made the, the... for the lamps. The light! I can see it from up here. I built that line once, when I was young. Thank you.',
      '(Tam knocks on the pylon twice and then slaps it with his hand: one, two, coil. His hands still remember, and he laughs.)',
    ],
  },
]);

/** Said at the drum to somebody who has no reel. */
export const LINE_NOT_YET = 'This is an empty drum for electric wire. A power line used to start here. Ask the child by the square about it.';

/** Titles the line earns. */
export const LINE_TITLES: readonly { readonly title: string; readonly flag: string }[] = Object.freeze([
  { title: 'Night Linesman', flag: F.lit },
  { title: 'One, Two, Coil', flag: F.tam },
]);
