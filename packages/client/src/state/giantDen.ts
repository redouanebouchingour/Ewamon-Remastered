/**
 * The Giant Den (protocol giantDen.ts) as the client sees it: the screen's data (GET /den), the live run (`denState`, a
 * full snapshot on every change, routed here by app/giantDen.ts), the server clock offset from each snapshot's `now`,
 * and the last result (kept after the return so the screen can show it). Display state only: the server decides.
 */
import { create } from 'zustand';
import { ofAccount } from './account';
import { subscribeWithSelector } from 'zustand/middleware';
import { DEN_CHAMBERS } from '@ewa/protocol';
import type { DenInfo, DenMemberView, DenResult, DenStateView } from '@ewa/protocol';
import { keyWord } from '../pad/glyphs';

export interface GiantDenUi {
  readonly info: DenInfo | null;
  readonly infoState: 'idle' | 'loading' | 'ready' | 'error' | 'unavailable';
  readonly view: DenStateView | null;
  /** server ms minus client ms at the last snapshot */
  readonly clockOffset: number;
  /** the session is in a den room (from the entry until the return) */
  readonly inDen: boolean;
  readonly result: DenResult | null;
  /** a REST call in flight */
  readonly busy: boolean;
  /** started with "Go alone" */
  readonly solo: boolean;
  /** the swap card put aside ("Later"; the HUD brings it back) */
  readonly swapHidden: boolean;
  setInfo(info: DenInfo | null, state?: GiantDenUi['infoState']): void;
  setInfoState(state: GiantDenUi['infoState']): void;
  applyState(view: DenStateView, now?: number): void;
  setInDen(on: boolean): void;
  setBusy(b: boolean): void;
  setSolo(b: boolean): void;
  setSwapHidden(b: boolean): void;
  reset(): void;
}

const INITIAL = { info: null, infoState: 'idle', view: null, clockOffset: 0, inDen: false, result: null, busy: false, solo: false, swapHidden: false } as const;

export const useDenStore = create<GiantDenUi>()(
  subscribeWithSelector((set, get) => ({
    ...INITIAL,
    setInfo: (info, state = info === null ? 'idle' : 'ready') => set({ info, infoState: state }),
    setInfoState: (infoState) => set({ infoState }),
    applyState(view, now = Date.now()) {
      const prev = get().view;
      const patch: { -readonly [K in keyof GiantDenUi]?: GiantDenUi[K] } = { view, clockOffset: view.now - now };
      if (prev !== null && prev.runId !== view.runId) patch.result = null;
      // a new chamber or a new offer: the swap card comes back
      if (prev === null || prev.chamber !== view.chamber) patch.swapHidden = false;
      if (view.result !== null) patch.result = view.result;
      set(patch);
    },
    setInDen: (inDen) => set(inDen ? { inDen } : { inDen, view: null }),
    setBusy: (busy) => set({ busy }),
    setSolo: (solo) => set({ solo }),
    setSwapHidden: (swapHidden) => set({ swapHidden }),
    reset: () => set({ ...INITIAL }),
  })),
);

// ---- pure helpers -----------------------------------------------------------------------------------------------------

export function selfMember(view: Pick<DenStateView, 'crew'> | null, selfId: string): DenMemberView | null {
  return view?.crew.find((m) => m.playerId === selfId) ?? null;
}

/** Seconds left in the fork's vote (null when no vote runs). */
export function voteLeft(view: Pick<DenStateView, 'voteEndsAt'>, now: number, offset: number): number | null {
  if (view.voteEndsAt === null) return null;
  return Math.max(0, Math.ceil((view.voteEndsAt - (now + offset)) / 1000));
}

/** The votes on each tunnel of the open fork. */
export function voteCounts(view: Pick<DenStateView, 'crew'>): readonly [number, number] {
  let a = 0;
  let b = 0;
  for (const m of view.crew) {
    if (m.vote === 0) a++;
    else if (m.vote === 1) b++;
  }
  return [a, b];
}

/** Why the leader cannot begin yet (null: they can). */
export function beginBlock(view: Pick<DenStateView, 'crew'>): string | null {
  const here = view.crew.filter((m) => m.present);
  if (here.some((m) => m.picks.length === 0)) return 'Someone has not picked yet.';
  if (here.some((m) => !m.ready)) return 'Someone is not ready yet.';
  return null;
}

/** The HUD's objective line. */
export function objectiveLine(view: Pick<DenStateView, 'phase' | 'chamber'>, out: boolean): string {
  if (view.phase === 'gathering') return 'Pick up to three. Ready up.';
  if (view.phase === 'ended') return 'The den is behind you.';
  if (view.phase === 'fork') return 'Choose a tunnel';
  if (out) return 'Your team is down. Watch the crew.';
  return view.chamber >= DEN_CHAMBERS - 1 ? `Face the legend: walk up and press ${keyWord('interact')}` : `Walk up to the giant and press ${keyWord('interact')}`;
}

/** Depth (0..4 chambers beaten) in words. */
export function depthWords(depth: number, cleared: boolean): string {
  if (cleared || depth >= DEN_CHAMBERS) return 'The legend fell';
  if (depth <= 0) return 'Turned back at the first giant';
  return `${depth} ${depth === 1 ? 'giant' : 'giants'} beaten`;
}

/** Why the player cannot go into the den now (null: they can). */
export function denBlockReason(o: {
  readonly unlocked: boolean;
  readonly lockedReason: string | null;
  readonly partySize: number;
  readonly inBattle: boolean;
  readonly trading: boolean;
  readonly inArena: boolean;
  readonly inRun: boolean;
  readonly connected: boolean;
}): string | null {
  if (!o.unlocked) return o.lockedReason ?? 'Earn four badges.';
  if (o.inRun) return 'Finish the run you are in first.';
  if (o.inArena) return 'You are in the arena.';
  if (o.inBattle) return 'Finish your battle first.';
  if (o.trading) return 'Finish your trade first.';
  if (!o.connected) return 'We lost the connection. Give it a moment.';
  if (o.partySize === 0) return 'You need a creature in your party.';
  return null;
}

ofAccount(useDenStore);
