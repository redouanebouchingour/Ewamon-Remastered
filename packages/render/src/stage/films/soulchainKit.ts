/**
 * The set pieces of Soulchain (films/soulchain.ts): the river of the dead. Still black water without a far shore, its fog, thousands of
 * small soul lights on it with their reflections, four gold rings like the wheels of an astrolabe, chains of the same gold, and the
 * ghost: a battler's own body drawn a second time, as its reflection lying on the water or as its soul standing up out of it.
 */
import { BackSide, BoxGeometry, BufferAttribute, BufferGeometry, CircleGeometry, FrontSide, InstancedMesh, OctahedronGeometry, SphereGeometry, TorusGeometry, Vector3 } from 'three/webgpu';
import type { Mesh, MeshBasicNodeMaterial, Node } from 'three/webgpu';
import {
  Fn, abs, attribute, cameraPosition, cross, dot, exp, float, floor, fract, length, max, min, mix, modelWorldMatrixInverse, mx_noise_float, normalWorld, normalize,
  positionGeometry, positionLocal, positionWorld, pow, modelWorldMatrix, sin, smoothstep, step, userData, varying, vec2, vec3, vec4,
} from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FIRE_ATTRIBUTE } from '../../sprites/creatureFire.js';
import { N, N3, f, overlay, piece, v3 } from '../cinemaKit.js';
import { rng } from '../signatureKit.js';

type F = Node<'float'>;
type V3 = Node<'vec3'>;
const TAU = Math.PI * 2;
const gradeIn = (level: F): F => N(float(1).sub(pow(float(1).sub(level.clamp(0, 1)), 5)));

// ---- the river ------------------------------------------------------------------------------------------------------------------------------

/** What the water and the fog share. Heights in metres (world). */
export class River {
  /** the fog all round, with the water running on under it to where nobody sees */
  readonly far: Mesh;
  /** the water where the battlers stand */
  readonly near: Mesh;
  readonly level = f('ewaSouRiverLevel'); readonly time = f('ewaSouRiverTime'); readonly top = f('ewaSouWaterTop');
  /** the tolls: where they come from, and how far (m) each has run; 0: not rung */
  readonly bell = v3('ewaSouBell'); readonly toll = [0, 1, 2, 3].map((i) => f(`ewaSouToll${i}`));
  /** the blow: where, how far its ring has run (m), and how bright the water burns under it */
  readonly knot = v3('ewaSouKnot'); readonly shock = f('ewaSouShock'); readonly pull = f('ewaSouPull');
  /** 0..1: how much light the lanterns still give the fog */
  readonly souls = f('ewaSouSouls', 1);

