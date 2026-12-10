/**
 * Trainer pairs (addition 2026-12-10, HANDOFF open item 6): two trainers of one zone who fight together as a doubles
 * pair. Facing either one (talk or sight) starts one 2-on-2 battle against both: each brings their own team, the first
 * named stands on field position 0 and the second on position 1, and one win beats both (`trainer:<id>:beaten` for
 * each, both rewards paid). With a single usable creature the player fights only the one they faced, in singles (a pair
 * is never a refusal). A rematch fights as a pair only while both are due one; otherwise the faced trainer fights alone.
 *
 * A layer beside the ZoneDef on purpose, like the foosball club: `ZoneDef.trainers` feed the layout RNG and the
 * heightfield, so a pair only names trainers by id and never moves anything. Never a story gate: a story trainer, a
 * hall trainer behind flags (`requires`) or a league row cannot be paired (content `validate`).
 */
import type { ZoneId } from '../types';

export interface TrainerPair {
  readonly id: string;
  readonly zoneId: ZoneId;
  /** the two trainer ids (zone, hall or foosball club); [0] fights on position 0, [1] on position 1 */
  readonly trainers: readonly [string, string];
}

/** A pair's combined team never exceeds a party (6). */
export const TRAINER_PAIR_MAX_TEAM = 6;

export const TRAINER_PAIRS: readonly TrainerPair[] = [
  // the foosball club's team A forwards: Klaas (midfield, "I could battle the whole route") and Mogu (attack) play as one
  { id: 'mire_route.foosball_forwards', zoneId: 'mire_route', trainers: ['mire_route.foosball_klaas', 'mire_route.foosball_mogu'] },
];

const pairByTrainer: ReadonlyMap<string, TrainerPair> = new Map(TRAINER_PAIRS.flatMap((p) => p.trainers.map((t) => [t, p] as const)));

/** The pair trainer `trainerId` belongs to, or null. */
export function trainerPairOf(trainerId: string): TrainerPair | null {
  return pairByTrainer.get(trainerId) ?? null;
}

/** The id of the trainer who fights beside `trainerId`, or null when it fights alone. */
export function trainerPartnerId(trainerId: string): string | null {
  const p = pairByTrainer.get(trainerId);
  if (p === undefined) return null;
  return p.trainers[0] === trainerId ? p.trainers[1] : p.trainers[0];
}
