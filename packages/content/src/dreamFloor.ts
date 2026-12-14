/**
 * The Dreamrift's floors (`.design/dreamrift.md` §3.3): `dreamZone(id)` and `dreamSculpt(id)`, a story zone generated
 * from a dream id, built through the same pipeline as the 21 authored zones (`buildZoneSurface(zone, { sculpt,
 * setPiece })`, so the server's walkable mask and the client's terrain read the same ground).
 *
 * A floor is composed, not noised. Each stratum is laid out in a local frame (u from the spawn's edge to the stair's,
 * v across) and turned onto one of the four sides by a quarter-turn (exact: coordinates only swap and change sign):
 *
 * - a skeleton: a main road that leaves the edge at the spawn, bends once (echo 0 waits in a clearing on the outside
 *   of the bend, at the end of a short trail), runs into the paved circle at the centre (the story platform: echo 1
 *   waits on it), leaves it, bends again (echo 2) and ends at the Waking Stair, the floor's set-piece ~14 m beside it;
 *   the lore tablet stands just past the spawn;
 * - a small landform grammar, flavoured per biome (`FLAVOURS`): one primary landform — a stream or a ravine or a
 *   ruined wall the road crosses (a bridge, a causeway, a gate), a moat / a chasm / a sunken bowl / a stone ring round
 *   the paved circle, a lake or a terrace or a mesa beside the route — and one secondary — standing stones, a crater
 *   rim or a hollow round an echo, or a mesa / terrace / lake that holds a cache (a ramp path climbs to it);
 * - the two caches off the beaten path (on a landform, else at the end of a side trail), 4–7 tall-grass patches set
 *   back along the road, then outcrops and hills placed clear of all of it.
 *
 * Every placement is checked against what is already there (points, roads, landforms, the platform, the set-piece);
 * a landform that does not fit is dropped. The built surface is then validated (`dreamFloorProblems`: every echo,
 * cache, the lore, the stair and every grass patch reachable from the spawn, ≥ 45 % walkable); a failed attempt
 * retries with `attempt + 1` in every seed (up to 8), then falls back to the skeleton alone (no landforms), which is
 * known to pass. The Deep is its own layout (`draftDeep`): a terrace the road comes down from, a sunken arena round
 * the paved circle with the boss point `DREAM_BOSS_POINT`, the maw behind it, chasms and black pools about.
 *
 * Deterministic: the only randomness is core's `createRng`; every coordinate the heightfield reads is quantised to
 * 1/4 m and computed with + − × ÷ and Math.sqrt / round / floor / abs / min / max only (no transcendental functions,
 * no Math.random, no Date), as the heightfield and sculpt headers require.
 */
import { createRng, fnv1a32 } from '@ewa/core';
import type { Rng } from '@ewa/core';
import type { Biome, GroundItemDef, LoreTabletDef, TrainerDef, WarpDef, ZoneDef, ZoneId } from './types';
import { ZONE_MARGIN, ZONE_SIZE } from './types';
import { ZONES } from './data/zones';
import { SPECIES } from './data/species';
import { polySignedDistance, sampleSpline } from './sculpt';
import type { SVec2, SculptGrass, SculptHill, SculptLake, SculptLift, SculptRiver, SculptRoad, SculptRoadKind, ZoneSculpt } from './sculpt';
import { buildZoneSurface, reachableWithin, walkableComponent, walkableRatio } from './heightfield';
import type { ZoneSurface } from './heightfield';
import { SET_PIECE_EXTENT, setPieceFor } from './plan';
import { DREAM_BOSS_POINT, dreamriftDay, mustParseDreamZoneId } from './dreamrift';
import type { DreamFloor, DreamriftDay } from './dreamrift';
import { DREAM_LORE_DEEP, DREAM_LORE_FIRST, DREAM_LORE_SECOND } from './data/dreamrift';

// ─── constants ───────────────────────────────────────────────────────────────

/** Attempts before the safe fallback. */
export const DREAM_FLOOR_ATTEMPTS = 8;
/** Interaction range the validation reaches every point within (the server's `INTERACT_RANGE_M`). */
const INTERACT_M = 3;
const HALF = ZONE_SIZE.story / 2;
/** The playable half-extent (±84). */
const IH = HALF - ZONE_MARGIN;
/** The story platform (plan `STORY_LAYOUT.platformR`) and where generated roads meet its rim. */
const PLAZA_R = 14;
const MOUTH_R = 13.4;
const ROAD_W = 4;
const PATH_W = 2;
const RAMP_W = 2.2;
const SP_GAP = 6;
export const DREAM_STAIR_LABEL = 'The Waking Stair';
export const DREAM_LORE_TITLE = 'What the sleeper dreams';

/** 16 unit directions (cos, sin of k·22.5°) and 12 (k·30°): literals, no trigonometry. */
const RING16: readonly P[] = [
  [1, 0], [0.9239, 0.3827], [0.7071, 0.7071], [0.3827, 0.9239], [0, 1], [-0.3827, 0.9239], [-0.7071, 0.7071], [-0.9239, 0.3827],
  [-1, 0], [-0.9239, -0.3827], [-0.7071, -0.7071], [-0.3827, -0.9239], [0, -1], [0.3827, -0.9239], [0.7071, -0.7071], [0.9239, -0.3827],
];
const RING12: readonly P[] = [
  [1, 0], [0.866, 0.5], [0.5, 0.866], [0, 1], [-0.5, 0.866], [-0.866, 0.5], [-1, 0], [-0.866, -0.5], [-0.5, -0.866], [0, -1], [0.5, -0.866], [0.866, -0.5],
];
/** World yaw of the local u axis for each quarter-turn (plan convention: local x along (cos, −sin) of the yaw). */
const YAW_OF_U: readonly number[] = [0, -Math.PI / 2, Math.PI, Math.PI / 2];

// ─── local geometry ──────────────────────────────────────────────────────────

type P = readonly [number, number];

/** Quarter-metre grid (and no −0). */
const q4 = (v: number): number => Math.round(v * 4) / 4 + 0;
const qp = (u: number, v: number): P => [q4(u), q4(v)];
const dist = (a: P, b: P): number => Math.sqrt((a[0] - b[0]) * (a[0] - b[0]) + (a[1] - b[1]) * (a[1] - b[1]));
const lenOf = (u: number, v: number): number => Math.sqrt(u * u + v * v);

function segDist(p: P, a: P, b: P): number {
  const du = b[0] - a[0]; const dv = b[1] - a[1];
  const l2 = du * du + dv * dv;
  let t = l2 > 0 ? ((p[0] - a[0]) * du + (p[1] - a[1]) * dv) / l2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  return lenOf(a[0] + du * t - p[0], a[1] + dv * t - p[1]);
}

function polylineDist(pts: readonly P[], p: P): number {
  if (pts.length === 1) return dist(pts[0]!, p);
  let best = Infinity;
  for (let i = 0; i + 1 < pts.length; i++) {
    const d = segDist(p, pts[i]!, pts[i + 1]!);
    if (d < best) best = d;
  }
  return best;
}

function arcLength(pts: readonly P[]): number {
  let acc = 0;
  for (let i = 0; i + 1 < pts.length; i++) acc += dist(pts[i]!, pts[i + 1]!);
  return acc;
}

/** The point at arc length `s` and the unit tangent there. */
function along(pts: readonly P[], s: number): { p: P; t: P } {
  let acc = 0;
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i]!; const b = pts[i + 1]!;
    const l = dist(a, b);
    if (acc + l >= s || i + 2 === pts.length) {
      const f = l > 0 ? Math.min(1, Math.max(0, (s - acc) / l)) : 0;
      return { p: [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f], t: l > 0 ? [(b[0] - a[0]) / l, (b[1] - a[1]) / l] : [1, 0] };
    }
    acc += l;
  }
  return { p: pts[pts.length - 1] ?? [0, 0], t: [1, 0] };
}

/** The ring direction (of 16) closest to the unit vector `t`, and the plan yaw that lays an ellipse along it. */
function yawAlong(t: P): number {
  let best = 0; let bd = -Infinity;
  for (let k = 0; k < 8; k++) {
    const d = Math.abs(RING16[k]![0] * t[0] + RING16[k]![1] * t[1]);
    if (d > bd) { bd = d; best = k; }
  }
  return -best * (Math.PI / 8);
}

/** Exact quarter-turns of the local frame onto the world. */
function turn(p: P, rot: number): SVec2 {
  const [u, v] = p;
  if (rot === 0) return [u, v];
  if (rot === 1) return [-v + 0, u];
  if (rot === 2) return [-u + 0, -v + 0];
  return [v, -u + 0];
}

// ─── shapes (what a placement keeps clear of) ────────────────────────────────

type Shape =
  | { readonly kind: 'disc'; readonly c: P; readonly r: number }
  | { readonly kind: 'line'; readonly pts: readonly P[]; readonly hw: number }
  | { readonly kind: 'poly'; readonly pts: readonly P[] }
  | { readonly kind: 'rect'; readonly c: P; readonly hu: number; readonly hv: number };

/** Distance from `p` to the shape (≤ 0 inside). */
function shapeDist(s: Shape, p: P): number {
  switch (s.kind) {
    case 'disc': return dist(s.c, p) - s.r;
    case 'line': return polylineDist(s.pts, p) - s.hw;
    case 'poly': return polySignedDistance(s.pts, p[0], p[1]);
    case 'rect': {
      const du = Math.abs(p[0] - s.c[0]) - s.hu; const dv = Math.abs(p[1] - s.c[1]) - s.hv;
      return du > 0 || dv > 0 ? lenOf(Math.max(du, 0), Math.max(dv, 0)) : Math.max(du, dv);
    }
  }
}

