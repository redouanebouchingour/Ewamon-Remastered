/**
 * The set pieces of Fourfold Halo (films/halo.ts): the inside of a mind, an endless building of gates, beams and stairs that turns in
 * slabs like the tumblers of a safe; the drawing of gold lines on its floor of glass; the halos; and the colossal hands of light that
 * come through them.
 *
 * The building is not geometry. It is a distance field walked in the fragment shader of the sky and of the floor (one material on both),
 * so it goes on for ever in every direction, also under the feet. Every other slab turns the other way, always by quarters: whenever
 * `turn` is a whole number all of it lines up.
 */
import { BufferAttribute, BufferGeometry, CylinderGeometry, DoubleSide, LatheGeometry, PlaneGeometry, SphereGeometry, TorusGeometry, Vector2, Vector3 } from 'three/webgpu';
import type { MeshBasicNodeMaterial, Node , Mesh} from 'three/webgpu';
import {
  Break, Fn, If, Loop, abs, atan, attribute, cameraPosition, cos, dot, exp, float, floor, fract, length, max, min, mix, mrt, mx_noise_float, normalView, normalize, positionGeometry,
  positionViewDirection, positionWorld, pow, sin, smoothstep, sqrt, step, userData, varying, vec2, vec3, vec4,
} from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { N, N3, f, overlay, piece, v3 } from '../cinemaKit.js';

type F = Node<'float'>;
type V3 = Node<'vec3'>;
const TAU = Math.PI * 2;

// ---- the building -----------------------------------------------------------------------------------------------------------

/** One room of the building (m), half of it, how thick its beams are and how wide its round gates. */
const ROOM = 5; const HALF = ROOM / 2; const BEAM = 0.1; const GATE = 1.95; const WALL = 0.1;
/** The long hall is three rooms wide and empty but for its great round gates (m). */
const GREAT = 6.7;

export class Mind {
  readonly sky: Mesh; readonly floor: Mesh;
  readonly level = f('ewaHalLevel');
  /** the arena's middle, the way to the foe, the way of the long hall, and the height of its axis over the floor (m) */
  readonly centre = v3('ewaHalCentre'); readonly along = v3('ewaHalAlong'); readonly hall = v3('ewaHalHall'); readonly axis = f('ewaHalAxis', 1.6);
  /** the clock: slabs turn by quarters, whole numbers line up */
  readonly turn = f('ewaHalTurn');
  /** 0..1: how bright the gold is drawn; the light at the ends of the hall; an impact frame (pale rooms, dark lines) */
  readonly gold = f('ewaHalGold', 1); readonly light = f('ewaHalLight'); readonly flash = f('ewaHalFlash');
  /** how much light there is in it altogether: it steps back behind whoever stands before it */
  readonly bright = f('ewaHalBright', 1);
  /** a wave of gold running outwards through it: how far (m) and how strong */
  readonly wave = f('ewaHalWave'); readonly waveLevel = f('ewaHalWaveLevel');
  /** the building folds shut: its scale round `point` (in its own frame: along, up from the axis, hall) and how far it still reaches (rooms' metres) */
  readonly scale = f('ewaHalScale', 1); readonly point = v3('ewaHalPoint'); readonly reach = f('ewaHalReach', 900);
  /** 0..1: how far the building stays out of the lens' blur */
  readonly sharp = f('ewaHalSharp');
  static readonly HALF = 8.55;

