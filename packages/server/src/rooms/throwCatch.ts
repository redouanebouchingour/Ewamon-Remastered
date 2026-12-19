/**
 * Ewa Utopia's thrown orb (SPEC §30.3.10): the rules a throw at a roamer is judged by, pure. The room checks the range,
 * the sight line and the bag, then `rollThrow` resolves it through core's one catch resolution (a one-turn wild battle
 * whose only act is the throw, `catchBonus` = the awareness bonus): a creature that never saw it coming (asleep, or from
 * behind) is far easier than one that is watching.
 */
import { sampleHeight } from '@ewa/content';
import type { Heightfield } from '@ewa/content';
import { createBattle, projectBattler, resolveTurn } from '@ewa/core';
import type { ContentIndex, CreatureInstance, Terrain } from '@ewa/core';
import type { WildRecord } from './wildDirector';

export const THROW = Object.freeze({
  /** how far an orb flies (m) */
  rangeM: 15,
  /** one throw per trainer this often (ms) */
  cooldownMs: 1200,
  /** the bonus by awareness */
  factor: { asleep: 2, behind: 2.5, front: 1.5, alert: 0.5 } as const,
  /** behind: the trainer stands more than this far (rad) off the way the creature faces */
  behindRad: 1.9,
  /** the arc's ends above the ground (m) for the sight line: the hand, the creature's middle */
  handM: 1.3,
  targetM: 0.5,
  /** sight line sample spacing (m) */
  stepM: 0.5,
} as const);

export type ThrowAwareness = keyof typeof THROW.factor;

const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

/** What the creature knew when the orb left the hand. */
export function throwAwareness(r: Pick<WildRecord, 'mode' | 'heading' | 'x' | 'z'>, px: number, pz: number): ThrowAwareness {
  if (r.mode === 'sleep') return 'asleep';
  if (r.mode === 'alert' || r.mode === 'chase' || r.mode === 'curious' || r.mode === 'flee') return 'alert';
  const toPlayer = Math.atan2(pz - r.z, px - r.x);
  return Math.abs(wrap(toPlayer - r.heading)) > THROW.behindRad ? 'behind' : 'front';
}

/** The catch bonus for an awareness. */
export function throwFactor(a: ThrowAwareness): number {
  return THROW.factor[a];
}

/** Whether the ground leaves a clear line from the hand at (ax, az) to the creature at (bx, bz). */
export function throwLineClear(h: Heightfield, ax: number, az: number, bx: number, bz: number): boolean {
  const ya = sampleHeight(h, ax, az) + THROW.handM;
  const yb = sampleHeight(h, bx, bz) + THROW.targetM;
  const d = Math.hypot(bx - ax, bz - az);
  const n = Math.max(1, Math.ceil(d / THROW.stepM));
  for (let k = 1; k < n; k++) {
    const t = k / n;
    // the orb flies in an arc: allow it a lift of up to 1.5 m at the middle of a long throw
    const arc = Math.sin(t * Math.PI) * Math.min(1.5, d / 10);
    if (sampleHeight(h, ax + (bx - ax) * t, az + (bz - az) * t) > ya + (yb - ya) * t + arc) return false;
  }
  return true;
}

/**
 * Rolls a throw through core's battle engine (its catch step is the game's only catch resolution, PLAN.md repairs): a
 * wild battle of the creature at full hp against a stand-in that only throws, `catchBonus` = the awareness bonus. Pure
 * and seeded.
 */
export function rollThrow(content: ContentIndex, wild: CreatureInstance, orb: string, factor: number, seed: string, zoneId: string, terrain: Terrain): { readonly caught: boolean; readonly shakes: number } {
  const battler = projectBattler(wild, content);
  const start = createBattle({
    id: `throw:${wild.id}`, format: 'wild', zoneId, terrain, seed,
    sides: [
      { kind: 'player', party: [projectBattler({ ...wild, id: `thrower:${wild.id}` }, content)], active: 0, trainerId: null, canFlee: true, canCatch: true },
      { kind: 'wild', party: [battler], active: 0, trainerId: null, canFlee: false, canCatch: false },
    ],
    catchBonus: { [wild.speciesId]: factor },
  }, content);
  const turn = resolveTurn(start.state, [{ kind: 'catch', orb }, null], content);
  for (const e of turn.events) if (e.t === 'catchResult') return { caught: e.caught, shakes: e.shakes };
  return { caught: false, shakes: 0 };
}
