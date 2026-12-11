/**
 * SPEC §50.6.1 — the six audit shots and how their anchors resolve from committed data alone (content zone defs,
 * encounter tables, the heightfield, and the zone layout `zoneSpecFor` + render's planners produce). Pure: no DOM, no
 * three construction, no clock — `test/harness-anchors.test.ts` pins every resolved position.
 *
 * Resolution rules (each is recorded in the shot sidecar as `anchor.rule`):
 * - `spawn-noon`: where a player arrives, content `arrivalPoint` — `ZoneDef.spawn` in Mirevale (`(0, 6)`, already on its
 *   plaza, so the committed M2 shots stand) and in every route and story zone; in the other eight towns a plaza-ring
 *   point (their `spawn` is on the west road at `(−50, 0)` / `(−50, −6)`, 50 m from the plaza, with nothing of the town
 *   in frame — M3 audit §1, M3-all-2).
 * - `gym-dusk`: the gym building's door (`doorOf`, the server's league marker `(0, −26)`) + `(0, +4)` (`GYM_DOOR_M`; was 8) in the DOOR frame
 *   (+z = the door's outward normal, +x = that normal turned −90° about y, so a door facing +z reads in world axes).
 * - `sprite-edge`: the encounter table's first `common` slot is the creature; its spawn point is the road-side edge of
 *   the zone layout's first tall-grass patch (`layoutOf(spec).grassPatches[0]`): from the patch centre toward the
 *   nearest road point by its larger radius + 1.5 m (`SPAWN_EDGE_OUT_M`), i.e. just outside the builder's 0.9 m grass fringe,
 *   snapped to the heightfield (`nearestWalkable`, 8 m). The server draws spawn points from a time-seeded rng
 *   (`ZoneRoom` `worldRng`), so there is no committed spawn point; the patch is where the layout puts wild creatures,
 *   and its edge keeps the sprite out of the tall grass (the patch centre buried a level-2 mossling in grass cards,
 *   which defeats the edge audit). Anchor = spawn + `(−2, +3)` world.
 * - `lamps-night`: the shop building's door + `(+4, +6)` in the door frame. Read in world axes the offset lands inside
 *   the shop (mirevale: world (10.95, 28.16), 0.08 m inside the back wall), because this shop's door faces the plaza
 *   (−z), not +z as the table assumes.
 * - `battle`: the player's position at `battleStart` (`BattleSummary.x/z` = the engaging player's position,
 *   `ZoneRoom.engageSpawn`): the player walks from the `sprite-edge` anchor toward the spawn and engages at 2.5 m
 *   (inside `ENGAGE_RANGE_M` 3.0).
 * - `link-east`: `HANDOVER_INSET` (6 m) west of the `links.e` playable edge point (`edgePoint(layout, 'e')`).
 *
 * Headings (amended 2026-10-06, M3 independent review R-all-2): the table's digits are rig indices
 * (`CameraRig.setHeading`; §10.7.1 yaw −35° + 90°·k, camera at target + (sin yaw, cos yaw)·horizontal, looking toward
 * (−sin yaw, −cos yaw): 0 ≈ −z, 1 ≈ −x, 2 ≈ +z, 3 ≈ +x) and the harness passes them straight to the rig
 * (sidecar `anchor.heading.convention: "rig"`). `gym-dusk` turns to the rig that looks most directly at its subject
 * (`rigFacing`: the gym door, or the set-piece of the no-gym fallback); a `link-east` fallback turns to the edge it uses.
 */
import { ENCOUNTER_TABLES, arrivalPoint, getHeightfield, isWalkable, isWater, nearestWalkable, sampleHeight, zone as zoneDef } from '@ewa/content';
import type { EncounterSlot, ZoneDef, ZoneId } from '@ewa/content';
import { HANDOVER_INSET, doorOf, edgePoint, headingYaw, layoutOf } from '@ewa/render';
import type { BuildingSpec, ZoneSpec } from '@ewa/render';
import { HEADING_CONVENTION, round2 } from './shotTable';
import type { Heading, ShotDef, ShotId } from './shotTable';

