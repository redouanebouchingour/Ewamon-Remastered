/**
 * Small, proud moments (.design/first-hour.md, second-hour.md): a system that opened, a first (catch, evolution, full team, shiny),
 * a badge or a finished quest with its reward, something on the road worth knowing, the First Day finished. They queue and come one at a time, only while the world is quiet, with room
 * between two announcements. A first and a quest pay by themselves: they are claimed as the card comes up; when that fails they
 * simply wait in Quests like any other. A quest that nobody claimed used to keep every quest after it shut.
 *
 * What was announced is kept per account in this browser, from the moment it was on the screen (a reload before that loses nothing).
 * The first look at an account notes what is open already and says nothing, so a save (or a second computer) never replays
 * its past. Only a finished quest is told even then: it still holds a reward.
 */
import { create } from 'zustand';
import { onForget } from './account';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { StateStorage } from 'zustand/middleware';
import { FIRSTS, FIRST_DAY_ID, LEAGUE, visitedFlag } from '@ewa/content';
import type { QuestDef } from '@ewa/content';
import type { CreatureInstance } from '@ewa/core';
import { lockedPanels, POINTERS, UNLOCKS } from '../data/unlocks';
import type { Pointer, Unlock } from '../data/unlocks';
import { dexHref, lineOf } from '../data/dexInfo';
import { speciesName } from '../data/content';
import { BADGE_CASE } from '../data/badgeIcon';
import { questById, questStatus, storyQuests } from '../data/quests';
import type { SessionState } from './session';

export type MomentArt = { readonly kind: 'creature'; readonly speciesId: string; readonly shiny: boolean } | { readonly kind: 'team'; readonly species: readonly string[] } | { readonly kind: 'badge'; readonly badge: string } | { readonly kind: 'icon'; readonly icon: Unlock['icon'] } | { readonly kind: 'egg'; readonly ready: boolean };

export interface Moment {
  readonly id: string;
  readonly kind: 'unlock' | 'first' | 'day' | 'quest';
  readonly kicker: string;
  readonly title: string;
  readonly line: string;
  readonly art: MomentArt;
  /** the achievement or the quest it pays */
  readonly questId: string | null;
  /** where its button goes */
  readonly to: string | null;
  /** the egg its button hatches (state/nightEgg.ts) */
  readonly hatch?: string;
}

/** Room between two announcements of opened systems. A first never waits. */
export const UNLOCK_GAP_MS = 75_000;

const memory = new Map<string, string>();
/** localStorage, or memory for this tab when it is blocked or full. */
export const safeStorage: StateStorage = {
  getItem: (k) => {
    try {
      return localStorage.getItem(k);
    } catch (_e) {
      return memory.get(k) ?? null;
    }
  },
  setItem: (k, v) => {
    try {
      localStorage.setItem(k, v);
    } catch (_e) {
      memory.set(k, v);
    }
  },
  removeItem: (k) => {
    try {
      localStorage.removeItem(k);
    } catch (_e) {
      memory.delete(k);
    }
  },
};

export interface MomentsState {
  /** account id -> what was announced or was there already */
  readonly told: Readonly<Record<string, readonly string[]>>;
  /** whose queue this is */
  readonly account: string | null;
  readonly queue: readonly Moment[];
  readonly shown: Moment | null;
  /** when the last announcement of a system came up (ms) */
  readonly lastUnlock: number;
  /** what was announced on this visit */
  readonly announced: readonly string[];
  watch(s: Pick<SessionState, 'profile' | 'progression' | 'inventory'>): void;
  /** something that is not in the save says it is time (the egg by the fire): once per visit */
  announce(m: Moment): void;
  /** the next moment that may come up at `now`, taken off the queue and shown; a panel that opened is told in a town, not in the middle of a wood */
  next(now: number, inTown?: boolean): Moment | null;
  dismiss(): void;
}

