/**
 * The set pieces of the Sunbreaker Barrage film (films/sunbreaker.ts): a desert under a white-hot sky, the plasma that is pulled out of
 * the sun, two fists that burn like it, a storm of fists made of light, and a sky that breaks like a pane of glass with the
 * morning behind it. Each is a mesh moved by a few uniforms, built hidden and compiled with the film (cinemaKit.ts).
 *
 * The first half of the film is brighter than anything that can be added to it, so what must be seen before the noon sky is drawn with
 * ordinary blending; the additive pieces belong to the dusk.
 */
import { BackSide, BufferAttribute, BufferGeometry, FrontSide, IcosahedronGeometry, Matrix4, PlaneGeometry, Quaternion, SphereGeometry, Vector3, CylinderGeometry, BoxGeometry, CapsuleGeometry, TorusGeometry } from 'three/webgpu';
import type { Mesh, MeshBasicNodeMaterial, Node, PerspectiveCamera } from 'three/webgpu';
import {
  Fn, If, abs, atan, attribute, cameraPosition, cos, cross, dot, exp, float, floor, fract, length, max, mix, mx_noise_float, normalize, positionGeometry, positionLocal,
  positionWorld, pow, sin, smoothstep, step, userData, uv, varying, vec2, vec3, vec4,
} from 'three/tsl';
import { N, N3, f, overlay, piece, v3 } from '../cinemaKit.js';
import type { CreatureBillboard } from '../../sprites/billboard.js';
import { rng } from '../signatureKit.js';
import { UP } from './film.js';

type F = Node<'float'>;
type V3 = Node<'vec3'>;
type V4 = Node<'vec4'>;
const TAU = Math.PI * 2;

// ---- helpers ---------------------------------------------------------------------------------------------------------------

/** One geometry of many: each part in its place, positions and normals only. */
export function merged(parts: readonly (readonly [BufferGeometry, Matrix4])[]): BufferGeometry {
  const pos: number[] = []; const nor: number[] = []; const v = new Vector3();
  for (const [g0, m] of parts) {
    const g = g0.index === null ? g0 : g0.toNonIndexed(); g.applyMatrix4(m);
    const p = g.getAttribute('position'); const n = g.getAttribute('normal');
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); pos.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i); nor.push(v.x, v.y, v.z); }
    if (g !== g0) g.dispose();
    g0.dispose();
  }
  const out = new BufferGeometry();
  out.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); out.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
  return out;
}
export const placed = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx): Matrix4 =>
  new Matrix4().makeRotationZ(rz).multiply(new Matrix4().makeRotationY(ry)).multiply(new Matrix4().makeRotationX(rx)).scale(new Vector3(sx, sy, sz)).setPosition(x, y, z);

const _m = new Matrix4(); const _q = new Quaternion(); const _r = new Quaternion(); const _v = new Vector3(); const _z = new Vector3(0, 0, 1);
/**
 * Stands a card before the lens of the shot `c`, as large as the picture and a little more (the shake turns the lens after this). `focus`
 * is written into `out` as picture heights from the middle, z how far off it is (negative: behind the lens).
 */
export function beforeLens(card: Mesh, c: { pos: Vector3; look: Vector3; fov: number; roll: number }, cam: PerspectiveCamera, focus: Vector3, out: Vector3): void {
  _m.lookAt(c.pos, c.look, UP); _q.setFromRotationMatrix(_m); if (c.roll !== 0) _q.multiply(_r.setFromAxisAngle(_z, c.roll));
  const z = 1.1; const tall = 2 * z * Math.tan((c.fov * Math.PI) / 360) * 1.1;
  card.quaternion.copy(_q); card.position.copy(c.pos).addScaledVector(_v.set(0, 0, -1).applyQuaternion(_q), z); card.scale.set(tall * cam.aspect, tall, 1);
  out.copy(focus).sub(c.pos).applyQuaternion(_q.invert());
  const k = z / Math.max(0.2, Math.abs(out.z));
  out.set((out.x * k) / tall, (out.y * k) / tall, -out.z);
}

/** A flat disc whose rim turns up like a dish, over the grass and the slopes round the ring; from below it is not there, so it stays low where a lens may stand. `n` cells a side. */
export function dish(n = 32): BufferGeometry {
  const g = new PlaneGeometry(2, 2, n, n); g.rotateX(-Math.PI / 2);
  const at = g.getAttribute('position');
  for (let i = 0; i < at.count; i++) { const r = Math.hypot(at.getX(i), at.getZ(i)); at.setY(i, Math.max(0, r - 0.72) * 2.1); }
  return g;
}
export function onFloor(mat: MeshBasicNodeMaterial): MeshBasicNodeMaterial { mat.polygonOffset = true; mat.polygonOffsetFactor = -4; mat.polygonOffsetUnits = -4; mat.side = FrontSide; return mat; }

/** A daylight sky is many times brighter than a night: a plain fade shows it until the last step, then snaps. */
export const skyAlpha = (level: F): F => N(float(1).sub(pow(float(1).sub(level.clamp(0, 1)), 5)));

/** A wall of dust running out over the ground, `lo` at its top and `hi` where it is lit at the foot. Flat on y 0, radius 1. */
export class DustRing {
  readonly mesh: Mesh; readonly level = f('ewaDustLevel'); readonly time = f('ewaDustTime');
  constructor(name: string, lo: readonly [number, number, number], hi: readonly [number, number, number], fine = 1.5) {
    const mat = overlay(name, false);
    const g = new CylinderGeometry(1.16, 0.95, 1, 64, 4, true); g.translate(0, 0.5, 0);
    const p = N3(positionGeometry); const vY = varying(p.y); const vP = varying(N3(positionWorld));
    mat.colorNode = Fn(() => {
      const q = vP.mul(fine).add(vec3(0, this.time.mul(-1.6), 0));
      const n = mx_noise_float(q).mul(0.55).add(mx_noise_float(q.mul(2.7)).mul(0.3)).add(0.5);
      const a = smoothstep(vY.mul(0.75), vY.mul(0.75).add(0.5), n).mul(smoothstep(1, 0.55, vY)).mul(this.level);
      return vec4(mix(vec3(...lo), vec3(...hi), pow(float(1).sub(vY), 2).mul(n).clamp(0, 1)), a.clamp(0, 1));
    })();
    this.mesh = piece(name, g, mat, 7);
  }
  dispose(): void { this.mesh.geometry.dispose(); (this.mesh.material as MeshBasicNodeMaterial).dispose(); }
}

