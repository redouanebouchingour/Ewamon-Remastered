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
  /**
   * Builds the stage ahead of an egg, once: after the zone's own programs while the egg is only on its way, `now` before them.
   * Resolves when it stands (or could not be made); never rejects.
   */
  prepare(now?: boolean): Promise<void>;
  /** Whether `prepare` is through. */
  ready(): boolean;
}

let player: HatchPlayer | null = null;

/** World3D registers itself (null on dispose). */
export function setHatchPlayer(p: HatchPlayer | null): void {
  player = p;
}

export const hatchPlayer = (): HatchPlayer | null => player;

/** The most an egg waits for its stage (ms). In a fresh browser right after a login it took 10 to 17 s. */
export const STAGE_WAIT_MS = 60_000;

/** Whether an egg can hatch without a wait: the stage stands, or there is no world to have one. */
export const hatchStageReady = (): boolean => player === null || player.ready();

/**
 * Resolves once an egg can hatch without a wait, at the latest after `STAGE_WAIT_MS`. Whatever opens an egg goes through here:
 * asked too early, the 3D hatch gives up after 9 s and the drawn egg takes its place.
 */
export function hatchStage(): Promise<void> {
  const p = player;
  if (p === null || p.ready()) return Promise.resolve();
  return new Promise((resolve) => {
    const late = setTimeout(resolve, STAGE_WAIT_MS);
    void p.prepare(true).then(() => { clearTimeout(late); resolve(); });
  });
}

const TIER: Readonly<Record<string, HatchTier>> = { common: 'common', uncommon: 'uncommon' };

/** The colour the stage climbs to; anything past rare shows as rare. */
export function hatchTier(speciesId: string): HatchTier {
  return TIER[species(speciesId)?.rarity ?? 'common'] ?? 'rare';
}

/** One to three stars. */
export const HATCH_STARS: Readonly<Record<HatchTier, 1 | 2 | 3>> = { common: 1, uncommon: 2, rare: 3 };