  constructor() {
    const fog = (d: V3): V3 => {
      const h = d.y; const q = vec3(d.x.mul(1.7), h.mul(4.2).sub(this.time.mul(0.035)), d.z.mul(1.7).add(this.time.mul(0.05)));
      const drift = mx_noise_float(q).mul(0.6).add(mx_noise_float(q.mul(2.7).add(3)).mul(0.4));
      const low = exp(abs(h).mul(-4.6)); const veil = smoothstep(-0.15, 0.6, drift).mul(exp(h.max(0).mul(-2.1)));
      const lit = this.souls.mul(0.82).add(0.18);
      return vec3(0.0016, 0.0042, 0.0068).add(vec3(0.011, 0.075, 0.078).mul(low).mul(lit)).add(vec3(0.006, 0.042, 0.05).mul(veil).mul(lit)).add(vec3(0.16, 0.1, 0.028).mul(low.mul(low)).mul(this.glow)) as unknown as V3;
    };
    const rings = (P: V3): F => {
      let a: F = N(float(0)); const q = length(P.xz.sub(N3(this.bell).xz));
      for (const r of this.toll) a = N(a.add(exp(abs(q.sub(r)).mul(-13)).add(exp(abs(q.sub(r.mul(0.86))).mul(-26)).mul(0.5)).mul(step(0.02, r)).mul(exp(r.mul(-0.26)))));
      return a;
    };
    /** The water at P as the lens sees it: the fog in it, the rings that run over it, and what burns in it. */
    const water = (P: V3, far: F): V3 => {
      const V = normalize(P.sub(cameraPosition)); const calm = smoothstep(9, 0.5, far).mul(0.6).add(0.4);
      const w = vec3(P.x.mul(0.9).add(this.time.mul(0.08)), P.z.mul(0.9), this.time.mul(0.16)); const r = rings(P);
      const nx = mx_noise_float(w).mul(0.03).add(mx_noise_float(w.mul(3.7)).mul(0.014)).mul(calm); const nz = mx_noise_float(w.add(9.1)).mul(0.03).add(mx_noise_float(w.mul(3.7).add(4)).mul(0.014)).mul(calm);
      const back = normalize(vec3(V.x.add(nx).add(r.mul(0.05)), abs(V.y).add(0.004), V.z.add(nz)));
      const mirror = fog(N3(back)); const face = pow(float(1).sub(abs(V.y).clamp(0, 1)), 3).mul(0.72).add(0.1);
      // the blow: a ring of light runs out, and the water under the foe burns from below
      const k = length(P.xz.sub(N3(this.knot).xz)); const wave = exp(abs(k.sub(this.shock)).mul(-6)).mul(step(0.02, this.shock)).mul(exp(this.shock.mul(-0.34)));
      const swirl = mx_noise_float(vec3(P.x.sub(N3(this.knot).x).mul(2.2), P.z.sub(N3(this.knot).z).mul(2.2), this.time.mul(0.9).sub(k.mul(1.6)))).mul(0.5).add(0.6);
      const well = exp(k.mul(k).mul(-0.62)).mul(swirl).mul(this.pull);
      // far lights that are too many to draw: glints lying on the water
      const cell = P.xz.mul(0.62); const id = floor(cell); const rnd = fract(sin(dot(id, vec2(127.1, 311.7))).mul(43758.5453)); const at = fract(cell).sub(0.5).sub(vec2(rnd.sub(0.5).mul(0.6), fract(rnd.mul(17.3)).sub(0.5).mul(0.6)));
      const glint = exp(dot(at, at).mul(-46)).mul(step(0.42, rnd)).mul(smoothstep(9, 17, far)).mul(smoothstep(70, 22, far)).mul(sin(this.time.mul(rnd.mul(3).add(1.5)).add(rnd.mul(50))).mul(0.25).add(0.8)).mul(this.souls);
      const ring = vec3(1.0, 0.66, 0.2).mul(r.mul(0.62)).add(vec3(0.35, 1.5, 1.35).mul(wave.mul(1.1)));
      return vec3(0.0005, 0.0011, 0.0016).add(mirror.mul(face)).add(ring).add(vec3(0.06, 0.62, 0.58).mul(well)).add(mix(vec3(0.16, 1.05, 0.95), vec3(1.1, 0.6, 0.2), step(0.9, rnd)).mul(glint.mul(0.75))) as unknown as V3;
    };

    const sky = overlay('soulchain-river-far', false); sky.side = BackSide; const vS = varying(N3(positionWorld));
    sky.colorNode = Fn(() => {
      const d = normalize(vS.sub(cameraPosition)).toVar(); const up = fog(N3(d));
      // below the horizon the river goes on: the water where this ray would meet it
      const t = cameraPosition.y.sub(this.top).max(0.02).div(d.y.negate().max(0.0015)).min(400); const P = cameraPosition.add(d.mul(t));
      const down = mix(water(N3(P), N(t)), up, smoothstep(16, 75, t));
      return vec4(mix(up, down, smoothstep(0.0012, -0.0012, d.y)), gradeIn(N(this.level)));
    })();
    this.far = piece('soulchain-river-far', new SphereGeometry(1, 40, 24), sky, -6);

    const mat = overlay('soulchain-river', false, false); const vP = varying(N3(positionWorld));
    mat.colorNode = Fn(() => { const t = length(vP.sub(cameraPosition)); return vec4(mix(water(vP, N(t)), fog(N3(normalize(vP.sub(cameraPosition)))), smoothstep(16, 75, t)), gradeIn(N(this.level))); })();
    this.near = piece('soulchain-river', new CircleGeometry(1, 64).rotateX(-Math.PI / 2), mat, -5);
  }
  /** 0..1: the fog turns gold for a moment (a toll) */
  readonly glow = f('ewaSouGlow');