  constructor() {
    const mat = overlay('halo-mind', false);
    mat.side = DoubleSide; mat.polygonOffset = true; mat.polygonOffsetFactor = -4; mat.polygonOffsetUnits = -4;
    mat.mrtNode = mrt({ normal: vec4(0, 0, 1, 1), mask: vec2(1, this.sharp) });   // overlayMrt's, and a say in the depth of field
    const vW = varying(N3(positionWorld));
    const rand = (n: F): F => N(fract(sin(n).mul(43758.5453)));
    /** The room `p` (building frame) lies in: `q` from its middle, `e` how far to its walls, `r1`, `r2` its own dice, `mid` 1 in the long hall, `out` how far from its axis. */
    const room = (p: V3) => {
      const k = floor(p.z.div(ROOM).add(0.5)).toVar();
      const way = abs(k).mod(2).mul(2).sub(1); const a = this.turn.mul(Math.PI / 2).mul(floor(rand(N(k.mul(12.9898).add(4.1))).mul(3)).add(1)).mul(way);
      const c = cos(a); const s = sin(a);
      const x = p.x.mul(c).sub(p.y.mul(s)).toVar(); const y = p.x.mul(s).add(p.y.mul(c)).toVar();
      const ix = floor(x.div(ROOM).add(0.5)); const iy = floor(y.div(ROOM).add(0.5));
      const q = vec3(x.sub(ix.mul(ROOM)), y.sub(iy.mul(ROOM)), p.z.sub(k.mul(ROOM))).toVar();
      const e = vec3(HALF).sub(abs(q)).toVar();
      const seed = ix.mul(17.17).add(iy.mul(41.7)).add(k.mul(7.31));
      const mid = step(max(abs(ix), abs(iy)), 1.5).toVar(); const out = length(vec2(x, y)).toVar();
      return { q, e, out, r1: rand(N(seed.add(1.7))).toVar(), r2: rand(N(seed.mul(1.37).add(5.3))).toVar(), mid };
    };
    /** Distances in a room: [beams, a wall with a round gate, a flight of stairs, a slab]. */
    const shapes = (R: ReturnType<typeof room>) => {
      const { q, e } = R;
      const beam = min(max(e.x, e.y), min(max(e.y, e.z), max(e.x, e.z))).sub(BEAM).add(R.mid.mul(50));
      const r = length(q.xy);
      const gate = max(e.z.sub(WALL), float(GATE).sub(r)).add(step(R.r1, 0.4).max(R.mid).mul(50));
      // the great gates of the hall: a square ring of the full width, a thin one inside it
      const great = max(abs(R.out.sub(GREAT)).sub(0.3), e.z.sub(0.3)).toVar();
      const way = step(0.5, fract(R.r1.mul(7.7))).mul(2).sub(1); const u = q.x.mul(way);
      const run = u.add(q.y).mul(0.7071); const over = u.sub(q.y).mul(0.7071); const saw = abs(fract(run.div(0.62)).sub(0.5)).mul(0.62);
      const stairs = max(abs(over.add(saw)).sub(0.16), abs(q.z).sub(0.62)).mul(0.72).add(step(R.r2, 0.52).add(R.mid).mul(50));
      const slab = max(q.y.add(HALF).sub(0.09), abs(q.z).sub(1.5)).add(step(0.36, R.r2).add(R.mid).mul(50));
      return { beam, gate, great, stairs, slab, r, run, over, saw, way };
    };
    /** How far the nearest gold line is: the beams' edges and the rims of the gates. */
    const lines = (R: ReturnType<typeof room>, r: F): F => {
      const { e } = R; const b = e.sub(BEAM);
      const far = R.mid.mul(50);
      return N(min(min(min(length(b.xy), length(b.yz)), min(length(b.xz), length(vec2(r.sub(GATE), e.z.sub(WALL))))).add(far), length(vec2(abs(R.out.sub(GREAT)).sub(0.3), e.z.sub(0.3)))));
    };
    mat.colorNode = Fn(() => {
      const rd = normalize(vW.sub(cameraPosition)); const X = N3(this.along); const Z = N3(this.hall); const O = N3(this.point);
      const rel = vW.sub(N3(this.centre));
      const ro = vec3(dot(rel, X), rel.y.sub(this.axis), dot(rel, Z)).sub(O).div(this.scale).add(O).toVar(); const dir = vec3(dot(rd, X), rd.y, dot(rd, Z)).toVar();
      // what is left of it once it folds: a ball of rooms round the point
      const oc = ro.sub(O); const b = dot(oc, dir); const h2 = b.mul(b).sub(dot(oc, oc).sub(this.reach.mul(this.reach)));
      const t0 = max(0, b.negate().sub(sqrt(max(h2, 0)))).toVar(); const inside = step(0, h2).mul(step(0, b.negate().add(sqrt(max(h2, 0)))));
      const t = t0.toVar(); const glow = float(0).toVar(); const hit = float(0).toVar(); const P = vec3(0).toVar();
      If(inside.greaterThan(0.5), () => {
        Loop(44, () => {
          P.assign(ro.add(dir.mul(t)));
          const R = room(N3(P)); const S = shapes(R);
          const d = min(min(min(S.beam, S.gate), min(S.stairs, S.slab)), S.great);
          const g = lines(R, N(S.r)); const run = t.sub(t0);
          const ring = exp(abs(length(P).sub(this.wave)).mul(-0.8)).mul(this.waveLevel);
          glow.addAssign(exp(g.mul(-22)).mul(exp(run.mul(-0.045))).mul(ring.mul(3).add(1)));
          If(d.lessThan(run.mul(0.0012).add(0.006)), () => { hit.assign(1); Break(); });
          t.addAssign(min(d.mul(0.9), min(min(R.e.x, R.e.y), R.e.z).add(0.22)));
          If(run.greaterThan(64), () => { Break(); });
        });
      });
      // three tones for the three ways a face can look, like cut paper, and a gold line on every edge
      const R = room(N3(P)); const S = shapes(R); const run = t.sub(t0);
      const inGate = step(S.gate, S.beam).mul(step(S.gate, S.stairs)); const inStairs = step(S.stairs, S.beam).mul(step(S.stairs, S.gate));
      const eb = R.e.sub(BEAM); const top = max(eb.x, eb.z); const isY = smoothstep(-0.004, 0.004, eb.y.sub(top)); const isX = float(1).sub(isY).mul(step(eb.z, eb.x));
      const TX = vec3(0.03, 0.006, 0.105); const TY = vec3(0.085, 0.028, 0.23); const TZ = vec3(0.009, 0.002, 0.036);
      const beamC = mix(mix(TZ, TX, isX), TY, isY);
      const radial = smoothstep(0.0, 0.012, S.r.sub(GATE).negate().sub(R.e.z.sub(WALL)));
      const gateC = mix(TZ.mul(1.15).add(TX.mul(R.r2.mul(0.35))), TY.mul(0.9), radial);
      const tread = step(0.5, fract(S.run.div(0.62))); const stairC = mix(TX, TY.mul(1.15), tread);
      const slabC = mix(TX, TY, step(abs(R.q.z), 1.485));
      const inGreat = step(S.great, min(min(S.beam, S.gate), min(S.stairs, S.slab)));
      const greatC = mix(TX.mul(0.8), TY, smoothstep(0, 0.02, abs(R.out.sub(GREAT)).sub(R.e.z)));
      const base = mix(mix(mix(mix(slabC, beamC, step(S.beam, S.slab)), stairC, inStairs), gateC, inGate), greatC, inGreat);
      const px = run.mul(0.0011).add(0.0085);
      const near = lines(R, N(S.r));
      const nose = min(abs(fract(S.run.div(0.62)).sub(0.5)), float(0.5).sub(abs(fract(S.run.div(0.62)).sub(0.5)))).mul(0.62);
      const side = abs(abs(R.q.z).sub(0.62));
      const line = max(smoothstep(px.mul(2.4), px.mul(0.4), near), smoothstep(px.mul(1.7), 0, min(nose, side)).mul(inStairs).mul(0.9));
      const ring = exp(abs(length(P).sub(this.wave)).mul(-0.8)).mul(this.waveLevel);
      const gold = vec3(2.3, 1.28, 0.3);
      const lit = base.mul(ring.mul(1.5).add(1)).add(gold.mul(line.mul(this.gold).mul(ring.mul(1.3).add(0.6))));
      // the air of it: violet, and a light at both ends of the hall
      const end = pow(abs(dir.z).clamp(0, 1), 90); const wide = pow(abs(dir.z).clamp(0, 1), 9);
      const air = vec3(0.006, 0.0015, 0.02).add(vec3(0.03, 0.007, 0.11).mul(wide.mul(0.7).add(0.2))).add(vec3(1.15, 0.72, 1.3).mul(end.mul(this.light).mul(1.25))).add(vec3(0.5, 0.2, 0.95).mul(wide.mul(this.light).mul(0.35)));
      const vis = exp(run.mul(-0.043)).mul(hit);
      const seen = mix(air, lit, vis).add(gold.mul(glow.mul(0.011).mul(this.gold))).mul(this.bright);
      const dark = vec3(0.006, 0.002, 0.018).add(vec3(0.03, 0.008, 0.09).mul(wide));
      const lip = smoothstep(0.1, 0, h2.div(this.reach.mul(this.reach))).mul(step(this.reach, 300));   // the skin of what is left of it
      const col = mix(dark, seen.add(gold.mul(lip.mul(lip).mul(0.55))), inside);
      // an impact frame: the rooms go pale and the lines dark
      const pale = vec3(1.35, 1.2, 1.55).mul(float(1).sub(vis.mul(0.45)).sub(line.mul(vis).mul(0.6)).sub(glow.mul(0.05)).max(0.05));
      return vec4(mix(col, pale, this.flash), float(1).sub(pow(float(1).sub(this.level.clamp(0, 1)), 5)));
    })();
    this.sky = piece('halo-mind', new SphereGeometry(1, 48, 28), mat, -5);
    // the floor of glass turns up at its rim like a dish, over the grass round the ring
    const g = new PlaneGeometry(2, 2, 32, 32); g.rotateX(-Math.PI / 2);
    const at = g.getAttribute('position');
    for (let i = 0; i < at.count; i++) { const r = Math.hypot(at.getX(i), at.getZ(i)); at.setY(i, Math.max(0, r - 0.5) * 1.9); }
    this.floor = piece('halo-floor', g, mat, -4);
  }
}