// ---- the sky ---------------------------------------------------------------------------------------------------------------

/** The dusk the world falls into when its sun is gone: an ember on the horizon, violet, the first stars. `d` unit. */
function dusk(d: V3, time: F): V3 {
  const h = d.y; const a = atan(d.z, d.x);
  const low = exp(h.max(0).mul(-7.5)); const sky = mix(vec3(0.012, 0.016, 0.06), vec3(0.16, 0.035, 0.17), exp(h.max(0).mul(-2.6)));
  const cloud = smoothstep(0.05, 0.7, mx_noise_float(vec3(cos(a).mul(2.4), h.mul(13), sin(a).mul(2.4)).add(vec3(time.mul(0.06), 0, 0)))).mul(smoothstep(0.6, 0.08, h));
  const cell = vec2(a.mul(17), h.mul(30)); const id = floor(cell); const rnd = fract(sin(dot(id, vec2(127.1, 311.7))).mul(43758.5));
  const star = smoothstep(0.13, 0, length(fract(cell).sub(0.5))).mul(step(0.88, rnd)).mul(smoothstep(0.18, 0.5, h));
  const lit = sky.add(vec3(1.05, 0.24, 0.05).mul(low.mul(0.85))).add(vec3(0.55, 0.1, 0.14).mul(cloud.mul(0.4))).add(vec3(0.9, 0.85, 1).mul(star.mul(0.9)));
  return N3(lit);
}
/** The dunes round the horizon: x how far under the far crest this point lies, y the near one, z the light on the slope. */
function dunes(d: V3): V3 {
  const a = atan(d.z, d.x); const c = vec3(cos(a), 0, sin(a));
  const far = mx_noise_float(c.mul(2.1).add(vec3(3, 0, 0))).mul(0.05).add(mx_noise_float(c.mul(5.3)).mul(0.014)).add(0.125);
  const near = mx_noise_float(c.mul(1.5).add(vec3(0, 7, 0))).mul(0.075).add(0.085);
  const slope = mx_noise_float(c.mul(5.1).add(vec3(0, d.y.mul(9), 0))).mul(0.5).add(0.5);
  return N3(vec3(far.sub(d.y), near.sub(d.y), slope));
}

/**
 * A sphere round the arena, seen from inside. Noon: white at the horizon, bleached to turquoise overhead, one enormous sun low in it, the air
 * trembling. `drain` pulls the sun out of it and dusk falls. `dawn` is what lies behind the broken pane: morning, and the sun again.
 */
export class DesertSky {
  readonly mesh: Mesh;
  readonly level = f('ewaSunSkyLevel'); readonly time = f('ewaSunSkyTime');
  /** where the sun stands (unit, from the sphere's middle), its right and its size (radians) */
  readonly sun = v3('ewaSunDir'); readonly sunR = v3('ewaSunRight'); readonly size = f('ewaSunSize', 0.3);
  readonly drain = f('ewaSunDrain'); readonly dawn = f('ewaSunDawn');
  /** 0..1: the impact frame, gold strokes out of the point of the blow */
  readonly flash = f('ewaSunFlash');

