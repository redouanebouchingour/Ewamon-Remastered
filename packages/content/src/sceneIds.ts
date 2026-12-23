/**
 * The cutscenes a player can have seen (SPEC §3.23). The server keeps one story flag per scene, `seen:scene:<id>`, written
 * by `POST /scenes/seen/:id`: it says a film was watched, never that the story moved on. Nothing in the story, no NPC and
 * no quest may wait for one (validate.ts), so a skipped or never played scene can not hold a player up.
 */
import { STORY } from './data/story';

/** The opening of a new account, before the first beat's own scene. */
export const OPENING_SCENE_ID = 'opening';

/** Every scene id: the opening, one per story beat, and what follows a beat's battle. */
export const SCENE_IDS: readonly string[] = [OPENING_SCENE_ID, ...STORY.map((b) => b.id), ...STORY.filter((b) => b.battle !== null && b.after.length > 0).map((b) => `${b.id}_after`)];

export const SEEN_PREFIX = 'seen:';
export const SCENE_SEEN_PREFIX = `${SEEN_PREFIX}scene:`;

export function sceneSeenFlag(id: string): string {
  return `${SCENE_SEEN_PREFIX}${id}`;
}

export const SCENE_SEEN_FLAGS: ReadonlySet<string> = new Set(SCENE_IDS.map(sceneSeenFlag));
