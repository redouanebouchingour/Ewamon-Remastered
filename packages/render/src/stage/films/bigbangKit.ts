/**
 * The set pieces of Big Bang (films/bigbang.ts). The sky is the skin the dragon used to wear: a dome of night plates held together by gold
 * seams. The plates come loose and go into one grain, the seams after them as a net of thread; what comes out of the grain is a new sky,
 * and the net again, as large as the world, with the first galaxies hanging in it.
 */
import type { Mesh } from 'three/webgpu';
import { BufferAttribute, BufferGeometry, IcosahedronGeometry, PlaneGeometry, Vector3 } from 'three/webgpu';
import {
  Fn, abs, atan, attribute, cos, cross, dot, exp, float, floor, fract, length, log, max, min, mix, mod, mx_noise_float, normalize, pow, positionGeometry,
  sin, smoothstep, step, uv, varying, vec2, vec3, vec4,
} from 'three/tsl';
import { N, N3, f, overlay, piece, spun, v3 } from '../cinemaKit.js';
import { rng } from '../signatureKit.js';
import { TAU, crisp, dishMesh, fbm, hash2, rgb, skyAlpha, skyMesh, starLayer } from './lensKit.js';
import type { F, V2, V3, V4 } from './lensKit.js';

// ---- the plates' drawing ------------------------------------------------------------------------------------------------------------------

