/**
 * Systems that open one at a time (.design/first-hour.md). A new trainer's menu starts with what the first minutes need;
 * the rest joins when it first makes sense, each with a small announcement (state/moments.ts). Only the menu, the hot
 * keys and the announcements read this: the server refuses nothing for it, a link into a panel always works, and an
 * account made before `UNLOCKS_SINCE` has everything open, so no save loses a panel it uses.
 */
import { BIKE_ITEM, BIKE_PRICE, POSTGAME_FLAG, RECOLOUR_LAST, colourFlag } from '@ewa/content';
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
  { to: '/play/shop', label: 'Shop', icon: 'shop', when: (f) => f.won || f.caught, how: 'after your first win', line: 'You have some money now. The shop sells potions and orbs, and you find shops in other towns too.' },
  { to: '/play/history', label: 'History', icon: 'clock', when: (f) => f.won || f.caught, how: 'after your first win', line: null },
  { to: '/play/dex', label: 'Dex', icon: 'dex', when: (f) => f.caught, how: 'after your first catch', line: null },
  { to: '/play/journal', label: 'Journal', icon: 'leaf', when: (f) => f.metSable, how: 'after you meet Sable', line: null },
  { to: '/play/memories', label: 'Memories', icon: 'eye', when: (f) => f.metSable, how: 'after you meet Sable', line: null },
  { to: '/play/rumours', label: 'Rumours', icon: 'tag', when: (f) => f.metSable, how: 'after you meet Sable', line: 'Read what people in town are talking about today. All of it is true.' },
  { to: '/play/pass', label: 'Pass', icon: 'pass', when: (f) => f.trainerLevel >= 2 || f.badges >= 1, how: 'at trainer level 2', line: 'You get a present for every trainer level, and more for three small jobs a day. All of it is free.' },
  { to: '/play/box', label: 'Box', icon: 'box', when: (f) => f.boxed, how: 'when your party is full', line: 'Your party has room for six. All your other Ewamon are in the Box, and you can swap them whenever you like.' },
  { to: '/play/dreamrift', label: 'Dreamrift', icon: 'moon', when: (f) => f.badges >= 1, how: 'after your first badge', line: 'A new dungeon every day, and it pays more with every badge. You take three Ewamon, and they all fight at Lv 50, so you can go right now.' },
  { to: '/play/pvp', label: 'PvP', icon: 'sword', when: (f) => f.badges >= 1, how: 'after your first badge', line: 'Battle other trainers with healed copies of your team. You cannot lose anything.' },
  { to: '/play/rankings', label: 'Rankings', icon: 'trophy', when: (f) => f.badges >= 1, how: 'after your first badge', line: null },
  { to: '/play/guild', label: 'Guild', icon: 'guild', when: (f) => f.badges >= 2, how: 'after your second badge', line: 'Start your own guild, or join one. Its tag stands beside your name wherever people see you.' },
  { to: '/play/market', label: 'Market', icon: 'market', when: (f) => f.badges >= 2, how: 'after your second badge', line: 'Buy Ewamon from other trainers, and sell your own. The market also sells three Ewamon a day itself, and one of them is hard to find.' },
  { to: '/play/factions', label: 'Factions', icon: 'shield', when: (f) => f.badges >= 3, how: 'after your third badge', line: 'Choose Majin or Tenjin. Every raid you beat and every daily job earns points for your side. The side that wins gives the sky over Solenne its colour.' },
  { to: '/play/den', label: 'Giant Den', icon: 'orb', when: (f) => f.badges >= 4, how: 'after your fourth badge', line: 'Go down with up to three friends and battle four giant Ewamon. You can catch every giant you beat.' },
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
  { id: 'travel', label: 'Fast travel', icon: 'map', when: (f) => f.badges >= 1 && f.visited('cinderhold'), until: 4, line: 'Open the map and choose any town you have been to. You are there at once, so you never have to walk back.', to: '/play/map' },
  { id: 'bike', label: 'A bicycle', icon: 'shop', when: (f) => f.visited('saltmourn') && f.money >= BIKE_PRICE && (f.items[BIKE_ITEM] ?? 0) === 0, until: 7, line: 'You have enough money for the bicycle in the shop at Saltmourn. It is one and a half times as fast as running.', to: '/play/map' },
  { id: 'photo', label: 'Photo mode', icon: 'camera', when: (f) => f.visited('tide_route'), until: 5, line: 'The marsh is a good place for a picture. Choose the hour, the weather and a pose, and save it.', to: PHOTO },
  { id: 'fires', label: 'Camp fires', icon: 'heart', when: (f) => f.badges >= 1, until: 3, line: 'Trainers who stop on the road leave a camp fire. Rest there and your team is healed. The other trainer hears that you came by.', to: null },
  { id: 'raids', label: 'Raids', icon: 'orb', when: (f) => f.badges >= 3, until: 6, line: 'Every two hours a giant Ewamon comes to every route for half an hour. You never fight it alone. Beat it, and you may try to catch it.', to: null },
  { id: 'daycare', label: 'The Daycare', icon: 'heart', when: (f) => f.badges >= 3 && f.behind >= 10, until: 8, line: 'Nan Hob in Mirevale looks after two of your Ewamon at a time. They gain a level every half hour, eight at most. You pay when you take them back.', to: '/play/daycare' },
  { id: 'tms', label: 'New moves', icon: 'shop', when: (f) => f.visited('stormrook'), until: 5, line: 'From Saltmourn on, shops sell TMs. A TM teaches a move, and you can use it on as many Ewamon as you like.', to: '/play/shop' },
  // the second half (.design/third-hour.md): a new thing on every stretch, and three as the credits end
  { id: 'tutors', label: 'Lessons', icon: 'shop', when: (f) => f.visited('vesperveil'), until: 7, line: 'The lantern-maker in Vesperveil can teach your Ewamon moves they do not learn by themselves. The roost-keeper in Skyrend knows four more.', to: null },
  { id: 'roamer', label: 'A legendary Ewamon on the road', icon: 'star', when: (f) => f.badges >= 6, until: 7, line: 'A legendary Ewamon walks the routes this season and leaves tracks. The map shows you on which road. Find three tracks, and you find the Ewamon.', to: '/play/map' },
  { id: 'colour', label: 'Five places are still grey', icon: 'map', when: (f) => f.flag('new_column') && !f.flag(colourFlag(RECOLOUR_LAST)), until: 8, line: 'You can bring their colour back. Talk to Quill in Solenne: he knows which Ewamon used to live there. The map shows you which places are grey.', to: '/play/map' },
  { id: 'champion', label: "The Champion's road", icon: 'trophy', when: (f) => f.flag('rift_seen'), until: 8, line: 'Legendary Ewamon have woken up, and all the gym leaders have stronger teams now. The guide takes you to them one by one. This page shows what is left.', to: '/play/champion' },
  { id: 'tower', label: 'The battle tower', icon: 'sword', when: (f) => f.flag('rift_seen'), until: 8, line: 'Talk to the attendant by the door of the League Hall. The tower has five floors, you take three Ewamon at Lv 50, and the opponents change every week.', to: null },
  { id: 'witness', label: 'Catch a hundred Ewamon', icon: 'dex', when: (f) => f.flag('rift_seen'), until: 8, line: 'When you have caught a hundred, an Ewamon can come to the Eclipse Shrine that nobody has seen for three hundred years. Quests tells you what else you need.', to: '/play/quests' },
  { id: 'utopia', label: 'Ewa Utopia', icon: 'map', when: (f) => f.badges >= 4, until: 7, line: 'The wild area is open. You can sneak up on Ewamon, stay at camps, and ride your own Ewamon. Go north from Deepcut Route.', to: '/play/map' },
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
