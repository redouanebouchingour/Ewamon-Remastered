/**
 * The ring anvil of Cinderhold (.design/cinderhold.md, SPEC §3.31): an orb is a gem in a ring, and the rings are Cinderhold work. At the end of the lava
 * jetty stands the one anvil that came out of the year-19 fire. Whoever wants a ring of their own makes it there, with their Ewamon at the bellows.
 *
 * A layer of its own, like `windRound.ts`: nothing here is read by the plan, the sculpt or the heightfield. The rules (heat, blows, what an order
 * wants) are pure functions in `../ringForge.ts`, used by the server and the client alike.
 */
import type { RoundTalk } from './windRound';

/** What a blow leaves behind, by how hot the iron is: 0 cold, 1 red, 2 orange, 3 white. */
export type RingMark = 0 | 1 | 2 | 3;
export const RING_MARKS: readonly { readonly id: string; readonly name: string; readonly heat: string }[] = Object.freeze([
  { id: 'notch', name: 'Notches', heat: 'Cold' },
  { id: 'stud', name: 'Studs', heat: 'Red' },
  { id: 'wrap', name: 'Wraps', heat: 'Orange' },
  { id: 'horn', name: 'Horns', heat: 'White' },
]);

/** The five places of a ring, top to foot; the three in the middle are struck left and right at once. */
export const RING_PLACES: readonly string[] = Object.freeze(['Crown', 'Shoulders', 'Sides', 'Hips', 'Foot']);

/** The bars to choose from: `code` is the ring code's first letter. */
export const RING_METALS: readonly { readonly code: string; readonly name: string }[] = Object.freeze([
  { code: 'c', name: 'Copper' },
  { code: 'i', name: 'Black iron' },
  { code: 's', name: 'Silver' },
  { code: 'b', name: 'Brass' },
]);

export const RING_FORGE = Object.freeze({
  zoneId: 'cinderhold' as const,
  /** where the trainer stands to work, facing the anvil at the end of the jetty */
  stand: Object.freeze({ x: 3, z: 49.3, angle: 0 }),
  anvil: Object.freeze({ x: 3.1, z: 50.5 }),
  /** the bellows, and the Ewamon behind them, on the forge floor beside the jetty */
  hearth: Object.freeze({ x: -0.2, z: 50.7 }),
  bellows: Object.freeze({ x: -0.5, z: 48.7, yaw: 0.15 }),
  /** the rail along the jetty where the rings hang, from the anvil's end to the shore's, and where a hand reaches them */
  rail: Object.freeze({ x0: 1.2, z0: 46.8, x1: 0.15, z1: 42.4 }), railAt: Object.freeze({ x: 1.5, z: 44.4 }),
  /** a trainer this close (m) to the stand may start; further than `leaveM` the work is over */
  useM: 3.5, leaveM: 5,
  /** three breaths and the fire flares: white iron for three blows (Karn's hall: `FORGE` in halls.ts) */
  flareAt: 3, flareBlows: 3,
  /** blows in a ring */
  places: 5,
  /** the forge is given up after this long without a blow (ms) */
  idleMs: 300_000,
  /** rings a trainer keeps; the oldest one that is not worn makes room */
  keep: 8,
  /** other people's rings on the rail */
  railRows: 7,
});

/** How far the ring has come for a trainer. No gate, beat or league row reads any of these. */
export const RING_FLAGS = Object.freeze({
  /** the smith has said where people made their own */
  heard: 'ring:heard',
  /** Brann Sorrel has handed over the tongs */
  tongs: 'ring:tongs',
  /** the ring that lay on the anvil for twenty-two years is finished */
  old: 'ring:old',
  /** a ring of one's own */
  own: 'ring:own',
  /** said once, after it */
  smith: 'ring:smith', brann: 'ring:brann', teoAsked: 'ring:teo_asked', teoTold: 'ring:teo_told',
  /** every order on the slate */
  slate: 'ring:slate',
});

/** One ring that somebody wants, or that lies there half done. */
export interface RingOrder {
  readonly id: string;
  /** whose it is, as the slate has it */
  readonly who: string;
  /** what for */
  readonly note: string;
  /** the five places, top to foot */
  readonly marks: readonly RingMark[];
  /** places already struck (by somebody else) */
  readonly done: readonly number[];
  readonly metal: string;
  /** the flag that puts it on the slate; null = never on it */
  readonly need: string | null;
  /** the flag it sets */
  readonly flag: string;
  /** said when it is right */
  readonly thanks: string;
}

/** The ring Karn's father had on the anvil the night his forge burned: the studs and the notches are his. */
export const OLD_RING: RingOrder = Object.freeze({
  id: 'old', who: "Karn's father", note: 'Foot and hips are done. Crown, shoulders and sides want white iron.', marks: [3, 3, 3, 1, 0] as const, done: [3, 4] as const,
  metal: 'i', need: null, flag: RING_FLAGS.old, thanks: "Twenty-two years on the anvil, and it is an orb's ring after all. The fire is still in. The next one is yours.",
});

