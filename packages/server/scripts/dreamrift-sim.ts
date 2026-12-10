/**
 * The Dreamrift balance table (`pnpm --filter @ewa/server dream:sim [--days 40] [--reps 5] [--grass 2] [--from 2026-12-10] [--geometry]`).
 *
 * Runs `game/dreamriftSim.ts` (the real day, run, battles and raid, the player side played by core's trainer AI) for
 * crews of 1, 2 and 4 with the strong and the weak team profile, and prints, per row, the share of runs that cleared
 * stratum I (depth ≥ 1), II (≥ 2), reached the Deep (≥ 3), cleared it, and the median run length in battle turns.
 *
 * `--geometry` first measures the grass a walker meets on the first ten days' strata: the metres of each stratum's
 * roads (centreline ±2 m, and ±4 m for a walker who drifts) that lie in tall grass, times `GRASS_RATE_PER_M`.
 */
import { DREAMRIFT_FIRST_DAY, createContentIndex, dreamFloorBuild, dreamZoneId, dreamriftDayAfter, zonePlan } from '@ewa/content';
import type { ZoneId } from '@ewa/content';
import { simulate } from '../src/game/dreamriftSim';
import type { SimProfile } from '../src/game/dreamriftSim';
import { GRASS_RATE_PER_M, inTallGrass } from '../src/rooms/encounters';

function arg(name: string, fallback: string): string {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] !== undefined ? process.argv[i + 1]! : fallback;
}

const content = createContentIndex();
const daysN = Number(arg('days', '40'));
const reps = Number(arg('reps', '5'));
const grass = Number(arg('grass', '2'));
const from = arg('from', DREAMRIFT_FIRST_DAY);
const days = Array.from({ length: daysN }, (_, i) => dreamriftDayAfter(from, i));

if (process.argv.includes('--geometry')) {
  const off = (o: number): number => {
    let enc = 0;
    let n = 0;
    for (let d = 0; d < 10; d++) {
      for (let f = 0; f < 3; f++) {
        const id = dreamZoneId(dreamriftDayAfter(from, d), f) as ZoneId;
        const patches = zonePlan(id).grassPatches;
        let inGrass = 0;
        for (const r of dreamFloorBuild(id).sculpt.roads ?? []) {
          for (let i = 1; i < r.points.length; i++) {
            const [x0, z0] = r.points[i - 1]!;
            const [x1, z1] = r.points[i]!;
            const seg = Math.hypot(x1 - x0, z1 - z0);
            if (seg === 0) continue;
            const nx = -(z1 - z0) / seg;
            const nz = (x1 - x0) / seg;
            const steps = Math.ceil(seg / 0.5);
            for (let k = 0; k < steps; k++) {
              const t = (k + 0.5) / steps;
              const px = x0 + (x1 - x0) * t;
              const pz = z0 + (z1 - z0) * t;
              if ([-o, 0, o].some((q) => inTallGrass(patches, px + nx * q, pz + nz * q))) inGrass += seg / steps;
            }
          }
        }
        enc += inGrass * GRASS_RATE_PER_M;
        n += 1;
      }
    }
    return enc / n;
  };
  console.log(`grass encounters per stratum, walking its roads once: ±2 m ${off(2).toFixed(2)}, ±4 m ${off(4).toFixed(2)}`);
}

console.log(`days ${days[0]}..${days.at(-1)} × ${reps}, ${grass} wild fights per member per stratum`);
console.log('| profile × crew | runs | stratum I | stratum II | the Deep | cleared | median turns |');
console.log('|---|---|---|---|---|---|---|');
for (const crew of [1, 2, 4]) {
  for (const profile of ['strong', 'weak'] as SimProfile[]) {
    const s = simulate(days, { crew, profile, grass }, content, reps);
    const pct = (x: number): string => `${Math.round(x * 100)} %`;
    console.log(`| ${profile} × ${crew} | ${s.runs} | ${pct(s.reached[1]!)} | ${pct(s.reached[2]!)} | ${pct(s.reached[3]!)} | ${pct(s.cleared)} | ${s.medianTurns} |`);
  }
}
