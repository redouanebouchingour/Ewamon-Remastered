/**
 * What to bring against a team (.design/first-hour.md, "After losing"): the type whose moves hit it hardest, who in the
 * player's hands already has such a move, and which wild creature near by brings one. Pure over content; the client's guide
 * words it (client guide/lesson.ts) and the simulated climb plays it (server scripts/climb-sim.ts).
 */
import { TYPE_NAMES, typeMultiplier } from '@ewa/core';
import type { TypeName } from '@ewa/core';
import { ENCOUNTER_TABLES } from './data/encounters';
import { MOVES } from './data/moves';
import { SPECIES } from './data/species';
import { TYPE_CHART } from './data/typechart';
import type { ZoneId } from './types';

export interface FoeMember {
  readonly species: string;
  readonly level: number;
}

const speciesById = new Map(SPECIES.map((s) => [s.id, s]));
const moveById = new Map(MOVES.map((m) => [m.id, m]));

/** Below this a move is not worth sending somebody for. */
export const WORTH_POWER = 40;

const typesOf = (id: string): readonly TypeName[] => speciesById.get(id)?.types ?? [];
/** How many of the team this type hits for double or more. */
export const hardHits = (type: TypeName, team: readonly FoeMember[]): number => team.filter((m) => typeMultiplier(TYPE_CHART, type, typesOf(m.species)) >= 2).length;

/** The type's worth against the whole team: the mean multiplier, the strongest member counting double. */
export function attackWorth(type: TypeName, team: readonly FoeMember[]): number {
  if (team.length === 0) return 1;
  const top = team.reduce((a, b) => (b.level >= a.level ? b : a));
  let sum = 0;
  let weight = 0;
  for (const m of team) {
    const w = m === top ? 2 : 1;
    sum += w * Math.min(2, typeMultiplier(TYPE_CHART, type, typesOf(m.species)));
    weight += w;
  }
  return sum / weight;
}

/** What a creature of these types takes from the team's own types: the mean of each member's best hit, 1 = neutral. */
export function takesFrom(own: readonly TypeName[], team: readonly FoeMember[]): number {
  if (team.length === 0) return 1;
  return team.reduce((n, m) => n + Math.max(0.5, ...typesOf(m.species).map((t) => typeMultiplier(TYPE_CHART, t, own))), 0) / team.length;
}

/** The attack type a creature with these moves should lead with against the team, or null when none hits at least half of it hard. */
export function bestAttack(moves: readonly string[], team: readonly FoeMember[]): { readonly type: TypeName; readonly worth: number } | null {
  let best: { type: TypeName; worth: number } | null = null;
  for (const id of moves) {
    const m = moveById.get(id);
    if (m === undefined || m.power < WORTH_POWER || hardHits(m.type, team) * 2 < team.length) continue;
    const worth = attackWorth(m.type, team);
    if (best === null || worth > best.worth) best = { type: m.type, worth };
  }
  return best;
}

export interface WildAnswer {
  readonly species: string;
  readonly type: TypeName;
  readonly zoneId: ZoneId;
}

/**
 * A wild creature that answers the team: found in tall grass of one of `zones`, of the type it attacks with, and with that move by
 * the level it is met at. The best match wins; of two about as good, the nearer zone (`hops`), then the higher level.
 */
export function wildAnswer(team: readonly FoeMember[], zones: readonly ZoneId[], hops: (zone: ZoneId) => number | null = () => 0): WildAnswer | null {
  const good = new Set(TYPE_NAMES.filter((t) => hardHits(t, team) * 2 >= team.length));
  if (good.size === 0) return null;
  let best: (WildAnswer & { readonly score: number }) | null = null;
  for (const table of ENCOUNTER_TABLES) {
    if (!zones.includes(table.zoneId)) continue;
    const away = hops(table.zoneId);
    if (away === null) continue;
    for (const s of table.slots) {
      const sp = speciesById.get(s.species);
      // rare ones and the alphas would make an errand of it
      if (sp === undefined || s.medium === 'water' || (s.tier !== 'common' && s.tier !== 'uncommon')) continue;
      const known = sp.learnableMoves.filter((l) => l.level <= s.levelMin).map((l) => l.move);
      const own = known.filter((id) => sp.types.includes(moveById.get(id)?.type as TypeName) && good.has(moveById.get(id)!.type));
      const hit = bestAttack(own, team);
      if (hit === null) continue;
      const score = (hit.worth / takesFrom(sp.types, team)) * (s.levelMax + 10) * (1 - 0.06 * Math.min(away, 6));
      if (best === null || score > best.score) best = { species: sp.id, type: hit.type, zoneId: table.zoneId, score };
    }
  }
  return best === null ? null : { species: best.species, type: best.type, zoneId: best.zoneId };
}