// ---- the drawing on the floor --------------------------------------------------------------------------------------------------

/** Gold lines on the glass: rings, a rosette, the marks of a dial. They draw themselves outwards and turn against each other. */
export class Dial {
  readonly mesh: Mesh;
  readonly level = f('ewaHalDialLevel'); readonly grow = f('ewaHalDialGrow'); readonly turn = f('ewaHalDialTurn'); readonly heat = f('ewaHalDialHeat');
  constructor() {
    const mat = overlay('halo-dial', true, false);
    mat.polygonOffset = true; mat.polygonOffsetFactor = -6; mat.polygonOffsetUnits = -6;
    const vP = varying(N3(positionGeometry));
    mat.colorNode = Fn(() => {
      const q = vP.xz; const r = length(q).toVar(); const a = atan(q.y, q.x).toVar();
      const px = 0.0042;
      const stroke = (d: F, w = 1): F => N(smoothstep(px * 1.9 * w, px * 0.45 * w, abs(d)));
      const ring = (at: number, w = 1): F => stroke(N(r.sub(at)), w);
      const on = (n: number, k: number, from: number, to: number, w: number): F => {   // `n` radial marks between two rings
        const u = fract(a.add(this.turn.mul(k)).div(TAU).mul(n)).sub(0.5);
        return N(smoothstep(px * 1.8 * w, px * 0.5 * w, abs(u).mul(TAU / n).mul(r)).mul(step(from, r)).mul(step(r, to)));
      };
      const rose = (n: number, k: number, at: number, deep: number): F => stroke(N(r.sub(at).sub(cos(a.add(this.turn.mul(k)).mul(n)).mul(deep))), 0.8);
      const s = ring(0.1, 1.2).add(ring(0.24)).add(ring(0.255, 0.7)).add(ring(0.46)).add(ring(0.62, 1.4)).add(ring(0.645, 0.7)).add(ring(0.86)).add(ring(0.97, 1.6))
        .add(rose(8, 1, 0.17, 0.065)).add(rose(8, -1, 0.17, 0.065)).add(rose(12, 0.5, 0.35, 0.1)).add(rose(12, -0.5, 0.35, 0.1)).add(rose(4, -0.75, 0.54, 0.075)).add(rose(4, 0.75, 0.54, 0.075))
        .add(on(60, 0.5, 0.645, 0.69, 0.8)).add(on(12, 0.5, 0.645, 0.76, 1.6)).add(on(24, -0.35, 0.86, 0.97, 1)).add(on(8, 1, 0.1, 0.24, 0.8));
      const front = smoothstep(this.grow, this.grow.sub(0.05), r); const lip = exp(abs(r.sub(this.grow)).mul(-34)).mul(step(this.grow, 1.02)).mul(0.5);
      const v = s.clamp(0, 1).mul(front).add(lip).mul(this.level).mul(smoothstep(1, 0.96, r));
      const wash = smoothstep(0.5, 0, r).mul(front).mul(0.1).mul(this.level);
      return vec4(mix(vec3(1.5, 0.74, 0.13), vec3(2.2, 1.5, 0.7), this.heat), v.add(wash).clamp(0, 1));
    })();
    const g = new PlaneGeometry(2, 2); g.rotateX(-Math.PI / 2);
    this.mesh = piece('halo-dial', g, mat, -3);
  }
}

