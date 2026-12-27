/**
 * The set pieces of the staged battle sequences (stage/cinema.ts): the energy strands, the shell that closes round a
 * creature and shatters, the backdrop the world falls away behind, the floor sigil and the pillar of light. Each is one
 * mesh moved entirely in the vertex shader by a few uniforms, so a frame writes scalars and allocates nothing.
 *
 * All of it is built hidden with the stage and compiled with the persistent arena (`Cinema.root`): a transformation adds
 * no program and no light mid-battle (C13). Additive and see-through pieces write the overlay MRT (sprites/overlayMrt.ts).
 */
import {
  AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, CylinderGeometry, DoubleSide, IcosahedronGeometry, Mesh, MeshBasicNodeMaterial,
  NormalBlending, PlaneGeometry, SphereGeometry, Vector3,
} from 'three/webgpu';
import type { Material, Node, UniformNode } from 'three/webgpu';
import {
  Fn, abs, atan, attribute, cameraPosition, cos, cross, dot, exp, float, floor, fract, length, max, min, mix, mx_noise_float, normalFlat, normalize,
  normalView, positionGeometry, positionLocal, positionViewDirection, pow, sin, smoothstep, step, uniform, userData, uv, varying, vec2, vec3, vec4,
} from 'three/tsl';
import { LAYERS } from '../descriptors.js';
import { OVERLAY_ALPHA_CUT, overlayMrt } from '../sprites/overlayMrt.js';
import { rng } from './signatureKit.js';

type F = Node<'float'>;
type V2 = Node<'vec2'>;
type V3 = Node<'vec3'>;
export type UF = UniformNode<'float', number>;
export type UV3 = UniformNode<'vec3', Vector3>;
const TAU = Math.PI * 2;

/** The colours of a sequence, linear HDR: `hot` the white-hot core, `accent` the band's colour, `deep` its shadow. */
export interface CinemaPalette { readonly hot: readonly [number, number, number]; readonly accent: readonly [number, number, number]; readonly deep: readonly [number, number, number]; readonly spark: readonly [number, number, number] }

export const f = (n: string, v = 0): UF => uniform(v).setName(n);
export const v3 = (n: string): UV3 => uniform(new Vector3()).setName(n);
export const N = (x: unknown): F => x as F;
export const N3 = (x: unknown): V3 => x as V3;

export function piece(name: string, geo: BufferGeometry, mat: Material, order: number): Mesh {
  const m = new Mesh(geo, mat);
  m.name = `ewa:cinema:${name}`;
  m.frustumCulled = false;        // moved in the vertex shader: the geometry's own bounds say nothing
  m.castShadow = false; m.receiveShadow = false;
  m.layers.set(LAYERS.fx);
  m.renderOrder = order;
  m.visible = false;
  return m;
}

let serial = 0;
/**
 * Two pieces of one kind build the same node graph, and three then hands the second the first one's compiled bindings (its
 * uniforms with it): each material is its own program to the cache.
 */
export function ownProgram(m: MeshBasicNodeMaterial): void {
  const key = `ewa:cinema:${++serial}`;
  m.customProgramCacheKey = () => key;
}

export function overlay(name: string, additive: boolean, facing = true): MeshBasicNodeMaterial {
  const m = new MeshBasicNodeMaterial();
  m.transparent = true;
  m.blending = additive ? AdditiveBlending : NormalBlending;
  m.depthWrite = false;
  m.depthTest = true;
  m.side = DoubleSide;
  m.fog = false;
  m.mrtNode = overlayMrt(facing);
  m.alphaTest = OVERLAY_ALPHA_CUT;
  m.name = `ewa:cinema-${name}`;
  ownProgram(m);
  m.userData = { ewaClass: 'fx' };
  return m;
}

