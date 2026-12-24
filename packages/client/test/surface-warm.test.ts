import { describe, expect, it } from 'vitest';
import { getZoneSurface } from '@ewa/content';
import { surfacesOf, warmSurfaces } from '../src/scene/surfaceWarm';

describe('the ground of the zones around', () => {
  it('is laid out in slices, and is then there at once', async () => {
    const ids = surfacesOf('mire_route');
    expect(ids).toContain('mirevale');
    let waits = 0; let clock = 0;
    const done = await warmSurfaces(['mire_route'], () => false, () => { waits++; return Promise.resolve(); }, () => (clock += 0.5));
    expect(done).toBe(true);
    expect(waits).toBeGreaterThan(5);
    const s = getZoneSurface('mire_route');
    expect(s.heightfield.digest).toBe('f13cd8db');
    // a second round finds it finished
    waits = 0;
    await warmSurfaces(['mire_route'], () => false, () => { waits++; return Promise.resolve(); }, () => (clock += 0.5));
    expect(waits).toBe(0);
  });

  it('stops when the player turns away', async () => {
    let n = 0; let clock = 0;
    expect(await warmSurfaces(['ascent_route', 'skyrend'], () => ++n >= 3, () => Promise.resolve(), () => (clock += 0.5))).toBe(false);
    expect(n).toBe(3);
  });
});