export { AUDIT_SHOTS, HEADING_CONVENTION, VARIANTS, coordTag, round2, shotDef, shotFileStem, shotsForZone } from './shotTable';
export type { Heading, HeadingConvention, ShotDef, ShotId, Variant } from './shotTable';

/** Horizontal view direction (camera → scene) of a rig heading, rounded to 1e-4. */
export function viewForward(rig: Heading): readonly [number, number] {
  const yaw = headingYaw(rig);
  return [round4(-Math.sin(yaw)), round4(-Math.cos(yaw))];
}

/** The rig heading whose view direction is closest to (dx, dz) (ties: the lower index). */
export function rigFacing(dx: number, dz: number): Heading {
  let best: Heading = 0; let bd = -Infinity;
  for (const k of [0, 1, 2, 3] as const) {
    const [fx, fz] = viewForward(k);
    const d = fx * dx + fz * dz;
    if (d > bd + 1e-9) { bd = d; best = k; }
  }
  return best;
}

type HeadingInfo = ResolvedAnchor['heading'];
function headingOf(shot: ShotDef, rig: Heading | null = shot.heading): HeadingInfo {
  return { spec: shot.heading, rig, viewForward: rig === null ? null : viewForward(rig), convention: HEADING_CONVENTION };
}

function round4(v: number): number {
  return Math.round(v * 1e4) / 1e4 + 0;
}

/** `(dx, dz)` in a door's frame: +z = outward normal `n`, +x = `(n.z, −n.x)`. A door facing +z maps to world axes. */
export function doorFrameOffset(n: { readonly nx: number; readonly nz: number }, dx: number, dz: number): readonly [number, number] {
  return [dx * n.nz + dz * n.nx, dx * -n.nx + dz * n.nz];
}

export interface Snap {
  readonly x: number;
  readonly z: number;
  /** true when the raw point was not walkable and `nearestWalkable` moved it */
  readonly snapped: boolean;
  readonly raw: readonly [number, number];
}

function snapWalkable(z: ZoneDef, x: number, zz: number): Snap {
  const h = getHeightfield(z.id);
  if (isWalkable(h, x, zz)) return { x, z: zz, snapped: false, raw: [x, zz] };
  const p = nearestWalkable(h, x, zz, 8);
  if (p === null) return { x, z: zz, snapped: false, raw: [x, zz] };
  return { x: p[0], z: p[1], snapped: true, raw: [x, zz] };
}

/** How far outside the grass patch ellipse (along z, toward the road) the creature stands: past the 0.9 m fringe. */
export const SPAWN_EDGE_OUT_M = 1.5;

export interface EncounterAnchor {
  readonly slot: EncounterSlot;
  readonly slotIndex: number;
  readonly spawn: Snap;
}

/** The encounter table's first `common` slot and its spawn point (header rule). Null for a zone without a table. */
export function encounterAnchor(z: ZoneDef, spec: ZoneSpec): EncounterAnchor | null {
  if (z.encounterTable === null) return null;
  const table = ENCOUNTER_TABLES.find((t) => t.id === z.encounterTable);
  if (table === undefined) return null;
  const slotIndex = table.slots.findIndex((s) => s.tier === 'common');
  if (slotIndex < 0) return null;
  const slot = table.slots[slotIndex]!;
  const plan = layoutOf(spec);
  const patch = plan.grassPatches[0];
  let cx = patch?.x ?? z.spawn.x;
  let cz = patch?.z ?? z.spawn.z;
  if (patch !== undefined) {
    // toward the nearest road point (the side a player walks up from)
    let qx = patch.x; let qz = patch.z - 1; let bd = Infinity;
    for (const r of plan.roads) for (const [px, pz] of r.points) { const d = Math.hypot(px - patch.x, pz - patch.z); if (d < bd) { bd = d; qx = px; qz = pz; } }
    const len = Math.hypot(qx - patch.x, qz - patch.z) || 1;
    const out = Math.max(patch.rx, patch.rz) + SPAWN_EDGE_OUT_M;
    cx = patch.x + ((qx - patch.x) / len) * out;
    cz = patch.z + ((qz - patch.z) / len) * out;
  }
  const h = getHeightfield(z.id);
  if ((slot.medium ?? 'land') === 'water') {
    return { slot, slotIndex, spawn: { x: cx, z: cz, snapped: false, raw: [cx, cz] } };
  }
  const spawn = isWater(h, cx, cz) ? snapWalkable(z, cx + 0.01, cz) : snapWalkable(z, cx, cz);
  return { slot, slotIndex, spawn };
}

