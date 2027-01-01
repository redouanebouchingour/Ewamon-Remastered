/**
 * The set pieces of Demon Lord's Descent (films/descent.ts): a ruined cathedral at midnight. Real columns, ribs and a throne stand in
 * it (one material, lit by the window in its own shader), inside a shell that carries the walls and the one source of light: a broken
 * rose window of five leaves, hung wherever a shot needs it (`Hall.hang`). Black feathers, falling glass, and a card over the lens for
 * the two cuts.
 */
import { BackSide, BoxGeometry, BufferAttribute, BufferGeometry, CatmullRomCurve3, ConeGeometry, CylinderGeometry, PlaneGeometry, SphereGeometry, TubeGeometry, Vector3 } from 'three/webgpu';
import type { Mesh, Node } from 'three/webgpu';
import {
  Discard, Fn, abs, atan, attribute, cameraPosition, cos, cross, dot, exp, float, floor, fract, length, max, min, mix, mx_noise_float, normalWorld, normalize, positionGeometry,
  positionLocal, positionWorld, pow, sin, smoothstep, step, userData, uv, varying, vec2, vec3, vec4,
} from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { N, N3, f, overlay, piece, spun, v3 } from '../cinemaKit.js';
import { rng } from '../signatureKit.js';
import { stageFloor } from './crescentKit.js';

type F = Node<'float'>;
type V3 = Node<'vec3'>;
const TAU = Math.PI * 2;
const FIFTH = TAU / 5;

// ---- the five-leaf clover ------------------------------------------------------------------------------------------------------------

/** How far inside (< 0) a five-leaf clover of radius 1 the point (x, y) lies, and which leaf is nearest (0 … 4, the first pointing along +y). */
function clover(x: F, y: F): { readonly d: F; readonly leaf: F; readonly r: F; readonly across: F } {
  const a = atan(x, y).add(FIFTH / 2); const leaf = floor(a.div(FIFTH).add(5)).mod(5);
  const b = a.sub(floor(a.div(FIFTH)).mul(FIFTH)).sub(FIFTH / 2); const r = length(vec2(x, y));
  const px = r.mul(cos(b)); const py = abs(r.mul(sin(b)));
  const lobe = length(vec2(px.sub(0.66), py.sub(0.165))).sub(0.245);
  const root = max(py.mul(0.9).sub(px.mul(0.42)).add(0.012), px.sub(0.68));
  return { d: N(min(lobe, root)), leaf: N(leaf), r: N(r), across: N(py) };
}

// ---- the hall ---------------------------------------------------------------------------------------------------------------------------

/** The shell of the nave, seen from inside: walls lost in the dark, tall slits of red in them, and the rose. */
export class Hall {
  readonly mesh: Mesh;
  readonly level = f('ewaDesHallLevel'); readonly time = f('ewaDesHallTime');
  /** the rose: its direction from the lens, its right, its size (tan of half its angle) */
  readonly rose = v3('ewaDesRose'); readonly roseR = v3('ewaDesRoseR'); readonly size = f('ewaDesRoseSize', 0.4);
  /** how bright the night behind it burns; 0 whole … 1 its glass is out */
  readonly blaze = f('ewaDesBlaze', 1); readonly broken = f('ewaDesBroken'); readonly slits = f('ewaDesSlits', 1);