  dispose(): void { for (const m of [this.far, this.near]) { m.geometry.dispose(); (m.material as { dispose(): void }).dispose(); } }
}

// ---- the lanterns -------------------------------------------------------------------------------------------------------------------------

/**
 * Soul lights afloat, each with its long reflection lying on the water towards the lens. What is farther than `REACH` is drawn on a shell
 * that near, smaller by as much: the same picture, and nothing that stands in the zone can hide it.
 */
export class Lanterns {
  static readonly COUNT = 1150;
  static readonly REACH = 7.6;
  readonly mesh: Mesh;
  readonly level = f('ewaSouLampLevel'); readonly time = f('ewaSouLampTime');
  /** the middle of the field, on the water */
  readonly at = v3('ewaSouLampAt');
  /** how far (m) from `knot` they have gone out, and where the one is that does not */
  readonly out = f('ewaSouLampOut'); readonly knot = v3('ewaSouLampKnot'); readonly last = v3('ewaSouLampLast'); readonly lastOn = f('ewaSouLampLastOn');
  /** the lane of open water between the two (unit, level, across it) */
  readonly across = v3('ewaSouLampAcross');
  readonly toll: readonly ReturnType<typeof f>[];

  constructor(river: River) {
    this.toll = river.toll;
    const n = Lanterns.COUNT; const r = rng(0x50a1); const pos: number[] = []; const sd: number[] = []; const pl: number[] = []; const idx: number[] = [];
    for (let i = 0; i < n; i++) {
      // thick near by, thinning out to 46 m; never on top of the two who fight
      const far = 1.9 + 44 * Math.pow(r(), 1.9); const a = r() * TAU; const s = [r(), r(), r(), i === 0 ? 2 : r()]; const size = i === 0 ? 0.17 : 0.03 + 0.05 * r() * r();
      for (const kind of [0, 1]) {
        const b = pos.length / 3;
        for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) { pos.push(x, y, kind); sd.push(...s); pl.push(Math.cos(a) * far, Math.sin(a) * far, size); }
        idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
      }
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('seed', new BufferAttribute(new Float32Array(sd), 4)); g.setAttribute('place', new BufferAttribute(new Float32Array(pl), 3)); g.setIndex(idx);
    const mat = overlay('soulchain-lantern', true);
    const p = N3(positionGeometry); const sdv = attribute('seed', 'vec4') as unknown as Node<'vec4'>; const pv = attribute('place', 'vec3') as unknown as V3;
    const one = step(1.5, sdv.w); const drift = vec3(sin(this.time.mul(0.23).add(sdv.x.mul(TAU))).mul(0.35), 0, sin(this.time.mul(0.19).add(sdv.y.mul(TAU))).mul(0.35));
    const base = mix(N3(this.at).add(vec3(pv.x, 0, pv.y)).add(drift), N3(this.last), one).toVar();
    // they ride the rings of the bells
    const q = length(base.xz.sub(N3(river.bell).xz)); let ride: F = N(sin(this.time.mul(1.3).add(sdv.z.mul(TAU))).mul(0.012));
    for (const t of this.toll) ride = N(ride.add(exp(abs(q.sub(t)).mul(-3.2)).mul(step(0.02, t)).mul(exp(t.mul(-0.2))).mul(0.16)));
    const to = base.sub(cameraPosition); const dist = length(to); const k = float(Lanterns.REACH).div(dist).min(1);
    const right = normalize(cross(to, vec3(0, 1, 0))); const size = pv.z.mul(sdv.z.mul(0.5).add(0.75));
    const flame = base.add(vec3(0, 1, 0).mul(ride.add(size.mul(1.1)).add(p.y.mul(size).mul(2.3)))).add(right.mul(p.x.mul(size).mul(2.3)));
    const tall = size.mul(5.5); const along = normalize(vec3(to.x.negate(), 0, to.z.negate())); const len = dist.mul(tall).div(tall.add(to.y.negate().max(0.05)));
    const v01 = p.y.mul(0.5).add(0.5); const shiver = sin(v01.mul(17).sub(this.time.mul(3.1)).add(sdv.x.mul(40))).mul(v01).mul(0.55);
    const glint = base.add(vec3(0, 0.012, 0)).add(along.mul(v01.mul(len))).add(right.mul(p.x.mul(0.85).add(shiver).mul(size)));
    const P = mix(flame, glint, p.z);
    mat.positionNode = cameraPosition.add(P.sub(cameraPosition).mul(k));
    const gone = smoothstep(this.out.sub(0.25), this.out.add(0.35), length(base.xz.sub(N3(this.knot).xz)));
    const aside = base.sub(N3(this.at)); const lane = max(smoothstep(0.75, 1.5, abs(dot(aside, N3(this.across)))), smoothstep(4.6, 6.5, length(aside)));
    const lit = mix(gone.mul(lane), this.lastOn, one).mul(smoothstep(0.7, 1.5, dist)).mul(smoothstep(34, 5, dist).mul(0.8).add(0.2)).mul(sin(this.time.mul(sdv.y.mul(5).add(4)).add(sdv.x.mul(60))).mul(0.1).add(0.95));
    const vQ = varying(vec3(p.x, p.y, p.z)); const vL = varying(lit); const vS = varying(sdv); const vO = varying(one);
    mat.colorNode = Fn(() => {
      const warm = max(step(0.86, vS.y), vO); const hue = mix(vec3(0.07, 0.72, 0.68), vec3(1.2, 0.5, 0.1), warm); const hot = mix(vec3(0.75, 1.75, 1.65), vec3(2.3, 1.35, 0.5), warm);
      // a flame in a bowl: a drop of light drawn up to a point, and its halo
      const x = vQ.x; const y = vQ.y.add(0.1); const round = length(vec2(x.mul(y.max(0).mul(2.1).add(1)), y.mul(mix(float(1), float(0.5), step(0, y))))); const core = smoothstep(0.17, 0.05, round);
      const halo = pow(float(1).sub(length(vec2(x, vQ.y)).clamp(0, 1)), 3.2).mul(0.42);
      const line = pow(float(1).sub(abs(x)).clamp(0, 1), 2.2).mul(smoothstep(1, 0.1, vQ.y.mul(0.5).add(0.5))).mul(0.34);
      const a = mix(core.add(halo), line, vQ.z).mul(vL).mul(this.level);
      return vec4(mix(hue, hot, core.mul(float(1).sub(vQ.z))), a.clamp(0, 1));
    })();
    this.mesh = piece('soulchain-lanterns', g, mat, 3);
  }
}

