/**
 * What is new since somebody was here last, for the welcome card (world/ReturnCard.tsx): five things at most, the most fun first, each with where to go,
 * and only what this trainer can do today and has not done yet. Whoever left before the first badge hears of herds and camps, a Champion of the tower.
 *
 * One edition at a time: a release with something to tell gets a new `EDITION` and new rows, and the old rows go. It is told once, in this browser; an
 * account made after the edition came out never hears of it, since to them all of it was always there.
 */
import { LINE_FLAGS, RING_FLAGS, ROUND_FLAGS, TALES, taleNext } from '@ewa/content';
import type { IconName } from '../ui/Icon';
import { PHOTO } from './unlocks';

export const EDITION = { id: '2026-12-25', at: Date.parse('2026-12-25T15:00:00Z') } as const;
export const NEW_MAX = 5;

export interface NewsFacts {
  readonly badges: number;
  readonly champion: boolean;
  readonly flags: ReadonlySet<string>;
}
export interface NewsRow {
  readonly id: string;
  readonly icon: IconName;
  readonly text: string;
  /** where it is, in words */
  readonly where: string;
  /** a page, `PHOTO`, or null: it is out in the world */
  readonly to: string | null;
}

/** One side story at a time, in the words of somebody who saw it: the last one that is open to them and that they have not begun. */
const STORY: Readonly<Record<string, readonly [text: string, where: string]>> = {
  tale_the_queue: ['People in the capital are standing in a queue, and none of them knows what it is for.', 'The square in Solenne'],
  tale_quiet_siege: ['One man in a tent is trying to conquer Forgewall all by himself. He thinks he has won.', 'Siege Road, just outside the gate'],
  tale_two_lunches: ['A Caldermole waits by the mine every day with a lunch tin. Find out for whom.', 'The square in Marrowdig'],
  tale_tea_for_two: ['An old woman would like you to come and drink tea with her.', 'The west side of Vesperveil'],
  tale_over_here: ['Somebody in the marsh calls for help every night. Find out who it is.', 'The marsh-warden, Tide Route'],
  tale_same_minute: ['All the clocks in Stormrook are slow, and the clockmaker does not know why.', 'The clockmaker, Stormrook'],
};
const TELL: readonly string[] = ['tale_two_lunches', 'tale_over_here', 'tale_quiet_siege', 'tale_tea_for_two', 'tale_the_queue', 'tale_same_minute'];

interface Row extends NewsRow { readonly when: (f: NewsFacts) => boolean }
const ROWS: readonly Row[] = [
  { id: 'bells', icon: 'star', text: 'Eight bells hang over Skyrend, and nobody has rung them all for forty years.', where: 'Rowan Vane, by the shrine in Skyrend', to: null, when: (f) => f.badges >= 7 && !f.flags.has(ROUND_FLAGS.lamps) },
  { id: 'ring', icon: 'orb', text: 'You can make your own ring for your orbs, on an anvil in Cinderhold.', where: 'Ask the smith in Cinderhold', to: null, when: (f) => f.badges >= 1 && !f.flags.has(RING_FLAGS.own) },
  { id: 'story', icon: 'quest', text: '', where: '', to: null, when: () => true },
  { id: 'tower', icon: 'sword', text: 'The battle tower has five floors now, and new opponents every week.', where: 'The league hall in Solenne', to: '/play/champion', when: (f) => f.champion },
  { id: 'roamer', icon: 'star', text: 'A legendary Ewamon walks the routes this season. Follow its tracks to find it.', where: 'The map shows on which road', to: '/play/map', when: (f) => f.badges >= 6 },
  { id: 'line', icon: 'moon', text: 'One street in Stormrook is dark every night. You can help to give it light again.', where: 'The child by the square, Stormrook', to: null, when: (f) => f.badges >= 3 && !f.flags.has(LINE_FLAGS.lit) },
  { id: 'herds', icon: 'leaf', text: 'Herds of wild Ewamon live along the roads now. Sneak, and they let you come close.', where: 'Every route, from Mire Route on', to: null, when: () => true },
  { id: 'camp', icon: 'heart', text: 'Sit down at a camp fire, and your whole team lies down round it.', where: "A travellers' camp, on any route", to: null, when: () => true },
  { id: 'hall', icon: 'trophy', text: 'Every gym has its own special rule now. The leader explains it before the battle.', where: 'The next gym', to: null, when: (f) => f.badges < 8 },
  { id: 'photo', icon: 'camera', text: 'Your whole team fits in the picture now.', where: 'Photo mode', to: PHOTO, when: () => true },
  { id: 'phone', icon: 'user', text: 'You can play on your phone, held on its side.', where: 'The same address, the same account', to: null, when: () => true },
];

export function whatsNew(f: NewsFacts): readonly NewsRow[] {
  const tale = TELL.find((id) => { const t = TALES.find((x) => x.id === id); return t !== undefined && taleNext(t, f.flags) === t.steps[0]; });
  return ROWS.filter((r) => r.when(f) && (r.id !== 'story' || tale !== undefined))
    .slice(0, NEW_MAX)
    .map(({ when: _when, ...r }) => (r.id === 'story' ? { ...r, text: STORY[tale!]![0], where: STORY[tale!]![1] } : r));
}

const KEY = 'ewa:told-new';
/** Whether this trainer was here before the edition and has not been told of it. */
export function editionDue(userId: string, createdAt: number): boolean {
  try {
    return createdAt < EDITION.at && localStorage.getItem(`${KEY}:${userId}`) !== EDITION.id;
  } catch (_e) {
    return false; // nowhere to write that it was told: better never than every time
  }
}
export function editionTold(userId: string): void {
  try {
    localStorage.setItem(`${KEY}:${userId}`, EDITION.id);
  } catch (_e) {
    // told again on the next visit
  }
}
