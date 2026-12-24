/**
 * What the leaders' hall rules (content `data/halls.ts`) do to the climb: the win rates of `climb-sim.ts` and `first-hour-sim.ts` at every
 * league trainer, compactly, to set side by side with the rules off.
 *
 *   npx tsx --tsconfig tsconfig.dev.json scripts/hall-rates.ts 40            (in packages/server; 40 seeds a starter)
 *   HALLS=off npx tsx --tsconfig tsconfig.dev.json scripts/hall-rates.ts 40
 */
import { LEAGUE } from '@ewa/content';
import { climbOnce, rates } from './climb-sim';
import { NO_LEVERS, PROFILES, STARTER_IDS, simulateCell, summarize, summarizeTwo } from './first-hour-sim';

const seeds = Number(process.argv[2] ?? 40);
const from = Number(process.argv[3] ?? 0);
const pct = (x: number): string => (100 * x).toFixed(0).padStart(3);
const rows = new Map<string, string[]>();
for (const profile of ['newcomer', 'careful'] as const) {
  const runs = STARTER_IDS.flatMap((starter) => Array.from({ length: seeds }, (_, i) => climbOnce({ starter, profile, seed: `h${from + i}` })));
  for (const id of [...LEAGUE.map((l) => l.id), 'sable_deepcut', 'hollis_siege', 'varn_spire']) {
    const r = rates(runs, id);
    rows.set(id, [...(rows.get(id) ?? []), `${pct(r.try1)} /${pct(r.try12)} (L${r.lead.toFixed(1)})`]);
  }
}
console.log(`halls ${process.env['HALLS'] ?? 'on'}, ${seeds * STARTER_IDS.length} runs a player: first try / within two, newcomer then careful`);
for (const [id, cells] of rows) console.log(id.padEnd(16), cells.join('   '));
for (const p of ['newcomer', 'careless'] as const) {
  const runs = STARTER_IDS.flatMap((s) => simulateCell(s, PROFILES[p], seeds, NO_LEVERS, 2));
  const [mira, karn] = [summarize(runs), summarizeTwo(runs)];
  console.log(`first hour, ${p}: Mira ${pct(mira.try1)} /${pct(mira.try12)}, Karn ${pct(karn.try1)} /${pct(karn.try12)}`);
}
