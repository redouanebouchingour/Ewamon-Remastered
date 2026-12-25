/**
 * The diorama occluder fade (IMPLEMENTATION-NOTES Part 5, audit M2-spawn-noon-9: at the Mirevale spawn the heart
 * tree's crown hid the player — 4.7 % of the player sharp in the mask shot).
 *
 * Every non-terrain library material (foliage cards, trunks, walls, roofs, props — not the triplanar ground layers, not
 * water) carries one `maskNode`: fragments inside a capsule around the segment camera → player chest, at least
 * `clearM` in front of the player, are discarded by an interleaved-gradient-noise dither, keeping `keep` of them at
 * full strength (TRAA resolves the pattern into a see-through canopy). Only render calls made with the scene camera
 * apply it: `pass` is a render-group uniform that is 1 for that camera and 0 for every other one, so shadow maps and
 * probes keep the full occluder. The inputs are uniforms written once per frame by the host (`setOcclusion`):
 * nothing is compiled or allocated at runtime; the programs carry the node from step 8 on.
 *
 * M3 independent review (R-all-6, R-all-9, R-saltmourn-3): the capsule alone left (a) the player under a crown — the
 * last 1.0 m of the segment was kept, and a pine crown that comes down to chest height stood in it (`maskCoverage
 * .player` 0.40–0.43) — and (b) tall foreground crowns, roofs and set-pieces between the camera and the focus that
 * miss the capsule but fill 20–45 % of the frame as DOF blur (and hid the shot-3 creature in saltmourn). Now `clearM`
 * is 0.35 m, and a second volume fades the FOREGROUND: fragments more than `fgNearM` in front of the focus (measured
 * horizontally toward the camera) and higher than `fgHeightM` above the followed feet, each edge eased over `fgRampM`.
 * Ground-level dressing, fences, bushes and lamp posts (≤ 3.2 m) in front of the focus stay; what is tall and in front
 * goes see-through. Everything behind the focus (the subject of every overworld shot) is untouched.
 *
 * 2026-10-25 (player report: "houses are see-through, their insides show"): the foreground volume had no bound beside or
 * below the sight line, so in a town every roof and upper wall between the camera and the player went see-through and
 * showed the hollow building and its floor, though it covered only the ground in front of the player on screen. It now
 * fades only what rises into the line of sight: no lower than `fgBelowM` under the camera → chest line at that point,
 * and within `fgSideM` of it sideways (horizontal), each eased over `fgRampM`. A crown or roof that stands over the
 * player or a creature beside them still fades.
 *
 * 2026-10-25 (player report: a dithered hole in the roofs and upper walls straight ahead in first person): the capsule and
 * the foreground volume are a third-person tool (the eye at the player's head has nothing between it and the player),
 * so the host passes strength 0 while the rig poses the eye in first person (`occlusionStrength`). Uniform only: the
 * same programs, no recompile on the toggle.
 *
 * 2026-12-24 (a stranger's review: "the camera saws trees in half"): the volumes above ask every fragment for itself, so a tree in
 * the way kept its trunk up to 3.2 m and a fringe of its crown. A tree now goes or stays as one: a scattered tree by where its foot
 * stands (`treeInWay`), the great tree of a town's square by the one flag the host eases (`stepStand`).
 *
 * 2026-12-25 (a walk through four towns: brick faded round a band of stone that did not, half a stall's roof was left in the air): so
 * does the landmark of a square (`stepMark`), whole or not at all, and so do the market stalls, lamp posts and gate legs next to the line (`stepAside`). And
 * what wears one of the ground's own surfaces fades like any other wall (terrainEdge.ts): it never did, so a boulder hid whoever
 * stood behind it.
 */
import { Vector3, Vector4 } from 'three/webgpu';
import type { Camera, Node, NodeBuilder, UniformNode } from 'three/webgpu';
import { Fn, attribute, bool, clamp, dot, float, fract, length, max, mix, positionWorld, renderGroup, screenCoordinate, smoothstep, step, uniform, varying, vec2, vec4 } from 'three/tsl';
import { passUniform } from '../perPass.js';

