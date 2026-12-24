/** The townsfolk (data/townsfolk.ts): who they are, what they wear, what they say. */
import { describe, expect, it } from 'vitest';
import { SPECIES, TOWNSFOLK, ZONES, isOut, townsfolkFor, townsfolkProblems } from '../src/index';

describe('townsfolk', () => {
  it('has no twins of the story\'s people, no plain looks, no long lines, no em-dashes', () => {
    expect(townsfolkProblems()).toEqual([]);
  });

  it('every town has people by day, somebody with a lamp at night, and every route a traveller or two', () => {
    for (const z of ZONES) {
      const all = townsfolkFor(z.id);
      const at = (h: number): number => all.filter((t) => isOut(t.hours, h)).length;
      if (z.kind === 'town') {
        expect(at(12), z.id).toBeGreaterThanOrEqual(6);
        expect(at(3), z.id).toBeGreaterThanOrEqual(1);
        expect(at(3), z.id).toBeLessThanOrEqual(2);
        expect(all.some((t) => t.habits.includes('sweep')), z.id).toBe(true);
      } else if (z.kind === 'route') {
        expect(at(12), z.id).toBeGreaterThanOrEqual(1);
        expect(at(2), z.id).toBe(0);
      } else expect(all.length, z.id).toBe(0);
    }
  });

  it('a pet is small enough to walk at a heel', () => {
    for (const t of TOWNSFOLK) if (t.pet !== undefined) expect(SPECIES.find((s) => s.id === t.pet)?.heightM, t.id).toBeLessThanOrEqual(0.95);
  });

  it('nobody speaks of what townsfolk do not know (story bible §9.3, §9.4)', () => {
    for (const t of TOWNSFOLK) for (const l of [...t.lines, ...(t.late ?? [])]) expect(l).not.toMatch(/recollection|the Held|the Holder|destiny|chosen|evil|cult|engine|register\b/i);
  });
});