  constructor() {
    const mat = overlay('descent-hall', false);
    mat.side = BackSide;
    const vP = varying(N3(positionWorld)); const vL = varying(positionLocal);
    mat.colorNode = Fn(() => {
      // the walls: courses of stone, slits of window between the columns, mist lying low
      const l = normalize(vL); const a = atan(l.z, l.x); const h = vP.y.sub(this.floor);
      const grain = mx_noise_float(vec3(vP.mul(1.1))).mul(0.5).add(mx_noise_float(vec3(vP.mul(4.3))).mul(0.3)).add(0.5);
      const bay = fract(a.div(TAU).mul(14).add(0.5)).sub(0.5); const tip = float(6.6).sub(pow(abs(bay).mul(7), 2).mul(1.5));
      const slit = smoothstep(0.105, 0.08, abs(bay)).mul(smoothstep(0.1, -0.1, h.sub(tip))).mul(smoothstep(2.1, 2.5, h));
      const bars = smoothstep(0.02, 0.05, abs(fract(h.mul(1.3)).sub(0.5))).mul(smoothstep(0.004, 0.012, abs(bay)));
      const pane = fract(sin(dot(vec2(floor(h.mul(1.3).add(0.5)), floor(bay.mul(40)).add(floor(a.mul(2.2)).mul(7))), vec2(12.99, 78.23))).mul(43758.5));
      const slitC = mix(vec3(0.02, 0.045, 0.1), vec3(0.1, 0.19, 0.34), pane.mul(pane)).mul(step(0.18, pane)).mul(bars).mul(slit).mul(this.slits);
      const wall = vec3(0.0085, 0.0115, 0.021).mul(grain).add(vec3(0.016, 0.022, 0.042).mul(exp(h.max(0).mul(-0.42)).mul(mx_noise_float(vec3(cos(a).mul(3), h.mul(0.8).sub(this.time.mul(0.12)), sin(a).mul(3).add(this.time.mul(0.1)))).mul(0.5).add(0.6))));
      // the rose, on its own plane before the lens
      const e = normalize(vP.sub(cameraPosition)); const M = N3(this.rose); const R = N3(this.roseR); const U = cross(R, M);
      const z = dot(e, M); const front = step(0.1, z); const qx = dot(e, R).div(z.max(0.1)).div(this.size); const qy = dot(e, U).div(z.max(0.1)).div(this.size);
      const r = length(vec2(qx, qy)); const an = atan(qx, qy);
      // its stone: two rings, a five-leaf clover between them, twenty spokes outside it, a ring of small eyes at the rim
      const k = clover(N(qx.mul(1.32)), N(qy.mul(1.32)));
      const spoke = abs(fract(an.div(TAU).mul(20)).sub(0.5)).mul(r).mul(TAU / 20);
      const eyeA = an.sub(floor(an.div(TAU / 20)).mul(TAU / 20)).sub(TAU / 40); const eye = length(vec2(r.mul(cos(eyeA)).sub(0.885), r.mul(sin(eyeA)))).sub(0.088);
      const line = (d: F, w: number): F => N(smoothstep(w, w * 0.55, abs(d)));
      const outer = smoothstep(0.745, 0.76, r);
      const stone = max(max(max(line(N(r.sub(0.985)), 0.03), line(N(r.sub(0.755)), 0.02)), line(k.d, 0.03).mul(float(1).sub(outer))), max(line(N(eye), 0.018).mul(outer), line(N(r.sub(0.13)), 0.02)));
      const lead = max(stone, max(smoothstep(0.012, 0.006, spoke).mul(float(1).sub(outer)).mul(smoothstep(-0.02, 0.02, k.d)), line(N(fract(r.mul(7.3)).sub(0.5)), 0.04).mul(float(1).sub(outer)).mul(0.9)));
      const cell = vec2(floor(an.div(TAU).mul(20)), floor(r.mul(7.3).add(0.5))); const rnd = fract(sin(dot(cell, vec2(41.3, 289.1))).mul(43758.5));
      const hurt = smoothstep(0.02, 0.06, mx_noise_float(vec3(qx.mul(2.6), qy.mul(2.6), 3.3)).sub(mix(float(0.24), float(-0.3), this.broken))).mul(smoothstep(0.02, 0.08, k.r));
      const leafC = mix(vec3(0.42, 0.004, 0.006), vec3(1.05, 0.045, 0.012), rnd); const webC = mix(vec3(0.035, 0.004, 0.03), vec3(0.26, 0.003, 0.012), rnd.mul(rnd));
      const seed = mx_noise_float(vec3(qx.mul(9), qy.mul(9), 2)).mul(0.28).add(0.9);
      const glass = mix(mix(webC, leafC, smoothstep(0.01, -0.01, k.d)), vec3(0.62, 0.022, 0.01), outer.mul(smoothstep(0.01, -0.01, eye))).mul(seed);
      // through the holes the night itself shows: cold cloud going by
      const sky = mix(vec3(0.05, 0.11, 0.24), vec3(0.008, 0.016, 0.04), mx_noise_float(vec3(qx.mul(1.6).add(this.time.mul(0.25)), qy.mul(3), 7)).mul(0.5).add(0.5));
      const inside = smoothstep(1.0, 0.985, r).mul(front);
      const lit = mix(mix(glass.mul(this.blaze), sky, hurt), vec3(0.004, 0.003, 0.005), lead.mul(mix(float(1), smoothstep(-0.25, 0.05, mx_noise_float(vec3(qx.mul(3.1), qy.mul(3.1), 9))), this.broken)));
      const halo = exp(r.sub(0.9).max(0).mul(-3.1)).mul(0.07).mul(front).mul(this.blaze).mul(float(1).sub(this.broken.mul(0.75)));
      const col = mix(wall.add(slitC.mul(float(1).sub(smoothstep(1.35, 1.0, r).mul(front)))), lit, inside).add(vec3(1, 0.035, 0.02).mul(halo));
      return vec4(col, float(1).sub(pow(float(1).sub(this.level.clamp(0, 1)), 5)));
    })();
    this.mesh = piece('descent-hall', shell(), mat, -6);
  }
  readonly floor = f('ewaDesHallFloor');
}

