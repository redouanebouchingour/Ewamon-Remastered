/**
 * Ambient creatures (data/ambientCreatures.ts): the authored layer passes its checks, every town and route has some,
 * the checks catch a bad entry, and the layer is not part of ZoneDef (so it moves no layout).
 */
import { describe, expect, it } from 'vitest';
import { AMBIENT_CREATURES, ambientFor, ambientProblems, interiorsFor, MUG_HOUSE, ZONES } from '@ewa/content';
import type { AmbientCreature } from '@ewa/content';

describe('ambient creatures', () => {
  it('every authored creature passes: known species, walkable dry ground, reachable, out of the grass, clear, in its hall', () => {
    expect(ambientProblems()).toEqual([]);
  });

  it('every town and route has 2 to 8 of them, outdoors at least 2; story zones and Ewa Utopia (its creatures roam) none', () => {
    for (const z of ZONES) {
      const list = ambientFor(z.id);
      if (z.kind === 'story' || z.kind === 'wild') {
        expect(list, z.id).toEqual([]);
        continue;
      }
      expect(list.length, z.id).toBeGreaterThanOrEqual(2);
      expect(list.length, z.id).toBeLessThanOrEqual(8);
      expect(list.filter((c) => c.interior === undefined).length, z.id).toBeGreaterThanOrEqual(2);
    }
  });

  it('the checks catch an unknown species, a legendary, a speck-sized species, a spot in water or a wall, a wrong hall, a far owner and a crowded spot', () => {
    const ok = AMBIENT_CREATURES.find((c) => c.near === 'mirevale.gardener')!;
    const bad: AmbientCreature[] = [
      { ...ok, species: 'nobody' },
      { ...ok, species: 'raikitsune' },
      { ...ok, x: 0, z: 400 },
      { ...ok, interior: 'mirevale.shop' },
      { ...ok, x: ok.x + 30 },
      { ...ok, near: undefined, x: ok.x - 1.1, z: ok.z },
      { ...ok, species: 'puffinch' },
    ];
    const problems = bad.map((c) => ambientProblems([c]));
    for (const [i, p] of problems.entries()) expect(p.length, `case ${i}`).toBeGreaterThan(0);
    expect(problems[0]!.join()).toContain('species unknown');
    expect(problems[1]!.join()).toContain('legendary');
    expect(problems[3]!.join()).toContain('says mirevale.shop');
    expect(problems[5]!.join()).toContain('mirevale.gardener');
    expect(problems[6]!.join()).toContain('under 0.5 m');
  });

  it('the twelfth mug: one Marmug asleep in the kitchen of Skyrend, its board of 1.74 by 0.61 m on free floor', () => {
    const sleepers = AMBIENT_CREATURES.filter((c) => c.asleep === true);
    expect(sleepers.map((c) => [c.species, c.interior, c.among])).toEqual([['marmug', MUG_HOUSE, 'mugs']]);
    const c = sleepers[0]!; const hall = interiorsFor('skyrend').find((p) => p.def.id === MUG_HOUSE)!;
    expect(hall.def.label).toBe('the kitchen'); expect(hall.def.npcs[0]!.id).toBe(`${MUG_HOUSE}.resident`);
    // render `taleThings.ts` MUGS: six places by two, 0.29 and 0.30 m apart; the free one, the origin, is the third of the front row
    for (const bx of [-0.73, 0.14, 1.01]) for (const bz of [-0.46, 0.15]) {
      const yaw = c.facing ?? 0; const x = c.x + Math.cos(yaw) * bx + Math.sin(yaw) * bz; const z = c.z - Math.sin(yaw) * bx + Math.cos(yaw) * bz;
      const cy = Math.cos(-hall.at.yaw); const sy = Math.sin(-hall.at.yaw); const lx = cy * (x - hall.at.x) + sy * (z - hall.at.z); const lz = -sy * (x - hall.at.x) + cy * (z - hall.at.z);
      expect(Math.abs(lx), `corner ${bx},${bz}`).toBeLessThan(hall.def.w / 2); expect(Math.abs(lz)).toBeLessThan(hall.def.d / 2);
      for (const w of hall.def.walls) expect(Math.abs(lx - w.lx) < w.hw && Math.abs(lz - w.lz) < w.hd, `corner ${bx},${bz} in ${w.style}`).toBe(false);
      expect(Math.hypot(lx - hall.def.entry.lx, lz - hall.def.entry.lz)).toBeGreaterThan(1.2);
    }
  });

  it('the twelve mugs can be counted from the door: no table, no wall and no cook stands before them', () => {
    const c = AMBIENT_CREATURES.find((q) => q.among === 'mugs')!; const hall = interiorsFor('skyrend').find((p) => p.def.id === MUG_HOUSE)!; const { def, at } = hall;
    expect([at.yaw, c.facing]).toEqual([0, 0]); const ox = c.x - at.x; const oz = c.z - at.z;
    // the lens hangs some 7.5 m behind whoever has just come in
    const ex = def.entry.lx; const ez = def.entry.lz + 7.5;
    for (let i = 0; i < 12; i++) {
      const mx = ox + ((i % 6) - 2) * 0.29; const mz = oz + (Math.floor(i / 6) - 1) * 0.3;
      for (let k = 0; k <= 0.97; k += 0.005) {
        const x = ex + (mx - ex) * k; const z = ez + (mz - ez) * k;
        for (const w of def.walls) expect(Math.abs(x - w.lx) < w.hw && Math.abs(z - w.lz) < w.hd, `mug ${i} behind the ${w.style} at ${w.lx},${w.lz}`).toBe(false);
        for (const n of def.npcs) expect(Math.hypot(x - n.lx, z - n.lz), `mug ${i} behind ${n.name}`).toBeGreaterThan(0.35);
      }
    }
  });

  it('is a layer beside ZoneDef: no zone carries it', () => {
    for (const z of ZONES) expect(Object.keys(z)).not.toContain('ambient');
  });
});