/** `v` turned about the unit `axis` by `a` (Rodrigues). */
export function spun(v: V3, axis: V3, a: F): V3 {
  const c = cos(a); const s = sin(a);
  return N3(v.mul(c).add(cross(axis, v).mul(s)).add(axis.mul(dot(axis, v)).mul(float(1).sub(c))));
}

// ---- the flare -----------------------------------------------------------------------------------------------------------

/**
 * A soft light on a card turned to the camera: a hot heart, a halo and four thin rays. One material for every flare; the
 * colour and strength are per mesh (`userData`, `alphaOf`), as with the signature kit's glow.
 */
export class Flares {
  readonly material = overlay('flare', true);
  readonly geometry = new PlaneGeometry(2, 2);

  constructor() {
    const col = userData('sigColor', 'vec3') as unknown as V3; const a = userData('sigAlpha', 'float') as unknown as F;
    this.material.colorNode = Fn(() => {
      const q = uv().sub(0.5).mul(2); const r = length(q);
      const heart = exp(r.mul(r).mul(-34)); const halo = pow(float(1).sub(r).clamp(0, 1), 2.6).mul(0.4);
      const ray = exp(abs(q.y).mul(-46)).add(exp(abs(q.x).mul(-46)).mul(0.6)).mul(pow(float(1).sub(r).clamp(0, 1), 2)).mul(0.8);
      const s = heart.add(halo).add(ray).mul(a);
      return vec4(mix(col, vec3(3), heart.mul(0.6)), s.clamp(0, 1));
    })();
  }

  mesh(name: string): Mesh {
    const m = piece(name, this.geometry, this.material, 13);
    m.userData = { sigColor: new Vector3(1, 1, 1), sigColor2: new Vector3(), sigAlpha: 0, sigRim: 0 };
    return m;
  }

  dispose(): void { this.material.dispose(); this.geometry.dispose(); }
}

// ---- the strands ---------------------------------------------------------------------------------------------------------

/**
 * Ribbons of light that turn to the camera. First a braid between two points, growing from both ends until the ends meet;
 * then (`wrap`) they let go and wind round the creature like thread round a spool.
 */
export class Strands {
  static readonly COUNT = 16;
  private static readonly SEGS = 72;
  readonly mesh: Mesh;
  readonly from = v3('ewaStrFrom'); readonly to = v3('ewaStrTo');
  readonly centre = v3('ewaStrCentre');
  readonly headA = f('ewaStrHeadA'); readonly headB = f('ewaStrHeadB');
  readonly wrap = f('ewaStrWrap'); readonly level = f('ewaStrLevel');
  /** the spool: radius and height (m) */
  readonly radius = f('ewaStrRadius', 1); readonly height = f('ewaStrHeight', 1.6);
  readonly time = f('ewaStrTime'); readonly width = f('ewaStrWidth', 0.05); readonly arch = f('ewaStrArch', 0.8);
  readonly colorA = v3('ewaStrColA'); readonly colorB = v3('ewaStrColB'); readonly hot = v3('ewaStrHot');

