/**
 * Second skins for the films of Kamehameha, Foxfire and Grace: a creature drawn once more on its own bones with a material of the film.
 * `Mirror` is what a polished or wet floor gives back of it, `Shade` its dark shape against a white picture (the frozen frame of the blow).
 */
import { BackSide, Bone, BufferAttribute, BufferGeometry, FrontSide, Matrix4, Skeleton, SkinnedMesh } from 'three/webgpu';
import type { MeshBasicNodeMaterial, Node } from 'three/webgpu';
import { Fn, abs, attribute, cameraPosition, dot, exp, float, length, mix, modelWorldMatrix, modelWorldMatrixInverse, mrt, mx_noise_float, normalLocal, normalize, positionLocal, pow, sin, smoothstep, varying, vec2, vec3, vec4 } from 'three/tsl';
import type { CreatureBillboard } from '../../sprites/billboard.js';
import { RIG } from '../../sprites/creatureRig.js';
import { LAYERS } from '../../descriptors.js';
import { N3, f, overlay, v3 } from '../cinemaKit.js';

const _m = new Matrix4();

/** Keeps a piece, and whatever it is laid over, out of the lens' blur: an overlay that says nothing blurs the creature behind it (post/pipeline.ts, mask.y). */
export function crisp(m: MeshBasicNodeMaterial): MeshBasicNodeMaterial { m.mrtNode = mrt({ normal: vec4(0, 0, 1, 1), mask: vec2(1, 1) }); return m; }

// ---- a skin on borrowed bones ----------------------------------------------------------------------------------------------------

/**
 * A skinned mesh that takes the skin and the bones of whoever it is given. Every rig has the same number of bones (`evenSkeleton`), so
 * the program built with the film's blank body serves them all.
 */
class Skin {
  readonly mesh: SkinnedMesh; private readonly blank = new BufferGeometry(); private src: SkinnedMesh | null = null;
  constructor(name: string, private readonly material: MeshBasicNodeMaterial, order: number) {
    const g = this.blank;
    g.setAttribute('position', new BufferAttribute(new Float32Array(9), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0]), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(12), 4));
    g.setAttribute('skinIndex', new BufferAttribute(new Uint16Array(12), 4)); g.setAttribute('skinWeight', new BufferAttribute(new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]), 4)); g.setIndex([0, 1, 2]);
    const m = new SkinnedMesh(g, material); m.name = `ewa:cinema:${name}`; m.bind(new Skeleton(Array.from({ length: RIG.bones }, () => new Bone())), new Matrix4());
    m.frustumCulled = false; m.castShadow = false; m.receiveShadow = false; m.layers.set(LAYERS.fx); m.renderOrder = order; m.visible = false; m.matrixAutoUpdate = false;
    this.mesh = m;
  }
  /** Wears the body of `bb` for this frame; hidden without a rigged body, or when not `on`. */
  wear(bb: CreatureBillboard | null, on: boolean): void {
    const src = bb !== null && bb.hasBody ? bb.rigPlayer?.mesh ?? null : null; const m = this.mesh;
    m.visible = on && src !== null;
    if (src === null || !on) return;
    if (src !== this.src) { this.src = src; m.geometry = src.geometry; m.bind(src.skeleton, src.bindMatrix); }
    src.updateWorldMatrix(true, false); m.parent?.updateWorldMatrix(true, false);
    m.matrix.copy(src.matrixWorld); if (m.parent !== null) m.matrix.premultiply(_m.copy(m.parent.matrixWorld).invert());
    m.matrixWorldNeedsUpdate = true;
  }
  /** Lets go of the body it wore. */
  drop(): void { this.src = null; this.mesh.visible = false; this.mesh.geometry = this.blank; }
  dispose(): void { this.drop(); this.blank.dispose(); this.material.dispose(); }
}

// ---- the mirror ----------------------------------------------------------------------------------------------------------------

/**
 * A creature as a polished floor gives it back: a second skin on the same bones, upside down under the floor. The ground there is
 * solid and would hide it, so every point is moved along its own line of sight up to just above the floor: the picture is the
 * same, and it lies behind the feet and under everything that stands. Rings on the floor bend it.
 */
export class Mirror {
  readonly mesh: SkinnedMesh;
  /** 0..1; the height of the floor (world); how many metres of it are clear before it is lost in the dark */
  readonly level = f('ewaMirLevel'); readonly floor = f('ewaMirFloor'); readonly clear = f('ewaMirClear', 2.4);
  /** the light it stands in and the light on its edges (linear); where that light is (world) */
  readonly light = v3('ewaMirLight'); readonly edge = v3('ewaMirEdge'); readonly from = v3('ewaMirFrom');
  /** the ring that runs over the floor: its middle (world), how far it has run (m), how high it stands; and the trembling of the whole floor */
  readonly ringAt = v3('ewaMirRing'); readonly ringR = f('ewaMirRingR'); readonly ring = f('ewaMirRingK'); readonly tremble = f('ewaMirTremble'); readonly time = f('ewaMirTime');
  private readonly skin: Skin;

