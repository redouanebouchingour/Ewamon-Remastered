/**
 * The battle tower, simulated: how far does a sensible team of three get in a week?
 *
 *   pnpm --filter @ewa/server sim:tower [climbs a week] [weeks]
 *
 * The fights are the game's own (`towerFoes`, core `createBattle` / `resolveTurn`, the week's rules and keepers). The player is a
 * model: three grown creatures of the league's middle at Lv 50 with the moves they know at Lv 60; picks the move that hurts most and gets one turn in `SLIPS` wrong;
 * sends in whoever stands best against the foe; changes when the one on the field is at a clear disadvantage and has not just come in.
 */
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { TOWER, createContentIndex, towerHall, towerPosition, towerRule, towerWeek } from '@ewa/content';
import type { TowerRule } from '@ewa/content';
import { atLevel, chooseNpcAction, createBattle, createRng, projectBattler, resolveTurn, typeMultiplier } from '@ewa/core';
import type { Action, BattleState, Battler, Rng } from '@ewa/core';
import { newCreature, withSyntheticId } from '../src/game/creatures';
import { towerFoes } from '../src/rooms/towerSession';

const content = createContentIndex();
const SLIPS = 1 / 8;

/** What people bring: grown creatures a story team ends up with, no legendaries. */
export const TEAMS: readonly (readonly string[])[] = [
  ['pyrothal', 'dreadmaw', 'thornback'],
  ['rexaloft', 'castlemaw', 'abysspark'],
  ['infernomorel', 'geoboxer', 'galeforth'],
  ['raikoni', 'florasage', 'glaciarm'],
  ['aonred', 'tsunamite', 'vysion'],
];

/** The share of `d` that the hardest of `a`'s moves takes, as somebody who knows the types and reads the power would guess it. */
function hardest(a: Battler, d: Battler): number {
  const types = content.species(a.creature.speciesId).types;
  const foe = content.species(d.creature.speciesId).types;
  const hits = a.creature.moves.filter((m) => m.pp > 0).map((m) => content.move(m.id)).map((m) => m.power * ((m.accuracy ?? 100) / 100) * (types.includes(m.type) ? 1.5 : 1) * typeMultiplier(content.typeChart, m.type, foe));
  return Math.max(0, ...hits.map((p) => (0.44 * p * a.atk) / d.def / Math.max(1, d.creature.hp)));
}
/** How much more of the foe a creature takes off a turn than the foe of it: over 0 stands well. */
const stands = (a: Battler, d: Battler): number => Math.min(1.2, hardest(a, d)) - Math.min(1.2, hardest(d, a)) + (a.spd > d.spd ? 0.1 : 0);

function choose(st: BattleState, rng: Rng, came: { turn: number }): Action {
  const me = st.sides[0];
  const foe = st.sides[1].party[st.sides[1].active]!;
  const bench = me.party.map((b, i) => ({ i, b })).filter((x) => x.i !== me.active && x.b.creature.hp > 0).map((x) => ({ i: x.i, v: stands(x.b, foe) })).sort((a, b) => b.v - a.v);
  if (me.mustSwitch) return { kind: 'switch', to: bench[0]!.i };
  const act = chooseNpcAction(st, 0, content, rng);
  if (rng.next() < SLIPS) {
    const ready = me.party[me.active]!.creature.moves.filter((m) => m.pp > 0);
    return act.kind === 'move' && ready.length > 0 && me.party[me.active]!.volatile.choiceLockedMove === null ? { kind: 'move', move: rng.pick(ready).id } : act;
  }
  const now = stands(me.party[me.active]!, foe);
  if (bench.length > 0 && me.party[me.active]!.volatile.trappedTurns === 0 && st.turn - came.turn >= 3 && now < -0.35 && bench[0]!.v > now + 0.5) {
    came.turn = st.turn;
    return { kind: 'switch', to: bench[0]!.i };
  }
  return act;
}