// ---- the gold --------------------------------------------------------------------------------------------------------------------------------

/** Old gold with the cold light of the core on it. `goldHeat` per mesh: how brightly it rings. */
export class Gold {
  readonly material: MeshBasicNodeMaterial;
  readonly level = f('ewaSouGoldLevel'); readonly core = v3('ewaSouCore'); readonly cold = f('ewaSouCoreLight', 1);
  readonly wheel: BufferGeometry; readonly link: BufferGeometry;

  constructor() {
    const mat = overlay('soulchain-gold', false); mat.side = FrontSide; mat.depthWrite = true; this.material = mat;
    const P = varying(N3(positionWorld)); const nw = varying(N3(normalWorld)); const heat = userData('goldHeat', 'float') as unknown as F;
    mat.colorNode = Fn(() => {
      const n = normalize(nw); const V = normalize(cameraPosition.sub(P)); const to = N3(this.core).sub(P); const near = exp(length(to).mul(-0.34));
      const k = max(dot(n, normalize(V.add(vec3(0.15, 0.75, 0.1)))), 0); const edge = pow(float(1).sub(abs(dot(n, V)).clamp(0, 1)), 3);
      const wear = mx_noise_float(P.mul(9)).mul(0.22).add(0.9);
      const gold = vec3(0.035, 0.017, 0.004).add(vec3(0.5, 0.25, 0.045).mul(pow(k, 2.4)).mul(wear)).add(vec3(1.7, 1.15, 0.48).mul(pow(k, 26))).add(vec3(0.5, 0.3, 0.09).mul(edge));
      const cold = vec3(0.05, 0.75, 0.68).mul(max(dot(n, normalize(to)), 0).mul(0.8).add(edge.mul(0.5))).mul(near).mul(this.cold);
      return vec4(gold.add(cold).add(vec3(1.9, 1.15, 0.34).mul(heat)), gradeIn(N(this.level)));
    })();
    this.wheel = wheel(); this.link = new TorusGeometry(1, 0.27, 5, 12).scale(1.38, 0.86, 1);
  }
  ring(i: number): Mesh { const m = piece(`soulchain-wheel${i}`, this.wheel, this.material, -3); m.userData = { goldHeat: 0 }; return m; }
  chain(count: number): InstancedMesh {
    const m = new InstancedMesh(this.link, this.material, count); m.name = 'ewa:cinema:soulchain-chains'; m.frustumCulled = false; m.visible = false; m.renderOrder = -2; m.userData = { goldHeat: 0 };
    return m;
  }
  dispose(): void { this.material.dispose(); this.wheel.dispose(); this.link.dispose(); }
}

