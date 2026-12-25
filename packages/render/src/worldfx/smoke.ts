/**
 * World effects: smoke from the chimneys (IMPLEMENTATION-NOTES "Towns that live"). One draw of soft puffs for every house of
 * the loaded zone: `PUFFS` per chimney, placed in the vertex stage from the chimney's top and a clock, so a frame writes only
 * uniforms. A hearth's smoke follows the hour (`hearthLevel`): most in the evening, some at breakfast, a few houses at noon;
 * cold and forge towns burn more. In lava and forge country a few of the puffs are sparks.
 */
import { BufferAttribute, CustomBlending, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshBasicNodeMaterial, OneFactor, OneMinusSrcAlphaFactor, Vector3, Vector4 } from 'three/webgpu';
import type { Node, UniformNode } from 'three/webgpu';
import { Discard, Fn, attribute, cameraPosition, cross, float, floor, fract, length, min, mix, normalize, sin, smoothstep, step, uniform, varying, vec2, vec3, vec4 } from 'three/tsl';
import type { Biome } from '../contracts.js';
import type { WeatherKind } from '../descriptors.js';
import { LAYERS } from '../descriptors.js';
import { overlayMrt } from '../sprites/overlayMrt.js';
import { mulberry32 } from '../stage/vfx.js';

export const SMOKE = Object.freeze({
  chimneys: 10, puffs: 13,
  /** of those, this many are sparks where the hearths throw them */
  sparks: 3,
  /** a puff lives this long (s), climbs this far and is carried this far by the wind (m) */
  lifeS: 7.5, riseM: 5.2, driftM: 3.6,
  /** width at the chimney and at its end (m) */
  sizeM: [0.75, 3.1] as const,
  alpha: 0.8,
  /** gone between these distances from the lens (m) */
  fadeM: [70, 120] as const,
});

/** The smoke's own colour (sRGB hex) per biome; lit by the hour. */
const TINT: Readonly<Partial<Record<Biome, readonly [number, number, number]>>> = { cinder: [0.3, 0.27, 0.27], forge: [0.36, 0.35, 0.36], marrow: [0.62, 0.55, 0.47], storm: [0.55, 0.57, 0.62] };
const PALE: readonly [number, number, number] = [0.8, 0.81, 0.84];

const bump = (x: number, from: number, peak: number, to: number): number => {
  if (x <= from || x >= to) return 0;
  const t = x < peak ? (x - from) / (peak - from) : (to - x) / (to - peak);
  return t * t * (3 - 2 * t);
};

/** How many hearths burn (0 none … 1 all of them) at `hour` (0..24). Pure. */
export function hearthLevel(hour: number, biome: Biome | null, w: WeatherKind): number {
  const h = ((hour % 24) + 24) % 24;
  const day = 0.24 + 0.5 * bump(h, 5, 7.5, 10.5) + 0.76 * bump(h, 15.5, 19.5, 25) + 0.76 * bump(h + 24, 15.5, 19.5, 25);
  const cold = biome === 'sky' ? 0.35 : biome === 'cinder' || biome === 'forge' ? 0.3 : biome === 'storm' || biome === 'vesper' ? 0.1 : 0;
  const wet = w === 'hail' ? 0.3 : w === 'rain' ? 0.18 : 0;
  return Math.min(1, day + cold + wet);
}

export class ChimneySmoke {
  readonly mesh: Mesh;
  readonly material: MeshBasicNodeMaterial;
  private readonly geometry: InstancedBufferGeometry;
  private readonly at: InstancedBufferAttribute;
  /** clock (s), hearth level, spark share */
  private readonly state: UniformNode<'vec4', Vector4> = uniform(new Vector4()).setName('ewaSmokeState');
  private readonly wind: UniformNode<'vec3', Vector3> = uniform(new Vector3(0.8, 0, 0.6)).setName('ewaSmokeWind');
  private readonly tint: UniformNode<'vec3', Vector3> = uniform(new Vector3(...PALE)).setName('ewaSmokeTint');
  private count = 0;
  private biome: Biome | null = null;
  private level = -1;

