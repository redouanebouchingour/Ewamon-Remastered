/**
 * The Dreamrift (protocol dreamrift.ts) as the client sees it: the screen's data (GET /dreamrift), the live run
 * (`dreamState`, a full snapshot on every change, routed here by app/dreamrift.ts), the server clock offset taken from
 * each snapshot's `now`, the floor title card, and the last result (kept after the return so the screen can show it).
 * Display state only: every decision is the server's.
 */
import { create } from 'zustand';
import { ofAccount } from './account';
import { subscribeWithSelector } from 'zustand/middleware';
import { DREAMRIFT_FLOORS } from '@ewa/protocol';
import type { DreamMemberView, DreamResult, DreamriftInfo, DreamStateView } from '@ewa/protocol';

/** The floor title card: up from a floor's first snapshot until that floor's scene is up (and at least `TITLE_MIN_MS`). */
export interface DreamTitleCard {
  readonly floor: number;
  readonly zoneId: string;
  /** Date.now() it went up */
  readonly at: number;
}

/** The card stays at least this long (it covers the scene's reload). */
export const TITLE_MIN_MS = 2400;
/** And at most this long (a load that never reports back must not leave the screen black). */
export const TITLE_MAX_MS = 15_000;

export interface DreamriftUi {
  /** GET /dreamrift (null before it loaded) */
  readonly info: DreamriftInfo | null;
  readonly infoState: 'idle' | 'loading' | 'ready' | 'error' | 'unavailable';
  /** the live run (null outside one) */
  readonly view: DreamStateView | null;
  /** server ms − client ms at the last snapshot (add to Date.now() for the server's clock) */
  readonly clockOffset: number;
  /** the session is in a dream room (from `enterDream` until the return) */
  readonly inDream: boolean;
  /** the last run's result (kept after Back to world) */
  readonly result: DreamResult | null;
  readonly titleCard: DreamTitleCard | null;
  /** the dream zone the scene finished building (World3D, after each dream floor load) */
  readonly sceneZone: string | null;
  /** a REST call in flight (open / join / rejoin / return) */
  readonly busy: boolean;
  /** started with "Dream alone": the gathering keeps the code small */
  readonly solo: boolean;
  /** the relic choice put aside ("Later"; the HUD's "Choose a relic" brings it back; a new floor resets it) */
  readonly relicHidden: boolean;
  setInfo(info: DreamriftInfo | null, state?: DreamriftUi['infoState']): void;
  setInfoState(state: DreamriftUi['infoState']): void;
  /** a `dreamState` snapshot (receipt time `now`, for the clock offset) */
  applyState(view: DreamStateView, now?: number): void;
  setInDream(on: boolean): void;
  setSceneZone(id: string | null): void;
  dropTitleCard(): void;
  /** The way in: the card over the join, before the first snapshot (floor 0 of `zoneId`'s day). */
  coverEntry(zoneId: string, now?: number): void;
  setBusy(b: boolean): void;
  setSolo(b: boolean): void;
  setRelicHidden(b: boolean): void;
  reset(): void;
}

const INITIAL = {
  info: null,
  infoState: 'idle',
  view: null,
  clockOffset: 0,
  inDream: false,
  result: null,
  titleCard: null,
  sceneZone: null,
  busy: false,
  solo: false,
  relicHidden: false,
} as const;

export const useDreamStore = create<DreamriftUi>()(
  subscribeWithSelector((set, get) => ({
    ...INITIAL,
    setInfo: (info, state = info === null ? 'idle' : 'ready') => set({ info, infoState: state }),
    setInfoState: (infoState) => set({ infoState }),
    applyState(view, now = Date.now()) {
      const prev = get().view;
      const patch: { -readonly [K in keyof DreamriftUi]?: DreamriftUi[K] } = { view, clockOffset: view.now - now };
      // a new floor (or the first snapshot of a run): the title card covers the scene's reload
      const newRun = prev === null || prev.runId !== view.runId;
      if (newRun || prev.zoneId !== view.zoneId) {
        patch.titleCard = { floor: view.floor, zoneId: view.zoneId, at: now };
        patch.relicHidden = false;
      }
      if (newRun && prev !== null) patch.result = null;
      if (view.result !== null) patch.result = view.result;
      set(patch);
    },
    setInDream: (inDream) => set(inDream ? { inDream } : { inDream, view: null, titleCard: null, sceneZone: null }),
    setSceneZone: (sceneZone) => set({ sceneZone }),
    dropTitleCard: () => set({ titleCard: null }),
    coverEntry: (zoneId, now = Date.now()) => set({ titleCard: { floor: 0, zoneId, at: now }, view: null, result: null }),
    setBusy: (busy) => set({ busy }),
    setSolo: (solo) => set({ solo }),
    setRelicHidden: (relicHidden) => set({ relicHidden }),
    reset: () => set({ ...INITIAL }),
  })),
);

