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
  { id: 'bell', name: 'A small bell', heard: 'You hear a small bell behind you. It rings once, as if somebody brushed past it.' },
  { id: 'step', name: 'Stone steps', heard: 'Behind you, somebody walks up two stone steps. It sounds like the steps in front of a house.' },
  { id: 'broom', name: 'A broom', heard: 'Something falls over behind you. It sounds like a wooden broom. Then somebody quietly puts it back against the wall.' },
  { id: 'boots', name: 'A pair of boots', heard: 'You hear two soft thumps behind you. Somebody takes off their boots and puts them down next to a door.' },
  { id: 'rosemary', name: 'A rosemary bush', heard: 'Suddenly you smell rosemary, as if somebody walked past a pot with the herb in it.' },
  { id: 'bowl', name: 'A tin food bowl', heard: 'A tin bowl scrapes over the stones. A pet is eating from it, or pushing it along with its nose.' },
  { id: 'chime', name: 'A glass wind chime', heard: "You hear bits of glass tinkling above your head, like a wind chime at somebody's door." },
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
  { id: 'well', name: 'the house by the well', x: -20.9, z: -6.7, yaw: 1.207, signs: ['bell', 'step', 'broom'], cord: "Four people live here. Three have their name on a slip. The fourth slip only says 'him'." },
  { id: 'thatch', name: 'the house with the thatch', x: 19.5, z: -12.4, yaw: -1.045, signs: ['step', 'boots', 'bowl'], cord: 'Two people live here. Under their names hangs a very old slip that says LINNET, with a drawing of a bird on it.' },
  { id: 'east', name: 'the house on the east road', x: 21.8, z: 9.9, yaw: -1.935, signs: ['bell', 'boots', 'rosemary'], cord: 'Five people live here. One name has been crossed out, written down again, and crossed out again.' },
  { id: 'graves', name: 'the house under the graves', x: -18.5, z: 8.1, yaw: 2.045, signs: ['bell', 'bowl', 'chime'], cord: 'One person lives here. There is a lot of cord left over, in case more people want to move in.' },
  { id: 'shop', name: 'the shop', x: 5.3, z: 24.4, yaw: -2.868, signs: ['broom', 'boots', 'chime'], cord: 'The shopkeeper lives here. There is a price tag under the name, probably by mistake.' },
  { id: 'healers', name: 'the Healers', x: -10.8, z: 20.7, yaw: 2.725, signs: ['step', 'rosemary', 'chime'], cord: 'Everybody who has ever slept at the Healers put their name here. The cord goes round the post eleven times.' },
  { id: 'medium', name: "the Medium's house", x: -2.4, z: 4.4, yaw: 0, signs: ['broom', 'rosemary', 'bowl'], cord: 'Nyx Hollow lives here. There is also an empty slip, because somebody without a name asked her to hang it up.' },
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
  { id: 'linnet', name: 'Linnet', door: 'thatch', order: ['bowl', 'step', 'boots'], bye: 'The lantern floats past you and hangs itself up beside the door. Linnet is home.' },
  { id: 'marten', name: 'Marten Hale', door: 'well', order: ['step', 'broom', 'bell'], bye: 'The lantern goes round to the back door, very quietly, so nobody wakes up. Marten Hale is home.' },
  { id: 'josse', name: 'Josse Plum', door: 'east', order: ['boots', 'bell', 'rosemary'], bye: 'The lantern waits at the door for a moment. Then you hear laughing inside, and it goes in. Josse Plum is home.' },
  { id: 'ina', name: 'Ina Lark', door: 'shop', order: ['chime', 'broom', 'boots'], bye: 'The lantern checks if the shop is locked for the night. It is, so it goes in happily. Ina Lark is home.' },
  { id: 'edric', name: 'Edric Ash', door: 'healers', order: ['rosemary', 'chime', 'step'], bye: 'The lantern hurries up the stairs, and a light goes on behind a dark window. Edric Ash is home.' },
  { id: 'ness', name: 'Ness Moor', door: 'graves', order: ['bowl', 'bell', 'chime'], bye: 'The lantern stops on the doorstep and looks at the garden for a while. Then it goes in. Ness Moor is home.' },
  { id: 'somebody', name: 'Somebody', door: 'medium', order: ['broom', 'bowl', 'rosemary'], bye: "Nobody remembers this one's name, so you write 'Somebody' on the slip. The light burns brighter. They are home." },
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
      'One of my lanterns leaves its hook by itself at night! I think a ghost carries it. It hangs by the graveyard gate.',
      "After dark it follows anybody who turns their back on it. I think it wants to go home. But if you look round, it's gone.",
      "Walk slowly. When the candle goes out, stand still and listen: you'll hear what stands at its front door. Find that house!",
    ],
  },
  {
    npc: 'vesperveil.medium', need: [F.walked, 'grove_harvested'], not: [F.nyx], sets: F.nyx,
    lines: [
      "Every night, when the Office has finished reading its list, I hear one more voice. Very softly, it says 'All in'.",
      "You heard it too? At the house with the thatched roof? Then it isn't the Office at all. It's Linnet!",
      "She's telling me that everybody is safely home. I've heard her for four hundred nights, and I never knew who she was.",
      '(Nyx opens her door, looks out into the dark street, and says: "Thank you, Linnet. Good night.")',
    ],
  },
  {
    npc: 'vesperveil.lantern_maker', need: [F.nyx], not: [F.maker], sets: F.maker,
    lines: ["Linnet's lantern still leaves by itself at night, but it's back by midnight now. I think she only checks if everybody is home."],
  },
  {
    npc: 'vesperveil.gravetender', need: [F.walked], not: [F.grave], sets: F.grave,
    lines: [
      "There was always a ghost waiting at my gate. Last night it was gone! You walked it home, didn't you? That was kind.",
      "There's another lantern on the hook now. More ghosts want to go home. One comes every night, if you'd like to help again.",
    ],
  },
]);

/** Said at the hook to somebody who has not heard of it, by day, and when everybody is home. */
export const HOMEWARD_NOT_YET = 'A lantern hangs on this hook. Its candle has burnt right down. Ask the lantern-maker by the shop about it.';
export const HOMEWARD_DAY = 'This lantern only moves at night. Come back after dark, then turn your back on it.';
export const HOMEWARD_ALL_IN = 'The hook is empty. You have already walked this ghost home tonight. Another lantern will hang here tomorrow.';

/** Titles the walk earns. */
export const HOMEWARD_TITLES: readonly { readonly title: string; readonly flag: string }[] = Object.freeze([
  { title: 'All In', flag: F.walked },
  { title: 'Eyes Front', flag: F.front },
]);
