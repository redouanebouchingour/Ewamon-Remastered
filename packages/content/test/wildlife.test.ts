import { describe, expect, it } from 'vitest';
import { ENCOUNTER_TABLES, SIGHTS, WILDLIFE, foodChain, isKnownFlag, sightPossible, sightSeenFlag, wildlifeFor, wildlifeOut, wildlifeProblems, ZONES } from '../src/index';

describe('wildlife (data/wildlife.ts)', () => {
  it('is only what the grass holds, hunted by who hunts it', () => {
    expect(wildlifeProblems()).toEqual([]);
  });

  it('lives on all eight routes and nowhere else', () => {
    const zones = Object.keys(WILDLIFE);
    expect(zones).toHaveLength(8);
    for (const z of zones) expect(ZONES.find((q) => q.id === z)?.kind).toBe('route');
  });

  it('leaves no route empty at any hour: a herd or a flock is out, and at least four groups', () => {
    for (const z of Object.keys(WILDLIFE)) for (let h = 0; h < 24; h++) {
      const out = wildlifeFor(z).filter((r) => wildlifeOut(z, r.species, h));
      expect(out.length, `${z} at ${h}`).toBeGreaterThanOrEqual(4);
      expect(out.some((r) => r.kind === 'herd' || r.kind === 'flock'), `${z} at ${h}`).toBe(true);
    }
  });

  it('keeps the hours of the encounter table', () => {
    expect(wildlifeOut('ash_route', 'corvlet', 12)).toBe(false);
    expect(wildlifeOut('ash_route', 'corvlet', 22)).toBe(true);
    expect(wildlifeOut('ash_route', 'flampling', 22)).toBe(false);
    expect(wildlifeOut('ash_route', 'embrock', 3)).toBe(true);
    expect(wildlifeOut('ash_route', 'mufflo', 12)).toBe(false);
  });

  it('gives every hunter a link of the food chain', () => {
    for (const [z, rows] of Object.entries(WILDLIFE)) for (const r of rows!) {
      if (r.kind !== 'hunter') continue;
      expect(foodChain(z as never).some((l) => l.predator === r.species && l.prey === r.prey), `${z} ${r.species}`).toBe(true);
    }
  });
});

describe('sights', () => {
  const none = new Set<string>();
  it('happen when and where they say', () => {
    const by = new Map(SIGHTS.map((s) => [s.id, s]));
    expect(sightPossible(by.get('crossing')!, 'mire_route', 6.5, 'none', none)).toBe(true);
    expect(sightPossible(by.get('crossing')!, 'mire_route', 12, 'none', none)).toBe(false);
    expect(sightPossible(by.get('crossing')!, 'mirevale', 6.5, 'none', none)).toBe(false);
    expect(sightPossible(by.get('raindance')!, 'tide_route', 12, 'none', none)).toBe(false);
    expect(sightPossible(by.get('raindance')!, 'tide_route', 12, 'rain', none)).toBe(true);
    expect(sightPossible(by.get('procession')!, 'hollow_route', 23, 'none', none)).toBe(true);
    expect(sightPossible(by.get('procession')!, 'hollow_route', 2, 'none', none)).toBe(true);
    expect(sightPossible(by.get('procession')!, 'hollow_route', 12, 'none', none)).toBe(false);
    expect(sightPossible(by.get('serpent')!, 'ascent_route', 12, 'none', none)).toBe(false);
    expect(sightPossible(by.get('serpent')!, 'ascent_route', 12, 'none', new Set(['champion:zeon:beaten']))).toBe(true);
  });

  it('are out at the hours their creatures are', () => {
    for (const s of SIGHTS) for (const [z, c] of Object.entries(s.cast)) {
      if (s.id === 'serpent') continue;
      const [a, b] = s.hours; const mid = a <= b ? (a + b) / 2 : ((a + b + 24) / 2) % 24;
      if (s.weather !== undefined) continue;
      expect(wildlifeOut(z, c!.species, mid), `${s.id} ${z} ${c!.species} at ${mid}`).toBe(true);
    }
    expect(ENCOUNTER_TABLES.length).toBeGreaterThan(8);
  });

  it('are remembered by one known flag each, and written without a long dash', () => {
    for (const s of SIGHTS) {
      expect(isKnownFlag(sightSeenFlag(s.id))).toBe(true);
      expect(sightSeenFlag(s.id).length).toBeLessThanOrEqual(64);
      expect(`${s.name}${s.note}${s.hint}`).not.toMatch(/\u2014/);
    }
    expect(isKnownFlag('seen:sight:nothing')).toBe(false);
  });
});
