/** `personLook` (data/people.ts): who wears which version of a look: stable, story faces fixed, nobody meets their double. */
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BODIES, FACES, LEAGUE, LOOKS, LOOK_VERSIONS, ZONES, interiorNpcs, interiorTrainers, personLook } from '../src/index';

const PEOPLE = new URL('../../client/public/people/people.json', import.meta.url);

interface Person { readonly look: string; readonly name: string }
const inZone = (id: (typeof ZONES)[number]['id']): Person[] => {
  const z = ZONES.find((x) => x.id === id)!;
  return [...z.npcs, ...z.trainers];
};
const everybody = (): Person[] => [...ZONES.flatMap((z) => [...inZone(z.id), ...interiorNpcs(z.id), ...interiorTrainers(z.id)]), ...LEAGUE];

describe('the versions of a look', () => {
  it('a name always gets the same version; a palette and an unknown look pass through', () => {
    expect(personLook('cowboy_male', 'Hiker Born')).toBe(personLook('cowboy_male', 'Hiker Born'));
    expect(personLook('cowboy_male', 'Hiker Born')).toMatch(/^cowboy_male:v[1-3]$/);
    expect(personLook('cowboy_male:tide', 'Hiker Born')).toBe('cowboy_male:tide');
    expect(personLook('no_such_look', 'x')).toBe('no_such_look');
  });

  it('every look of the game has versions, and every version in use is one of them', () => {
    for (const l of LOOKS) expect(LOOK_VERSIONS[l], l).toBeGreaterThan(0);
    for (const p of everybody()) expect(Number(/:v(\d+)$/.exec(personLook(p.look, p.name))?.[1] ?? 0), p.name).toBeLessThanOrEqual(LOOK_VERSIONS[p.look]!);
  });

  it('every face the story fixes belongs to somebody in the game', () => {
    const names = new Set(everybody().map((p) => p.name));
    for (const n of Object.keys(FACES)) if (!n.startsWith('Flame Guardian') && !n.startsWith('Assessor Bram')) expect(names.has(n), n).toBe(true);
  });

  it('outdoors, nobody stands in the same place as their double', () => {
    const doubles: string[] = [];
    for (const z of ZONES) {
      const seen = new Map<string, string>();
      for (const p of inZone(z.id)) {
        const l = personLook(p.look, p.name); const other = seen.get(l);
        if (other !== undefined && other !== p.name) doubles.push(`${z.id}: ${other} / ${p.name} (${l})`);
        seen.set(l, p.name);
      }
    }
    expect(doubles).toEqual([]);
  });

  it('people.json has a person for every look, palette and version', () => {
    expect(existsSync(PEOPLE)).toBe(true);
    const { looks } = JSON.parse(readFileSync(PEOPLE, 'utf8')) as { looks: Record<string, string> };
    const want = [...LOOKS, ...BODIES.filter((b) => b.palette !== null).map((b) => `${b.look}:${b.palette}`), ...Object.entries(LOOK_VERSIONS).flatMap(([l, n]) => Array.from({ length: n }, (_, i) => `${l}:v${i + 1}`))];
    expect(want.filter((l) => looks[l] === undefined)).toEqual([]);
  });
});