/** A round shell drawn out into the corners, so that the columns stand inside it. */
function shell(): BufferGeometry {
  const g = new SphereGeometry(1, 56, 30); const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) { const x = p.getX(i); const z = p.getZ(i); const r = Math.hypot(x, z); if (r < 1e-5) continue; const k = Math.pow((x / r) ** 4 + (z / r) ** 4, -0.25); p.setX(i, x * k); p.setZ(i, z * k); }
  return g;
}

/** The stone that stands in the nave. Lit by the rose: `lamp` is where its light comes from (world), `glow` how much of it there is. */
export class Stones {
  readonly material = overlay('descent-stone', false);
  readonly nave: Mesh; readonly throne: Mesh;
  readonly level = f('ewaDesStoneLevel'); readonly lamp = v3('ewaDesLamp'); readonly glow = f('ewaDesLampGlow', 1); readonly floor = f('ewaDesStoneFloor');
  /** 0 … 1: what stands near the lens gives way to it (it goes home between the columns, and one of them was always in its way). */
  readonly part = f('ewaDesStonePart');

  constructor() {
    const mat = this.material; mat.depthWrite = true;
    const P = varying(N3(positionWorld)); const nw = varying(N3(normalWorld));
    mat.colorNode = Fn(() => {
      const n = normalize(nw); const to = N3(this.lamp).sub(P); const L = normalize(to); const V = normalize(cameraPosition.sub(P));
      const h = P.y.sub(this.floor);
      const grain = mx_noise_float(P.mul(3.1)).mul(0.5).add(mx_noise_float(P.mul(11)).mul(0.35)).add(0.75);
      const course = smoothstep(0.0, 0.03, abs(fract(h.mul(1.55)).sub(0.5))).mul(0.45).add(0.55);
      const key = max(dot(n, L), 0); const graze = pow(float(1).sub(abs(dot(n, V)).clamp(0, 1)), 3).mul(max(dot(V.negate(), L), 0).mul(0.9).add(0.1));
      const near = smoothstep(14, 3, length(to)).mul(0.7).add(0.3);
      // moonlight from nowhere in particular: it only says where the stone is
      const cold = max(n.y.mul(0.3).add(n.x.mul(0.25)).add(0.5), 0).add(pow(float(1).sub(abs(dot(n, V)).clamp(0, 1)), 4).mul(1.6));
      const col = vec3(0.016, 0.021, 0.037).mul(cold).mul(grain).mul(course).add(vec3(0.34, 0.012, 0.009).mul(key.mul(grain).mul(course).mul(near).mul(this.glow))).add(vec3(1.1, 0.06, 0.035).mul(graze.mul(this.glow).mul(0.7)))
        .add(vec3(0.03, 0.003, 0.004).mul(exp(h.max(0).mul(-0.9))).mul(this.glow));
      const way = mix(float(1), smoothstep(2.6, 5.4, length(cameraPosition.xz.sub(P.xz))), this.part);
      const a = float(1).sub(pow(float(1).sub(this.level.clamp(0, 1)), 5)).mul(way).toVar();
      Discard(a.lessThan(0.01));
      return vec4(col, a);
    })();
    this.nave = piece('descent-nave', nave(), mat, -4); this.throne = piece('descent-throne', throne(), mat, -4);
  }
  dispose(): void { this.material.dispose(); this.nave.geometry.dispose(); this.throne.geometry.dispose(); }
}

const join = (list: BufferGeometry[]): BufferGeometry => { const g = mergeGeometries(list.map((x) => { const y = x.index === null ? x : x.toNonIndexed(); y.deleteAttribute('uv'); return y; }), false); for (const x of list) x.dispose(); return g; };
const arch = (pts: readonly (readonly [number, number, number])[], r: number, n = 18): BufferGeometry => new TubeGeometry(new CatmullRomCurve3(pts.map((p) => new Vector3(...p))), n, r, 6, false);