/** One fight: whether the player's three win it. */
export function fightOnce(seed: string, team: readonly string[], week: number, wins: number, rule: TowerRule = towerRule(week, towerPosition(wins).floor)): boolean {
  const rng = createRng(`${seed}:${wins}`);
  const mine = team.map((id, i) => withSyntheticId(newCreature(content, id, 60), `me:${i}`)).map((c) => projectBattler(atLevel(c, TOWER.levelCap, content), content));
  const foes = towerFoes(`${seed}:${wins}`, week, wins, content).team.map((c) => projectBattler(c, content));
  let st = createBattle({
    id: seed, format: 'trainer', zoneId: 'solenne', terrain: 'none', seed: rng.fork().snapshot(), noExp: true, hall: towerHall(rule),
    sides: [
      { kind: 'player', party: mine, active: 0, trainerId: 'me', canFlee: false, canCatch: false },
      { kind: 'npc', party: foes, active: 0, trainerId: 'foe', canFlee: false, canCatch: false },
    ],
  }, content).state;
  const came = { turn: -9 };
  for (let guard = 0; st.ended === null && guard < 200; guard++) {
    const act = st.sides[0].mustSwitch ? choose(st, rng, came) : st.sides[1].mustSwitch ? null : choose(st, rng, came);
    st = resolveTurn(st, [act, null], content).state;
  }
  return st.ended?.winner === 0;
}

/** Fights won in one climb (at most the paying floors). */
export function climbOnce(seed: string, team: readonly string[], week: number): number {
  const top = TOWER.floors * TOWER.setLength;
  let wins = 0;
  while (wins < top && fightOnce(seed, team, week, wins)) wins++;
  return wins;
}

/** The share of climbs that beat the keeper of each paying floor. */
export function climbRates(climbs: number, weeks: readonly number[]): number[] {
  const got = Array.from({ length: TOWER.floors }, () => 0);
  let n = 0;
  for (const week of weeks) {
    for (let i = 0; i < climbs; i++) {
      const floors = Math.floor(climbOnce(`sim:${week}:${i}`, TEAMS[i % TEAMS.length]!, week) / TOWER.setLength);
      for (let f = 0; f < floors; f++) got[f]! += 1;
      n++;
    }
  }
  return got.map((x) => x / n);
}

if (process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const climbs = Number(process.argv[2] ?? 40);
  const first = towerWeek(Date.UTC(2026, 11, 28));
  const weeks = Array.from({ length: Number(process.argv[3] ?? 6) }, (_, i) => first + i);
  const pct = (x: number): string => `${(100 * x).toFixed(1)}%`;
  const t0 = Date.now();
  console.log(`through floor 1..${TOWER.floors}, ${climbs * weeks.length} climbs:`, climbRates(climbs, weeks).map(pct).join('  '));
  // every fight on its own, whether a climb would have come that far or not
  const by = new Map<string, [number, number]>();
  const add = (key: string, won: boolean): void => { const x = by.get(key) ?? [0, 0]; by.set(key, [x[0] + (won ? 1 : 0), x[1] + 1]); };
  for (const week of weeks) for (let wins = 0; wins < TOWER.floors * TOWER.setLength; wins++) for (let i = 0; i < climbs; i++) {
    const { floor, fight } = towerPosition(wins);
    const won = fightOnce(`one:${week}:${i}`, TEAMS[i % TEAMS.length]!, week, wins);
    add(`floor ${floor} ${fight === TOWER.setLength ? 'keeper ' : 'climber'}`, won);
    add(`${fight === TOWER.setLength ? 'keeper ' : 'climber'} ${towerRule(week, floor)}`, won);
    add(`team ${i % TEAMS.length}`, won);
  }
  for (const key of [...by.keys()].sort()) console.log(key.padEnd(22), pct(by.get(key)![0] / by.get(key)![1]), `(${by.get(key)![1]})`);
  console.log(`${((Date.now() - t0) / 1000).toFixed(0)} s`);
}
