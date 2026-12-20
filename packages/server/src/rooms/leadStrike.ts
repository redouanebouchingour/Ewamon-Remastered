/**
 * Ewa Utopia's lead strike (SPEC §30.3.10): the trainer's lead attacks a roamer in the open and it fights back, to
 * weaken it before a throw. Pure and seeded: one core battle turn (`createBattle` + `resolveTurn`, the game's only damage
 * resolution) of the lead against the roamer, each side's move picked by the battle AI (`chooseNpcAction`). The roamer
 * never faints in the open (its hp stays at least 1: it stays catchable); the lead's new hp is what the battle says.
 */
import { chooseNpcAction, createBattle, createRng, projectBattler, resolveTurn } from '@ewa/core';
import type { Action, ContentIndex, CreatureInstance, Terrain } from '@ewa/core';

export const STRIKE = Object.freeze({
  /** the trainer within this of the roamer (m): the lead walks a step behind them */
  rangeM: 12,
  /** one strike per trainer this often (ms) */
  cooldownMs: 1600,
} as const);

/** One side's blow. */
export interface StrikeBlow {
  readonly move: string;
  /** the hp it took, as a share of the target's max (0 on a miss or a status move) */
  readonly dealt: number;
  readonly crit: boolean;
  readonly effectiveness: number;
}

export interface StrikeResult {
  /** the lead's blow (null: it could not act) */
  readonly hit: StrikeBlow | null;
  /** the roamer's answer (null: it did not get to act) */
  readonly counter: StrikeBlow | null;
  /** the roamer's hp after, a share of its max (at least 1 hp) */
  readonly roamerHp: number;
  /** the lead's hp after (absolute) and its max */
  readonly leadHp: number;
  readonly leadMaxHp: number;
}

/**
 * Resolves one exchange: `lead` (the trainer's creature as saved) against `wild` (the roamer at its level and hp now).
 * `seed` makes it repeatable.
 */
export function resolveStrike(content: ContentIndex, lead: CreatureInstance, wild: CreatureInstance, seed: string, zoneId: string, terrain: Terrain): StrikeResult {
  const start = createBattle({
    id: `strike:${wild.id}`, format: 'wild', zoneId, terrain, seed,
    sides: [
      { kind: 'player', party: [projectBattler(lead, content)], active: 0, trainerId: null, canFlee: true, canCatch: false },
      { kind: 'wild', party: [projectBattler(wild, content)], active: 0, trainerId: null, canFlee: false, canCatch: false },
    ],
  }, content);
  const rng = createRng(`${seed}:ai`);
  const a0: Action = chooseNpcAction(start.state, 0, content, rng);
  const a1: Action = chooseNpcAction(start.state, 1, content, rng);
  // plain moves only: no transform, no gimmick in the open
  const turn = resolveTurn(start.state, [a0.kind === 'move' ? { kind: 'move', move: a0.move } : null, a1.kind === 'move' ? { kind: 'move', move: a1.move } : null], content);
  const blows: [StrikeBlow | null, StrikeBlow | null] = [null, null];
  let last: { side: 0 | 1; move: string } | null = null;
  for (const e of turn.events) {
    if (e.t === 'moveUsed') {
      last = { side: e.who.side, move: e.move };
      if (blows[e.who.side] === null) blows[e.who.side] = { move: e.move, dealt: 0, crit: false, effectiveness: 1 };
    } else if (e.t === 'damage' && e.cause === 'move' && last !== null && e.target.side !== last.side) {
      const b = blows[last.side]!;
      blows[last.side] = { move: b.move, dealt: b.dealt + e.amount / Math.max(1, e.maxHp), crit: b.crit || e.crit, effectiveness: e.effectiveness };
    }
  }
  const leadB = turn.state.sides[0].party[0]!;
  const wildB = turn.state.sides[1].party[0]!;
  return {
    hit: blows[0],
    counter: blows[1],
    roamerHp: Math.max(1, wildB.creature.hp) / Math.max(1, wildB.maxHp),
    leadHp: Math.max(0, leadB.creature.hp),
    leadMaxHp: leadB.maxHp,
  };
}