export interface ResolvedAnchor {
  readonly shot: ShotId;
  readonly zone: ZoneId;
  readonly layoutSeed: number;
  /** where the player stands = the camera focus (the diorama follows the player's feet) */
  readonly x: number;
  readonly z: number;
  readonly snapped: boolean;
  readonly raw: readonly [number, number];
  /** one line: how the point was derived (goes into the sidecar) */
  readonly rule: string;
  /** the reference point before the §50.6.1 offset (door, spawn, edge …) */
  readonly base: { readonly name: string; readonly x: number; readonly z: number };
  readonly offset: { readonly dx: number; readonly dz: number; readonly frame: 'world' | 'door' } | null;
  /** sprite-edge / battle: the wild creature */
  readonly wild: { readonly speciesId: string; readonly level: number; readonly slotIndex: number; readonly x: number; readonly z: number } | null;
  /** world-axis reading of a door-frame offset, when it differs (reported, not used) */
  readonly worldReading: readonly [number, number] | null;
  /** `spec`: the table's rig index; `rig`: the one used (a `faceSubject` row or a fallback may turn it) */
  readonly heading: { readonly spec: Heading | null; readonly rig: Heading | null; readonly viewForward: readonly [number, number] | null; readonly convention: 'words' | 'rig' };
}

function buildingOf(spec: ZoneSpec, kind: BuildingSpec['kind']): BuildingSpec | null {
  return spec.buildings.find((b) => b.kind === kind) ?? null;
}

/** 2.5 m: the engage distance the scripted player walks to (server ENGAGE_RANGE_M = 3.0). */
export const ENGAGE_AT_M = 2.5;

/**
 * Resolves one §50.6.1 anchor in `spec`'s zone: the table's rule, else (M3 onward, every zone takes all six rows) the
 * recorded fallback of `fallbackAnchor`. Returns null only when neither applies.
 */
export function resolveAnchor(shot: ShotDef, spec: ZoneSpec): ResolvedAnchor | null {
  return tableAnchor(shot, spec) ?? fallbackAnchor(shot, spec);
}