const FIRST_TEXT: Readonly<Record<string, { readonly kicker: string; readonly title: string; readonly line: string }>> = {
  ach_catch_1: { kicker: 'Your first catch', title: 'You caught {name}', line: 'It is saved in your Dex now, so it can never be forgotten. Its page in the Dex tells you more about it.' },
  ach_evolve_1: { kicker: 'Your first evolution', title: '{name}', line: 'Your Ewamon has evolved and is stronger now. Most Ewamon can evolve when they grow up.' },
  ach_badge_1: { kicker: 'Your first badge', title: 'One of eight', line: 'The road east is open now. The next gym is in Cinderhold.' },
  ach_badge_2: { kicker: 'The Ember Badge', title: 'Two of eight', line: 'Karn also gives you Body Slam, which any Ewamon can learn. The road to the sea is open: the next gym is in Saltmourn.' },
  ach_badge_3: { kicker: 'The Current Badge', title: 'Three of eight', line: 'Maren also gives you Scald, a Water move. The next gym is in Stormrook, across the marsh.' },
  ach_badge_4: { kicker: 'The Circuit Badge', title: 'Halfway', line: 'Zia also gives you Energy Ball, a Grass move. That is strong against the Rock types of the next gym. Ewa Utopia, north of Deepcut, is open now too.' },
  ach_badge_5: { kicker: 'The Fault Badge', title: 'Five of eight', line: 'Petra also gives you Stone Edge, a strong Rock move. The next gym is in Vesperveil, past Deepcut.' },
  ach_badge_6: { kicker: 'The Wraith Badge', title: 'Six of eight', line: "Nyx also gives you Extrasensory, a Psychic move. You can go into the Office's Observatory now." },
  ach_badge_7: { kicker: 'The Anvil Badge', title: 'Seven of eight', line: 'Rell also gives you Heat Wave, a Fire move. There is one gym left, in Skyrend.' },
  ach_badge_8: { kicker: 'The Ascend Badge', title: 'All eight', line: 'Sylvane also gives you Double Edge, which any Ewamon can learn. The league is waiting for you in Solenne.' },
  ach_champion: { kicker: 'Champion of Ewa', title: 'You are the new Champion!', line: 'Zeon was Champion for nineteen years, and nobody ever won before you. Congratulations!' },
  ach_team_6: { kicker: 'A full team', title: 'Six Ewamon', line: 'Your party is full. Ewamon you catch from now on go to your Box, and you can swap them at any time.' },
  ach_shiny_1: { kicker: 'Your first shiny', title: '{name}', line: 'Only about one in five hundred has this colour. Lock it, so you can never sell or release it by mistake.' },
};

/** the achievements that go with a badge */
const BADGE_FIRST: ReadonlySet<string> = new Set(LEAGUE.filter((l) => l.stage === 'gym').map((l) => `ach_badge_${l.order}`));

const newest = (list: readonly CreatureInstance[]): CreatureInstance | undefined => [...list].sort((a, b) => (b.caughtAt?.at ?? 0) - (a.caughtAt?.at ?? 0))[0];

function artFor(id: string, party: readonly CreatureInstance[], box: readonly CreatureInstance[]): MomentArt {
  if (BADGE_FIRST.has(id)) return { kind: 'badge', badge: BADGE_CASE[Number(id.slice(-1)) - 1]!.id };
  if (id === 'ach_team_6' || id === 'ach_champion') return { kind: 'team', species: party.map((c) => c.speciesId) };
  const all = [...party, ...box];
  const c = id === 'ach_shiny_1' ? newest(all.filter((x) => x.isShiny === true)) : id === 'ach_evolve_1' ? all.find((x) => lineOf(x.speciesId)[0]?.id !== x.speciesId) : newest(all);
  return c === undefined ? { kind: 'icon', icon: 'star' } : { kind: 'creature', speciesId: c.speciesId, shiny: c.isShiny === true };
}

function firstMoment(id: string, party: readonly CreatureInstance[], box: readonly CreatureInstance[]): Moment | null {
  const text = FIRST_TEXT[id];
  if (text === undefined) return null;
  const art = artFor(id, party, box);
  const name = art.kind === 'creature' ? speciesName(art.speciesId) : 'A new partner';
  return { id, kind: 'first', kicker: text.kicker, title: text.title.replace('{name}', name), line: text.line, art, questId: id, to: id === 'ach_catch_1' && art.kind === 'creature' ? dexHref(art.speciesId) : null };
}

const unlockMoment = (u: Unlock): Moment => ({ id: `open:${u.to}`, kind: 'unlock', kicker: 'New', title: u.label, line: u.line ?? '', art: { kind: 'icon', icon: u.icon }, questId: null, to: u.to });

const pointerMoment = (u: Pointer): Moment => ({ id: `road:${u.id}`, kind: 'unlock', kicker: 'Worth knowing', title: u.label, line: u.line, art: { kind: 'icon', icon: u.icon }, questId: null, to: u.to });

/** A finished story quest: it pays as the card comes up. One that gives a creature is collected in Quests, where its arrival plays. */
function questMoment(q: QuestDef): Moment {
  const gift = q.rewards.creature;
  const next = storyQuests().find((x) => x.requires.includes(q.id));
  const said = q.talk?.done ?? 'You finished this quest.';
  return {
    id: `quest:${q.id}`,
    kind: 'quest',
    kicker: 'Quest done',
    title: q.title,
    line: gift !== null ? `${said} ${speciesName(gift.species)} is waiting for you.` : next === undefined ? said : `${said} Next: ${next.title}.`,
    art: gift !== null ? { kind: 'creature', speciesId: gift.species, shiny: false } : { kind: 'icon', icon: 'quest' },
    questId: gift !== null ? null : q.id,
    to: gift !== null ? '/play/quests' : null,
  };
}

const DAY: Moment = {
  id: FIRST_DAY_ID,
  kind: 'day',
  kicker: 'First Day complete',
  title: 'Someone wants to come along',
  line: 'Prof. Wynn looked after the two partners you did not choose. One of them can come with you now. You decide which one.',
  art: { kind: 'icon', icon: 'star' },
  questId: null,
  to: '/play/quests',
};