// ─── the draft (local frame) ─────────────────────────────────────────────────

interface Road { readonly id: string; readonly kind: SculptRoadKind; readonly width: number; readonly ctrl: readonly P[]; readonly pts: readonly P[] }
/** A landform's footprint: `shape` grown by `reach` is what it changes on the ground. */
interface Form { readonly shape: Shape; readonly reach: number; readonly tag: string }
interface Point { readonly p: P; readonly tag: string }

interface Draft {
  readonly points: Point[];
  readonly roads: Road[];
  readonly forms: Form[];
  readonly grassAt: { readonly c: P; readonly r: number }[];
  readonly patches: Patch[];
  sp: { readonly c: P; readonly hu: number; readonly hv: number } | null;
  readonly lifts: SculptLift[];
  readonly hills: SculptHill[];
  readonly rivers: SculptRiver[];
  readonly lakes: SculptLake[];
  readonly grass: SculptGrass[];
}

function newDraft(): Draft {
  return { points: [], roads: [], forms: [], grassAt: [], patches: [], sp: null, lifts: [], hills: [], rivers: [], lakes: [], grass: [] };
}

function addRoad(d: Draft, id: string, kind: SculptRoadKind, width: number, ctrl: readonly P[]): Road {
  const r: Road = { id, kind, width, ctrl, pts: sampleSpline(ctrl, 2) };
  d.roads.push(r);
  return r;
}

/** Extra clearance from each category (absent: not checked). */
interface Clear {
  readonly points?: number;
  readonly roads?: number;
  readonly forms?: number;
  readonly plaza?: number;
  readonly sp?: number;
  readonly grass?: number;
  /** keep the disc this far inside the playable edge */
  readonly inside?: number;
  /** roads not checked (the one a spur leaves from) */
  readonly skipRoads?: readonly string[];
  readonly skipPoints?: readonly string[];
}

function clearOf(d: Draft, p: P, r: number, c: Clear): boolean {
  if (c.inside !== undefined && (Math.abs(p[0]) > IH - c.inside - r || Math.abs(p[1]) > IH - c.inside - r)) return false;
  if (c.plaza !== undefined && lenOf(p[0], p[1]) < r + PLAZA_R + c.plaza) return false;
  if (c.points !== undefined) for (const pt of d.points) if (!(c.skipPoints ?? []).includes(pt.tag) && dist(pt.p, p) < r + c.points) return false;
  if (c.roads !== undefined) for (const rd of d.roads) if (!(c.skipRoads ?? []).includes(rd.id) && polylineDist(rd.pts, p) < r + rd.width / 2 + c.roads) return false;
  if (c.forms !== undefined) for (const f of d.forms) if (shapeDist(f.shape, p) - f.reach < r + c.forms) return false;
  if (c.sp !== undefined && d.sp !== null && shapeDist({ kind: 'rect', c: d.sp.c, hu: d.sp.hu, hv: d.sp.hv }, p) < r + c.sp) return false;
  if (c.grass !== undefined) for (const g of d.grassAt) if (dist(g.c, p) < r + g.r + c.grass) return false;
  return true;
}

function clearAlong(d: Draft, pts: readonly P[], r: number, c: Clear): boolean {
  for (const p of pts) if (!clearOf(d, p, r, c)) return false;
  return true;
}

const rangeIn = (rng: Rng, lo: number, hi: number): number => lo + rng.next() * (hi - lo);
const intIn = (rng: Rng, lo: number, hi: number): number => lo + rng.int(hi - lo + 1);

/** An irregular closed outline round `c`: 12 vertices at `r` × (1 ± jitter), quantised. */
function blob(rng: Rng, c: P, r: number, jitter: number, stretch: P = [1, 1]): P[] {
  const out: P[] = [];
  for (const [cu, cv] of RING12) {
    const k = r * (1 - jitter + rng.next() * 2 * jitter);
    out.push(qp(c[0] + cu * k * stretch[0], c[1] + cv * k * stretch[1]));
  }
  return out;
}

// ─── the biome grammar ───────────────────────────────────────────────────────

type Primary = 'stream' | 'ravine' | 'wall' | 'moat' | 'chasmRing' | 'bowl' | 'stoneRing' | 'lake' | 'terrace' | 'mesa';
type Secondary = 'stones' | 'crater' | 'hollow' | 'mesa' | 'lake' | 'terrace';
const DECORATIONS: ReadonlySet<string> = new Set(['stones', 'crater', 'hollow']);
/** Landforms that hold a cache (they record themselves when they do). */
const HOSTS: ReadonlySet<string> = new Set(['mesa', 'lake', 'terrace']);

interface Flavour {
  readonly rough: number;
  readonly primary: readonly Primary[];
  readonly secondary: readonly Secondary[];
  /** mesa / terrace height */
  readonly liftH: readonly [number, number];
  readonly hills: { readonly n: readonly [number, number]; readonly r: readonly [number, number]; readonly h: readonly [number, number] };
  readonly crags: { readonly n: readonly [number, number]; readonly r: readonly [number, number]; readonly h: readonly [number, number]; readonly edge: number; readonly ragged: number };
  readonly wall: 'wall' | 'palisade';
  /** a ravine carries a stream along its floor (lava in cinder: the biome's water renders as lava) */
  readonly ravineStream: number;
  /** a lake may run out into the field's margin (a sea bite) */
  readonly sea: boolean;
}

const FLAVOURS: Readonly<Record<Biome, Flavour>> = {
  grove: { rough: 0.85, primary: ['stream', 'moat', 'lake'], secondary: ['mesa', 'hollow', 'stones'], liftH: [2.6, 3.6], hills: { n: [3, 4], r: [18, 28], h: [1.6, 3] }, crags: { n: [4, 6], r: [3, 6], h: [1.2, 2.2], edge: 2.6, ragged: 1.5 }, wall: 'palisade', ravineStream: 1, sea: false },
  cinder: { rough: 0.9, primary: ['ravine', 'chasmRing', 'stream'], secondary: ['crater', 'mesa', 'stones'], liftH: [3.5, 5], hills: { n: [2, 3], r: [18, 26], h: [2.5, 5] }, crags: { n: [8, 12], r: [1.4, 3], h: [3, 6.5], edge: 0.45, ragged: 0.6 }, wall: 'palisade', ravineStream: 1, sea: false },
  salt: { rough: 0.7, primary: ['lake', 'moat', 'stream'], secondary: ['stones', 'mesa', 'lake'], liftH: [2.4, 3.4], hills: { n: [3, 5], r: [16, 24], h: [1.5, 3] }, crags: { n: [5, 8], r: [2, 4], h: [1.5, 3], edge: 0.6, ragged: 1 }, wall: 'palisade', ravineStream: 1, sea: true },
  storm: { rough: 0.9, primary: ['ravine', 'terrace', 'stream'], secondary: ['mesa', 'stones', 'crater'], liftH: [3, 4.5], hills: { n: [2, 3], r: [18, 26], h: [2, 3.5] }, crags: { n: [7, 10], r: [2.5, 5], h: [2, 4.5], edge: 0.6, ragged: 1.2 }, wall: 'palisade', ravineStream: 0.6, sea: false },
  marrow: { rough: 0.75, primary: ['terrace', 'ravine', 'chasmRing'], secondary: ['mesa', 'hollow', 'crater'], liftH: [4, 5.5], hills: { n: [1, 2], r: [16, 22], h: [1.5, 3] }, crags: { n: [7, 10], r: [1.8, 3], h: [5, 9], edge: 0.4, ragged: 0.6 }, wall: 'palisade', ravineStream: 0, sea: false },
  vesper: { rough: 0.9, primary: ['lake', 'moat', 'wall'], secondary: ['stones', 'hollow', 'mesa'], liftH: [2.6, 3.4], hills: { n: [2, 3], r: [16, 24], h: [1.5, 2.5] }, crags: { n: [5, 8], r: [3, 6], h: [1.2, 2], edge: 2.6, ragged: 1.5 }, wall: 'wall', ravineStream: 1, sea: false },
  forge: { rough: 0.8, primary: ['wall', 'ravine', 'terrace'], secondary: ['crater', 'hollow', 'mesa'], liftH: [3, 4], hills: { n: [2, 3], r: [18, 22], h: [2, 4] }, crags: { n: [4, 6], r: [2.5, 4], h: [1.5, 2.5], edge: 0.6, ragged: 1 }, wall: 'wall', ravineStream: 0, sea: false },
  sky: { rough: 0.85, primary: ['terrace', 'lake', 'ravine'], secondary: ['mesa', 'stones', 'hollow'], liftH: [3.5, 4.5], hills: { n: [2, 3], r: [18, 26], h: [2.5, 4] }, crags: { n: [8, 10], r: [2, 4], h: [2.5, 5], edge: 0.6, ragged: 1 }, wall: 'palisade', ravineStream: 1, sea: false },
  capital: { rough: 0.6, primary: ['moat', 'stream', 'wall'], secondary: ['mesa', 'hollow', 'stones'], liftH: [1.6, 2.4], hills: { n: [2, 3], r: [16, 24], h: [1.5, 2.5] }, crags: { n: [2, 4], r: [2, 3], h: [4, 6], edge: 0.45, ragged: 0.4 }, wall: 'wall', ravineStream: 1, sea: false },
  shrine: { rough: 0.75, primary: ['bowl', 'stoneRing', 'terrace'], secondary: ['stones', 'crater', 'hollow'], liftH: [2.8, 3.6], hills: { n: [1, 2], r: [16, 22], h: [1.5, 2.5] }, crags: { n: [6, 10], r: [2, 3.5], h: [6, 11], edge: 0.4, ragged: 0.6 }, wall: 'wall', ravineStream: 0, sea: false },
  rift: { rough: 1, primary: ['ravine'], secondary: ['stones'], liftH: [4, 4], hills: { n: [0, 0], r: [16, 16], h: [1, 1] }, crags: { n: [10, 12], r: [1.5, 3], h: [5, 10], edge: 0.4, ragged: 0.6 }, wall: 'wall', ravineStream: 1, sea: false },
};