// ---- the halos ------------------------------------------------------------------------------------------------------------------

/** Per-mesh values of a halo (`userData`). */
export interface RingData { haloLevel: number; haloHeat: number; haloOpen: number }

/** A great halo like the four it wears: a broad gold band with eight studs, a thin ring inside, and a skin of violet light across it. In XY, its face to +z. */
export class Rings {
  readonly geometry: BufferGeometry; readonly material: MeshBasicNodeMaterial; readonly time = f('ewaHalRingTime');

  constructor() {
    const band = new LatheGeometry([[0.88, -0.05], [0.86, 0], [0.88, 0.05], [0.95, 0.085], [1.03, 0.06], [1.06, 0], [1.03, -0.06], [0.95, -0.085], [0.88, -0.05]].map(([x, y]) => new Vector2(x, y)), 72);
    band.rotateX(Math.PI / 2);
    const parts: BufferGeometry[] = [band, new TorusGeometry(0.8, 0.012, 6, 72)];
    for (let i = 0; i < 8; i++) {
      const stud = new CylinderGeometry(0.0, i % 2 === 0 ? 0.075 : 0.05, i % 2 === 0 ? 0.24 : 0.15, 4); stud.translate(0, 1.06 + (i % 2 === 0 ? 0.1 : 0.06), 0);
      stud.rotateZ((i / 8) * TAU); parts.push(stud);
    }
    const disc = new PlaneGeometry(1.74, 1.74, 1, 1); parts.push(disc);
    const all = parts.map((g) => { const h = g.index === null ? g : g.toNonIndexed(); const n = h.getAttribute('position').count; h.setAttribute('skin', new BufferAttribute(new Float32Array(n).fill(g === disc ? 1 : 0), 1)); return h; });
    this.geometry = mergeGeometries(all)!;
    for (const g of [...parts, ...all]) g.dispose();
    const mat = overlay('halo-ring', false);
    mat.depthWrite = true;
    const lv = userData('haloLevel', 'float') as unknown as F; const heat = userData('haloHeat', 'float') as unknown as F; const open = userData('haloOpen', 'float') as unknown as F;
    const vS = varying(attributeFloat('skin')); const vP = varying(N3(positionGeometry)); const vL = varying(lv); const vH = varying(heat); const vO = varying(open);
    mat.colorNode = Fn(() => {
      const n = normalize(normalView); const f1 = abs(dot(n, positionViewDirection)).clamp(0, 1);
      // gold without a lamp: a dark sole, a warm body and a hard streak where it looks at the sky
      const up = n.y.mul(0.5).add(0.5); const streak = smoothstep(0.72, 0.95, up).add(smoothstep(0.35, 0.28, abs(n.x.add(0.45))).mul(0.35));
      const metal = mix(vec3(0.07, 0.018, 0.02), vec3(0.62, 0.27, 0.035), smoothstep(0.15, 0.8, up)).add(vec3(1.3, 0.85, 0.3).mul(streak.mul(0.55))).add(vec3(0.25, 0.08, 0.6).mul(pow(float(1).sub(f1), 3)));
      const flat = step(2, length(vP.xz)); const a = atan(mix(vP.y, vP.z, flat), vP.x); const r = mix(length(vP.xy), length(vP.xz), flat);
      const cut = smoothstep(0.09, 0.03, abs(fract(a.div(TAU).mul(48)).sub(0.5))).mul(smoothstep(0.93, 0.95, r)).mul(smoothstep(1.0, 0.98, r));
      const body = metal.mul(float(1).sub(cut.mul(0.6))).add(vec3(2.2, 1.2, 0.3).mul(vH.mul(cut.mul(0.8).add(0.06))));
      // the skin across it: violet light turning slowly, open from the rim inwards
      const w = mx_noise_float(vec3(vP.xy.mul(3.2), this.time.mul(1.4))).mul(0.5).add(mx_noise_float(vec3(cos(a.add(r.mul(5)).sub(this.time.mul(2))).mul(2), r.mul(6).add(this.time.mul(2)), 3)).mul(0.5));
      const film = smoothstep(0.86, 0.84, r).mul(smoothstep(float(0.84).sub(vO.mul(0.9)), float(0.98).sub(vO.mul(0.8)), r));
      const skin = vec3(0.16, 0.035, 0.62).mul(w.mul(0.9).add(0.5)).add(vec3(0.8, 0.4, 1.3).mul(exp(abs(r.sub(0.83)).mul(-20))));
      const isSkin = step(0.5, vS);
      // the kerb of the arena: the marks of a dial cut into its top, lines round its flank
      const kerb = step(2, r); const mark = smoothstep(0.1, 0.04, abs(fract(a.div(TAU).mul(120)).sub(0.5))).mul(smoothstep(3.56, 3.58, r)).mul(smoothstep(3.74, 3.72, r))
        .add(smoothstep(0.03, 0.012, abs(fract(a.div(TAU).mul(12)).sub(0.5))).mul(smoothstep(3.52, 3.54, r)).mul(smoothstep(3.83, 3.81, r))).add(smoothstep(0.012, 0.005, abs(r.sub(3.8)))).add(smoothstep(0.012, 0.005, abs(r.sub(3.535)))).add(smoothstep(0.012, 0.005, abs(vP.y.sub(0.1))).mul(step(3.89, r))).clamp(0, 1);
      const stone = vec3(0.02, 0.005, 0.055).add(metal.mul(0.05)).add(vec3(1.5, 0.72, 0.12).mul(mark)).add(vec3(1.2, 0.6, 0.12).mul(vH.mul(0.5)));
      return vec4(mix(mix(body, stone, kerb), skin, isSkin), mix(smoothstep(0, 0.25, vL), film.mul(vL).mul(w.mul(0.35).add(0.5)), isSkin).clamp(0, 1));
    })();
    this.material = mat;
  }

