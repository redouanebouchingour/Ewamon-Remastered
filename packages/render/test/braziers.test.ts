/** Fire in the bowls (worldfx/braziers.ts): the nearest few of the bowls somebody can see, and nothing in between turns. */
import { describe, expect, it } from 'vitest';
import { Group } from 'three/webgpu';
import { BRAZIERS, Braziers } from '../src/worldfx/braziers.js';
import { WorldParticles } from '../src/worldfx/particles.js';

describe('fire in the bowls', () => {
  it('burns over the nearest bowls of the halls that show, in the world where the hall stands', () => {
    const p = new WorldParticles(); const out: [number, number, number][] = [];
    p.emit = ((_k: unknown, x: number, y: number, z: number) => { out.push([x, y, z]); }) as typeof p.emit;
    const root = new Group(); const hall = new Group(); const shut = new Group();
    hall.position.set(100, 2, 0); hall.rotation.y = Math.PI / 2;
    hall.userData['ewaFires'] = Array.from({ length: 9 }, (_v, i) => [0, 1, i * 2]);
    shut.userData['ewaFires'] = [[100, 1, 0]]; shut.visible = false;
    root.add(hall, shut);
    const b = new Braziers(p);
    b.onZone(root);
    expect(b.count).toBe(10);
    b.update(16, { x: 100, z: 0 }, true);
    expect(out).toHaveLength(BRAZIERS.most);
    expect(out[0]!.map((v) => Math.round(v * 10) / 10)).toEqual([100, 3, 0]);
    expect(Math.max(...out.map((v) => v[0]))).toBeCloseTo(110, 5); // along the hall's own z, which lies on the world's x here
    b.update(16, { x: 100, z: 0 }, true);
    expect(out).toHaveLength(BRAZIERS.most);
    b.update(BRAZIERS.everyMs, { x: 400, z: 0 }, true);
    expect(out).toHaveLength(BRAZIERS.most);
    b.onZone(null);
    expect(b.count).toBe(0);
    p.dispose();
  });
});