/** Eight clustered columns in two rows and the pointed ribs that spring from them (metres; the nave runs along x, its floor is y 0). */
function nave(): BufferGeometry {
  const out: BufferGeometry[] = []; const Z = 4.35; const X = [-4.6, -1.55, 1.55, 4.6]; const TOP = 6.4; const APEX = 10.6;
  const post = (r: number, h: number, x: number, y: number, z: number, seg = 9, r1 = r): void => { out.push(new CylinderGeometry(r1, r, h, seg, 1, true).translate(x, y + h / 2, z)); };
  for (const x of X) for (const s of [-1, 1]) {
    post(0.27, TOP, x, 0, s * Z, 12); post(0.52, 0.34, x, 0, s * Z, 12, 0.46); post(0.42, 0.2, x, 0.34, s * Z, 12, 0.3); post(0.28, 0.42, x, TOP - 0.2, s * Z, 12, 0.52);
    for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.785; post(0.095, TOP, x + Math.cos(a) * 0.3, 0, s * Z + Math.sin(a) * 0.3, 7); }
    // across the nave, and crosswise to the next column
    out.push(arch([[x, TOP, s * Z], [x, TOP + 1.9, s * (Z - 0.55)], [x, TOP + 3.3, s * (Z - 2.1)], [x, APEX, 0]], 0.13));
    for (const dx of [-3.05, 3.05]) { const e = x + dx; if (Math.abs(e) > 4.7) continue; out.push(arch([[x, TOP, s * Z], [x + dx * 0.14, TOP + 1.9, s * (Z - 0.6)], [x + dx * 0.34, TOP + 3.2, s * (Z - 2.1)], [x + dx * 0.5, APEX - 0.1, 0]], 0.085, 14)); }
    const i = X.indexOf(x); if (i < X.length - 1) { const n = X[i + 1]!; out.push(arch([[x, TOP - 1.7, s * Z], [x + 0.35, TOP - 0.3, s * Z], [(x + n) / 2, TOP + 1.2, s * Z], [n - 0.35, TOP - 0.3, s * Z], [n, TOP - 1.7, s * Z]], 0.1, 18)); }
  }
  return join(out);
}

/** A tall black throne, one unit = the demon's height; whoever sits on it faces +x, the floor is y 0, its seat's front edge is at x 0. */
function throne(): BufferGeometry {
  const out: BufferGeometry[] = [];
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, lean = 0): void => { out.push(new BoxGeometry(w, h, d).rotateZ(lean).translate(x, y, z)); };
  const spike = (r: number, h: number, x: number, y: number, z: number, lean = 0, side = 0): void => { out.push(new ConeGeometry(r, h, 5).translate(0, h / 2, 0).rotateZ(lean).rotateX(side).translate(x, y, z)); };
  box(0.42, 0.1, 0.56, -0.24, 0.17, 0); box(0.36, 0.14, 0.5, -0.25, 0.07, 0);
  box(0.07, 0.95, 0.5, -0.46, 0.66, 0, 0.07);
  for (const s of [-1, 1]) {
    box(0.44, 0.07, 0.09, -0.24, 0.4, s * 0.31); box(0.07, 0.34, 0.08, -0.05, 0.2, s * 0.31); spike(0.055, 0.16, -0.03, 0.42, s * 0.31);
    box(0.09, 1.3, 0.09, -0.46, 0.66, s * 0.3, 0.05); spike(0.07, 0.42, -0.49, 1.28, s * 0.3, 0.08, s * 0.1); spike(0.045, 0.3, -0.48, 1.08, s * 0.37, 0.05, s * 0.5); spike(0.05, 0.34, -0.5, 1.1, s * 0.17, 0.08, s * 0.05);
  }
  spike(0.085, 0.66, -0.5, 1.08, 0, 0.08);
  return join(out);
}

// ---- the floor ----------------------------------------------------------------------------------------------------------------------------

/** Black marble, the light of the rose lying on it, and the sigil. In its own frame the blow runs along +x (m from the middle). */
export class Marble {
  static readonly R = 8.6;
  readonly mesh: Mesh;
  readonly level = f('ewaDesFloorLevel'); readonly time = f('ewaDesFloorTime');
  readonly me = f('ewaDesMe', -2); readonly foe = f('ewaDesFoe', 2);
  /** the pool of light: where along the line, how wide, how strong */
  readonly poolX = f('ewaDesPoolX'); readonly poolR = f('ewaDesPoolR', 2); readonly pool = f('ewaDesPool');
  /** the clover: its radius (m), how many of its leaves are drawn (0..5), how hot its outline burns */
  readonly size = f('ewaDesSigilSize', 1.5); readonly leaves = f('ewaDesLeaves'); readonly heat = f('ewaDesSigilHeat');
  /** how far the floor has cracked round the foe (m) */
  readonly crack = f('ewaDesCrack');