  constructor(name: string) {
    const mat = crisp(overlay(name, false)); mat.side = BackSide; mat.depthWrite = true; mat.polygonOffset = true; mat.polygonOffsetFactor = -5; mat.polygonOffsetUnits = -5;
    const w0 = N3(modelWorldMatrix.mul(vec4(positionLocal, 1)).xyz); const n0 = N3(normalize(modelWorldMatrix.mul(vec4(normalLocal, 0)).xyz));
    const high = w0.y.sub(this.floor).max(0); const C = N3(cameraPosition);
    const d = length(vec3(w0.x.sub(this.ringAt.x), 0, w0.z.sub(this.ringAt.z)).mul(0.6).add(vec3(high.mul(0.35), 0, 0)));
    const wave = exp(pow(d.sub(this.ringR).mul(2.2), 2).mul(-1)).mul(sin(d.sub(this.ringR).mul(16))).mul(this.ring).add(mx_noise_float(vec3(w0.x.mul(2.1), high.mul(5), this.time.mul(1.7))).mul(this.tremble));
    const under = vec3(w0.x.add(wave.mul(high.mul(0.5).add(0.06))), this.floor.sub(high), w0.z.add(wave.mul(high.mul(0.3).add(0.04))));
    // on its line of sight, back up to the floor; what is higher in the mirror lies a hair lower
    const k = C.y.sub(this.floor).sub(0.012).div(C.y.sub(under.y).max(0.02)); const at = C.add(under.sub(C).mul(k.mul(high.mul(0.002).add(1))));
    mat.positionNode = modelWorldMatrixInverse.mul(vec4(at, 1)).xyz;
    const vN = varying(vec3(n0.x, n0.y.negate(), n0.z)); const vW = varying(w0); const vH = varying(high); const vC = varying(attribute('color', 'vec4') as unknown as Node<'vec4'>); const vU = varying(under);
    mat.colorNode = Fn(() => {
      const n = normalize(vN); const to = normalize(N3(this.from).sub(vW)); const key = dot(vec3(n.x, n.y.negate(), n.z), to).mul(0.5).add(0.5); const look = normalize(vU.sub(C)); const rim = pow(float(1).sub(abs(dot(n, look)).clamp(0, 1)), 2.2);
      const col = vC.rgb.mul(N3(this.light)).mul(key.mul(key).add(0.22)).add(N3(this.edge).mul(rim));
      return vec4(col, this.level.mul(mix(float(1), float(0), smoothstep(0, this.clear, vH))).mul(0.75));
    })();
    this.skin = new Skin(name, mat, -3); this.mesh = this.skin.mesh;
  }

  /** Shows `bb` in the floor for this frame (nothing without a rigged body). */
  follow(bb: CreatureBillboard | null, level: number): void { this.level.value = level; this.skin.wear(bb, level > 0.01); }
  drop(): void { this.skin.drop(); }
  dispose(): void { this.skin.dispose(); }
}

// ---- the shade -----------------------------------------------------------------------------------------------------------------

/** A creature as a dark shape that the light eats from one side, its edge burning. It lies over everything, the white of the picture too. */
export class Shade {
  readonly mesh: SkinnedMesh; readonly level = f('ewaShaLevel'); readonly time = f('ewaShaTime');
  /** how far (0..1) it is eaten; where the light comes from (world); how tall it is (m) */
  readonly eaten = f('ewaShaEaten'); readonly from = v3('ewaShaFrom'); readonly middle = v3('ewaShaMid'); readonly size = f('ewaShaSize', 1);
  /** the shape's own dark, the fire on its edge */
  readonly dark = v3('ewaShaDark'); readonly burn = v3('ewaShaBurn');
  private readonly skin: Skin;
  constructor(name: string) {
    const mat = crisp(overlay(name, false)); mat.side = FrontSide; mat.depthTest = false;
    const w0 = N3(modelWorldMatrix.mul(vec4(positionLocal, 1)).xyz); const vW = varying(w0); const vN = varying(N3(modelWorldMatrix.mul(vec4(normalLocal, 0)).xyz));
    mat.colorNode = Fn(() => {
      const rel = vW.sub(N3(this.middle)).div(this.size); const way = normalize(N3(this.from).sub(N3(this.middle))); const lit = dot(rel, way).add(0.5); const n = mx_noise_float(rel.mul(4.2)).mul(0.5).add(mx_noise_float(rel.mul(11).add(vec3(0, this.time.mul(-2), 0))).mul(0.32)).mul(0.5);
      const left = float(1).sub(lit).add(n).add(0.35).sub(this.eaten.mul(1.9)).toVar(); const on = smoothstep(0, 0.03, left); const hot = smoothstep(0.3, 0, left);
      const rim = pow(float(1).sub(abs(dot(normalize(vN), normalize(vW.sub(cameraPosition)))).clamp(0, 1)), 2.6).mul(dot(normalize(vN), way).mul(0.5).add(0.5));
      return vec4(N3(this.dark).add(N3(this.burn).mul(hot.mul(hot).add(rim.mul(0.55)))), on.mul(this.level));
    })();
    this.skin = new Skin(name, mat, 41); this.mesh = this.skin.mesh;
  }
  follow(bb: CreatureBillboard | null, level: number): void { this.level.value = level; this.skin.wear(bb, level > 0.01); }
  drop(): void { this.skin.drop(); }
  dispose(): void { this.skin.dispose(); }
}
