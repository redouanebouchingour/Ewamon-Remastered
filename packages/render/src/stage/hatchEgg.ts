/**
 * The egg of the hatch (stage/hatch.ts): a whole shell that really breaks. An egg-shaped surface is cut into jagged pieces once
 * (`eggGeometry`: Voronoi cells over a warped sphere, each piece with its thickness), and one vertex shader moves them all from a
 * few uniforms: light runs through the seams from where it was struck, pieces loosen, a few chips jump off per strike, and at the
 * end every piece flies. A frame writes scalars and allocates nothing.
 *
 * It lights itself (a key fixed to the lens), so it looks the same at noon, at night and in the sky. Paper-white with a zigzag band
 * like the drawn egg of the menus (client `ui/Egg.tsx`), its spots in the colours of what is inside; a bandborn's band is gold
 * with a crimson seam.
 */
import { BufferAttribute, BufferGeometry, DoubleSide, IcosahedronGeometry, MeshBasicNodeMaterial, Vector3 } from 'three/webgpu';
import type { Mesh, Node } from 'three/webgpu';
import {
  Fn, abs, acos, atan, attribute, dot, exp, float, fract, max, mix, mx_noise_float, normalize, positionGeometry, positionViewDirection, pow, sin,
  smoothstep, step, transformNormalToView, varying, vec3, vec4,
} from 'three/tsl';
import { overlayMrt } from '../sprites/overlayMrt.js';
import { N, N3, f, ownProgram, piece, spun, v3 } from './cinemaKit.js';
import type { UF, UV3 } from './cinemaKit.js';
import { rng } from './signatureKit.js';

type F = Node<'float'>;
type V3 = Node<'vec3'>;
type V4 = Node<'vec4'>;

export const EGG = Object.freeze({
  /** pieces, subdivisions of the ball they are cut from, thickness (of an egg 1 tall) */
  pieces: 46, detail: 11, thick: 0.035,
  /** widest radius, and how much narrower the top is */
  radius: 0.385, taper: 0.17,
  /** chips that jump off at each strike */
  chips: Object.freeze([2, 3, 5] as const),
  /** how long a flying piece lives at most (s) */
  flyS: 1.7,
});

/** Where the three strikes land: unit directions from the egg's middle, each toward the lens of its own shot. */
export const STRIKES: readonly (readonly [number, number, number])[] = Object.freeze([
  Object.freeze([0.28, 0.3, 0.91] as const), Object.freeze([-0.72, 0.12, 0.68] as const), Object.freeze([0.38, 0.72, 0.58] as const),
]);

/** The point of the egg (1 tall, standing on y 0) in direction `d` from its middle, and the surface's normal there. */
export function eggPoint(d: Vector3, out: Vector3, normal?: Vector3): Vector3 {
  const { radius: R, taper: k } = EGG;
  const flat = Math.hypot(d.x, d.z);
  const cx = flat > 1e-6 ? d.x / flat : 1; const cz = flat > 1e-6 ? d.z / flat : 0;
  if (normal !== undefined) {
    const nr = 0.5 * flat; const ny = R * d.y * (1 - k * d.y) + R * k * flat * flat;
    normal.set(cx * nr, ny, cz * nr).normalize();
  }
  const r = R * (1 - k * d.y);
  return out.set(d.x * r, 0.5 + 0.5 * d.y, d.z * r);
}

/** Lattice noise with straight flanks: its creases are what makes a seam jagged and not wavy. */
function jag(x: number, y: number, z: number, salt: number): number {
  const xi = Math.floor(x); const yi = Math.floor(y); const zi = Math.floor(z);
  const at = (i: number, j: number, l: number): number => { const s = Math.sin((xi + i) * 127.1 + (yi + j) * 311.7 + (zi + l) * 74.7 + salt * 19.19) * 43758.5453; return s - Math.floor(s); };
  const u = x - xi; const v = y - yi; const w = z - zi;
  const m = (a: number, b: number, t: number): number => a + (b - a) * t;
  return m(m(m(at(0, 0, 0), at(1, 0, 0), u), m(at(0, 1, 0), at(1, 1, 0), u), v), m(m(at(0, 0, 1), at(1, 0, 1), u), m(at(0, 1, 1), at(1, 1, 1), u), v), w) - 0.5;
}

