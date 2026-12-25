/** The trainer's own trail of the season's roamer, as the room last sent it (`roamerTrail`): it comes the moment a player joins, before the 3D world listens. */
import { create } from 'zustand';
import { ofAccount } from './account';
import { ROAMER_TRAIL, roamerTrail } from '@ewa/content';
import type { RoamerTrailPlan, ZoneId } from '@ewa/content';
import type { ServerMessage } from '@ewa/protocol';

export type RoamerTrailView = Extract<ServerMessage, { type: 'roamerTrail' }>;

export const useTrailStore = create<{ readonly trail: RoamerTrailView | null }>()(() => ({ trail: null }));

/** The trail on this zone: its plan and which tracks lie open (those read and the next one); null when it leads elsewhere. */
export function trailHere(t: RoamerTrailView | null, playerId: string, zoneId: string | null): { readonly plan: RoamerTrailPlan; readonly open: number; readonly lair: boolean } | null {
  if (t === null || t.caught || t.zoneId === null || t.zoneId !== zoneId) return null;
  return { plan: roamerTrail(playerId, t.season, t.leg, t.zoneId as ZoneId), open: Math.min(ROAMER_TRAIL.tracks, t.found + 1), lair: t.found >= ROAMER_TRAIL.tracks };
}

ofAccount(useTrailStore);
