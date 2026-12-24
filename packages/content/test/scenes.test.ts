import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LEAGUE, OPENING_EXIT, SCENES, SCENE_IDS, SPECIES, STARTER_SPOTS, STORY, getHeightfield, isWalkable, openingEnd, sceneForBeat, staticSpot, statics, staticsFor, zone, ZONES } from '../src/index';
import { sceneErrors } from '../src/scenes/check';
import type { SceneCheckContext } from '../src/scenes/check';
import type { OpeningStarter } from '../src/index';
import type { SceneDef } from '../src/scenes/types';

const people = JSON.parse(readFileSync(new URL('../../client/public/people/people.json', import.meta.url), 'utf8')) as { looks?: Record<string, unknown>; models: Record<string, unknown> };
const audio = JSON.parse(readFileSync(new URL('../../client/public/audio/manifest.json', import.meta.url), 'utf8')) as { sfx: Record<string, unknown>; themes: Record<string, unknown> };
const sets = JSON.parse(readFileSync(new URL('../../client/public/scene-models/index.json', import.meta.url), 'utf8')) as { models: Record<string, { parts: string[] }> };
const ctx: SceneCheckContext = {
  props: new Map(Object.entries(sets.models).map(([id, m]) => [id, new Set(m.parts)])),
  sounds: new Set(Object.keys(audio.sfx)),
  themes: new Set(Object.keys(audio.themes)),
  beats: STORY,
  species: new Set(SPECIES.map((s) => s.id)),
  looks: new Set([...Object.keys(people.looks ?? {}), ...Object.keys(people.models)]),
  leagueIds: new Set(LEAGUE.map((l) => l.id)),
  npcs: (z) => new Set(zone(z).npcs.map((n) => n.id)),
  everyNpc: new Set(ZONES.flatMap((z) => z.npcs.map((n) => n.id))),
};

describe('scenes', () => {
  it('every scene passes the gate', () => {
    expect(sceneErrors(SCENES, ctx)).toEqual([]);
  });

  it('the opening goes on for whichever partner is taken', () => {
    for (const p of Object.keys(STARTER_SPOTS) as OpeningStarter[]) expect(sceneErrors([openingEnd(p)], ctx)).toEqual([]);
  });

  it('the opening ends on walkable ground, where its last shot stands', () => {
    const h = getHeightfield(OPENING_EXIT.zoneId);
    const at = Math.round((OPENING_EXIT.z - h.originZ) / h.step) * h.res + Math.round((OPENING_EXIT.x - h.originX) / h.step);
    expect(h.walkable[at]).toBe(1);
    const wynn = zone('mirevale').npcs.find((n) => n.id === 'mirevale.wynn')!;
    expect(Math.hypot(OPENING_EXIT.x - wynn.x, OPENING_EXIT.z - wynn.z)).toBeCloseTo(3.6, 1);
  });

  it('the server knows every scene by its id (it stores what was seen)', () => {
    expect(SCENES.map((s) => s.id).filter((id) => !SCENE_IDS.includes(id))).toEqual([]);
  });

  it('a beat has at most one scene before and one after it', () => {
    const keys = SCENES.filter((s) => s.beatId !== undefined).map((s) => `${s.beatId!}:${s.phase ?? 'before'}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(sceneForBeat('first_witness')?.id).toBe('first_witness');
  });

  it('the gate catches what would break on stage', () => {
    const good = SCENES.find((s) => s.id === 'first_witness')!;
    const p = good.parts[0]!;
    const broken = (o: Partial<SceneDef>): string => sceneErrors([{ ...good, ...o }], ctx).join('\n');
    expect(broken({ recap: '' })).toContain('recap');
    expect(broken({ beatId: 'nope' })).toContain('no beat nope');
    expect(broken({ parts: [{ ...p, shots: p.shots.slice(1) }] })).toContain('it speaks lines');
    expect(broken({ parts: [{ ...p, cast: [] }] })).toContain('who is not in the cast');
    expect(broken({ parts: [{ ...p, shots: [{ ...p.shots[0]!, do: [{ a: 'clip', who: 'wynn', clip: 'moonwalk' }] }, ...p.shots.slice(1)] }] })).toContain('no clip moonwalk');
    expect(broken({ parts: [{ ...p, shots: [{ ...p.shots[0]!, do: [{ a: 'release', line: 5 }] }, ...p.shots.slice(1)] }] })).toContain('waits for line 6');
  });
});

describe('where a legendary stands', () => {
  it('is walkable ground, near the spot it was given', () => {
    for (const s of statics()) {
      const at = staticSpot(staticsFor(s.zoneId).find((q) => q.species === s.species)!);
      expect(isWalkable(getHeightfield(s.zoneId), at.x, at.z), s.species).toBe(true);
      if (s.interior === undefined) expect(Math.hypot(at.x - s.x, at.z - s.z), s.species).toBeLessThanOrEqual(8);
    }
  });
});