  constructor() {
    const mat = overlay('sunbreaker-sky', false);
    mat.side = BackSide;
    const vP = varying(positionLocal);
    mat.colorNode = Fn(() => {
      const d0 = normalize(vP).toVar();
      // the heat: the picture trembles near the ground
      const hot = smoothstep(0.5, 0, abs(d0.y.sub(0.08))).mul(float(1).sub(this.drain)).mul(float(1).sub(this.dawn.mul(0.7)));
      const wob = mx_noise_float(vec3(d0.x.mul(9), d0.y.mul(46).sub(this.time.mul(5)), d0.z.mul(9))).mul(0.011).mul(hot);
      const d = normalize(d0.add(vec3(wob, wob.mul(0.7), wob.negate()))).toVar();
      const h = d.y.max(0);
      const S = N3(this.sun); const R = N3(this.sunR); const U = R.cross(S);
      const front = step(0.1, dot(d, S)); const px = dot(d, R).div(this.size); const py = dot(d, U).div(this.size); const r = length(vec2(px, py)); const sa = atan(py, px);
      const near = dot(d, S).mul(0.5).add(0.5);
      // noon
      const noon = mix(mix(vec3(0.78, 0.5, 0.2), vec3(0.68, 0.32, 0.08), smoothstep(0, 0.22, h)), vec3(0.02, 0.17, 0.2), smoothstep(0.16, 0.8, h)).add(vec3(0.3, 0.14, 0.025).mul(pow(near, 9)));
      // morning, behind the pane: gold, with shafts standing out of the sun
      const shaft = pow(mx_noise_float(vec3(cos(sa).mul(2.6), sin(sa).mul(2.6), this.time.mul(0.35))).mul(0.5).add(0.5), 2).mul(exp(r.mul(-0.33))).mul(front);
      const morn = mix(vec3(0.78, 0.27, 0.05), vec3(0.09, 0.055, 0.13), smoothstep(0, 0.7, h)).add(vec3(0.95, 0.4, 0.07).mul(shaft)).add(vec3(0.34, 0.13, 0.02).mul(pow(near, 6)));
      const night = dusk(N3(d), N(this.time));
      const day = mix(noon, morn, this.dawn);
      const out = mix(day, night, this.drain.mul(float(1).sub(this.dawn))).toVar();
      // the sun: a disc boiling at its rim, its light eaten away from outside while it is drained
      const boil = mx_noise_float(vec3(cos(sa).mul(3.2), sin(sa).mul(3.2), this.time.mul(1.7))).mul(0.035).add(mx_noise_float(vec3(cos(sa).mul(9), sin(sa).mul(9), this.time.mul(3))).mul(0.018));
      const alive = float(1).sub(this.drain.mul(float(1).sub(this.dawn)));
      const rad = mix(float(0.02), float(1), alive);
      const disc = smoothstep(rad.add(0.012), rad.sub(0.012), r.add(boil)).mul(front).mul(smoothstep(0, 0.05, alive));
      const grain = mx_noise_float(vec3(px.mul(4), py.mul(4), this.time.mul(0.6))).mul(0.34).add(abs(mx_noise_float(vec3(px.mul(9), py.mul(9), this.time))).mul(0.5)).add(0.4).clamp(0, 1);
      const glow = exp(max(r.sub(rad), 0).mul(-2.6)).mul(0.34).add(exp(max(r.sub(rad), 0).mul(-11)).mul(0.5)).mul(front).mul(alive.mul(alive));
      out.addAssign(vec3(1.1, 0.52, 0.12).mul(glow));
      out.assign(mix(out, mix(vec3(1.5, 0.66, 0.11), vec3(1.5, 1.12, 0.52), smoothstep(1, 0.72, r.div(rad.max(0.02)))).mul(grain.mul(0.5).add(0.72)), disc));
      // the dunes before it
      const u = dunes(N3(d)); const farIn = smoothstep(-0.002, 0.002, u.x); const nearIn = smoothstep(-0.002, 0.002, u.y);
      const sandFar = mix(vec3(0.66, 0.3, 0.1), vec3(0.4, 0.15, 0.055), smoothstep(0.35, 0.7, u.z)); const sandNear = mix(vec3(0.5, 0.2, 0.055), vec3(0.16, 0.05, 0.03), smoothstep(0.3, 0.62, u.z));
      const dark = this.drain.mul(float(1).sub(this.dawn));
      const rim = smoothstep(0.012, 0, u.x).mul(farIn).mul(pow(near, 6));
      out.assign(mix(out, mix(sandFar, vec3(0.05, 0.016, 0.045), dark).add(vec3(1.2, 0.6, 0.14).mul(rim.mul(float(1).sub(dark)))), farIn));
      out.assign(mix(out, mix(sandNear, vec3(0.014, 0.006, 0.018), dark), nearIn));
      // the impact frame: strokes of gold out of the blow
      const ray = smoothstep(0.42, 0.5, fract(sa.div(TAU).mul(27).add(mx_noise_float(vec3(cos(sa).mul(3), sin(sa).mul(3), 2)).mul(1.6)))).mul(smoothstep(0.5, 1.5, r));
      out.assign(mix(out, mix(vec3(6, 4.5, 2.2), vec3(3.6, 0.8, 0.015), ray), this.flash));
      return vec4(out, skyAlpha(N(this.level)));
    })();
    this.mesh = piece('sunbreaker-sky', new SphereGeometry(1, 48, 28), mat, -6);
  }
}

// ---- the pane --------------------------------------------------------------------------------------------------------------

/**
 * The dusk itself as a pane of glass round the point of the blow: a dome of splinters just inside the sky, with the same dusk painted on
 * them. Cracks run out through its joints (`crack`, radians from the point), then every splinter lets go: tumbling towards the
 * lens and down, dark glass with a lit edge (`fall`, seconds). Its middle looks along +z of the mesh; radius 1.
 */
export class SkyPane {
  readonly mesh: Mesh;
  readonly level = f('ewaPaneLevel'); readonly time = f('ewaPaneTime'); readonly crack = f('ewaPaneCrack'); readonly fall = f('ewaPaneFall');
  /** where the splinters are thrown, in the mesh's own frame; the frame's turn to the world for the paint: x, y and z axes */
  readonly ax = v3('ewaPaneX'); readonly ay = v3('ewaPaneY'); readonly az = v3('ewaPaneZ');

