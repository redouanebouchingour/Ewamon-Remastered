/**
 * What the twelve know of this player when they come back (content data/rematchTalk.ts): built from what the client already holds, and which
 * openings a trainer has said, so nobody says the same thing twice running. Per account in this browser ('ewa.rematches'); the server has the
 * team and the wins, and tells them with the battle (`RematchMark`): in a new browser they only start their round of openings again.
 */
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { STARTER_ROOTS, evolutionRoot, leagueRematchFlag, rematchOpening } from '@ewa/content';
import type { RematchKnown, RematchOpening } from '@ewa/content';
import { species } from '../data/content';
import { safeStorage } from './moments';
import { useSessionStore } from './session';
import type { Inventory, Progression } from './session';

interface Met {
  /** openings said, the longest ago first */
  readonly said: readonly string[];
  /** rematches won, as far as this browser has been told */
  readonly wins: number;
}
const NEW: Met = { said: [], wins: 0 };

interface RematchesState {
  /** account id -> league id */
  readonly met: Readonly<Record<string, Readonly<Record<string, Met>>>>;
  put(accountId: string, leagueId: string, m: Met): void;
}

export const useRematchesStore = create<RematchesState>()(
  persist(
    (set, get) => ({
      met: {},
      put(accountId, leagueId, m) {
        set({ met: { ...get().met, [accountId]: { ...get().met[accountId], [leagueId]: m } } });
      },
    }),
    { name: 'ewa.rematches', version: 1, storage: createJSONStorage(() => safeStorage), partialize: (s) => ({ met: s.met }) },
  ),
);

const metOf = (accountId: string | null, leagueId: string): Met => (accountId === null ? NEW : (useRematchesStore.getState().met[accountId]?.[leagueId] ?? NEW));

/**
 * Whether `lead` is the partner the journey began with: of the starter line that stands first in the Dex, and never caught in the wild. A Dex
 * without dates (not loaded) says no: better silent than wrong.
 */
export function leadIsStarter(inv: Pick<Inventory, 'party'> | null, p: Pick<Progression, 'dexEntries'> | null): boolean {
  const lead = inv?.party[0];
  if (lead === undefined || lead.caughtAt !== null) return false;
  const first = Object.entries(p?.dexEntries ?? {}).flatMap(([id, e]) => (e.caughtAt === null ? [] : [{ id, at: Date.parse(e.caughtAt) }])).sort((a, b) => a.at - b.at)[0];
  if (first === undefined) return false;
  const root = evolutionRoot(first.id);
  return STARTER_ROOTS.includes(root) && evolutionRoot(lead.speciesId) === root;
}

/** Everything `rematchOpening` asks, from the stores' own shapes. Pure. */
export function rematchKnown(leagueId: string, p: Pick<Progression, 'dexCaught' | 'dexEntries'> | null, inv: Pick<Inventory, 'party'> | null, flags: ReadonlySet<string>, m: Met = NEW): RematchKnown {
  return {
    flags,
    caught: new Set(p?.dexCaught ?? []),
    leadIsStarter: leadIsStarter(inv, p),
    partyTypes: new Set((inv?.party ?? []).flatMap((c) => [...(species(c.speciesId)?.types ?? [])])),
    wins: Math.max(m.wins, flags.has(leagueRematchFlag(leagueId)) ? 1 : 0),
    said: m.said,
  };
}

/** What this trainer says now. `openingSaid` once it is on screen. */
export function openingFor(leagueId: string, flags: ReadonlySet<string>): RematchOpening | null {
  const s = useSessionStore.getState();
  return rematchOpening(leagueId, rematchKnown(leagueId, s.progression, s.inventory, flags, metOf(s.profile?.id ?? null, leagueId)));
}

export function openingSaid(leagueId: string, id: string): void {
  const me = useSessionStore.getState().profile?.id ?? null;
  if (me === null) return;
  const m = metOf(me, leagueId);
  useRematchesStore.getState().put(me, leagueId, { ...m, said: [...m.said.filter((x) => x !== id), id] });
}

/** Keeps the wins as the server tells them: how many there were before a rematch, one more when it was won. */
export function rematchFought(leagueId: string, winsBefore: number, won: boolean): void {
  const me = useSessionStore.getState().profile?.id ?? null;
  if (me === null) return;
  const m = metOf(me, leagueId);
  const wins = winsBefore + (won ? 1 : 0);
  if (won) useSessionStore.setState((s) => (s.progression === null ? s : { progression: { ...s.progression, rematchAt: { ...s.progression.rematchAt, [leagueId]: Date.now() } } }));
  if (wins !== m.wins) useRematchesStore.getState().put(me, leagueId, { ...m, wins });
}

/** How far into its second half a hall opens for who comes back: a little more every time they have won, never all the way (that is the turning point's). */
export const rematchPower = (r: { readonly wins: number } | undefined): number => (r === undefined ? 0 : Math.min(0.7, 0.4 + 0.1 * r.wins));
