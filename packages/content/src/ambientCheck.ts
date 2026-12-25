/**
 * The checks of the ambient creature layer (`data/ambientCreatures.ts`), run by content `validate` and its own test.
 * Every creature: a known zone, a known species that is neither legendary nor mythical nor under the minimum height, walkable dry ground reachable
 * from the zone's spawn, outside the tall grass, clear of every authored point, in the hall it names (or outdoors when it
 * names none), and within reach of the NPC it belongs to.
 */
import { SPECIES } from './data/species';
import { ZONES } from './data/zones';
import { LEGENDARY_IDS, LEGENDARY_STATICS, MYTHICAL_IDS } from './data/statics';
import { AMBIENT_CLEAR_M, AMBIENT_CREATURES, AMBIENT_MIN_HEIGHT_HALL_M, AMBIENT_MIN_HEIGHT_M, AMBIENT_NEAR_M } from './data/ambientCreatures';
import type { AmbientCreature } from './data/ambientCreatures';
import { getHeightfield, isWalkable, isWater, walkableComponent, zonePlan } from './heightfield';
import { interiorAt, interiorItems, interiorNpcs, interiorTrainers, interiorWarps } from './interiorIndex';
import type { ZoneId } from './types';

interface Pt { readonly id: string; readonly x: number; readonly z: number }

function inEllipse(e: { readonly x: number; readonly z: number; readonly rx: number; readonly rz: number; readonly yaw: number }, x: number, z: number): boolean {
  const dx = x - e.x;
  const dz = z - e.z;
  const c = Math.cos(e.yaw);
  const s = Math.sin(e.yaw);
  const lx = c * dx - s * dz;
  const lz = s * dx + c * dz;
  return (lx * lx) / (e.rx * e.rx) + (lz * lz) / (e.rz * e.rz) <= 1;
}

/** Problems with `list` (default: the authored layer); empty = valid. `skipHeightfields` keeps only the data checks. */
export function ambientProblems(list: readonly AmbientCreature[] = AMBIENT_CREATURES, skipHeightfields = false): string[] {
  const out: string[] = [];
  const heightOf = new Map(SPECIES.map((s) => [s.id, s.heightM]));
  const banned = new Set([...LEGENDARY_IDS, ...MYTHICAL_IDS]);
  const reach = new Map<string, Uint8Array>();
  for (const c of list) {
    const tag = `ambient ${c.zoneId}/${c.species}@${c.x},${c.z}`;
    const z = ZONES.find((x) => x.id === c.zoneId);
    if (z === undefined) {
      out.push(`${tag}: zone unknown`);
      continue;
    }
    const h0 = heightOf.get(c.species);
    if (!heightOf.has(c.species)) out.push(`${tag}: species unknown`);
    const least = c.interior !== undefined ? AMBIENT_MIN_HEIGHT_HALL_M : AMBIENT_MIN_HEIGHT_M;
    if (heightOf.has(c.species) && (h0 === undefined || h0 < least)) out.push(`${tag}: ${h0 ?? '?'} m tall, under ${least} m (a speck at true size)`);
    if (banned.has(c.species)) out.push(`${tag}: a legendary or mythical is never dressing`);
    if (c.facing !== undefined && !Number.isFinite(c.facing)) out.push(`${tag}: facing not finite`);
    const id = z.id as ZoneId;
    const hall = interiorAt(id, c.x, c.z);
    if ((hall?.def.id ?? undefined) !== c.interior) out.push(`${tag}: stands in ${hall?.def.id ?? 'the open'}, says ${c.interior ?? 'the open'}`);
    const npcs: Pt[] = [...z.npcs, ...interiorNpcs(id)];
    if (c.near !== undefined) {
      const n = npcs.find((x) => x.id === c.near);
      if (n === undefined) out.push(`${tag}: near '${c.near}' is no NPC of ${c.zoneId}`);
      else if (Math.hypot(n.x - c.x, n.z - c.z) > AMBIENT_NEAR_M) out.push(`${tag}: ${Math.hypot(n.x - c.x, n.z - c.z).toFixed(1)} m from ${c.near}`);
    }
    if (skipHeightfields) continue;
    const h = getHeightfield(id);
    if (!isWalkable(h, c.x, c.z) || isWater(h, c.x, c.z)) out.push(`${tag}: not on walkable dry ground`);
    if (c.interior === undefined) {
      let comp = reach.get(c.zoneId);
      if (comp === undefined) {
        comp = walkableComponent(h, z.spawn.x, z.spawn.z);
        reach.set(c.zoneId, comp);
      }
      const col = Math.round((c.x - h.originX) / h.step);
      const row = Math.round((c.z - h.originZ) / h.step);
      if (comp[row * h.res + col] !== 1) out.push(`${tag}: not reachable from the spawn`);
      if (zonePlan(id).grassPatches.some((e) => inEllipse(e, c.x, c.z))) out.push(`${tag}: in the tall grass (reads as a wild spawn)`);
    }
    const others: Pt[] = [
      ...npcs.filter((n) => n.id !== c.near),
      ...z.trainers,
      ...interiorTrainers(id),
      ...z.items,
      ...z.warps,
      ...interiorWarps(id),
      ...interiorItems(id),
      ...LEGENDARY_STATICS.filter((s) => s.zoneId === c.zoneId).map((s) => ({ id: s.species, x: s.x, z: s.z })),
    ];
    for (const p of others) {
      const d = Math.hypot(p.x - c.x, p.z - c.z);
      if (d < AMBIENT_CLEAR_M) out.push(`${tag}: ${d.toFixed(1)} m from ${p.id}`);
    }
  }
  return out;
}
