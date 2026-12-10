/**
 * The tilt-shift DOF node (§10.7.3): three's `DepthOfFieldNode` with its two blur passes replaced (HANDOFF item 6,
 * render Part 4 Open 6 / Part 6 Open 3 "DOF speckle", Part 4 Open 6 "gather leak").
 *
 * three 0.186's node gathers 64 bokeh taps with equal weight, then runs a 16-tap MAX filter over the result. The max
 * pass turns one bright texel inside a large circle of confusion (a specular glint, a rim pixel) into a hard bright
 * cluster, and DOF runs after TRAA, so nothing resolves it over time: the fine speckle on out-of-focus faces in the 4 m
 * inspector close-ups. The equal-weight gather also pulls the colour of an in-focus pixel (CoC 0: a sharp sprite under
 * `mask.y`) into the blurred ground beside it.
 *
 * Here:
 * - **blur64** weights every tap by its own CoC (a tap that is in focus does not spread into its neighbours' blur: the
 *   gather leak) and by `1 / (1 + luma)` (Karis: one hot texel cannot dominate a disc), normalised by the weight sum.
 *   The centre tap always counts (`TAP_FLOOR`), so a pixel whose whole neighbourhood is in focus keeps its colour.
 * - **blur16** is a 17-tap mean (centre + 16 ring taps) that fills the 64-tap kernel's gaps, instead of a max.
 *
 * The CoC passes and the composite are three's, unchanged: the same render targets, the same uniforms, the same number
 * of quads. Only the two fragment nodes differ, so the program count does not change.
 */
import DepthOfFieldNode from 'three/addons/tsl/display/DepthOfFieldNode.js';
import { Fn, Loop, convertToTexture, dot, float, max, nodeObject, uniformArray, uv, vec3, vec4 } from 'three/tsl';
import type { Node, NodeBuilder, NodeMaterial, TextureNode, UniformNode, Vector2 } from 'three/webgpu';

/** Luma weights (Rec. 709) for the Karis tap weight. */
const LUMA = [0.2126, 0.7152, 0.0722] as const;
/** The weight every tap keeps however small its CoC, so a fully in-focus neighbourhood still averages. */
export const TAP_FLOOR = 0.02;

/** The private members of three's node this subclass rebuilds (three 0.186, `DepthOfFieldNode.js`). */
interface DofInternals {
  readonly _invSize: UniformNode<'vec2', Vector2>;
  readonly _CoCTextureNode: TextureNode;
  readonly _blur64TextureNode: TextureNode;
  readonly _blur64Material: NodeMaterial;
  readonly _blur16Material: NodeMaterial;
  _generateKernels(): { readonly points16: readonly Vector2[]; readonly points64: readonly Vector2[] };
}

/** CPU mirror of a blur64 tap weight (tests): CoC-weighted with a floor, Karis-damped by the tap's luma. */
export function dofTapWeight(tapCoC: number, rgb: readonly [number, number, number]): number {
  const l = rgb[0] * LUMA[0] + rgb[1] * LUMA[1] + rgb[2] * LUMA[2];
  return Math.max(tapCoC, TAP_FLOOR) / (1 + l);
}

class WeightedDepthOfFieldNode extends DepthOfFieldNode {
  static get type(): string { return 'WeightedDepthOfFieldNode'; }

  override setup(builder: NodeBuilder): Node | null | undefined {
    const out = super.setup(builder);
    const self = this as unknown as DofInternals;
    const kernels = self._generateKernels();
    const bokeh64 = uniformArray(kernels.points64 as Vector2[]);
    const bokeh16 = uniformArray(kernels.points16 as Vector2[]);
    const lumaW = vec3(LUMA[0], LUMA[1], LUMA[2]);
    const scene = this.textureNode;
    const cocT = self._CoCTextureNode;
    const b64T = self._blur64TextureNode;
    const invSize = self._invSize;
    const bokehScale = this.bokehScaleNode as unknown as Node<'float'>;

    const blur64 = Fn(() => {
      const uvNode = uv();
      const coc = cocT.sample(uvNode).r;
      const step = invSize.mul(bokehScale).mul(coc);
      const centre = scene.sample(uvNode).rgb;
      const w0 = max(coc, float(TAP_FLOOR)).div(dot(centre, lumaW).add(1));
      const acc = centre.mul(w0).toVar();
      const wsum = w0.toVar();
      Loop(64, ({ i }: { i: Node<'int'> }) => {
        const sUV = uvNode.add(step.mul(bokeh64.element(i) as unknown as Node<'vec2'>));
        const tap = scene.sample(sUV).rgb;
        const w = max(cocT.sample(sUV).r, float(TAP_FLOOR)).div(dot(tap, lumaW).add(1));
        acc.addAssign(tap.mul(w));
        wsum.addAssign(w);
      });
      return vec4(acc.div(wsum), coc);
    });

    const blur16 = Fn(() => {
      const uvNode = uv();
      const col = b64T.sample(uvNode);
      const coc = col.a;
      const step = invSize.mul(bokehScale).mul(coc);
      const acc = col.rgb.toVar();
      Loop(16, ({ i }: { i: Node<'int'> }) => {
        acc.addAssign(b64T.sample(uvNode.add(step.mul(bokeh16.element(i) as unknown as Node<'vec2'>))).rgb);
      });
      return vec4(acc.div(17), coc);
    });

    self._blur64Material.fragmentNode = blur64();
    self._blur64Material.needsUpdate = true;
    self._blur16Material.fragmentNode = blur16();
    self._blur16Material.needsUpdate = true;
    return out;
  }
}

/** Drop-in for three's `dof()` (same arguments, same output texture). */
export function weightedDof(node: Node, viewZNode: Node, focusDistance: Node | number, focalLength: Node | number, bokehScale: Node | number): DepthOfFieldNode {
  const N = nodeObject as unknown as (v: Node | number) => Node;
  return new WeightedDepthOfFieldNode(convertToTexture(node) as unknown as TextureNode, N(viewZNode), N(focusDistance), N(focalLength), N(bokehScale));
}