  constructor() {
    const n = Strands.COUNT; const m = Strands.SEGS + 1;
    const a = new Float32Array(n * m * 2 * 3); const s = new Float32Array(n * m * 2 * 4); const idx: number[] = [];
    const r = rng(0x57a4);
    let o = 0;
    for (let i = 0; i < n; i++) {
      const sd = [r(), r(), r(), r()];
      for (let j = 0; j < m; j++) {
        for (const side of [-1, 1]) { a.set([j / Strands.SEGS, side, i / n], o * 3); s.set(sd, o * 4); o++; }
        if (j > 0) { const b = o - 4; idx.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); }
      }
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(a, 3));   // (along, side, strand): shaped in the vertex stage
    g.setAttribute('seed', new BufferAttribute(s, 4));
    g.setIndex(idx);
    this.mesh = piece('strands', g, this.material(), 12);
  }

  private material(): MeshBasicNodeMaterial {
    const mat = overlay('strands', true);
    const p = N3(positionGeometry); const sd = attribute('seed', 'vec4') as unknown as Node<'vec4'>;
    const A = N3(this.from); const B = N3(this.to); const C = N3(this.centre);
    const dir = normalize(B.sub(A)); const side = normalize(cross(dir, vec3(0, 1, 0))); const up = cross(side, dir);
    const wrapK = smoothstep(sd.x.mul(0.35), sd.x.mul(0.35).add(0.65), this.wrap);
    const curve = (u: F): V3 => {
      const belly = sin(u.mul(Math.PI));
      const th = sd.y.mul(TAU).add(u.mul(TAU).mul(sd.z.mul(1.2).add(0.7))).add(this.time.mul(sd.w.mul(1.5).add(2.2)));
      const r = belly.mul(sd.x.mul(0.42).add(0.1));
      const link = A.add(B.sub(A).mul(u)).add(vec3(0, 1, 0).mul(belly.mul(this.arch))).add(up.mul(sin(th).mul(r))).add(side.mul(cos(th).mul(r)));
      const tw = sd.y.mul(TAU).add(u.mul(TAU).mul(1.35)).add(this.time.mul(sd.w.mul(2).add(4.5)));
      const rr = this.radius.mul(sd.z.mul(0.35).add(1.02)).mul(mix(float(1.7), float(1), wrapK));
      const y = fract(sd.w.add(sd.x)).mul(0.75).add(u.mul(0.4)).mul(this.height);
      const spool = C.add(vec3(cos(tw).mul(rr), y, sin(tw).mul(rr)));
      return N3(mix(link, spool, wrapK));
    };
    const u = p.x;
    const at = curve(u); const ahead = curve(N(u.add(0.012)));
    const across = normalize(cross(normalize(ahead.sub(at)), normalize(cameraPosition.sub(at))));
    const taper = mix(float(1), sin(u.mul(Math.PI)), wrapK);
    mat.positionNode = at.add(across.mul(p.y).mul(this.width).mul(sd.w.mul(1.1).add(0.5)).mul(taper));
    const vu = varying(u); const vv = varying(p.y); const vs = varying(sd); const vw = varying(wrapK);
    mat.colorNode = Fn(() => {
      const fromA = smoothstep(this.headA, this.headA.sub(0.06), vu); const fromB = smoothstep(float(1).sub(this.headB), float(1.06).sub(this.headB), vu);
      const lit = mix(max(fromA, fromB), smoothstep(0, 0.12, vu).mul(smoothstep(1, 0.6, vu)), vw);
      const pulse = pow(sin(vu.mul(9).sub(this.time.mul(11)).add(vs.y.mul(TAU))).mul(0.5).add(0.5), 6);
      const core = exp(vv.mul(vv).mul(-14)); const halo = pow(float(1).sub(abs(vv)), 2).mul(0.35);
      const body = mix(N3(this.colorA), N3(this.colorB), smoothstep(0.42, 0.58, vu));
      // the running end burns white
      const tip = smoothstep(0.1, 0, abs(vu.sub(this.headA))).add(smoothstep(0.1, 0, abs(float(1).sub(this.headB).sub(vu)))).mul(float(1).sub(vw)).clamp(0, 1);
      const col = mix(body, N3(this.hot), core.mul(0.55).add(pulse.mul(0.45)).add(tip).clamp(0, 1));
      const a = core.add(halo).mul(lit).mul(this.level).mul(pulse.mul(0.7).add(0.65));
      return vec4(col, a.clamp(0, 1));
    })();
    return mat;
  }
}

// ---- the shell -----------------------------------------------------------------------------------------------------------

/**
 * Eighty splinters that fly in, close to a shell round the creature and burst. One look per band: `porcelain` 0 is the
 * Majin's black glass (spiked, torn out of the ground, cracking crimson), 1 the Tenjin's white porcelain (smooth, settling
 * from above in a spiral, its cracks mended with gold).
 */
