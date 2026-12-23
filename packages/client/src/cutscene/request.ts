/**
 * A panel asks the world for a scene (SPEC §20.5.12): a mythical that has just been handed over, or a memory seen again. The
 * panel closes, and the scene plays as soon as the world is free. False when there is no world to play it in.
 */
import { navigateTo } from '../app/navigation';

let stage: ((id: string) => void) | null = null;

/** The world registers itself; returns the undo. */
export function bindSceneStage(play: (id: string) => void): () => void {
  stage = play;
  return () => { if (stage === play) stage = null; };
}

export function requestScene(id: string): boolean {
  if (stage === null) return false;
  navigateTo('/play');
  stage(id);
  return true;
}
