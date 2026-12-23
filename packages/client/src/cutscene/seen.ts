/** Remembers on the save that a scene was watched (`seen:scene:<id>`): the Memories list and what plays only once read it. */
import { SCENE_IDS, sceneSeenFlag } from '@ewa/content';
import { apiFetch } from '../net/api';
import { toProgressionDelta, useSessionStore } from '../state/session';

export function hasSeen(id: string): boolean {
  return useSessionStore.getState().progression?.flags.includes(sceneSeenFlag(id)) ?? false;
}

/** Told once per scene; a failure only means the scene is not listed until it is seen again. */
export async function markSeen(id: string): Promise<void> {
  if (!SCENE_IDS.includes(id) || hasSeen(id)) return;
  try {
    const res = await apiFetch('sceneSeen', { params: { id } });
    useSessionStore.getState().applyProgressionDelta(toProgressionDelta({ flags: res.flags }));
  } catch (_e) {
    // offline or refused: nothing in the story waits for it
  }
}