/** One wheel of the astrolabe, radius 1, its axis z: a flat band with a scale of degrees, four knobs and an inner thread. */
function wheel(): BufferGeometry {
  const pos: number[] = []; const N1 = 84; const A = 0.013; const B = 0.034;
  const at = (i: number, k: number): readonly [number, number, number] => { const a = (i / N1) * TAU; const r = 1 + [-A, A, A, -A][k]!; return [Math.cos(a) * r, Math.sin(a) * r, [-B, -B, B, B][k]!]; };
  for (let i = 0; i < N1; i++) for (let k = 0; k < 4; k++) { const a = at(i, k); const b = at(i + 1, k); const c = at(i + 1, (k + 1) % 4); const d = at(i, (k + 1) % 4); pos.push(...a, ...b, ...c, ...a, ...c, ...d); }
  const band = new BufferGeometry(); band.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); band.computeVertexNormals();
  const out: BufferGeometry[] = [band];
  const add = (g: BufferGeometry): void => { const h = g.index === null ? g.clone() : g.toNonIndexed(); h.deleteAttribute('uv'); out.push(h); g.dispose(); };
  for (let i = 0; i < 72; i++) { const long = i % 6 === 0; if (i % 18 === 0) continue; add(new BoxGeometry(long ? 0.045 : 0.02, 0.005, 0.03).translate(1 + (long ? 0.034 : 0.022), 0, 0).rotateZ((i / 72) * TAU)); }
  for (let i = 0; i < 4; i++) add(new OctahedronGeometry(0.052, 0).scale(1.5, 1, 1).translate(1.05, 0, 0).rotateZ((i / 4) * TAU));
  add(new TorusGeometry(0.94, 0.005, 4, 72));
  const g = mergeGeometries(out, false); for (const x of out) x.dispose();
  return g;
}

// ---- the ghost -------------------------------------------------------------------------------------------------------------------------------------

/**
 * Per-mesh values of a ghost. `ghostStand` 0: the body's reflection, lying on the water as the lens sees it; 1: it stands up, `ghostLift` m
 * over its own body, `ghostSize` times as large, drawn out downwards by `ghostPull`. `ghostReal`: 1 its own colours, 0 all soul.
 */
