/**
 * Set pieces several halls share: things that grow (roots, vines, crystals: a tube or a card drawn out along its length by one
 * uniform), arcs of electricity, a line of light round the ring, shafts of light from above.
 */
import { BufferAttribute, BufferGeometry, CatmullRomCurve3, CylinderGeometry, DoubleSide, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshStandardNodeMaterial, RingGeometry, Sphere, Vector3 } from 'three/webgpu';
import type { Node, UniformNode } from 'three/webgpu';
import { Fn, abs, atan, attribute, cameraPosition, cos, cross, exp, float, floor, fract, length, max, mix, mx_noise_float, normalize, positionGeometry, pow, sin, smoothstep, step, transformNormalToView, uniform, userData, uv, varying, vec2, vec3, vec4, pow2 } from 'three/tsl';
import { LAYERS } from '../../descriptors.js';
import { hexToLinearInto } from '../../sprites/typeColors.js';
import { Color } from 'three/webgpu';
import { rng } from '../signatureKit.js';
import { ownProgram, uf, uv3, veil, veilMesh } from './hallSet.js';

type F = Node<'float'>; type V3 = Node<'vec3'>; type V4 = Node<'vec4'>;
const N = (x: unknown): F => x as F; const N3 = (x: unknown): V3 => x as V3; const N4 = (x: unknown): V4 => x as V4;
const _c = new Color();
const lin = (hex: string, out: number[]): void => { hexToLinearInto(hex, _c); out.push(_c.r, _c.g, _c.b); };

// ---- things that grow ------------------------------------------------------------------------------------------------

/**
 * Collects tubes and leaf cards that grow along one line: `u` 0..1 is when a point comes out as the mesh's `grow` goes 0..1. A vertex
 * holds the line's own point (`position`), its way out from it (`off`), and (u, stiff, seed): the vertex stage draws it out.
 */
export class Growth {
  private readonly pos: number[] = []; private readonly off: number[] = []; private readonly nor: number[] = []; private readonly dat: number[] = []; private readonly col: number[] = [];
  private readonly idx: number[] = [];

  /** A tapering tube along `pts`, growing over [u0, u1]; `lump` roughens it, `flat` < 1 presses it to the ground. */
  tube(pts: readonly (readonly [number, number, number])[], r0: number, r1: number, u0: number, u1: number, hex: string, hexTop: string, o: { segs?: number; sides?: number; lump?: number; flat?: number; seed?: number } = {}): CatmullRomCurve3 {
    const curve = new CatmullRomCurve3(pts.map((p) => new Vector3(...p)), false, 'centripetal');
    const segs = o.segs ?? Math.max(8, Math.round(curve.getLength() * 7)); const sides = o.sides ?? 7; const lump = o.lump ?? 0.16; const r = rng((o.seed ?? 1) * 7919 + 13);
    const fr = curve.computeFrenetFrames(segs, false);
    const base: number[] = []; const top: number[] = []; lin(hex, base); lin(hexTop, top);
    const first = this.pos.length / 3; const p = new Vector3(); const d = new Vector3();
    const wob = Array.from({ length: sides }, () => r() * 2 - 1);
    for (let i = 0; i <= segs; i++) {
      const k = i / segs; curve.getPointAt(k, p);
      const rad = (r0 + (r1 - r0) * Math.pow(k, 0.8)) * (1 + lump * 0.6 * Math.sin(k * 19 + (o.seed ?? 0)));
      for (let j = 0; j < sides; j++) {
        const a = (j / sides) * Math.PI * 2 + k * 1.4;
        d.copy(fr.normals[i]!).multiplyScalar(Math.cos(a)).addScaledVector(fr.binormals[i]!, Math.sin(a));
        const rr = rad * (1 + lump * wob[j]! * (0.6 + 0.4 * Math.sin(k * 11 + j)));
        this.pos.push(p.x, p.y, p.z); this.off.push(d.x * rr, d.y * rr * (o.flat ?? 1), d.z * rr); this.nor.push(d.x, d.y, d.z);
        this.dat.push(u0 + (u1 - u0) * k, 0, wob[j]!);
        const t = Math.min(1, Math.max(0, d.y * 0.9 + 0.1 + (r() - 0.5) * 0.5));
        for (let c = 0; c < 3; c++) this.col.push(base[c]! + (top[c]! - base[c]!) * t);
      }
    }
    for (let i = 0; i < segs; i++) for (let j = 0; j < sides; j++) {
      const a = first + i * sides + j; const b = first + i * sides + ((j + 1) % sides); this.idx.push(a, a + sides, b, b, a + sides, b + sides);
    }
    return curve;
  }

