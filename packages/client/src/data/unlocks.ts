/**
 * Systems that open one at a time (.design/first-hour.md). A new trainer's menu starts with what the first minutes need;
 * the rest joins when it first makes sense, each with a small announcement (state/moments.ts). Only the menu, the hot
 * keys and the announcements read this: the server refuses nothing for it, a link into a panel always works, and an
 * account made before `UNLOCKS_SINCE` has everything open, so no save loses a panel it uses.
 */
import { BIKE_ITEM, BIKE_PRICE, POSTGAME_FLAG } from '@ewa/content';
import type { ZoneId } from '@ewa/content';
import type { IconName } from '../ui/Icon';
import type { Inventory, Profile, Progression } from '../state/session';

export const UNLOCKS_SINCE = Date.UTC(2026, 11, 24);

export interface UnlockFacts {
  readonly badges: number;
  readonly caught: boolean;
  /** has won a battle */
  readonly won: boolean;
  readonly metSable: boolean;
  /** something is in the box, or the next catch goes there */
  readonly boxed: boolean;
  readonly trainerLevel: number;
  /** holds the title */
  readonly champion: boolean;
}

export interface Unlock {
  /** the panel's route */
  readonly to: string;
  readonly label: string;
  readonly icon: IconName;
  readonly when: (f: UnlockFacts) => boolean;
  /** "after your first badge": for the menu's last line and the hot key's answer */
  readonly how: string;
  /** what it is, on the announcement; null = it joins the menu without one */
  readonly line: string | null;
}

/** In the order they are likely to open, which is the order they are announced in. */
export const UNLOCKS: readonly Unlock[] = [
  { to: '/play/shop', label: 'Shop', icon: 'shop', when: (f) => f.won || f.caught, how: 'after your first win', line: 'You have money to spend. Potions and orbs, here and in every other town.' },
  { to: '/play/history', label: 'History', icon: 'clock', when: (f) => f.won || f.caught, how: 'after your first win', line: null },
  { to: '/play/dex', label: 'Dex', icon: 'dex', when: (f) => f.caught, how: 'after your first catch', line: null },
  { to: '/play/journal', label: 'Journal', icon: 'leaf', when: (f) => f.metSable, how: 'after you meet Sable', line: null },
  { to: '/play/memories', label: 'Memories', icon: 'eye', when: (f) => f.metSable, how: 'after you meet Sable', line: null },
  { to: '/play/rumours', label: 'Rumours', icon: 'tag', when: (f) => f.metSable, how: 'after you meet Sable', line: 'What people in town are talking about today, and every word of it is true.' },
  { to: '/play/pass', label: 'Pass', icon: 'pass', when: (f) => f.trainerLevel >= 2 || f.badges >= 1, how: 'at trainer level 2', line: 'Every trainer level pays something, and three small jobs a day pay on top. All of it is free.' },
  { to: '/play/box', label: 'Box', icon: 'box', when: (f) => f.boxed, how: 'when your party is full', line: 'Six walk with you. Everyone else rests here, and you can swap them whenever you like.' },
  { to: '/play/dreamrift', label: 'Dreamrift', icon: 'moon', when: (f) => f.badges >= 1, how: 'after your first badge', line: 'A new dream every day, and it pays more with every badge. Three of yours sleep in at Lv 50, so your team is ready now.' },
  { to: '/play/pvp', label: 'PvP', icon: 'sword', when: (f) => f.badges >= 1, how: 'after your first badge', line: 'Battle other trainers with healed copies of your team. Nothing you own is at risk.' },
  { to: '/play/rankings', label: 'Rankings', icon: 'trophy', when: (f) => f.badges >= 1, how: 'after your first badge', line: null },
  { to: '/play/guild', label: 'Guild', icon: 'guild', when: (f) => f.badges >= 2, how: 'after your second badge', line: 'Raise your own banner. Your tag stands beside your name wherever people see it, and anybody can join you later.' },
  { to: '/play/market', label: 'Market', icon: 'market', when: (f) => f.badges >= 2, how: 'after your second badge', line: 'The market has a stall of its own: three Ewamon a day, one of them hard to find. Put one of yours up beside them.' },
  { to: '/play/factions', label: 'Factions', icon: 'shield', when: (f) => f.badges >= 3, how: 'after your third badge', line: 'Majin or Tenjin. Pick a side early: every raid you beat and every daily job counts for it, and the winner holds the sky over Solenne.' },
  { to: '/play/den', label: 'Giant Den', icon: 'orb', when: (f) => f.badges >= 4, how: 'after your fourth badge', line: 'Four chambers, four giants. Whatever your crew beats down there, you can catch.' },
  { to: '/play/champion', label: 'What is left', icon: 'star', when: (f) => f.champion, how: 'when you hold the title', line: null },
];

/**
 * Things that have no panel of their own, or whose panel was open all along, told once when the road makes them useful
 * (.design/second-hour.md). `until`: past this many badges it is old news and is never told.
 */
export interface Pointer {
  readonly id: string;
  readonly label: string;
  readonly icon: IconName;
  /** `behind`: levels between the best of the party and the last of the box */
  readonly when: (f: { readonly badges: number; readonly money: number; readonly items: Readonly<Record<string, number>>; readonly behind: number; readonly visited: (zoneId: ZoneId) => boolean; readonly flag: (id: string) => boolean }) => boolean;
  readonly until: number;
  readonly line: string;
  /** where its button goes: a panel, photo mode, or nowhere */
  readonly to: string | null;
}