/** A ball cut into plates of five and six corners (every corner of a shaken ball of triangles becomes a plate), and the seams between them. */
interface Shell { readonly plates: readonly { readonly mid: Vector3; readonly rim: readonly Vector3[] }[]; readonly seams: readonly (readonly [Vector3, Vector3])[] }
let shell: Shell | null = null;
function shellOf(): Shell {
  if (shell !== null) return shell;
  const ico = new IcosahedronGeometry(1, 3); const P = ico.getAttribute('position'); const r = rng(0x9b1d); const at = new Map<string, number>(); const pts: Vector3[] = []; const faces: [number, number, number][] = [];
  const id = (i: number): number => {
    const v = new Vector3().fromBufferAttribute(P, i); const k = `${v.x.toFixed(3)},${v.y.toFixed(3)},${v.z.toFixed(3)}`; let n = at.get(k);
    if (n === undefined) { n = pts.length; at.set(k, n); pts.push(v.add(new Vector3(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(0.2)).normalize()); }
    return n;
  };
  for (let t = 0; t < P.count; t += 3) faces.push([id(t), id(t + 1), id(t + 2)]);
  ico.dispose();
  const mids = faces.map(([a, b, c]) => pts[a]!.clone().add(pts[b]!).add(pts[c]!).normalize());
  const round: number[][] = pts.map(() => []); const sides = new Map<string, number[]>();
  faces.forEach((q, i) => { for (let k = 0; k < 3; k++) { round[q[k]!]!.push(i); const a = q[k]!; const b = q[(k + 1) % 3]!; const key = a < b ? `${a},${b}` : `${b},${a}`; const s = sides.get(key); if (s === undefined) sides.set(key, [i]); else s.push(i); } });
  const plates = pts.map((m, i) => {
    const u = new Vector3(0, 1, 0).cross(m); if (u.lengthSq() < 1e-4) u.set(1, 0, 0); u.normalize(); const w = m.clone().cross(u);
    const rim = round[i]!.map((n) => mids[n]!).sort((a, b) => Math.atan2(a.dot(w), a.dot(u)) - Math.atan2(b.dot(w), b.dot(u)));
    return { mid: rim.reduce((s, q) => s.add(q), new Vector3()).divideScalar(rim.length), rim };
  });
  const seams = [...sides.values()].filter((s) => s.length === 2).map((s) => [mids[s[0]!]!, mids[s[1]!]!] as const);
  shell = { plates, seams };
  return shell;
}

const set = (g: BufferGeometry, name: string, a: readonly number[], n: number): void => { g.setAttribute(name, new BufferAttribute(new Float32Array(a), n)); };

/** The night it wore, seen in direction `d`: indigo, a breath of violet, stars. */
const nightAt = (d: V3, own: F): V3 => {
  const a = starLayer(d, 13, 0.55, 0.075); const b = starLayer(d, 30, 0.6, 0.1); const n = fbm(N3(d.mul(2.6).add(own.mul(3))));
  return N3(mix(rgb(0.005, 0.004, 0.03), rgb(0.022, 0.014, 0.115), smoothstep(-0.35, 0.6, n)).add(rgb(0.006, 0.006, 0.03).mul(own)).add(rgb(1.5, 1.45, 1.8).mul(a.x.mul(1.5).add(b.x.mul(0.7)))));
};

/** The dome of plates. Unit: the sky's radius. `fall` 0 whole ... 1 every plate has gone into `to` (in sky radii from the middle). */
export class Plates {
  readonly mesh: Mesh;
  readonly level = f('ewaBangPlLevel'); readonly time = f('ewaBangPlTime'); readonly fall = f('ewaBangPlFall'); readonly to = v3('ewaBangPlTo');
  /** the direction the first ones come loose in; how brightly the seams burn */
  readonly from = v3('ewaBangPlFrom'); readonly hot = f('ewaBangPlHot', 1);

  constructor() {
    const pos: number[] = []; const mid: number[] = []; const sd: number[] = []; const rim: number[] = []; const r = rng(0x31c5);
    for (const p of shellOf().plates) {
      const s = [r(), r(), r(), r()];
      p.rim.forEach((a, i) => { const b = p.rim[(i + 1) % p.rim.length]!; for (const [q, e] of [[p.mid, 0], [a, 1], [b, 1]] as const) { pos.push(q.x, q.y, q.z); mid.push(p.mid.x, p.mid.y, p.mid.z); sd.push(...s); rim.push(e); } });
    }
    const g = new BufferGeometry(); set(g, 'position', pos, 3); set(g, 'middle', mid, 3); set(g, 'seed', sd, 4); set(g, 'rim', rim, 1);
    const mat = crisp(overlay('bigbang-plates', false)); mat.depthWrite = true;
    const p = N3(positionGeometry); const c = attribute('middle', 'vec3') as unknown as V3; const q = attribute('seed', 'vec4') as unknown as V4;
    const order = float(1).sub(dot(normalize(c), N3(this.from))).mul(0.5).mul(0.62).add(q.x.mul(0.38)).mul(0.66);
    const loose = smoothstep(order.sub(0.06), order.add(0.03), this.fall.mul(1.06)); const go = smoothstep(order, order.add(0.34), this.fall); const run = go.mul(go);
    const axis = N3(normalize(vec3(q.x.sub(0.5), q.y.sub(0.5), q.z.sub(0.5)).add(vec3(0.03, 0.02, 0))));
    const own = spun(N3(p.sub(c)), axis, N(loose.mul(q.y.mul(0.35).add(0.12)).add(run.mul(q.w.mul(4).add(2.5)))));
    // they swing round the grain on their way in
    const way = mix(c.mul(float(1).sub(loose.mul(q.z.mul(0.06).add(0.02)))), N3(this.to), run); const swing = cross(N3(vec3(0, 1, 0)), c.sub(N3(this.to))).mul(sin(go.mul(Math.PI)).mul(0.28));
    mat.positionNode = way.add(swing).add(own.mul(float(1.004).sub(loose.mul(0.03)).sub(run.mul(0.95))));
    const vP = varying(p); const vE = varying(attribute('rim', 'float') as unknown as F); const vS = varying(q); const vG = varying(go); const vL = varying(loose);
    mat.colorNode = Fn(() => {
      const line = smoothstep(0.962, 0.985, vE); const soft = smoothstep(0.82, 1, vE);
      const skin = nightAt(N3(normalize(vP)), vS.w).mul(float(1).add(vS.y.mul(0.35)));
      const sheen = smoothstep(0.09, 0, abs(fract(vP.x.add(vP.y.mul(0.7)).mul(1.6).add(vS.y)).sub(0.5))).mul(0.05);
      const gold = rgb(2.1, 1.25, 0.36).mul(this.hot.mul(line.mul(0.9).add(soft.mul(0.1))).mul(vL.mul(0.6).add(0.75)));
      return vec4(skin.add(rgb(0.5, 0.5, 0.9).mul(sheen)).add(gold).add(rgb(1.5, 0.85, 0.25).mul(pow(vG, 5).mul(0.4))), skyAlpha(this.level));
    })();
    this.mesh = piece('bigbang-plates', g, mat, -4);
  }
}

// ---- the net ---------------------------------------------------------------------------------------------------------------------------------

/** The seams alone: a net of gold thread on a unit ball. Scale the mesh: a sky, a ball between two claws, a grain. */
export class Net {
  readonly mesh: Mesh;
  readonly level = f('ewaBangNetLevel'); readonly time = f('ewaBangNetTime');
  /** the lens in the net's own space; how thick a thread is there; 0..1 how tangled it is */
  readonly eye = v3('ewaBangNetEye'); readonly thick = f('ewaBangNetThick', 0.004); readonly tangle = f('ewaBangNetTangle');
  /** 0..1: how white the thread burns; the share of the threads that is there */
  readonly hot = f('ewaBangNetHot'); readonly share = f('ewaBangNetShare', 1);
  private static readonly CUTS = 4;

  constructor() {
    const a: number[] = []; const b: number[] = []; const k: number[] = []; const r = rng(0x5e11); const n = Net.CUTS;
    for (const [p, q] of shellOf().seams) {
      const s = r();
      for (let i = 0; i < n; i++) for (const [t, side] of [[i, -1], [i + 1, -1], [i + 1, 1], [i, -1], [i + 1, 1], [i, 1]] as const) { a.push(p.x, p.y, p.z); b.push(q.x, q.y, q.z); k.push(t / n, side, s); }
    }
    const g = new BufferGeometry(); set(g, 'position', a, 3); set(g, 'goal', b, 3); set(g, 'knot', k, 3);
    const mat = crisp(overlay('bigbang-net', true));
    const A = N3(positionGeometry); const B = attribute('goal', 'vec3') as unknown as V3; const q = attribute('knot', 'vec3') as unknown as V3;
    const on = (t: F): V3 => {
      const p = mix(A, B, t); const bent = vec3(mx_noise_float(vec3(p.mul(2.3)).add(this.time.mul(0.5))), mx_noise_float(vec3(p.mul(2.3)).add(7.1).sub(this.time.mul(0.4))), mx_noise_float(vec3(p.mul(2.3)).add(13.7)));
      const sag = float(1).sub(t.mul(float(1).sub(t)).mul(this.tangle).mul(0.6));
      return N3(p.mul(sag).add(bent.mul(this.tangle).mul(0.45)));
    };
    const here = on(q.x as unknown as F); const next = on(N(q.x.add(0.05)));
    const wide = normalize(cross(next.sub(here), N3(this.eye).sub(here)).add(vec3(1e-5, 0, 0)));
    const far = length(N3(this.eye).sub(here)).clamp(0.02, 2);
    mat.positionNode = here.add(wide.mul(q.y.mul(this.thick).mul(far.mul(0.55).add(0.45))));
    const vK = varying(q);
    mat.colorNode = Fn(() => {
      const across = abs(vK.y); const core = smoothstep(0.55, 0, across); const soft = pow(float(1).sub(across).clamp(0, 1), 2);
      const bead = pow(sin(vK.x.mul(Math.PI)).oneMinus().clamp(0, 1), 3);          // brighter where threads meet
      const run = smoothstep(0.12, 0, abs(fract(vK.x.mul(0.5).add(vK.z).sub(this.time.mul(0.9))).sub(0.5))).mul(0.8);
      const col = mix(rgb(1.9, 1.05, 0.26), rgb(3, 2.7, 2.1), this.hot.mul(0.75).add(bead.mul(0.25)).add(run.mul(0.3)).clamp(0, 1));
      return vec4(col, core.mul(0.75).add(soft.mul(0.35)).mul(bead.mul(0.9).add(run).add(0.55)).mul(step(vK.z, this.share)).mul(this.level).clamp(0, 1));
    })();
    this.mesh = piece('bigbang-net', g, mat, 3);
  }
}

// ---- what is behind the night ------------------------------------------------------------------------------------------------------------------

/** One small spiral galaxy on the sky: towards `g`, `size` across, lying `flat` (0..1), in two colours. */
function galaxy(d: V3, g: readonly [number, number, number], size: number, flat: number, lean: number, heart: V3, arm: V3, turn: F): V3 {
  const G = new Vector3(...g).normalize(); const U = new Vector3(0, 1, 0).cross(G).normalize(); const W = G.clone().cross(U); const c = Math.cos(lean); const s = Math.sin(lean);
  const u = U.clone().multiplyScalar(c).addScaledVector(W, s); const w = W.clone().multiplyScalar(c).addScaledVector(U, -s);
  const q = vec2(dot(d, vec3(u.x, u.y, u.z)), dot(d, vec3(w.x, w.y, w.z)).div(flat)).div(size); const r = length(q).max(0.004);
  const a = atan(q.y, q.x).add(log(r).mul(2.6)).add(turn); const arms = pow(cos(a.mul(2)).mul(0.5).add(0.5), 2.2); const clot = mx_noise_float(vec3(q.mul(9), size * 40)).mul(0.5).add(0.75);
  const body = exp(r.mul(-3.1)).mul(arms.mul(clot).mul(1.5).add(0.16)); const core = exp(r.mul(r).mul(-46)).mul(2.2).add(exp(r.mul(-9)).mul(0.8));
  return N3(mix(arm, heart, exp(r.mul(-4))).mul(body).add(heart.mul(core)).mul(step(0.3, dot(d, vec3(G.x, G.y, G.z)))).mul(smoothstep(1.5, 0.9, r)));
}

/** Nothing; and then the first sky. Its front runs out from `at`: `front` 0 nothing yet ... 2.3 it is everywhere. */
export class Beyond {
  readonly mesh: Mesh;
  readonly level = f('ewaBangSkyLevel'); readonly time = f('ewaBangSkyTime'); readonly front = f('ewaBangSkyFront'); readonly at = v3('ewaBangSkyAt');

  constructor() {
    const { mesh, mat, dir } = skyMesh('bigbang');
    mat.colorNode = Fn(() => {
      const d = N3(normalize(dir)).toVar(); const off = float(1).sub(dot(d, N3(this.at))); const ragged = off.add(fbm(N3(d.mul(5))).mul(0.09)); const age = this.front.sub(ragged).toVar();
      const there = smoothstep(0, 0.1, age).mul(step(0.001, this.front)); const edge = exp(abs(age).mul(-16)).mul(step(0.001, this.front)).mul(smoothstep(2.3, 1.6, this.front));
      const n = fbm(N3(d.mul(1.7).add(vec3(0, 0, this.time.mul(0.02))))); const m = fbm(N3(d.mul(3.6).add(9))); const lace = pow(float(1).sub(abs(mx_noise_float(d.mul(3.1).add(n.mul(0.9))))).clamp(0, 1), 7);
      const gas = mix(rgb(0.02, 0.055, 0.3), rgb(0.27, 0.045, 0.25), smoothstep(-0.2, 0.5, m)).mul(pow(smoothstep(-0.45, 0.65, n), 1.6).add(0.05)).add(rgb(0.95, 0.5, 0.14).mul(lace.mul(smoothstep(-0.1, 0.5, n)).mul(0.6)));
      const s1 = starLayer(d, 12, 0.6, 0.085); const s2 = starLayer(d, 27, 0.7, 0.11); const stars = mix(rgb(1.7, 1.5, 1.1), rgb(1.1, 1.4, 2.1), s1.y).mul(s1.x.mul(1.7).add(s2.x.mul(0.8)));
      const turn = N(this.time.mul(-0.5)); const gold = rgb(1.9, 1.35, 0.6); const pale = rgb(1.5, 1.5, 1.7); const blue = rgb(0.3, 0.6, 1.6); const rose = rgb(1.4, 0.35, 0.8); const violet = rgb(0.7, 0.35, 1.6);
      const many = galaxy(d, [0.72, 0.42, 0.55], 0.46, 0.42, 0.5, gold, blue, turn).add(galaxy(d, [-0.75, 0.5, 0.42], 0.34, 0.6, -0.7, pale, rose, turn)).add(galaxy(d, [0.1, 0.72, 0.68], 0.2, 0.35, 1.2, gold, violet, turn))
        .add(galaxy(d, [-0.55, 0.38, -0.74], 0.48, 0.45, 0.3, gold, rose, turn)).add(galaxy(d, [0.62, 0.4, -0.68], 0.4, 0.55, -0.5, pale, blue, turn)).add(galaxy(d, [0.02, 0.62, -0.78], 0.18, 0.4, 0.9, gold, violet, turn));
      // what has just been made is white-hot and cools
      const young = mix(rgb(2.0, 1.45, 0.75), rgb(0, 0, 0), smoothstep(0, 0.5, age));
      const sky = gas.add(stars).add(many.mul(smoothstep(0.25, 0.8, age))).add(young.mul(0.8));
      return vec4(mix(rgb(0.0015, 0.001, 0.004), sky, there).add(rgb(2.6, 2.1, 1.3).mul(edge)), skyAlpha(this.level));
    })();
    this.mesh = mesh;
  }
}

// ---- the floor ---------------------------------------------------------------------------------------------------------------------------------

/** The night goes on underfoot, and goes the same way; after the blast a dark glass that holds the new sky. */
export class Floor {
  readonly mesh: Mesh;
  readonly level = f('ewaBangFlLevel'); readonly time = f('ewaBangFlTime');
  /** 0..1 how many of its plates are gone; the grain's light on it and where (x z from the middle); the foe's place */
  readonly gone = f('ewaBangFlGone'); readonly lamp = f('ewaBangFlLamp'); readonly lampAt = v3('ewaBangFlLampAt'); readonly hitAt = v3('ewaBangFlHit');
  /** the ring that runs out from the blast (m), its light; 0..1 the new sky in the glass */
  readonly ring = f('ewaBangFlRing'); readonly ringHot = f('ewaBangFlRingHot'); readonly sky = f('ewaBangFlSky');

  constructor() {
    const { mesh, mat, p, edge } = dishMesh('bigbang');
    mat.colorNode = Fn(() => {
      // plates of six corners, pushed out of true
      const w = p.mul(0.72).add(vec2(mx_noise_float(vec3(p.mul(0.5), 1)), mx_noise_float(vec3(p.mul(0.5), 8))).mul(0.5)).toVar(); const r = vec2(1, 1.7320508); const h = r.mul(0.5);
      const a = mod(w, r).sub(h); const b = mod(w.sub(h), r).sub(h); const g = mix(b, a, step(dot(a, a), dot(b, b))).toVar(); const id = w.sub(g); const own = hash2(floor(id.mul(4).add(0.5)) as unknown as V2);
      const q = abs(g); const rim = float(0.5).sub(max(dot(q, vec2(0.5, 0.8660254)), q.x));
      const near = length(p.sub(N3(this.lampAt).xz)); const order = near.div(9).mul(0.5).oneMinus().sub(0.4).mul(0.56).add(own.mul(0.34)); const left = smoothstep(order, order.add(0.3), this.gone);
      const plate = smoothstep(left.mul(0.56).sub(0.012), left.mul(0.56), rim).mul(step(left, 0.985));
      const d = N3(normalize(vec3(p.x, 3.2, p.y))); const s = starLayer(d, 26, 0.5, 0.09);
      const skin = mix(rgb(0.012, 0.01, 0.06), rgb(0.05, 0.03, 0.2), own).add(rgb(1.2, 1.2, 1.5).mul(s.x.mul(0.6)));
      const line = smoothstep(0.03, 0.01, rim.sub(left.mul(0.56))).mul(step(left, 0.9)); const gold = rgb(1.7, 1.0, 0.28).mul(line.mul(0.8));
      const pool = exp(near.mul(near).mul(-0.34)).mul(this.lamp);
      const old = skin.add(gold).mul(plate).add(rgb(0.9, 0.62, 0.25).mul(pool.mul(plate.mul(0.6).add(0.12))));
      const far = length(p.sub(N3(this.hitAt).xz)); const n = fbm(N3(vec3(p.mul(0.55), this.time.mul(0.05)))); const ripple = sin(far.mul(7).sub(this.time.mul(7))).mul(exp(far.mul(-0.5))).mul(0.5).add(0.5);
      const glass = mix(rgb(0.008, 0.018, 0.1), rgb(0.075, 0.018, 0.085), smoothstep(-0.3, 0.5, n)).add(rgb(0.95, 0.55, 0.18).mul(exp(far.mul(-0.62)).mul(ripple.mul(0.5).add(0.6)))).add(rgb(0.9, 0.9, 1.3).mul(s.x.mul(0.5)));
      const run = exp(abs(far.sub(this.ring)).mul(-5)).mul(this.ringHot);
      return vec4(mix(old, glass, this.sky.mul(smoothstep(this.ring.add(0.2), this.ring.sub(0.4), far))).add(rgb(2.2, 1.6, 0.8).mul(run)), this.level.mul(edge));
    })();
    this.mesh = mesh;
  }
}

// ---- the blast ---------------------------------------------------------------------------------------------------------------------------------

/** The moment itself on a card that faces the lens, behind whoever it hits: a white disc with a hard edge, hairlines of gold, rings. Half size 1. */
export class Blast {
  readonly mesh: Mesh;
  readonly level = f('ewaBangBlLevel'); readonly grow = f('ewaBangBlGrow'); readonly time = f('ewaBangBlTime');

  constructor() {
    const mat = crisp(overlay('bigbang-blast', false));
    mat.colorNode = Fn(() => {
      const q = uv().sub(0.5).mul(2); const r = length(q).max(1e-4); const a = atan(q.y, q.x).div(TAU).add(0.5); const g = this.grow;
      // needles of light: each as wide as its own number at the disc, and a point where it ends
      const needle = (n: number, seed: number, reach: number): F => {
        const c = a.mul(n); const h = hash2(vec2(floor(c), seed) as unknown as V2); const h2 = fract(h.mul(57.3)); const along = r.sub(g).div(g.mul(h.mul(h).mul(reach).add(0.12))); const wide = float(1).sub(along).clamp(0, 1).mul(h2.mul(0.26).add(0.05));
        return N(smoothstep(wide, wide.mul(0.7), abs(fract(c).sub(h2.mul(0.3).add(0.35)))).mul(step(along, 1)).mul(step(0.25, h)));
      };
      const disc = smoothstep(g, g.sub(0.008), r); const rays = max(needle(84, 3, 1.1), max(needle(37, 9, 2.1), needle(13, 21, 3.4))).mul(step(g, r)).mul(smoothstep(0, 0.05, g));
      const ring = (k: number, w: number): F => N(smoothstep(w, w * 0.3, abs(r.sub(g.mul(k)))).mul(step(0.01, g)));
      const rings = min(ring(1.18, 0.006).add(ring(1.46, 0.01).mul(0.8)).add(ring(1.9, 0.005).mul(0.6)), 1); const inner = smoothstep(g.mul(0.2), g, r);
      const light = mix(rgb(2.6, 2.5, 2.2), rgb(2.3, 1.55, 0.55), pow(inner, 3)); const halo = exp(r.sub(g).max(0).mul(-5.5)).mul(0.5).mul(smoothstep(0, 0.1, g));
      const col = mix(mix(rgb(0.1, 0.05, 0.4), rgb(1.7, 0.95, 0.25), halo.mul(1.5).clamp(0, 1)), rgb(2.4, 1.65, 0.62), max(rays, rings)); const on = max(max(disc, rays.mul(0.95)), max(rings, halo));
      return vec4(mix(col, light, disc), on.mul(this.level).mul(smoothstep(1, 0.92, r)).clamp(0, 1));
    })();
    this.mesh = piece('bigbang-blast', new PlaneGeometry(2, 2), mat, 1);
  }
}