export const OCCLUSION = Object.freeze({
  /** Capsule radius (m) of the full fade, and where it has eased out. */
  innerM: 1.2, outerM: 1.8,
  /** The adventure view's camera is 6 to 14 m away, not 20 to 34: the same radius would cut half a market stall out of the picture. */
  adventureRadius: 0.5,
  /**
   * Occluders this close to the player (m, along the segment) are kept: the player's own surroundings stay. 1.0 until
   * the M3 review (R-all-6: a crown reaching down to chest height in that last metre stippled the player).
   */
  clearM: 0.35,
  /** Foreground volume (M3 review R-all-9): this far in front of the focus toward the camera (m, horizontal) … */
  fgNearM: 2.0,
  /** … and this high above the followed feet (m) … */
  fgHeightM: 3.2,
  /** … and within this of the camera → chest line sideways (m, horizontal; 2026-10-25, see the header) … */
  fgSideM: 3.5,
  /** … and no lower than this under that line (m; a creature beside the player stands lower than the chest) … */
  fgBelowM: 1.0,
  /** … each edge eased over this (m). */
  fgRampM: 1.0,
  /** The segment ends this far above the followed feet (the chest). */
  chestM: 0.9,
  /**
   * Nothing below this over the followed feet is cut, eased in over `floorRampM` (m): the adventure view's line to the chest
   * runs so low that the plaza under the player's own feet (a prop surface, not terrain) lay inside the capsule.
   */
  floorM: 0.3, floorRampM: 0.5,
  /** Share of the occluding fragments kept at full strength (the audit asks for ≤ 20 % coverage). */
  keep: 0.125,
  /**
   * A tree goes as one when it stands between the lens and the player, `laneM` of the line sideways where the line passes its crown and
   * `trunkM` where it passes under it (the crown begins `crownM` over the foot, at the tree's scale), from `lanePlayerM` before the
   * player on. One whose top (`topM`) stays under the line hides nobody.
   */
  laneM: 2.9, trunkM: 0.9, crownM: [1.1, 2.2] as const, topM: 8, lanePlayerM: 0.7, laneRampM: 0.25,
  /** The great tree of a square (a set piece): its crown's radius, and its bole's; the planter it stands in stays. It is gone in `standMs`. */
  standM: 8.5, standBoleM: 2.2, standCrownM: 4.6, standHangM: 5, standFromM: 1.3, standMs: 260,
  /**
   * A landmark goes as one (in `asideMs`) when the line to the player crosses its solid, or the lens is within its reach; what stands
   * lower than `markFootM` over its foot stays, so one sees where it was. The last `asideNearM` before the player are not asked about:
   * whoever leans on a wall is not behind it. A stall, a lamp post or the
   * leg of a gate likewise, from `stallFootM` up to `stallOverM` over its height.
   */
  markFootM: 0.55, markSlackM: 0.12, asideNearM: 0.6, asideMs: 220, stallFootM: 0.12, stallOverM: 0.6,
  /** Foliage: gone within this of the lens (m), a whole tree when its foot is within `treeM` of it (horizontal); and the part of the fade its band is squeezed into. */
  lensM: 2.4, lensRampM: 0.5, treeM: 5.6, treeRampM: 0.3, treeFromM: 1.8, mergedM: 5.5, leafFrom: 0.35, leafTo: 0.6,
});

export interface OcclusionUniforms {
  readonly from: UniformNode<'vec3', Vector3>;
  readonly to: UniformNode<'vec3', Vector3>;
  /** Segment parameter past which nothing is cut (1 − clearM / |segment|). */
  readonly tCut: UniformNode<'float', number>;
  /** 0 … 1 (the host fades it out as a battle / inspector shot blends in). */
  readonly strength: UniformNode<'float', number>;
  /** Scale of the capsule's radius (1 in the diorama, `adventureRadius` in the adventure view). */
  readonly radius: UniformNode<'float', number>;
  /** The great tree of the loaded zone's square: its foot (x, y, z) and how far it is gone, 0..1 (`stepStand`). */
  readonly stand: UniformNode<'vec4', Vector4>;
  /** The landmark of the loaded zone: its place and turn (x, z, cos, sin of its yaw) … */
  readonly markAt: UniformNode<'vec4', Vector4>;
  /** … its reach (half extents, m), the height from which it goes (m), and how far it is gone, 0..1 (`stepMark`; −1 = never whole). */
  readonly markBox: UniformNode<'vec4', Vector4>;
  /** The stalls, lamp posts and gate legs nearest to the line, `ASIDE_SLOTS` of them: x, z, its reach (m), and how far it is gone, 0..1 (`stepAside`). */
  readonly aside: readonly UniformNode<'vec4', Vector4>[];
  /** How high each stands over the player's feet, with what is on it (m): a gate's leg goes, the tower on it stays. */
  readonly asideTop: UniformNode<'vec3', Vector3>;
  /** 1 while the scene camera renders, 0 in every other render call (shadow maps, probes). */
  readonly pass: UniformNode<'float', number>;
}