// ─── strata ──────────────────────────────────────────────────────────────────

interface Skeleton {
  readonly rot: number;
  readonly sig: readonly [number, number];
  readonly spawn: P;
  readonly stair: P;
  readonly echoes: readonly [P, P, P];
  /** the bend apexes on the road (echo 0's and echo 2's trails leave from them) */
  readonly apex: readonly [P, P];
  readonly roadIn: Road;
  readonly roadOut: Road;
}

/** Which echo a decoration stands round and how far off the road its echo then waits. */
const ECHO_OFFSET: Readonly<Record<string, number>> = { stones: 14, crater: 20, hollow: 17 };

function skeleton(d: Draft, rng: Rng, rot: number, decor: Secondary | null, decorEcho: 0 | 2): Skeleton {
  const s0 = intIn(rng, -24, 24);
  const t0 = intIn(rng, -34, 34);
  const sig1 = rng.chance(0.5) ? 1 : -1;
  const sig2 = rng.chance(0.65) ? -sig1 : sig1;
  const a1 = intIn(rng, 20, 34);
  const b1 = intIn(rng, 20, 34);
  const jit = (): number => intIn(rng, -3, 3);
  const off0 = decor !== null && DECORATIONS.has(decor) && decorEcho === 0 ? ECHO_OFFSET[decor]! : 12;
  const off2 = decor !== null && DECORATIONS.has(decor) && decorEcho === 2 ? ECHO_OFFSET[decor]! : 12;
  const mouth = (p: P): P => {
    const l = lenOf(p[0], p[1]);
    return qp((p[0] / l) * MOUTH_R, (p[1] / l) * MOUTH_R);
  };

  const spawn: P = [-70, s0];
  const c1: P = qp(-53 + jit(), s0 * 0.4 + sig1 * a1 * 0.55);
  const apex0: P = qp(-31 + jit(), sig1 * a1);
  const c3: P = qp(-19 + jit(), sig1 * a1 * 0.45);
  const roadIn = addRoad(d, 'road_in', 'road', ROAD_W, [[-84, s0], spawn, c1, apex0, c3, mouth(c3)]);

  const d1: P = qp(19 + jit(), sig2 * b1 * 0.45);
  const apex2: P = qp(31 + jit(), sig2 * b1);
  const stair: P = [66, t0];
  const d3: P = qp(50 + jit(), t0 + (apex2[1] - t0) * 0.35);
  const roadOut = addRoad(d, 'road_out', 'road', ROAD_W, [mouth(d1), d1, apex2, d3, stair]);

  const echo0: P = qp(apex0[0], apex0[1] + sig1 * off0);
  const echo2: P = qp(apex2[0], apex2[1] + sig2 * off2);
  // echo 1 on the paved circle, on the side away from where the two roads come in
  const mIn = roadIn.ctrl[roadIn.ctrl.length - 1]!; const mOut = roadOut.ctrl[0]!;
  const side = mIn[1] + mOut[1] > 0.5 ? -1 : mIn[1] + mOut[1] < -0.5 ? 1 : rng.chance(0.5) ? 1 : -1;
  const echo1: P = qp(intIn(rng, -2, 2), side * 5);

  for (const [k, e, a] of [[0, echo0, apex0], [2, echo2, apex2]] as const) {
    const s = e[1] > a[1] ? 1 : -1;
    addRoad(d, `trail_echo${k}`, 'path', PATH_W, [a, qp(a[0] + jit() * 0.5, a[1] + s * Math.abs(e[1] - a[1]) * 0.5), e]);
  }
  return { rot, sig: [sig1, sig2], spawn, stair, echoes: [echo0, echo1, echo2], apex: [apex0, apex2], roadIn, roadOut };
}

/** The lore tablet just past the spawn, 7 m off the road. */
function placeLore(sk: Skeleton): P {
  const { p, t } = along(sk.roadIn.pts, 20);
  const side = -sk.sig[0];
  return qp(p[0] - t[1] * side * 7, p[1] + t[0] * side * 7);
}

/** The set-piece ~14 m beside the stair, its long axis along the route, on the side the road does not come from. */
function placeSetPiece(d: Draft, sk: Skeleton, ext: { readonly hw: number; readonly hd: number }, rng: Rng): { c: P; tilt: number } {
  const t = sk.stair;
  const tilts = [-0.1, -0.05, 0, 0.05, 0.1];
  const tilt = tilts[rng.int(tilts.length)]!;
  const hu = ext.hw + 1.5; const hv = ext.hd + 1.5;
  const approach = sk.roadOut.ctrl[sk.roadOut.ctrl.length - 2]!;
  const first = approach[1] > t[1] ? -1 : 1;
  for (const side of [first, -first]) {
    for (const du of [-2, -8, 2]) {
      const cu = Math.min(IH - 2 - hu, t[0] + du);
      const cv = t[1] + side * (ext.hd + SP_GAP);
      if (Math.abs(cv) + hv > IH - 2) continue;
      const c = qp(cu, cv);
      d.sp = { c, hu, hv };
      let ok = true;
      for (const rd of d.roads) for (const p of rd.pts) if (ok && shapeDist({ kind: 'rect', c, hu, hv }, p) < rd.width / 2 + 2) ok = false;
      for (const pt of d.points) if (ok && shapeDist({ kind: 'rect', c, hu, hv }, pt.p) < 5) ok = false;
      if (ok) return { c, tilt };
    }
  }
  const c = qp(t[0] - 2, t[1] + first * (ext.hd + SP_GAP));
  d.sp = { c, hu, hv };
  return { c, tilt };
}

// ─── landforms ───────────────────────────────────────────────────────────────

/**
 * Where a crossing meets a main road: points along it (every 4 m, away from both ends), the roomiest first (their
 * distance to the nearest authored point and to the platform), a seeded pick among the best.
 */
function crossingSites(d: Draft, rng: Rng, roads: readonly Road[], halfExtent: number): { road: Road; p: P; t: P }[] {
  const out: { road: Road; p: P; t: P; room: number }[] = [];
  for (const road of roads) {
    const L = arcLength(road.pts);
    const s0 = road.id === 'road_in' ? 24 : 8; const s1 = L - (road.id === 'road_in' ? 8 : 14);
    for (let s = s0; s <= s1; s += 4) {
      const { p, t } = along(road.pts, s);
      let room = lenOf(p[0], p[1]) - PLAZA_R - 6;
      for (const pt of d.points) room = Math.min(room, dist(pt.p, p));
      if (d.sp !== null) room = Math.min(room, shapeDist({ kind: 'rect', c: d.sp.c, hu: d.sp.hu, hv: d.sp.hv }, p) + 3);
      if (room >= halfExtent + 5) out.push({ road, p, t, room: Math.min(room, halfExtent + 12) + rng.next() * 3 });
    }
  }
  return out.sort((a, b) => b.room - a.room);
}

/** A line crossing `site` (perpendicular, skewed by `skew` along the road), wandering, out past both field edges. */
function crossingLine(rng: Rng, site: { p: P; t: P }, skew: number): P[] {
  const nu0 = -site.t[1] + site.t[0] * skew; const nv0 = site.t[0] + site.t[1] * skew;
  const nl = lenOf(nu0, nv0); const nu = nu0 / nl; const nv = nv0 / nl;
  const out: P[] = [];
  const steps = [-150, -110, -75, -45, -18, 0, 18, 45, 75, 110, 150];
  let w = 0;
  const wander: number[] = steps.map((s) => {
    if (s === 0) return 0;
    w = Math.max(-9, Math.min(9, w + rangeIn(rng, -5, 5)));
    return Math.abs(s) < 20 ? w * 0.3 : w;
  });
  steps.forEach((s, k) => {
    const wk = wander[k]!;
    out.push(qp(site.p[0] + nu * s + site.t[0] * wk, site.p[1] + nv * s + site.t[1] * wk));
  });
  return out;
}

/** True when `line` comes near `road` only around `site` (it crosses that road once, there). */
function crossesOnce(line: readonly P[], road: Road, site: P, near: number): boolean {
  const pts = sampleSpline(line, 3);
  for (const p of pts) if (polylineDist(road.pts, p) < near && dist(p, site) > near + 14) return false;
  return true;
}

function tryCrossing(d: Draft, rng: Rng, sk: Skeleton, halfExtent: number, build: (line: P[]) => void): boolean {
  const main = [sk.roadIn, sk.roadOut];
  const trails = d.roads.filter((r) => r.kind === 'path').map((r) => r.id);
  for (const site of crossingSites(d, rng, main, halfExtent).slice(0, 10)) {
    for (const skew of rng.shuffle([0, 0.25, -0.25])) {
      const line = crossingLine(rng, site, skew);
      const pts = sampleSpline(line, 3).filter((p) => Math.abs(p[0]) < HALF + 2 && Math.abs(p[1]) < HALF + 2);
      if (!clearAlong(d, pts, halfExtent, { points: 6, forms: 4, plaza: 6, sp: 3 })) continue;
      if (!clearAlong(d, pts, halfExtent, { roads: 6, skipRoads: [site.road.id, ...trails] })) continue;
      if (!crossesOnce(line, site.road, site.p, halfExtent + ROAD_W)) continue;
      build(line);
      return true;
    }
  }
  return false;
}