  mesh(name: string, geometry = this.geometry): Mesh {
    const m = piece(name, geometry, this.material, 4);
    m.userData = { haloLevel: 0, haloHeat: 0, haloOpen: 0 } satisfies RingData;
    return m;
  }

  /** The stone kerb of the arena (battleStage.ts STAGE.curbInner / curbOuter) under a band of the same gold, flat on y 0 (m). */
  static kerb(): BufferGeometry {
    const g = new LatheGeometry([[3.91, -0.3], [3.91, 0.2], [3.87, 0.235], [3.5, 0.235], [3.45, 0.2], [3.45, -0.05]].map(([x, y]) => new Vector2(x, y)), 96);
    g.setAttribute('skin', new BufferAttribute(new Float32Array(g.getAttribute('position').count), 1));
    return g;
  }

  dispose(): void { this.geometry.dispose(); this.material.dispose(); }
}

export function ringOf(m: Mesh, level: number, heat: number, open: number): void {
  const u = m.userData as unknown as RingData; u.haloLevel = level; u.haloHeat = heat; u.haloOpen = open; m.visible = level > 0.01 && m.scale.x > 1e-3;
}

function attributeFloat(name: string): F { return attribute(name, 'float') as unknown as F; }

// ---- the hands ------------------------------------------------------------------------------------------------------------------

