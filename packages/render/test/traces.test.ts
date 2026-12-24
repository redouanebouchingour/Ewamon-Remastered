/**
 * Traces of other trainers (§10.7.10): a zone builds its pool of fires and flowers hidden, `set` stands them on the ground where the room says one is
 * and hides the rest; nothing of them is solid. In every biome people walk through.
 */
import { describe, expect, it } from 'vitest';
import type { Object3D } from 'three/webgpu';

describe('traces in the zone builder', () => {
  it.each(['mire_route', 'ash_route', 'tide_route', 'galvan_route', 'deepcut_route', 'hollow_route', 'siege_route', 'ascent_route'] as const)('%s: a fire and a flower where they are set, and gone again', async (id) => {
    const { buildZone } = await import('../src/zone/builder.js');
    const { mockLibrary, realSpec } = await import('./zone-helpers.js');
    const lib = await mockLibrary();
    const z = buildZone({ ...realSpec(id), traces: { fires: 2, flowers: 2 } }, { materials: lib, lighting: null, scene: null });
    const at = (name: string): Object3D => z.group.getObjectByName(`ewa:trace:${name}`)!;
    expect(['fire:0', 'fire:1', 'flower:0', 'flower:1'].some((n) => at(n).visible)).toBe(false);
    z.traces!.set([{ x: 5, z: -20 }], [{ x: -8, z: 12 }, { x: 9, z: 9 }]);
    expect([at('fire:0').visible, at('fire:1').visible, at('flower:0').visible, at('flower:1').visible]).toEqual([true, false, true, true]);
    expect(at('fire:0').position.toArray()).toEqual([5, expect.closeTo(z.collider.sample(5, -20) - 0.03, 1), -20]);
    // a stone, flowers and a light
    expect(at('flower:0').children).toHaveLength(3);
    z.traces!.set([], []);
    expect(at('fire:0').visible || at('flower:0').visible).toBe(false);
    z.dispose();
  }, 60_000);
});
