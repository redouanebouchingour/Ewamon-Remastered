/**
 * Small, proud moments (.design/first-hour.md): a system that opened, a first (catch, evolution, badge, full team, shiny)
 * with its reward, the First Day finished. They queue and come one at a time, only while the world is quiet, with room
 * between two announcements. A first pays by itself: its achievement is claimed as the card comes up; when that fails it
 * simply waits in Quests like any other.
 *
 * What was announced is kept per account in this browser. The first look at an account notes what is open already and
 * says nothing, so a save (or a second computer) never replays its past.
 */
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { StateStorage } from 'zustand/middleware';
import { FIRSTS, FIRST_DAY_ID } from '@ewa/content';
import type { CreatureInstance } from '@ewa/core';
import { lockedPanels, UNLOCKS } from '../data/unlocks';
import type { Unlock } from '../data/unlocks';
import { lineOf } from '../data/dexInfo';
import { speciesName } from '../data/content';
import { questById, questStatus } from '../data/quests';
import type { SessionState } from './session';

export type MomentArt = { readonly kind: 'creature'; readonly speciesId: string; readonly shiny: boolean } | { readonly kind: 'team'; readonly species: readonly string[] } | { readonly kind: 'badge' } | { readonly kind: 'icon'; readonly icon: Unlock['icon'] };

export interface Moment {
  readonly id: string;
  readonly kind: 'unlock' | 'first' | 'day';
  readonly kicker: string;
  readonly title: string;
  readonly line: string;
  readonly art: MomentArt;
  /** the achievement it pays */
  readonly questId: string | null;
  /** where its button goes */
  readonly to: string | null;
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
  watch(s: Pick<SessionState, 'profile' | 'progression' | 'inventory'>): void;
  /** the next moment that may come up at `now`, taken off the queue and shown */
  next(now: number): Moment | null;
  dismiss(): void;
}

const FIRST_TEXT: Readonly<Record<string, { readonly kicker: string; readonly title: string; readonly line: string }>> = {
  ach_catch_1: { kicker: 'Your first catch', title: '{name} is with you', line: 'It walks with you now and fights with you. Five more, and you have a full team.' },
  ach_evolve_1: { kicker: 'Your first evolution', title: '{name}', line: 'Stronger, and still yours. Most Ewamons have it in them.' },
  ach_badge_1: { kicker: 'Your first badge', title: 'One of eight', line: 'The road east is open. The next gym is in Cinderhold.' },
  ach_team_6: { kicker: 'A full team', title: 'Six abreast', line: 'Anyone you catch from here on goes to your Box, and you can swap them at any time.' },
  ach_shiny_1: { kicker: 'Your first shiny', title: '{name}', line: 'About one in five hundred looks like this. Lock it, so you can never let it go by mistake.' },
};

const newest = (list: readonly CreatureInstance[]): CreatureInstance | undefined => [...list].sort((a, b) => (b.caughtAt?.at ?? 0) - (a.caughtAt?.at ?? 0))[0];

function artFor(id: string, party: readonly CreatureInstance[], box: readonly CreatureInstance[]): MomentArt {
  if (id === 'ach_badge_1') return { kind: 'badge' };
  if (id === 'ach_team_6') return { kind: 'team', species: party.map((c) => c.speciesId) };
  const all = [...party, ...box];
  const c = id === 'ach_shiny_1' ? newest(all.filter((x) => x.isShiny === true)) : id === 'ach_evolve_1' ? all.find((x) => lineOf(x.speciesId)[0]?.id !== x.speciesId) : newest(all);
  return c === undefined ? { kind: 'icon', icon: 'star' } : { kind: 'creature', speciesId: c.speciesId, shiny: c.isShiny === true };
}

function firstMoment(id: string, party: readonly CreatureInstance[], box: readonly CreatureInstance[]): Moment | null {
  const text = FIRST_TEXT[id];
  if (text === undefined) return null;
  const art = artFor(id, party, box);
  const name = art.kind === 'creature' ? speciesName(art.speciesId) : 'A new partner';
  return { id, kind: 'first', kicker: text.kicker, title: text.title.replace('{name}', name), line: text.line, art, questId: id, to: null };
}

const unlockMoment = (u: Unlock): Moment => ({ id: `open:${u.to}`, kind: 'unlock', kicker: 'New', title: u.label, line: u.line!, art: { kind: 'icon', icon: u.icon }, questId: null, to: u.to });

const DAY: Moment = {
  id: FIRST_DAY_ID,
  kind: 'day',
  kicker: 'First Day complete',
  title: 'Someone wants to come along',
  line: 'Wynn kept the partners you did not choose. One of them may walk with you now. Which one is up to you.',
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

      watch(s) {
        const p = s.progression;
        if (s.profile === null || p === null || s.inventory === null) return;
        // another account on this computer: none of the last one's news
        if (get().account !== s.profile.id) set({ account: s.profile.id, queue: [], shown: null, lastUnlock: -Infinity });
        const locked = lockedPanels(s);
        const open = UNLOCKS.filter((u) => !locked.has(u.to));
        const day = questById(FIRST_DAY_ID);
        const ready = FIRSTS.filter((id) => {
          const q = questById(id);
          return q !== undefined && questStatus(q, p) === 'ready';
        });
        const dayReady = day !== undefined && questStatus(day, p) === 'ready';
        const now = [...open.map((u) => `open:${u.to}`), ...ready, ...(dayReady ? [FIRST_DAY_ID] : [])];
        const told = get().told[s.profile.id];
        if (told === undefined) {
          set({ told: { ...get().told, [s.profile.id]: now } });
          return;
        }
        const fresh = now.filter((id) => !told.includes(id));
        if (fresh.length === 0) return;
        const { party, box } = s.inventory;
        const add = [
          ...ready.filter((id) => fresh.includes(id)).map((id) => firstMoment(id, party, box)),
          ...(dayReady && fresh.includes(FIRST_DAY_ID) ? [DAY] : []),
          ...open.filter((u) => u.line !== null && fresh.includes(`open:${u.to}`)).map(unlockMoment),
        ].filter((m): m is Moment => m !== null);
        // a first and the finished day come before the announcements that already wait
        const rank = (m: Moment): number => (m.kind === 'first' ? 0 : m.kind === 'day' ? 1 : 2);
        set({ told: { ...get().told, [s.profile.id]: [...told, ...fresh] }, queue: [...get().queue, ...add].sort((a, b) => rank(a) - rank(b)) });
      },

      next(now) {
        const { queue, shown, lastUnlock } = get();
        const head = queue[0];
        if (shown !== null || head === undefined) return null;
        if (head.kind === 'unlock' && now - lastUnlock < UNLOCK_GAP_MS) return null;
        set({ queue: queue.slice(1), shown: head, ...(head.kind === 'unlock' ? { lastUnlock: now } : {}) });
        return head;
      },

      dismiss() {
        set({ shown: null });
      },
    }),
    { name: 'ewa.moments', version: 1, storage: createJSONStorage(() => safeStorage), partialize: (s) => ({ told: s.told }) },
  ),
);
