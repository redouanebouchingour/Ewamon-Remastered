/**
 * Zone surfaces in slices (heightfield.ts `zoneSurfaceSteps`): the client builds a zone between frames with the very
 * build the server runs at once, so both must be the same bytes and share one memo.
 */
import { describe, expect, it } from 'vitest';
import type { ZoneId, ZoneSurface } from '../src/index';
import { ZONES, buildZoneSurface, dreamZoneId, getZoneSurface, zoneSurfaceSteps } from '../src/index';

const zoneOf = (id: ZoneId) => ZONES.find((z) => z.id === id)!;

/** Runs a sliced build to its end, counting the slices. */
function run(steps: Generator<void, ZoneSurface>): { readonly surface: ZoneSurface; readonly slices: number } {
  for (let slices = 1; ; slices++) {
    const r = steps.next();
    if (r.done === true) return { surface: r.value, slices };
  }
}

function expectSame(a: ZoneSurface, b: ZoneSurface): void {
  const { heightfield: ha, ...restA } = a;
  const { heightfield: hb, ...restB } = b;
  expect(ha.digest).toBe(hb.digest);
  for (const key of ['heights', 'walkable', 'water'] as const) {
    expect(Buffer.from(ha[key].buffer).equals(Buffer.from(hb[key].buffer)), key).toBe(true);
  }
  expect({ ...ha, heights: null, walkable: null, water: null }).toEqual({ ...hb, heights: null, walkable: null, water: null });
  expect(restA).toEqual(restB);
}

describe('zoneSurfaceSteps', () => {
  // each zone is asked for once in this file before its case, so the sliced build is the one that fills the memo
  for (const id of ['cinderhold', 'ash_route', 'ewa_utopia'] as const) {
    it(`${id}: the sliced build is the direct one, and lands in the memo of getZoneSurface`, () => {
      const { surface, slices } = run(zoneSurfaceSteps(id));
      expect(slices).toBeGreaterThan(100);
      expect(getZoneSurface(id)).toBe(surface);
      expectSame(surface, buildZoneSurface(zoneOf(id)));
      // a zone that is there already takes no slices at all
      expect(zoneSurfaceSteps(id).next()).toEqual({ done: true, value: surface });
    });
  }

  it('a synchronous call in the middle gets the whole surface, and the sliced build ends with the same one', () => {
    const steps = zoneSurfaceSteps('saltmourn');
    for (let i = 0; i < 60; i++) expect(steps.next().done).toBe(false);
    const direct = getZoneSurface('saltmourn');
    expect(run(steps)).toEqual({ surface: direct, slices: 1 });
    expect(getZoneSurface('saltmourn')).toBe(direct);
    expectSame(direct, buildZoneSurface(zoneOf('saltmourn')));
  });

  it('two sliced builds of one zone, turn by turn, end with one surface', () => {
    const a = zoneSurfaceSteps('hollow_route');
    const b = zoneSurfaceSteps('hollow_route');
    let ra = a.next();
    let rb = b.next();
    while (ra.done !== true || rb.done !== true) {
      if (ra.done !== true) ra = a.next();
      if (rb.done !== true) rb = b.next();
    }
    expect(ra.value).toBe(rb.value);
    expect(getZoneSurface('hollow_route')).toBe(ra.value);
  });

  it('a dropped build leaves nothing behind', () => {
    const steps = zoneSurfaceSteps('stormrook');
    for (let i = 0; i < 40; i++) steps.next();
    steps.return(undefined as never);
    expectSame(getZoneSurface('stormrook'), buildZoneSurface(zoneOf('stormrook')));
  });

  it('a Dreamrift floor resolves to its generator surface, an unknown id throws', () => {
    const id = dreamZoneId('2026-12-24', 0);
    expect(run(zoneSurfaceSteps(id)).surface).toBe(getZoneSurface(id));
    expect(() => run(zoneSurfaceSteps('nowhere' as ZoneId))).toThrow(RangeError);
  });
});