type P3 = readonly [number, number, number];
/** A bone of the hand: from a to b, thick ra there and rb here. */
interface Limb { readonly a: P3; readonly b: P3; readonly ra: number; readonly rb: number }
const limb = (a: P3, b: P3, ra: number, rb: number): Limb => ({ a, b, ra, rb });
const chain = (pts: readonly P3[], r: readonly number[]): Limb[] => pts.slice(1).map((p, i) => limb(pts[i]!, p, r[i]!, r[i + 1]!));

/** An open hand that strikes along +x with its palm, the fingers up (+y), the thumb towards +z, the forearm straight back. */
const PALM: readonly Limb[] = [
  ...[-0.3, -0.1, 0.1, 0.3].map((z) => limb([0, -0.3, z * 0.8], [0.02, 0.36, z * 1.05], 0.17, 0.155)),
  ...([[-0.36, 0.6, -0.12], [-0.12, 0.82, -0.03], [0.12, 0.86, 0.04], [0.35, 0.76, 0.12]] as const).flatMap(([z, len, lean]) =>
    chain([[0.03, 0.36, z], [0.0, 0.36 + len * 0.46, z + lean * 0.5], [0.07, 0.36 + len * 0.78, z + lean * 0.85], [0.19, 0.36 + len, z + lean]], [0.13, 0.115, 0.1, 0.072])),
  ...chain([[0.02, -0.28, 0.24], [0.1, -0.06, 0.55], [0.13, 0.2, 0.74], [0.2, 0.42, 0.8]], [0.19, 0.15, 0.125, 0.085]),
  ...chain([[-0.02, -0.32, 0], [-0.3, -0.52, 0], [-0.95, -0.72, 0], [-2.3, -0.85, 0]], [0.25, 0.24, 0.3, 0.36]),
];
/** A fist that strikes along +x, the back of the hand up (+y), the thumb folded under. */
const FIST: readonly Limb[] = [
  ...[-0.3, -0.1, 0.1, 0.3].map((z) => limb([-0.25, 0.04, z * 0.8], [0.26, 0.14, z], 0.2, 0.17)),
  ...[-0.33, -0.11, 0.11, 0.33].flatMap((z, i) => { const k = [0.9, 1, 1, 0.94][i]!; return chain([[0.27, 0.2, z], [0.46 * k, 0.03, z], [0.44 * k, -0.2, z], [0.16, -0.27, z * 0.96], [0.06, -0.12, z * 0.94]], [0.15, 0.135, 0.13, 0.115, 0.1]); }),
  ...chain([[-0.16, -0.08, 0.38], [0.14, -0.3, 0.5], [0.36, -0.4, 0.3], [0.42, -0.4, 0.04]], [0.17, 0.145, 0.125, 0.1]),
  ...chain([[-0.2, 0.02, 0], [-0.62, 0, 0], [-1.3, 0, 0], [-2.6, 0, 0]], [0.27, 0.25, 0.32, 0.38]),
];