export class Shell {
  readonly mesh: Mesh;
  readonly centre = v3('ewaShellCentre'); readonly size = v3('ewaShellSize');
  readonly close = f('ewaShellClose'); readonly porcelain = f('ewaShellKind');
  /** seconds since the burst (0 = whole) */
  readonly burst = f('ewaShellBurst');
  readonly crack = f('ewaShellCrack'); readonly tremble = f('ewaShellTremble'); readonly time = f('ewaShellTime');
  readonly accent = v3('ewaShellAccent'); readonly hot = v3('ewaShellHot');

  constructor() { this.mesh = piece('shell', Shell.geometry(), this.material(), 0); }

  /** Each face of a jittered icosphere as a splinter: an outer cap drawn up to a point, three flanks and an inner cap. */
  private static geometry(): BufferGeometry {
    const ico = new IcosahedronGeometry(1, 1);
    const P = ico.getAttribute('position');
    const pos: number[] = []; const cen: number[] = []; const sd: number[] = []; const edge: number[] = [];
    const r = rng(0x5e11);
    const jit = new Map<string, Vector3>();
    const at = (i: number): Vector3 => {
      const v = new Vector3().fromBufferAttribute(P, i);
      const k = `${v.x.toFixed(3)},${v.y.toFixed(3)},${v.z.toFixed(3)}`;
      let w = jit.get(k);
      if (w === undefined) { w = v.clone().add(new Vector3(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(0.3)).normalize(); jit.set(k, w); }
      return w;
    };
    for (let t = 0; t < P.count; t += 3) {
      const v = [at(t), at(t + 1), at(t + 2)];
      const c = v[0]!.clone().add(v[1]!).add(v[2]!).divideScalar(3);
      const n = c.clone().normalize();
      const s = [r(), r(), r(), r()];
      // `edge`: 1 on the rim, 0 at the caps' middle; `spike`: how far the point is drawn out along the normal
      const vert = (p: Vector3, e: number, spike: number): void => {
        pos.push(p.x - c.x, p.y - c.y, p.z - c.z); cen.push(c.x, c.y, c.z); sd.push(...s); edge.push(e, spike);
      };
      const inner = v.map((q) => q.clone().addScaledVector(n, -0.2).lerp(c.clone().addScaledVector(n, -0.2), 0.25));
      const mid = inner[0]!.clone().add(inner[1]!).add(inner[2]!).divideScalar(3);
      for (let i = 0; i < 3; i++) {
        const a = v[i]!; const b = v[(i + 1) % 3]!; const ia = inner[i]!; const ib = inner[(i + 1) % 3]!;
        vert(a, 1, 0); vert(b, 1, 0); vert(c, 0, 1);
        vert(b, 1, 0); vert(a, 1, 0); vert(ia, 0.4, 0);
        vert(b, 1, 0); vert(ia, 0.4, 0); vert(ib, 0.4, 0);
        vert(ib, 0.4, 0); vert(ia, 0.4, 0); vert(mid, 0, 0);
      }
    }
    ico.dispose();
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    g.setAttribute('centre', new BufferAttribute(new Float32Array(cen), 3));
    g.setAttribute('seed', new BufferAttribute(new Float32Array(sd), 4));
    g.setAttribute('edge', new BufferAttribute(new Float32Array(edge), 2));
    return g;
  }

  private material(): MeshBasicNodeMaterial {
    const mat = new MeshBasicNodeMaterial();
    const p = N3(positionGeometry); const c = attribute('centre', 'vec3') as unknown as V3;
    const sd = attribute('seed', 'vec4') as unknown as Node<'vec4'>; const e = attribute('edge', 'vec2') as unknown as V2;
    const pc = this.porcelain; const S = N3(this.size);
    const out = normalize(c);
    // closing: each splinter on its own beat; the Tenjin's settle from the crown down, the Majin's come as they please
    const order = mix(sd.x, c.y.mul(-0.5).add(0.5).mul(0.7).add(sd.x.mul(0.3)), pc);
    const k = smoothstep(0, 1, this.close.mul(1.7).sub(order.mul(0.7)).clamp(0, 1));
    const away = float(1).sub(k);
    const b = this.burst.mul(mix(float(1), float(0.62), pc));
    const spike = mix(pow(sd.y, 2).mul(0.7).add(0.1), float(0.06), pc);
    const axis = normalize(vec3(sd.y.sub(0.5), sd.z.sub(0.5), sd.w.sub(0.5)).add(vec3(0.01, 0.02, 0)));
    const turn = away.mul(sd.x.mul(5).add(3)).add(b.mul(sd.z.mul(9).add(4)));
    const gone = smoothstep(sd.w.mul(0.35).add(0.35), sd.w.mul(0.35).add(1.15), b);
    const grow = smoothstep(0, 0.12, k).mul(float(1).sub(gone));
    const shard = spun(N3(p.add(out.mul(spike.mul(e.y))).mul(S).mul(grow)), N3(axis), N(turn));
    const home = c.mul(S);
    // the Majin's rise out of the floor round it; the Tenjin's wind down from overhead
    const flat = normalize(vec3(c.x, 0, c.z).add(vec3(0.001, 0, 0)));
    const ground = flat.mul(S.x.mul(sd.y.mul(1.3).add(1.9))).add(vec3(0, 1, 0).mul(S.y.mul(-1.25)));
    const riseM = mix(ground, home, k).add(vec3(0, 1, 0).mul(sin(k.mul(Math.PI)).mul(S.y).mul(0.7)));
    const wa = away.mul(3.4); const wr = away.mul(1.9).add(1);
    const wound = vec3(home.x.mul(cos(wa)).sub(home.z.mul(sin(wa))).mul(wr), home.y.add(away.mul(S.y).mul(2.3)), home.x.mul(sin(wa)).add(home.z.mul(cos(wa))).mul(wr));
    const place = mix(riseM, wound, pc);
    const shake = out.mul(sin(this.time.mul(61).add(sd.z.mul(TAU)))).mul(this.tremble.mul(S.x).mul(0.05));
    const fly = out.add(vec3(sd.y.sub(0.5), sd.z.mul(0.5), sd.w.sub(0.5)).mul(0.5)).mul(S.x.mul(sd.x.mul(5).add(5.5))).mul(float(1).sub(exp(b.mul(-2.4))).div(2.4));
    const fall = vec3(0, 1, 0).mul(b.mul(b).mul(mix(float(-3.6), float(0.9), pc)));
    mat.positionNode = N3(this.centre).add(place).add(shake).add(fly).add(fall).add(shard);

    const vE = varying(e.x); const vC = varying(c); const vL = varying(p.add(c)); const vS = varying(sd); const vB = varying(b);
    mat.colorNode = Fn(() => {
      const n = N3(normalFlat); const v = N3(positionViewDirection);
      const key = max(dot(n, normalize(vec3(-0.4, 0.75, 0.55))), 0); const spec = pow(max(dot(n, normalize(vec3(-0.2, 0.5, 0.85))), 0), 22);
      const rim = pow(float(1).sub(abs(dot(n, v)).clamp(0, 1)), 2.6);
      // black glass: nearly nothing but edges; porcelain: pearl in a warm light
      const glass = vec3(0.008, 0.005, 0.006).add(vec3(0.022, 0.017, 0.019).mul(key)).add(vec3(0.8, 0.6, 0.55).mul(spec.mul(0.5))).add(N3(this.accent).mul(rim.mul(0.45)));
      const pearl = vec3(0.13, 0.115, 0.12).add(vec3(0.5, 0.45, 0.38).mul(key)).add(vec3(1, 0.96, 0.85).mul(spec.mul(0.5))).add(N3(this.accent).mul(rim.mul(0.25)));
      const base = mix(glass, pearl, pc);
      // the light through the joints and the cracks: it runs up the shell with `crack`
      const reach = this.crack.mul(1.5).sub(mix(vS.x, vC.y.mul(0.5).add(0.5), pc).mul(0.5)).clamp(0, 1);
      const joint = smoothstep(mix(float(0.86), float(0.8), pc), 1, vE);
      const vein = smoothstep(0.075, 0.0, abs(mx_noise_float(vL.mul(4.2).add(vS.w.mul(3))))).mul(0.85);
      const lit = joint.add(vein).clamp(0, 1).mul(reach);
      const beat = sin(this.time.mul(mix(float(19), float(5), pc)).add(vS.z.mul(4))).mul(0.18).add(0.9);
      const heat = exp(vB.mul(-2.6));
      const glow = mix(N3(this.accent), N3(this.hot), pow(lit, 3).mul(mix(float(1), float(0.45), pc))).mul(lit).mul(beat).mul(mix(float(0.35), float(1), heat));
      return vec4(base.add(glow), 1);
    })();
    mat.side = DoubleSide;
    mat.fog = false;
    mat.mrtNode = overlayMrt(true);          // the geometry carries no normals (they come from the derivatives)
    ownProgram(mat);
    mat.name = 'ewa:cinema-shell';
    mat.userData = { ewaClass: 'fx' };
    return mat;
  }
}

// ---- the backdrop --------------------------------------------------------------------------------------------------------

/**
 * The world falls away: a sphere round the creature, seen from inside. The Majin's is a black storm turning round it with
 * lightning in it; the Tenjin's a deep dawn with shafts standing up out of the horizon and slow stars.
 */
export class Backdrop {
  readonly mesh: Mesh;
  readonly level = f('ewaDropLevel'); readonly porcelain = f('ewaDropKind'); readonly time = f('ewaDropTime');
  /** 0..1: how far the sky has opened (the burst) */
  readonly open = f('ewaDropOpen');
  readonly accent = v3('ewaDropAccent'); readonly hot = v3('ewaDropHot'); readonly deep = v3('ewaDropDeep');
  /** a second colour on the side `split` points to (its length: how much of it) */
  readonly accent2 = v3('ewaDropAccent2'); readonly split = v3('ewaDropSplit');

