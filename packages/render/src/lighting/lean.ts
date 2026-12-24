/**
 * The same picture from fewer instructions (frame rate, 2026-12-24; IMPLEMENTATION-NOTES "A frame on a laptop"). On an
 * integrated GPU four fifths of the scene pass is the arithmetic of its pixels, and every lit pixel runs it. Three pieces
 * three 0.186 writes out in full for each of them are replaced by the same mathematics, done once:
 *
 * - `leanVelocity`: three multiplies four 4 × 4 matrices per PIXEL for the motion vectors. Clip positions are linear over a
 *   triangle, so the vertices do it and the pixel only divides.
 * - `leanShadowFilter`: three's five taps on a Vogel disk with a sine and a cosine for each, ten of both with the sun's two
 *   maps. The disk is a constant turned by one angle per pixel: one sine, one cosine.
 * - `LeanEnvironment`: three works out the face and the place on it anew for every one of its (up to) four reads of the baked
 *   sky, three times for the same direction. Here once per direction; the constants of our one bake size are constants.
 *
 * `test/lean-shading.test.ts` holds the arithmetic of each against three's own.
 */
import { TempNode } from 'three/webgpu';
import type { DirectionalLightShadow, Matrix4, Node, NodeBuilder, Texture, TextureNode } from 'three/webgpu';
import {
  Fn, If, abs, cameraProjectionMatrix, cameraViewMatrix, clamp, cos, exp2, float, floor, fract, interleavedGradientNoise, log2, max, mix, modelWorldMatrix, positionLocal, positionPrevious,
  reference, renderGroup, screenCoordinate, select, sin, texture, varying, vec2, vec3, vec4, velocity,
} from 'three/tsl';
import { passUniform } from '../perPass.js';

type F = Node<'float'>;
type V2 = Node<'vec2'>;
type V3 = Node<'vec3'>;
type M4 = Node<'mat4'>;

// ---- motion vectors ------------------------------------------------------------------------------------------

interface VelocityLike {
  projectionMatrix: Matrix4 | null;
  readonly previousModelWorldMatrix: M4;
  readonly previousProjectionMatrix: M4;
  readonly previousCameraViewMatrix: M4;
  setup(builder: NodeBuilder): Node;
}

/** `(P (V (M p))).xyw` as a varying: the same order of products for now and before, so what stands still has no motion at all. */
function clipOf(p: M4, v: M4, m: M4, at: V3): V3 {
  const c = p.mul(v.mul(m.mul(vec4(at, 1)))) as unknown as Node<'vec4'>;
  return varying(vec3(c.x, c.y, c.w)) as unknown as V3;
}

let velocityDone = false;
/** three's one `velocity` node, set up with its clip positions from the vertex stage. Idempotent. */
export function installLeanVelocity(): void {
  if (velocityDone) return;
  velocityDone = true;
  const node = velocity as unknown as VelocityLike;
  // the camera of the frame before is one matrix for all, as its projection already is in three: in every object's own buffer it made
  // each of them upload anew whenever the camera moved
  (node.previousCameraViewMatrix as unknown as Grouped<unknown>).setGroup(renderGroup);
  node.setup = function leanVelocity(this: VelocityLike): Node {
    const projection = this.projectionMatrix === null ? cameraProjectionMatrix : passUniform(this.projectionMatrix);
    const now = clipOf(projection as unknown as M4, cameraViewMatrix as unknown as M4, modelWorldMatrix as unknown as M4, positionLocal as unknown as V3);
    const before = clipOf(this.previousProjectionMatrix, this.previousCameraViewMatrix, this.previousModelWorldMatrix, positionPrevious as unknown as V3);
    return now.xy.div(now.z).sub(before.xy.div(before.z)) as unknown as Node;
  };
}

// ---- the sun's shadow filter ---------------------------------------------------------------------------------

/** three's golden angle and sample count (`vogelDiskSample`, `PCFShadowFilter`). */
const GOLDEN = 2.399963229728653;
const TAPS = 5;
/** The disk's five places before the pixel's turn. */
export const SHADOW_DISK: readonly (readonly [number, number])[] = Object.freeze(Array.from({ length: TAPS }, (_, i) => {
  const r = Math.sqrt((i + 0.5) / TAPS);
  return [r * Math.cos(i * GOLDEN), r * Math.sin(i * GOLDEN)] as const;
}));

interface Grouped<T> { setGroup(g: unknown): T }
interface FilterInput { readonly depthTexture: Texture; readonly shadowCoord: V3; readonly shadow: DirectionalLightShadow }

/** `DirectionalLightShadow.filterNode`: three's `PCFShadowFilter`, the disk turned instead of worked out. */
export const leanShadowFilter = Fn((input: Readonly<Record<string, unknown>>) => {
  const { depthTexture, shadowCoord, shadow } = input as unknown as FilterInput;
  const mapSize = (reference('mapSize', 'vec2', shadow as never) as unknown as Grouped<V2>).setGroup(renderGroup);
  const radius = (reference('radius', 'float', shadow as never) as unknown as Grouped<F>).setGroup(renderGroup);
  const reach = radius.div(mapSize.x);
  const phi = interleavedGradientNoise(screenCoordinate.xy).mul(6.28318530718);
  const s = sin(phi).mul(reach).toVar();
  const c = cos(phi).mul(reach).toVar();
  let sum: F | null = null;
  for (const [x, y] of SHADOW_DISK) {
    const at = shadowCoord.xy.add(vec2(c.mul(x).sub(s.mul(y)), s.mul(x).add(c.mul(y))));
    const tap = (texture(depthTexture, at) as unknown as { compare(z: F): F }).compare(shadowCoord.z as F);
    sum = sum === null ? tap : sum.add(tap) as F;
  }
  return sum!.mul(1 / TAPS);
});