  /** A leaf or petal: a bent quad of (w, l) at `p`, standing out along `out` and facing `up`, coming out at `u`. */
  leaf(p: Vector3, out: Vector3, up: Vector3, w: number, l: number, u: number, hex: string, tip: string, seed = 0): void {
    const side = new Vector3().crossVectors(out, up).normalize(); const n = new Vector3().crossVectors(side, out).normalize();
    const a: number[] = []; const b: number[] = []; lin(hex, a); lin(tip, b);
    const first = this.pos.length / 3;
    const v = (x: number, y: number, lift: number, c: readonly number[]): void => {
      this.pos.push(p.x, p.y, p.z); this.off.push(side.x * x + out.x * y + n.x * lift, side.y * x + out.y * y + n.y * lift, side.z * x + out.z * y + n.z * lift);
      this.nor.push(n.x, n.y, n.z); this.dat.push(u, 1, seed); this.col.push(c[0]!, c[1]!, c[2]!);
    };
    v(0, 0, 0, a); v(-w / 2, l * 0.45, l * 0.12, a); v(w / 2, l * 0.45, l * 0.12, a); v(0, l, 0, b);
    this.idx.push(first, first + 2, first + 1, first + 1, first + 2, first + 3);
  }

  /** A flower: `n` petals round a small heart. */
  flower(p: Vector3, up: Vector3, r: number, u: number, petal: string, tip: string, heart: string, n = 5, seed = 0): void {
    const a = Math.abs(up.y) < 0.9 ? new Vector3(0, 1, 0) : new Vector3(1, 0, 0);
    const x = new Vector3().crossVectors(up, a).normalize(); const y = new Vector3().crossVectors(up, x);
    for (let i = 0; i < n; i++) {
      const g = (i / n) * Math.PI * 2 + seed;
      const out = x.clone().multiplyScalar(Math.cos(g)).addScaledVector(y, Math.sin(g)).addScaledVector(up, 0.45).normalize();
      this.leaf(p, out, up, r * 0.75, r, u, petal, tip, seed);
    }
    for (let i = 0; i < 3; i++) {
      const g = (i / 3) * Math.PI * 2;
      this.leaf(p, x.clone().multiplyScalar(Math.cos(g)).addScaledVector(y, Math.sin(g)).addScaledVector(up, 1.6).normalize(), up, r * 0.3, r * 0.32, u, heart, heart, seed);
    }
  }

  build(): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.pos), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(this.nor), 3));
    g.setAttribute('off', new BufferAttribute(new Float32Array(this.off), 3));
    g.setAttribute('dat', new BufferAttribute(new Float32Array(this.dat), 3));
    g.setAttribute('color', new BufferAttribute(new Float32Array(this.col), 3));
    g.setIndex(this.idx);
    g.boundingSphere = new Sphere(new Vector3(0, 2, 0), 14);
    return g;
  }
}

/** Per-mesh numbers of `growMaterial` (`userData`): how far it has grown, how charred it is (0..1), how it glows. */
export interface GrowData { grow: number; char: number; glow: number }