function addStream(d: Draft, rng: Rng, sk: Skeleton): boolean {
  const width = q4(rangeIn(rng, 4, 6)); const bank = 2.5;
  return tryCrossing(d, rng, sk, width / 2 + bank, (line) => {
    d.rivers.push({ points: line, width, depth: q4(rangeIn(rng, 0.9, 1.3)), bank });
    d.forms.push({ shape: { kind: 'line', pts: sampleSpline(line, 3), hw: width / 2 }, reach: bank + 1, tag: 'stream' });
  });
}

function addRavine(d: Draft, rng: Rng, sk: Skeleton, fl: Flavour): boolean {
  const width = intIn(rng, 8, 11); const edge = 2.6; const ragged = 1.5; const h = -intIn(rng, 6, 8);
  return tryCrossing(d, rng, sk, width / 2 + edge / 2 + ragged + 1, (line) => {
    d.lifts.push({ line: { points: line, width }, h, edge, ragged, bridged: true });
    if (rng.next() < fl.ravineStream) d.rivers.push({ points: line, width: q4(width * 0.42), depth: 0.5, bank: 1.5 });
    d.forms.push({ shape: { kind: 'line', pts: sampleSpline(line, 3), hw: width / 2 }, reach: edge / 2 + ragged + 1, tag: 'ravine' });
  });
}

function addWall(d: Draft, rng: Rng, sk: Skeleton, fl: Flavour): boolean {
  const width = fl.wall === 'wall' ? 3 : 5; const h = fl.wall === 'wall' ? 4.5 : 3; const edge = fl.wall === 'wall' ? 1.4 : 1.6;
  return tryCrossing(d, rng, sk, width / 2 + edge + 4.5, (full) => {
    // the wall stands across the middle of the crossing line: a gate where the road passes, broken ends
    const mid = sampleSpline(full, 3);
    const k0 = Math.floor(mid.length / 2);
    // the gate run through the road, then a broken run or two further out on either side (a breach between)
    const runs: [number, number][] = [[k0 - intIn(rng, 4, 7), k0 + intIn(rng, 4, 7)]];
    for (const dir of [-1, 1]) {
      let at = dir < 0 ? runs[0]![0] : runs[0]![1];
      for (let piece = 0; piece < 2; piece++) {
        const gap = intIn(rng, 2, 4); const len = intIn(rng, 4, 9);
        const a = at + dir * gap; const b = a + dir * len;
        if (Math.min(a, b) < 0 || Math.max(a, b) >= mid.length || !rng.chance(0.75)) break;
        const far = mid[b]!;
        if (Math.abs(far[0]) > IH - 6 || Math.abs(far[1]) > IH - 6) break;
        runs.push(dir < 0 ? [b, a] : [a, b]);
        at = b;
      }
    }
    for (const [a, b] of runs) {
      const seg = mid.slice(Math.max(0, a), Math.min(mid.length, b + 1)).filter((_, i, all) => i % 2 === 0 || i === all.length - 1).map((p) => qp(p[0], p[1]));
      if (seg.length < 2) continue;
      d.lifts.push({ line: { points: seg, width }, h, edge, ragged: 0.4, bridged: true, dress: fl.wall });
      d.forms.push({ shape: { kind: 'line', pts: sampleSpline(seg, 3), hw: width / 2 }, reach: edge + 1, tag: 'wall' });
      if (fl.wall !== 'wall') continue;
      for (const end of [seg[0]!, seg[seg.length - 1]!]) {
        if (d.roads.some((rd) => polylineDist(rd.pts, end) < 8)) continue;
        d.lifts.push({ circle: { x: end[0], z: end[1], r: 2.75 }, h: 6.5, edge: 1, dress: 'tower' });
        d.forms.push({ shape: { kind: 'disc', c: end, r: 2.75 }, reach: 1.5, tag: 'tower' });
      }
    }
  });
}

/** Ring points round the platform at radius `r` (12 vertices, ± jitter), closed for a spline. */
function ringLine(rng: Rng, r: number, jitter: number): P[] {
  const pts = RING12.map(([cu, cv]) => {
    const k = r * (1 - jitter + rng.next() * 2 * jitter);
    return qp(cu * k, cv * k);
  });
  return [...pts, pts[0]!, pts[1]!];
}

function ringFits(d: Draft, line: readonly P[], hw: number): boolean {
  return clearAlong(d, sampleSpline(line, 3), hw, { points: 8, forms: 4, sp: 3, skipPoints: ['echo1'] });
}

function addMoat(d: Draft, rng: Rng): boolean {
  const width = q4(rangeIn(rng, 4, 5.5)); const bank = 2;
  const line = ringLine(rng, intIn(rng, 21, 24), 0.05);
  if (!ringFits(d, line, width / 2 + bank + 1)) return false;
  d.rivers.push({ points: line, width, depth: 1, bank });
  d.forms.push({ shape: { kind: 'line', pts: sampleSpline(line, 3), hw: width / 2 }, reach: bank + 1, tag: 'moat' });
  return true;
}

function addChasmRing(d: Draft, rng: Rng): boolean {
  const width = intIn(rng, 5, 7); const edge = 2; const ragged = 1;
  const line = ringLine(rng, intIn(rng, 23, 25), 0.04);
  if (!ringFits(d, line, width / 2 + edge / 2 + ragged + 1)) return false;
  d.lifts.push({ line: { points: line, width }, h: -7, edge, ragged, bridged: true });
  d.forms.push({ shape: { kind: 'line', pts: sampleSpline(line, 3), hw: width / 2 }, reach: edge / 2 + ragged + 1, tag: 'chasm' });
  return true;
}

function addBowl(d: Draft, rng: Rng): boolean {
  const r = intIn(rng, 22, 25); const edge = 6;
  if (!clearAlong(d, RING16.map(([cu, cv]) => qp(cu * r, cv * r)), edge / 2 + 1, { points: 6, forms: 4, sp: 3, skipPoints: ['echo1'] })) return false;
  d.lifts.push({ circle: { x: 0, z: 0, r }, h: -2.5, edge, ragged: 1 });
  d.forms.push({ shape: { kind: 'disc', c: [0, 0], r }, reach: edge / 2 + 1, tag: 'bowl' });
  if (rng.chance(0.6)) addStones(d, rng, [0, 0], r + 6, 'bowlStones');
  return true;
}

/** Standing stones on a ring round `c` (16 slots, every other one), skipping where a road, a point or water is. */
function addStones(d: Draft, rng: Rng, c: P, r: number, tag: string): boolean {
  const start = rng.int(2);
  const sr = q4(rangeIn(rng, 1.4, 1.8)); const h = q4(rangeIn(rng, 5, 7));
  const placed: P[] = [];
  for (let k = start; k < 16; k += 2) {
    const p = qp(c[0] + RING16[k]![0] * r, c[1] + RING16[k]![1] * r);
    if (!clearOf(d, p, sr, { roads: 2.5, points: 4, forms: 2, sp: 2, inside: 2 })) continue;
    placed.push(p);
  }
  if (placed.length < 4) return false;
  for (const p of placed) {
    d.lifts.push({ circle: { x: p[0], z: p[1], r: sr }, h, edge: 0.6 });
    d.forms.push({ shape: { kind: 'disc', c: p, r: sr }, reach: 1, tag });
  }
  return true;
}

function addStoneRing(d: Draft, rng: Rng): boolean {
  return addStones(d, rng, [0, 0], intIn(rng, 19, 22), 'stoneRing');
}

/** A cliffed plateau beside a main road, a cache on top, a ramp path up from the road. */
function addMesa(d: Draft, rng: Rng, sk: Skeleton, fl: Flavour, half: 0 | 1): P | null {
  const road = half === 0 ? sk.roadIn : sk.roadOut;
  const L = arcLength(road.pts);
  const sideFirst = -sk.sig[half];
  for (const f of rng.shuffle([0.25, 0.4, 0.55, 0.7])) {
    for (const side of [sideFirst, -sideFirst]) {
      const r = intIn(rng, 11, 14);
      const h = q4(rangeIn(rng, fl.liftH[0], fl.liftH[1]));
      // a ramp path keeps ≤ 0.3 grade: it comes down outside the mesa, so the mesa stands that far off the road
      const gap = Math.ceil(h / 0.3) + intIn(rng, 2, 5);
      const { p, t } = along(road.pts, (half === 0 ? 16 : 8) + f * (L - 30));
      const c = qp(p[0] - t[1] * side * (r + gap), p[1] + t[0] * side * (r + gap));
      const poly = blob(rng, c, r, 0.12, [1 + rng.next() * 0.3, 1]);
      const edge = 2.4; const ragged = 1.2;
      const reach = edge / 2 + ragged + 1;
      if (!clearAlong(d, poly, reach, { points: 8, roads: 4, forms: 6, plaza: 14, sp: 4, grass: 2, inside: 0 })) continue;
      if (!clearOf(d, c, r + reach, { points: 8, forms: 4, plaza: 14 })) continue;
      const ramp: P[] = [c, qp((p[0] + c[0]) / 2 + t[0] * 2, (p[1] + c[1]) / 2 + t[1] * 2), qp(p[0], p[1])];
      if (!clearAlong(d, sampleSpline(ramp, 2), 1, { forms: 1 })) continue;
      d.lifts.push({ poly, h, edge, ragged });
      d.forms.push({ shape: { kind: 'poly', pts: poly }, reach, tag: 'mesa' });
      // drawn from the top down: a road profile lags in the direction it is drawn, so the climb lands outside the mesa
      // as an embankment and the top stays level round the cache (its clearing would otherwise pinch the climb)
      addRoad(d, `ramp_cache${half}`, 'path', RAMP_W, ramp);
      return c;
    }
  }
  return null;
}