  constructor() {
    const mat = overlay('backdrop', false);
    mat.side = BackSide;
    const vP = varying(positionLocal);
    mat.colorNode = Fn(() => {
      const d = normalize(vP).toVar();
      const h = d.y; const a = atan(d.z, d.x);
      const other = smoothstep(-0.22, 0.22, dot(d, N3(this.split))).mul(step(0.01, length(this.split)));
      const acc = mix(N3(this.accent), N3(this.accent2), other); const deep = mix(N3(this.deep), N3(this.accent2).mul(0.04), other);
      // the storm: bands of cloud wound round the axis, faster near the horizon
      const swirl = a.add(this.time.mul(0.55)).add(h.mul(2.6));
      const q = vec3(cos(swirl).mul(2.4), h.mul(3.4).sub(this.time.mul(0.35)), sin(swirl).mul(2.4));
      const cloud = mx_noise_float(q).mul(0.6).add(mx_noise_float(q.mul(2.7).add(this.time.mul(0.3))).mul(0.4));
      const bank = smoothstep(-0.15, 0.7, cloud);
      const bolt = smoothstep(0.03, 0, abs(mx_noise_float(q.mul(1.5).add(vec3(0, floor(this.time.mul(7)).mul(3.7), 0))))).mul(step(0.62, fract(sin(floor(this.time.mul(7)).mul(12.99)).mul(43758.5))));
      const storm = deep.mul(0.25).add(deep.mul(bank.mul(1.5))).add(acc.mul(pow(bank, 3).mul(0.22).mul(this.open.mul(1.6).add(0.6)))).add(N3(this.hot).mul(bolt.mul(0.55)));
      // the dawn: a gradient from a gold horizon to a deep crown, shafts, stars that hold still
      const rise = smoothstep(-0.12, 0.5, h);
      const shaft = pow(mx_noise_float(vec3(a.mul(2.6).add(this.time.mul(0.12)), 3.1, this.time.mul(0.1))).mul(0.5).add(0.5), 3).mul(smoothstep(0.95, 0.0, h)).mul(smoothstep(-0.3, 0.15, h));
      const cell = vec2(a.mul(14), h.mul(26)); const id = floor(cell); const fr = fract(cell).sub(0.5);
      const rnd = fract(sin(dot(id, vec2(127.1, 311.7))).mul(43758.5));
      const star = smoothstep(0.16, 0, length(fr)).mul(step(0.86, rnd)).mul(sin(this.time.mul(3).add(rnd.mul(40))).mul(0.35).add(0.65)).mul(smoothstep(0.05, 0.4, h));
      const dawn = mix(N3(this.accent).mul(0.2), N3(this.deep), rise).add(N3(this.accent).mul(shaft.mul(this.open.mul(1.1).add(0.35)))).add(N3(this.hot).mul(star.mul(0.8)));
      const col = mix(storm, dawn, this.porcelain);
      // a daylight sky is many times brighter than this one: a plain fade shows it until the last step, then snaps
      return vec4(col, float(1).sub(pow(float(1).sub(this.level.clamp(0, 1)), 5)));
    })();
    this.mesh = piece('backdrop', new SphereGeometry(1, 40, 24), mat, -5);
  }
}

// ---- the floor sigil -------------------------------------------------------------------------------------------------------

/** The band's mark on the ground, spreading from the creature's feet: the broken ring in burning cracks, or the whole one. */
export class FloorSigil {
  readonly mesh: Mesh;
  readonly level = f('ewaSigLevel'); readonly grow = f('ewaSigGrow'); readonly porcelain = f('ewaSigKind'); readonly time = f('ewaSigTime');
  readonly accent = v3('ewaSigAccent'); readonly hot = v3('ewaSigHot');

