/**
 * The bells of Skyrend, as the interface knows them (`WindRoundHud` reads it, `scene/WindRoundViews` writes it). Times are what the server said; the
 * running clock is drawn from the moment of the take-off and never sent anywhere.
 */
import { create } from 'zustand';
import { ofAccount } from './account';
import type { RoundBoard } from '@ewa/protocol';

export interface RoundResult { readonly clock: boolean; readonly ms: number; readonly best: number | null; readonly before: number | null; readonly board: RoundBoard | null }

export interface WindRoundState {
  /** null: nobody flies. `hold`: on the perch until `at`; `fly`: in the air since `at`; `free`: all rung, the bird is yours until you land */
  readonly phase: 'hold' | 'fly' | 'free' | null;
  readonly clock: boolean;
  /** performance.now() */
  readonly at: number;
  readonly rung: readonly string[];
  readonly result: RoundResult | null;
  /** the board, read at the perch */
  readonly board: RoundBoard | null;
}

export const NO_ROUND: WindRoundState = { phase: null, clock: false, at: 0, rung: [], result: null, board: null };
export const useWindRoundStore = create<WindRoundState>()(() => NO_ROUND);

/** What moves every frame, read by the HUD's own ticker: the flier's place and the way the camera looks. */
export const roundLive = { x: 0, y: 0, z: 0, yaw: 0, withWind: false };

/** 38.4 s, 1:12.0 min: tenths, rounded down, so nobody is told a time they did not fly. */
export function roundTime(ms: number): string {
  const t = Math.floor(ms / 100);
  return t < 600 ? `${Math.floor(t / 10)}.${t % 10}` : `${Math.floor(t / 600)}:${String(Math.floor((t % 600) / 10)).padStart(2, '0')}.${t % 10}`;
}

export function place(n: number): string {
  const t = n % 100;
  return `${n}${t >= 11 && t <= 13 ? 'th' : n % 10 === 1 ? 'st' : n % 10 === 2 ? 'nd' : n % 10 === 3 ? 'rd' : 'th'}`;
}

ofAccount(useWindRoundStore);
