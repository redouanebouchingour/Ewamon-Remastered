/**
 * A rematch that has learned (.design/third-hour.md, SPEC §30.4.4 `league`). The first rematch is the authored team. Once beaten again, a
 * league trainer has studied how: at most two of their six give way to somebody who answers the creatures that did the most to them in the
 * last fight they lost. The team is worked out here, from the battle history, when the challenge is taken; the client reads it off the battle.
 *
 * - Who did the most: the last won battle is replayed (`battle_history` holds its start, seed and choices) and the damage counted per
 *   creature. A row that no longer replays (the rules moved on) still names the party it was fought with: the highest levels stand in.
 * - Who comes in: fully evolved, never a legendary, of the trainer's own type, else sharing a type with somebody of their team; about as
 *   strong as the one who goes (`STRENGTH`); with a move at that level that hits the threat hard, and nothing to fear from its types.
 *   Of those a seeded choice from (player, trainer, wins): losing and coming back finds the same team, winning again a new one.
 * - Who goes: the one the threat has the easiest time with. Never the ace (the last), never a legendary, never one of `KEEPS`.
 */
import { SPECIES, leagueHall, leagueRematch } from '@ewa/content';
import type { LeagueRematch } from '@ewa/content';
import { createRng, replayBattle, typeMultiplier } from '@ewa/core';
import type { BattleEvent, ContentIndex, HallOpts, SideChoice, SpeciesDef, TypeName } from '@ewa/core';
import type { BattleHistoryRow, Repos, Tx } from '@ewa/persist';
import type { RematchMark } from '@ewa/protocol';
import { movesAtLevel } from './creatures';
import { replayOpts } from './replay';

/** At most so many of the team are new. */
export const STUDIED_MAX = 2;
/** The new one's base stats add up to at most so much more or less than the old one's: the answer is help enough (scripts/rematch-sim.ts). */
export const STRENGTH = { over: 10, under: 60 };
/**
 * Whom a trainer never takes off the team. Karn's two of stone are doubly weak to Water, which is what nearly everybody beats him with: with one
 * of them gone he had no weak spot left and cost a careful player 23 fights in a hundred. He may know your team, not have an answer to all of it.
 */
export const KEEPS: Readonly<Record<string, readonly string[]>> = { blaze_gym: ['caldermole', 'magmolith'] };
/** Below this share of the damage nobody is worth an answer. */
const SHARE = 0.15;

/** A creature of the player's that hurt them, the one that did the most first. */
export interface Threat {
  readonly speciesId: string;
  readonly damage: number;
}

/** What a challenge is fought with: the row (its team possibly changed) and what the client is told. */
export interface StudiedRematch {
  readonly row: LeagueRematch;
  readonly mark: RematchMark;
}

const FINALS: readonly SpeciesDef[] = SPECIES.filter((s) => !s.legendary && s.evolution === null).sort((a, b) => (a.id < b.id ? -1 : 1));
const bst = (s: SpeciesDef): number => s.baseHp + s.baseAtk + s.baseDef + s.baseSpd;

/** Adds what the player's side did with moves to the trainer's, by party slot. */
export function countDamage(events: readonly BattleEvent[], side: 0 | 1, into: number[]): void {
  for (const e of events) {
    if (e.t !== 'damage' || e.cause !== 'move' || e.source === null || e.source.side !== side || e.target.side === side) continue;
    into[e.source.slot] = (into[e.source.slot] ?? 0) + e.amount;
  }
}

/** The worth of an answer, by species: two of a kind count together. */
export function rankThreats(party: readonly { readonly speciesId: string }[], damage: readonly number[]): Threat[] {
  const by = new Map<string, number>();
  party.forEach((c, i) => by.set(c.speciesId, (by.get(c.speciesId) ?? 0) + (damage[i] ?? 0)));
  const all = [...by].map(([speciesId, d]) => ({ speciesId, damage: d })).filter((t) => t.damage > 0).sort((a, b) => b.damage - a.damage || (a.speciesId < b.speciesId ? -1 : 1));
  const total = all.reduce((n, t) => n + t.damage, 0);
  return all.filter((t) => t.damage >= total * SHARE).slice(0, STUDIED_MAX);
}

/** Who did the most in the last fight they lost, out of its history row. */
export function threatsOf(row: BattleHistoryRow, content: ContentIndex): Threat[] {
  if (row.start === null) return [];
  const raw = (row.start.sides[0] as { party?: { creature?: { speciesId?: unknown; level?: unknown } }[] }).party ?? [];
  const party = raw.flatMap((b) => (typeof b.creature?.speciesId === 'string' ? [{ speciesId: b.creature.speciesId, level: Number(b.creature.level ?? 1) }] : []));
  try {
    const run = replayBattle(replayOpts(row.battleId, row.format, row.seed, row.start), row.actions as unknown as readonly (readonly [SideChoice, SideChoice])[], content);
    if (run.finalDigest === row.finalDigest) {
      const damage: number[] = [];
      for (const s of run.steps) countDamage(s.events, 0, damage);
      return rankThreats(party, damage);
    }
  } catch (_e) {
    // the rules or the roster moved on since: the party itself still says who came
  }
  const known = new Set(SPECIES.map((s) => s.id));
  return [...party].filter((c) => known.has(c.speciesId)).sort((a, b) => b.level - a.level).slice(0, STUDIED_MAX).map((c) => ({ speciesId: c.speciesId, damage: 0 }));
}

