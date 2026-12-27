/**
 * The cutscenes a player can have seen (SPEC §3.23). The server keeps one story flag per scene, `seen:scene:<id>`, written
 * by `POST /scenes/seen/:id`: it says a film was watched, never that the story moved on. Nothing in the story, no NPC and
 * no quest may wait for one (validate.ts), so a skipped or never played scene can not hold a player up.
 */
import { LEAGUE } from './data/league';
import { RECOLOUR_LAST, RECOLOUR_PLACES } from './data/recolour';
import { LEGENDARY_IDS } from './data/statics';
import { STORY } from './data/story';

/** The opening of a new account, before the first beat's own scene. */
export const OPENING_SCENE_ID = 'opening';

/** The mythicals that arrive (the other two of the Harmonic Cycle are what elemutt grows into). */
export const ARRIVING_MYTHICALS: readonly string[] = ['lumyth', 'noxmyth', 'elemutt', 'kelvyre'];

/** The lamps of Skyrend, lit (.design/skyrend.md). */
export const LAMPS_SCENE_ID = 'skyrend_lamps';

/** The first ring of one's own, and who heard it being made (.design/cinderhold.md). */
export const RING_SCENE_ID = 'cinderhold_ring';

/** The night line of Stormrook goes on (.design/stormrook.md). */
export const LINE_SCENE_ID = 'stormrook_line';

/** Linnet is home (.design/vesperveil.md). */
export const HOMEWARD_SCENE_ID = 'vesperveil_home';

/** A place in full colour again, and the Observatory last (.design/recolour.md). */
export const colourSceneId = (zoneId: string): string => `colour_${zoneId}`;
export const RECOLOUR_SCENE_IDS: readonly string[] = [...RECOLOUR_PLACES.map((p) => p.zoneId), RECOLOUR_LAST].map(colourSceneId);

/** Every scene id: the towns' own (the lamps of Skyrend and the three after it), the opening, one per story beat, what follows a beat's battle, each league trainer met and beaten, each legendary met, each mythical come. */
export const SCENE_IDS: readonly string[] = [OPENING_SCENE_ID, LAMPS_SCENE_ID, RING_SCENE_ID, LINE_SCENE_ID, HOMEWARD_SCENE_ID, ...RECOLOUR_SCENE_IDS, ...STORY.map((b) => b.id), ...STORY.filter((b) => b.battle !== null && b.after.length > 0).map((b) => `${b.id}_after`), ...LEAGUE.flatMap((l) => [`enter_${l.id}`, `won_${l.id}`]), ...[...LEGENDARY_IDS, ...ARRIVING_MYTHICALS].map((id) => `meet_${id}`)];

export const SEEN_PREFIX = 'seen:';
export const SCENE_SEEN_PREFIX = `${SEEN_PREFIX}scene:`;

export function sceneSeenFlag(id: string): string {
  return `${SCENE_SEEN_PREFIX}${id}`;
}

export const SCENE_SEEN_FLAGS: ReadonlySet<string> = new Set(SCENE_IDS.map(sceneSeenFlag));
