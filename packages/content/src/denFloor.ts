/**
 * The Giant Den's chamber floors (`giantDen.ts`): `denZone(id)` and `denSculpt(id)`, a story zone generated from a den
 * id through the same pipeline as the Dreamrift's floors. A chamber is the Deep's sunken arena (`sunkenArenaGround`,
 * seeded `giantden:<id>`): the crew comes down the road from the terrace and the giant waits on the boss point
 * `DREAM_BOSS_POINT`. No grass, caches, echoes or warps; one lore tablet. Validated like a dream floor
 * (`dreamFloorProblems`: the boss point reachable from the spawn), retried up to `DREAM_FLOOR_ATTEMPTS`, then the
 * fallback, which is known to pass.
 */
import { fnv1a32 } from '@ewa/core';
import type { ZoneDef, ZoneId } from './types';
import type { ZoneSculpt } from './sculpt';
import { buildZoneSurface } from './heightfield';
import type { ZoneSurface } from './heightfield';
import { DREAM_FLOOR_ATTEMPTS, dreamFloorProblems, sunkenArenaGround } from './dreamFloor';
import { mustParseDenZoneId } from './giantDen';

export const DEN_LORE_TITLE = 'A message on the den wall';
const DEN_LORE: readonly (readonly string[])[] = [
  ['Every giant in this den is an Ewamon that never stopped growing.', 'Choose a tunnel together. Each tunnel shows you the type of the giant behind it.'],
  ['The giants get stronger the deeper you go.', 'After every giant you beat, your team gets half of its HP back.'],
  ['This is the last choice between two tunnels. Look at the types before you pick one.', 'Behind it waits the strongest giant before the end.'],
  ['This is the bottom of the den. A giant legendary Ewamon lives here.', 'Every Monday a different one moves in.'],
];
export const DEN_CHAMBER_NAMES: readonly string[] = ['The Outer Den', 'The Middle Den', 'The Deep Den', 'The Legend’s Hollow'];

export interface DenFloorBuild {
  readonly zone: ZoneDef;
  readonly sculpt: ZoneSculpt;
  readonly surface: ZoneSurface;
  readonly attempt: number;
  readonly fallback: boolean;
  readonly problems: readonly string[];
}

function draft(id: ZoneId, attempt: number): { readonly zone: ZoneDef; readonly sculpt: ZoneSculpt } {
  const { chamber } = mustParseDenZoneId(id);
  const fallback = attempt >= DREAM_FLOOR_ATTEMPTS;
  const g = sunkenArenaGround(`giantden:${id}:${fallback ? 'fallback' : attempt}`, fallback);
  const zone: ZoneDef = {
    id,
    name: DEN_CHAMBER_NAMES[chamber]!,
    kind: 'story',
    biome: 'rift',
    type: null,
    palette: 'rift_rift',
    layoutSeed: fnv1a32(`${id}#${fallback ? 'fallback' : attempt}`) >>> 0,
    signature: 'giant_den',
    spawn: { x: g.spawn[0], z: g.spawn[1] },
    links: {},
    gate: null,
    encounterTable: null,
    npcs: [],
    trainers: [],
    items: [],
    lore: [{ id: `${id}.lore`, x: g.lore[0], z: g.lore[1], title: DEN_LORE_TITLE, text: DEN_LORE[chamber]! }],
    warps: [],
    shop: null,
    healer: false,
    gym: null,
    storyRole: { 1: null, 2: null, 3: null },
    harvestState: 'thinning',
  };
  return { zone, sculpt: g.sculpt };
}

/** Generates and validates a chamber floor (uncached; `denFloorBuild` memoises). Throws RangeError for a non-den id. */
export function generateDenFloor(id: ZoneId): DenFloorBuild {
  mustParseDenZoneId(id);
  for (let attempt = 0; attempt <= DREAM_FLOOR_ATTEMPTS; attempt++) {
    const fallback = attempt === DREAM_FLOOR_ATTEMPTS;
    const d = draft(id, attempt);
    const surface = buildZoneSurface(d.zone, { sculpt: d.sculpt, setPiece: 'rift_maw' });
    const problems = dreamFloorProblems(d.zone, surface);
    if (problems.length === 0 || fallback) return { zone: d.zone, sculpt: d.sculpt, surface, attempt, fallback, problems };
  }
  throw new Error('unreachable');
}

/** Den floors kept at once: a few crews' chambers. */
export const DEN_FLOOR_LRU = 8;
const lru = new Map<string, DenFloorBuild>();

export function denFloorBuild(id: ZoneId): DenFloorBuild {
  const hit = lru.get(id);
  if (hit !== undefined) {
    lru.delete(id);
    lru.set(id, hit);
    return hit;
  }
  const b = generateDenFloor(id);
  lru.set(id, b);
  if (lru.size > DEN_FLOOR_LRU) lru.delete(lru.keys().next().value!);
  return b;
}

export function denZone(id: ZoneId): ZoneDef {
  return denFloorBuild(id).zone;
}

export function denSculpt(id: ZoneId): ZoneSculpt {
  return denFloorBuild(id).sculpt;
}