  constructor() {
    const mat = overlay('sunbreaker-pane', false);
    mat.depthWrite = true;
    const p = N3(positionGeometry); const c = attribute('centre', 'vec3') as unknown as V3; const sd = attribute('seed', 'vec4') as unknown as V4; const e = attribute('inset', 'float') as unknown as F;
    // each lets go when the wave from the middle has passed it
    const ang = float(1).sub(c.z).max(0).sqrt();
    const s = this.fall.sub(ang.mul(0.32)).sub(sd.w.mul(0.12)).max(0);
    const axis = normalize(vec3(sd.x.sub(0.5), sd.y.sub(0.5), sd.z.sub(0.5)).add(vec3(0.01, 0.02, 0.03)));
    const turn = s.mul(sd.x.mul(5).add(1.4)); const cs = cos(turn); const sn = sin(turn);
    const v = p.mul(float(1).sub(smoothstep(0.9, 1.9, s).mul(0.75)));
    const spun = v.mul(cs).add(cross(axis, v).mul(sn)).add(axis.mul(dot(axis, v)).mul(float(1).sub(cs)));
    const out = vec3(c.x.mul(0.35), c.y.mul(0.3).add(0.05), float(-0.95)).add(vec3(sd.x.sub(0.5), sd.y.sub(0.5), 0).mul(0.3));
    const slow = s.add(float(0.05).sub(exp(s.mul(-20)).mul(0.05)));
    const throwBy = out.mul(slow.mul(sd.z.mul(0.55).add(0.3))); const drop = vec3(0, -0.42, 0).mul(s.mul(s));
    mat.positionNode = c.add(spun).add(throwBy).add(drop);
    const vH = varying(c.add(p)); const vE = varying(e); const vC = varying(ang); const vS = varying(s); const vT = varying(turn); const vD = varying(sd);
    mat.colorNode = Fn(() => {
      const w = normalize(N3(this.ax).mul(vH.x).add(N3(this.ay).mul(vH.y)).add(N3(this.az).mul(vH.z)));
      const u = dunes(N3(w)); const sky = dusk(N3(w), N(this.time));
      const base = mix(mix(sky, vec3(0.05, 0.016, 0.045), smoothstep(-0.002, 0.002, u.x)), vec3(0.014, 0.006, 0.018), smoothstep(-0.002, 0.002, u.y));
      // cracks: white at the point, gold as they run
      const run = smoothstep(this.crack, this.crack.sub(0.12), vC); const lip = smoothstep(0.2, 0, abs(vC.sub(this.crack))).mul(step(0.001, this.crack));
      const line = smoothstep(0.006, 0.0015, vE).mul(run); const bleed = exp(vE.mul(-48)).mul(run).mul(0.4);
      const loose = smoothstep(0, 0.12, vS);
      const flashy = pow(abs(sin(vT.mul(1.5).add(vD.y.mul(TAU)))), 18).mul(loose);
      const light = vec3(2.6, 1.9, 0.9).mul(line.mul(float(1).sub(loose.mul(0.5))).add(flashy.mul(0.4))).add(vec3(1.5, 0.5, 0.06).mul(bleed.mul(lip.mul(1.6).add(1)).mul(float(1).sub(loose.mul(0.6)))));
      const glass = mix(base, base.mul(1.4).add(vec3(0.05, 0.03, 0.08)), loose);
      return vec4(glass.add(light), this.level.mul(smoothstep(2.3, 1.4, vS)).clamp(0, 1));
    })();
    this.mesh = piece('sunbreaker-pane', SkyPane.geometry(), mat, -5);
  }

  /** Rings and spokes round +z, every corner shaken loose from the grid: small splinters at the point of the blow, great ones far out. */
  private static geometry(): BufferGeometry {
    const r = rng(0x91a55); const rings = [0, 0.055, 0.13, 0.23, 0.37, 0.55, 0.78, 1.08, 1.45, 1.95]; const n = 17;
    const at = rings.map((a, i) => Array.from({ length: n }, (_, j) => {
      if (i === 0) return new Vector3(0, 0, 1);
      const th = ((j + (i % 2) * 0.5 + (r() - 0.5) * 0.62) / n) * TAU; const b = a * (1 + (r() - 0.5) * (i === rings.length - 1 ? 0 : 0.26));
      return new Vector3(Math.sin(b) * Math.cos(th), Math.sin(b) * Math.sin(th), Math.cos(b));
    }));
    const pos: number[] = []; const cen: number[] = []; const sd: number[] = []; const ins: number[] = [];
    const shard = (q: readonly Vector3[]): void => {
      const c = q.reduce((a, b) => a.add(b), new Vector3()).divideScalar(q.length); const s = [r(), r(), r(), r()];
      for (let i = 0; i < q.length; i++) {
        const a = q[i]!; const b = q[(i + 1) % q.length]!;
        const edge = b.clone().sub(a); const deep = c.clone().sub(a).cross(edge).length() / Math.max(1e-4, edge.length());
        for (const [x, d] of [[a, 0], [b, 0], [c, deep]] as const) { pos.push(x.x - c.x, x.y - c.y, x.z - c.z); cen.push(c.x, c.y, c.z); sd.push(...s); ins.push(d); }
      }
    };
    for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < n; j++) {
      const a = at[i]![j]!; const b = at[i]![(j + 1) % n]!; const c = at[i + 1]![(j + 1) % n]!; const d = at[i + 1]![j]!;
      if (i === 0) shard([a, d, c]); else if (r() < 0.55) shard([a, d, c, b]); else if (r() < 0.5) { shard([a, d, c]); shard([a, c, b]); } else { shard([a, d, b]); shard([d, c, b]); }
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('centre', new BufferAttribute(new Float32Array(cen), 3));
    g.setAttribute('seed', new BufferAttribute(new Float32Array(sd), 4)); g.setAttribute('inset', new BufferAttribute(new Float32Array(ins), 1));
    return g;
  }
}

// ---- the sand --------------------------------------------------------------------------------------------------------------

/**
 * The floor: rippled sand, white in the noon, violet when the sun is gone and lit by whatever burns over it. In the mesh's own frame the
 * attacker stands at x 0 and the foe at x `foe` (metres). It melts to glass where the fists run over it and bursts under the last one.
 */
export class Sand {
  readonly mesh: Mesh;
  readonly level = f('ewaSandLevel'); readonly time = f('ewaSandTime'); readonly dark = f('ewaSandDark'); readonly dawn = f('ewaSandDawn'); readonly flash = f('ewaSandFlash');
  /** the way the light comes from over the ground (unit, in the mesh's frame): the shadows run the other way; where both stand (m along the line) */
  readonly fromX = f('ewaSandFromX', -1); readonly fromZ = f('ewaSandFromZ'); readonly me = f('ewaSandMe'); readonly foe = f('ewaSandFoe', 5); readonly wide = f('ewaSandWide', 0.8);
  /** the burning fists' light: where (m along the line), how strong; the melted track up to `track` m, its heat */
  readonly lamp = f('ewaSandLamp'); readonly lit = f('ewaSandLit'); readonly track = f('ewaSandTrack'); readonly heat = f('ewaSandHeat'); readonly burst = f('ewaSandBurst');
  static readonly HALF = 8.2;

