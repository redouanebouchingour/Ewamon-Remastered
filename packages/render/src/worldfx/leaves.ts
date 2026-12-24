/**
 * World effects: what the wind carries (IMPLEMENTATION-NOTES "Towns that live"): leaves in the groves and over the graves,
 * petals in the capital, flakes of ash at Cinderhold and soot at the forge. One draw of small tumbling quads in a box that moves with
 * the camera focus, every place computed in the vertex stage (as the ambient motes): a frame writes only uniforms.
 */
import { BufferAttribute, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshBasicNodeMaterial, Vector3, Vector4 } from 'three/webgpu';
import type { Node, UniformNode } from 'three/webgpu';
import { Discard, Fn, abs, attribute, cameraPosition, float, length, mix, mod, sin, smoothstep, step, uniform, varying, vec2, vec3, vec4 } from 'three/tsl';
import type { Biome } from '../contracts.js';
import type { WeatherKind } from '../descriptors.js';
import { LAYERS } from '../descriptors.js';
import { overlayMrt } from '../sprites/overlayMrt.js';
import { hexToLinearInto } from '../sprites/typeColors.js';
import { mulberry32 } from '../stage/vfx.js';
import { Color } from 'three/webgpu';

export const LEAVES = Object.freeze({
  count: 64,
  /** the box round the focus (m): across, up */
  boxM: 34, highM: 5.5,
});

export interface LeafLook {
  /** two colours (sRGB hex) a leaf lies between */
  readonly a: string; readonly b: string;
  /** share of the leaves in the air, 0..1 */
  readonly share: number;
  /** length (m), carried by the wind (m/s), falling (m/s), turning (rad/s) */
  readonly size: number; readonly speed: number; readonly fall: number; readonly spin: number;
}
export const LEAF_LOOKS: Readonly<Partial<Record<Biome, LeafLook>>> = Object.freeze({
  grove: { a: '#7f9a3a', b: '#c9a545', share: 0.4, size: 0.15, speed: 1.3, fall: 0.5, spin: 2.4 },
  vesper: { a: '#8a4a34', b: '#6a5470', share: 0.5, size: 0.15, speed: 1.0, fall: 0.42, spin: 2 },
  capital: { a: '#f6dfe4', b: '#f2c6d0', share: 0.5, size: 0.1, speed: 0.9, fall: 0.35, spin: 2.8 },
  storm: { a: '#5d6b4a', b: '#7a7458', share: 0.45, size: 0.14, speed: 4.2, fall: 0.6, spin: 5 },
  marrow: { a: '#b08d58', b: '#8d6a42', share: 0.2, size: 0.12, speed: 1.6, fall: 0.5, spin: 3 },
  cinder: { a: '#4b4547', b: '#8d8380', share: 1, size: 0.075, speed: 0.5, fall: 0.3, spin: 1.3 },
  forge: { a: '#3d3b3f', b: '#6f6a6a', share: 0.45, size: 0.06, speed: 0.6, fall: 0.3, spin: 1.3 },
});

/** How much of a look's share a weather leaves in the air: the wet lies on the ground, a sandstorm has it all up. Pure. */
export function leafWeather(w: WeatherKind): number { return w === 'rain' ? 0.35 : w === 'hail' ? 0.2 : w === 'sand' ? 1.4 : 1; }

export class WindLeaves {
  readonly mesh: Mesh;
  readonly material: MeshBasicNodeMaterial;
  private readonly geometry: InstancedBufferGeometry;
  private readonly focus: UniformNode<'vec3', Vector3> = uniform(new Vector3()).setName('ewaLeafFocus');
  /** how far the wind and the fall have carried them (m, wrapped by the shader), the clock (s) */
  private readonly travel: UniformNode<'vec4', Vector4> = uniform(new Vector4()).setName('ewaLeafTravel');
  /** share, size, spin */
  private readonly look: UniformNode<'vec4', Vector4> = uniform(new Vector4()).setName('ewaLeafLook');
  private readonly a: UniformNode<'vec3', Vector3> = uniform(new Vector3()).setName('ewaLeafA');
  private readonly b: UniformNode<'vec3', Vector3> = uniform(new Vector3()).setName('ewaLeafB');
  private kind: LeafLook | null = null;
  private share = 0;

  constructor(private readonly light: UniformNode<'vec3', Vector3>) {
    const n = LEAVES.count;
    const g = new InstancedBufferGeometry();
    g.name = 'ewa:leaves';
    // a leaf bent along its rib: two halves
    g.setAttribute('position', new BufferAttribute(new Float32Array([-0.5, 0, 0, 0, 0.12, -0.3, 0.5, 0, 0, 0, 0.12, 0.3]), 3));
    g.setIndex([0, 2, 1, 0, 3, 2]);
    const seed = new Float32Array(n * 4); const p = mulberry32(0x1eaf);
    for (let i = 0; i < n * 4; i++) seed[i] = p();
    g.setAttribute('aSeed', new InstancedBufferAttribute(seed, 4));
    g.instanceCount = n;
    this.geometry = g;
    this.material = this.build();
    const m = new Mesh(g, this.material);
    m.name = 'ewa:leaves';
    m.frustumCulled = false; m.castShadow = false; m.receiveShadow = false; m.matrixAutoUpdate = false;
    m.layers.set(LAYERS.fx);
    m.renderOrder = 6;
    m.visible = false;
    this.mesh = m;
  }