  constructor() {
    const mat = overlay('descent-floor', false, false);
    mat.polygonOffset = true; mat.polygonOffsetFactor = -4; mat.polygonOffsetUnits = -4;
    const vP = varying(positionLocal); const P = varying(N3(positionWorld));
    mat.colorNode = Fn(() => {
      const x = vP.x.mul(Marble.R); const z = vP.z.mul(Marble.R); const r0 = length(vec2(x, z));
      const tx = x.div(0.92); const tz = z.div(0.92); const seam = min(abs(fract(tx).sub(0.5)), abs(fract(tz).sub(0.5))); const odd = floor(tx.add(0.5)).add(floor(tz.add(0.5))).mod(2).abs();
      const veins = smoothstep(0.03, 0, abs(mx_noise_float(vec3(x.mul(0.9), z.mul(0.9), odd.mul(7))))).mul(0.5);
      const wear = mx_noise_float(vec3(x.mul(2.2), z.mul(2.2), 3)).mul(0.5).add(0.5);
      const stone = vec3(0.0062, 0.0074, 0.0125).mul(odd.mul(1.1).add(0.65)).add(vec3(0.014, 0.01, 0.014).mul(veins)).mul(smoothstep(0, 0.018, seam).mul(0.8).add(0.2));
      // light through tracery, broken into patches, and its shine on the polish towards the lens
      const q = length(vec2(x.sub(this.poolX), z.mul(1.5))).div(this.poolR); const an = atan(x.sub(this.poolX), z.mul(1.5));
      const bars = smoothstep(0.1, 0.3, abs(sin(an.mul(5)))).mul(smoothstep(0.05, 0.14, abs(q.sub(0.62)))).mul(0.75).add(0.25);
      const light = exp(q.mul(q).mul(-2.2)).mul(bars).mul(wear.mul(0.7).add(0.5)).mul(this.pool);
      const V = normalize(cameraPosition.sub(P)); const shine = pow(float(1).sub(abs(V.y).clamp(0, 1)), 4).mul(wear).mul(this.pool).mul(0.16);
      // the sigil
      const sx = x.sub(this.foe).div(this.size); const sz = z.div(this.size); const k = clover(N(sz), N(sx.negate()));
      const drawn = smoothstep(0, 1, this.leaves.sub(k.leaf)); const scar = mx_noise_float(vec3(sx.mul(5), sz.mul(5), 2)).mul(0.5).add(mx_noise_float(vec3(sx.mul(17), sz.mul(17), 5)).mul(0.35));
      const d = k.d.add(scar.mul(0.022)); const reach = smoothstep(drawn.mul(1.15), drawn.mul(1.15).sub(0.12), k.r).mul(step(0.01, drawn));
      const body = smoothstep(0.012, -0.012, d).mul(reach);
      const edge = exp(abs(d).mul(mix(float(-42), float(-95), step(d, 0)))).mul(1.25).add(exp(d.max(0).mul(-9)).mul(0.17).mul(step(0, d))).mul(reach).mul(smoothstep(1.5, 0.9, k.r));
      const vein = smoothstep(0.016, 0.004, k.across).mul(smoothstep(0.86, 0.5, k.r)).add(smoothstep(0.012, 0.003, abs(fract(k.r.mul(6).sub(k.across.mul(5))).sub(0.5)).mul(0.16)).mul(0.7)).mul(body);
      const all = smoothstep(4.6, 5, this.leaves); const rim = exp(abs(k.r.sub(1.1)).mul(-60)).add(exp(abs(k.r.sub(1.2)).mul(-90)).mul(smoothstep(-0.2, 0.3, sin(atan(sz, sx).mul(35).add(this.time.mul(2)))))).mul(all);
      const beat = sin(this.time.mul(31)).mul(0.1).add(0.95);
      const hot = vec3(2.3, 0.05, 0.03).mul(edge.add(vein.mul(0.3)).add(rim).mul(this.heat).mul(beat));
      // cracks out from where it was struck
      const c = vec2(x.sub(this.foe), z); const cr = length(c); const ca = atan(c.y, c.x); const j = mx_noise_float(vec3(c.mul(2.3), 1)).mul(0.6).add(mx_noise_float(vec3(c.mul(6), 4)).mul(0.22));
      const web = smoothstep(cr.mul(0.022).add(0.045), 0, abs(fract(ca.div(TAU).mul(11).add(j.mul(0.6))).sub(0.5)).mul(cr.add(0.15))).mul(smoothstep(this.crack.max(0.001), this.crack.mul(0.5), cr)).mul(step(0.01, this.crack));
      const col = mix(stone.add(vec3(0.62, 0.022, 0.014).mul(light)).add(vec3(0.5, 0.016, 0.01).mul(shine)), vec3(0.0006, 0.0003, 0.0006), body.mul(0.97)).add(hot).add(vec3(1.9, 0.05, 0.02).mul(web.mul(this.heat.mul(0.6).add(0.25))));
      return vec4(col, float(1).sub(pow(float(1).sub(this.level.clamp(0, 1)), 5)).mul(smoothstep(8.6, 8.45, r0)));
    })();
    this.mesh = piece('descent-floor', stageFloor(Marble.R, 0.9), mat, -5);
  }
}