// ---- the baked sky -------------------------------------------------------------------------------------------

/** three's `PMREMUtils` constants. */
const MIN_MIP = 4; const MIN_TILE = 16; const M0 = -2;

/** `[column, row, u, v]` of a direction in the baked sky's atlas: `getFace` and `getUV` in one. Pure twin of the node below. */
export function cubePlace(x: number, y: number, z: number): readonly [number, number, number, number] {
  const ax = Math.abs(x); const ay = Math.abs(y); const az = Math.abs(z);
  let col: number; let pos: boolean; let u: number; let v: number; let m: number;
  if (ax > az && ax > ay) { col = 0; pos = x > 0; m = ax; u = pos ? z : -z; v = y; }
  else if (!(ax > az) && az > ay) { col = 2; pos = z > 0; m = az; u = pos ? -x : x; v = y; }
  else { col = 1; pos = y > 0; m = ay; u = -x; v = pos ? -z : z; }
  return [col, pos ? 0 : 1, 0.5 * (u / m + 1), 0.5 * (v / m + 1)];
}

interface EnvContext { getUV?(node: Node, builder: NodeBuilder): V3; getTextureLevel?(node: Node): Node<'float'> & { readonly isConstNode?: boolean; readonly value?: number } }

/** The environment (`scene.environmentNode`): three's `PMREMNode` over one baked target of a fixed size. */
export class LeanEnvironment extends TempNode {
  static get type(): string { return 'EwaLeanEnvironment'; }
  private readonly map: TextureNode;
  private readonly maxMip: number;
  private readonly texel: readonly [number, number];

  /** `height`: the baked atlas' (4 × the bake size), from which three derives the same three numbers. */
  constructor(baked: Texture, height: number) {
    super('vec3');
    this.map = texture(baked) as unknown as TextureNode;
    this.maxMip = Math.log2(height) - 2;
    this.texel = [1 / (3 * Math.max(2 ** this.maxMip, 7 * 16)), 1 / height];
  }

  /** One read at whole mip `mip` (three's `bilinearCubeUV`), the place known. */
  private read(place: Node<'vec4'>, mip: F): V3 {
    const size = exp2(max(mip, MIN_MIP)).toVar();
    const extra = max(float(MIN_MIP).sub(mip), 0).mul(3 * MIN_TILE);
    const at = place.zw.mul(size.sub(2)).add(1).add(place.xy.mul(size)).add(vec2(extra, float(4).mul(float(2 ** this.maxMip).sub(size))));
    return (this.map.sample(at.mul(vec2(this.texel[0], this.texel[1])) as never) as unknown as { grad(x: V2, y: V2): Node<'vec4'> }).grad(vec2(0, 0) as never, vec2(0, 0) as never).rgb as unknown as V3;
  }

  override setup(builder: NodeBuilder): Node {
    const ctx = builder.context as unknown as EnvContext;
    const level = ctx.getTextureLevel!(this);
    const dir = ctx.getUV!(this, builder);
    return Fn(() => {
      const d = vec3(dir.x, dir.y.negate(), dir.z).toVar();   // the bake is upside down, as three's own are
      const a = abs(d).toVar();
      const place = vec4(0, 0, 0, 0).toVar();
      const half = (u: F, v: F, m: F): V2 => vec2(u, v).div(m).add(1).mul(0.5) as unknown as V2;
      const row = (c: F): F => select(c.greaterThan(0), float(0), float(1)) as unknown as F;
      const turn = (c: F): F => select(c.greaterThan(0), float(1), float(-1)) as unknown as F;
      const x = d.x as F; const y = d.y as F; const z = d.z as F;
      If(a.x.greaterThan(a.z).and(a.x.greaterThan(a.y)), () => { place.assign(vec4(0, row(x), half(z.mul(turn(x)) as F, y, a.x as F))); })
        .ElseIf(a.x.lessThanEqual(a.z).and(a.z.greaterThan(a.y)), () => { place.assign(vec4(2, row(z), half(x.mul(turn(z)).negate() as F, y, a.z as F))); })
        .Else(() => { place.assign(vec4(1, row(y), half(x.negate() as F, z.mul(turn(y)).negate() as F, a.y as F))); });
      const at = place as unknown as Node<'vec4'>;
      // all of the light a rough surface gathers is the roughest mip: one read at a whole level
      if (level.isConstNode === true && level.value === 1) return this.read(at, float(M0) as F);
      const mip = clamp(roughToMip(level as F), M0, this.maxMip).toVar();
      const low = floor(mip).toVar();
      const rest = fract(mip).toVar();
      const color = this.read(at, low as unknown as F).toVar();
      If(rest.notEqual(0), () => { color.assign(mix(color, this.read(at, low.add(1) as F), rest)); });
      return color;
    })() as unknown as Node;
  }
}

/** three's `roughnessToMip`. */
const roughToMip = (r: F): F => {
  const seg = (r0: number, m0: number, r1: number, m1: number): F => float(r0).sub(r).mul((m1 - m0) / (r0 - r1)).add(m0) as F;
  return select(r.greaterThanEqual(0.8), seg(1, -2, 0.8, -1), select(r.greaterThanEqual(0.4), seg(0.8, -1, 0.4, 2), select(r.greaterThanEqual(0.305), seg(0.4, 2, 0.305, 3),
    select(r.greaterThanEqual(0.21), seg(0.305, 3, 0.21, 4), log2(r.mul(1.16)).mul(-2))))) as unknown as F;
};
