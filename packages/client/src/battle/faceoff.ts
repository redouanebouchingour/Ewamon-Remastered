/**
 * The face-off that opens a battle between two trainers (render `stage/faceoff.ts`, "Staged battle sequences"): a close
 * shot of the foe, one of the player's own trainer, both across the ring as their light meets, then both orbs. ms from
 * the battle's first timeline frame; render's `FACEOFF` holds the same numbers (`staged.test.ts` compares them).
 */
import type { BattleFormat } from '@ewa/core';

/** The cut to the player's own trainer; the cut over their shoulder; the two streams of light meet. */
export const FACEOFF_OWN_MS = 980;
export const FACEOFF_RING_MS = 1760;
export const FACEOFF_CLASH_MS = 2140;
/** The orbs leave the hands; they land and the leads burst out (the first switch-ins play from here). */
export const FACEOFF_THROW_MS = 2220;
export const FACEOFF_LAND_MS = 2660;

/** A creature sent out in the middle of a battle: the wind-up and the orb's flight, and when it leaves the hand. */
export const SEND_OUT_MS = 820;
export const SEND_OUT_RELEASE_MS = 460;

/** The battles two trainers open face to face. */
export function hasFaceoff(format: BattleFormat): boolean {
  return format === 'trainer' || format === 'league' || format === 'pvp';
}
