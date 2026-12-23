/** Scene ids and their seen flags (content sceneIds.ts): known flags that nothing in the game may wait for. */
import { describe, expect, it } from 'vitest';
import { DEFAULT_TABLES, FLAG_IDS, OPENING_SCENE_ID, SCENE_IDS, STORY, isKnownFlag, sceneSeenFlag, validate } from '../src/index';

describe('scene ids', () => {
  it('are the opening and every story beat, unique, and fit the 64-character flag column', () => {
    expect(SCENE_IDS).toEqual(expect.arrayContaining([OPENING_SCENE_ID, ...STORY.map((b) => b.id)]));
    expect(new Set(SCENE_IDS).size).toBe(SCENE_IDS.length);
    for (const id of SCENE_IDS) {
      expect(id).toMatch(/^[a-z0-9_]{2,40}$/);
      expect(sceneSeenFlag(id).length).toBeLessThanOrEqual(64);
    }
  });

  it('their seen flags are known (an unknown scene is not) and stay out of the story registry', () => {
    expect(sceneSeenFlag('first_witness')).toBe('seen:scene:first_witness');
    for (const id of SCENE_IDS) {
      expect(isKnownFlag(sceneSeenFlag(id))).toBe(true);
      expect(FLAG_IDS.has(sceneSeenFlag(id))).toBe(false);
    }
    expect(isKnownFlag('seen:scene:nowhere')).toBe(false);
  });

  it('validate refuses an NPC that waits for a scene to have been seen', () => {
    const flag = sceneSeenFlag('first_witness');
    const zones = DEFAULT_TABLES.zones.map((z) => (z.id !== 'mirevale' ? z : { ...z, npcs: z.npcs.map((n, i) => (i === 0 ? { ...n, when: flag } : n)) }));
    const r = validate({ skipHeightfields: true }, { ...DEFAULT_TABLES, zones });
    expect(r.errors.filter((e) => e.includes(flag))).toEqual([expect.stringContaining('nothing may wait for or set it')]);
  });
});