/** The table's own rule (§50.6.1, header comment). Null when the zone has no such subject. */
export function tableAnchor(shot: ShotDef, spec: ZoneSpec): ResolvedAnchor | null {
  const z = zoneDef(spec.id as ZoneId);
  const base = { layoutSeed: z.layoutSeed >>> 0, shot: shot.id, zone: z.id, heading: headingOf(shot) };
  switch (shot.id) {
    case 'spawn-noon': {
      const arr = arrivalPoint(z.id);
      if (arr.rule === 'spawn') {
        const p = snapWalkable(z, z.spawn.x, z.spawn.z);
        return {
          ...base, x: p.x, z: p.z, snapped: p.snapped, raw: p.raw, rule: 'ZoneDef.spawn', base: { name: 'spawn', x: z.spawn.x, z: z.spawn.z },
          offset: null, wild: null, worldReading: null,
        };
      }
      const p = snapWalkable(z, arr.x, arr.z);
      return {
        ...base, x: p.x, z: p.z, snapped: p.snapped, raw: p.raw,
        rule: `arrivalPoint (${arr.rule}, facing the plaza centre; ZoneDef.spawn (${z.spawn.x}, ${z.spawn.z}) is on the road outside the town)`,
        base: { name: 'arrival', x: arr.x, z: arr.z }, offset: null, wild: null, worldReading: null,
      };
    }
    case 'gym-dusk':
    case 'lamps-night': {
      const kind = shot.id === 'gym-dusk' ? 'gym' : 'shop';
      const b = buildingOf(spec, kind);
      if (b === null) return null;
      const door = doorOf(b);
      // gym-dusk stands 4 m out (was 8: the frame's top meets the ground ~10 m past the focus, so the gym's roof and right
      // beacon fell outside it; audit M2-gym-dusk-1)
      const [dx, dz] = shot.id === 'gym-dusk' ? [0, GYM_DOOR_M] : [4, 6];
      const [ox, oz] = doorFrameOffset(door, dx, dz);
      const p = snapWalkable(z, door.x + ox, door.z + oz);
      const world: readonly [number, number] = [round2(door.x + dx), round2(door.z + dz)];
      const differs = Math.abs(world[0] - round2(door.x + ox)) > 0.01 || Math.abs(world[1] - round2(door.z + oz)) > 0.01;
      // gym-dusk looks at the door (M3 review R.3 b); lamps-night keeps its table heading
      const heading = shot.headingRule === 'faceSubject' ? headingOf(shot, rigFacing(door.x - p.x, door.z - p.z)) : base.heading;
      return {
        ...base, heading, x: p.x, z: p.z, snapped: p.snapped, raw: p.raw,
        rule: `doorOf(${b.id}) + (${dx}, ${dz}) in the door frame (+z = outward normal (${round4(door.nx)}, ${round4(door.nz)}))${shot.headingRule === 'faceSubject' ? '; rig facing the door' : ''}`,
        base: { name: `${b.id} door`, x: door.x, z: door.z }, offset: { dx, dz, frame: 'door' }, wild: null,
        worldReading: differs ? world : null,
      };
    }
    case 'sprite-edge':
    case 'battle': {
      const e = encounterAnchor(z, spec);
      if (e === null) return null;
      const s = e.spawn;
      const wild = { speciesId: e.slot.species, level: e.slot.levelMin, slotIndex: e.slotIndex, x: s.x, z: s.z };
      const ax = s.x - 2;
      const az = s.z + 3;
      if (shot.id === 'sprite-edge') {
        const p = snapWalkable(z, ax, az);
        return {
          ...base, x: p.x, z: p.z, snapped: p.snapped, raw: p.raw,
          rule: `${z.encounterTable} slot ${e.slotIndex} (${e.slot.species}, first 'common') at the road-side edge of grassPatches[0] (centre + ${SPAWN_EDGE_OUT_M} m past its larger radius toward the nearest road point)${s.snapped ? ' (snapped)' : ''} + (-2, +3) world`,
          base: { name: `${e.slot.species} spawn`, x: s.x, z: s.z }, offset: { dx: -2, dz: 3, frame: 'world' }, wild, worldReading: null,
        };
      }
      const len = Math.hypot(ax - s.x, az - s.z);
      const k = ENGAGE_AT_M / len;
      const p = snapWalkable(z, s.x + (ax - s.x) * k, s.z + (az - s.z) * k);
      return {
        ...base, x: p.x, z: p.z, snapped: p.snapped, raw: p.raw,
        rule: `BattleSummary.x/z = the engaging player's position: from the sprite-edge anchor toward the ${e.slot.species} spawn, stopping ${ENGAGE_AT_M} m from it (ENGAGE_RANGE_M 3.0)`,
        base: { name: `${e.slot.species} spawn`, x: s.x, z: s.z }, offset: null, wild, worldReading: null,
      };
    }
    case 'link-east': {
      if (spec.edges.e === undefined) return null;
      const [ex, ez] = edgePoint(spec.layout, 'e');
      const p = snapWalkable(z, ex - HANDOVER_INSET, ez);
      return {
        ...base, x: p.x, z: p.z, snapped: p.snapped, raw: p.raw,
        rule: `edgePoint(${spec.layout}, 'e') - ${HANDOVER_INSET} m along x (the links.e handover line, neighbour ${spec.edges.e.toZone})`,
        base: { name: `links.e edge (${spec.edges.e.toZone})`, x: ex, z: ez }, offset: { dx: -HANDOVER_INSET, dz: 0, frame: 'world' }, wild: null, worldReading: null,
      };
    }
  }
}

