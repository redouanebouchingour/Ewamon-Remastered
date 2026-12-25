/**
 * The people on a hall's benches while a battle is fought there (IMPLEMENTATION-NOTES "The crowd"). The halls' `spectators` props (gyms:
 * three benches either side of the leader's ring) stood empty. The interior generator notes where each stands on its hall group
 * (`userData.ewaStands`); `fill` seats people on those near the ring, in the arena's own colour, and empties them after. One draw
 * and one for the banners, made once and compiled with the arena; nothing outside a battle.
 */
import { Vector3 } from 'three/webgpu';
import type { Object3D } from 'three/webgpu';
import { CROWD, CrowdMesh, createCrowdMaterial, crowdFigure, crowdFlag, hexLinear, writeFlags, writePeople, type CrowdPalette } from './crowd.js';
import { mulberry32 } from './vfx.js';

const BENCH = Object.freeze({
  /** A stand (zone/generators/interiors.ts `spectators`): rows, their depth and rise (m), the seat's height, how far to either side people sit. */
  rows: 3, stepZ: 0.55, stepY: 0.42, seatY: 0.46, half: 1.95, pitch: 0.56, taken: 0.88,
  /** Stands this near the ring's centre (m) are filled. */
  nearM: 14, capacity: 160,
  /** Colour gain of the matte material in a hall's light (`createCrowdMaterial`). */
  gain: 1.35,
});

/** The bench tones round one arena colour: that colour, dulled, and the neutrals everybody wears. A green arena sits in ochre and moss-free browns. */
export function hallPalette(accent: string | null): CrowdPalette {
  const [r, g, b] = accent === null ? [0.3, 0.3, 0.32] : hexLinear(accent);
  // never green: a colour whose green leads gives way to ochre
  const own = g > r * 1.05 && g > b * 1.05 ? hexLinear('#a8803a') : [r, g, b] as const;
  const mean = (own[0] + own[1] + own[2]) / 3;
  const tone = (keep: number, light: number): string => `#${own.map((c) => { const v = Math.min(1, Math.max(0, (mean + (c - mean) * keep) * light)); const s = v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055; return Math.round(s * 255).toString(16).padStart(2, '0'); }).join('')}`;
  return {
    shirts: [['#3a3b42', 14], ['#575962', 10], ['#ddd8cc', 12], ['#b8b2a5', 8], ['#6a4c38', 7], [tone(0.55, 0.5), 10], [tone(0.4, 0.9), 6]],
    flags: [tone(0.8, 0.75), tone(0.6, 0.5)],
  };
}

export class HallCrowd {
  private readonly people: CrowdMesh;
  private readonly flags: CrowdMesh;
  private readonly figure = crowdFigure(true);
  private readonly flag = crowdFlag();
  private readonly material = createCrowdMaterial(BENCH.gain);

  constructor(parent: Object3D) {
    this.people = new CrowdMesh(this.figure, this.material, BENCH.capacity);
    this.flags = new CrowdMesh(this.flag, this.material, 16);
    this.people.name = 'ewa:arena-benches:crowd'; this.flags.name = 'ewa:arena-benches:flags';
    this.people.visible = this.flags.visible = false;
    parent.add(this.people, this.flags);
  }

  /** The draws, for the background compile. */
  get objects(): readonly Object3D[] { return [this.people, this.flags]; }
  /** People seated now. */
  get count(): number { return this.people.visible ? this.people.people : 0; }

  /** Seats people on the benches of the shown hall near (`x`, `z`) in the arena's colour; `root` null: everybody goes. */
  fill(root: Object3D | null, x: number, z: number, accent: string | null): void {
    this.people.visible = this.flags.visible = false;
    if (root === null) return;
    const seats: number[] = []; const p = new Vector3(); const rnd = mulberry32(0x6e4c + Math.round(x * 7 + z * 13));
    root.traverse((o) => {
      const stands = o.userData['ewaStands'] as readonly (readonly [number, number, number, number])[] | undefined;
      if (stands === undefined || !o.visible) return;
      o.updateWorldMatrix(true, false);
      const e = o.matrixWorld.elements; const turn = Math.atan2(e[8]!, e[10]!);
      for (const [sx, sy, sz, yaw] of stands) {
        p.set(sx, sy, sz).applyMatrix4(o.matrixWorld);
        if (Math.hypot(p.x - x, p.z - z) > BENCH.nearM) continue;
        const c = Math.cos(yaw); const s = Math.sin(yaw);
        for (let k = 0; k < BENCH.rows; k++) {
          for (let u = -BENCH.half + (k % 2) * BENCH.pitch * 0.5; u <= BENCH.half; u += BENCH.pitch) {
            if (rnd() > BENCH.taken || seats.length / 4 >= BENCH.capacity) continue;
            const lz = -k * BENCH.stepZ + 0.02; const lx = u + (rnd() - 0.5) * 0.1;
            p.set(sx + lx * c + lz * s, sy + BENCH.seatY + k * BENCH.stepY - CROWD.hipM, sz - lx * s + lz * c).applyMatrix4(o.matrixWorld);
            seats.push(p.x, p.y, p.z, yaw + turn + (rnd() - 0.5) * 0.3);
          }
        }
      }
    });
    if (seats.length === 0) return;
    writeFlags(this.flags, writePeople(this.people, seats, hallPalette(accent), rnd));
    this.people.visible = true; this.flags.visible = this.flags.people > 0;
  }

  dispose(): void {
    this.people.removeFromParent(); this.flags.removeFromParent();
    this.people.geometry.dispose(); this.flags.geometry.dispose();
    this.figure.dispose(); this.flag.dispose(); this.material.dispose();
  }
}