// ---- light standing in the air ---------------------------------------------------------------------------------------------------------------

/** One blade of light from the window to the floor: a card whose x 0 is at the window and x 1 on the ground, widening. `shaftLevel` per mesh. */
export class Shafts {
  readonly material = overlay('descent-shaft', true);
  readonly geometry = new PlaneGeometry(1, 1, 1, 1).translate(0.5, 0, 0);
  readonly time = f('ewaDesShaftTime');
  constructor() {
    const lv = userData('shaftLevel', 'float') as unknown as F; const sd = userData('shaftSeed', 'float') as unknown as F; const p = N3(positionGeometry);
    this.material.positionNode = vec3(p.x, p.y.mul(p.x.mul(0.75).add(0.25)), p.z);
    this.material.colorNode = Fn(() => {
      const u = uv(); const v = u.y.sub(0.5).mul(2); const P = N3(positionWorld);
      const dust = mx_noise_float(P.mul(1.7).add(vec3(0, this.time.mul(-0.22), sd))).mul(0.5).add(0.62).add(smoothstep(0.52, 0.72, mx_noise_float(P.mul(13).add(vec3(this.time.mul(0.3), this.time.mul(-0.5), sd)))).mul(1.1));
      const a = pow(float(1).sub(v.mul(v)).max(0), 1.7).mul(smoothstep(0, 0.1, u.x)).mul(smoothstep(1, 0.55, u.x).mul(0.7).add(0.3)).mul(dust).mul(lv);
      return vec4(vec3(0.95, 0.05, 0.028), a.clamp(0, 1));
    })();
  }
  mesh(i: number): Mesh { const m = piece(`descent-shaft${i}`, this.geometry, this.material, 8); m.userData = { shaftLevel: 0, shaftSeed: i * 4.7 }; return m; }
  dispose(): void { this.material.dispose(); this.geometry.dispose(); }
}

// ---- feathers ----------------------------------------------------------------------------------------------------------------------------------

/** Black feathers: torn off the body where it stood (`at`, `tall`), thrown up and round, then sinking through the hall for as long as it lasts. */
export class Feathers {
  static readonly COUNT = 260;
  readonly mesh: Mesh;
  readonly at = v3('ewaDesFeatherAt'); readonly tall = f('ewaDesFeatherTall', 2); readonly age = f('ewaDesFeatherAge'); readonly level = f('ewaDesFeatherLevel');
  constructor() {
    const n = Feathers.COUNT; const r = rng(0xfea7); const pos: number[] = []; const sd: number[] = []; const idx: number[] = []; const S = 4;
    for (let i = 0; i < n; i++) {
      const s = [r(), r(), r(), r()]; const b = pos.length / 3;
      for (let j = 0; j <= S; j++) for (const e of [-1, 1]) { const k = j / S; pos.push(e, k * 2 - 1, 0.5 * (k - 0.5) * (k - 0.5) * 4); sd.push(...s); }
      for (let j = 0; j < S; j++) { const o = b + j * 2; idx.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); }
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('seed', new BufferAttribute(new Float32Array(sd), 4)); g.setIndex(idx);
    const mat = overlay('descent-feather', false); const p = N3(positionGeometry); const s = attribute('seed', 'vec4') as unknown as Node<'vec4'>;
    const born = s.y.mul(0.1); const t = this.age.sub(born).max(0); const H = this.tall;
    const th = s.x.mul(TAU).add(float(1).sub(exp(t.mul(-2.2))).mul(s.w.mul(1.6).add(0.9))).add(t.mul(0.25)); const rad = H.mul(float(0.1).add(s.z.mul(0.16)).add(float(1).sub(exp(t.mul(-6.5))).mul(s.w.mul(0.95).add(0.2))));
    const up = H.mul(s.y.mul(0.95).add(0.08)).add(float(1).sub(exp(t.mul(-5))).mul(H).mul(s.z.mul(0.9).add(0.15))).sub(t.mul(s.w.mul(0.5).add(0.42)));
    const sway = sin(t.mul(s.x.mul(2.4).add(2.6)).add(s.y.mul(TAU))); const low = max(up, float(0.03).add(s.z.mul(0.03)));
    const size = H.mul(s.z.mul(s.z).mul(0.085).add(0.042)).mul(smoothstep(0, 0.06, t));
    const axis = normalize(vec3(s.y.sub(0.5), s.z.sub(0.5), s.w.sub(0.5)).add(vec3(0.02, 0.01, 0.03)));
    const turned = spun(N3(vec3(p.x.mul(0.27), p.y, p.z).mul(size)), N3(axis), N(s.x.mul(TAU).add(t.mul(s.w.mul(5).add(2)).mul(exp(t.mul(-0.9)).add(0.25))).add(sway.mul(0.6))));
    mat.positionNode = N3(this.at).add(vec3(cos(th).mul(rad).add(sway.mul(0.12)), low, sin(th).mul(rad))).add(turned);
    const vQ = varying(vec2(p.x, p.y)); const vS = varying(s); const vF = varying(smoothstep(this.tall.mul(1.9).max(0.1), 0, length(vec2(cos(th).mul(rad), sin(th).mul(rad)))));
    mat.colorNode = Fn(() => {
      const y = vQ.y; const wide = float(1).sub(pow(abs(y.add(0.15)).clamp(0, 1), 2.6)).mul(smoothstep(-1, -0.62, y).mul(0.9).add(0.1));
      const barb = mx_noise_float(vec3(vQ.x.mul(1.5), y.mul(9).sub(abs(vQ.x).mul(4)), vS.x.mul(50))).mul(0.34); const e = wide.sub(abs(vQ.x)).add(barb.min(0));
      const quill = smoothstep(0.09, 0.03, abs(vQ.x));
      const rim = smoothstep(0.24, 0, e).mul(vS.w.mul(0.8).add(0.35));
      return vec4(vec3(0.003, 0.003, 0.004).add(vec3(0.34, 0.012, 0.01).mul(rim)).add(vec3(0.05, 0.035, 0.05).mul(quill)), smoothstep(0, 0.07, max(e, quill.mul(0.08).mul(step(y, 0.9)))).mul(this.level).mul(vF.mul(0.4).add(0.6)));
    })();
    this.mesh = piece('descent-feathers', g, mat, 4);
  }
}

