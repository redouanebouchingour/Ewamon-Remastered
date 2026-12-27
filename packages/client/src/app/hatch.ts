/**
 * The hatch in 3D, seen from the DOM side: who plays it. World3D registers a `HatchPlayer` (scene/HatchDirector.ts over
 * render's `stage.hatch`); `world/HatchReveal.tsx` asks for a run and lays its hint and its card over the picture. This
 * module imports no scene code, so the DOM side stays free of three; without a player the reveal is the drawn 2D one.
 */
import type { HatchBeat, HatchTier } from '@ewa/render';
import { species } from '../data/content';
import type { HatchReveal } from '../state/daycare';

/** One hatch playing in the world. */
export interface HatchRun {
  /** before the egg stands on its stage: straight to that; while it rocks: the next crack */
  tap(): void;
  /** before the burst: the burst; during it: the colours */
  skip(): void;
  /** from the reveal on: back to the world */
  leave(): void;
  /** ends it at once */
  cancel(): void;
  /** once everything borrowed is given back; `cancelled`: something else took the screen (a battle), or it was ended */
  readonly done: Promise<'done' | 'cancelled'>;
}

export interface HatchPlayer {
  /** Plays the hatch; its beats arrive off the tick. null = it cannot play here (no zone, a battle, the arena). */
  play(h: HatchReveal, onBeat: (b: HatchBeat) => void): HatchRun | null;
  /** An egg is on its way: builds the stage ahead of it. */
  prepare(): void;
}

let player: HatchPlayer | null = null;

/** World3D registers itself (null on dispose). */
export function setHatchPlayer(p: HatchPlayer | null): void {
  player = p;
}

export const hatchPlayer = (): HatchPlayer | null => player;

const TIER: Readonly<Record<string, HatchTier>> = { common: 'common', uncommon: 'uncommon' };

/** The colour the stage climbs to; anything past rare shows as rare. */
export function hatchTier(speciesId: string): HatchTier {
  return TIER[species(speciesId)?.rarity ?? 'common'] ?? 'rare';
}

/** One to three stars. */
export const HATCH_STARS: Readonly<Record<HatchTier, 1 | 2 | 3>> = { common: 1, uncommon: 2, rare: 3 };
