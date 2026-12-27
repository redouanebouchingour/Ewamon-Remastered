/** Every cutscene (SPEC §3.23). */
import { ACT1_AFTER, ACT1_SCENES } from './act1';
import { ACT2_AFTER, ACT2_SCENES } from './act2';
import { ACT3_AFTER, ACT3_SCENES } from './act3';
import { LEAGUE_SCENES } from './league';
import { OPENING } from './opening';
import { RECOLOUR_SCENES } from './recolour';
import { REVEAL_SCENES } from './reveals';
import { CINDERHOLD_SCENES } from './cinderhold';
import { SKYREND_SCENES } from './skyrend';
import { STORMROOK_SCENES } from './stormrook';
import { VESPERVEIL_SCENES } from './vesperveil';
import type { SceneDef } from './types';

export const SCENES: readonly SceneDef[] = [OPENING, ...ACT1_SCENES, ...ACT1_AFTER, ...ACT2_SCENES, ...ACT2_AFTER, ...ACT3_SCENES, ...ACT3_AFTER, ...LEAGUE_SCENES, ...REVEAL_SCENES, ...CINDERHOLD_SCENES, ...STORMROOK_SCENES, ...VESPERVEIL_SCENES, ...SKYREND_SCENES, ...RECOLOUR_SCENES];

const byId = new Map(SCENES.map((s) => [s.id, s]));
export const sceneDef = (id: string): SceneDef | null => byId.get(id) ?? null;
/** The scene that stages a story beat before its battle (or instead of its dialogue), or after it. */
export function sceneForBeat(beatId: string, phase: 'before' | 'after' = 'before'): SceneDef | null {
  return SCENES.find((s) => s.beatId === beatId && (s.phase ?? 'before') === phase) ?? null;
}
