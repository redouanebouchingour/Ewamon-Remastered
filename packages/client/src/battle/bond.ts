/**
 * A trainer's Majin or Tenjin transformation (`.design/majin-tenjin.md` §9). The arena plays it in 3D (render
 * `stage/transformation.ts`): the trainer raises the band, light runs between the band and the creature, a shell closes
 * round it and bursts, and the form stands in the light. BondCinematic.tsx lays the names over it and holds the bands'
 * two answers of the story: Majin, the memory told it is unsaid refuses (REFUSED); Tenjin, it is held (HELD).
 *
 * One clock from the `bond` timeline frame (ms). The sound (`bond_majin` / `bond_tenjin`, tools/audio-pipeline
 * cc0-tools/mix.py "bond") is timed from the same frame: its first heartbeats, the hearts meeting on BOND_SYNC_MS, the
 * crack / bell on BOND_LOCK_MS, the roar / choir on BOND_BURST_MS. Render's `TRANSFORMATION` and the sound keep these
 * numbers too; change them together (`staged.test.ts` compares render's).
 *
 * Only a trainer's transformation plays it (a band in a side's pocket); a wild Majin breaks open alone, with the
 * plain burst: nobody holds it.
 */
import type { BandKind } from '@ewa/core';
import { create } from 'zustand';
import { publicDir } from '../data/publicUrl';

/** The fist goes up and the light leaves the band. */
export const BOND_LAUNCH_MS = 980;
/** The shell is sealed: both hearts have met. */
export const BOND_SYNC_MS = 2120;
/** The creature becomes its form, out of sight inside the shell. */
export const BOND_SWAP_MS = 2250;
/** The answer: the glass cracks (Majin) / the gold seams mend the porcelain (Tenjin). */
export const BOND_LOCK_MS = 2400;
/** The shell bursts; the timeline's form burst, flash and shake start here. */
export const BOND_BURST_MS = 2700;
/** The camera leaves for the battle pose. */
export const BOND_RELEASE_MS = 4050;
/** The whole sequence, back at the battle pose. */
export const BOND_TOTAL_MS = 4600;
/** The still card (reduced motion, no 3D world) is gone by then. */
export const BOND_CARD_MS = 3800;

export interface BondStyle {
  /** over the trainer's name */
  readonly kicker: string;
  /** the band's answer, over the form's name */
  readonly stamp: string;
  /** under the creature's name */
  readonly form: string;
  /** `ink`: text on the accent */
  readonly palette: { readonly accent: string; readonly deep: string; readonly ink: string };
  /** the sound design (audio manifest), played from the frame */
  readonly sfx: string;
}

export const BOND_STYLE: Readonly<Record<BandKind, BondStyle>> = {
  majin: { kicker: 'Majin Band', stamp: 'Refused', form: 'Majin Form', palette: { accent: '#e0193a', deep: '#2a0309', ink: '#ffffff' }, sfx: 'bond_majin' },
  tenjin: { kicker: 'Tenjin Band', stamp: 'Held', form: 'Tenjin Form', palette: { accent: '#f2c14e', deep: '#2a1d05', ink: '#0b0b0c' }, sfx: 'bond_tenjin' },
};

/** The sound ids the bond can play (TIMELINE_SFX). */
export const BOND_SFX: readonly string[] = [BOND_STYLE.majin.sfx, BOND_STYLE.tenjin.sfx];

/** The still card's portraits (`public/signature/<id>.webp`, `pnpm --filter @ewa/sprite-pipeline portraits`): before and after. */
export function bondPortraits(speciesId: string, form: string): { readonly before: string; readonly after: string } {
  return { before: `${publicDir('/signature/')}${speciesId}.webp`, after: `${publicDir('/signature/')}${speciesId}_${form}.webp` };
}

export interface BondCue {
  readonly id: number;
  readonly kind: BandKind;
  readonly speciesId: string;
  readonly form: string;
  /** the creature's display name ("Toxshade", a nickname) */
  readonly name: string;
  /** the trainer's name on the band ("Reeve", the player's username) */
  readonly trainer: string;
  /** the transforming battler stands on the near (viewer's) side */
  readonly near: boolean;
  /** effective reduced motion: a still card and captions that fade */
  readonly reduced: boolean;
  /** the arena plays the sequence in 3D: only the captions are laid over it */
  readonly fx3d: boolean;
  /**
   * ms since the `bond` frame on the battle timeline's clock (TimelinePlayer.clock), so the overlay keeps the sound's
   * and the burst's beats when the world steps slower than real time. Absent (dev preview, tests): the wall clock.
   */
  readonly clock?: () => number;
}

interface BondState {
  readonly cue: BondCue | null;
  show(cue: BondCue): void;
  /** drops cue `id` (any cue when omitted) */
  clear(id?: number): void;
}

export const useBondStore = create<BondState>()((set, get) => ({
  cue: null,
  show: (cue) => set({ cue }),
  clear: (id) => {
    const c = get().cue;
    if (c === null || (id !== undefined && c.id !== id)) return;
    set({ cue: null });
  },
}));