const _p = new Vector3(); const _g = new Vector3();
/** How far (m) `p` is from the skin over the bones, which run into each other softly. */
function skinAt(limbs: readonly Limb[], x: number, y: number, z: number): number {
  let d = 10; const k = 0.055;
  for (const { a, b, ra, rb } of limbs) {
    const bx = b[0] - a[0]; const by = b[1] - a[1]; const bz = b[2] - a[2]; const px = x - a[0]; const py = y - a[1]; const pz = z - a[2];
    const t = Math.min(1, Math.max(0, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)));
    const e = Math.hypot(px - bx * t, py - by * t, pz - bz * t) - (ra + (rb - ra) * t);
    const h = Math.max(k - Math.abs(d - e), 0) / k; d = Math.min(d, e) - h * h * k * 0.25;
  }
  return d;
}

/** The skin over the bones as one smooth surface (surface nets on a grid of `cell`). */
export function skinOver(limbs: readonly Limb[], cell: number): BufferGeometry {
  const lo = [Infinity, Infinity, Infinity]; const hi = [-Infinity, -Infinity, -Infinity];
  for (const l of limbs) for (const [p, r] of [[l.a, l.ra], [l.b, l.rb]] as const) for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i]!, p[i]! - r - 2 * cell); hi[i] = Math.max(hi[i]!, p[i]! + r + 2 * cell); }
  const nx = Math.ceil((hi[0]! - lo[0]!) / cell) + 1; const ny = Math.ceil((hi[1]! - lo[1]!) / cell) + 1; const nz = Math.ceil((hi[2]! - lo[2]!) / cell) + 1;
  const v = new Float32Array(nx * ny * nz); const at = (i: number, j: number, k: number): number => i + nx * (j + ny * k);
  // in blocks of four: a block whose middle is farther from the skin than its corners holds none of it
  for (let bk = 0; bk < nz; bk += 4) for (let bj = 0; bj < ny; bj += 4) for (let bi = 0; bi < nx; bi += 4) {
    const d = skinAt(limbs, lo[0]! + (bi + 1.5) * cell, lo[1]! + (bj + 1.5) * cell, lo[2]! + (bk + 1.5) * cell); const clear = Math.abs(d) > cell * 4.2;
    for (let k = bk; k < Math.min(nz, bk + 4); k++) for (let j = bj; j < Math.min(ny, bj + 4); j++) for (let i = bi; i < Math.min(nx, bi + 4); i++) v[at(i, j, k)] = clear ? d : skinAt(limbs, lo[0]! + i * cell, lo[1]! + j * cell, lo[2]! + k * cell);
  }
  const id = new Int32Array(nx * ny * nz).fill(-1); const pos: number[] = []; const nrm: number[] = []; const idx: number[] = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let n = 0; let sx = 0; let sy = 0; let sz = 0;
    for (let ax = 0; ax < 3; ax++) for (let u = 0; u < 2; u++) for (let w = 0; w < 2; w++) {
      const o = [0, 0, 0]; o[(ax + 1) % 3] = u; o[(ax + 2) % 3] = w; const q = o.slice(); q[ax] = 1;
      const a = v[at(i + o[0]!, j + o[1]!, k + o[2]!)]!; const b = v[at(i + q[0]!, j + q[1]!, k + q[2]!)]!;
      if (a < 0 === b < 0) continue;
      const t = a / (a - b); n++; sx += o[0]! + (q[0]! - o[0]!) * t; sy += o[1]! + (q[1]! - o[1]!) * t; sz += o[2]! + (q[2]! - o[2]!) * t;
    }
    if (n === 0) continue;
    _p.set(lo[0]! + (i + sx / n) * cell, lo[1]! + (j + sy / n) * cell, lo[2]! + (k + sz / n) * cell);
    const e = cell * 0.5;
    _g.set(skinAt(limbs, _p.x + e, _p.y, _p.z) - skinAt(limbs, _p.x - e, _p.y, _p.z), skinAt(limbs, _p.x, _p.y + e, _p.z) - skinAt(limbs, _p.x, _p.y - e, _p.z), skinAt(limbs, _p.x, _p.y, _p.z + e) - skinAt(limbs, _p.x, _p.y, _p.z - e)).normalize();
    id[at(i, j, k)] = pos.length / 3; pos.push(_p.x, _p.y, _p.z); nrm.push(_g.x, _g.y, _g.z);
  }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const a = v[at(i, j, k)]! < 0;
    const quad = (b: boolean, p0: number, p1: number, p2: number, p3: number): void => { if (a === b) return; if (a) idx.push(p0, p1, p2, p0, p2, p3); else idx.push(p0, p2, p1, p0, p3, p2); };
    quad(v[at(i + 1, j, k)]! < 0, id[at(i, j - 1, k - 1)]!, id[at(i, j, k - 1)]!, id[at(i, j, k)]!, id[at(i, j - 1, k)]!);
    quad(v[at(i, j + 1, k)]! < 0, id[at(i - 1, j, k - 1)]!, id[at(i - 1, j, k)]!, id[at(i, j, k)]!, id[at(i, j, k - 1)]!);
    quad(v[at(i, j, k + 1)]! < 0, id[at(i - 1, j - 1, k)]!, id[at(i, j - 1, k)]!, id[at(i, j, k)]!, id[at(i - 1, j, k)]!);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(nrm), 3)); g.setIndex(idx);
  return g;
}