/** The one material of everything `Growth` makes; `time` sways the leaves. */
export function growMaterial(): { readonly material: MeshStandardNodeMaterial; readonly time: UniformNode<'float', number> } {
  const time = uf('ewaGrowTime');
  const m = new MeshStandardNodeMaterial();
  const off = N3(attribute('off', 'vec3')); const dat = N3(attribute('dat', 'vec3')); const col = N3(attribute('color', 'vec3'));
  const grow = userData('grow', 'float') as unknown as F; const char = userData('char', 'float') as unknown as F; const glow = userData('glow', 'float') as unknown as F;
  // a tube is thin at its growing end; a leaf unfolds once the end has passed it
  const past = grow.mul(1.12).sub(dat.x);
  const tube = pow(smoothstep(0, 0.22, past), 0.7); const leaf = smoothstep(0.02, 0.14, past);
  const k = mix(tube, leaf, dat.y);
  const p = N3(positionGeometry);
  const sway = sin(time.mul(1.7).add(dat.z.mul(9)).add(p.x.mul(2.1))).mul(dat.y).mul(0.012);
  m.positionNode = p.add(off.mul(k)).add(vec3(sway, 0, sway));
  const vP = varying(p.add(off)); const vD = varying(dat);
  const grain = mx_noise_float(vP.mul(vec3(9, 3, 9))).mul(0.5).add(0.5);
  const bark = mix(float(1), grain.mul(0.75).add(0.5), float(1).sub(vD.y));
  const burnt = char.mul(smoothstep(0.2, 0.7, mx_noise_float(vP.mul(6)).mul(0.5).add(0.5).add(char.mul(0.5)))).clamp(0, 1);
  m.colorNode = vec4(mix(col.mul(bark), vec3(0.012, 0.009, 0.008), burnt), 1);
  m.roughnessNode = float(0.86);
  const edge = smoothstep(0.35, 0.5, burnt).mul(smoothstep(0.75, 0.55, burnt));
  m.emissiveNode = N3(vec3(2.4, 0.5, 0.06).mul(edge)).add(col.mul(glow).mul(vD.y));
  m.side = DoubleSide;
  m.name = 'ewa:hall-growth';
  m.userData = { ewaClass: 'prop' };
  ownProgram(m);
  return { material: m, time };
}

export function growMesh(name: string, g: Growth, mat: MeshStandardNodeMaterial): Mesh & { readonly grow: GrowData } {
  const m = new Mesh(g.build(), mat) as unknown as Mesh & { grow: GrowData };
  m.name = `ewa:hall:${name}`;
  const d: GrowData = { grow: 0, char: 0, glow: 0 };
  m.userData = d as unknown as Record<string, unknown>;
  m.grow = d;
  m.frustumCulled = false;
  m.castShadow = true; m.receiveShadow = true;
  m.layers.enable(LAYERS.dynamicShadow);
  return m;
}

// ---- arcs ------------------------------------------------------------------------------------------------------------

/** Bolts between pairs of points, one draw: `set(i, from, to, level, width)`; a level of 0 hides one. They jump to a new shape 18 times a second. */
export class Arcs {
  readonly mesh: Mesh;
  readonly time = uf('ewaArcTime'); readonly color = uv3('ewaArcCol', 0.4, 1.1, 3); readonly hot = uv3('ewaArcHot', 2.6, 3, 3.4);
  /** steadier for reduced effects (0..1) */
  readonly calm = uf('ewaArcCalm');
  private readonly a: InstancedBufferAttribute; private readonly b: InstancedBufferAttribute;

