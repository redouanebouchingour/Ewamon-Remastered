/**
 * Gigantify (giant raids): a trainer's battler grows giant for `GIANT_TURNS` turns, once per side per battle, in a raid
 * only. While giant its hp and max hp are x1.5 (hp keeps its ratio), its damaging moves hit x1.3 and it cannot flinch.
 * A switch-out, a faint, the battle's end or the last turn's end shrinks it back, hp by the same ratio (a standing
 * battler keeps at least 1).
 *
 * Everything is optional and absent by default (`Action.gigantify`, `Side.gigantified`, `Volatile.giant`): a battle
 * that never uses it, which is every battle that is not a raid, keeps its exact state shape, events and digests.
 * Integer discipline: every multiplier is a [num, den] pair and floors.
 */
import type { Action, ActionError, BattleState, Battler, CreatureInstance } from './types';

/** turns a battler stays giant, including the turn it grows */
export const GIANT_TURNS = 3;
/** max hp (and hp, by ratio) while giant: x1.5 */
export const GIANT_HP: readonly [number, number] = [3, 2];
/** a damaging move's power while giant: x1.3 */
export const GIANT_POWER: readonly [number, number] = [13, 10];

/**
 * null when `action` (a move with `gigantify: true`) may grow side `side`'s active battler giant. Raids only, a player
 * side only, once per side per battle, never on a side that transformed or with `transform` in the same action, and
 * never a battler that is already giant or down.
 */
export function gigantifyError(state: BattleState, side: 0 | 1, action: Action): ActionError | null {
  if (action.kind !== 'move' || action.gigantify !== true) return null;
  const s = state.sides[side];
  if (state.format !== 'raid' || state.slots === 2 || s.kind !== 'player') return 'cannotGigantify';
  if (s.gigantified === true || s.transformed === true || action.transform === true) return 'cannotGigantify';
  const b = s.party[s.active];
  if (b === undefined || b.creature.hp <= 0 || b.volatile.giant !== undefined) return 'cannotGigantify';
  return null;
}

/** A move's power as battler `b` uses it: x1.3 (floored) while giant, else `power` itself. Status moves stay 0. */
export function giantPower(b: Pick<Battler, 'volatile'>, power: number): number {
  if (power <= 0 || b.volatile.giant === undefined) return power;
  return Math.floor((power * GIANT_POWER[0]) / GIANT_POWER[1]);
}

/** The max hp a battler of max hp `baseMaxHp` has while giant. */
export function giantMaxHp(baseMaxHp: number): number {
  return Math.floor((baseMaxHp * GIANT_HP[0]) / GIANT_HP[1]);
}

/** hp `hp` of max `from` carried to max `to` by ratio (floored; a standing battler keeps at least 1). */
export function carryHp(hp: number, from: number, to: number): number {
  if (hp <= 0) return 0;
  return Math.max(1, Math.min(to, Math.floor((hp * to) / Math.max(1, from))));
}

/**
 * The creature as it would be after shrinking back (hp by ratio to its base max hp): what a server persists from a
 * battle that is still running (a raid round) while the battler is giant. The creature itself when it is not giant.
 */
export function creatureOutsideGiant(b: Pick<Battler, 'creature' | 'maxHp' | 'volatile'>): CreatureInstance {
  const g = b.volatile.giant;
  if (g === undefined) return b.creature;
  return { ...b.creature, hp: carryHp(b.creature.hp, b.maxHp, g.baseMaxHp) };
}
