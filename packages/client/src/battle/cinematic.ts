/**
 * The signature move cinematic on screen (SignatureCinematic.tsx). BattleController writes it off the timeline step
 * (`cinematic` frames: 'start' shows a cue, 'aim' updates its battler points, 'clear' drops it); the overlay clears
 * its own cue once its clock has run out.
 */
import { create } from 'zustand';
import type { SignatureMode } from './signatures';

/** A battler on screen in CSS px: its sprite's centre and height. */
export interface CinematicPoint {
  readonly x: number;
  readonly y: number;
  readonly h: number;
}

export interface CinematicCue {
  readonly id: number;
  /** the signature move id (a key of SIGNATURE_CINEMATICS) */
  readonly move: string;
  readonly mode: SignatureMode;
  /** the attacker stands on the near (viewer's) side: the overlay's fallback layout when a point is unknown */
  readonly fromNear: boolean;
  readonly from: CinematicPoint | null;
  readonly to: CinematicPoint | null;
  /** effective reduced motion: the cut-in fades in and out, no effect layer */
  readonly reduced: boolean;
  /**
   * ms since the cue's `start` frame on the battle timeline's clock (hitstop and crit slow-mo included), so the overlay
   * stays on the 3D move's beats when the world steps slower than real time; the wall clock once that timeline has
   * ended or been replaced. Absent (dev preview, tests): the overlay runs on the wall clock.
   */
  readonly clock?: () => number;
  /** the world draws the move's effect in 3D in the arena (render stage/signature.ts): no SVG layer, no dim */
  readonly fx3d?: boolean;
}

interface CinematicState {
  readonly cue: CinematicCue | null;
  show(cue: CinematicCue): void;
  aim(id: number, from: CinematicPoint | null, to: CinematicPoint | null): void;
  /** drops cue `id` (any cue when omitted) */
  clear(id?: number): void;
}

export const useCinematicStore = create<CinematicState>()((set, get) => ({
  cue: null,
  show: (cue) => set({ cue }),
  aim: (id, from, to) => {
    const c = get().cue;
    if (c === null || c.id !== id) return;
    set({ cue: { ...c, from: from ?? c.from, to: to ?? c.to } });
  },
  clear: (id) => {
    const c = get().cue;
    if (c === null || (id !== undefined && c.id !== id)) return;
    set({ cue: null });
  },
}));

/** Whether a signature move's film has the screen now: the deck and the commentary keep out of its picture. */
export const filmPlays = (st: Pick<CinematicState, 'cue'>): boolean => st.cue !== null && st.cue.mode === 'film' && st.cue.fx3d === true;
