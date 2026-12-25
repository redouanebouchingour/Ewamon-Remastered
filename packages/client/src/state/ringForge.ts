/**
 * The ring anvil of Cinderhold, as the interface knows it (`RingForgeHud` reads it, `scene/RingForgeViews` writes it). What stands on the anvil is what the server
 * said; what can be done next is content's own rule, so a button is only there when the server will take it.
 */
import { create } from 'zustand';
import { ofAccount } from './account';
import type { RingWork } from '@ewa/content';
import type { RingForgeEvent } from '@ewa/protocol';

export type RingRail = Extract<RingForgeEvent, { readonly event: 'rail' }>;
export type RingMade = Extract<RingForgeEvent, { readonly event: 'made' }>;

export interface RingForgeState {
  /** null: nobody stands at the anvil; `jobs`: what shall it be; `work`: iron on it; `made`: done; `rail`: the rings along the jetty */
  readonly view: 'jobs' | 'work' | 'made' | 'rail' | null;
  readonly work: RingWork | null;
  /** who works the bellows */
  readonly species: string;
  readonly made: RingMade | null;
  readonly rail: RingRail | null;
}

export const NO_RING: RingForgeState = { view: null, work: null, species: '', made: null, rail: null };
export const useRingForgeStore = create<RingForgeState>()(() => NO_RING);

/** What the player does at the anvil; the world puts it in (null: no world). */
export interface RingForgeActions {
  start(order: string | null, metal: string): void;
  breathe(): void;
  water(): void;
  strike(place: number): void;
  /** the iron away and something else on it */
  again(): void;
  wear(id: string | null): void;
  close(): void;
}
let actions: RingForgeActions | null = null;
export const ringForgeActions = (): RingForgeActions | null => actions;
export function setRingForgeActions(a: RingForgeActions | null): void { actions = a; }

ofAccount(useRingForgeStore);
