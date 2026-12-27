/**
 * The scenes a player can watch again (SPEC §20.5.12), in the order the game tells them. A scene counts as remembered when it was
 * watched, or when what it stages has happened on this save (accounts older than the cutscenes have the story, not the films).
 */
import { ARRIVING_MYTHICALS, HOMEWARD_FLAGS, HOMEWARD_SCENE_ID, LAMPS_SCENE_ID, LINE_FLAGS, LINE_SCENE_ID, RING_FLAGS, RING_SCENE_ID, LEAGUE, LEGENDARY_IDS, LEGENDARY_STATICS, OPENING_SCENE_ID, RECOLOUR_LAST, RECOLOUR_PLACES, RECOLOUR_SCENE_IDS, ROUND_FLAGS, SCENES, STORY, badgeFlag, beatDoneFlag, colourFlag, colourSceneId, sceneSeenFlag } from '@ewa/content';
import type { SceneDef } from '@ewa/content';

export interface MemoryGroup {
  readonly title: string;
  readonly scenes: readonly SceneDef[];
  /** how many there are in all, met or not */
  readonly total: number;
}

const ACT_TITLES = ['Act I · The light is fading', 'Act II · What the Office does', 'Act III · Saving the world'] as const;

function happened(s: SceneDef, flags: ReadonlySet<string>): boolean {
  if (s.id === OPENING_SCENE_ID) return true;
  if (flags.has(sceneSeenFlag(s.id))) return true;
  if (s.id === LAMPS_SCENE_ID) return flags.has(ROUND_FLAGS.lamps);
  if (s.id === RING_SCENE_ID) return flags.has(RING_FLAGS.own);
  if (s.id === LINE_SCENE_ID) return flags.has(LINE_FLAGS.lit);
  if (s.id === HOMEWARD_SCENE_ID) return flags.has(HOMEWARD_FLAGS.walked);
  if (RECOLOUR_SCENE_IDS.includes(s.id)) return [...RECOLOUR_PLACES.map((p) => p.zoneId), RECOLOUR_LAST].some((z) => colourSceneId(z) === s.id && flags.has(colourFlag(z)));
  if (s.beatId !== undefined) return flags.has(beatDoneFlag(s.beatId));
  const l = LEAGUE.find((x) => s.id === `enter_${x.id}` || s.id === `won_${x.id}`);
  if (l !== undefined) return l.badge !== null ? flags.has(badgeFlag(l.badge)) : l.setsFlags.length > 0 && l.setsFlags.every((f) => flags.has(f));
  const leg = LEGENDARY_STATICS.find((x) => s.id === `meet_${x.species}`);
  return leg !== undefined && flags.has(leg.flag);
}

export function memoriesOf(flags: ReadonlySet<string>): readonly MemoryGroup[] {
  const pick = (title: string, all: readonly SceneDef[]): MemoryGroup => ({ title, scenes: all.filter((s) => happened(s, flags)), total: all.length });
  const byId = new Map(SCENES.map((s) => [s.id, s]));
  const some = (ids: readonly string[]): SceneDef[] => ids.flatMap((id) => byId.get(id) ?? []);
  const act = (n: number): SceneDef[] => STORY.filter((b) => b.act === n).flatMap((b) => some([b.id, `${b.id}_after`]));
  return [
    pick('The beginning', some([OPENING_SCENE_ID])),
    ...ACT_TITLES.map((t, i) => pick(t, act(i + 1))),
    pick('Along the way', some([RING_SCENE_ID, LINE_SCENE_ID, HOMEWARD_SCENE_ID, LAMPS_SCENE_ID])),
    pick('The league', LEAGUE.flatMap((l) => some([`enter_${l.id}`, `won_${l.id}`]))),
    pick('Bringing the colour back', some(RECOLOUR_SCENE_IDS)),
    pick('Legends', some([...LEGENDARY_IDS, ...ARRIVING_MYTHICALS].map((id) => `meet_${id}`))),
  ];
}
