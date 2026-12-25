/**
 * The walk home in Vesperveil (.design/vesperveil.md, SPEC §3.37): a lantern that nobody holds, seven doors with a cord of names beside each, and what stands under every cord. After dark
 * the lantern goes along behind whoever turns their back on it, as far as they go without looking round.
 *
 * A layer of its own, like `windRound.ts`: nothing here is read by the plan, the sculpt or the heightfield. The rules (how it follows, when its candle goes, which door is whose) are pure
 * functions in `../homeward.ts`, used by the server and the client alike.
 */
import type { TypeName } from '@ewa/core';
import type { RoundTalk } from './windRound';

/** What can stand under a cord, and what is heard of it in the dark by somebody who knows that door well. */
export interface HomeSign {
  readonly id: string;
  /** as the interface names it, once it has been heard */
  readonly name: string;
  readonly heard: string;
}
export const HOME_SIGNS: readonly HomeSign[] = Object.freeze([
  { id: 'bell', name: 'Something that rings', heard: 'Something small rings behind you, once, as if a sleeve had brushed it. It sounds like a thing that always happens.' },
  { id: 'step', name: 'A step too many', heard: 'Behind you a foot comes down harder than it meant to. There is one step more than you would think.' },
  { id: 'broom', name: 'A broom, knocked over', heard: 'A clatter, close by. Then the small sounds of somebody standing a broom up again, hoping nobody woke.' },
  { id: 'boots', name: 'Boots coming off', heard: 'Two soft thumps behind you, one and then the other. Boots, coming off, before the door.' },
  { id: 'rosemary', name: 'Rosemary', heard: 'It smells of rosemary, all at once, the way it does when you brush past a pot of it in the dark.' },
  { id: 'bowl', name: 'A tin bowl', heard: 'A tin bowl is being pushed along a stone, slowly, with a nose. Something has been waiting up for somebody.' },
  { id: 'chime', name: 'Glass on a string', heard: 'There is no wind. Bits of glass are knocking together anyway, just over your head, where there is nothing.' },
]);

export interface HomeDoor {
  readonly id: string;
  /** as the interface names it */
  readonly name: string;
  /** the post with the cord */
  readonly x: number;
  readonly z: number;
  /** which way it looks: away from the house (0 = +z) */
  readonly yaw: number;
  /** what stands under it: any two of them say which door it is */
  readonly signs: readonly [string, string, string];
  /** the names on the cord that have always been there */
  readonly cord: string;
}
export const HOME_DOORS: readonly HomeDoor[] = Object.freeze([
  { id: 'well', name: 'the house by the well', x: -20.9, z: -6.7, yaw: 1.207, signs: ['bell', 'step', 'broom'], cord: "Three names in the same careful hand, and a fourth slip that only says 'him'." },
  { id: 'thatch', name: 'the house with the thatch', x: 19.5, z: -12.4, yaw: -1.045, signs: ['step', 'boots', 'bowl'], cord: "Two names, and under them a very old slip that says LINNET. Somebody has drawn a bird on it." },
  { id: 'east', name: 'the house on the east road', x: 21.8, z: 9.9, yaw: -1.935, signs: ['bell', 'boots', 'rosemary'], cord: 'Five names. One of them is crossed out, and written in again, and crossed out.' },
  { id: 'graves', name: 'the house under the graves', x: -18.5, z: 8.1, yaw: 2.045, signs: ['bell', 'bowl', 'chime'], cord: 'One name, and a great deal of cord. Somebody lives in hope.' },
  { id: 'shop', name: 'the shop', x: 5.3, z: 24.4, yaw: -2.868, signs: ['broom', 'boots', 'chime'], cord: "The shopkeeper's name, and a price." },
  { id: 'healers', name: 'the Healers', x: -10.8, z: 20.7, yaw: 2.725, signs: ['step', 'rosemary', 'chime'], cord: 'Everybody who ever slept here, by the look of it. The cord goes round the post eleven times.' },
  { id: 'medium', name: "the Medium's house", x: -2.4, z: 4.4, yaw: 0, signs: ['broom', 'rosemary', 'bowl'], cord: 'Nyx Hollow. And a slip with nothing on it, because somebody asked her to leave it up.' },
]);

export const HOMEWARD = Object.freeze({
  zoneId: 'vesperveil' as const,
  /** the hook by the graveyard gate where the lantern hangs until somebody turns their back on it */
  hook: Object.freeze({ x: -24.6, z: 26.4 }),
  /** a trainer this close (m) to the hook may start, and this close to a cord may ask there */
  useM: 3.5,
  /** two lengths of candle, two of dark (Nyx's hall: `DARK`, lit 2, dark 2), each this long (ms) */
  lit: 2, dark: 2, beatMs: 6000,
  /** in the dark this long (ms) before anything is heard */
  hearMs: 2600,
  /** it follows this far behind (m), this fast (m/s: nobody who is tired walks faster), and has lost whoever is this far away (m) */
  gapM: 2.3, pace: 2.6, loseM: 14,
  /** looking round is looking within this of it (rad), for this long (ms) */
  lookRad: 0.95, lookMs: 850,
  /** it has to have come up this close (m) before anybody can ask at a door */
  doorM: 6,
  /** a walk is over after this long (ms) */
  idleMs: 900_000,
  /** names on a cord */
  names: 6,
});

