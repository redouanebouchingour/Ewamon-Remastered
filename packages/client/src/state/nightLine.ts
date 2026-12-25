/** The night line of Stormrook, as the interface knows it (`NightLineHud` reads it, `scene/NightLineViews` writes it). The line is what the server said it is. */
import { create } from 'zustand';
import { ofAccount } from './account';
import type { LineBoard, NightLineEvent } from '@ewa/protocol';

export type LineWhole = Extract<NightLineEvent, { readonly event: 'whole' }>;
export interface NightLineState {
  /** the player's line so far, null = no reel out */
  readonly path: readonly string[] | null;
  readonly dm: number;
  /** the post they stand at (a knot can be tied there), and whether they stand at the last knot (it can be undone) */
  readonly at: string | null;
  readonly undo: boolean;
  readonly whole: LineWhole | null;
  readonly board: LineBoard | null;
}
export const NO_LINE: NightLineState = { path: null, dm: 0, at: null, undo: false, whole: null, board: null };
export const useNightLineStore = create<NightLineState>()(() => NO_LINE);

/** Where the player is, for the plan's own ticker: it moves every frame. */
export const lineLive = { x: 0, z: 0 };

export interface NightLineActions { untie(): void; leave(): void; close(): void }
let actions: NightLineActions | null = null;
export const nightLineActions = (): NightLineActions | null => actions;
export function setNightLineActions(a: NightLineActions | null): void { actions = a; }

/** 210.9 m from decimetres. */
export const metres = (dm: number): string => `${Math.floor(dm / 10)}.${dm % 10}`;

ofAccount(useNightLineStore);
