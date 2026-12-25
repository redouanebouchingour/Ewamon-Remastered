/**
 * How often in a row a trainer has beaten this player (.design/first-hour.md, "After losing"): the guide and the defeat card give a
 * tip from the second loss on (guide/lesson.ts); a win wipes the count. Per account in this browser ('ewa.losses'), nothing on the server.
 */
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { isReplayBattle, spectatorNames } from '../battle/replayId';
import { rematchOfBattle } from '../scene/dialogue';
import { safeStorage } from './moments';
import { useSessionStore } from './session';
import { useUiStore } from './ui';
import type { BattleUi } from './ui';

export interface LossesState {
  /** account id -> trainer id -> losses since the last win */
  readonly lost: Readonly<Record<string, Readonly<Record<string, number>>>>;
  fought(accountId: string, trainerId: string, won: boolean): void;
}

const NONE: Readonly<Record<string, number>> = {};

export const useLossesStore = create<LossesState>()(
  persist(
    (set, get) => ({
      lost: {},
      fought(accountId, trainerId, won) {
        const mine = get().lost[accountId] ?? NONE;
        if (won && mine[trainerId] === undefined) return;
        const { [trainerId]: n = 0, ...rest } = mine;
        set({ lost: { ...get().lost, [accountId]: won ? rest : { ...rest, [trainerId]: n + 1 } } });
      },
    }),
    { name: 'ewa.losses', version: 1, storage: createJSONStorage(() => safeStorage), partialize: (s) => ({ lost: s.lost }) },
  ),
);

export function lossesOf(accountId: string | null): Readonly<Record<string, number>> {
  return accountId === null ? NONE : (useLossesStore.getState().lost[accountId] ?? NONE);
}

/** The trainer of a finished battle worth a tip, and who won; null for anything else (the wild, players, replays, rematches, a draw). */
export function trainerFought(b: BattleUi | null): { readonly trainerId: string; readonly won: boolean } | null {
  const w = b?.result?.outcome.winner;
  const st = b?.authoritative ?? null;
  if (b == null || st === null || typeof w !== 'number' || (b.format !== 'league' && b.format !== 'trainer')) return null;
  if (isReplayBattle(b.battleId) || spectatorNames(b.battleId) !== null || rematchOfBattle(st, b.seat, b.rematch) !== null) return null;
  const foe = st.sides[b.seat === 0 ? 1 : 0];
  return foe.kind === 'npc' && foe.trainerId !== null ? { trainerId: foe.trainerId, won: w === b.seat } : null;
}

/** Counts every trainer battle as its result comes up. Returns the way to stop. */
export function watchLosses(): () => void {
  return useUiStore.subscribe((s, prev) => {
    if (s.battle?.result == null || prev.battle?.result != null) return;
    const f = trainerFought(s.battle);
    const me = useSessionStore.getState().profile?.id ?? null;
    if (f !== null && me !== null) useLossesStore.getState().fought(me, f.trainerId, f.won);
  });
}