/** How many stalls, posts and legs can be gone at once: under the Great Gate the line to the player runs past two or three of its legs. */
export const ASIDE_SLOTS = 3;

/** Host-side state of the fade: which camera's render calls apply it. */
export interface OcclusionState extends OcclusionUniforms { camera: Camera | null }

export function createOcclusionUniforms(): OcclusionState {
  const state = { camera: null as Camera | null } as OcclusionState;
  const pass = uniform(0).setGroup(renderGroup).onRenderUpdate((frame: { camera?: Camera | null }) => (state.camera !== null && frame.camera === state.camera ? 1 : 0));
  Object.assign(state, {
    from: passUniform(new Vector3()).setName('ewaOccFrom'),
    to: passUniform(new Vector3()).setName('ewaOccTo'),
    tCut: passUniform(0).setName('ewaOccCut'),
    strength: passUniform(0).setName('ewaOccStrength'),
    radius: passUniform(1).setName('ewaOccRadius'),
    stand: passUniform(new Vector4(NOWHERE, 0, NOWHERE, 0)).setName('ewaOccStand'),
    markAt: passUniform(new Vector4(NOWHERE, NOWHERE, 1, 0)).setName('ewaOccMarkAt'),
    markBox: passUniform(new Vector4(0, 0, 0, -1)).setName('ewaOccMarkBox'),
    aside: Array.from({ length: ASIDE_SLOTS }, (_, k) => passUniform(new Vector4(NOWHERE, NOWHERE, 0, 0)).setName(`ewaOccAside${k}`)),
    asideTop: passUniform(new Vector3()).setName('ewaOccAsideTop'),
    pass: (pass as UniformNode<'float', number>).setName('ewaOccPass'),
  });
  return state;
}

/** Per frame: the camera position, the followed feet and the fade strength (0 turns it off). Zero allocation. */
export function setOcclusion(u: OcclusionUniforms, camera: Vector3, feet: Vector3, strength: number, adventure = 0): void {
  u.radius.value = 1 + (OCCLUSION.adventureRadius - 1) * Math.min(1, Math.max(0, adventure));
  u.from.value.copy(camera);
  u.to.value.set(feet.x, feet.y + OCCLUSION.chestM, feet.z);
  const len = u.from.value.distanceTo(u.to.value);
  u.tCut.value = len > OCCLUSION.clearM ? 1 - OCCLUSION.clearM / len : 0;
  u.strength.value = Number.isFinite(strength) ? Math.min(1, Math.max(0, strength)) : 0;
}

/**
 * The fade strength the host writes per frame: 1 in the diorama, eased out as a battle / inspector shot blends in
 * (`shotBlend` 0 … 1), and 0 while the eye is in first person (nothing stands between it and the player).
 */
export function occlusionStrength(shotBlend: number, firstPerson: boolean): number {
  return firstPerson ? 0 : 1 - shotBlend;
}

/** A scatter draw's last matrix row (zone/instancing.ts `SCATTER_MATRIX_ROWS`; not imported: that file reads this library). */
const SCATTER_FOOT = 'ewaInstM3';
const SCATTER_UP = 'ewaInstM1';
/** The trees' marker (zone/instancing.ts `SCATTER_TREE_ATTRIBUTE`). */
const TREE = 'ewaTree';
const hasAttribute = (b: NodeBuilder, n: string): boolean => (b as unknown as { hasGeometryAttribute(n: string): boolean }).hasGeometryAttribute(n);

/** The line from the lens to the player's chest as the host wrote it. */
export interface SightLine { readonly from: Readonly<Vector3>; readonly to: Readonly<Vector3> }

