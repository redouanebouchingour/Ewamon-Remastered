/**
 * Ambient creatures (data/ambientCreatures.ts): the authored layer passes its checks, every town and route has some,
 * the checks catch a bad entry, and the layer is not part of ZoneDef (so it moves no layout).
 */
import { describe, expect, it } from 'vitest';
import { AMBIENT_CREATURES, ambientFor, ambientProblems, ZONES } from '@ewa/content';
import type { AmbientCreature } from '@ewa/content';

describe('ambient creatures', () => {
  it('every authored creature passes: known species, walkable dry ground, reachable, out of the grass, clear, in its hall', () => {
    expect(ambientProblems()).toEqual([]);
  });

  it('every town and route has 2 to 8 of them, outdoors at least 2; story zones and Ewa Utopia (its creatures roam) none', () => {
    for (const z of ZONES) {
      const list = ambientFor(z.id);
      if (z.kind === 'story' || z.kind === 'wild') {
        expect(list, z.id).toEqual([]);
        continue;
      }
      expect(list.length, z.id).toBeGreaterThanOrEqual(2);
      expect(list.length, z.id).toBeLessThanOrEqual(8);
      expect(list.filter((c) => c.interior === undefined).length, z.id).toBeGreaterThanOrEqual(2);
    }
  });

  it('the checks catch an unknown species, a legendary, a speck-sized species, a spot in water or a wall, a wrong hall, a far owner and a crowded spot', () => {
    const ok = AMBIENT_CREATURES.find((c) => c.near === 'mirevale.gardener')!;
    const bad: AmbientCreature[] = [
      { ...ok, species: 'nobody' },
      { ...ok, species: 'raikitsune' },
      { ...ok, x: 0, z: 400 },
      { ...ok, interior: 'mirevale.shop' },
      { ...ok, x: ok.x + 30 },
      { ...ok, near: undefined, x: ok.x - 1.1, z: ok.z },
      { ...ok, species: 'puffinch' },
    ];
    const problems = bad.map((c) => ambientProblems([c]));
    for (const [i, p] of problems.entries()) expect(p.length, `case ${i}`).toBeGreaterThan(0);
    expect(problems[0]!.join()).toContain('species unknown');
    expect(problems[1]!.join()).toContain('legendary');
    expect(problems[3]!.join()).toContain('says mirevale.shop');
    expect(problems[5]!.join()).toContain('mirevale.gardener');
    expect(problems[6]!.join()).toContain('under 0.5 m');
  });

  it('is a layer beside ZoneDef: no zone carries it', () => {
    for (const z of ZONES) expect(Object.keys(z)).not.toContain('ambient');
  });
});
