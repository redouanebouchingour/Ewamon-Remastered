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
  id: 'old', who: "Karn's father", note: 'The foot and the hips are done. Strike the crown, the shoulders and the sides while the iron is white.', marks: [3, 3, 3, 1, 0] as const, done: [3, 4] as const,
  metal: 'i', need: null, flag: RING_FLAGS.old, thanks: 'This ring waited on the anvil for twenty-two years, and you finished it! The fire is still hot. Now you can make your own.',
});

/** The slate by the anvil, once a trainer has made a ring of their own. */
export const RING_ORDERS: readonly RingOrder[] = Object.freeze([
  { id: 'cart', who: 'The coal-carrier', note: 'A ring for the harness of my Coalette. He loves it when something jingles.', marks: [1, 0, 1, 0, 1], done: [], metal: 'c', need: RING_FLAGS.own, flag: 'ring:cart', thanks: 'The Coalette jingles when he walks now. He goes round the square twice, so everybody can hear it!' },
  { id: 'watch', who: 'The fire-watch', note: 'A strong ring to hang my lamp on, with horns so that it looks a bit scary.', marks: [3, 0, 3, 0, 3], done: [], metal: 'i', need: RING_FLAGS.own, flag: 'ring:watch', thanks: 'The lamp hangs perfectly straight. The fire-watch is so proud that he showed it to the whole street.' },
  { id: 'bread', who: 'The flatbread-seller', note: 'A ring to turn my bread with. No horns, please, because they make holes in it.', marks: [1, 2, 0, 2, 1], done: [], metal: 'b', need: RING_FLAGS.own, flag: 'ring:bread', thanks: 'Every flatbread has a pretty pattern on it now. She asks a little more money for the ones with a pattern.' },
  { id: 'boots', who: 'The cobbler', note: "I've seen rings with notches, studs, wraps and horns. I'd like all four on mine, please!", marks: [2, 3, 1, 3, 0], done: [], metal: 'c', need: RING_FLAGS.own, flag: 'ring:boots', thanks: "He says it's far too much for one ring. But he loves it, and he wears it on a string round his neck." },
  { id: 'teo', who: "Sable's neighbour", note: "For Sable's little brother Teo, who is in hospital in Solenne. He's twelve, so make it a wild one!", marks: [3, 1, 3, 2, 3], done: [], metal: 's', need: RING_FLAGS.teoAsked, flag: 'ring:teo', thanks: 'She wrapped the ring in a tea towel and sent it to Teo with the evening post.' },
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
      "Look at one of your orbs. It's a gem with a metal ring round it. I make those rings here in Cinderhold, and they're all the same.",
      "But people used to make their own! You need the anvil at the end of the jetty, over the lava. It belonged to Karn's father.",
      "You'll need his tongs, too. Brann Sorrel has them. He's the yardmaster, by the square. He'll say he doesn't, so ask twice!",
    ],
  },
  {
    npc: 'cinderhold.yardmaster', need: [F.heard], not: [F.tongs], sets: F.tongs,
    lines: [
      "Who told you I have the tongs? All right, I do. When I was ten I worked the bellows for Karn's father, to blow air into his fire.",
      "He was making a ring on the night his forge burned down. I'd gone home for supper. The ring is still on the anvil, half done.",
      'Take the tongs and finish it for him, please! Blow air into the fire three times. Then the iron stays white for three blows.',
      'Your Ewamon can work the bellows for you. And when his ring is done, you can make one of your own.',
    ],
  },
  {
    npc: 'cinderhold.yardmaster', need: [F.own], not: [F.brann], sets: F.brann,
    lines: [
      'I heard you hammering! I stood still with a crate in my arms and counted the blows, just like I did when I was ten.',
      'Karn came and asked me if his father ever had two anvils. No, only one, I said. He went so quiet that he forgot his hat here.',
    ],
  },
  {
    npc: 'cinderhold.smith', need: [F.own], not: [F.smith], sets: F.smith,
    lines: ["I saw your ring, and now I've made a strange one too, with a crooked horn. It's the best thing I've made in years!", "Would you like to make more? There's a slate by the anvil. People write down there which ring they would like to have."],
  },
  {
    npc: 'cinderhold.sable_neighbour', need: [F.own], not: [F.teoAsked], sets: F.teoAsked,
    lines: ["You're the one who makes rings! Sable's little brother Teo is in hospital in Solenne. He collects orbs, but the rings are all alike.", "I wrote his name on the slate by the anvil. Please make him a really wild ring, with lots of horns. He's twelve!"],
  },
  {
    npc: 'solenne.hospital_nurse', need: ['ring:teo'], not: [F.teoTold], sets: F.teoTold,
    lines: ["Teo got a parcel from Cinderhold, with your ring in it! It hangs on his bed, and I have to ask him before I'm allowed to dust it."],
  },
]);

/** What is said at the anvil to somebody who has not got the tongs. */
export const RING_NOT_YET = "There's an unfinished ring on this anvil, but you need tongs to work on it. Ask the smith, on the west side of the square.";

/** Titles the ring earns. */
export const RING_TITLES: readonly { readonly title: string; readonly flag: string }[] = Object.freeze([
  { title: 'Ringmaker', flag: F.own },
  { title: 'By Appointment', flag: F.slate },
]);
