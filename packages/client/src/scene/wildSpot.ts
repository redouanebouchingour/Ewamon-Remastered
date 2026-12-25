/**
 * Where a wild battle stands (SPEC §10.7.5 "A wild battle has no ring"): with no ring to level a slope or push a wall away, the
 * two need a spot that holds them. From the place the battle began the nearest one within `SPOT.reachM` is taken, with the
 * heading (one of the diorama's four) that sees them best: both and their trainer on dry, open ground, neither much higher
 * than the other, nothing solid between them or before the lens, no hill under it. Pure; runs once as a battle starts.
 */
import { BATTLE_DISTANCE, BATTLE_PITCH, BATTLE_YAW_OFFSET, BATTLER_SEPARATION, headingYaw, trainerSlot } from '@ewa/render';

export const SPOT = Object.freeze({
  /** How far (m) the pair may stand from where it began, and the steps out and round that are tried. */
  reachM: 3, rings: 2, around: 8,
  /** What a place costs: a metre away; a body on ground it cannot stand on, or in water; a metre of height between the two past `level`. */
  perM: 0.6, off: 30, water: 6, level: 0.35, step: 14,
  /** The lens looks down on them: ground this far (m) over their feet is in the way, per metre past it. */
  lensM: 0.7, hill: 10,
  /** Something solid on the lens' lines, and any other heading than the player's own. */
  solid: 1.5, turn: 0.8,
});

export interface SpotGround {
  sample(x: number, z: number): number;
  blocked(x: number, z: number): boolean;
  passable?(x: number, z: number): boolean;
  onWater?(x: number, z: number): boolean;
}

/** Solids between the lens and the pair for a heading (`SceneDirector.arenaOcclusion`). */
export type LensSolids = (g: Pick<SpotGround, 'blocked'>, x: number, z: number, heading: number, half?: number) => number;

export interface WildSpot { x: number; z: number; heading: 0 | 1 | 2 | 3 }

const DEG = Math.PI / 180;
const _slot: [number, number] = [0, 0];

/** What it costs to fight at (x, z) with that heading (0 = level, open, dry); `wet` = the battle began on the water. */
export function spotCost(g: SpotGround, x: number, z: number, heading: number, half: number, wet: boolean, solids: LensSolids): number {
  const yaw = headingYaw(heading); const fx = -Math.sin(yaw); const fz = -Math.cos(yaw);
  const d = BATTLER_SEPARATION / 2;
  let c = 0;
  const stand = (px: number, pz: number): number => {
    if (Math.max(Math.abs(px), Math.abs(pz)) > half) { c += SPOT.off; return 0; }
    const water = g.onWater?.(px, pz) === true;
    if (water !== wet) c += SPOT.water;
    if (g.blocked(px, pz) || (!water && g.passable?.(px, pz) === false)) c += SPOT.off;
    const y = g.sample(px, pz);
    return Number.isFinite(y) ? y : 0;
  };
  const near = stand(x - fx * d, z - fz * d); const foe = stand(x + fx * d, z + fz * d); const mid = stand(x, z);
  const t = trainerSlot(x, z, fx, fz, 0, _slot); stand(t[0], t[1]);
  if (!wet) c += Math.max(0, Math.abs(near - foe) - SPOT.level) * SPOT.step + Math.max(0, Math.abs(mid - (near + foe) / 2) - SPOT.level / 2) * SPOT.step;
  const cy = yaw + BATTLE_YAW_OFFSET * DEG; const r = BATTLE_DISTANCE * Math.cos(BATTLE_PITCH * DEG);
  for (const k of [0.6, 1]) c += Math.max(0, g.sample(x + Math.sin(cy) * r * k, z + Math.cos(cy) * r * k) - mid - SPOT.lensM * k) * SPOT.hill;
  return c + solids(g, x, z, heading, half) * SPOT.solid;
}

/** The best place and heading round (x, z); ties and near ties keep the place and the player's own heading. */
export function pickWildSpot(g: SpotGround | null, x: number, z: number, current: number, solids: LensSolids, half = Number.POSITIVE_INFINITY): WildSpot {
  const cur = (current & 3) as WildSpot['heading'];
  const best: WildSpot = { x, z, heading: cur };
  if (g === null) return best;
  const wet = g.onWater?.(x, z) === true;
  let cost = Number.POSITIVE_INFINITY;
  for (let ring = 0; ring <= SPOT.rings; ring++) {
    const r = (ring / SPOT.rings) * SPOT.reachM;
    if (cost <= r * SPOT.perM) break;                       // nothing farther out can be cheaper
    for (let i = 0; i < (ring === 0 ? 1 : SPOT.around); i++) {
      const a = (i / SPOT.around) * Math.PI * 2; const px = x + Math.sin(a) * r; const pz = z + Math.cos(a) * r;
      for (const turn of [0, 1, 3, 2]) {
        const base = r * SPOT.perM + (turn === 0 ? 0 : SPOT.turn);
        if (base >= cost) continue;
        const h = ((cur + turn) & 3) as WildSpot['heading'];
        const c = base + spotCost(g, px, pz, h, half, wet, solids);
        if (c < cost) { cost = c; best.x = px; best.z = pz; best.heading = h; }
      }
    }
  }
  return best;
}