/** A long cliffed shelf along one side of the field, a cache on it, a ramp path up from the road. */
function addTerrace(d: Draft, rng: Rng, sk: Skeleton, fl: Flavour): { at: P; half: 0 | 1 } | null {
  for (const side of rng.shuffle([1, -1])) {
    // the shelf's edge: clear of everything on that side by 12 m
    let need = 0;
    const consider = (p: P): void => { if (p[1] * side > need) need = p[1] * side; };
    for (const rd of d.roads) for (const p of rd.pts) if (Math.abs(p[0]) < IH) consider([p[0], p[1] + side * (rd.width / 2)]);
    for (const pt of d.points) consider(pt.p);
    if (d.sp !== null) consider([d.sp.c[0], d.sp.c[1] + side * d.sp.hv]);
    const h = q4(rangeIn(rng, fl.liftH[0], fl.liftH[1]));
    const edgeV = Math.max(30, need + Math.ceil(h / 0.3) + 3);
    if (edgeV > 62) continue;
    const poly: P[] = [qp(-130, side * 130), qp(130, side * 130)];
    for (let u = 130; u >= -130; u -= 26) poly.push(qp(u, side * (edgeV + rangeIn(rng, 0, 6))));
    const edge = 2.4; const ragged = 2;
    // the cache on the shelf, half-way along a main road's half, and the ramp from the road's nearest point
    const half: 0 | 1 = rng.chance(0.5) ? 0 : 1;
    const road = half === 0 ? sk.roadIn : sk.roadOut;
    const cu = half === 0 ? -48 + intIn(rng, -6, 6) : 46 + intIn(rng, -6, 6);
    const at = qp(cu, side * Math.min(74, edgeV + 13));
    if (!clearOf(d, at, 6, { points: 12, forms: 6, sp: 4 })) continue;
    d.lifts.push({ poly, h, edge, ragged });
    d.forms.push({ shape: { kind: 'poly', pts: poly }, reach: edge / 2 + ragged + 1, tag: 'terrace' });
    let best = road.pts[0]!; let bd = Infinity;
    for (const p of road.pts) { const dd = dist(p, at); if (dd < bd) { bd = dd; best = p; } }
    const foot = qp(best[0], best[1]);
    addRoad(d, `ramp_cache${half}`, 'path', RAMP_W, [at, qp((foot[0] + at[0]) / 2 + 3, (foot[1] + at[1]) / 2), foot]);
    return { at, half };
  }
  return null;
}

/** A lake beside the route (a sea bite into the field's edge in salt), a cache on its shore at the end of a path. */
function addLake(d: Draft, rng: Rng, sk: Skeleton, fl: Flavour, half: 0 | 1): P | null {
  const road = half === 0 ? sk.roadIn : sk.roadOut;
  for (let k = 0; k < 14; k++) {
    const sea = fl.sea && k < 7;
    const r = sea ? intIn(rng, 20, 28) : intIn(rng, 10, 15);
    const side = rng.chance(0.5) ? 1 : -1;
    const c: P = sea ? qp((half === 0 ? -1 : 1) * intIn(rng, 30, 60), side * (IH + 4)) : qp((half === 0 ? -1 : 1) * intIn(rng, 30, 66), side * intIn(rng, 30, 62));
    const shore = sea ? 7 : 5; const ragged = 1.5;
    const poly = blob(rng, c, r, 0.14, sea ? [1.5, 1] : [1 + rng.next() * 0.4, 1]);
    const reach = shore + ragged;
    if (!clearAlong(d, poly.filter((p) => Math.abs(p[0]) < IH + 4 && Math.abs(p[1]) < IH + 4), reach, { points: 8, roads: 3, forms: 6, plaza: 16, sp: 5 })) continue;
    // the cache on the shore, on the side facing the road, off the vertex nearest it
    let near = poly[0]!; let nd = Infinity;
    for (const v of poly) { const dd = polylineDist(road.pts, v); if (dd < nd && Math.abs(v[0]) < IH - 8 && Math.abs(v[1]) < IH - 8) { nd = dd; near = v; } }
    if (nd === Infinity) continue;
    const ou = near[0] - c[0]; const ov = near[1] - c[1]; const ol = lenOf(ou, ov);
    const at = qp(near[0] + (ou / ol) * (reach + 4), near[1] + (ov / ol) * (reach + 4));
    if (!clearOf(d, at, 4, { points: 12, roads: 6, forms: 4, sp: 4, inside: 6 })) continue;
    if (polylineDist(road.pts, at) > 36) continue;
    d.lakes.push({ poly, depth: q4(rangeIn(rng, 1.2, 2)), shore, ragged });
    d.forms.push({ shape: { kind: 'poly', pts: poly }, reach, tag: 'lake' });
    let foot = road.pts[0]!; let fd = Infinity;
    for (const p of road.pts) { const dd = dist(p, at); if (dd < fd) { fd = dd; foot = p; } }
    addRoad(d, `trail_cache${half}`, 'path', PATH_W, [qp(foot[0], foot[1]), qp((foot[0] + at[0]) / 2, (foot[1] + at[1]) / 2), at]);
    return at;
  }
  return null;
}

/** A raised rim round an echo (the trail cuts a gate through it). */
function addCrater(d: Draft, rng: Rng, c: P): boolean {
  const r = 9;
  const pts = RING12.map(([cu, cv]) => qp(c[0] + cu * r, c[1] + cv * r));
  const line = [...pts, pts[0]!, pts[1]!];
  if (!clearAlong(d, sampleSpline(line, 3), 4, { points: 4, forms: 3, sp: 3, plaza: 8, skipPoints: [], roads: 1, skipRoads: ['trail_echo0', 'trail_echo2'] })) return false;
  d.lifts.push({ line: { points: line, width: 4 }, h: q4(rangeIn(rng, 2.2, 2.8)), edge: 2, ragged: 0.8, bridged: true });
  d.forms.push({ shape: { kind: 'line', pts: sampleSpline(line, 3), hw: 2 }, reach: 2, tag: 'crater' });
  return true;
}

/** A shallow walkable hollow round an echo. */
function addHollow(d: Draft, rng: Rng, c: P): boolean {
  const r = intIn(rng, 10, 12); const edge = 5;
  if (!clearOf(d, c, r + edge / 2, { roads: 0, forms: 3, sp: 3, plaza: 6, skipRoads: ['trail_echo0', 'trail_echo2'] })) return false;
  d.lifts.push({ circle: { x: c[0], z: c[1], r }, h: -2, edge, ragged: 1 });
  d.forms.push({ shape: { kind: 'disc', c, r }, reach: edge / 2 + 1, tag: 'hollow' });
  return true;
}

/**
 * A cache off a main road at the end of a side trail (the default when no landform holds it): the roomiest of a few
 * stations, first well clear of everything, then a little closer; last, the station whose spot is roomiest.
 */
function placeCacheTrail(d: Draft, rng: Rng, sk: Skeleton, half: 0 | 1): P {
  const road = half === 0 ? sk.roadIn : sk.roadOut;
  const L = arcLength(road.pts);
  const sideFirst = -sk.sig[half];
  const passes: Clear[] = [
    { points: 14, roads: 10, forms: 5, plaza: 12, sp: 5, inside: 6, grass: 2 },
    { points: 10, roads: 7, forms: 3, plaza: 8, sp: 3, inside: 4, grass: 1 },
  ];
  let best: { at: P; mid: P; foot: P; room: number } | null = null;
  for (const [pi, clear] of passes.entries()) {
    for (const f of rng.shuffle([0.2, 0.32, 0.45, 0.58, 0.7, 0.82])) {
      for (const side of [sideFirst, -sideFirst]) {
        for (const dd of [22, 17, 27, 13]) {
          const s = (half === 0 ? 16 : 8) + f * (L - 30);
          const { p, t } = along(road.pts, s);
          const skew = intIn(rng, -6, 6);
          const at = qp(p[0] - t[1] * side * dd + t[0] * skew, p[1] + t[0] * side * dd + t[1] * skew);
          const mid = qp(p[0] - t[1] * side * dd * 0.5 + t[0] * skew * 0.3 + intIn(rng, -2, 2), p[1] + t[0] * side * dd * 0.5 + t[1] * skew * 0.3);
          const foot = qp(p[0], p[1]);
          const trail = sampleSpline([foot, mid, at], 2);
          if (!clearAlong(d, trail, 1, { forms: 1 }) || d.patches.some((g) => trail.some((q) => inPatch(g, q, 0.5)))) continue;
          if (clearOf(d, at, 4, clear)) {
            addRoad(d, `trail_cache${half}`, 'path', PATH_W, [foot, mid, at]);
            return at;
          }
          if (pi === passes.length - 1 && clearOf(d, at, 4, { inside: 4, plaza: 4 })) {
            let room = Infinity;
            for (const pt of d.points) room = Math.min(room, dist(pt.p, at));
            for (const fm of d.forms) room = Math.min(room, shapeDist(fm.shape, at) - fm.reach);
            for (const rd of d.roads) room = Math.min(room, polylineDist(rd.pts, at) - rd.width / 2);
            if (best === null || room > best.room) best = { at, mid, foot, room };
          }
        }
      }
    }
  }
  if (best !== null) {
    addRoad(d, `trail_cache${half}`, 'path', PATH_W, [best.foot, best.mid, best.at]);
    return best.at;
  }
  const { p, t } = along(road.pts, (half === 0 ? 16 : 8) + 0.5 * (L - 30));
  return qp(p[0] - t[1] * sideFirst * 10, p[1] + t[0] * sideFirst * 10);
}