  constructor() {
    const mat = onFloor(overlay('sunbreaker-sand', false, false));
    const vP = varying(positionLocal);
    mat.colorNode = Fn(() => {
      const x = vP.x.mul(Sand.HALF).add(Sand.HALF * 0.3); const z = vP.z.mul(Sand.HALF);
      const warp = mx_noise_float(vec3(x.mul(0.55), z.mul(0.55), 1)); const rip = sin(x.mul(5.6).add(z.mul(2.1)).add(warp.mul(7)));
      const grain = mx_noise_float(vec3(x.mul(21), z.mul(21), 3)).mul(0.5).add(0.5);
      const shade = rip.mul(0.13).add(warp.mul(0.12)).add(grain.mul(0.12)).add(0.82);
      // long shadows away from the light
      const shadow = (cx: F, w: F): F => {
        const dx = x.sub(cx); const along = dx.mul(this.fromX).add(z.mul(this.fromZ)).negate(); const side = dx.mul(this.fromZ).sub(z.mul(this.fromX));
        return N(smoothstep(w.mul(along.mul(0.07).add(1)), w.mul(0.5), abs(side)).mul(smoothstep(w.mul(-0.7), w.mul(0.3), along)).mul(exp(along.max(0).mul(-0.16))));
      };
      const sh = max(shadow(N(this.me), N(this.wide)), shadow(N(this.foe), N(this.wide.mul(0.75)))).mul(float(1).sub(this.dark.mul(float(1).sub(this.dawn))));
      const day = mix(vec3(0.72, 0.35, 0.11), vec3(0.42, 0.15, 0.045), this.dawn).mul(shade).mul(float(1).sub(sh.mul(0.66)));
      // in the morning the sand shines towards the sun
      const toSun = pow(smoothstep(-6, 9, x.mul(this.fromX).add(z.mul(this.fromZ))), 2).mul(this.dawn).mul(rip.mul(0.3).add(0.8)).mul(float(1).sub(sh.mul(0.8)));
      const night = vec3(0.05, 0.024, 0.07).mul(shade);
      const dl = length(vec2(x.sub(this.lamp), z)); const lampL = exp(dl.mul(-0.62)).mul(this.lit).mul(rip.mul(0.3).add(0.85));
      const base = mix(day, night, this.dark.mul(float(1).sub(this.dawn))).add(vec3(0.95, 0.42, 0.08).mul(toSun)).add(vec3(1.2, 0.42, 0.06).mul(lampL));
      // the track: sand turned to glass
      const jag = mx_noise_float(vec3(x.mul(2.2), 3, 0)).mul(0.16); const off = abs(z.sub(jag)); const on = smoothstep(this.track, this.track.sub(0.5), x).mul(smoothstep(-0.1, 0.4, x));
      const melt = smoothstep(0.34, 0.05, off.add(grain.mul(0.1))).mul(on).mul(this.heat); const fringe = exp(off.mul(-3)).mul(on).mul(this.heat);
      // cracks round the foe
      const q = vec2(x.sub(this.foe), z); const r = length(q); const a = atan(q.y, q.x); const j = mx_noise_float(vec3(q.mul(1.9), 1)).mul(0.6).add(mx_noise_float(vec3(q.mul(5.3), 4)).mul(0.2));
      const spoke = abs(fract(a.div(TAU).mul(11).add(j.mul(0.6))).sub(0.5));
      const web = smoothstep(r.mul(0.02).add(0.06), 0, spoke.mul(r.add(0.15))).mul(smoothstep(this.burst, this.burst.mul(0.5), r)).mul(step(0.01, this.burst)).mul(this.heat);
      const bowl = smoothstep(this.burst.mul(0.75), 0, r).mul(step(0.01, this.burst)).mul(this.heat);
      const col = base.add(vec3(2.6, 1.0, 0.16).mul(fringe.mul(0.55).add(web.mul(1.3)).add(bowl.mul(0.5)))).add(vec3(3, 2.3, 1.2).mul(melt.mul(melt)));
      const edge = smoothstep(1, 0.94, length(vec2(vP.x, vP.z)));
      return vec4(mix(col, vec3(4, 2.5, 0.8), this.flash), edge.mul(skyAlpha(N(this.level))));
    })();
    this.mesh = piece('sunbreaker-sand', dish(), mat, -4);
  }
}

// ---- the plasma ------------------------------------------------------------------------------------------------------------

/**
 * Tongues of plasma torn out of the sun and poured into the fists: broad and ragged where they leave its face, thinning to threads at the
 * knuckles, streaked along their length. Each is one clear bow; half of them go to either fist. `head` runs from the sun to them, `tail` follows.
 */
export class Plasma {
  static readonly COUNT = 10;
  private static readonly SEGS = 48; private static readonly LANES = 4;
  readonly mesh: Mesh;
  readonly from = v3('ewaPlasFrom'); readonly to = v3('ewaPlasTo'); readonly to2 = v3('ewaPlasTo2');
  readonly head = f('ewaPlasHead'); readonly tail = f('ewaPlasTail'); readonly level = f('ewaPlasLevel'); readonly time = f('ewaPlasTime');
  /** half the breadth of a tongue at the sun, how far over the sun's face they start, how high they bow (m) */
  readonly width = f('ewaPlasWidth', 0.5); readonly face = f('ewaPlasFace', 1); readonly belly = f('ewaPlasBelly', 1);

