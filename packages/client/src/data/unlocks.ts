/**
 * Systems that open one at a time (.design/first-hour.md). A new trainer's menu starts with what the first minutes need;
 * the rest joins when it first makes sense, each with a small announcement (state/moments.ts). Only the menu, the hot
 * keys and the announcements read this: the server refuses nothing for it, a link into a panel always works, and an
 * account made before `UNLOCKS_SINCE` has everything open, so no save loses a panel it uses.
 */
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
  { to: '/play/shop', label: 'Shop', icon: 'shop', when: (f) => f.won || f.caught, how: 'after your first win', line: 'You have money to spend. Potions and orbs, in every town with a counter.' },
  { to: '/play/history', label: 'History', icon: 'clock', when: (f) => f.won || f.caught, how: 'after your first win', line: null },
  { to: '/play/dex', label: 'Dex', icon: 'dex', when: (f) => f.caught, how: 'after your first catch', line: 'Every species you meet gets a page: where it lives, what it becomes, what beats it.' },
  { to: '/play/journal', label: 'Journal', icon: 'leaf', when: (f) => f.metSable, how: 'after you meet Sable', line: null },
  { to: '/play/memories', label: 'Memories', icon: 'eye', when: (f) => f.metSable, how: 'after you meet Sable', line: null },
  { to: '/play/rumours', label: 'Rumours', icon: 'tag', when: (f) => f.metSable, how: 'after you meet Sable', line: 'What people in town are talking about today, and every word of it is true.' },
  { to: '/play/pass', label: 'Pass', icon: 'pass', when: (f) => f.trainerLevel >= 2 || f.badges >= 1, how: 'at trainer level 2', line: 'Every trainer level pays something. All of it is free, and your first rewards are waiting.' },
  { to: '/play/box', label: 'Box', icon: 'box', when: (f) => f.boxed, how: 'when your party is full', line: 'Six walk with you. Everyone else rests here, and you can swap them whenever you like.' },
  { to: '/play/dreamrift', label: 'Dreamrift', icon: 'moon', when: (f) => f.badges >= 1, how: 'after your first badge', line: 'A new dream every day. Go in alone or with three friends, and see how deep you get.' },
  { to: '/play/pvp', label: 'PvP', icon: 'sword', when: (f) => f.badges >= 1, how: 'after your first badge', line: 'Battle other trainers with healed copies of your team. Nothing you own is at risk.' },
  { to: '/play/rankings', label: 'Rankings', icon: 'trophy', when: (f) => f.badges >= 1, how: 'after your first badge', line: null },
  { to: '/play/guild', label: 'Guild', icon: 'guild', when: (f) => f.badges >= 2, how: 'after your second badge', line: 'Found a guild with your friends, or join one that is looking for trainers.' },
  { to: '/play/market', label: 'Market', icon: 'market', when: (f) => f.badges >= 2, how: 'after your second badge', line: 'Buy an Ewamon from another trainer, or sell one of yours.' },
  { to: '/play/factions', label: 'Factions', icon: 'shield', when: (f) => f.badges >= 3, how: 'after your third badge', line: 'Majin or Tenjin. Pick a side, and what you do counts for it all season.' },
  { to: '/play/den', label: 'Giant Den', icon: 'orb', when: (f) => f.badges >= 4, how: 'after your fourth badge', line: 'Four chambers, four giants. Whatever your crew beats down there, you can catch.' },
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