export interface GhostData { ghostOn: number; ghostStand: number; ghostLift: number; ghostSize: number; ghostPull: number; ghostReal: number; ghostFoot: Vector3; ghostShift: Vector3 }
export const ghostData = (real: number): GhostData => ({ ghostOn: 0, ghostStand: 0, ghostLift: 0, ghostSize: 1, ghostPull: 0, ghostReal: real, ghostFoot: new Vector3(), ghostShift: new Vector3() });

export class Ghosts {
  readonly material: MeshBasicNodeMaterial;
  readonly time = f('ewaSouGhostTime');
  constructor(river: River) {
    const m = overlay('soulchain-ghost', true); m.side = FrontSide; this.material = m;
    const u1 = (n: string): F => userData(n, 'float') as unknown as F; const stand = u1('ghostStand'); const lift = u1('ghostLift'); const foot = userData('ghostFoot', 'vec3') as unknown as V3; const shift = userData('ghostShift', 'vec3') as unknown as V3;
    const W = modelWorldMatrix.mul(vec4(positionLocal, 1)).xyz.toVar(); const top = river.top; const up = W.y.sub(foot.y);
    // the mirrored point, put down where its ray to the lens goes through the water
    const low = min(top.mul(2).sub(W.y), top.sub(0.004)); const M = vec3(W.x, low, W.z); const t = cameraPosition.y.sub(top).div(cameraPosition.y.sub(low)).clamp(0, 1);
    const shake = sin(up.mul(9).sub(this.time.mul(4.2))).mul(0.02).add(sin(up.mul(23).add(this.time.mul(6.1))).mul(0.008)).mul(up.mul(0.6).add(0.3));
    const flat = cameraPosition.add(M.sub(cameraPosition).mul(t)); const lying = vec3(flat.x.add(shake), top.add(0.014), flat.z.add(shake.mul(0.6)));
    const wisp = sin(up.mul(5).sub(this.time.mul(5))).mul(0.035).mul(float(1).sub(smoothstep(0, 0.9, up)));
    const risen = foot.add(vec3(W.x.sub(foot.x).add(wisp), up.sub(u1('ghostPull').mul(smoothstep(0.7, 0, up))), W.z.sub(foot.z).add(wisp)).mul(u1('ghostSize'))).add(vec3(0, lift, 0)).add(shift);
    // it peels off the water from the feet up
    const k = smoothstep(0, 1, stand);
    m.positionNode = modelWorldMatrixInverse.mul(vec4(mix(lying, risen, k), 1)).xyz;
    const n = varying(N3(normalWorld)); const P = varying(W); const c = varying(attribute('color', 'vec4') as unknown as Node<'vec4'>); const fire = varying((attribute(FIRE_ATTRIBUTE, 'vec4') as unknown as Node<'vec4'>).x); const vU = varying(up); const vK = varying(k);
    m.colorNode = Fn(() => {
      const V = normalize(cameraPosition.sub(P)); const facing = abs(dot(normalize(n), V)).clamp(0, 1); const rim = pow(float(1).sub(facing), 1.9);
      const flow = mx_noise_float(vec3(P.x.mul(3), P.y.mul(2.2).sub(this.time.mul(1.4)), P.z.mul(3))).mul(0.5).add(0.55);
      const soul = vec3(0.045, 0.46, 0.44).mul(rim.mul(1.35).add(0.085).mul(flow.add(0.35))).add(vec3(0.7, 1.6, 1.5).mul(pow(rim, 3.4)).mul(0.7));
      const own = c.rgb.mul(0.2).add(c.rgb.mul(c.a).mul(0.9)).add(vec3(0.02, 0.1, 0.1).mul(rim));
      const fade = mix(smoothstep(4.2, 0, vU).mul(0.85), smoothstep(-0.05, 0.5, vU).mul(0.9).add(0.1), vK);
      const lick = step(0.002, fire).mul(step(fire, 0.97));
      return vec4(mix(soul, own, u1('ghostReal')), fade.mul(u1('ghostOn')).mul(float(1).sub(lick)).clamp(0, 1));
    })();
  }
  dispose(): void { this.material.dispose(); }
}
