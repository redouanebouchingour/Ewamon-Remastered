/**
 * What a caller may say about one sound beside its id and its place (`AudioDirector.play`). Everything is optional and
 * nothing here makes a new file: one recording becomes many sounds by its pitch, its length, its edges and its colour.
 */
export type SoundGroup = 'step' | 'cry' | 'hit' | 'life' | 'ui';

export interface PlayOpts {
  /** played faster and higher (1 = as recorded) */
  readonly rate?: number;
  /** the rate slides to `rate * bendTo` over the sound */
  readonly bendTo?: number;
  /** on top of the manifest's gain (dB) */
  readonly gainDb?: number;
  /** this variant instead of the next one round */
  readonly clip?: number;
  /** starts this much later (s) */
  readonly delayS?: number;
  /** from here in the recording (s), and no longer than this as it is heard (s) */
  readonly fromS?: number;
  readonly lengthS?: number;
  /** soft edges (s); a cut sound always gets a short one */
  readonly attackS?: number;
  readonly releaseS?: number;
  readonly lowpassHz?: number;
  readonly highpassHz?: number;
  /** one bell filter: the throat of a voice */
  readonly formant?: { readonly hz: number; readonly q: number; readonly db: number };
  /**
   * Who keeps a voice when they run out, and who may push the surroundings down: 0 texture (a stranger's step), 1 the
   * world, 2 a creature or a move, 3 what the player waits for (a hit, the orb). Default 1.
   */
  readonly priority?: 0 | 1 | 2 | 3;
  /** `world`: it belongs to the place (a bird, thunder) and goes with the Surroundings slider, not with the effects */
  readonly bus?: 'world';
  /** sounds of a group share a number of voices (`MIXER.groups`) */
  readonly group?: SoundGroup;
  /** sounds of the same key count as one sound for the cooldown and the count (default: id and rate) */
  readonly key?: string;
  /** what still sounds under this key is let go first: one throat says one thing at a time */
  readonly cut?: boolean;
}