/** The slate by the anvil, once a trainer has made a ring of their own. */
export const RING_ORDERS: readonly RingOrder[] = Object.freeze([
  { id: 'cart', who: 'The coal-carrier', note: 'For the harness of a coalette who has opinions.', marks: [1, 0, 1, 0, 1], done: [], metal: 'c', need: RING_FLAGS.own, flag: 'ring:cart', thanks: 'He jingles now. He goes round twice so everybody hears it.' },
  { id: 'watch', who: 'The fire-watch', note: 'To hang a lamp on. It should look like it means it.', marks: [3, 0, 3, 0, 3], done: [], metal: 'i', need: RING_FLAGS.own, flag: 'ring:watch', thanks: 'Hangs dead straight. He walked the rail line twice to show it to nobody.' },
  { id: 'bread', who: 'The flatbread-seller', note: 'A ring to turn the bread with. No horns, please.', marks: [1, 2, 0, 2, 1], done: [], metal: 'b', need: RING_FLAGS.own, flag: 'ring:bread', thanks: 'The bread comes off with a pattern on it. She charges one more for the pattern.' },
  { id: 'boots', who: 'The cobbler', note: 'Everything he has seen on other rings, on this one.', marks: [2, 3, 1, 3, 0], done: [], metal: 'c', need: RING_FLAGS.own, flag: 'ring:boots', thanks: 'He says it is too much. He has it on a string round his neck.' },
  { id: 'teo', who: "Sable's neighbour", note: "For Teo's orb, in Solenne. A loud one. He's twelve.", marks: [3, 1, 3, 2, 3], done: [], metal: 's', need: RING_FLAGS.teoAsked, flag: 'ring:teo', thanks: 'She wrapped it in a tea towel and it went out with the evening post.' },
]);

export const RING_FLAG_IDS: readonly string[] = Object.freeze([...Object.values(RING_FLAGS).sort(), ...RING_ORDERS.map((o) => o.flag)]);

const F = RING_FLAGS;
/**
 * What the people of the town have to say about it, each once: every row sets a step, so nobody's own lines or quest are ever covered for long. The first
 * row that fits speaks.
 */
export const RING_TALK: readonly RoundTalk[] = Object.freeze([
  {
    npc: 'cinderhold.smith', need: [], not: [F.heard], sets: F.heard,
    lines: [
      "Turn one of your orbs over some time. The gem is the gem. The ring round it is Cinderhold work, and every one I make is the same.",
      "People used to make their own. There's an anvil at the end of the lava jetty: Karn's father's. It came through the fire, black down one side.",
      "Nobody has hit it since. Brann Sorrel has the tongs. He's the yardmaster, by the square. He'll say he hasn't.",
    ],
  },
  {
    npc: 'cinderhold.yardmaster', need: [F.heard], not: [F.tongs], sets: F.tongs,
    lines: [
      "Who told you I had the tongs? ...I was his bellows-boy. I was ten. The night it burned I'd gone home for my supper.",
      'He had a ring on that anvil. Five places on a ring, and he had done two. It is still lying there.',
      "Three breaths and the fire flares. The iron stays white for three blows and not one more. He'd count them out loud.",
      "Take the tongs. It won't be me on the bellows this time. You've an Ewamon with lungs on it, I expect.",
    ],
  },
  {
    npc: 'cinderhold.yardmaster', need: [F.own], not: [F.brann], sets: F.brann,
    lines: [
      'I heard it from the yard. Three blows, and then none. I had a crate in my arms and I stood there counting.',
      "Karn came by. He wanted to know if his father ever had two anvils. I said he'd only the one. He thanked me, and forgot his hat.",
    ],
  },
  {
    npc: 'cinderhold.smith', need: [F.own], not: [F.smith], sets: F.smith,
    lines: ["I've made one with a crooked horn on it. The shop sent it back. It's the best thing I've done in years.", "There's a slate by the anvil, if you've blows to spare. People have started asking."],
  },
  {
    npc: 'cinderhold.sable_neighbour', need: [F.own], not: [F.teoAsked], sets: F.teoAsked,
    lines: ["You're the one on the jetty. Sable's brother collects orbs, in his hospital bed. He has eleven, and every ring is the same.", "I've put him on your slate. Teo. Make it a loud one. He's twelve."],
  },
  {
    npc: 'solenne.hospital_nurse', need: ['ring:teo'], not: [F.teoTold], sets: F.teoTold,
    lines: ["Teo got a parcel from Cinderhold. A tea towel, and a ring in it with horns on. It's on the bedpost and I'm to knock before I dust it."],
  },
]);

/** What is said at the anvil to somebody who has not got the tongs. */
export const RING_NOT_YET = "There's a ring on the anvil, half done, and nothing to hold it with. The smith on the west side of the square may know.";

/** Titles the ring earns. */
export const RING_TITLES: readonly { readonly title: string; readonly flag: string }[] = Object.freeze([
  { title: 'Ringmaker', flag: F.own },
  { title: 'By Appointment', flag: F.slate },
]);