// ---- the window comes down -----------------------------------------------------------------------------------------------------------------------

/** Splinters of red glass, coming down out of the window over the foe: `age` seconds after it burst. */
export class Glassfall {
  static readonly COUNT = 210;
  readonly mesh: Mesh;
  /** the floor under the foe, the way from it to the window (level), how high it starts (m) */
  readonly at = v3('ewaDesGlassAt'); readonly way = v3('ewaDesGlassWay'); readonly high = f('ewaDesGlassHigh', 6); readonly age = f('ewaDesGlassAge');
  constructor() {
    const r = rng(0x91a5); const pos: number[] = []; const sd: number[] = []; const e: number[] = [];
    for (let i = 0; i < Glassfall.COUNT; i++) {
      const s = [r(), r(), r(), r()]; const a = r() * TAU; const pts = [0, 1, 2].map((k) => { const q = a + k * 2.1 + r() * 0.8; const l = 0.45 + r() * 0.75; return [Math.cos(q) * l, Math.sin(q) * l, 0] as const; });
      for (let k = 0; k < 3; k++) { pos.push(...pts[k]!); sd.push(...s); e.push(k === 0 ? 1 : 0, k === 1 ? 1 : 0, k === 2 ? 1 : 0); }
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('seed', new BufferAttribute(new Float32Array(sd), 4)); g.setAttribute('bary', new BufferAttribute(new Float32Array(e), 3));
    const mat = overlay('descent-glass', false); const p = N3(positionGeometry); const s = attribute('seed', 'vec4') as unknown as Node<'vec4'>;
    const t = this.age.sub(s.w.mul(0.16)).max(0); const W = N3(this.way); const R = vec3(W.z.negate(), 0, W.x);
    const side = s.x.sub(0.5).mul(6.4); const deep = s.y.mul(4.6).sub(0.7); const y0 = this.high.mul(s.z.mul(0.95).add(0.3));
    const y = y0.add(t.mul(s.x.mul(1.2))).sub(t.mul(t).mul(5.4)); const floorY = float(0.05);
    const axis = normalize(vec3(s.y.sub(0.5), s.w.sub(0.5), s.z.sub(0.5)).add(vec3(0.03, 0.01, 0.02)));
    const spin = s.x.mul(TAU).add(t.mul(s.y.mul(9).add(5)));
    const shape = spun(N3(p.mul(s.w.mul(s.w).mul(0.2).add(0.07)).mul(smoothstep(0, 0.03, t))), N3(axis), N(spin));
    mat.positionNode = N3(this.at).add(W.mul(deep.sub(float(1).sub(exp(t.mul(-2.1))).mul(s.y.mul(5.5).add(0.6))))).add(R.mul(side.mul(t.mul(0.35).add(1)))).add(vec3(0, 1, 0).mul(max(y, floorY))).add(shape);
    const vE = varying(attribute('bary', 'vec3') as unknown as V3); const vS = varying(s); const vT = varying(spin); const vD = varying(step(y, floorY));
    mat.colorNode = Fn(() => {
      const edge = smoothstep(0.1, 0.02, min(min(vE.x, vE.y), vE.z)); const wink = pow(abs(sin(vT.mul(1.3).add(vS.y.mul(9)))), 9);
      const col = mix(vec3(0.42, 0.006, 0.008), vec3(1.1, 0.07, 0.02), vS.z).mul(wink.mul(1.6).add(0.9)).add(vec3(2.4, 0.5, 0.3).mul(wink.mul(0.75).add(edge.mul(0.32))));
      return vec4(col, mix(float(0.9), float(0.35), vD));
    })();
    this.mesh = piece('descent-glassfall', g, mat, 9);
  }
}

// ---- over the lens --------------------------------------------------------------------------------------------------------------------------------

/**
 * The two cuts, on a card close to the lens: strokes of black light, darker than the dark, that burn along their edges. `wall` is a second
 * card, behind the figures: the red of the window filling the picture, with the two of them black before it.
 */
export class Cross {
  readonly mesh: Mesh; readonly wall: Mesh;
  readonly one = f('ewaDesCutOne'); readonly two = f('ewaDesCutTwo'); readonly long = f('ewaDesCutLong', 1); readonly fade = f('ewaDesCutFade'); readonly thick = f('ewaDesCutThick', 1);
  readonly fx = f('ewaDesCutX'); readonly fy = f('ewaDesCutY'); readonly aspect = f('ewaDesCutAspect', 1.78); readonly flip = f('ewaDesCutFlip', 1);