/**
 * The shell in pieces. Per vertex: `position` and `normal` on the whole egg, `centre` of its piece, `seed` (4 numbers of its piece), `info`
 * (distance to the nearest seam, 0 outside / 0.5 broken edge / 1 inside, the strike its piece jumps off at or 0).
 */
export function eggGeometry(): BufferGeometry {
  const r = rng(0xe66);
  const n = EGG.pieces;
  const sites: Vector3[] = [];
  for (let i = 0; i < n; i++) {
    const y = 1 - (2 * (i + 0.5)) / n; const a = i * 2.399963; const q = Math.sqrt(1 - y * y);
    sites.push(new Vector3(Math.cos(a) * q + (r() - 0.5) * 0.24, y + (r() - 0.5) * 0.24, Math.sin(a) * q + (r() - 0.5) * 0.24).normalize());
  }
  const ball = new IcosahedronGeometry(1, EGG.detail);
  const P = ball.getAttribute('position');
  /** a vertex' nearness to every site, over the warped ball */
  const near = (v: Vector3): Float64Array => {
    const w = new Vector3(
      v.x + jag(v.x * 5, v.y * 5, v.z * 5, 1) * 0.3 + jag(v.x * 11, v.y * 11, v.z * 11, 4) * 0.12,
      v.y + jag(v.x * 5, v.y * 5, v.z * 5, 2) * 0.3 + jag(v.x * 11, v.y * 11, v.z * 11, 5) * 0.12,
      v.z + jag(v.x * 5, v.y * 5, v.z * 5, 3) * 0.3 + jag(v.x * 11, v.y * 11, v.z * 11, 6) * 0.12,
    ).normalize();
    return Float64Array.from(sites, (s) => w.dot(s));
  };
  const cache = new Map<string, Float64Array>();
  const nearOf = (v: Vector3): Float64Array => {
    const k = `${Math.round(v.x * 1e4)},${Math.round(v.y * 1e4)},${Math.round(v.z * 1e4)}`;
    let q = cache.get(k); if (q === undefined) { q = near(v); cache.set(k, q); } return q;
  };
  /** a corner of a cut triangle: where, and its nearness to the candidate sites */
  interface Corner { readonly p: Vector3; readonly d: Float64Array }
  const cells: Corner[][][] = Array.from({ length: n }, () => []);
  for (let t = 0; t < P.count; t += 3) {
    const tri: Corner[] = [0, 1, 2].map((i) => { const p = new Vector3().fromBufferAttribute(P, t + i).normalize(); return { p, d: nearOf(p) }; });
    const cand: number[] = [];
    for (let i = 0; i < n; i++) if (tri.some((c) => c.d[i]! > Math.max(...c.d) - 0.3)) cand.push(i);
    for (const i of cand) {
      let poly = tri;
      for (const j of cand) {
        if (j === i || poly.length < 3) continue;
        const next: Corner[] = [];
        for (let k = 0; k < poly.length; k++) {
          const a = poly[k]!; const b = poly[(k + 1) % poly.length]!;
          const fa = a.d[i]! - a.d[j]!; const fb = b.d[i]! - b.d[j]!;
          if (fa >= 0) next.push(a);
          if ((fa > 0 && fb < 0) || (fa < 0 && fb > 0)) {
            const u = fa / (fa - fb);
            next.push({ p: a.p.clone().lerp(b.p, u), d: a.d.map((x, q) => x + (b.d[q]! - x) * u) });
          }
        }
        poly = next;
      }
      if (poly.length >= 3) cells[i]!.push(poly);
    }
  }
  ball.dispose();

  const pos: number[] = []; const nor: number[] = []; const cen: number[] = []; const sd: number[] = []; const inf: number[] = [];
  const mid = new Vector3(0, 0.5, 0);
  const centres = cells.map((polys) => {
    const c = new Vector3(); let k = 0; const q = new Vector3();
    for (const poly of polys) for (const v of poly) { c.add(eggPoint(q.copy(v.p).normalize(), q)); k++; }
    return k === 0 ? mid.clone() : c.divideScalar(k);
  });
  // the chips: per strike the pieces nearest to it that have not gone yet
  const jumps = new Uint8Array(n);
  STRIKES.forEach((s, g) => {
    const dir = new Vector3(s[0], s[1], s[2]).normalize();
    const order = centres.map((c, i) => ({ i, a: c.clone().sub(mid).normalize().dot(dir) })).sort((a, b) => b.a - a.a);
    let left: number = EGG.chips[g]!;
    for (const o of order) { if (left === 0) break; if (jumps[o.i] === 0) { jumps[o.i] = g + 1; left--; } }
  });
  cells.forEach((polys, i) => {
    const c = centres[i]!; const s = [r(), r(), r(), r()]; const jump = jumps[i]!;
    const seam = (v: Corner): number => {
      let e = 1;
      for (let j = 0; j < n; j++) if (j !== i) { const l = sites[i]!.distanceTo(sites[j]!); const q = (v.d[i]! - v.d[j]!) / Math.max(1e-6, l); if (q < e) e = q; }
      return Math.max(0, e);
    };
    const put = (p: Vector3, m: Vector3, edge: number, side: number): void => {
      pos.push(p.x, p.y, p.z); nor.push(m.x, m.y, m.z); cen.push(c.x, c.y, c.z); sd.push(s[0]!, s[1]!, s[2]!, s[3]!); inf.push(edge, side, jump);
    };
    for (const poly of polys) {
      const out = poly.map((v) => { const m = new Vector3(); const p = eggPoint(v.p.clone().normalize(), new Vector3(), m); return { v, p, m, e: seam(v), q: p.clone().addScaledVector(m, -EGG.thick), in: m.clone().negate() }; });
      for (let k = 1; k + 1 < out.length; k++) {
        const a = out[0]!; const b = out[k]!; const d = out[k + 1]!;
        put(a.p, a.m, a.e, 0); put(b.p, b.m, b.e, 0); put(d.p, d.m, d.e, 0);
        put(a.q, a.in, a.e, 1); put(d.q, d.in, d.e, 1); put(b.q, b.in, b.e, 1);
      }
      for (let k = 0; k < out.length; k++) {
        const a = out[k]!; const b = out[(k + 1) % out.length]!;
        // an edge of the piece: both ends lie on the seam with the same neighbour
        let on = false;
        for (let j = 0; j < n && !on; j++) on = j !== i && Math.abs(a.v.d[i]! - a.v.d[j]!) < 1e-7 && Math.abs(b.v.d[i]! - b.v.d[j]!) < 1e-7;
        if (!on) continue;
        const w = b.p.clone().sub(a.p).cross(a.m).normalize();
        put(a.p, w, 0, 0.5); put(a.q, w, 0, 0.5); put(b.p, w, 0, 0.5);
        put(b.p, w, 0, 0.5); put(a.q, w, 0, 0.5); put(b.q, w, 0, 0.5);
      }
    }
  });
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
  g.setAttribute('centre', new BufferAttribute(new Float32Array(cen), 3));
  g.setAttribute('seed', new BufferAttribute(new Float32Array(sd), 4));
  g.setAttribute('info', new BufferAttribute(new Float32Array(inf), 3));
  return g;
}

