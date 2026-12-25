/**
 * The player's own Ewamon as companions (`.design/companions.md`, SPEC §3.27): what doing things together adds up to, and what it changes in how
 * a creature behaves. Behaviour only: no number in a battle reads any of it, nothing ever goes down, and no day counts.
 *
 * The server keeps the counts (persist `companions`) and the pages of the book (`companion_memories`); it sends the stage, the client acts it out.
 */
import type { ZoneId } from './types';

export const COMPANION = Object.freeze({
  /** metres walked together for one point */
  metresPerPoint: 500,
  winPoints: 1,
  campPoints: 3,
  /** healed after a fight that left it at `mendAt` of its HP or less */
  mendPoints: 2,
  mendAt: 0.25,
  /** a page in its book */
  memoryPoints: 3,
  /** the same creature counts an evening at a fire again after this long */
  campGapMs: 20 * 60_000,
  /** how close to the fire the team sits down (m), and how much the server allows on top */
  campReachM: 4,
  campSlackM: 1.5,
  /** they got up and left once they are this far from the fire (m) */
  campLeaveM: 8,
  /** evenings with somebody else that are worth a page (each trainer once), and giants brought down together (each kind once) */
  shared: 5,
  raids: 5,
  /** between two times somebody's hand is shown to the others (ms) */
  petGapMs: 1_500,
  /** a won fight that ended on this share of its HP or less is one to remember, this often */
  closeCallAt: 0.05,
  closeCalls: 3,
  /** a wild creature more than this many levels under it is no close call */
  closeCallLevels: 5,
  /** kilometres on the road worth a page */
  roadKm: Object.freeze([10, 42, 100]) as readonly number[],
  /** where the road ends, and how far it walks there before it counts (m) */
  summitZone: 'umbral_observatory' as ZoneId,
  summitM: 30,
});

/** Points from which each stage starts. */
export const COMPANION_STAGES: readonly number[] = Object.freeze([0, 6, 25, 70, 160]);
export type CompanionStage = 0 | 1 | 2 | 3 | 4;

export interface CompanionCounts {
  readonly walkedM: number;
  readonly wins: number;
  readonly camps: number;
  readonly mends: number;
}

export const NO_COUNTS: CompanionCounts = Object.freeze({ walkedM: 0, wins: 0, camps: 0, mends: 0 });

export function companionPoints(c: CompanionCounts, memories: number): number {
  const K = COMPANION;
  return Math.floor(c.walkedM / K.metresPerPoint) + c.wins * K.winPoints + c.camps * K.campPoints + c.mends * K.mendPoints + memories * K.memoryPoints;
}

export function companionStage(points: number): CompanionStage {
  let s = 0;
  while (s + 1 < COMPANION_STAGES.length && points >= COMPANION_STAGES[s + 1]!) s++;
  return s as CompanionStage;
}

export const COMPANION_MEMORY_KINDS = ['firstWin', 'leader', 'closeCall', 'firstCamp', 'shared', 'raid', 'road', 'summit', 'picture'] as const;
export type CompanionMemoryKind = (typeof COMPANION_MEMORY_KINDS)[number];

/** Pictures the player kept (the picture itself stays on their own machine). A page each, once; worth no points: nobody gets closer by a camera. */
export const COMPANION_PICTURES = ['first', 'evolved', 'shiny', 'team'] as const;
export type CompanionPicture = (typeof COMPANION_PICTURES)[number];
/** The `interact { kind: 'picture' }` target. */
export const pictureOf = (of: CompanionPicture, creatureId: string): string => `${of}:${creatureId}`;
export function pictureParts(targetId: string): { readonly of: CompanionPicture; readonly creatureId: string } | null {
  const i = targetId.indexOf(':'); const of = COMPANION_PICTURES.find((k) => k === targetId.slice(0, i));
  return of === undefined ? null : { of, creatureId: targetId.slice(i + 1) };
}

const CAMP = 'camp:';
/** The `interact { kind: 'camp' }` target of a place's own fire: a route's travellers' camp (its zone id) or a camp of Ewa Utopia (its id). */
export const campSeat = (id: string): string => `${CAMP}${id}`;
export function campSeatId(targetId: string): string | null {
  return targetId.startsWith(CAMP) ? targetId.slice(CAMP.length) : null;
}

const WITH = 'with:';
/** The `interact { kind: 'camp' }` target for sitting down at the fire a trainer in this room sits at now, wherever that is. */
export const campWith = (playerId: string): string => `${WITH}${playerId}`;
export function campWithId(targetId: string): string | null {
  return targetId.startsWith(WITH) ? targetId.slice(WITH.length) : null;
}