export const PHOTO = 'photo';

export const POINTERS: readonly Pointer[] = [
  { id: 'travel', label: 'Fast travel', icon: 'map', when: (f) => f.badges >= 1 && f.visited('cinderhold'), until: 4, line: 'Pick any town you have stood in on the map and you are there. No need to walk back.', to: '/play/map' },
  { id: 'bike', label: 'A bicycle', icon: 'shop', when: (f) => f.visited('saltmourn') && f.money >= BIKE_PRICE && (f.items[BIKE_ITEM] ?? 0) === 0, until: 7, line: 'You have enough for the one in the shop at Saltmourn. Half as fast again as running, on every road.', to: '/play/map' },
  { id: 'photo', label: 'Photo mode', icon: 'camera', when: (f) => f.visited('tide_route'), until: 5, line: 'The marsh is worth a picture. Pick the hour, the weather and a pose, and keep it.', to: PHOTO },
  { id: 'fires', label: 'Other trainers\' fires', icon: 'heart', when: (f) => f.badges >= 1, until: 3, line: 'Whoever stops on the road makes camp there. Rest at their fire and your team is healed, and they will hear you came by.', to: null },
  { id: 'raids', label: 'Raids', icon: 'orb', when: (f) => f.badges >= 3, until: 6, line: 'A giant stands on every route for half an hour, every two hours. You never face it alone. Beat it and you may catch it.', to: null },
  { id: 'daycare', label: 'The Daycare', icon: 'heart', when: (f) => f.badges >= 3 && f.behind >= 10, until: 8, line: 'Nan Hob in Mirevale minds two of yours at a time. Each learns a level every half hour, eight at most, and you pay when you fetch it.', to: '/play/daycare' },
  { id: 'tms', label: 'New moves', icon: 'shop', when: (f) => f.visited('stormrook'), until: 5, line: 'Shops from the harbour on sell TMs. One TM teaches as many Ewamon as you like, for ever.', to: '/play/shop' },
  // the second half (.design/third-hour.md): a new thing on every stretch, and three as the credits end
  { id: 'tutors', label: 'Lessons', icon: 'shop', when: (f) => f.visited('vesperveil'), until: 7, line: 'The lantern-maker in Vesperveil teaches moves nobody learns alone. The roost-keeper in Skyrend knows four more.', to: null },
  { id: 'roamer', label: 'A legend on the move', icon: 'star', when: (f) => f.badges >= 6, until: 7, line: 'One of the old powers walks the routes this season, and it has left tracks for you. The map shows on which road. Find three, and you stand before it.', to: '/play/map' },
  { id: 'champion', label: "The Champion's road", icon: 'trophy', when: (f) => f.flag('rift_seen'), until: 8, line: 'Old powers have woken, and every leader has trained on since you beat them. The guide takes you past them one by one, and one page says what is left.', to: '/play/champion' },
  { id: 'tower', label: 'The battle tower', icon: 'sword', when: (f) => f.flag('rift_seen'), until: 8, line: 'Ask the attendant by the door of the league hall. Five floors, three of yours at Lv 50, and other people at the top of the stairs every week.', to: null },
  { id: 'witness', label: 'A hundred witnessed', icon: 'dex', when: (f) => f.flag('rift_seen'), until: 8, line: 'The shrine above the Ascent counts with you. At a hundred, something comes to it that nobody has seen in three centuries.', to: '/play/quests' },
  { id: 'utopia', label: 'Ewa Utopia', icon: 'map', when: (f) => f.badges >= 4, until: 7, line: 'The wild area is open: creatures you can see and creep up on, camps, and Ewamon you can ride. North from Deepcut.', to: '/play/map' },
];

const BY_ROUTE: ReadonlyMap<string, Unlock> = new Map(UNLOCKS.map((u) => [u.to, u]));

type Save = { readonly profile: Pick<Profile, 'createdAt'> | null; readonly progression: Pick<Progression, 'badges' | 'flags' | 'quests' | 'dexCaught' | 'trainerLevel'> | null; readonly inventory: Pick<Inventory, 'party' | 'box'> | null };

export function unlockFacts(s: Save): UnlockFacts | null {
  const p = s.progression;
  if (p === null) return null;
  const party = s.inventory?.party.length ?? 0;
  const box = s.inventory?.box.length ?? 0;
  const count = (q: string, o: string): number => p.quests[q]?.[o]?.count ?? 0;
  return {
    badges: p.badges.length,
    // GET /me has no dex: the first-catch milestone and the team say it too
    caught: count('ach_catch_1', 'catch') > 0 || p.dexCaught.length > 1 || party + box > 1,
    won: count('ach_win_10', 'wins') > 0,
    metSable: p.flags.includes('met_sable'),
    boxed: box > 0 || party >= 6,
    trainerLevel: p.trainerLevel,
    champion: p.flags.includes(POSTGAME_FLAG),
  };
}

/** The panels still closed for this save; none while the save is unknown, or for an account older than the feature. */
export function lockedPanels(s: Save): ReadonlyMap<string, Unlock> {
  const f = unlockFacts(s);
  if (f === null || s.profile === null || !(s.profile.createdAt >= UNLOCKS_SINCE)) return NONE;
  const out = new Map(UNLOCKS.filter((u) => !u.when(f)).map((u) => [u.to, u]));
  return out.size === 0 ? NONE : out;
}
const NONE: ReadonlyMap<string, Unlock> = new Map();

export const unlockOf = (to: string): Unlock | undefined => BY_ROUTE.get(to);