  constructor(private readonly light: UniformNode<'vec3', Vector3>) {
    const n = SMOKE.chimneys * SMOKE.puffs;
    const g = new InstancedBufferGeometry();
    g.name = 'ewa:smoke';
    g.setAttribute('position', new BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.at = new InstancedBufferAttribute(new Float32Array(n * 4), 4);       // chimney top (m), the level its hearth is lit at
    const rnd = new Float32Array(n * 4);                                       // phase, a random, spark 0 / 1, a random
    const p = mulberry32(0x5a0ce);
    for (let i = 0; i < n; i++) {
      const k = i % SMOKE.puffs;
      rnd[i * 4] = (k + p() * 0.7) / SMOKE.puffs; rnd[i * 4 + 1] = p(); rnd[i * 4 + 2] = k < SMOKE.sparks ? 1 : 0; rnd[i * 4 + 3] = p();
    }
    g.setAttribute('aChimney', this.at);
    g.setAttribute('aPuff', new InstancedBufferAttribute(rnd, 4));
    g.instanceCount = n;
    this.geometry = g;
    this.material = this.build();
    const m = new Mesh(g, this.material);
    m.name = 'ewa:smoke';
    m.frustumCulled = false; m.castShadow = false; m.receiveShadow = false; m.matrixAutoUpdate = false;
    m.layers.set(LAYERS.fx);
    m.renderOrder = 6;
    m.visible = false;
    this.mesh = m;
  }

  /** The loaded zone's chimney tops (world x, y, z per chimney, and how many times a house's smoke it gives: halves, 1 to 5). */
  setChimneys(tops: readonly (readonly [number, number, number, number?])[], biome: Biome | null): void {
    this.biome = biome;
    this.count = Math.min(SMOKE.chimneys, tops.length);
    const a = this.at.array as Float32Array;
    for (let c = 0; c < this.count; c++) for (let k = 0; k < SMOKE.puffs; k++) {
      const o = (c * SMOKE.puffs + k) * 4;
      a[o] = tops[c]![0]; a[o + 1] = tops[c]![1]; a[o + 2] = tops[c]![2];
      // which hearths are the first to be lit; whole numbers on top of it are the size, in halves. A great stack never goes out
      const size = Math.round((Math.min(5, tops[c]![3] ?? 1) - 1) * 2);
      a[o + 3] = (size > 0 ? 0 : ((c * 0.618034) % 1) * 0.86) + size;
    }
    this.at.needsUpdate = true;
    this.geometry.instanceCount = Math.max(1, this.count * SMOKE.puffs);
    const t = (biome !== null ? TINT[biome] : undefined) ?? PALE;
    this.tint.value.set(t[0], t[1], t[2]);
    this.state.value.z = biome === 'cinder' || biome === 'forge' ? 1 : 0;
    this.level = -1;
    this.mesh.visible = false;
  }

  /** Per frame: uniforms only. `on` false = no smoke is drawn (indoors, no zone). */
  update(dtS: number, hour: number, w: WeatherKind, windX: number, windZ: number, on: boolean): void {
    const show = on && this.count > 0;
    this.mesh.visible = show;
    if (!show) return;
    const s = this.state.value;
    s.x = (s.x + dtS) % 3600;
    const want = hearthLevel(hour, this.biome, w);
    this.level = this.level < 0 ? want : this.level + (want - this.level) * (1 - Math.exp(-dtS * 0.4));
    s.y = this.level;
    this.wind.value.set(windX, 0, windZ);
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.geometry.dispose();
    this.material.dispose();
  }

  private build(): MeshBasicNodeMaterial {
    type F = Node<'float'>; type V3 = Node<'vec3'>; type V4 = Node<'vec4'>;
    const m = new MeshBasicNodeMaterial();
    const top = attribute('aChimney', 'vec4') as unknown as V4;
    const r = attribute('aPuff', 'vec4') as unknown as V4;
    const q = attribute('position', 'vec3') as unknown as V3;
    const st = this.state as unknown as V4;
    const spark = r.z.mul(st.z) as unknown as F;
    const big = floor(top.w).mul(0.5).add(1);
    // a spark lives a third as long and climbs straighter
    const age = fract(st.x.div(SMOKE.lifeS).mul(mix(float(1), float(3), spark)).add(r.x)) as unknown as F;
    const wob = sin(st.x.mul(0.8).add(r.y.mul(40)).add(age.mul(5))) as unknown as F;
    const up = age.mul(mix(float(1.5), float(1), age)).mul(SMOKE.riseM).mul(r.w.mul(0.3).add(0.85)).mul(big);
    const carried = age.mul(age).mul(SMOKE.driftM).mul(r.w.mul(0.5).add(0.75)).mul(big);
    const w = this.wind as unknown as V3;
    const c = vec3(top.x.add(w.x.mul(carried)).add(wob.mul(age).mul(0.35)), top.y.add(up), top.z.add(w.z.mul(carried)).add(wob.mul(age).mul(-0.3)));
    const toCam = cameraPosition.sub(c);
    const dist = length(toCam);
    const first = fract(top.w);
    const lit = smoothstep(first, first.add(0.14), st.y) as unknown as F;
    const far = smoothstep(SMOKE.fadeM[1], SMOKE.fadeM[0], dist);
    const smokeA = smoothstep(0, 0.1, age).mul(float(1).sub(age).pow(1.25)).mul(SMOKE.alpha);
    const a = mix(smokeA, float(1).sub(age).mul(1.6), spark).mul(lit).mul(far) as unknown as F;
    const shown = step(0.004, a);
    const size = mix(mix(float(SMOKE.sizeM[0]), float(SMOKE.sizeM[1]), age.sqrt()).mul(big), float(0.075), spark).mul(shown);
    const view = normalize(toCam);
    const side = normalize(cross(vec3(0, 1, 0), view));
    const above = cross(view, side);
    // each puff turned its own way, so no two show the same lobes
    const an = r.y.mul(6.2832).add(age.mul(r.w.sub(0.5)).mul(2.4));
    const cs = an.cos(); const sn = an.sin();
    const x = q.x.mul(cs).sub(q.y.mul(sn)); const y = q.x.mul(sn).add(q.y.mul(cs));
    m.positionNode = c.add(side.mul(x).add(above.mul(y)).mul(size)) as unknown as V3;
    const vq = varying(vec2(q.x, q.y)) as unknown as Node<'vec2'>;
    const va = varying(a) as unknown as F;
    const vs = varying(spark) as unknown as F;
    m.colorNode = Fn(() => {
      const lobe = min(min(length(vq.sub(vec2(0.1, 0.06))), length(vq.sub(vec2(-0.13, 0.03))).add(0.03)), length(vq.sub(vec2(0.02, -0.13))).add(0.05));
      const soft = smoothstep(0.4, 0.06, lobe);
      const dot = smoothstep(0.5, 0.1, length(vq));
      const k = mix(soft, dot, vs).mul(va).toVar();
      Discard(k.lessThan(0.004));
      const grey = (this.tint as unknown as V3).mul(this.light as unknown as V3);
      return vec4(mix(grey, vec3(3.2, 1.15, 0.28), vs).mul(k), k.mul(float(1).sub(vs)));
    })() as unknown as V4;
    m.transparent = true;
    m.blending = CustomBlending;
    m.blendSrc = OneFactor; m.blendDst = OneMinusSrcAlphaFactor; m.blendSrcAlpha = OneFactor; m.blendDstAlpha = OneMinusSrcAlphaFactor;
    m.depthWrite = false;
    m.side = DoubleSide;
    m.forceSinglePass = true;   // a puff is one flat quad: three would draw (and compile) backs and fronts apart
    m.fog = false;
    m.mrtNode = overlayMrt(true);
    m.name = 'ewa:smoke';
    m.userData = { ewaClass: 'fx' };
    return m;
  }
}