  setBiome(b: Biome | null): void {
    const k = (b !== null ? LEAF_LOOKS[b] : undefined) ?? null;
    this.kind = k; this.share = 0;
    if (k === null) { this.mesh.visible = false; return; }
    hexToLinearInto(k.a, _c); this.a.value.set(_c.r, _c.g, _c.b);
    hexToLinearInto(k.b, _c); this.b.value.set(_c.r, _c.g, _c.b);
    this.look.value.set(0, k.size, k.spin, 0);
  }

  /** Per frame: uniforms only. `k` = the preset's share. */
  update(dtS: number, focus: Vector3, w: WeatherKind, windX: number, windZ: number, k: number, on: boolean): void {
    const l = this.kind;
    const want = on && l !== null ? Math.min(1, l.share * k * leafWeather(w)) : 0;
    this.share += (want - this.share) * (1 - Math.exp(-dtS * 1.2));
    const show = l !== null && this.share > 0.01;
    this.mesh.visible = show;
    if (!show) return;
    const t = this.travel.value;
    const gust = 0.75 + 0.45 * Math.sin(t.w * 0.37) + 0.2 * Math.sin(t.w * 1.13 + 2);
    // wrapped on whole boxes, so the floats stay small and nothing jumps
    t.x = (t.x + windX * l.speed * gust * dtS) % LEAVES.boxM; t.z = (t.z + windZ * l.speed * gust * dtS) % LEAVES.boxM;
    t.y = (t.y + l.fall * dtS) % LEAVES.highM; t.w = (t.w + dtS) % 3600;
    this.focus.value.copy(focus);
    this.look.value.x = this.share;
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.geometry.dispose();
    this.material.dispose();
  }

  private build(): MeshBasicNodeMaterial {
    type F = Node<'float'>; type V3 = Node<'vec3'>; type V4 = Node<'vec4'>;
    const m = new MeshBasicNodeMaterial();
    const s = attribute('aSeed', 'vec4') as unknown as V4;
    const q = attribute('position', 'vec3') as unknown as V3;
    const f = this.focus as unknown as V3; const t = this.travel as unknown as V4; const l = this.look as unknown as V4;
    const box = float(LEAVES.boxM); const half = box.mul(0.5);
    const ph = s.w.mul(6.2832) as unknown as F;
    const sway = sin(t.w.mul(1.6).add(ph));
    // world-anchored, wrapped round the focus
    const px = f.x.add(mod(s.x.mul(box).add(t.x).sub(f.x).add(half), box)).sub(half).add(sway.mul(0.4)) as unknown as F;
    const pz = f.z.add(mod(s.z.mul(box).add(t.z).sub(f.z).add(half), box)).sub(half).add(sin(t.w.mul(1.1).add(ph.mul(3))).mul(0.4)) as unknown as F;
    const hk = mod(s.y.sub(t.y.div(LEAVES.highM)).add(2), 1) as unknown as F;
    const c = vec3(px, f.y.add(hk.mul(LEAVES.highM)).add(sway.mul(0.12)).add(0.05), pz);
    const rim = smoothstep(half, half.mul(0.75), length(vec2(px.sub(f.x), pz.sub(f.z))));
    const ends = smoothstep(0, 0.06, hk).mul(smoothstep(1, 0.86, hk));
    const eye = length(cameraPosition.sub(c));
    const lens = smoothstep(1.6, 3.4, eye);
    const shown = step(s.w.mul(0.98).add(0.01), l.x);
    const size = l.y.mul(s.x.mul(0.5).add(0.75)).mul(shown).mul(smoothstep(0, 0.4, rim.mul(ends).mul(lens)));
    // tumbling: about its own rib and about the upright
    const a = t.w.mul(l.z).mul(s.y.mul(0.7).add(0.65)).add(ph) as unknown as F;
    const y = t.w.mul(l.z).mul(0.35).mul(s.z.sub(0.5)).add(ph.mul(2)) as unknown as F;
    const ry = q.y.mul(a.cos()).sub(q.z.mul(a.sin())); const rz = q.y.mul(a.sin()).add(q.z.mul(a.cos()));
    const wx = q.x.mul(y.cos()).add(rz.mul(y.sin())); const wz = rz.mul(y.cos()).sub(q.x.mul(y.sin()));
    m.positionNode = c.add(vec3(wx, ry, wz).mul(size)) as unknown as V3;
    // one side catches the light as it turns
    const vShade = varying(abs(a.cos()).mul(0.45).add(0.6)) as unknown as F;
    const vMix = varying(s.z) as unknown as F;
    const vA = varying(size) as unknown as F;
    m.colorNode = Fn(() => {
      Discard(vA.lessThan(0.004));
      return vec4(mix(this.a as unknown as V3, this.b as unknown as V3, vMix).mul(this.light as unknown as V3).mul(vShade), 1);
    })() as unknown as V4;
    m.side = DoubleSide;
    m.fog = false;
    m.mrtNode = overlayMrt(true);
    m.name = 'ewa:leaves';
    m.userData = { ewaClass: 'fx' };
    return m;
  }
}
const _c = new Color();