/** A tall-grass ellipse in the local frame: its long axis along the unit vector `t`. */
interface Patch { readonly c: P; readonly t: P; readonly rx: number; readonly rz: number }

function inPatch(g: Patch, q: P, pad: number): boolean {
  const du = q[0] - g.c[0]; const dv = q[1] - g.c[1];
  const lx = du * g.t[0] + dv * g.t[1]; const lz = -du * g.t[1] + dv * g.t[0];
  const a = g.rx + pad; const b = g.rz + pad;
  return (lx * lx) / (a * a) + (lz * lz) / (b * b) <= 1;
}

function patchRim(g: Patch, pad: number): P[] {
  return RING16.map(([cu, cv]) => [g.c[0] + g.t[0] * (g.rx + pad) * cu - g.t[1] * (g.rz + pad) * cv, g.c[1] + g.t[1] * (g.rx + pad) * cu + g.t[0] * (g.rz + pad) * cv] as P);
}

/** 4–7 tall-grass ellipses set back along the main roads, spread along both, either side (the encounter places). */
function placeGrass(d: Draft, rng: Rng, sk: Skeleton): void {
  const n = intIn(rng, 4, 7);
  const want = [Math.ceil(n / 2), Math.floor(n / 2)];
  const patches = d.patches;
  let carry = 0;
  [sk.roadIn, sk.roadOut].forEach((road, ri) => {
    want[ri]! += carry;
    const L = arcLength(road.pts);
    const s0 = ri === 0 ? 20 : 4; const s1 = L - (ri === 0 ? 2 : 12);
    // candidate stations every 5 m, spread: the even ones first, then the odd ones, each on a seeded side first
    const slots = Math.max(1, Math.floor((s1 - s0) / 5));
    const order: number[] = [];
    for (let k = 0; k <= slots; k += 2) order.push(k);
    for (let k = 1; k <= slots; k += 2) order.push(k);
    let made = 0;
    for (const k of order) {
      if (made >= want[ri]!) break;
      const { p, t } = along(road.pts, s0 + (k * (s1 - s0)) / slots);
      for (const [sd, back] of rng.shuffle([[1, 0], [-1, 0], [1, 3], [-1, 3]] as const)) {
        if (back > 0 && made >= 3) continue;
        const rx = q4(rangeIn(rng, 7, 11)); const rz = q4(rangeIn(rng, 4.5, 6.5));
        const off = ROAD_W / 2 + 1.2 + rz + back;
        const g: Patch = { c: qp(p[0] - t[1] * sd * off, p[1] + t[0] * sd * off), t, rx, rz };
        if (d.points.some((pt) => inPatch(g, pt.p, 3))) continue;
        if (!clearAlong(d, patchRim(g, 1.5), 0, { forms: 1, plaza: 1, sp: 1.5, inside: 1 })) continue;
        if (d.roads.some((rd) => rd.pts.some((q) => inPatch(g, q, rd.width / 2 + 0.4)))) continue;
        if (patches.some((o) => patchRim(g, 1).some((q) => inPatch(o, q, 0)) || patchRim(o, 1).some((q) => inPatch(g, q, 0)))) continue;
        patches.push(g);
        d.grass.push({ x: g.c[0], z: g.c[1], rx, rz, yaw: yawAlong(t) });
        d.grassAt.push({ c: g.c, r: rx });
        made++;
        break;
      }
    }
    carry = Math.max(0, want[ri]! - made);
  });
}

/**
 * Outcrops and hills, placed clear of everything (an explicit layer: the sculpt's own lifts and hills, not its
 * seeded `outcrops`, so they also keep off the grass). Crags stand in one to three clusters (a field of columns, a
 * knot of tors) plus a few strays; hills run in a ridge or two (domes overlapping along a line) in the open ground.
 */
function placeDressing(d: Draft, rng: Rng, fl: Flavour): void {
  const crag = fl.crags;
  const nCrag = intIn(rng, crag.n[0], crag.n[1]);
  const crags: { c: P; r: number }[] = [];
  const tryCrag = (c: P, r: number): boolean => {
    if (!clearOf(d, c, r, { points: 10, roads: 5, forms: 5, plaza: 18, sp: 8, grass: 3, inside: 2 })) return false;
    if (crags.some((o) => dist(o.c, c) < o.r + r + 5)) return false;
    crags.push({ c, r });
    const h = q4(rangeIn(rng, crag.h[0], crag.h[1]));
    d.lifts.push({ circle: { x: c[0], z: c[1], r }, h, edge: Math.max(0.6, q4(h * crag.edge)), ragged: q4(Math.min(crag.ragged, r * 0.35)) });
    return true;
  };
  // cluster centres in open ground, then crags round them; the rest stray
  const centres: P[] = [];
  for (let k = 0; k < 60 && centres.length < Math.min(3, Math.ceil(nCrag / 3)); k++) {
    const c = qp(rangeIn(rng, -IH + 12, IH - 12), rangeIn(rng, -IH + 12, IH - 12));
    if (clearOf(d, c, 10, { points: 10, roads: 6, forms: 4, plaza: 14, sp: 6, grass: 2 }) && centres.every((o) => dist(o, c) > 40)) centres.push(c);
  }
  const clustered = Math.max(0, nCrag - 2);
  for (let k = 0; k < clustered * 25 && crags.length < clustered && centres.length > 0; k++) {
    const o = centres[k % centres.length]!;
    const dir = RING16[rng.int(16)]!;
    const rr = rangeIn(rng, 4, 20);
    tryCrag(qp(o[0] + dir[0] * rr, o[1] + dir[1] * rr), q4(rangeIn(rng, crag.r[0], crag.r[1])));
  }
  for (let k = 0; k < nCrag * 30 && crags.length < nCrag; k++) {
    tryCrag(qp(rangeIn(rng, -IH, IH), rangeIn(rng, -IH, IH)), q4(rangeIn(rng, crag.r[0], crag.r[1])));
  }
  for (const c of crags) d.forms.push({ shape: { kind: 'disc', c: c.c, r: c.r }, reach: 1, tag: 'crag' });

  const hillOk = (c: P, r: number): boolean => clearOf(d, c, r, { plaza: 14, forms: 2 }) && clearOf(d, c, r * 0.5, { points: 4, sp: 2 });
  const nHill = intIn(rng, fl.hills.n[0], fl.hills.n[1]);
  let made = 0;
  for (let k = 0; k < 40 && made < nHill; k++) {
    const r = intIn(rng, fl.hills.r[0], fl.hills.r[1]);
    const c = qp(rangeIn(rng, -IH, IH), rangeIn(rng, -IH, IH));
    if (!hillOk(c, r) || d.hills.some((o) => dist([o.x, o.z], c) < o.r + r * 0.6)) continue;
    const h = q4(rangeIn(rng, fl.hills.h[0], fl.hills.h[1]));
    d.hills.push({ x: c[0], z: c[1], r, h });
    made++;
    // a ridge: domes along a direction, each a little lower
    const dir = RING16[rng.int(16)]!;
    for (let j = 1, cur = c, cr = r, ch = h; j <= 3 && made < nHill + 3; j++) {
      const next = qp(cur[0] + dir[0] * cr * 0.85, cur[1] + dir[1] * cr * 0.85);
      cr = Math.max(fl.hills.r[0], Math.round(cr * 0.85));
      ch = q4(ch * 0.85);
      if (!hillOk(next, cr)) break;
      d.hills.push({ x: next[0], z: next[1], r: cr, h: ch });
      cur = next;
    }
  }
}

// ─── assembling a floor ──────────────────────────────────────────────────────

/** A floor's ZoneDef, sculpt and set-piece for one attempt (or the fallback). */
export interface DreamFloorDraft {
  readonly zone: ZoneDef;
  readonly sculpt: ZoneSculpt;
  /** the landforms the grammar laid (for the notes and the debug map) */
  readonly landforms: readonly string[];
}

function sourceOf(floor: DreamFloor): ZoneDef {
  return ZONES.find((z) => z.id === floor.source)!;
}

function placeName(z: ZoneDef): string {
  return z.name.startsWith('The ') ? `the ${z.name.slice(4)}` : z.name;
}

function loreFor(zoneId: ZoneId, at: SVec2, text: readonly string[]): LoreTabletDef {
  return { id: `${zoneId}.lore`, x: at[0], z: at[1], title: DREAM_LORE_TITLE, text };
}