/** How far past a set-piece's keep-clear depth the no-gym `gym-dusk` fallback stands (M3-all-5). */
export const GYM_FALLBACK_M = 6;
/** The gym-dusk row stands this far out of the gym door (M2-gym-dusk-1; was 8). */
export const GYM_DOOR_M = 4;
/**
 * No terrain between the shot camera and the player standing at (x, z) looking along `rig`: the camera ray climbs at the
 * rig's 52° pitch (1.28 m per metre back), so ground behind the player within 14 m must stay below the feet + 1.2 m plus
 * that climb (a river bank or a cliff behind the player hides him).
 */
export function cameraLineClear(h: ReturnType<typeof getHeightfield>, x: number, z: number, rig: Heading): boolean {
  const [fx, fz] = viewForward(rig);
  const h0 = sampleHeight(h, x, z);
  for (let s = 1; s <= 14; s++) {
    const g = sampleHeight(h, x - fx * s, z - fz * s);
    if (Number.isFinite(g) && g > h0 + 1.2 + 1.28 * s) return false;
  }
  return true;
}

/**
 * Whether (x, z) stands on level ground: every sample 2.5 m around it lies within 0.8 m of the feet. A point on a
 * gorge wall can be walkable and still hide the player below the rim (galvan_span, 2026-12-10 re-shoot).
 */
export function levelGround(h: ReturnType<typeof getHeightfield>, x: number, z: number): boolean {
  const h0 = sampleHeight(h, x, z);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    const g = sampleHeight(h, x + Math.cos(a) * 2.5, z + Math.sin(a) * 2.5);
    if (Number.isFinite(g) && Math.abs(g - h0) > 0.8) return false;
  }
  return true;
}

/** M3 review R-all-8: the radius of a lamp cluster for the `lamps-night` fallback (the zoom-1 frame is about 20 m wide at the focus) */
export const LAMP_CLUSTER_M = 9;

const EDGE_ORDER = ['e', 'w', 'n', 's'] as const;
/** The rig heading that looks at each edge: e = 3 (+x), w = 1 (−x), n = 0 (−z), s = 2 (+z). */
const EDGE_HEADING: Readonly<Record<'e' | 'w' | 'n' | 's', Heading>> = { e: 3, w: 1, n: 0, s: 2 };

/**
 * M3 fallbacks where a zone lacks the table's subject (each recorded in `rule`, prefixed "fallback:"):
 * - `gym-dusk` without a gym: the zone's set-piece (its signature) + `GYM_FALLBACK_M` past its keep-clear depth along +z,
 *   the rig facing it (M3-all-5);
 * - `lamps-night` without a shop: the densest cluster of zone lights (the light with the most others within
 *   `LAMP_CLUSTER_M`, ties to the one nearest the spawn), the player at the cluster's centre + (+2, +3) world, so the
 *   frame holds as many housings as the zone has in one place (M2-lamps-night-3 / M3 review R-all-8);
 * - `sprite-edge` / `battle` without an encounter table (towns, story zones): the first `common` slot of the first
 *   neighbour (edge order e, w, n, s) that has a table, the creature staged 5 m from the spawn at (+4, +3), snapped;
 *   the player anchors follow the table rules from that point;
 * - `link-east` without an east link: the first other link (w, n, s), 6 m inside that edge, the heading turned to look
 *   at it.
 */