export const useMomentsStore = create<MomentsState>()(
  persist(
    (set, get) => ({
      told: {},
      account: null,
      queue: [],
      shown: null,
      lastUnlock: -Infinity,
      announced: [],

      watch(s) {
        const p = s.progression;
        if (s.profile === null || p === null || s.inventory === null) return;
        // another account on this computer: none of the last one's news
        if (get().account !== s.profile.id) set({ account: s.profile.id, queue: [], shown: null, lastUnlock: -Infinity, announced: [] });
        const locked = lockedPanels(s);
        const open = UNLOCKS.filter((u) => !locked.has(u.to));
        const day = questById(FIRST_DAY_ID);
        const ready = FIRSTS.filter((id) => {
          const q = questById(id);
          return q !== undefined && questStatus(q, p) === 'ready';
        });
        const dayReady = day !== undefined && questStatus(day, p) === 'ready';
        const visited = (zoneId: string): boolean => p.flags.includes(visitedFlag(zoneId as Parameters<typeof visitedFlag>[0]));
        const { money, items } = s.inventory;
        const behind = s.inventory.box.length === 0 ? 0 : Math.max(0, ...s.inventory.party.map((c) => c.level)) - Math.min(...s.inventory.box.map((c) => c.level));
        const road = POINTERS.filter((u) => u.when({ badges: p.badges.length, money, items, behind, visited, flag: (x) => p.flags.includes(x) }));
        const quests = storyQuests().filter((q) => questStatus(q, p) === 'ready');
        const now = [...open.map((u) => `open:${u.to}`), ...ready, ...(dayReady ? [FIRST_DAY_ID] : []), ...road.map((u) => `road:${u.id}`)];
        const id = s.profile.id;
        const known = get().told[id];
        if (known === undefined) set({ told: { ...get().told, [id]: now } });
        const told = known ?? now;
        const { queue, shown } = get();
        const fresh = (x: string): boolean => !told.includes(x) && shown?.id !== x && !queue.some((m) => m.id === x);
        const { party, box } = s.inventory;
        // of several badges at once (a save from before they had cards) only the last is news; the others pay from Quests
        const badges = ready.filter((x) => BADGE_FIRST.has(x) && fresh(x));
        const silent = [...badges.slice(0, -1), ...open.filter((u) => u.line === null).map((u) => `open:${u.to}`), ...road.filter((u) => p.badges.length > u.until).map((u) => `road:${u.id}`)].filter(fresh);
        const news = (x: string): boolean => fresh(x) && !silent.includes(x);
        const add = [
          ...ready.filter(news).map((x) => firstMoment(x, party, box)),
          ...quests.filter((q) => news(`quest:${q.id}`)).map(questMoment),
          ...(dayReady && news(FIRST_DAY_ID) ? [DAY] : []),
          ...open.filter((u) => news(`open:${u.to}`)).map(unlockMoment),
          ...road.filter((u) => news(`road:${u.id}`)).map(pointerMoment),
        ].filter((m): m is Moment => m !== null);
        if (add.length === 0 && silent.length === 0) return;
        // what pays comes before the announcements that already wait
        const rank = (m: Moment): number => (m.kind === 'first' ? 0 : m.kind === 'quest' ? 1 : m.kind === 'day' ? 2 : 3);
        set({ told: { ...get().told, [id]: [...told, ...silent] }, queue: [...queue, ...add].sort((a, b) => rank(a) - rank(b)) });
      },

      announce(m) {
        const { queue, shown, announced } = get();
        if (announced.includes(m.id) || shown?.id === m.id || queue.some((x) => x.id === m.id)) return;
        set({ queue: [m, ...queue], announced: [...announced, m.id] });
      },

      next(now, inTown = true) {
        const { queue, shown, lastUnlock } = get();
        if (shown !== null) return null;
        const rested = now - lastUnlock >= UNLOCK_GAP_MS;
        const head = queue.find((m) => m.kind !== 'unlock' || (rested && (inTown || !m.id.startsWith('open:'))));
        if (head === undefined) return null;
        const id = get().account;
        // an announcement is not part of the account's past
        const told = id === null || get().announced.includes(head.id) ? {} : { told: { ...get().told, [id]: [...(get().told[id] ?? []), head.id] } };
        set({ queue: queue.filter((m) => m !== head), shown: head, ...told, ...(head.kind === 'unlock' ? { lastUnlock: now } : {}) });
        return head;
      },

      dismiss() {
        set({ shown: null });
      },
    }),
    { name: 'ewa.moments', version: 1, storage: createJSONStorage(() => safeStorage), partialize: (s) => ({ told: s.told }) },
  ),
);

// `told` is kept by account
onForget(() => useMomentsStore.setState({ account: null, queue: [], shown: null, lastUnlock: -Infinity, announced: [] }));
