/**
 * The seated crowd (stage/crowd.ts, stage/hallCrowd.ts), node / no GPU: the mood's clock and cheers, the figures, banners that sit with their holders, and the
 * benches of the gym halls filled for a battle and empty after it.
 */
import { describe, expect, it } from 'vitest';
import { Group, Vector3 } from 'three/webgpu';
import { CROWD, CrowdMesh, CrowdMood, createCrowdMaterial, crowdFigure, crowdFlag, hexLinear, writeFlags, writePeople } from '../src/stage/crowd.js';
import { HallCrowd, hallPalette } from '../src/stage/hallCrowd.js';
import { STADIUM_CROWD } from '../src/stage/arenaBackdrop.js';
import { mulberry32 } from '../src/stage/vfx.js';
import { TYPE_COLORS } from '../src/sprites/typeColors.js';

const green = (hex: string): boolean => { const [r, g, b] = hexLinear(hex); return g > r * 1.1 && g > b * 1.1; };

describe('the crowd', () => {
  it('cheers: a greater one takes over, a smaller one never cuts it short, it dies down; the clock wraps with the cheer in it', () => {
    const m = new CrowdMood();
    m.advance(10);
    expect(m.level).toBe(0);
    m.cheer(1);
    expect(m.level).toBe(1);
    const at = m.at.value;
    m.advance(0.5); m.cheer(0.4);
    expect(m.at.value).toBe(at); expect(m.power.value).toBe(1);
    m.advance(CROWD.spreadS + CROWD.holdS[1] + CROWD.sitS);
    expect(m.level).toBe(0);
    m.cheer(0.4);
    expect(m.power.value).toBe(0.4);
    m.advance(3595 - m.time.value); m.cheer(1); m.advance(6);
    expect(m.time.value).toBeLessThan(3600);
    expect(m.time.value - m.at.value).toBeCloseTo(6, 6);
    m.advance(Number.NaN); m.cheer(Number.NaN);
    expect(Number.isFinite(m.time.value)).toBe(true);
  });

  it('the figures: indexed, finite, unit normals, inside a seated person; the far one costs a third at most', () => {
    const near = crowdFigure(true); const far = crowdFigure(false);
    for (const g of [near, far, crowdFlag()]) {
      const p = g.getAttribute('position'); const n = g.getAttribute('normal'); const v = new Vector3();
      for (let i = 0; i < p.count; i++) {
        expect(v.fromBufferAttribute(n, i).length()).toBeCloseTo(1, 5);
        v.fromBufferAttribute(p, i);
        expect(Math.abs(v.x)).toBeLessThan(0.9); expect(v.y).toBeGreaterThanOrEqual(0); expect(v.y).toBeLessThan(CROWD.reachM);
      }
      for (const i of g.index!.array) expect(i).toBeLessThan(p.count);
    }
    near.computeBoundingBox();
    expect(near.boundingBox!.max.y * 1.08 + 0.05).toBeLessThan(CROWD.seatedM);      // the biggest build, a hat on
    expect(far.getAttribute('position').count).toBeLessThan(near.getAttribute('position').count * 0.34);
    expect(far.getAttribute('position').count).toBeLessThan(60);
    expect(near.index!.count / 3).toBeLessThan(260);
  });

  it('a banner has its holder\'s seat and seed; nobody wears green in the stadium or in any hall', () => {
    const mat = createCrowdMaterial(1);
    const people = new CrowdMesh(crowdFigure(false), mat, 400); const flags = new CrowdMesh(crowdFlag(), mat, 100);
    const seats: number[] = []; for (let i = 0; i < 400; i++) seats.push(i % 20, 0, Math.floor(i / 20), i * 0.1);
    const holders = writePeople(people, seats, STADIUM_CROWD, mulberry32(3), () => 1);
    writeFlags(flags, holders);
    expect(people.people).toBe(400);
    expect(flags.people).toBe(holders.length);
    expect(flags.people).toBeGreaterThan(10);
    const ps = people.geometry.getAttribute('ewaSeat').array; const ph = people.geometry.getAttribute('ewaShirt').array; const pk = people.geometry.getAttribute('ewaSkin').array;
    const fs = flags.geometry.getAttribute('ewaSeat').array; const fh = flags.geometry.getAttribute('ewaShirt').array;
    for (let i = 0; i < flags.people; i++) {
      let j = 0; while (j < 400 && !(ps[j * 4] === fs[i * 4] && ps[j * 4 + 2] === fs[i * 4 + 2])) j++;
      expect(ph[j * 4 + 3]).toBe(fh[i * 4 + 3]);
      expect(pk[j * 4 + 3]).toBeGreaterThanOrEqual(1.5);
    }
    for (const p of [STADIUM_CROWD, hallPalette(null), ...Object.values(TYPE_COLORS).map(hallPalette)]) for (const c of [...p.shirts.map((s) => s[0]), ...p.flags]) expect(green(c), c).toBe(false);
  });

  it('a hall\'s benches fill for a battle near them and empty after; a hidden hall stays empty', () => {
    const parent = new Group(); const zone = new Group(); const hall = new Group();
    hall.position.set(100, 2, 50); hall.rotation.y = 0.7; zone.add(hall);
    hall.userData['ewaStands'] = [[-9.2, 0.1, -9.5, Math.PI / 2], [9.2, 0.1, -9.5, -Math.PI / 2]];
    const c = new HallCrowd(parent);
    const ring = new Vector3(0, 0, -9.5).applyMatrix4((hall.updateWorldMatrix(true, false), hall.matrixWorld));
    c.fill(zone, ring.x, ring.z, '#d9542e');
    expect(c.count).toBeGreaterThan(30);
    const a = (parent.children[0] as CrowdMesh).geometry.getAttribute('ewaSeat').array;
    for (let i = 0; i < c.count; i++) {
      const dx = ring.x - a[i * 4]!; const dz = ring.z - a[i * 4 + 2]!;
      expect(Math.hypot(dx, dz)).toBeLessThan(11.5); expect(Math.hypot(dx, dz)).toBeGreaterThan(8);
      // they face the ring (their +z, `atan2(dx, dz)`)
      expect(Math.sin(a[i * 4 + 3]!) * dx + Math.cos(a[i * 4 + 3]!) * dz).toBeGreaterThan(7);
    }
    c.fill(null, 0, 0, null); expect(c.count).toBe(0);
    hall.visible = false; c.fill(zone, ring.x, ring.z, null); expect(c.count).toBe(0);
    c.dispose();
    expect(parent.children).toHaveLength(0);
  });
});