export function fallbackAnchor(shot: ShotDef, spec: ZoneSpec): ResolvedAnchor | null {
  const z = zoneDef(spec.id as ZoneId);
  const base = { layoutSeed: z.layoutSeed >>> 0, shot: shot.id, zone: z.id, heading: headingOf(shot) };
  switch (shot.id) {
    case 'spawn-noon': return null;
    case 'gym-dusk': {
      // M3-all-5: `hd + 6` along +z (its depth, not its longest side: `max(hw, hd) + 8` put a long set-piece such as
      // mire_boardwalk (hw 15) or galvan_span out of the frame), the rig turned to face it
      // (a set-piece over water, mire_boardwalk: step out 2 m at a time to the first ground the snap reaches)
      // (2026-12-10: the zone sculpts' rivers and cliffs put galvan_span's +z point on a bank whose slope hid the player,
      // so the four sides are tried in turn, +z, -z, +x, -x, each stepping out 2 m at a time; the first walkable point on
      // level ground with a clear camera line wins, else the first with a clear line, else the first walkable one. The
      // re-shoot then put it 6 m down the gorge wall under the span: walkable, the line clear, the player hidden)
      const sp = layoutOf(spec).setPiece;
      const h = getHeightfield(z.id);
      const sides: readonly (readonly [number, number, number])[] = [[0, 1, sp.hd], [0, -1, sp.hd], [1, 0, sp.hw], [-1, 0, sp.hw]];
      let pick: { p: Snap; dx: number; dz: number; clear: boolean; level: boolean } | null = null;
      const score = (c: { clear: boolean; level: boolean }): number => (c.clear ? 1 : 0) + (c.clear && c.level ? 1 : 0);
      for (const [ux, uz, ext] of sides) {
        for (let off = ext + GYM_FALLBACK_M; off <= ext + GYM_FALLBACK_M + 10; off += 2) {
          const x = round2(sp.x + ux * off); const zz = round2(sp.z + uz * off);
          if (!isWalkable(h, x, zz)) continue;
          const c = { clear: cameraLineClear(h, x, zz, rigFacing(sp.x - x, sp.z - zz)), level: levelGround(h, x, zz) };
          if (pick === null || score(c) > score(pick)) pick = { p: { x, z: zz, snapped: false, raw: [x, zz] }, dx: round2(ux * off), dz: round2(uz * off), ...c };
          if (score(c) === 2) break;
        }
        if (pick !== null && score(pick) === 2) break;
      }
      if (pick === null) { const p = snapWalkable(z, sp.x, sp.z + sp.hd + GYM_FALLBACK_M); pick = { p, dx: 0, dz: round2(sp.hd + GYM_FALLBACK_M), clear: false, level: false }; }
      const p = pick.p;
      return {
        ...base, heading: headingOf(shot, rigFacing(sp.x - p.x, sp.z - p.z)), x: p.x, z: p.z, snapped: p.snapped, raw: p.raw,
        rule: `fallback: no gym: set-piece ${sp.id} + (${pick.dx}, ${pick.dz}) world (its keep-clear extent + ${GYM_FALLBACK_M} m or more, the first side of +z, -z, +x, -x with a walkable point${pick.clear ? (pick.level ? ' on level ground with a clear camera line' : ' with a clear camera line') : ''}); rig facing it`,
        base: { name: `${sp.id}`, x: sp.x, z: sp.z }, offset: { dx: pick.dx, dz: pick.dz, frame: 'world' }, wild: null, worldReading: null,
      };
    }
    case 'lamps-night': {
      let best: { x: number; z: number; id: string; n: number } | null = null;
      let bn = 0; let bd = Infinity;
      for (const l of spec.lights) {
        const near = spec.lights.filter((o) => Math.hypot(o.position[0] - l.position[0], o.position[2] - l.position[2]) <= LAMP_CLUSTER_M);
        const d = Math.hypot(l.position[0] - z.spawn.x, l.position[2] - z.spawn.z);
        if (near.length > bn || (near.length === bn && d < bd)) {
          bn = near.length; bd = d;
          const cx = near.reduce((s, o) => s + o.position[0], 0) / near.length;
          const cz = near.reduce((s, o) => s + o.position[2], 0) / near.length;
          best = { x: round2(cx), z: round2(cz), id: l.id, n: near.length };
        }
      }
      if (best === null) return null;
      const p = snapWalkable(z, best.x + 2, best.z + 3);
      return {
        ...base, x: p.x, z: p.z, snapped: p.snapped, raw: p.raw,
        rule: `fallback: no shop: the centre of ${best.n} light(s) within ${LAMP_CLUSTER_M} m of ${best.id} (the densest cluster) + (2, 3) world`,
        base: { name: best.id, x: best.x, z: best.z }, offset: { dx: 2, dz: 3, frame: 'world' }, wild: null, worldReading: null,
      };
    }
    case 'sprite-edge':
    case 'battle': {
      let slot: EncounterSlot | null = null; let slotIndex = -1; let from = '';
      for (const d of EDGE_ORDER) {
        const e = spec.edges[d];
        if (e === undefined) continue;
        const nz = zoneDef(e.toZone as ZoneId);
        const table = nz.encounterTable === null ? undefined : ENCOUNTER_TABLES.find((t) => t.id === nz.encounterTable);
        const i = table?.slots.findIndex((s) => s.tier === 'common' && (s.medium ?? 'land') === 'land') ?? -1;
        if (table !== undefined && i >= 0) { slot = table.slots[i]!; slotIndex = i; from = `${nz.id}:${table.id}`; break; }
      }
      if (slot === null) return null;
      const s = snapWalkable(z, z.spawn.x + 4, z.spawn.z + 3);
      const wild = { speciesId: slot.species, level: slot.levelMin, slotIndex, x: s.x, z: s.z };
      const ax = s.x - 2; const az = s.z + 3;
      if (shot.id === 'sprite-edge') {
        const p = snapWalkable(z, ax, az);
        return {
          ...base, x: p.x, z: p.z, snapped: p.snapped, raw: p.raw,
          rule: `fallback: no encounter table — ${from} slot ${slotIndex} (${slot.species}) staged at spawn + (4, 3)${s.snapped ? ' (snapped)' : ''}, + (-2, +3) world`,
          base: { name: `${slot.species} (staged)`, x: s.x, z: s.z }, offset: { dx: -2, dz: 3, frame: 'world' }, wild, worldReading: null,
        };
      }
      const len = Math.hypot(ax - s.x, az - s.z);
      const k = ENGAGE_AT_M / len;
      const p = snapWalkable(z, s.x + (ax - s.x) * k, s.z + (az - s.z) * k);
      return {
        ...base, x: p.x, z: p.z, snapped: p.snapped, raw: p.raw,
        rule: `fallback: no encounter table — ${from} slot ${slotIndex} (${slot.species}) staged at spawn + (4, 3); the player engages ${ENGAGE_AT_M} m from it`,
        base: { name: `${slot.species} (staged)`, x: s.x, z: s.z }, offset: null, wild, worldReading: null,
      };
    }
    case 'link-east': {
      for (const d of EDGE_ORDER) {
        const e = spec.edges[d];
        if (e === undefined || d === 'e') continue;
        const [ex, ez] = edgePoint(spec.layout, d);
        const [ix, iz] = d === 'w' ? [HANDOVER_INSET, 0] : d === 'n' ? [0, HANDOVER_INSET] : [0, -HANDOVER_INSET];
        const p = snapWalkable(z, ex + ix, ez + iz);
        const rh = EDGE_HEADING[d];
        return {
          ...base, x: p.x, z: p.z, snapped: p.snapped, raw: p.raw,
          rule: `fallback: no east link — edgePoint(${spec.layout}, '${d}') ${HANDOVER_INSET} m inside (the links.${d} handover line, neighbour ${e.toZone}); heading turned to look at it`,
          base: { name: `links.${d} edge (${e.toZone})`, x: ex, z: ez }, offset: { dx: ix, dz: iz, frame: 'world' }, wild: null, worldReading: null,
          heading: headingOf(shot, rh),
        };
      }
      return null;
    }
  }
}
