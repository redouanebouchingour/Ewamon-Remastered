/**
 * Ewa Utopia's thrown orb (SPEC §30.3.10): the rules a throw at a roamer is judged by, pure. The trainer aims (a
 * heading and a pitch); the room walks the shared arc (protocol `orbHit`) from their hand over the heightfield and the
 * free roamers, and a struck one is rolled by `rollThrow` through core's one catch resolution (a one-turn wild battle
 * whose only act is the throw, `catchBonus` = the awareness bonus, content `throwAwareness`): a creature that never
 * saw it coming (asleep, or from behind) is far easier than one that is watching, and a weakened one (its overworld hp)
 * easier still.
 */
import { orbBody, ORB_ARC, orbHit } from '@ewa/protocol';
import type { OrbHit, OrbTarget } from '@ewa/protocol';
import { sampleHeight } from '@ewa/content';
import type { Heightfield } from '@ewa/content';
import { createBattle, projectBattler, resolveTurn } from '@ewa/core';
import type { ContentIndex, CreatureInstance, Terrain } from '@ewa/core';
import type { WildRecord } from './wildDirector';

export { throwAwareness, throwFactor } from '@ewa/content';
export type { ThrowAwareness } from '@ewa/content';

export const THROW = Object.freeze({
  /** one throw per trainer this often (ms) */
  cooldownMs: 1200,
  /** roamers farther than this (m) are not tested against the arc (it cannot reach them) */
  considerM: 40,
  /** a missed orb startles free roamers this close to where it lands (m) */
  startleM: 6,
} as const);

/**
 * Walks the orb's arc from the trainer at (px, pz) over the ground and the free roamers near them. `heightOf` gives a
 * species' height (m); records held by anyone are passed through (the orb flies past a battle).
 */
export function judgeThrow(h: Heightfield, px: number, pz: number, yaw: number, pitch: number, roamers: readonly WildRecord[], heightOf: (speciesId: string) => number): OrbHit {
  const targets: OrbTarget[] = [];
  for (const r of roamers) {
    if (r.engagedBy !== null) continue;
    if (Math.hypot(r.x - px, r.z - pz) > THROW.considerM) continue;
    const b = orbBody(heightOf(r.speciesId));
    targets.push({ id: r.id, x: r.x, y: sampleHeight(h, r.x, r.z), z: r.z, r: b.r, h: b.h });
  }
  const from = { x: px, y: sampleHeight(h, px, pz) + ORB_ARC.handM, z: pz };
  return orbHit(from, yaw, pitch, targets, (x, z) => sampleHeight(h, x, z));
}

/**
 * Rolls a throw through core's battle engine (its catch step is the game's only catch resolution, PLAN.md repairs): a
 * wild battle of the creature (at the hp it has now) against a stand-in that only throws, `catchBonus` = the awareness
 * bonus. Pure and seeded.
 */
export function rollThrow(content: ContentIndex, wild: CreatureInstance, orb: string, factor: number, seed: string, zoneId: string, terrain: Terrain): { readonly caught: boolean; readonly shakes: number } {
  const battler = projectBattler(wild, content);
  const start = createBattle({
    id: `throw:${wild.id}`, format: 'wild', zoneId, terrain, seed,
    sides: [
      { kind: 'player', party: [projectBattler({ ...wild, id: `thrower:${wild.id}`, hp: Math.max(1, wild.hp) }, content)], active: 0, trainerId: null, canFlee: true, canCatch: true },
      { kind: 'wild', party: [battler], active: 0, trainerId: null, canFlee: false, canCatch: false },
    ],
    catchBonus: { [wild.speciesId]: factor },
  }, content);
  const turn = resolveTurn(start.state, [{ kind: 'catch', orb }, null], content);
  for (const e of turn.events) if (e.t === 'catchResult') return { caught: e.caught, shakes: e.shakes };
  return { caught: false, shakes: 0 };
}
