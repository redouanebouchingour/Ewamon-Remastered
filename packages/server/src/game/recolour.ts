/**
 * Bringing the colour back as the server judges it (content `recolour.ts`, SPEC §3.38). Pure: the room hands in the flags, what is in the Dex and
 * where the trainer stands, and gets back which steps were taken. The client never names a step, only what it stands before.
 */
import { RECOLOUR, RECOLOUR_LIST_FLAG, colourFriendFlag, flagsOfCall, recolourThings } from '@ewa/content';
import type { ZoneId } from '@ewa/content';

export type ColourVerdict =
  /** there is no such thing here for this trainer (any more) */
  | { readonly kind: 'none' }
  | { readonly kind: 'far' }
  /** Quill has not given the list yet */
  | { readonly kind: 'list' }
  /** the Ewamon of this spot is not in their Dex */
  | { readonly kind: 'missing'; readonly species: string }
  | { readonly kind: 'called'; readonly species: string; readonly flags: readonly string[] }
  | { readonly kind: 'joins'; readonly species: string; readonly flag: string; readonly zoneId: ZoneId };

export function judgeColour(p: {
  readonly zoneId: string; readonly id: string; readonly flags: ReadonlySet<string>; readonly caught: ReadonlySet<string>; readonly x: number; readonly z: number;
}): ColourVerdict {
  const t = recolourThings(p.zoneId, p.flags).find((v) => v.id === p.id);
  if (t === undefined) return { kind: 'none' };
  const at = t.kind === 'spot' ? t.spot : t;
  if (Math.hypot(p.x - at.x, p.z - at.z) > RECOLOUR.rangeM) return { kind: 'far' };
  if (t.kind === 'friend') return { kind: 'joins', species: t.place.friend.species, flag: colourFriendFlag(t.place.zoneId), zoneId: t.place.zoneId };
  if (!p.flags.has(RECOLOUR_LIST_FLAG)) return { kind: 'list' };
  if (!p.caught.has(t.spot.species)) return { kind: 'missing', species: t.spot.species };
  return { kind: 'called', species: t.spot.species, flags: flagsOfCall(t.place, t.n, p.flags) };
}