  constructor() {
    const n = Plasma.COUNT; const m = Plasma.SEGS; const l = Plasma.LANES; const pos: number[] = []; const sds: number[] = []; const idx: number[] = []; const r = rng(0x5017);
    for (let i = 0; i < n; i++) {
      const sd = [r(), (i + r() * 0.6) / n, r(), r()]; const base = pos.length / 3;
      for (let j = 0; j <= m; j++) for (let k = 0; k <= l; k++) {
        pos.push(j / m, (k / l) * 2 - 1, i % 2); sds.push(...sd);
        if (j < m && k < l) { const b = base + j * (l + 1) + k; idx.push(b, b + 1, b + l + 1, b + l + 1, b + 1, b + l + 2); }
      }
    }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('seed', new BufferAttribute(new Float32Array(sds), 4)); g.setIndex(idx);
    const mat = overlay('sunbreaker-plasma', false);
    const p = N3(positionGeometry); const sd = attribute('seed', 'vec4') as unknown as V4;
    const A = N3(this.from); const B = mix(N3(this.to), N3(this.to2), p.z); const dir = normalize(B.sub(A)); const sideV = normalize(cross(dir, vec3(0, 1, 0))); const up = cross(sideV, dir);
    const hand = p.z.mul(2).sub(1);
    const curve = (u: F): V3 => {
      const th = sd.y.mul(TAU); const off = pow(float(1).sub(u), 1.6).mul(this.face).mul(sd.x.mul(0.5).add(0.45)); const bow = sin(pow(u, 0.8).mul(Math.PI)).mul(this.belly);
      const sway = mx_noise_float(vec3(u.mul(1.7).sub(this.time.mul(1.3)), sd.y.mul(19), 0)).mul(bow).mul(0.45);
      return N3(A.add(B.sub(A).mul(u)).add(up.mul(sin(th).mul(off).add(bow.mul(sd.z.mul(0.9).add(0.25))).add(sway))).add(sideV.mul(cos(th).mul(off).add(bow.mul(hand.mul(sd.w.mul(0.7).add(0.15)))))));
    };
    const u = p.x; const here = curve(u); const ahead = curve(N(u.add(0.015)));
    const across = normalize(cross(normalize(ahead.sub(here)), normalize(cameraPosition.sub(here))));
    const thin = pow(float(1).sub(u), 1.5).mul(0.94).add(0.06).mul(sd.w.mul(0.7).add(0.55));
    mat.positionNode = here.add(across.mul(p.y).mul(this.width).mul(thin));
    const vu = varying(u); const vv = varying(p.y); const vs = varying(sd);
    mat.colorNode = Fn(() => {
      const own = vs.x.mul(0.22); const on = smoothstep(this.head.sub(own), this.head.sub(own).sub(0.2), vu).mul(smoothstep(this.tail.sub(own), this.tail.sub(own).add(0.3), vu));
      const run = this.time.mul(5.5); const s0 = vs.y.mul(43);
      const wide = mx_noise_float(vec3(vu.mul(3.2).sub(run.mul(0.7)), vv.mul(1.8), s0)); const fine = mx_noise_float(vec3(vu.mul(6.5).sub(run.mul(1.5)), vv.mul(7).add(wide.mul(1.6)), s0.add(9))); const hair = mx_noise_float(vec3(vu.mul(11).sub(run.mul(2.4)), vv.mul(17).add(wide.mul(3)), s0.add(21)));
      const n = wide.mul(0.5).add(fine.mul(0.5)).add(hair.mul(0.28));
      // torn from its edges inwards, more so the further it has come
      const deep = float(0.78).sub(abs(vv)).add(n.mul(mix(float(0.85), float(0.45), vu))).sub(float(1).sub(on).mul(1.5)).sub(smoothstep(0.16, 0, vu).mul(1.1));
      const body = smoothstep(0, 0.22, deep); const streak = smoothstep(0.1, 0.6, fine.mul(0.7).add(hair.mul(0.6)).add(deep.mul(0.45)));
      const col = mix(mix(vec3(1.25, 0.2, 0.012), vec3(1.9, 0.62, 0.05), smoothstep(0.05, 0.6, deep)), vec3(2.9, 2.1, 0.95), streak.mul(smoothstep(0.15, 0.7, deep)).add(smoothstep(0.55, 1, vu).mul(0.5)).clamp(0, 1));
      return vec4(col, body.mul(mix(float(0.92), float(0.6).add(streak.mul(0.4)), vu)).mul(this.level).clamp(0, 1));
    })();
    this.mesh = piece('sunbreaker-plasma', g, mat, 9);
  }
}

// ---- the fists -------------------------------------------------------------------------------------------------------------

/** Per-mesh values of the burning things (`userData`): how strong, and a number that sets each apart. */
export interface BurnData { sunLevel: number; sunSeed: number }
export function shine(m: Mesh, level: number): void { (m.userData as unknown as BurnData).sunLevel = level; m.visible = level > 0.004; }

/** A small sun: a shell of boiling light round a fist (it stays in the picture inside), and the corona on a card turned to the lens. */
export class SmallSuns {
  readonly time = f('ewaSmallSunTime');
  readonly shellMat: MeshBasicNodeMaterial; readonly coronaMat: MeshBasicNodeMaterial;
  readonly ball = new IcosahedronGeometry(1, 4); readonly card = new PlaneGeometry(2, 2);