/** Per-mesh values of a hand (`userData`): how much of it there is, how hot it burns, and the plane of the halo it comes through (nothing of it behind). */
export interface HandData { handLevel: number; handHeat: number; handGate: Vector3; handWay: Vector3 }

/** The colossal hands: violet light with a bright skin, gold running through it like thought. */
export class Hands {
  readonly palm = skinOver(PALM, 0.07); readonly fist = skinOver(FIST, 0.07); readonly material: MeshBasicNodeMaterial; readonly time = f('ewaHalHandTime');
  constructor() {
    const mat = overlay('halo-hand', false);
    mat.depthWrite = true;
    const lv = varying(userData('handLevel', 'float') as unknown as F); const heat = varying(userData('handHeat', 'float') as unknown as F);
    const gate = varying(userData('handGate', 'vec3') as unknown as V3); const way = varying(userData('handWay', 'vec3') as unknown as V3);
    const vP = varying(N3(positionGeometry)); const vW = varying(N3(positionWorld));
    mat.colorNode = Fn(() => {
      const n = normalize(normalView); const f1 = abs(dot(n, positionViewDirection)).clamp(0, 1); const rim = pow(float(1).sub(f1), 2.2);
      const through = dot(vW.sub(gate), way);
      const lamp = n.y.mul(0.5).add(0.5);
      const q = vP.mul(2.1).sub(vec3(this.time.mul(2.4), 0, 0)); const w = mx_noise_float(q).add(mx_noise_float(q.mul(2.3)).mul(0.45));
      const vein = smoothstep(0.03, 0.0, abs(w)); const thin = smoothstep(0.016, 0, abs(w.sub(0.34)));
      const body = mix(vec3(0.012, 0.002, 0.05), vec3(0.13, 0.035, 0.46), pow(lamp, 1.6)).mul(f1.mul(0.7).add(0.45));
      const col = body.add(vec3(0.62, 0.3, 1.5).mul(rim)).add(vec3(1.3, 1.0, 1.8).mul(pow(rim, 3).mul(0.7))).add(vec3(1.5, 0.75, 0.13).mul(vein.mul(0.55).add(thin.mul(0.6))))
        .add(vec3(0.75, 0.4, 1.15).mul(heat.mul(f1.mul(0.4).add(0.3)))).add(vec3(1.8, 0.95, 0.25).mul(exp(max(through, 0).mul(-11))));
      return vec4(col, step(0, through).mul(smoothstep(0, 0.2, lv)));
    })();
    this.material = mat;
  }

  mesh(name: string, open: boolean): Mesh {
    const m = piece(name, open ? this.palm : this.fist, this.material, 3);
    m.userData = { handLevel: 0, handHeat: 0, handGate: new Vector3(), handWay: new Vector3(1, 0, 0) } satisfies HandData;
    return m;
  }

  dispose(): void { this.palm.dispose(); this.fist.dispose(); this.material.dispose(); }
}
