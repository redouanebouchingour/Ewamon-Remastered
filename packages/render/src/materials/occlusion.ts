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
 */
import { Vector3, Vector4 } from 'three/webgpu';
import type { Camera, Node, NodeBuilder, UniformNode } from 'three/webgpu';
import { Fn, attribute, bool, clamp, dot, float, fract, length, max, mix, positionWorld, renderGroup, screenCoordinate, smoothstep, step, uniform, varying, vec2 } from 'three/tsl';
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
  /** 1 while the scene camera renders, 0 in every other render call (shadow maps, probes). */
  readonly pass: UniformNode<'float', number>;
}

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

/**
 * 0..1 in the vertex stage: this belongs to the great tree (a set piece, not a scatter draw). Its bark and its leaves within the
 * crown's reach, and whatever hangs from its limbs; the stone it stands in does not.
 */
function inStand(u: OcclusionUniforms, foliage: false | 'leaf' | 'bark'): Node<'float'> {
  const O = OCCLUSION; const s = u.stand;
  const r = length(positionWorld.xz.sub(vec2(s.x, s.z)));
  const own = step(r, float(foliage === false ? O.standHangM : O.standM));
  return varying(foliage === 'bark' ? own : own.mul(step(float(O.standFromM), positionWorld.y.sub(s.y))), 'vInStand') as unknown as Node<'float'>;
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
 */
export function occlusionKeep(u: OcclusionUniforms, foliage: false | 'leaf' | 'bark' = false): Node<'bool'> {
  return Fn((_i: unknown, b: NodeBuilder) => keepFor(u, foliage, b), 'bool')() as unknown as Node<'bool'>;
}

/** The same inside another `Fn`, for the geometry `b` builds. */
export function keepFor(u: OcclusionUniforms, foliage: false | 'leaf' | 'bark', b: NodeBuilder): Node<'bool'> {
  const tree = foliage !== false && hasAttribute(b, TREE);
  const ign = fract(float(52.9829189).mul(fract(dot(screenCoordinate.xy, vec2(0.06711056, 0.00583715)))));
  const on = u.strength.mul(u.pass);
  const through = (asked: Node<'bool'>, cut: Node<'float'>): Node<'bool'> =>
    on.greaterThan(0).and(asked).select(ign.greaterThanEqual(cut.mul(on).mul(1.001)), bool(true)) as unknown as Node<'bool'>;
  // a scattered tree goes or stays as one: its trunk asks nothing else, its leaves also part right on the line and at the lens
  const gone = tree ? treeGone(u) : null;
  if (gone !== null && foliage === 'bark') return through(gone.greaterThan(0), gone);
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
  const inTheWay = max(onLine, fg);
  const atLens = max(bubble, treeAtLens(u, foliage === 'bark'));
  // foliage goes entirely; anything else keeps its eighth, except a scattered log at the lens
  const cut = foliage !== false ? max(smoothstep(OCCLUSION.leafFrom, OCCLUSION.leafTo, inTheWay), atLens) : max(inTheWay.mul(1 - OCCLUSION.keep), treeAtLens(u, true));
  // Most of a picture lies behind the player, and nothing there is ever in the way: `t` is 1 past the end of the line, where the
  // capsule and the foreground volume both end (the volume stands above and before the feet, so its `t` is below 1), and only
  // what is right by the lens is left to ask about. One look at `t` spares those pixels all of the above.
  const asked = t.lessThan(1).or(atLens.greaterThan(0)) as unknown as Node<'bool'>;
  if (hasAttribute(b, SCATTER_FOOT)) return through(asked, cut);
  // the great tree of a square answers to the host's one flag, whole
  const stand = inStand(u, foliage).greaterThan(0.5);
  return through(asked.or(stand) as unknown as Node<'bool'>, stand.select(u.stand.w, cut) as unknown as Node<'float'>);
}
