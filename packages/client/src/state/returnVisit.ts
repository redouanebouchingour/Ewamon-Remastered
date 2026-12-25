/**
 * A return visit (.design/first-hour.md): after `BACK_HOURS` away the player is told what happened, what is ready and the
 * one thing worth doing now, on one card that asks nothing (world/ReturnCard.tsx). World3D says when the last visit was;
 * what happened is the town crier's own facts of today (`GET /world/rumours`), so every line of it is true.
 */
import { create } from 'zustand';
import { ofAccount } from './account';
import { FIRST_DAY_ID } from '@ewa/content';
import { apiFetch } from '../net/api';
import { speciesName, zoneName } from '../data/content';
import { questById, questStatus, readyCount } from '../data/quests';
import type { UnlockFacts } from '../data/unlocks';
import { clockTime, nextRaid } from '../guide/sides';
import type { IconName } from '../ui/Icon';
import type { Progression } from './session';

export const BACK_HOURS = 4;
const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;
/** lines of news on the card */
export const NEWS_MAX = 2;

export interface ReturnState {
  /** how long the player was away, ms; null = no card */
  readonly away: number | null;
  /** the UTC day changed since: a new dream, new missions */
  readonly newDay: boolean;
  readonly news: readonly string[];
  /** what the server says happened without the player (`whileAway`), until it was shown */
  readonly heard: readonly string[];
  hear(lines: readonly string[]): void;
  arrived(last: number | null, now: number, townId: string): void;
  close(): void;
}

export const useReturnStore = create<ReturnState>()((set, get) => ({
  away: null,
  newDay: false,
  news: [],
  heard: [],
  hear(lines) {
    set({ heard: [...get().heard, ...lines] });
  },
  arrived(last, now, townId) {
    if (last === null || now - last < BACK_HOURS * HOUR_MS) return;
    set({ away: now - last, newDay: Math.floor(now / DAY_MS) !== Math.floor(last / DAY_MS), news: [] });
    apiFetch('worldRumours', { params: { zoneId: townId } })
      .then((r) => {
        if (get().away !== null) set({ news: r.facts.slice(0, NEWS_MAX).map((f) => f.text) });
      })
      .catch(() => undefined); // a server without the board: the card simply has no news
  },
  close() {
    set({ away: null, news: [], heard: [] });
  },
}));

export function awayText(ms: number): string {
  const h = Math.floor(ms / HOUR_MS);
  if (h < 24) return `${h} hours`;
  const d = Math.floor(h / 24);
  return d === 1 ? 'a day' : `${d} days`;
}

export interface ReadyRow {
  readonly icon: IconName;
  readonly text: string;
  readonly to: string;
}

const s = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;

/** A raid this close (ms) is worth a line: something to stay for, or to come back to tonight. */
const RAID_AHEAD_MS = 8 * HOUR_MS;

/** What waits for the player, best first, four at most. */
export function readyRows(p: Progression, x: { readonly passClaims: number; readonly unread: number; readonly requests: number; readonly eggs: number; readonly daycare?: string | null; readonly newDay: boolean; readonly facts: UnlockFacts | null; readonly best?: number; readonly now?: number }): readonly ReadyRow[] {
  const out: ReadyRow[] = [];
  const day = questById(FIRST_DAY_ID);
  const quests = readyCount(p);
  if (day !== undefined && questStatus(day, p) === 'ready') out.push({ icon: 'star', text: 'A new partner is waiting for you to choose', to: '/play/quests' });
  else if (quests > 0) out.push({ icon: 'quest', text: `${s(quests, 'reward')} to claim`, to: '/play/quests' });
  const missions = p.missions.filter((m) => !m.claimed && (p.quests[m.questId]?.[m.id]?.done ?? false)).length;
  if (x.passClaims + missions > 0) out.push({ icon: 'pass', text: `${s(x.passClaims + missions, 'pass reward')} to collect`, to: '/play/pass' });
  if (x.eggs > 0) out.push({ icon: 'heart', text: x.eggs === 1 ? 'Your egg is moving' : `${x.eggs} eggs are moving`, to: '/play/party' });
  if (x.daycare != null) out.push({ icon: 'heart', text: x.daycare, to: '/play/daycare' });
  if (x.unread + x.requests > 0) out.push({ icon: 'social', text: x.requests > 0 ? `${s(x.requests, 'friend request')}` : `${s(x.unread, 'new message')}`, to: '/play/social' });
  if (x.newDay && (x.facts?.badges ?? 0) >= 1) out.push({ icon: 'moon', text: 'A new dream has opened in the Dreamrift', to: '/play/dreamrift' });
  const raid = x.now === undefined || (x.facts?.badges ?? 0) < 1 ? null : nextRaid(x.facts!.badges, x.best ?? 0, x.now, RAID_AHEAD_MS, p.flags);
  if (raid !== null) {
    const boss = `Raid on ${zoneName(raid.raid.zoneId)}: ${speciesName(raid.raid.boss.species)}, Lv ${raid.raid.boss.level}`;
    out.push({ icon: 'orb', text: raid.from <= x.now! ? `${boss}, open now` : `${boss}, at ${clockTime(raid.from)}`, to: '/play/map' });
  }
  return out.slice(0, 4);
}

ofAccount(useReturnStore);
