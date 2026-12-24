/** How a town is first seen (data/arrivalViews.ts): every view stands at a real arrival, with a clear line to the trainer. */
import { describe, expect, it } from 'vitest';
import { ARRIVAL_VIEWS, ARRIVAL_VIEW_M, OPENING_EXIT, ZONES, arrivalPoint, arrivalViewYaw, getZoneSurface } from '../src/index';

/** The adventure camera's middle distance (render `ADVENTURE_DISTANCE`, −15°): this far behind the trainer over the ground. */
const BEHIND_M = 9.5 * Math.cos((15 * Math.PI) / 180);
/** Its frame is this wide to either side (16:10), and a tall thing nearer than this (m) in it fills a good part of the picture. */
const HALF_FRAME = (33 * Math.PI) / 180;
const NEAR_M = 6.5;
/** Props as high as a trainer. */
const TALL = new Set(['stall', 'well', 'cart', 'sign']);

const towns = ZONES.filter((z) => z.kind === 'town').map((z) => z.id);

describe('arrival views', () => {
  it('every town has one at its arrival point; Mirevale also where the opening lets go', () => {
    for (const id of towns) {
      const a = arrivalPoint(id);
      expect(arrivalViewYaw(id, a.x, a.z), id).not.toBeNull();
    }
    expect(arrivalViewYaw(OPENING_EXIT.zoneId, OPENING_EXIT.x, OPENING_EXIT.z)).not.toBeNull();
    for (const [id, views] of Object.entries(ARRIVAL_VIEWS)) {
      const a = arrivalPoint(id as keyof typeof ARRIVAL_VIEWS);
      for (const v of views) {
        const spots = [a, ...(id === OPENING_EXIT.zoneId ? [OPENING_EXIT] : [])];
        expect(Math.min(...spots.map((s) => Math.hypot(s.x - v.x, s.z - v.z))), `${id}: a view nobody arrives at`).toBeLessThan(0.01);
      }
    }
  });

  it('anywhere else the camera keeps its own diagonal', () => {
    const a = arrivalPoint('skyrend');
    expect(arrivalViewYaw('skyrend', a.x + ARRIVAL_VIEW_M + 0.1, a.z)).toBeNull();
    expect(arrivalViewYaw('mire_route', -92, 0)).toBeNull();
  });

  /** The nearest tall prop in the first picture (m from the lens). */
  function nearest(id: keyof typeof ARRIVAL_VIEWS, x: number, z: number, yawDeg: number): number {
    const sx = Math.sin((yawDeg * Math.PI) / 180); const cz = Math.cos((yawDeg * Math.PI) / 180);
    let near = Infinity;
    for (const p of getZoneSurface(id).plan.props) {
      if (!TALL.has(p.kind)) continue;
      const dx = p.x - (x + sx * BEHIND_M); const dz = p.z - (z + cz * BEHIND_M);
      const ahead = -(dx * sx + dz * cz); const side = Math.abs(dx * cz - dz * sx);
      if (ahead > 0 && Math.atan2(side, ahead) < HALF_FRAME) near = Math.min(near, Math.hypot(dx, dz));
    }
    return near;
  }

  it('the camera\'s own diagonal had Mirevale\'s stall right before the lens', () => {
    expect(nearest('mirevale', 0, 6, -35)).toBeLessThan(NEAR_M);
  });

  it.each(Object.entries(ARRIVAL_VIEWS))('%s: nothing tall before the lens, no wall between it and the trainer', (id, views) => {
    const plan = getZoneSurface(id as keyof typeof ARRIVAL_VIEWS).plan;
    for (const v of views) {
      expect(nearest(id as keyof typeof ARRIVAL_VIEWS, v.x, v.z, v.yawDeg), `${id} ${v.yawDeg}`).toBeGreaterThan(NEAR_M);
      const sx = Math.sin((v.yawDeg * Math.PI) / 180); const cz = Math.cos((v.yawDeg * Math.PI) / 180);
      for (let d = 1.5; d <= BEHIND_M; d += 0.25) {
        const x = v.x + sx * d; const z = v.z + cz * d;
        for (const b of plan.buildings) {
          const c = Math.cos(b.yaw); const s = Math.sin(b.yaw); const dx = x - b.x; const dz = z - b.z;
          const inside = Math.abs(c * dx - s * dz) < b.w / 2 + 0.6 && Math.abs(s * dx + c * dz) < b.d / 2 + 0.6;
          expect(inside, `${id} ${v.yawDeg}: ${b.id} ${d} m behind`).toBe(false);
        }
      }
    }
  });
});