/** Whose Ewamon brings the candle back (core `hall.ts` LIGHT), and beside whose the lantern finds its way in the dark. */
export const HOME_LIGHT: readonly TypeName[] = Object.freeze(['Fire', 'Electric', 'Fairy', 'Cosmic']);
export const HOME_DARK: readonly TypeName[] = Object.freeze(['Ghost', 'Dark']);

/** Somebody to walk home: the first is the story's, the others come one a day. */
export interface HomeLight {
  readonly id: string;
  /** what goes on the slip */
  readonly name: string;
  readonly door: string;
  /** the order in which that door's three signs are heard */
  readonly order: readonly [string, string, string];
  /** what there is to see when it is home */
  readonly bye: string;
}
export const HOME_LIGHTS: readonly HomeLight[] = Object.freeze([
  { id: 'linnet', name: 'Linnet', door: 'thatch', order: ['bowl', 'step', 'boots'], bye: 'The lantern goes past you and hangs itself up. It has had a long time to think about how.' },
  { id: 'marten', name: 'Marten Hale', door: 'well', order: ['step', 'broom', 'bell'], bye: 'It goes round by the back. It has done that before, you can tell, so as not to wake anybody.' },
  { id: 'josse', name: 'Josse Plum', door: 'east', order: ['boots', 'bell', 'rosemary'], bye: 'It stops at the door and will not go in. Then somebody laughs, indoors, and it does.' },
  { id: 'ina', name: 'Ina Lark', door: 'shop', order: ['chime', 'broom', 'boots'], bye: 'It only wants to see whether the shutter is down. It is. It was down the last time too. Good.' },
  { id: 'edric', name: 'Edric Ash', door: 'healers', order: ['rosemary', 'chime', 'step'], bye: 'Straight up the stairs, two at a time, and a light in a window that was dark a moment ago.' },
  { id: 'ness', name: 'Ness Moor', door: 'graves', order: ['bowl', 'bell', 'chime'], bye: 'It stands on the step for a while and looks at the garden. You look at it too. It is a nice garden.' },
  { id: 'somebody', name: 'Somebody', door: 'medium', order: ['broom', 'bowl', 'rosemary'], bye: "There is no name for this one. You write 'Somebody', and the light goes up as if you had guessed it." },
]);

/** How far the walk has come for a trainer. No gate, beat or league row reads any of these. */
export const HOMEWARD_FLAGS = Object.freeze({
  /** the lantern-maker has said which of his lanterns comes back by itself */
  asked: 'home:asked',
  /** Linnet is home */
  walked: 'home:walked',
  /** Nyx Hollow knows whose the last line is */
  nyx: 'home:nyx',
  /** somebody walked home without looking round and without a wrong door */
  front: 'home:front',
  /** said once, after it */
  grave: 'home:grave', maker: 'home:maker',
});
export const HOMEWARD_FLAG_IDS: readonly string[] = Object.freeze(Object.values(HOMEWARD_FLAGS).sort());

const F = HOMEWARD_FLAGS;
/** What people have to say about it, each once (every row sets a step). The first row that fits speaks. */
export const HOMEWARD_TALK: readonly RoundTalk[] = Object.freeze([
  {
    npc: 'vesperveil.lantern_maker', need: ['badge:fault'], not: [F.asked], sets: F.asked,
    lines: [
      "One of mine comes back every morning with its candle gone, and nobody took it out. It's on the hook by the graveyard gate.",
      "They say it goes along behind people, after dark, as far as they go without looking round. Nobody's ever got far. You would look, wouldn't you?",
      "If you feel like a walk: turn your back on it and go slowly. When the candle goes, stand still and listen. It comes back on by itself. Mostly.",
    ],
  },
  {
    npc: 'vesperveil.medium', need: [F.walked, 'grove_harvested'], not: [F.nyx], sets: F.nyx,
    lines: [
      "Every night, when they've finished reading, there's one more line. 'All in.' Very quietly. I took it for the end of the form.",
      "She said it to you? Out loud, at a door? ...The house with the thatch.",
      "Then it was never theirs. Four hundred nights somebody's been telling me I'm home, and I wrote it down and filed it.",
      '(She goes to the door, and says something into the dark. She does not say what.)',
    ],
  },
  {
    npc: 'vesperveil.lantern_maker', need: [F.nyx], not: [F.maker], sets: F.maker,
    lines: ["It still goes out at night, by itself. It's back by midnight now, though, and there's candle left. I think it only looks to see who's late."],
  },
  {
    npc: 'vesperveil.gravetender', need: [F.walked], not: [F.grave], sets: F.grave,
    lines: [
      "Nothing's buried here, so nobody's ever late for it. But there's always been somebody waiting by my gate, and last night there wasn't.",
      "There's another one there now. There's more than you'd think. They only want somebody to go in front.",
    ],
  },
]);

/** Said at the hook to somebody who has not heard of it, by day, and when everybody is home. */
export const HOMEWARD_NOT_YET = 'A lantern on a hook. The candle is burnt right down. The lantern-maker by the shop may know whose it is.';
export const HOMEWARD_DAY = 'A lantern on a hook, in broad daylight. It looks like any other. Come back after dark.';
export const HOMEWARD_ALL_IN = 'The hook is empty. Everybody who was out tonight is in. There will be somebody else tomorrow.';

/** Titles the walk earns. */
export const HOMEWARD_TITLES: readonly { readonly title: string; readonly flag: string }[] = Object.freeze([
  { title: 'All In', flag: F.walked },
  { title: 'Eyes Front', flag: F.front },
]);
