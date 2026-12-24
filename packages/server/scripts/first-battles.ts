/**
 * The first battles of a new account, played by somebody who only ever presses the first move (.design/first-hour.md): the share that
 * is won per starter, by day and by night, with the room's own roll (`rollWild`, `kindWild`) and the game's own battles.
 *
 *   pnpm --filter @ewa/server sim:first-battles [--runs 2000]
 */
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createContentIndex, encounterTableFor } from '@ewa/content';
import type { ZoneId } from '@ewa/content';
import { createBattle, createRng, projectBattler, resolveTurn } from '@ewa/core';
import type { CreatureInstance } from '@ewa/core';
import type { StarterId } from '@ewa/protocol';
import { healed, newCreature, persistableAfterBattle, withSyntheticId } from '../src/game/creatures';
import { teamExpFor } from '../src/game/experience';
import { STARTER_LEVEL } from '../src/game/starter';
import { gentleWild } from '../src/game/kindEncounter';
import { rollWild } from '../src/rooms/spawnDirector';

const content = createContentIndex();
export const STARTERS: readonly StarterId[] = ['bramblecub', 'glimfin', 'cindercap'];

export interface FirstBattles {
  /** share won of the first, second and third battle */
  readonly won: readonly number[];
  /** what stepped out first, and how often */
  readonly met: Readonly<Record<string, number>>;
  /** mean turns of the first battle */
  readonly turns: number;
}

export interface FirstBattlesOpts {
  readonly runs: number;
  readonly time: 'day' | 'night';
  readonly zone?: ZoneId;
  /** false: the grass as it was */
  readonly kind?: boolean;
  /** healed after every battle, not only after a lost one */
  readonly heals?: boolean;
  readonly seed?: string;
}

/** Presses the first move that has PP until it is over. */
function press(me: CreatureInstance, foe: CreatureInstance, seed: number): { readonly won: boolean; readonly after: CreatureInstance; readonly turns: number } {
  const exp = teamExpFor('wild', false);
  let st = createBattle({
    id: 'first', format: 'wild', zoneId: 'mire_route', terrain: 'grove', seed,
    sides: [
      { kind: 'player', party: [projectBattler(me, content)], active: 0, trainerId: 'me', canFlee: true, canCatch: true },
      { kind: 'wild', party: [projectBattler(foe, content)], active: 0, trainerId: null, canFlee: false, canCatch: false },
    ],
    ...(exp === undefined ? {} : { teamExp: exp }),
  }, content).state;
  let turns = 0;
  while (st.ended === null) {
    const move = st.sides[0].party[0]!.creature.moves.find((m) => m.pp > 0);
    st = resolveTurn(st, [move === undefined || turns > 100 ? { kind: 'forfeit' } : { kind: 'move', move: move.id }, null], content).state;
    turns += 1;
  }
  return { won: st.ended.winner === 0, after: persistableAfterBattle(st.sides[0].party[0]!.creature), turns };
}

export function firstBattles(starter: StarterId, o: FirstBattlesOpts): FirstBattles {
  const table = encounterTableFor(o.zone ?? 'mire_route')!;
  const time = o.time === 'day' ? 0.5 : 0;
  const won = [0, 0, 0];
  const met: Record<string, number> = {};
  let turns = 0;
  for (let run = 0; run < o.runs; run++) {
    const rng = createRng(`first:${o.seed ?? ''}:${starter}:${o.time}:${run}`);
    const kindRng = createRng(`first:${o.seed ?? ''}:${starter}:${o.time}:${run}:kind`);
    const fresh = newCreature(content, starter, STARTER_LEVEL, { ownerId: 'me', moves: 'default' });
    let me = withSyntheticId(fresh, 'me');
    let wins = 0;
    for (let k = 0; k < 3; k++) {
      const rolled = rollWild(table, 'land', rng, content, time, { x: 0, z: 0 }, `first:${k}`, 0)!;
      const rec = o.kind === false ? rolled : gentleWild(rolled, table, wins, me, time, content, kindRng);
      if (k === 0) met[`${rec.speciesId} ${rec.level}`] = (met[`${rec.speciesId} ${rec.level}`] ?? 0) + 1;
      const r = press(me, withSyntheticId(newCreature(content, rec.speciesId, rec.level, { ability: rec.ability, isAlpha: rec.isAlpha }), 'wild:1'), rng.fork().snapshot());
      if (k === 0) turns += r.turns;
      if (r.won) {
        won[k]! += 1;
        wins += 1;
      }
      me = o.heals === true || !r.won ? withSyntheticId(healed(content, r.after), 'me') : r.after;
    }
  }
  return { won: won.map((n) => n / o.runs), met, turns: turns / o.runs };
}

function main(): void {
  const i = process.argv.indexOf('--runs');
  const runs = i >= 0 ? Number(process.argv[i + 1]) : 2000;
  const pct = (x: number): string => `${(x * 100).toFixed(0)} %`;
  for (const [name, o] of [['before', { kind: false, heals: true }], ['before, no healing between', { kind: false }], ['now', { heals: true }], ['now, no healing between', {}]] as const) {
    console.log(`\n## ${name}\n\n| starter | time | first | second | third | turns | met first |\n|---|---|---|---|---|---|---|`);
    for (const starter of STARTERS) {
      for (const time of ['day', 'night'] as const) {
        const r = firstBattles(starter, { runs, time, ...o });
        const top = Object.entries(r.met).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, n]) => `${k} (${pct(n / runs)})`).join(', ');
        console.log(`| ${starter} | ${time} | ${r.won.map(pct).join(' | ')} | ${r.turns.toFixed(1)} | ${top} |`);
      }
    }
  }
}

if (process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