const ramp01 = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** 0..1: how far a tree with its foot at (x, y, z), `scale` tall, is gone (the shader's own rule, for tests and the great tree). */
export function treeInWay(l: SightLine, x: number, y: number, z: number, scale = 1): number {
  const O = OCCLUSION; const r = O.laneRampM;
  const cx = l.from.x - l.to.x; const cz = l.from.z - l.to.z; const len = Math.max(1e-3, Math.hypot(cx, cz));
  const fx = x - l.to.x; const fz = z - l.to.z;
  const along = (fx * cx + fz * cz) / len; const side = Math.abs(fx * cz - fz * cx) / len;
  const line = l.to.y + (l.from.y - l.to.y) * Math.min(1, Math.max(0, along / len)) - y;
  const lane = O.trunkM + (O.laneM - O.trunkM) * ramp01(O.crownM[0], O.crownM[1], line / Math.max(0.05, scale));
  const between = ramp01(O.lanePlayerM - r, O.lanePlayerM, along) * (1 - ramp01(len, len + r, along));
  const inLane = between * (1 - ramp01(lane, lane + r, side)) * (1 - ramp01(O.topM * scale, O.topM * scale + 1, line));
  return Math.max(inLane, 1 - ramp01(O.treeM, O.treeM + O.treeRampM, Math.hypot(x - l.from.x, z - l.from.z)));
}

/** The same in the vertex stage: one answer for the whole tree. */
function treeGone(u: OcclusionUniforms): Node<'float'> {
  const O = OCCLUSION; const r = O.laneRampM;
  const foot = attribute(SCATTER_FOOT, 'vec4') as unknown as Node<'vec4'>; const scale = max(length((attribute(SCATTER_UP, 'vec4') as unknown as Node<'vec4'>).xyz), float(0.05));
  const cam = vec2(u.from.x.sub(u.to.x), u.from.z.sub(u.to.z)); const len = max(length(cam), float(1e-3)); const dir = cam.div(len);
  const flat = vec2(foot.x.sub(u.to.x), foot.z.sub(u.to.z));
  const along = dot(flat, dir); const side = flat.x.mul(dir.y).sub(flat.y.mul(dir.x)).abs();
  const line = mix(u.to.y, u.from.y, clamp(along.div(len), 0, 1)).sub(foot.y);
  const lane = mix(float(O.trunkM), float(O.laneM), smoothstep(O.crownM[0], O.crownM[1], line.div(scale)));
  const between = smoothstep(O.lanePlayerM - r, O.lanePlayerM, along).mul(float(1).sub(smoothstep(len, len.add(r), along)));
  const top = scale.mul(O.topM);
  const inLane = between.mul(float(1).sub(smoothstep(lane, lane.add(r), side))).mul(float(1).sub(smoothstep(top, top.add(1), line)));
  const atLens = float(1).sub(smoothstep(O.treeM, O.treeM + O.treeRampM, length(foot.xz.sub(vec2(u.from.x, u.from.z)))));
  return varying(max(inLane, atLens), 'vTreeGone') as unknown as Node<'float'>;
}

/** 0..1 in the vertex stage: this belongs to the great tree (not a scatter draw): its bark, and its leaves within the crown's reach. */
function inStand(u: OcclusionUniforms, foliage: 'leaf' | 'bark'): Node<'float'> {
  const O = OCCLUSION; const s = u.stand;
  const own = step(length(positionWorld.xz.sub(vec2(s.x, s.z))), float(O.standM));
  return varying(foliage === 'bark' ? own : own.mul(step(float(O.standFromM), positionWorld.y.sub(s.y))), 'vInStand') as unknown as Node<'float'>;
}

/** In the vertex stage: this belongs to the zone's landmark (0..1; what hangs from the great tree counts as such), to a stall by the line (0..1), how far that is gone (0..1) and how high it stands (m). */
function inMark(u: OcclusionUniforms): Node<'vec4'> {
  const a = u.markAt; const dx = positionWorld.x.sub(a.x); const dz = positionWorld.z.sub(a.y);
  const mark = step(dx.mul(a.z).sub(dz.mul(a.w)).abs(), u.markBox.x).mul(step(dx.mul(a.w).add(dz.mul(a.z)).abs(), u.markBox.y));
  const tops = [u.asideTop.x, u.asideTop.y, u.asideTop.z] as const; let [by, gone, top]: Node<'float'>[] = [float(0), float(0), float(0)] as unknown as Node<'float'>[];
  for (const [k, a1] of u.aside.entries()) {
    const own = step(length(positionWorld.xz.sub(a1.xy)), a1.z);
    by = max(by!, own) as unknown as Node<'float'>; gone = max(gone!, own.mul(a1.w)) as unknown as Node<'float'>; top = max(top!, own.mul(tops[k]!)) as unknown as Node<'float'>;
  }
  return varying(vec4(mark, by!, gone!, top!), 'vInMark') as unknown as Node<'vec4'>;
}

/** Where the great tree of a zone without one stands (m): past every zone. */
const NOWHERE = 1e6;

/** Per frame: the great tree at `at` (its foot; null = none) steps aside while its bole is before the lens or the lens is in its crown. */
export function stepStand(u: OcclusionUniforms, at: Readonly<Vector3> | null, dtMs: number): void {
  const s = u.stand.value;
  if (at === null) { s.set(NOWHERE, 0, NOWHERE, 0); return; }
  const l: SightLine = { from: u.from.value, to: u.to.value };
  const O = OCCLUSION;
  const cx = l.from.x - l.to.x; const cz = l.from.z - l.to.z; const len2 = Math.max(1e-6, cx * cx + cz * cz);
  const t = Math.min(1, Math.max(0, ((at.x - l.to.x) * cx + (at.z - l.to.z) * cz) / len2));
  const off = Math.hypot(l.to.x + cx * t - at.x, l.to.z + cz * t - at.z);
  // once gone it waits until the line is well clear: a step to and fro does not blink it
  const slack = s.w > 0.5 ? 0.5 : 0;
  const inCrown = Math.hypot(l.from.x - at.x, l.from.z - at.z) < O.standCrownM + slack && l.from.y - at.y > O.crownM[1];
  const inWay = u.strength.value > 0.5 && (inCrown || off < O.standBoleM + slack);
  const step1 = (Number.isFinite(dtMs) && dtMs > 0 ? dtMs : 0) / O.standMs;
  s.set(at.x, at.y, at.z, Math.min(1, Math.max(0, s.w + (inWay ? step1 : -step1))));
}

/** A landmark as the host knows it: its foot, its turn, how far it reaches (half extents, m), its solid (null: one walks under it) and its top. */
export interface Landmark { readonly x: number; readonly y: number; readonly z: number; readonly yaw: number; readonly reach: readonly [number, number]; readonly solid: readonly [number, number] | null; readonly top: number }

/** The share of the line p + t·d (t in 0..1) inside the box ±hx, ±hz; null when it misses. */
function through2(px: number, pz: number, dx: number, dz: number, hx: number, hz: number): readonly [number, number] | null {
  let a = 0; let b = 1;
  for (const [p, d, h] of [[px, dx, hx], [pz, dz, hz]] as const) {
    if (Math.abs(d) < 1e-9) { if (Math.abs(p) > h) return null; continue; }
    const q = (-h - p) / d; const r = (h - p) / d;
    a = Math.max(a, Math.min(q, r)); b = Math.min(b, Math.max(q, r));
  }
  return a < b ? [a, b] : null;
}

/** Whether the landmark stands between the lens and the player. */
export function markInWay(l: SightLine, m: Landmark, slack = 0): boolean {
  if (m.solid === null) return false;
  const c = Math.cos(m.yaw); const s = Math.sin(m.yaw);
  const at = (x: number, z: number): [number, number] => { const dx = x - m.x; const dz = z - m.z; return [dx * c - dz * s, dx * s + dz * c]; };
  const [px, pz] = at(l.to.x, l.to.z); const [cx, cz] = at(l.from.x, l.from.z);
  if (Math.abs(cx) < m.reach[0] + slack && Math.abs(cz) < m.reach[1] + slack && l.from.y < m.y + m.top) return true;
  const len = Math.hypot(cx - px, cz - pz); if (len < OCCLUSION.asideNearM) return false;
  const k = OCCLUSION.asideNearM / len; const [sx, sz] = [px + (cx - px) * k, pz + (cz - pz) * k];
  const e = OCCLUSION.markSlackM + slack;
  const hit = through2(sx, sz, cx - sx, cz - sz, m.solid[0] + e, m.solid[1] + e);
  return hit !== null && l.to.y + (l.from.y - l.to.y) * (k + (1 - k) * hit[0]) < m.y + m.top;
}

const eased = (now: number, on: boolean, dtMs: number, ms: number): number => Math.min(1, Math.max(0, now + ((on ? 1 : -1) * (Number.isFinite(dtMs) && dtMs > 0 ? dtMs : 0)) / ms));

/** Per frame: the zone's landmark (null = none) steps aside while it stands in the way. A square with a great tree has that for a landmark: what hangs from it goes with it. */
export function stepMark(u: OcclusionUniforms, m: Landmark | null, dtMs: number): void {
  const a = u.markAt.value; const b = u.markBox.value; const O = OCCLUSION; const tree = u.stand.value;
  if (tree.x < NOWHERE / 2) { a.set(tree.x, tree.z, 1, 0); b.set(O.standHangM, O.standHangM, tree.y + O.standFromM, tree.w); return; }
  if (m === null) { a.set(NOWHERE, NOWHERE, 1, 0); b.set(0, 0, 0, -1); return; }
  a.set(m.x, m.z, Math.cos(m.yaw), Math.sin(m.yaw));
  const gone = Math.max(0, b.w);
  b.set(m.reach[0], m.reach[1], m.y + O.markFootM, m.solid === null ? -1 : eased(gone, u.strength.value > 0.5 && markInWay({ from: u.from.value, to: u.to.value }, m, gone > 0.5 ? 0.35 : 0), dtMs, O.asideMs));
}

/** `stepAside`'s own notes: the nearest to the line (index in the list, metres off it). */
const NEAREST = { at: new Array<number>(ASIDE_SLOTS).fill(-1), off: new Array<number>(ASIDE_SLOTS).fill(Infinity) };

/**
 * Per frame: of the zone's stalls, lamp posts and gates' legs (x, z, radius, reach, height; five numbers each) the `ASIDE_SLOTS` nearest to the
 * line, and which of them go. One that is gone keeps its place until it is back.
 */
export function stepAside(u: OcclusionUniforms, list: readonly number[], dtMs: number): void {
  const f = u.from.value; const t = u.to.value; const O = OCCLUSION; const N = NEAREST; const on = u.strength.value > 0.5;
  const len2 = Math.max(1e-6, (f.x - t.x) ** 2 + (f.z - t.z) ** 2); const near = Math.min(1, O.asideNearM / Math.sqrt(len2));
  // how far (m) the line passes the thing by (below 0: through it); 100 more when it passes over it, for that hides nobody
  const by = (i: number): number => {
    const k = Math.min(1, Math.max(near, ((list[i]! - t.x) * (f.x - t.x) + (list[i + 1]! - t.z) * (f.z - t.z)) / len2));
    return Math.hypot(t.x + (f.x - t.x) * k - list[i]!, t.z + (f.z - t.z) * k - list[i + 1]!) - list[i + 2]! + ((f.y - t.y) * k + O.chestM < list[i + 4]! ? 0 : 100);
  };
  N.at.fill(-1); N.off.fill(Infinity);
  for (let i = 0; i + 4 < list.length; i += 5) {
    let d = by(i); let n = i;
    for (let k = 0; k < ASIDE_SLOTS; k++) if (d < N.off[k]!) { const [d1, n1] = [N.off[k]!, N.at[k]!]; N.off[k] = d; N.at[k] = n; d = d1; n = n1; }
  }
  const holds = (v: Vector4, i: number): boolean => i >= 0 && list[i] === v.x && list[i + 1] === v.y;
  for (const [k, slot] of u.aside.entries()) {
    const v = slot.value; let own = Infinity;
    if (v.w <= 0 && !N.at.some((i) => holds(v, i))) {                 // free: the nearest that has no place yet
      const i = N.at.find((q) => q >= 0 && !u.aside.some((o) => holds(o.value, q)));
      if (i === undefined) { v.set(NOWHERE, NOWHERE, 0, 0); continue; }
      v.set(list[i]!, list[i + 1]!, list[i + 3]!, 0); u.asideTop.value.setComponent(k, list[i + 4]! + O.stallOverM);
    }
    for (let i = 0; i + 4 < list.length; i += 5) if (holds(v, i)) { own = by(i); break; }
    v.w = eased(v.w, on && own < (v.w > 0.5 ? 0.3 : 0), dtMs, O.asideMs);
  }
}

/**
 * 0..1: the fragment belongs to a scattered tree whose foot is right by the lens. Leaves of a merged thicket (the trees over a
 * pocket's mound) have no foot: they go by their own distance, `mergedM`. 0 on everything else.
 */
function treeAtLens(u: OcclusionUniforms, bark: boolean): Node<'float'> {
  return Fn((_i: unknown, b: NodeBuilder) => {
    if (!hasAttribute(b, SCATTER_FOOT)) {
      return bark ? float(0) : float(1).sub(smoothstep(float(OCCLUSION.mergedM), float(OCCLUSION.mergedM + OCCLUSION.treeRampM), length(positionWorld.sub(u.from))));
    }
    const foot = attribute(SCATTER_FOOT, 'vec4') as unknown as Node<'vec4'>;
    const by = float(1).sub(smoothstep(float(OCCLUSION.treeM), float(OCCLUSION.treeM + OCCLUSION.treeRampM), length(foot.xz.sub(vec2(u.from.x, u.from.z)))));
    return bark ? by : by.mul(step(float(OCCLUSION.treeFromM), positionWorld.y.sub(foot.y)));
  }, 'float')() as unknown as Node<'float'>;
}

/**
 * The mask node: true keeps the fragment. `foliage` (leaves, bark, the snow on a bough; 2026-12-24): what is in the way is gone,
 * not see-through. A crown is many layers deep, so an eighth of its fragments still filled the picture with a dither pattern;
 * its fade is squeezed into a narrow band and nothing is kept past it. Near the lens a scattered tree goes as a whole: its
 * instance says where it stands, so no slice of a crown is left hanging where the cut runs (`treeM`; what stands lower than
 * `treeFromM` over its foot, a bush or grass, only goes right before the lens, `lensM`).
 * `glow` (2026-12-25): a lantern on its line, a lit pane. It fades where a wall fades, but nothing of it is kept: an eighth of what shines is a ball of dots in the air.
 */
export function occlusionKeep(u: OcclusionUniforms, what: false | 'leaf' | 'bark' | 'glow' = false): Node<'bool'> {
  return Fn((_i: unknown, b: NodeBuilder) => keepFor(u, what, b), 'bool')() as unknown as Node<'bool'>;
}

/** The same inside another `Fn`, for the geometry `b` builds. */
export function keepFor(u: OcclusionUniforms, what: false | 'leaf' | 'bark' | 'glow', b: NodeBuilder): Node<'bool'> {
  const foliage = what === 'glow' ? false : what;
  /** The fade of what is no leaf and no bark. */
  const partly = (k: Node<'float'>): Node<'float'> => (what === 'glow' ? smoothstep(OCCLUSION.leafFrom, OCCLUSION.leafTo, k) : k.mul(1 - OCCLUSION.keep)) as unknown as Node<'float'>;
  const tree = hasAttribute(b, TREE);   // a trunk of iron or char is a trunk
  const ign = fract(float(52.9829189).mul(fract(dot(screenCoordinate.xy, vec2(0.06711056, 0.00583715)))));
  const on = u.strength.mul(u.pass);
  const through = (asked: Node<'bool'>, cut: Node<'float'>): Node<'bool'> =>
    on.greaterThan(0).and(asked).select(ign.greaterThanEqual(cut.mul(on).mul(1.001)), bool(true)) as unknown as Node<'bool'>;
  // a scattered tree goes or stays as one: its trunk asks nothing else, its leaves also part right on the line and at the lens
  const gone = tree ? treeGone(u) : null;
  if (gone !== null && foliage !== 'leaf') return through(gone.greaterThan(0), gone);
  const ab = u.to.sub(u.from);
  const rel = positionWorld.sub(u.from);
  const t = clamp(dot(rel, ab).div(max(dot(ab, ab), float(1e-4))), 0, 1);
  const d = length(rel.sub(ab.mul(t)));
  const inside = float(1).sub(smoothstep(u.radius.mul(OCCLUSION.innerM), u.radius.mul(OCCLUSION.outerM), d));
  const before = float(1).sub(smoothstep(u.tCut.sub(0.02), u.tCut, t));
  const height = positionWorld.y.sub(u.to.y.sub(OCCLUSION.chestM));
  const lifted = smoothstep(float(OCCLUSION.floorM), float(OCCLUSION.floorM + OCCLUSION.floorRampM), height);
  const onLine = inside.mul(before).mul(lifted);
  const bubble = float(1).sub(smoothstep(float(OCCLUSION.lensM), float(OCCLUSION.lensM + OCCLUSION.lensRampM), length(rel)));
  if (gone !== null) {
    const near = max(bubble, gone);
    return through(t.lessThan(1).or(near.greaterThan(0)), max(smoothstep(OCCLUSION.leafFrom, OCCLUSION.leafTo, onLine), near));
  }
  // M3 review R-all-9: the foreground volume — in front of the focus (horizontally toward the camera) and tall
  const toCam = vec2(u.from.x.sub(u.to.x), u.from.z.sub(u.to.z));
  const dirC = toCam.div(max(length(toCam), float(1e-3)));
  const flat = vec2(positionWorld.x.sub(u.to.x), positionWorld.z.sub(u.to.z));
  const along = dot(flat, dirC);
  const side = flat.x.mul(dirC.y).sub(flat.y.mul(dirC.x)).abs(); // horizontal distance off the line
  const lineY = u.to.y.add(u.from.y.sub(u.to.y).mul(clamp(along.div(max(length(toCam), float(1e-3))), 0, 1)));
  const ramp = float(OCCLUSION.fgRampM);
  const fg = smoothstep(float(OCCLUSION.fgNearM), float(OCCLUSION.fgNearM).add(ramp), along)
    .mul(smoothstep(float(OCCLUSION.fgHeightM), float(OCCLUSION.fgHeightM).add(ramp), height))
    .mul(float(1).sub(smoothstep(float(OCCLUSION.fgSideM), float(OCCLUSION.fgSideM).add(ramp), side)))
    .mul(float(1).sub(smoothstep(float(OCCLUSION.fgBelowM), float(OCCLUSION.fgBelowM).add(ramp), lineY.sub(positionWorld.y))));
  const atLens = max(bubble, treeAtLens(u, foliage === 'bark'));
  const merged = !hasAttribute(b, SCATTER_FOOT);
  // the landmark and the stall by the line go whole or stay whole (host flags), with the leaves and the cloth on them
  const own = merged ? inMark(u) : vec4(0, 0, 0, 0); const mark = own.x.greaterThan(0.5).and(positionWorld.y.greaterThan(u.markBox.z)); const solid = mark.and(u.markBox.w.greaterThanEqual(0));
  const stall = own.y.greaterThan(0.5).and(height.greaterThan(OCCLUSION.stallFootM)).and(height.lessThan(own.w));
  const whole = max(solid.select(u.markBox.w, float(0)), stall.select(own.z, float(0)));
  if (foliage === false && merged) {
    const line = partly(max(onLine, mark.select(float(0), fg)) as unknown as Node<'float'>);   // of a landmark one walks under, only the legs are asked
    return through(t.lessThan(1).or(whole.greaterThan(0)) as unknown as Node<'bool'>, max(solid.or(stall).select(float(0), line), whole) as unknown as Node<'float'>);
  }
  const inTheWay = max(onLine, fg);
  // foliage goes entirely; anything else keeps its eighth, except a scattered log at the lens
  const cut = foliage !== false ? max(smoothstep(OCCLUSION.leafFrom, OCCLUSION.leafTo, inTheWay), atLens) : max(partly(inTheWay as unknown as Node<'float'>), treeAtLens(u, true));
  // Most of a picture lies behind the player, and nothing there is ever in the way: `t` is 1 past the end of the line, where the
  // capsule and the foreground volume both end (the volume stands above and before the feet, so its `t` is below 1), and only
  // what is right by the lens is left to ask about. One look at `t` spares those pixels all of the above.
  const asked = t.lessThan(1).or(atLens.greaterThan(0)) as unknown as Node<'bool'>;
  if (foliage === false || !merged) return through(asked, cut);
  // the great tree of a square answers to the host's one flag, whole
  const stand = inStand(u, foliage).greaterThan(0.5);
  return through(asked.or(stand).or(whole.greaterThan(0)) as unknown as Node<'bool'>, max(stand.select(u.stand.w, cut), whole) as unknown as Node<'float'>);
}
