/**
 * What the save remembers of the sights (data/wildlife.ts `SIGHTS`): one flag each, `seen:sight:<id>`, written by `POST /sights/:id`. Like a
 * watched scene it says something was seen, never that anything moved on: no NPC, quest or reward may wait for one (validate.ts, `SEEN_PREFIX`).
 */
import { SIGHT_IDS } from './data/wildlife';
import { SEEN_PREFIX } from './sceneIds';

export const SIGHT_SEEN_PREFIX = `${SEEN_PREFIX}sight:`;

export function sightSeenFlag(id: string): string {
  return `${SIGHT_SEEN_PREFIX}${id}`;
}

export const SIGHT_SEEN_FLAGS: ReadonlySet<string> = new Set(SIGHT_IDS.map(sightSeenFlag));