function draftStratum(zoneId: ZoneId, floor: DreamFloor, attempt: number, fallback: boolean): DreamFloorDraft {
  const source = sourceOf(floor);
  const fl = FLAVOURS[source.biome];
  const rng = createRng(`dreamfloor:${zoneId}:${fallback ? 'fallback' : attempt}`);
  const frameRng = rng.fork(); const routeRng = rng.fork(); const formRng = rng.fork(); const grassRng = rng.fork(); const dressRng = rng.fork(); const textRng = rng.fork();
  const d = newDraft();
  const rot = frameRng.int(4);
  // the grammar: a primary landform and a secondary one, each the seeded pick first, then the biome's others in turn
  const primaries: Primary[] = fallback ? [] : frameRng.shuffle(fl.primary);
  const secondaries: Secondary[] = fallback ? [] : frameRng.shuffle(fl.secondary);
  const decor = secondaries[0] !== undefined && DECORATIONS.has(secondaries[0]) ? secondaries[0] : null;
  const decorEcho: 0 | 2 = frameRng.chance(0.5) ? 0 : 2;

  const sk = skeleton(d, routeRng, rot, decor, decorEcho);
  const lore = placeLore(sk);
  d.points.push({ p: sk.spawn, tag: 'spawn' }, { p: lore, tag: 'lore' }, { p: sk.echoes[0], tag: 'echo0' }, { p: sk.echoes[1], tag: 'echo1' }, { p: sk.echoes[2], tag: 'echo2' }, { p: sk.stair, tag: 'stair' });
  const setPiece = setPieceFor(zoneId);
  const sp = placeSetPiece(d, sk, SET_PIECE_EXTENT[setPiece], routeRng);

  const laid: string[] = [];
  const caches: (P | null)[] = [null, null];
  const decorate = (kind: Secondary, echo: 0 | 2): boolean => {
    const c = sk.echoes[echo];
    const ok = kind === 'stones' ? addStones(d, formRng, c, 11, 'stones') : kind === 'crater' ? addCrater(d, formRng, c) : addHollow(d, formRng, c);
    if (ok) laid.push(`${kind}@echo${echo}`);
    return ok;
  };
  const host = (kind: 'mesa' | 'lake' | 'terrace'): boolean => {
    if (kind === 'terrace') {
      const t = addTerrace(d, formRng, sk, fl);
      if (t === null) return false;
      if (caches[t.half] === null) caches[t.half] = t.at;
      laid.push(kind);
      return true;
    }
    const half: 0 | 1 = caches[0] === null ? (caches[1] === null && formRng.chance(0.5) ? 1 : 0) : 1;
    if (caches[half] !== null) return false;
    const at = kind === 'mesa' ? addMesa(d, formRng, sk, fl, half) : addLake(d, formRng, sk, fl, half);
    if (at === null) return false;
    caches[half] = at;
    laid.push(kind);
    return true;
  };
  // the decoration round an echo first (its echo already stands where it needs)
  let secondaryDone = decor !== null && decorate(decor, decorEcho);
  for (const kind of primaries) {
    let ok = false;
    switch (kind) {
      case 'stream': ok = addStream(d, formRng, sk); break;
      case 'ravine': ok = addRavine(d, formRng, sk, fl); break;
      case 'wall': ok = addWall(d, formRng, sk, fl); break;
      case 'moat': ok = addMoat(d, formRng); break;
      case 'chasmRing': ok = addChasmRing(d, formRng); break;
      case 'bowl': ok = addBowl(d, formRng); break;
      case 'stoneRing': ok = addStoneRing(d, formRng); break;
      case 'lake': case 'terrace': case 'mesa': ok = host(kind); break;
    }
    if (ok) {
      if (!HOSTS.has(kind)) laid.push(kind);
      break;
    }
  }
  // in turn: the hosts and the other decorations before the stones (they fit nearly anywhere)
  for (const kind of [...secondaries.filter((k) => k !== 'stones'), ...secondaries.filter((k) => k === 'stones')]) {
    if (secondaryDone) break;
    if (laid.some((l) => l.startsWith(kind))) continue;
    if (DECORATIONS.has(kind)) secondaryDone = kind !== decor && (decorate(kind, decorEcho) || decorate(kind, decorEcho === 0 ? 2 : 0));
    else secondaryDone = host(kind as 'mesa' | 'lake' | 'terrace');
  }
  // the grass along the roads, then the caches no landform holds (their trails keep out of the grass)
  for (const half of [0, 1] as const) {
    const at = caches[half];
    if (at !== null && at !== undefined) d.points.push({ p: at, tag: `cache${half}` });
  }
  placeGrass(d, grassRng, sk);
  for (const half of [0, 1] as const) {
    if (caches[half] !== null) continue;
    caches[half] = placeCacheTrail(d, formRng, sk, half);
    d.points.push({ p: caches[half], tag: `cache${half}` });
  }
  if (!fallback) placeDressing(d, dressRng, fl);

  // ── to the world ──
  const w = (p: P): SVec2 => turn(p, rot);
  const yaw = (y: number): number => Math.round((y + YAW_OF_U[rot]!) * 1e6) / 1e6 + 0;
  const roads: SculptRoad[] = d.roads.map((r) => ({ id: r.id, kind: r.kind, width: r.width, points: r.ctrl.map(w) }));
  const sculpt: ZoneSculpt = {
    rough: fallback ? 0.6 : fl.rough,
    ponds: 0,
    lifts: d.lifts.map((l) => ({
      ...l,
      ...(l.poly !== undefined ? { poly: l.poly.map(w) } : {}),
      ...(l.circle !== undefined ? { circle: (() => { const [x, z] = w([l.circle.x, l.circle.z]); return { x, z, r: l.circle.r }; })() } : {}),
      ...(l.line !== undefined ? { line: { points: l.line.points.map(w), width: l.line.width } } : {}),
    })),
    hills: d.hills.map((hl) => { const [x, z] = w([hl.x, hl.z]); return { x, z, r: hl.r, h: hl.h }; }),
    rivers: d.rivers.map((rv) => ({ ...rv, points: rv.points.map(w) })),
    lakes: d.lakes.map((lk) => ({ ...lk, poly: lk.poly.map(w) })),
    roads,
    grass: d.grass.map((g) => { const [x, z] = w([g.x, g.z]); return { x, z, rx: g.rx, rz: g.rz, yaw: yaw(g.yaw ?? 0) }; }),
    setPiece: (() => { const [x, z] = w(sp.c); return { x, z, yaw: yaw(sp.tilt) }; })(),
  };

  const echoes: TrainerDef[] = floor.echoes.map((e, n) => { const [x, z] = w(sk.echoes[n]!); return { ...e, x, z }; });
  const items: GroundItemDef[] = floor.caches.map((id, n) => { const [x, z] = w(caches[n]!); return { id: `${zoneId}.cache${n}`, x, z, item: id, qty: 1 }; });
  const [sx, sz] = w(sk.spawn);
  const [tx, tz] = w(sk.stair);
  const stair: WarpDef = { id: `${zoneId}.stair`, x: tx, z: tz, toX: sx, toZ: sz, label: DREAM_STAIR_LABEL };
  const text = [textRng.pick(DREAM_LORE_FIRST).replace('{place}', placeName(source)), textRng.pick(DREAM_LORE_SECOND)];
  const zone: ZoneDef = {
    id: zoneId,
    name: floor.name,
    kind: 'story',
    biome: source.biome,
    type: source.type,
    palette: source.palette,
    layoutSeed: fnv1a32(`${zoneId}#${fallback ? 'fallback' : attempt}`) >>> 0,
    signature: source.signature,
    spawn: { x: sx, z: sz },
    links: {},
    gate: null,
    encounterTable: floor.encounterTable?.id ?? null,
    npcs: [],
    trainers: echoes,
    items,
    lore: [loreFor(zoneId, w(lore), text)],
    warps: [stair],
    shop: null,
    healer: false,
    gym: null,
    storyRole: { 1: null, 2: null, 3: null },
    harvestState: 'thinning',
  };
  return { zone, sculpt, landforms: laid };
}

// ─── the Deep ────────────────────────────────────────────────────────────────

/** The Deep's ground (also a Giant Den chamber's, `denFloor.ts`): where its points stand and how it is sculpted. */
export interface SunkenArenaGround {
  readonly sculpt: ZoneSculpt;
  readonly spawn: readonly [number, number];
  readonly lore: readonly [number, number];
  readonly caches: readonly (readonly [number, number])[];
  readonly landforms: readonly string[];
}

/**
 * A terrace the road comes down from, a sunken arena round the boss point `DREAM_BOSS_POINT`, the maw behind it,
 * chasms and black pools about; every draw from `createRng(rngKey)`.
 */
