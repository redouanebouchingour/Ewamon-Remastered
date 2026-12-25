/**
 * The rematch that has learned, simulated (game/rematch.ts): does a Champion who won last time still win about as often?
 *
 *   pnpm --filter @ewa/server exec tsx --tsconfig tsconfig.dev.json scripts/rematch-sim.ts [--seeds 6] [--fights 12] [--under 4]
 *
 * One climb per starter and seed (climb-sim.ts, to the title), then for each of `WHO`: the team as it stands, grown to `under` levels below
 * the trainer's best, in the trainer's own hall with a careful player's bag. First against the authored six until it is beaten, which is what
 * the trainer studies; then `fights` against the authored six and `fights` against the studied one, each from the same healed team.
 */
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { league, leagueRematch } from '@ewa/content';
import type { LeagueTeamMember, LeagueTrainer } from '@ewa/content';
import { createRng, expToLevel } from '@ewa/core';
import type { BattleEvent, BattleState, CreatureInstance } from '@ewa/core';
import { hallFor, rankThreats, studiedTeam } from '../src/game/rematch';
import type { Threat } from '../src/game/rematch';
import { Climber, LEGS } from './climb-sim';
import { STARTER_IDS, content, pct, table } from './first-hour-sim';

type Who = Climber['who'];
export const WHO = ['verdant_gym', 'veil', 'zeon'] as const;
/** careful: what `SHOPS` in climb-sim.ts packs for a leader */
const BAG = { max_potion: 10, revive: 4 };

class Champion extends Climber {
  private readonly done = new Map<string, number>();
  private home: CreatureInstance[] = [];

  climbUp(): void {
    for (const leg of LEGS) this.play(leg);
    this.healParty();
    this.home = this.party.map((c) => ({ ...c }));
  }

  protected override note(e: BattleEvent, st: BattleState, learn: { id: string; move: string }[], extra: Map<string, number>, expMul: number): void {
    super.note(e, st, learn, extra, expMul);
    if (e.t !== 'damage' || e.cause !== 'move' || e.source === null || e.source.side !== 0 || e.target.side !== 1) return;
    const id = st.sides[0].party[e.source.slot]!.creature.id;
    this.done.set(id, (this.done.get(id) ?? 0) + e.amount);
  }

  /** One fight from the healed team at `level`: won or not, and who did it. */
  meet(l: LeagueTrainer, team: readonly LeagueTeamMember[], level: number, seed: string): { readonly won: boolean; readonly threats: readonly Threat[] } {
    this.rng = createRng(seed);
    this.party = this.home.map((c) => ({ ...c }));
    const learn: { id: string; move: string }[] = [];
    for (const c of [...this.party]) this.gain(c.id, expToLevel(level) - c.exp, learn);
    this.grow(learn);
    super.healParty();
    this.bag = { ...BAG };
    this.done.clear();
    this.readyFor(team[0]!, l.id);
    const side = { doubles: l.doubles === true, ...(l.bands === undefined ? {} : { bands: l.bands }), hall: hallFor(l.id, team, true)! };
    const won = this.npcFight(`${l.id}:again`, l.id, team, 0, true, 'league', side);
    return { won, threats: rankThreats(this.party, this.party.map((c) => this.done.get(c.id) ?? 0)) };
  }
}

export interface RematchRates {
  readonly id: string;
  /** champions who beat the authored six at all (the others are not studied) */
  readonly champions: number;
  readonly fights: number;
  readonly authored: number;
  readonly studied: number;
  /** new ones per studied team */
  readonly swaps: number;
}

export function rematchRates(o: { readonly profile: Who['profile']; readonly seeds: number; readonly fights: number; readonly under: number; readonly who?: readonly string[] }): RematchRates[] {
  const champions = STARTER_IDS.flatMap((starter) => Array.from({ length: o.seeds }, (_, i) => {
    const c = new Champion({ starter, profile: o.profile, seed: `r${i}` }, {});
    c.climbUp();
    return c;
  }));
  return (o.who ?? WHO).map((id) => {
    const l = league(id);
    const row = leagueRematch(id);
    const level = Math.max(...row.team.map((m) => m.level)) - o.under;
    const n = { champions: 0, fights: 0, authored: 0, studied: 0, swaps: 0 };
    champions.forEach((c, k) => {
      let threats: readonly Threat[] | null = null;
      for (let i = 0; i < 12 && threats === null; i++) {
        const r = c.meet(l, row.team, level, `first:${id}:${k}:${i}`);
        if (r.won) threats = r.threats;
      }
      if (threats === null) return;
      n.champions += 1;
      for (let i = 0; i < o.fights; i++) {
        const t = studiedTeam(row, l.type, threats, `sim:${id}:${k}:${i}`, content);
        n.swaps += t.studied.length;
        n.fights += 1;
        if (c.meet(l, row.team, level, `a:${id}:${k}:${i}`).won) n.authored += 1;
        if (c.meet(l, t.team, level, `a:${id}:${k}:${i}`).won) n.studied += 1;
      }
    });
    return { id, champions: n.champions, fights: n.fights, authored: n.authored / n.fights, studied: n.studied / n.fights, swaps: n.swaps / n.fights };
  });
}

if (process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const arg = (n: string, d: number): number => {
    const i = process.argv.indexOf(`--${n}`);
    return i >= 0 ? Number(process.argv[i + 1]) : d;
  };
  const who = process.argv.includes('--who') ? process.argv[process.argv.indexOf('--who') + 1]!.split(',') : undefined;
  const rows = rematchRates({ profile: 'careful', seeds: arg('seeds', 6), fights: arg('fights', 12), under: arg('under', 4), ...(who === undefined ? {} : { who }) });
  console.log(table(['rematch', 'champions', 'fights each', 'as authored', 'studied', 'new ones'], rows.map((r) => [league(r.id).name, String(r.champions), String(r.fights), pct(r.authored), pct(r.studied), r.swaps.toFixed(2)])));
}