// ---- pure helpers -----------------------------------------------------------------------------------------------------

/** The run clock: from `startedAt` to now on the server's clock, stopped at the result; 0 while gathering. */
export function runClockMs(view: Pick<DreamStateView, 'startedAt' | 'result'>, now: number, offset: number): number {
  if (view.result !== null) return view.result.timeMs;
  if (view.startedAt === null) return 0;
  return Math.max(0, now + offset - view.startedAt);
}

/** Seconds left on the descend countdown (null when none runs). */
export function descendLeft(view: Pick<DreamStateView, 'descendAt'>, now: number, offset: number): number | null {
  if (view.descendAt === null) return null;
  return Math.max(0, Math.ceil((view.descendAt - (now + offset)) / 1000));
}

export function echoesBeaten(view: Pick<DreamStateView, 'echoes'>): number {
  return view.echoes.filter((e) => e.state === 'beaten').length;
}

/** The HUD's objective line. */
export function objectiveLine(view: Pick<DreamStateView, 'phase' | 'floor' | 'echoes' | 'stairOpen' | 'descendAt'>): string {
  if (view.phase === 'gathering') return 'Pick three. Ready up.';
  if (view.phase === 'ended') return 'The dream is over.';
  if (view.phase === 'deep' || view.floor >= DREAMRIFT_FLOORS - 1) return 'Wake the dreamer’s memory';
  if (view.descendAt !== null) return 'Going down';
  if (view.stairOpen) return 'The Waking Stair is open';
  return `Echoes ${echoesBeaten(view)} / ${view.echoes.length}`;
}

/** This player's crew row. */
export function selfMember(view: Pick<DreamStateView, 'crew'> | null, selfId: string): DreamMemberView | null {
  return view?.crew.find((m) => m.playerId === selfId) ?? null;
}

/** The crew's leader. */
export function leaderOf(view: Pick<DreamStateView, 'crew'>): DreamMemberView | null {
  return view.crew.find((m) => m.leader) ?? null;
}

/** Copies still standing. */
export function livingCopies(m: DreamMemberView): DreamMemberView['picks'] {
  return m.picks.filter((c) => c.hp > 0);
}

/** Why the leader cannot begin yet (null = they can): every present member picked and is ready. */
export function beginBlock(view: Pick<DreamStateView, 'crew'>): string | null {
  const here = view.crew.filter((m) => m.present);
  if (here.some((m) => m.picks.length === 0)) return 'Someone has not picked yet.';
  if (here.some((m) => !m.ready)) return 'Someone is not ready yet.';
  return null;
}

/** Depth (0..4: the deepest floor reached, +1 for a clear) in words. */
export function depthWords(depth: number, cleared: boolean): string {
  if (cleared || depth >= 4) return 'Cleared';
  if (depth >= 3) return 'Reached the Deep';
  if (depth <= 0) return 'Woke in Stratum I';
  return `Reached Stratum ${depth === 1 ? 'II' : 'III'}`;
}

/** Why the player cannot go under now (null = they can). The copies are healed: any creature counts. */
export function dreamBlockReason(o: {
  readonly unlocked: boolean;
  readonly lockedReason: string | null;
  readonly partySize: number;
  readonly inBattle: boolean;
  readonly trading: boolean;
  readonly inArena: boolean;
  readonly inDream: boolean;
  readonly connected: boolean;
}): string | null {
  if (!o.unlocked) return o.lockedReason ?? 'Earn your first badge.';
  if (o.inDream) return 'You are already dreaming.';
  if (o.inArena) return 'You are in the arena.';
  if (o.inBattle) return 'Finish your battle first.';
  if (o.trading) return 'Finish your trade first.';
  if (!o.connected) return 'We lost the connection. Give it a moment.';
  if (o.partySize === 0) return 'You need a creature in your party.';
  return null;
}

ofAccount(useDreamStore);