  constructor() {
    const mat = overlay('sigil', true, false);
    mat.polygonOffset = true; mat.polygonOffsetFactor = -3; mat.polygonOffsetUnits = -3;
    const q = uv().sub(0.5).mul(2);
    const r = length(q); const a = atan(q.y, q.x);
    const ring = (at: F, w: number): F => N(smoothstep(w, 0, abs(r.sub(at))));
    mat.colorNode = Fn(() => {
      // Majin: jagged cracks radiating out, forking as they go, and a ring with a gap torn in it
      const jag = mx_noise_float(vec3(q.mul(5), 1)).mul(0.5).add(mx_noise_float(vec3(q.mul(13), 4)).mul(0.22));
      const spoke = abs(fract(a.div(TAU).mul(9).add(jag.mul(0.55))).sub(0.5));
      const fork = abs(fract(a.div(TAU).mul(23).add(jag.mul(0.9))).sub(0.5));
      const crack = smoothstep(r.mul(0.02).add(0.075), 0, spoke.mul(r.add(0.2))).add(smoothstep(0.04, 0, fork.mul(r.add(0.1))).mul(smoothstep(0.35, 0.6, r)).mul(0.7));
      const turned = fract(a.sub(this.time.mul(0.5)).div(TAU));
      const broken = ring(N(float(0.72).add(sin(a.mul(17)).mul(0.012)).add(jag.mul(0.03))), 0.05).mul(smoothstep(0.03, 0.06, turned)).mul(smoothstep(0.55, 0.52, abs(turned.sub(0.03))));
      const embers = smoothstep(0.8, 0, r).mul(0.3).mul(sin(this.time.mul(12)).mul(0.2).add(0.9));
      const majin = crack.add(broken.mul(1.3)).add(embers);
      // Tenjin: three rings, twelve ticks and a rosette turning against each other, a lens at the heart
      const t = this.time.mul(0.35);
      const tick = smoothstep(0.07, 0, abs(fract(a.add(t).div(TAU).mul(12)).sub(0.5))).mul(step(0.76, r)).mul(step(r, 0.88));
      const petal = ring(N(float(0.5).add(cos(a.sub(t).mul(12)).mul(0.1))), 0.02).add(ring(N(float(0.5).sub(cos(a.sub(t).mul(12)).mul(0.1))), 0.02));
      const tenjin = ring(N(float(0.94)), 0.03).add(ring(N(float(0.72)), 0.018)).add(ring(N(float(0.2)), 0.03)).add(tick).add(petal.mul(0.8)).add(smoothstep(0.95, 0, r).mul(0.16));
      const mark = mix(majin, tenjin, this.porcelain).clamp(0, 1.4);
      const front = smoothstep(this.grow, this.grow.sub(0.12), r); const lip = smoothstep(0.1, 0, abs(r.sub(this.grow))).mul(smoothstep(1.02, 0.9, this.grow)).mul(0.6);
      const s = mark.mul(front).add(lip).mul(step(r, 1)).mul(this.level);
      return vec4(mix(N3(this.accent), N3(this.hot), pow(s.clamp(0, 1), 3).mul(0.7)), s.clamp(0, 1));
    })();
    const g = new PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2);
    this.mesh = piece('sigil', g, mat, 8);
  }
}