/** The spots of the shell: direction from the middle and size (cosine of the angle); above and below the band. */
const SPOTS: readonly (readonly [number, number, number, number])[] = [
  [0.45, 0.62, 0.64, 0.955], [-0.55, 0.55, 0.62, 0.975], [-0.05, 0.93, 0.3, 0.97], [0.85, 0.5, -0.1, 0.96], [-0.8, 0.45, -0.4, 0.95], [0.2, 0.6, -0.78, 0.96],
  [0.1, -0.52, 0.85, 0.965], [-0.7, -0.5, 0.5, 0.955], [0.82, -0.45, 0.35, 0.97], [0.5, -0.6, -0.62, 0.95], [-0.45, -0.55, -0.7, 0.965], [0.35, -0.86, 0.35, 0.975],
];

export class HatchEgg {
  readonly mesh: Mesh;
  /** how far (rad) the light of each strike has run through the seams */
  readonly reach: readonly UF[] = [f('ewaEggReach0'), f('ewaEggReach1'), f('ewaEggReach2')];
  /** seconds since each strike's chips jumped (0 = still there) */
  readonly jump: readonly UF[] = [f('ewaEggJump0'), f('ewaEggJump1'), f('ewaEggJump2')];
  /** seconds since the whole shell burst (0 = it stands) */
  readonly burst: UF = f('ewaEggBurst');
  /** 0..1: how far the pieces stand apart */
  readonly loose: UF = f('ewaEggLoose');
  readonly tremble: UF = f('ewaEggTremble');
  readonly time: UF = f('ewaEggTime');
  /** 0..1: the light inside */
  readonly light: UF = f('ewaEggLight');
  /** 0..1: the whole egg burns white (it goes up, it comes down) */
  readonly blaze: UF = f('ewaEggBlaze');
  readonly accent: UV3 = v3('ewaEggAccent'); readonly hot: UV3 = v3('ewaEggHot');
  readonly spotA: UV3 = v3('ewaEggSpotA'); readonly spotB: UV3 = v3('ewaEggSpotB');
  /** 1: a bandborn's */
  readonly banded: UF = f('ewaEggBanded');