  constructor() {
    const lv = userData('sunLevel', 'float') as unknown as F; const sd = userData('sunSeed', 'float') as unknown as F;
    this.shellMat = overlay('sunbreaker-shell', true);
    {
      const p = N3(positionGeometry); const lick = mx_noise_float(p.mul(2.1).add(vec3(0, this.time.mul(-3.6), sd))); const rise = p.y.max(0).mul(0.5);
      this.shellMat.positionNode = p.mul(lick.mul(0.22).add(1)).add(vec3(0, rise.mul(lick.add(0.7)), 0));
      const vP = varying(p); const vN = varying(normalize(p)); const vW = varying(N3(positionWorld));
      this.shellMat.colorNode = Fn(() => {
        const to = normalize(cameraPosition.sub(vW)); const face = abs(dot(vN, to)).clamp(0, 1);
        const n = mx_noise_float(vP.mul(3.4).add(vec3(0, this.time.mul(-5), sd))).mul(0.6).add(mx_noise_float(vP.mul(8).add(vec3(sd, this.time.mul(-8), 0))).mul(0.4));
        const vein = smoothstep(0.3, 0, abs(n)); const rim = pow(float(1).sub(face), 1.3); const torn = smoothstep(-0.25, 0.45, n);
        const s = vein.mul(vein).mul(0.14).add(rim.mul(torn).mul(0.95)).add(0.1).mul(lv).mul(smoothstep(0.02, 0.3, face));
        return vec4(mix(vec3(1.7, 0.42, 0.03), vec3(2.6, 1.7, 0.6), vein.mul(vein).mul(0.7)), s.clamp(0, 1));
      })();
    }
    this.coronaMat = overlay('sunbreaker-corona', true);
    this.coronaMat.colorNode = Fn(() => {
      const q = uv().sub(0.5).mul(2); const r = length(q); const a = atan(q.y, q.x);
      const n = mx_noise_float(vec3(cos(a).mul(2.7), sin(a).mul(2.7), this.time.mul(2.6).add(sd))).mul(0.6).add(mx_noise_float(vec3(cos(a).mul(8), sin(a).mul(8), this.time.mul(4).add(sd))).mul(0.4));
      const reach = n.mul(0.42).add(0.52); const tongue = smoothstep(reach, reach.mul(0.25), r); const core = exp(r.mul(r).mul(-26)); const halo = exp(r.mul(-3.6)).mul(0.45);
      const loop = smoothstep(0.035, 0, abs(r.sub(0.34).sub(n.mul(0.22)))).mul(0.5);
      const s = tongue.mul(tongue).mul(0.6).add(core).add(halo).add(loop).mul(smoothstep(1, 0.7, r)).mul(lv);
      return vec4(mix(vec3(1.7, 0.4, 0.025), vec3(2.8, 2.2, 1.2), core.add(tongue.mul(tongue).mul(0.25)).clamp(0, 1)), s.clamp(0, 1));
    })();
  }
  shell(name: string, seed: number): Mesh { return this.dress(piece(name, this.ball, this.shellMat, 11), seed); }
  corona(name: string, seed: number): Mesh { return this.dress(piece(name, this.card, this.coronaMat, 12), seed); }
  private dress(m: Mesh, seed: number): Mesh { m.userData = { sunLevel: 0, sunSeed: seed } satisfies BurnData; return m; }
  dispose(): void { this.shellMat.dispose(); this.coronaMat.dispose(); this.ball.dispose(); this.card.dispose(); }
}

/** One gauntlet along +x, about 1 across: a block of a fist, four knuckles that burn, a thumb and a wide cuff. */
function gauntlet(): BufferGeometry {
  const parts: [BufferGeometry, Matrix4][] = [[new BoxGeometry(0.62, 0.78, 0.7, 2, 2, 2), placed(0, 0, 0)]];
  for (let i = 0; i < 4; i++) parts.push([new CapsuleGeometry(0.11, 0.26, 2, 6), placed(0.33, 0.29 - i * 0.195, 0, Math.PI / 2, 0, 0)]);
  parts.push([new CapsuleGeometry(0.12, 0.3, 2, 6), placed(0.14, 0.16, 0.42, 0, 0, 1.2)]);
  parts.push([new CylinderGeometry(0.47, 0.36, 0.3, 14, 1, false), placed(-0.44, 0, 0, 0, 0, Math.PI / 2)]);
  parts.push([new TorusGeometry(0.44, 0.08, 4, 14), placed(-0.56, 0, 0, 0, Math.PI / 2, 0)]);
  return merged(parts);
}

/** The storm: after-images of the fists, each on its own path from the shoulders to the foe, gone in a tenth of a second. All in the vertex stage. */
export class FistStorm {
  static readonly COUNT = 54;
  readonly mesh: Mesh;
  readonly from = v3('ewaStormFrom'); readonly to = v3('ewaStormTo'); readonly fw = v3('ewaStormFw'); readonly rt = v3('ewaStormRt');
  /** ms on the film's clock; the first and the last fist leave at `t0` and `t1`; the size of a fist, how far apart they start and land (m) */
  readonly clock = f('ewaStormClock'); readonly t0 = f('ewaStormT0'); readonly t1 = f('ewaStormT1', 1); readonly size = f('ewaStormSize', 0.5); readonly spread = f('ewaStormSpread', 0.6); readonly land = f('ewaStormLand', 0.4);

