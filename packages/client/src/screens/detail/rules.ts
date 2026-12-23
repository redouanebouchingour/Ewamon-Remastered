/**
 * What the server would accept for a creature right now (rest/routes/party.ts), asked with the same core helpers.
 * The detail offers only this; the server still decides.
 */
import { isFallen } from '@ewa/content';
import { applyExp, evolutionChildren } from '@ewa/core';
import type { CreatureInstance } from '@ewa/core';
import { content, move, species, speciesName, tradeEvolveTarget } from '../../data/content';

export interface ReadyEvolution {
  readonly into: string;
  /** the trade that delivered it woke this evolution */
  readonly trade: boolean;
}

/** The evolution `c` can take without spending anything (level, split, honor or a pending trade), or null. Stones stay in the Bag. */
export function readyEvolution(c: CreatureInstance): ReadyEvolution | null {
  if (isFallen(c) || species(c.speciesId) === undefined) return null;
  const byLevel = applyExp(c, 0, content()).evolveReady;
  if (byLevel !== null) return { into: byLevel, trade: false };
  const byTrade = tradeEvolveTarget(c);
  return byTrade === null ? null : { into: byTrade, trade: true };
}

export interface LevelMove {
  readonly move: string;
  readonly level: number;
}

/** The species' level-up moves at or below `c`'s level that it does not know: `POST /creature/:id/moves` takes each of them. */
export function relearnableMoves(c: Pick<CreatureInstance, 'speciesId' | 'level' | 'moves'>): readonly LevelMove[] {
  const out = new Map<string, LevelMove>();
  for (const e of species(c.speciesId)?.learnableMoves ?? []) {
    if (e.level > c.level || out.has(e.move) || move(e.move) === undefined || c.moves.some((m) => m.id === e.move)) continue;
    out.set(e.move, { move: e.move, level: e.level });
  }
  return [...out.values()];
}

/** Where a skipped level-up move is found again, and until which evolution (many forms do not learn it); null when it cannot be. */
export function skipHint(c: CreatureInstance, moveId: string): string | null {
  if (!relearnableMoves(c).some((m) => m.move === moveId)) return null;
  const lost = evolutionChildren(species(c.speciesId)?.evolution ?? null).filter((id) => species(id)?.learnableMoves.some((e) => e.move === moveId) !== true);
  const until = lost.length > 0 ? `, until it evolves into ${lost.map(speciesName).join(' or ')}` : '';
  return `If you skip it, you can teach it later in Party or Box, under Teach, Known by level${until}.`;
}