  constructor() {
    const mat = overlay('descent-cross', false);
    mat.colorNode = Fn(() => {
      const q = vec2(uv().x.sub(0.5).mul(this.aspect).sub(this.fx).mul(this.flip), uv().y.sub(0.5).sub(this.fy)); const r = length(q); const an = atan(q.y, q.x);
      // one cut: (how far inside its black, its burning edge)
      const cut = (ax: number, ay: number, wide: number, run: F, seed: number): Node<'vec2'> => {
        const along = q.x.mul(ax).add(q.y.mul(ay)).div(this.long); const over = q.y.mul(ax).sub(q.x.mul(ay)).div(this.long);
        const head = run.mul(2.3).sub(1.1); const tip = smoothstep(0, 0.34, head.sub(along));
        const body = pow(float(1).sub(along.mul(along).min(1)), 0.85).mul(this.thick.mul(wide)).mul(tip).mul(float(1).sub(this.fade));
        const nick = mx_noise_float(vec3(along.mul(26), seed, step(0, over).mul(5))).mul(0.16).add(mx_noise_float(vec3(along.mul(7), seed, step(0, over).mul(5))).mul(0.12));
        const d = abs(over).sub(body.mul(nick.mul(0.22).add(1))); const on = smoothstep(0, 0.006, body).mul(step(0.001, run));
        return vec2(smoothstep(0.0025, -0.0015, d).mul(on), exp(d.max(0).mul(-26)).mul(0.3).add(exp(d.max(0).mul(-260)).mul(1.5)).mul(on)) as unknown as Node<'vec2'>;
      };
      const a = cut(0.82, -0.572, 0.05, this.one, 1.3).toVar(); const b = cut(0.755, 0.656, 0.02, this.two, 5.9).toVar();
      const front = float(1).sub(userData('cutWall', 'float') as unknown as F); const black = max(a.x, b.x).mul(front); const burn = max(a.y, b.y).mul(float(1).sub(this.fade)).mul(front);
      // the red behind them: rays out of the crossing, darker to the corners
      const rays = mx_noise_float(vec3(cos(an).mul(5), sin(an).mul(5), r.mul(0.7))).mul(0.5).add(mx_noise_float(vec3(cos(an).mul(17), sin(an).mul(17), r)).mul(0.3)).add(0.6);
      const red = mix(vec3(0.95, 0.03, 0.016), vec3(0.03, 0.001, 0.003), smoothstep(0.02, 0.85, r.add(rays.mul(0.4)).sub(0.22))).mul(rays.mul(0.7).add(0.5));
      const wall = userData('cutWall', 'float') as unknown as F; const back = mix(vec3(2.6, 0.07, 0.03), red, wall); const glow = burn.clamp(0, 1);
      const col = mix(mix(back, vec3(2.6, 0.16, 0.06), glow), vec3(0.0004, 0.0002, 0.0005), black);
      return vec4(col, max(max(userData('cutWall', 'float') as unknown as F, black), glow.mul(0.9)).clamp(0, 1));
    })();
    const g = new PlaneGeometry(1, 1);
    this.mesh = piece('descent-cross', g, mat, 40); this.mesh.userData = { cutWall: 0 };
    this.wall = piece('descent-flood', g, mat, 2); this.wall.userData = { cutWall: 1 };
  }
}