  constructor(readonly count: number, name: string) {
    const S = 22; const g = new InstancedBufferGeometry(); const p: number[] = []; const idx: number[] = [];
    // three strands a bolt: the trunk and two thin ones that leave it
    for (let k = 0; k < 3; k++) for (let i = 0; i <= S; i++) { const o = p.length / 3; p.push(i / S, -1, k, i / S, 1, k); if (i < S) idx.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); }
    g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setIndex(idx);
    this.a = new InstancedBufferAttribute(new Float32Array(count * 4), 4); this.b = new InstancedBufferAttribute(new Float32Array(count * 4), 4);
    this.a.setUsage(DynamicDrawUsage); this.b.setUsage(DynamicDrawUsage);
    g.setAttribute('aFrom', this.a); g.setAttribute('aTo', this.b);
    g.instanceCount = count;
    const m = veil(`arcs-${name}`, true);
    const q = N3(positionGeometry); const A = N4(attribute('aFrom', 'vec4')); const B = N4(attribute('aTo', 'vec4'));
    const from = N3(A.xyz); const to = N3(B.xyz); const level = A.w; const w = B.w;
    const beat = floor(this.time.mul(mix(float(18), float(3), this.calm)));
    const seed = N(from.x.mul(3.1).add(to.z.mul(5.7)).add(to.x.mul(1.9)).add(q.z.mul(17)));
    const len = length(to.sub(from)); const dir = normalize(to.sub(from).add(vec3(1e-4, 0, 0)));
    const sx = normalize(cross(dir, vec3(0.13, 1, 0.31))); const sy = cross(sx, dir);
    const jag = (u: F, ph: number): F => N(mx_noise_float(vec3(u.mul(7), beat.mul(1.7).add(ph), seed)).mul(0.62).add(mx_noise_float(vec3(u.mul(19), beat.mul(2.3).add(ph), seed)).mul(0.3)));
    const strand = step(0.5, q.z);
    const at = (u: F): V3 => {
      const belly = sin(u.mul(Math.PI)); const amp = belly.mul(len).mul(mix(float(0.17), float(0.4), strand));
      return N3(mix(from, to, u).add(sx.mul(jag(u, 0)).mul(amp)).add(sy.mul(jag(u, 40)).mul(amp)));
    };
    const u = N(q.x); const here = at(u); const ahead = at(N(u.add(0.02)));
    const across = normalize(cross(normalize(ahead.sub(here).add(vec3(0, 1e-5, 0))), normalize(cameraPosition.sub(here))));
    m.positionNode = here.add(across.mul(q.y).mul(w).mul(mix(float(1), float(0.45), strand)).mul(step(0.01, level)));
    const vy = varying(q.y); const vl = varying(level); const vk = varying(strand); const vu = varying(u);
    m.colorNode = Fn(() => {
      const core = exp(vy.mul(vy).mul(-26)); const halo = pow(float(1).sub(abs(vy)), 2.2).mul(0.34);
      const flick = fract(sin(beat.mul(12.9).add(seed)).mul(4373.5)).mul(0.5).add(0.6);
      const a = core.add(halo).mul(vl).mul(mix(flick, float(0.85), this.calm)).mul(mix(float(1), float(0.55), vk)).mul(smoothstep(0, 0.03, vu)).mul(smoothstep(1, 0.97, vu));
      return vec4(mix(N3(this.color), N3(this.hot), core), a.clamp(0, 1));
    })();
    this.mesh = veilMesh(`arcs:${name}`, g, m, 12);
  }

  set(i: number, from: Vector3, to: Vector3, level: number, width = 0.09): void {
    const a = this.a.array as Float32Array; const b = this.b.array as Float32Array; const o = i * 4;
    a[o] = from.x; a[o + 1] = from.y; a[o + 2] = from.z; a[o + 3] = level;
    b[o] = to.x; b[o + 1] = to.y; b[o + 2] = to.z; b[o + 3] = width;
  }

  off(i: number): void { (this.a.array as Float32Array)[i * 4 + 3] = 0; }

  /** After the frame's `set`s. */
  commit(time: number): void { this.time.value = time % 600; this.a.needsUpdate = true; this.b.needsUpdate = true; }
}

// ---- light on the ground and from above ------------------------------------------------------------------------------