// ---- the pillar -----------------------------------------------------------------------------------------------------------

/** A column of light standing on the creature: torn and roaring for the Majin, straight and quiet for the Tenjin. */
export class Pillar {
  readonly mesh: Mesh;
  readonly level = f('ewaPilLevel'); readonly porcelain = f('ewaPilKind'); readonly time = f('ewaPilTime');
  readonly accent = v3('ewaPilAccent'); readonly hot = v3('ewaPilHot');

  constructor() {
    const mat = overlay('pillar', true);
    const g = new CylinderGeometry(1, 1, 1, 48, 24, true); g.translate(0, 0.5, 0);
    const p = N3(positionGeometry); const a = atan(p.z, p.x);
    const tongue = mx_noise_float(vec3(cos(a).mul(1.6), p.y.mul(3).sub(this.time.mul(3.4)), sin(a).mul(1.6)));
    const swell = mix(tongue.mul(0.34).add(float(1).sub(p.y).mul(0.2)), float(0), this.porcelain);
    mat.positionNode = vec3(p.x.mul(swell.add(1)), p.y, p.z.mul(swell.add(1)));
    const vA = varying(a); const vY = varying(p.y);
    mat.colorNode = Fn(() => {
      const flow = mx_noise_float(vec3(cos(vA).mul(2.6), vY.mul(4.5).sub(this.time.mul(mix(float(5.5), float(1.3), this.porcelain))), sin(vA).mul(2.6))).mul(0.5).add(0.5);
      const rays = pow(mx_noise_float(vec3(cos(vA).mul(5), this.time.mul(0.4), sin(vA).mul(5))).mul(0.5).add(0.5), 2);
      const body = mix(pow(flow, 2).mul(1.5), rays.mul(1.2).add(0.12), this.porcelain);
      const facing = abs(dot(normalView, positionViewDirection)).clamp(0, 1);
      const soft = mix(float(0.45), float(1), smoothstep(0, 0.5, facing));
      const s = body.mul(soft).mul(smoothstep(1, 0.25, vY)).mul(this.level);
      return vec4(mix(N3(this.accent), N3(this.hot), smoothstep(0.45, 1.1, body).mul(float(1).sub(vY.mul(0.6)))), min(s, 1));
    })();
    this.mesh = piece('pillar', g, mat, 11);
  }
}