  constructor() {
    const g0 = gauntlet(); const P = g0.getAttribute('position'); const Q = g0.getAttribute('normal'); const n = FistStorm.COUNT; const c = P.count;
    const pos = new Float32Array(n * c * 3); const nor = new Float32Array(n * c * 3); const sd = new Float32Array(n * c * 4); const r = rng(0xf157);
    for (let i = 0; i < n; i++) { const s = [i / (n - 1), r(), r(), r()]; pos.set(P.array as Float32Array, i * c * 3); nor.set(Q.array as Float32Array, i * c * 3); for (let k = 0; k < c; k++) sd.set(s, (i * c + k) * 4); }
    g0.dispose();
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('normal', new BufferAttribute(nor, 3)); g.setAttribute('seed', new BufferAttribute(sd, 4));
    const mat = overlay('sunbreaker-storm', false);
    const p = N3(positionGeometry); const nn = attribute('normal', 'vec3') as unknown as V3; const s = attribute('seed', 'vec4') as unknown as V4;
    const born = mix(this.t0, this.t1, s.x).add(s.y.sub(0.5).mul(16)); const k = this.clock.sub(born).div(105).clamp(0, 1);
    const live = step(0.001, k).mul(step(k, 0.999)); const go = k.mul(k).mul(0.55).add(k.mul(0.45));
    const ang = s.y.mul(TAU); const wide = s.z.mul(0.65).add(0.35);
    const F0 = N3(this.fw); const R0 = N3(this.rt); const U0 = vec3(0, 1, 0);
    const startAt = N3(this.from).add(R0.mul(cos(ang).mul(this.spread).mul(wide))).add(U0.mul(sin(ang).mul(this.spread).mul(wide).mul(0.8)));
    const ang2 = s.w.mul(TAU); const endAt = N3(this.to).add(R0.mul(cos(ang2).mul(this.land))).add(U0.mul(sin(ang2).mul(this.land)));
    const size = this.size.mul(s.w.mul(0.4).add(0.8)).mul(smoothstep(0, 0.25, k)).mul(live);
    const long = float(1).add(sin(k.mul(Math.PI)).mul(0.5).mul(step(p.x, -0.2)));
    const roll = s.z.sub(0.5).mul(1.6); const py = p.y.mul(cos(roll)).sub(p.z.mul(sin(roll))); const pz = p.y.mul(sin(roll)).add(p.z.mul(cos(roll)));
    mat.positionNode = mix(startAt, endAt, go).add(F0.mul(p.x.mul(long).mul(size))).add(U0.mul(py.mul(size))).add(R0.mul(pz.mul(size)));
    const ny = nn.y.mul(cos(roll)).sub(nn.z.mul(sin(roll))); const nz = nn.y.mul(sin(roll)).add(nn.z.mul(cos(roll)));
    const vN = varying(F0.mul(nn.x).add(U0.mul(ny)).add(R0.mul(nz))); const vW = varying(N3(positionWorld)); const vX = varying(p.x); const vK = varying(k);
    mat.colorNode = Fn(() => {
      const face = abs(dot(normalize(vN), normalize(cameraPosition.sub(vW)))).clamp(0, 1); const rim = pow(float(1).sub(face), 1.6);
      const front = smoothstep(0.1, 0.42, vX);
      const lamb = dot(normalize(vN), vec3(0.2, 0.75, 0.3)).mul(0.5).add(0.5);
      const col = mix(mix(vec3(0.5, 0.09, 0.01), vec3(1.7, 0.5, 0.04), lamb.mul(0.7).add(rim.mul(0.5)).clamp(0, 1)), vec3(2.7, 1.7, 0.6), front.mul(0.8).add(rim.mul(rim).mul(0.35)).clamp(0, 1));
      const a = smoothstep(-0.72, 0.05, vX).mul(0.85).mul(smoothstep(0.05, 0.4, vK)).mul(smoothstep(1, 0.85, vK));
      return vec4(col, a.clamp(0, 1));
    })();
    this.mesh = piece('sunbreaker-storm', g, mat, 10);
  }
}

// ---- the light on the lens -------------------------------------------------------------------------------------------------

/** A card over the whole lens: shafts of light out of a point (`flood`), and the streaks of a rush towards it (`rush`). */
export class LensLight {
  readonly mesh: Mesh;
  readonly flood = f('ewaLensFlood'); readonly rush = f('ewaLensRush'); readonly time = f('ewaLensTime');
  readonly fx = f('ewaLensX'); readonly fy = f('ewaLensY'); readonly aspect = f('ewaLensAspect', 1.78);

  constructor() {
    const mat = overlay('sunbreaker-lens', true);
    mat.depthTest = false;
    mat.colorNode = Fn(() => {
      const q = vec2(uv().x.sub(0.5).mul(this.aspect), uv().y.sub(0.5)).sub(vec2(this.fx, this.fy)); const r = length(q); const a = atan(q.y, q.x);
      const out = float(0).toVar();
      If(this.flood.greaterThan(0.001), () => {
        const n = mx_noise_float(vec3(cos(a).mul(3.4), sin(a).mul(3.4), this.time.mul(0.5))).mul(0.6).add(mx_noise_float(vec3(cos(a).mul(10), sin(a).mul(10), this.time.mul(0.9))).mul(0.4)).mul(0.5).add(0.5);
        out.addAssign(n.mul(n).mul(exp(r.mul(-1.35))).mul(0.85).add(exp(r.mul(-3.4)).mul(0.4)).mul(this.flood));
      });
      If(this.rush.greaterThan(0.001), () => {
        const cell = floor(a.div(TAU).mul(130)); const rnd = fract(sin(cell.mul(12.9898).add(floor(this.time.mul(24)).mul(3.7))).mul(43758.5453)); const w = abs(fract(a.div(TAU).mul(130)).sub(0.5));
        out.addAssign(smoothstep(0.5, 0.05, w).mul(step(0.72, rnd)).mul(smoothstep(rnd.mul(0.35).add(0.2), rnd.mul(0.35).add(0.75), r)).mul(this.rush));
      });
      return vec4(mix(vec3(1.1, 0.42, 0.06), vec3(1.7, 1.1, 0.5), out.clamp(0, 1)), out.clamp(0, 1));
    })();
    this.mesh = piece('sunbreaker-lens', new PlaneGeometry(1, 1), mat, 40);
  }
}

// ---- a body that leaves its place --------------------------------------------------------------------------------------------

/** Moves a battler about for a shot and puts it back exactly where it stood. World metres; the ring's middle is the frame its place is kept in. */
export class Mover {
  private readonly home = new Vector3(); private readonly mid = new Vector3(); private bb: CreatureBillboard | null = null; private away = false;
  begin(bb: CreatureBillboard | null, middle: Vector3): void { this.bb = bb; this.away = false; this.mid.copy(middle); if (bb !== null) bb.feet(this.home).sub(middle); }
  /** `off`: how far from its own place (m) */
  by(off: Vector3): void {
    const b = this.bb; if (b === null || b.isDisposed) return;
    if (off.lengthSq() < 1e-8) { this.back(); return; }
    this.away = true; b.setPosition(this.home.x + off.x, this.home.y + off.y, this.home.z + off.z);
  }
  back(): void { const b = this.bb; if (this.away && b !== null && !b.isDisposed) b.setPosition(this.home.x, this.home.y, this.home.z); this.away = false; }
}