/** A line of light round the ring's curb: `level` its strength, `from`..`share` the part of the circle that is lit (0 = the far side, both ways round). */
export class RimLight {
  readonly mesh: Mesh;
  readonly level = uf('ewaRimLevel'); readonly share = uf('ewaRimShare', 1); readonly time = uf('ewaRimTime'); readonly color = uv3('ewaRimCol', 1, 1, 1);
  /** 0 a steady line … 1 a running, broken one */
  readonly rough = uf('ewaRimRough');

  constructor(name: string, r0 = 3.42, r1 = 4.3, y = 0.2) {
    const g = new RingGeometry(r0, r1, 96, 3); g.rotateX(-Math.PI / 2); g.translate(0, y, 0);
    const m = veil(`rim-${name}`, true, false);
    m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -2;
    const p = N3(positionGeometry); const vP = varying(p);
    m.colorNode = Fn(() => {
      const r = length(vec2(vP.x, vP.z)); const a = atan(vP.x, vP.z.negate());
      const line = exp(pow2(r.sub((r0 * 2 + r1) / 3).mul(9)).negate()); const halo = smoothstep(r1, (r0 + r1) / 2, r).mul(smoothstep(r0, r0 + 0.1, r)).mul(0.3);
      const run = mx_noise_float(vec3(cos(a).mul(5), sin(a).mul(5), this.time.mul(5))).mul(0.5).add(0.5);
      const on = smoothstep(this.share.mul(Math.PI).add(0.04), this.share.mul(Math.PI).sub(0.04), abs(a));
      return vec4(N3(this.color), line.add(halo).mul(mix(float(1), pow2(run).mul(2), this.rough)).mul(on).mul(this.level).clamp(0, 1));
    })();
    this.mesh = veilMesh(`rim:${name}`, g, m, 8);
  }
}

/** Shafts of light falling into the hall from above, at `spots` [x, z, radius, lean]; one draw. */
export class Shafts {
  readonly mesh: Mesh;
  readonly level = uf('ewaShaftLevel'); readonly time = uf('ewaShaftTime'); readonly color = uv3('ewaShaftCol', 1, 0.9, 0.7);

  constructor(name: string, spots: readonly (readonly [number, number, number, number])[], height = 8.5) {
    const pos: number[] = []; const seed: number[] = []; const uvs: number[] = []; const idx: number[] = [];
    spots.forEach(([x, z, r, lean], i) => {
      const c = new CylinderGeometry(r * 0.45, r, height, 20, 1, true); const p = c.getAttribute('position'); const t = c.getAttribute('uv'); const o = pos.length / 3;
      for (let k = 0; k < p.count; k++) { const y = p.getY(k) + height / 2; pos.push(x + p.getX(k) + (y / height) * lean, y, z + p.getZ(k)); uvs.push(t.getX(k), y / height); seed.push(i * 1.7); }
      const ix = c.getIndex()!; for (let k = 0; k < ix.count; k++) idx.push(o + ix.getX(k)); c.dispose();
    });
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2)); g.setAttribute('seed', new BufferAttribute(new Float32Array(seed), 1)); g.setIndex(idx);
    g.computeVertexNormals();
    const m = veil(`shafts-${name}`, true);
    const vS = varying(attribute('seed', 'float') as unknown as F); const vN = varying(transformNormalToView(N3(attribute('normal', 'vec3'))));
    m.colorNode = Fn(() => {
      const t = uv(); const face = pow(abs(normalize(vN).z), 2.2);
      const ray = mx_noise_float(vec3(t.x.mul(9), vS, this.time.mul(0.13))).mul(0.5).add(0.6);
      return vec4(N3(this.color), face.mul(ray).mul(smoothstep(0, 0.3, t.y)).mul(max(smoothstep(1, 0.72, t.y), 0)).mul(this.level).mul(0.4).clamp(0, 1));
    })();
    this.mesh = veilMesh(`shafts:${name}`, g, m, 11);
  }
}
export { uniform };