  constructor() {
    this.mesh = piece('egg', eggGeometry(), this.material(), 0);
  }

  private material(): MeshBasicNodeMaterial {
    const mat = new MeshBasicNodeMaterial();
    const p = N3(positionGeometry); const c = attribute('centre', 'vec3') as unknown as V3; const nr = attribute('normal', 'vec3') as unknown as V3;
    const sd = attribute('seed', 'vec4') as unknown as V4; const info = attribute('info', 'vec3') as unknown as V3;
    const heart = vec3(0, 0.5, 0);
    const out = normalize(c.sub(heart));
    const strikes = STRIKES.map((s) => normalize(vec3(s[0], s[1], s[2])));
    /** how much light has reached direction `d` (0..1) */
    const reached = (d: V3, rough: F): F => {
      let k: F = N(float(0));
      strikes.forEach((s, i) => { const at = acos(dot(d, s).clamp(-0.999, 0.999)); k = N(max(k, smoothstep(0, 0.22, this.reach[i]!.add(rough.mul(0.35)).sub(at)))); });
      return k;
    };
    // a chip's own clock, or the burst's
    let own: F = N(float(0));
    this.jump.forEach((j, i) => { own = N(own.add(j.mul(step(i + 0.5, info.z)).mul(step(info.z, i + 1.5)))); });
    const isChip = step(0.0001, own);
    const t = max(this.burst, own);
    const axis = normalize(vec3(sd.y.sub(0.5), sd.z.sub(0.5), sd.w.sub(0.5)).add(vec3(0.01, 0.02, 0)));
    const turn = N(t.mul(sd.z.mul(8).add(4)));
    const gone = smoothstep(sd.w.mul(0.4).add(0.55), sd.w.mul(0.4).add(1.25), t);
    const shard = spun(N3(p.sub(c)), N3(axis), turn).mul(float(1).sub(gone));
    const speed = mix(sd.x.mul(5).add(3.2), sd.x.mul(1.2).add(1.3), isChip);
    const wild = vec3(sd.y.sub(0.5), sd.z.mul(0.7), sd.w.sub(0.5)).mul(0.7);
    const fly = out.add(wild).mul(speed).mul(float(1).sub(exp(t.mul(-2.3))).div(2.3)).add(vec3(0, 1, 0).mul(t.mul(t).mul(mix(float(-1.1), float(-3.4), isChip))));
    const apart = out.mul(this.loose.mul(sd.x.mul(0.5).add(0.5)).mul(reached(N3(out), N(float(0)))).mul(0.055));
    const shake = out.mul(sin(this.time.mul(57).add(sd.z.mul(6.28)))).mul(this.tremble.mul(0.012));
    mat.positionNode = c.add(shard).add(fly).add(apart).add(shake);

    const vN = varying(transformNormalToView(spun(nr, N3(axis), turn))); const vP = varying(p); const vI = varying(info); const vS = varying(sd); const vT = varying(t);
    mat.colorNode = Fn(() => {
      const n = normalize(vN).toVar(); const v = N3(positionViewDirection);
      const d = normalize(vP.sub(heart).mul(vec3(1 / EGG.radius, 2, 1 / EGG.radius))).toVar();
      const inside = smoothstep(0.7, 0.8, vI.y); const edge = smoothstep(0.2, 0.3, vI.y).mul(float(1).sub(inside));
      // the paint: warm white, a zigzag band, spots in the colours of what is inside
      const a = atan(d.z, d.x).div(Math.PI * 2);
      const zig = abs(fract(a.mul(9)).sub(0.5)).mul(2).sub(0.5).mul(0.075);
      const h = vP.y.sub(0.47).sub(zig);
      const grain = mx_noise_float(vP.mul(26)).mul(0.035).add(mx_noise_float(vP.mul(7)).mul(0.03));
      let paint = N3(vec3(0.86, 0.8, 0.7).mul(grain.add(1)));
      SPOTS.forEach((s, i) => {
        const at = dot(d, normalize(vec3(s[0], s[1], s[2]))).add(mx_noise_float(vP.mul(9).add(i)).mul(0.006));
        paint = N3(mix(paint, i % 3 === 1 ? this.spotB : this.spotA, smoothstep(s[3], s[3] + 0.006, at).mul(0.92)));
      });
      const band = smoothstep(0.05, 0.046, abs(h)); const trim = smoothstep(0.066, 0.062, abs(h)).mul(float(1).sub(band)).mul(smoothstep(0.054, 0.056, abs(h)));
      paint = N3(mix(paint, mix(vec3(0.035, 0.035, 0.045), vec3(0.95, 0.56, 0.09), this.banded), band));
      paint = N3(mix(paint, mix(N3(this.spotA), vec3(0.6, 0.02, 0.02), this.banded), trim));
      paint = N3(mix(paint, vec3(0.62, 0.015, 0.015), smoothstep(0.012, 0.008, abs(h)).mul(this.banded)));
      // the light: a key and a fill that go with the lens, a glossy window, a rim in the colour of the stage
      const key = dot(n, normalize(vec3(-0.45, 0.62, 0.64))).mul(0.5).add(0.5); const fill = max(dot(n, normalize(vec3(0.8, -0.25, 0.4))), 0);
      const shade = pow(key, 1.7).mul(0.95).add(0.14).add(fill.mul(0.1));
      const gloss = pow(max(dot(n, normalize(vec3(-0.4, 0.55, 0.85))), 0), 38).mul(0.5);
      const rim = pow(float(1).sub(abs(dot(n, v)).clamp(0, 1)), 2.8);
      const face = paint.mul(shade).add(gloss).add(N3(this.accent).mul(rim.mul(0.22)));
      // the seams: dark hairlines first, then the light behind them, running out from the strikes
      const k = reached(N3(d), N(mx_noise_float(d.mul(6)))).toVar();
      const beat = sin(this.time.mul(9).add(vS.z.mul(2))).mul(0.12).add(0.95);
      const hair = smoothstep(0.03, 0, vI.x); const halo = exp(vI.x.mul(-26)); const core = smoothstep(0.016, 0.002, vI.x);
      const lit = N3(this.accent).mul(halo.mul(0.55)).add(mix(N3(this.accent), N3(this.hot), core).mul(core.mul(1.5))).mul(k).mul(beat).mul(this.light.mul(0.8).add(0.35));
      const cooled = exp(vT.mul(-2.2));
      const shell = face.mul(float(1).sub(hair.mul(k).mul(0.55))).add(lit.mul(cooled));
      const lined = vec3(0.5, 0.42, 0.34).mul(shade).add(mix(N3(this.accent), N3(this.hot), 0.35).mul(this.light.mul(0.42).mul(cooled)));
      const broke = vec3(0.7, 0.62, 0.52).mul(shade).add(N3(this.hot).mul(k.mul(this.light).mul(0.34).mul(cooled)));
      const body = mix(mix(shell, broke, edge), lined, inside);
      const white = mix(N3(this.hot), vec3(2.6), 0.4);
      return vec4(mix(body, white, this.blaze), 1);
    })();
    mat.side = DoubleSide;
    mat.fog = false;
    mat.mrtNode = overlayMrt(true);
    ownProgram(mat);
    mat.name = 'ewa:hatch-egg';
    mat.userData = { ewaClass: 'fx' };
    return mat;
  }

  /** Whole and dark again. */
  reset(): void {
    for (const u of [...this.reach, ...this.jump, this.burst, this.loose, this.tremble, this.light, this.blaze]) u.value = 0;
  }

  dispose(): void { this.mesh.geometry.dispose(); (this.mesh.material as MeshBasicNodeMaterial).dispose(); }
}