/** How hard the damaging moves `s` knows at `level` hit these types, at best. */
function hits(content: ContentIndex, s: SpeciesDef, level: number, types: readonly TypeName[]): number {
  let best = 0;
  for (const m of movesAtLevel(content, s, level)) {
    const d = content.move(m.id);
    if (d.power > 0) best = Math.max(best, typeMultiplier(content.typeChart, d.type, types as SpeciesDef['types']));
  }
  return best;
}
/** How hard a creature of these types hits `s` with its own types, at worst. */
const fears = (content: ContentIndex, s: SpeciesDef, types: readonly TypeName[]): number => Math.max(...types.map((t) => typeMultiplier(content.typeChart, t, s.types)));

/** The team that has learned from `threats`, and which of its slots are new. Pure: the same seed, the same team. */
export function studiedTeam(base: LeagueRematch, own: TypeName, threats: readonly Threat[], seed: string, content: ContentIndex): { readonly team: LeagueRematch['team']; readonly studied: readonly number[] } {
  const team = [...base.team];
  const studied: number[] = [];
  const rng = createRng(seed);
  const keeps = KEEPS[base.leagueId] ?? [];
  const theirs = new Set(base.team.flatMap((m) => [...content.species(m.species).types]));
  for (const t of threats.slice(0, STUDIED_MAX)) {
    const foe = content.species(t.speciesId);
    const answers = (s: SpeciesDef, level: number): boolean => hits(content, s, level, foe.types) >= 2 && fears(content, s, foe.types) <= 1;
    // somebody who came in for the first threat may answer the second as well
    if (studied.some((i) => answers(content.species(team[i]!.species), team[i]!.level))) continue;
    const goes = team
      .map((m, i) => ({ i, s: content.species(m.species), level: m.level }))
      .filter((x) => x.i < team.length - 1 && !x.s.legendary && !studied.includes(x.i) && !keeps.includes(x.s.id))
      .map((x) => ({ ...x, trouble: fears(content, x.s, foe.types) - hits(content, x.s, x.level, foe.types) }))
      .sort((a, b) => b.trouble - a.trouble || a.i - b.i);
    for (const out of goes) {
      const pool = FINALS.filter((s) => !team.some((m) => m.species === s.id) && bst(s) <= bst(out.s) + STRENGTH.over && bst(s) >= bst(out.s) - STRENGTH.under && answers(s, out.level));
      const near = pool.filter((s) => s.types.includes(own));
      const from = near.length > 0 ? near : pool.filter((s) => s.types.some((x) => theirs.has(x)));
      if (from.length === 0) continue;
      team[out.i] = { species: rng.pick(from).id, level: out.level, nickname: null, ability: null, heldItem: null };
      studied.push(out.i);
      break;
    }
  }
  return { team, studied: studied.sort((a, b) => a - b) };
}

/** A hall that changes with the trainer's creatures (`phases`, the Champion's room) keeps its rule for whoever stands in their place. */
export function hallFor(leagueId: string, team: readonly { readonly species: string }[], rematch: boolean): HallOpts | null {
  const hall = leagueHall(leagueId)?.hall ?? null;
  if (hall?.phases === undefined || !rematch) return hall;
  const was = leagueRematch(leagueId).team;
  return { ...hall, phases: hall.phases.map((p) => ({ ...p, species: team[was.findIndex((m) => m.species === p.species)]?.species ?? p.species })) };
}

/** The rematch this player meets now. `again`: they have won one before (the `league:<id>:rematchAt` flag is held). */
export async function rematchFor(tx: Tx, repos: Repos, playerId: string, league: { readonly id: string; readonly type: TypeName }, again: boolean, content: ContentIndex): Promise<StudiedRematch> {
  const row = leagueRematch(league.id);
  if (!again) return { row, mark: { wins: 0, studied: [] } };
  const past = await repos.history.leagueWins(tx, playerId, league.id);
  // the flag says there was one, also where the history is older than the mark in it
  const wins = Math.max(1, past.rematches);
  if (past.last === null) return { row, mark: { wins, studied: [] } };
  const { team, studied } = studiedTeam(row, league.type, threatsOf(past.last, content), `rematch:${playerId}:${league.id}:${wins}`, content);
  return { row: { ...row, team }, mark: { wins, studied } };
}
