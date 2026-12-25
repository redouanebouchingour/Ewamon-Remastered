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
  { id: 'gymwest', name: 'the hall, west side', x: -12, z: -22, coil: false, home: null },
  { id: 'gymeast', name: 'the hall, east side', x: 12, z: -36, coil: true, home: null },
  { id: 'north', name: 'the linekeeper', x: 31, z: -26, coil: false, home: 'Dov Marrat' },
  { id: 'east', name: 'the third line', x: 46, z: -8, coil: false, home: null },
  { id: 'span', name: 'the east road', x: 36, z: 1, coil: true, home: null },
  { id: 'meter', name: 'the meter-reader', x: 33, z: 17, coil: false, home: 'the meter-reader' },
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
      "This is my map of the dark. That's our house, that's a bucket, that's where I hurt my knee. Our lamps go off at eight.",
      "They go off so there's enough for the telescope. It's always our street. I know where everything is, so it's all right.",
      "Dov says there used to be a line just for us. He's the linekeeper, over by the hall. He's got a wheel of wire he won't throw away.",
    ],
  },
  {
    npc: 'stormrook.linekeeper', need: [F.dark], not: [F.reel], sets: F.reel,
    lines: [
      'The night line. Five lamps off one reel, before the third line went up. The posts are still standing. Nobody asked me to take them down.',
      "The current carries two posts. The third has to be a coil, or it's gone. One, two, coil. Tam taught me that with a hammer.",
      "Start at the drum on the tower. Three hundred metres on the reel, so think where you're going. I didn't, my first time.",
    ],
  },
  {
    npc: 'stormrook.meter_reader', need: [F.strung], not: [F.lit], sets: F.lit,
    lines: [
      "Five lamps. You want to know what five lamps take. Let me see the dial. ...That's the Office's forty. And that's you, there. No. There.",
      "Half of one per cent. I've had to put my glasses on for it.",
      "They'd never notice. I'd have to write it down, of course. I'll write it small. Tell Dov to throw the switch.",
    ],
  },
  {
    npc: 'stormrook.child', need: [F.lit], not: [F.child], sets: F.child,
    lines: ["I've had to start a new map. There's a cat. There's been a cat the whole time."],
  },
  {
    npc: 'galvan_route.lineman', need: [F.lit], not: [F.tamTold], sets: F.tamTold,
    lines: [
      "You strung the, the. For the lamps. I can see it from up here. It wasn't there last night.",
      '(He taps the pylon twice with a knuckle. Then he hits it with the flat of his hand, and laughs.)',
    ],
  },
]);

/** Said at the drum to somebody who has no reel. */
export const LINE_NOT_YET = 'An empty drum, as wide as a cartwheel. Something used to start here. The child by the square may know what.';

/** Titles the line earns. */
export const LINE_TITLES: readonly { readonly title: string; readonly flag: string }[] = Object.freeze([
  { title: 'Night Linesman', flag: F.lit },
  { title: 'One, Two, Coil', flag: F.tam },
]);
