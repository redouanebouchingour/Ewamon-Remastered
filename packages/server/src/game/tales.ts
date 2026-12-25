/**
 * The side stories as the server judges them (content `tales.ts`, SPEC §3.35). Pure: the room hands in the flags, the hour, its own clock and where the
 * trainer stands, and gets back which step was taken. The client never names a step, only who or what it stands before.
 */
import { talePost, taleTalk } from '@ewa/content';
import { INTERACT_RANGE_M } from '../rooms/interactables';

/** A trainer who sits and does nothing: since when (room ms), before what, and where. */
export interface TaleSitting {
  readonly id: string;
  readonly at: number;
  readonly x: number;
  readonly z: number;
}

/** They got up when they are this far from where they sat down (m); a tick of drift is none. */
export const TALE_STILL_M = 0.8;

export type TaleVerdict =
  | { readonly kind: 'none' | 'far' | 'moved' | 'early' }
  /** heard or read, and nothing came of it */
  | { readonly kind: 'said' }
  | { readonly kind: 'sit'; readonly sitting: TaleSitting }
  | { readonly kind: 'step'; readonly flag: string };

export function judgeTale(p: {
  readonly zoneId: string; readonly id: string; readonly flags: ReadonlySet<string>; readonly night: boolean; readonly now: number;
  readonly x: number; readonly z: number; readonly sitting: TaleSitting | null;
}): TaleVerdict {
  const post = talePost(p.zoneId, p.id, p.flags, p.night);
  if (post === null || post.prompt === null) return { kind: 'none' };
  if (Math.hypot(p.x - post.x, p.z - post.z) > INTERACT_RANGE_M) return { kind: 'far' };
  const row = taleTalk(p.id, p.flags);
  if (row === null || row.sets === null) return { kind: 'said' };
  if (row.still === undefined) return { kind: 'step', flag: row.sets };
  const s = p.sitting;
  const sat = s !== null && s.id === p.id && Math.hypot(p.x - s.x, p.z - s.z) <= TALE_STILL_M;
  if (sat && p.now - s.at >= row.still.s * 1000) return { kind: 'step', flag: row.sets };
  // asked too soon, or from somewhere else: it begins (again) here and now
  return { kind: 'sit', sitting: { id: p.id, at: p.now, x: p.x, z: p.z } };
}
