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
 */
import { Vector3 } from 'three/webgpu';
import type { Camera, Node, NodeBuilder, UniformNode } from 'three/webgpu';
import { Fn, attribute, bool, clamp, dot, float, fract, length, max, positionWorld, renderGroup, screenCoordinate, smoothstep, step, uniform, vec2 } from 'three/tsl';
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
  /** Foliage: gone within this of the lens (m), a whole tree when its foot is within `treeM` of it (horizontal); and the part of the fade its band is squeezed into. */
  lensM: 2.4, lensRampM: 0.5, treeM: 5.6, treeRampM: 0.5, treeFromM: 1.8, mergedM: 5.5, leafFrom: 0.35, leafTo: 0.6,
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

/**
 * 0..1: the fragment belongs to a scattered tree whose foot is right by the lens. Leaves of a merged thicket (the trees over a
 * pocket's mound) have no foot: they go by their own distance, `mergedM`. 0 on everything else.
 */
function treeAtLens(u: OcclusionUniforms, bark: boolean): Node<'float'> {
  return Fn((_i: unknown, b: NodeBuilder) => {
    if (!(b as unknown as { hasGeometryAttribute(n: string): boolean }).hasGeometryAttribute(SCATTER_FOOT)) {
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
  const ab = u.to.sub(u.from);
  const rel = positionWorld.sub(u.from);
  const t = clamp(dot(rel, ab).div(max(dot(ab, ab), float(1e-4))), 0, 1);
  const d = length(rel.sub(ab.mul(t)));
  const inside = float(1).sub(smoothstep(u.radius.mul(OCCLUSION.innerM), u.radius.mul(OCCLUSION.outerM), d));
  const before = float(1).sub(smoothstep(u.tCut.sub(0.02), u.tCut, t));
  // M3 review R-all-9: the foreground volume — in front of the focus (horizontally toward the camera) and tall
  const toCam = vec2(u.from.x.sub(u.to.x), u.from.z.sub(u.to.z));
  const dirC = toCam.div(max(length(toCam), float(1e-3)));
  const flat = vec2(positionWorld.x.sub(u.to.x), positionWorld.z.sub(u.to.z));
  const along = dot(flat, dirC);
  const side = flat.x.mul(dirC.y).sub(flat.y.mul(dirC.x)).abs(); // horizontal distance off the line
  const lineY = u.to.y.add(u.from.y.sub(u.to.y).mul(clamp(along.div(max(length(toCam), float(1e-3))), 0, 1)));
  const height = positionWorld.y.sub(u.to.y.sub(OCCLUSION.chestM));
  const ramp = float(OCCLUSION.fgRampM);
  const fg = smoothstep(float(OCCLUSION.fgNearM), float(OCCLUSION.fgNearM).add(ramp), along)
    .mul(smoothstep(float(OCCLUSION.fgHeightM), float(OCCLUSION.fgHeightM).add(ramp), height))
    .mul(float(1).sub(smoothstep(float(OCCLUSION.fgSideM), float(OCCLUSION.fgSideM).add(ramp), side)))
    .mul(float(1).sub(smoothstep(float(OCCLUSION.fgBelowM), float(OCCLUSION.fgBelowM).add(ramp), lineY.sub(positionWorld.y))));
  const lifted = smoothstep(float(OCCLUSION.floorM), float(OCCLUSION.floorM + OCCLUSION.floorRampM), height);
  const inTheWay = max(inside.mul(before).mul(lifted), fg);
  const atLens = max(float(1).sub(smoothstep(float(OCCLUSION.lensM), float(OCCLUSION.lensM + OCCLUSION.lensRampM), length(rel))), treeAtLens(u, foliage === 'bark'));
  // foliage goes entirely; anything else keeps its eighth, except a scattered trunk at the lens (it goes with its crown)
  const cut = foliage !== false ? max(smoothstep(OCCLUSION.leafFrom, OCCLUSION.leafTo, inTheWay), atLens) : max(inTheWay.mul(1 - OCCLUSION.keep), treeAtLens(u, true));
  const amount = cut.mul(u.strength).mul(u.pass);
  const ign = fract(float(52.9829189).mul(fract(dot(screenCoordinate.xy, vec2(0.06711056, 0.00583715)))));
  // Most of a picture lies behind the player, and nothing there is ever in the way: `t` is 1 past the end of the line, where the
  // capsule and the foreground volume both end (the volume stands above and before the feet, so its `t` is below 1), and only
  // what is right by the lens is left to ask about. One look at `t` spares those pixels all of the above.
  return u.strength.mul(u.pass).greaterThan(0).and(t.lessThan(1).or(atLens.greaterThan(0)))
    .select(ign.greaterThanEqual(amount.mul(1.001)), bool(true)) as unknown as Node<'bool'>;
}
