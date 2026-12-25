/** The walk home in Vesperveil, as the interface knows it (`HomewardHud` reads it, `scene/HomewardViews` writes it). Where the lantern is, and whether its candle burns, is what the server said. */
import { create } from 'zustand';
import { ofAccount } from './account';
import type { HomewardEvent } from '@ewa/protocol';

export type HomeCard = Extract<HomewardEvent, { readonly event: 'home' | 'end' | 'cord' }>;
export interface HomewardState {
  /** somebody is behind the player */
  readonly walking: boolean;
  readonly lit: boolean;
  /** everything heard tonight, and what was heard in this dark (null: nothing yet) */
  readonly heard: readonly string[];
  readonly now: string | null;
  /** the player is looking round: a moment left */
  readonly looking: boolean;
  /** it is too far behind to ask anywhere */
  readonly behind: boolean;
  /** why the candle went last */
  readonly wrong: boolean;
  /** what the Ewamon beside them does for it */
  readonly help: 'light' | 'dark' | null;
  readonly partner: string;
  readonly card: HomeCard | null;
}
export const NOT_WALKING: HomewardState = { walking: false, lit: true, heard: [], now: null, looking: false, behind: false, wrong: false, help: null, partner: '', card: null };
export const useHomewardStore = create<HomewardState>()(() => NOT_WALKING);

/** How far through its light or its dark the candle is, 0..1, for the gauge's own ticker. */
export const homeLive = { part: 0 };

export interface HomewardActions { light(): void; leave(): void; close(): void }
let actions: HomewardActions | null = null;
export const homewardActions = (): HomewardActions | null => actions;
export function setHomewardActions(a: HomewardActions | null): void { actions = a; }

ofAccount(useHomewardStore);
