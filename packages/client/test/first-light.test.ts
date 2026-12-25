/** A new trainer's first daylight (state/firstLight.ts): day until the first catch, then the evening falls once, and nobody else's clock is touched. */
import { beforeEach, describe, expect, it } from 'vitest';
import { DUSK_MS, LIGHT_NOON, LIGHT_TILL, __resetFirstLight, dropLight, dusk, seenTime } from '../src/state/firstLight';
import { useSessionStore } from '../src/state/session';
import { creature, meFixture } from './fixtures';

const MIN = 60_000;
const NIGHT = 21 / 24;
const enter = (over: Parameters<typeof meFixture>[0] = {}): void => useSessionStore.getState().hydrateFromMe(meFixture({ party: [creature('glimfin')], ...over }));
const caught = { party: [creature('glimfin'), creature('mossling')] };

describe('the first daylight', () => {
  beforeEach(() => {
    __resetFirstLight();
    useSessionStore.getState().clearSession();
    enter();
  });

  it('a new trainer at night sees noon, slowly getting later, never evening', () => {
    expect(seenTime(NIGHT, 0)).toBe(LIGHT_NOON);
    const later = seenTime(NIGHT, 10 * MIN);
    expect(later).toBeGreaterThan(LIGHT_NOON);
    expect(later).toBeLessThan(LIGHT_NOON + 0.06);
    expect(seenTime(NIGHT, 600 * MIN)).toBe(LIGHT_TILL);
    // the world's morning does not turn the held clock back
    expect(seenTime(9 / 24, 11 * MIN)).toBeGreaterThan(later);
  });

  it('by day it is the world\'s own time, and at dusk it stays where it was', () => {
    expect(seenTime(0.5, 0)).toBe(0.5);
    expect(seenTime(0.7, 0)).toBe(0.7);
    expect(seenTime(0.72, 0)).toBe(0.7);
  });

  it('after the first catch the evening falls from the held hour, once', () => {
    seenTime(NIGHT, 0);
    expect(dusk(NIGHT, 0)).toBeNull();
    enter(caught);
    expect(seenTime(NIGHT, 0)).toBe(LIGHT_NOON);
    expect(dusk(NIGHT, 0)).toBe(LIGHT_NOON);
    expect(dusk(NIGHT, 0)).toBeNull();
    // the clock goes with the sun
    expect(seenTime(NIGHT, 0)).toBeCloseTo(LIGHT_NOON);
    expect(seenTime(NIGHT, DUSK_MS / 2)).toBeCloseTo((LIGHT_NOON + NIGHT) / 2);
    expect(seenTime(NIGHT, DUSK_MS)).toBe(NIGHT);
  });

  it('a world whose morning is nearly a whole day on waits for the next road', () => {
    seenTime(NIGHT, 0);
    enter(caught);
    expect(dusk(9 / 24, 0)).toBeNull();
    expect(seenTime(9 / 24, 0)).toBe(LIGHT_NOON);
    dropLight();
    expect(seenTime(9 / 24, 0)).toBe(9 / 24);
  });

  it('nobody who has caught one or holds a badge', () => {
    enter(caught);
    expect(seenTime(NIGHT, 0)).toBe(NIGHT);
    enter({ badges: ['bloom'] });
    expect(seenTime(NIGHT, 0)).toBe(NIGHT);
  });
});