export function sunkenArenaGround(rngKey: string, fallback: boolean): SunkenArenaGround {
  const rng = createRng(rngKey);
  const d = newDraft();
  const laid: string[] = [];
  const spawn: P = [0, -70];
  const wig = (): number => intIn(rng, -5, 5);
  const road = addRoad(d, 'road_down', 'road', ROAD_W, [[0, -84], spawn, qp(wig(), -56), qp(wig(), -42), qp(wig() * 0.6, -27), qp(0, -MOUTH_R)]);
  const side = rng.chance(0.5) ? 1 : -1;
  const cacheA: P = qp(side * 10, -54);
  const cacheB: P = qp(-side * 10, -30);
  const lore: P = qp(-side * 7, -63);
  const boss: P = [DREAM_BOSS_POINT.x, DREAM_BOSS_POINT.z];
  d.points.push({ p: spawn, tag: 'spawn' }, { p: lore, tag: 'lore' }, { p: cacheA, tag: 'cache0' }, { p: cacheB, tag: 'cache1' }, { p: boss, tag: 'boss' });
  void road;
  // the shelf the path comes down from, the sunken arena, the maw behind it
  const shelf: P[] = [[-130, -130], [130, -130]];
  for (let u = 130; u >= -130; u -= 26) shelf.push(qp(u, -42 + rangeIn(rng, -3, 3)));
  d.lifts.push({ poly: shelf, h: 4, edge: 2.6, ragged: 2 });
  d.forms.push({ shape: { kind: 'poly', pts: shelf }, reach: 4, tag: 'shelf' });
  d.lifts.push({ circle: { x: 0, z: 0, r: 30 }, h: -2.5, edge: 6, ragged: 1 });
  d.forms.push({ shape: { kind: 'disc', c: [0, 0], r: 30 }, reach: 4, tag: 'arena' });
  const ext = SET_PIECE_EXTENT.rift_maw;
  const maw: P = qp(intIn(rng, -4, 4), 47);
  d.sp = { c: maw, hu: ext.hw + 1.5, hv: ext.hd + 1.5 };
  laid.push('shelf', 'arena');
  if (!fallback) {
    // standing stones round the arena's rim (gaps where the path comes down and toward the maw)
    if (addStones(d, rng, [0, 0], 39, 'rim')) laid.push('rim stones');
    // chasms out from the arena (never north, where the path comes down, nor through the maw)
    const dirs = rng.shuffle([0, 1, 2, 6, 7, 8, 3, 5]);
    let made = 0;
    for (const k of dirs) {
      if (made >= 3) break;
      const [du, dv] = RING16[k]!;
      const pu = -dv; const pv = du;
      const line: P[] = [];
      for (const [r, j] of [[40, 0], [62, rangeIn(rng, -6, 6)], [88, rangeIn(rng, -9, 9)], [130, rangeIn(rng, -12, 12)]] as const) line.push(qp(du * r + pu * j, dv * r + pv * j));
      const width = intIn(rng, 6, 9);
      const pts = sampleSpline(line, 3).filter((p) => Math.abs(p[0]) < HALF && Math.abs(p[1]) < HALF);
      if (!clearAlong(d, pts, width / 2 + 3, { points: 8, roads: 6, sp: 4 })) continue;
      if (d.forms.some((f) => f.tag === 'chasm' && pts.some((p) => shapeDist(f.shape, p) < width + 10))) continue;
      d.lifts.push({ line: { points: line, width }, h: -9, edge: 2, ragged: 1.5 });
      d.forms.push({ shape: { kind: 'line', pts, hw: width / 2 }, reach: 3, tag: 'chasm' });
      made++;
    }
    if (made > 0) laid.push(`chasms×${made}`);
    for (let k = 0, pools = 0; k < 20 && pools < 2; k++) {
      const r = intIn(rng, 8, 12);
      const c = qp(rangeIn(rng, -70, 70), rangeIn(rng, -30, 70));
      const poly = blob(rng, c, r, 0.15);
      if (!clearAlong(d, poly, 6, { points: 10, roads: 4, forms: 6, sp: 5, inside: -2 })) continue;
      d.lakes.push({ poly, depth: 1.6, shore: 4, ragged: 1.5 });
      d.forms.push({ shape: { kind: 'poly', pts: poly }, reach: 6, tag: 'pool' });
      pools++;
      if (pools === 1) laid.push('pools');
    }
    placeDressing(d, rng, FLAVOURS.rift);
  }
  const sculpt: ZoneSculpt = {
    rough: fallback ? 0.6 : 1,
    ponds: 0,
    lifts: d.lifts,
    hills: d.hills,
    rivers: d.rivers,
    lakes: d.lakes,
    roads: d.roads.map((r) => ({ id: r.id, kind: r.kind, width: r.width, points: r.ctrl })),
    setPiece: { x: maw[0], z: maw[1], yaw: 0 },
  };
  return { sculpt, spawn, lore, caches: [cacheA, cacheB], landforms: laid };
}

function draftDeep(zoneId: ZoneId, floor: DreamFloor, day: DreamriftDay, attempt: number, fallback: boolean): DreamFloorDraft {
  const g = sunkenArenaGround(`dreamdeep:${zoneId}:${fallback ? 'fallback' : attempt}`, fallback);
  const { sculpt, spawn, lore } = g;
  const [cacheA, cacheB] = g.caches as readonly [readonly [number, number], readonly [number, number]];
  const bossName = SPECIES.find((s) => s.id === day.boss.species)?.name ?? day.boss.species;
  const zone: ZoneDef = {
    id: zoneId,
    name: floor.name,
    kind: 'story',
    biome: 'rift',
    type: null,
    palette: 'rift_rift',
    layoutSeed: fnv1a32(`${zoneId}#${fallback ? 'fallback' : attempt}`) >>> 0,
    signature: 'the_deep',
    spawn: { x: spawn[0], z: spawn[1] },
    links: {},
    gate: null,
    encounterTable: null,
    npcs: [],
    trainers: [],
    items: floor.caches.map((id, n) => { const at = n === 0 ? cacheA : cacheB; return { id: `${zoneId}.cache${n}`, x: at[0], z: at[1], item: id, qty: 1 }; }),
    lore: [loreFor(zoneId, lore, DREAM_LORE_DEEP.map((l) => l.replace('{boss}', bossName)))],
    warps: [],
    shop: null,
    healer: false,
    gym: null,
    storyRole: { 1: null, 2: null, 3: null },
    harvestState: 'thinning',
  };
  return { zone, sculpt, landforms: g.landforms };
}

// ─── validation, generation, memo ────────────────────────────────────────────

/**
 * What is wrong with a built floor ([] = it passes): the field's resolution, ≥ 45 % walkable, and every echo, cache,
 * the lore, the stair (and its target), every tall-grass patch centre and, in the Deep, the boss point reachable from
 * the spawn over walkable samples within the 3 m interaction range. `validate` runs the same check.
 */
export function dreamFloorProblems(zone: ZoneDef, surface: ZoneSurface): string[] {
  const out: string[] = [];
  const h = surface.heightfield;
  if (h.res !== ZONE_SIZE.story / h.step + 1) out.push(`heightfield res ${h.res}`);
  const wr = walkableRatio(h);
  if (wr < 0.45) out.push(`walkable ${(wr * 100).toFixed(1)}% < 45%`);
  const reach = walkableComponent(h, zone.spawn.x, zone.spawn.z);
  const target = (what: string, x: number, z: number): void => {
    if (!reachableWithin(h, reach, x, z, INTERACT_M)) out.push(`${what} (${x}, ${z}) is not reachable from the spawn`);
  };
  target('spawn', zone.spawn.x, zone.spawn.z);
  for (const t of zone.trainers) target(`echo ${t.id}`, t.x, t.z);
  for (const i of zone.items) target(`cache ${i.id}`, i.x, i.z);
  for (const l of zone.lore) target(`lore ${l.id}`, l.x, l.z);
  for (const w of zone.warps) { target(`warp ${w.id}`, w.x, w.z); target(`warp ${w.id} target`, w.toX, w.toZ); }
  surface.plan.grassPatches.forEach((g, k) => target(`grass ${k}`, Math.round(g.x * 100) / 100, Math.round(g.z * 100) / 100));
  if (zone.encounterTable !== null && surface.plan.grassPatches.length < 4) out.push(`only ${surface.plan.grassPatches.length} grass patches`);
  if (zone.encounterTable === null && zone.warps.length === 0) target('boss point', DREAM_BOSS_POINT.x, DREAM_BOSS_POINT.z);
  return out;
}

/** One generated floor: the zone, its sculpt, the built surface, and which attempt passed (`fallback`: none did). */
export interface DreamFloorBuild {
  readonly zone: ZoneDef;
  readonly sculpt: ZoneSculpt;
  readonly surface: ZoneSurface;
  /** 0..7: the attempt that passed; 8 with `fallback` */
  readonly attempt: number;
  readonly fallback: boolean;
  readonly landforms: readonly string[];
  /** what the last failed attempt got wrong (diagnostics; [] when attempt 0 passed) */
  readonly rejected: readonly string[];
  /** problems of the returned floor ([] unless even the fallback failed) */
  readonly problems: readonly string[];
}

/** One attempt's draft (`DREAM_FLOOR_ATTEMPTS` = the fallback), unvalidated: for diagnostics and the debug map. */
export function draftDreamFloor(id: ZoneId, attempt: number): DreamFloorDraft {
  const p = mustParseDreamZoneId(id);
  const day = dreamriftDay(p.dayKey);
  const floor = day.floors[p.floor]!;
  const fallback = attempt >= DREAM_FLOOR_ATTEMPTS;
  return floor.deep ? draftDeep(id, floor, day, attempt, fallback) : draftStratum(id, floor, attempt, fallback);
}

/** Generates and validates a floor (uncached; `dreamFloorBuild` memoises). Throws RangeError for a non-dream id. */
export function generateDreamFloor(id: ZoneId): DreamFloorBuild {
  const p = mustParseDreamZoneId(id);
  const day = dreamriftDay(p.dayKey);
  const floor = day.floors[p.floor]!;
  const setPiece = setPieceFor(id);
  let rejected: readonly string[] = [];
  for (let attempt = 0; attempt <= DREAM_FLOOR_ATTEMPTS; attempt++) {
    const fallback = attempt === DREAM_FLOOR_ATTEMPTS;
    const draft = floor.deep ? draftDeep(id, floor, day, attempt, fallback) : draftStratum(id, floor, attempt, fallback);
    const surface = buildZoneSurface(draft.zone, { sculpt: draft.sculpt, setPiece });
    const problems = dreamFloorProblems(draft.zone, surface);
    if (problems.length === 0 || fallback) {
      return { zone: draft.zone, sculpt: draft.sculpt, surface, attempt, fallback, landforms: draft.landforms, rejected, problems };
    }
    rejected = problems;
  }
  throw new Error('unreachable');
}

/** Dream surfaces kept at once: today's and yesterday's runs, four floors each. */
export const DREAM_FLOOR_LRU = 8;
const lru = new Map<string, DreamFloorBuild>();

/** The memoised floor (an LRU of `DREAM_FLOOR_LRU`, separate from the authored zones' cache). */
export function dreamFloorBuild(id: ZoneId): DreamFloorBuild {
  const hit = lru.get(id);
  if (hit !== undefined) {
    lru.delete(id);
    lru.set(id, hit);
    return hit;
  }
  const b = generateDreamFloor(id);
  lru.set(id, b);
  if (lru.size > DREAM_FLOOR_LRU) lru.delete(lru.keys().next().value!);
  return b;
}

/** The floor's ZoneDef: a story zone with the echoes, caches, lore and the stair placed (pure from the id). */
export function dreamZone(id: ZoneId): ZoneDef {
  return dreamFloorBuild(id).zone;
}

/** The floor's sculpt (what `buildZoneSurface` builds it with). */
export function dreamSculpt(id: ZoneId): ZoneSculpt {
  return dreamFloorBuild(id).sculpt;
}
