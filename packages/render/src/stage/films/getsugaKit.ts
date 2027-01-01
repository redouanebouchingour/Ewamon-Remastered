/**
 * The set pieces of Getsuga (films/getsuga.ts): the night with its moon, the black fire, the ground that splits, the crescent
 * and the ink that cuts the picture in two. As in `cinemaKit.ts` each is a mesh moved by a few uniforms, built hidden with the
 * stage and compiled with the persistent arena, so the move adds no program and no light in the middle of a battle.
 *
 * Black light cannot be added to a picture: the fire, the crescent and the ink are drawn with ordinary blending, black where
 * they are thick and burning crimson only along the edge where they thin out.
 */
import { BackSide, BufferAttribute, BufferGeometry, CylinderGeometry, DoubleSide, FrontSide, PlaneGeometry, SphereGeometry, TubeGeometry, Vector3, CatmullRomCurve3 } from 'three/webgpu';
import type { MeshBasicNodeMaterial, Node , Mesh} from 'three/webgpu';
import {
  Fn, abs, acos, atan, cos, dot, exp, float, floor, fract, length, max, mix, mx_noise_float, normalize, positionGeometry, positionLocal, positionWorld,
  pow, sin, smoothstep, step, userData, uv, varying, vec2, vec3, vec4,
} from 'three/tsl';
import { N, N3, f, overlay, piece, v3 } from '../cinemaKit.js';

type F = Node<'float'>;
type V3 = Node<'vec3'>;
const TAU = Math.PI * 2;

/** The move's colours, linear HDR. No blue in the crimson: bloom and the tone map would lift it to pink (aura.ts). */
export const GETSUGA_COLORS = Object.freeze({
  black: [0.004, 0.002, 0.004] as const,
  crimson: [2.6, 0.07, 0.015] as const,
  ember: [3.6, 0.5, 0.05] as const,
  bone: [1.0, 0.93, 0.8] as const,
});
const C = GETSUGA_COLORS;
const rgb = (c: readonly [number, number, number]): V3 => vec3(c[0], c[1], c[2]) as unknown as V3;

// ---- the night -----------------------------------------------------------------------------------------------------------

/**
 * A sphere round the arena, seen from inside: a black sky with slow crimson cloud low on the horizon and one enormous moon. `slip`
 * cuts the moon along the line of the blow and lets its halves slide apart. `flash` turns the whole of it white (the impact frame).
 */
export class Night {
  readonly mesh: Mesh;
  readonly level = f('ewaGetNightLevel'); readonly time = f('ewaGetNightTime');
  /** where the moon stands (unit, from the sphere's middle), its right and its size (radians) */
  readonly moon = v3('ewaGetMoon'); readonly moonR = v3('ewaGetMoonR'); readonly size = f('ewaGetMoonSize', 0.3);
  /** 0 whole … 1 its halves have slid apart */
  readonly slip = f('ewaGetMoonSlip');
  /** 0..1: how red the moon and the sky are lit */
  readonly blood = f('ewaGetNightBlood'); readonly flash = f('ewaGetNightFlash');

  constructor() {
    const mat = overlay('getsuga-night', false);
    mat.side = BackSide;
    const vP = varying(positionLocal);
    mat.colorNode = Fn(() => {
      const d = normalize(vP).toVar();
      const M = N3(this.moon); const R = N3(this.moonR); const U = R.cross(M);
      const h = d.y; const a = atan(d.z, d.x);
      // the sky: black, a low bank of cloud lit from below
      const q = vec3(cos(a).mul(2.2), h.mul(5).sub(this.time.mul(0.05)), sin(a).mul(2.2).add(this.time.mul(0.09)));
      const cloud = mx_noise_float(q).mul(0.62).add(mx_noise_float(q.mul(2.9)).mul(0.38));
      const bank = smoothstep(-0.1, 0.75, cloud).mul(smoothstep(0.62, -0.05, h));
      const sky = vec3(0.007, 0.006, 0.013).add(vec3(0.2, 0.012, 0.008).mul(bank.mul(this.blood.mul(1.7).add(0.35)))).add(vec3(0.16, 0.008, 0.004).mul(smoothstep(0.22, -0.06, h)).mul(this.blood));
      // the moon, on its own plane: x to the right, y up
      const front = step(0.2, dot(d, M));
      const px = dot(d, R).div(this.size); const py = dot(d, U).div(this.size);
      // the cut runs from the upper right to the lower left; each half slides along it and away from it
      const cx = float(0.819); const cy = float(0.574);
      const over = px.mul(cy.negate()).add(py.mul(cx));
      const sgn = step(0, over).mul(2).sub(1);
      const sx = px.sub(cx.mul(sgn).mul(this.slip).mul(0.3)).add(cy.mul(sgn).mul(this.slip).mul(0.11));
      const sy = py.sub(cy.mul(sgn).mul(this.slip).mul(0.3)).sub(cx.mul(sgn).mul(this.slip).mul(0.11));
      const r = length(vec2(sx, sy));
      const part = sx.mul(cy.negate()).add(sy.mul(cx)).mul(sgn);
      const kept = smoothstep(-0.012, 0.004, part).mul(front);
      const disc = smoothstep(1, 0.985, r).mul(mix(float(1), kept, step(0.001, this.slip))).mul(front);
      const seas = mx_noise_float(vec3(sx.mul(1.9), sy.mul(1.9), 3.7)).mul(0.6).add(mx_noise_float(vec3(sx.mul(5.3), sy.mul(5.3), 9.1)).mul(0.28));
      const face = float(0.92).sub(smoothstep(-0.05, 0.5, seas).mul(0.32)).mul(float(1).sub(pow(r.clamp(0, 1), 5).mul(0.35)));
      const lit = mix(rgb(C.bone), vec3(1.25, 0.36, 0.22), this.blood.mul(0.45)).mul(face).mul(1.25);
      // its glow in the haze, and the light in the cut
      const halo = exp(max(r.sub(1), 0).mul(-2.3)).mul(0.17).add(exp(max(r.sub(1), 0).mul(-12)).mul(0.22)).mul(front);
      const glow = mix(vec3(0.8, 0.72, 0.62), vec3(1.3, 0.12, 0.05), this.blood);
      const seam = smoothstep(0.07, 0, abs(over)).mul(smoothstep(1.04, 0.6, length(vec2(px, py)))).mul(this.slip.mul(float(1.6).sub(this.slip)).mul(front)).mul(0.9);
      // thin cloud drifting over it
      const veil = smoothstep(0.1, 0.8, mx_noise_float(vec3(px.mul(0.8).add(this.time.mul(0.12)), py.mul(3.4), 1.2))).mul(0.5).mul(smoothstep(0.4, -0.7, py));
      const col = mix(sky.add(glow.mul(halo)), lit, disc.mul(float(1).sub(veil))).add(rgb(C.crimson).mul(seam));
      // a daylight sky is many times brighter than this one: a plain fade shows it until the last step, then snaps
      return vec4(mix(col, vec3(1.6, 1.56, 1.5), this.flash), float(1).sub(pow(float(1).sub(this.level.clamp(0, 1)), 5)));
    })();
    this.mesh = piece('getsuga-night', new SphereGeometry(1, 48, 28), mat, -5);
  }
}

// ---- the ground ------------------------------------------------------------------------------------------------------------

/**
 * The floor of the night: it darkens the ground round the arena, burns under whoever gathers the power, and splits along the line
 * of the blow. In the mesh's own frame the attacker stands at x 0 and the blow runs along +x (metres).
 */
export class SplitGround {
  readonly mesh: Mesh;
  readonly level = f('ewaGetGroundLevel'); readonly time = f('ewaGetGroundTime');
  /** 0..1: the light at the attacker's feet; how far (m) that light reaches */
  readonly press = f('ewaGetGroundPress'); readonly reach = f('ewaGetGroundReach', 2);
  /** how far (m) the ground has split, and how hot the split still is (0..1) */
  readonly head = f('ewaGetGroundHead'); readonly heat = f('ewaGetGroundHeat');
  /** 0..1: the ground goes white with the sky (the impact frame) */
  readonly flash = f('ewaGetGroundFlash');
  /** where the foe stands (m along the line) and how far the ground has burst round it (m) */
  readonly foe = f('ewaGetGroundFoe', 5); readonly burst = f('ewaGetGroundBurst');
  static readonly HALF = 8.2;

  constructor() {
    const mat = overlay('getsuga-ground', false, false);
    mat.polygonOffset = true; mat.polygonOffsetFactor = -4; mat.polygonOffsetUnits = -4;
    const vP = varying(positionLocal);
    mat.colorNode = Fn(() => {
      const x = vP.x.mul(SplitGround.HALF).add(SplitGround.HALF * 0.3); const z = vP.z.mul(SplitGround.HALF);
      const jag = mx_noise_float(vec3(x.mul(1.9), 2.3, 0)).mul(0.34).add(mx_noise_float(vec3(x.mul(6.1), 7.7, 0)).mul(0.13));
      // the split: a wedge from the attacker, torn wider where the blow has passed
      const born = smoothstep(this.head, this.head.sub(0.55), x).mul(smoothstep(0.25, 0.9, x));
      const wide = float(0.1).add(x.mul(0.026)).mul(born).mul(mx_noise_float(vec3(x.mul(3.3), 5.1, 1)).mul(0.45).add(1));
      const off = abs(z.sub(jag));
      const pit = smoothstep(wide, wide.mul(0.45), off).mul(born);
      const rim = exp(off.sub(wide).max(0).mul(-9)).mul(born).mul(float(1).sub(pit.mul(0.55)));
      // side cracks branching off it, leaning along the blow
      const lean = x.sub(abs(z.sub(jag)).mul(0.9));
      const branch = abs(fract(lean.mul(1.15).add(mx_noise_float(vec3(x.mul(2.2), z.mul(2.2), 3)).mul(0.5))).sub(0.5));
      const twigs = smoothstep(0.045, 0, branch).mul(smoothstep(1.5, 0.15, off)).mul(born).mul(0.8);
      // cracks and a glow under the attacker while it gathers, and round the foe once it is struck
      const web = (cx: F, grow: F): F => {
        const p = vec2(x.sub(cx), z); const r = length(p); const a = atan(p.y, p.x);
        const j = mx_noise_float(vec3(p.mul(2.1), 1)).mul(0.6).add(mx_noise_float(vec3(p.mul(5.3), 4)).mul(0.2));
        const spoke = abs(fract(a.div(TAU).mul(8).add(j.mul(0.6))).sub(0.5));
        return N(smoothstep(r.mul(0.02).add(0.05), 0, spoke.mul(r.add(0.15))).mul(smoothstep(grow, grow.mul(0.55), r)));
      };
      const near = length(vec2(x, z)).div(this.reach);
      const under = smoothstep(1, 0, near).mul(this.press).mul(sin(this.time.mul(23)).mul(0.12).add(0.9));
      const cracks = web(float(0), this.reach.mul(this.press)).mul(this.press).add(web(this.foe, this.burst.max(0.001)).mul(step(0.01, this.burst)).mul(this.heat));
      const fire = rim.add(twigs).mul(this.heat).add(cracks.mul(0.85));
      const hot = pit.mul(smoothstep(0.25, 1, this.heat)).mul(mx_noise_float(vec3(x.mul(4).sub(this.time.mul(3)), z.mul(4), this.time)).mul(0.4).add(0.6));
      const light = rgb(C.crimson).mul(fire.mul(0.85)).add(vec3(0.55, 0.03, 0.01).mul(under.mul(under))).add(rgb(C.ember).mul(hot.mul(0.7)));
      const edge = smoothstep(1, 0.94, length(vec2(vP.x, vP.z)));
      const shade = float(0.9).add(pit.mul(0.1));
      const a = max(shade, fire.clamp(0, 1)).mul(this.level).mul(edge);
      return vec4(mix(rgb(C.black).add(light), vec3(1.3, 1.26, 1.2), this.flash), max(a, this.flash.mul(this.level)).clamp(0, 1));
    })();
    // past the ring its rim turns up like a dish, over the grass and the slopes round it; from below it is not there
    mat.side = FrontSide;
    const g = new PlaneGeometry(2, 2, 32, 32); g.rotateX(-Math.PI / 2);
    const at = g.getAttribute('position');
    for (let i = 0; i < at.count; i++) { const r = Math.hypot(at.getX(i), at.getZ(i)); at.setY(i, Math.max(0, r - 0.5) * 1.5); }
    this.mesh = piece('getsuga-ground', g, mat, -4);
  }
}

// ---- the black fire --------------------------------------------------------------------------------------------------------

/** Per-mesh values of the black fire (`userData`). */
export interface FireData {
  /** 0..1: how much of it burns */
  fireLevel: number;
  /** how fast it streams, how fine it is torn, and a number that sets it apart from the others */
  fireSpeed: number; fireGrain: number; fireSeed: number;
  /** 0..1: how thick the glowing edge is */
  fireEdge: number;
}

/**
 * Black fire on a tube: thick and black inside, burning crimson where it thins out. One material for all of it; what a mesh burns
 * like is per mesh. The tube stands on y 0 and burns towards y 1.
 */
export class BlackFire {
  readonly time = f('ewaGetFireTime');
  /** only the wall behind its middle is drawn, so whoever stands inside stays in the picture */
  readonly behind: MeshBasicNodeMaterial;
  /** both walls */
  readonly around: MeshBasicNodeMaterial;
  readonly tube: BufferGeometry;
  /** flat, x 0 at the root … 1 at the tips, for the crescent's train */
  private readonly meshes: Mesh[] = [];

  constructor() {
    const g = new CylinderGeometry(1, 1, 1, 56, 26, true); g.translate(0, 0.5, 0);
    this.tube = g;
    this.behind = this.build('getsuga-fire-behind', true);
    this.around = this.build('getsuga-fire', false);
  }

  private build(name: string, back: boolean): MeshBasicNodeMaterial {
    const mat = overlay(name, false);
    mat.side = back ? BackSide : DoubleSide;
    const lv = userData('fireLevel', 'float') as unknown as F; const sp = userData('fireSpeed', 'float') as unknown as F;
    const gr = userData('fireGrain', 'float') as unknown as F; const sd = userData('fireSeed', 'float') as unknown as F;
    const ed = userData('fireEdge', 'float') as unknown as F;
    const p = N3(positionGeometry); const a = atan(p.z, p.x);
    const flow = (k: number, up: number): F => N(mx_noise_float(vec3(cos(a).mul(gr).mul(k), p.y.mul(up).sub(this.time.mul(sp)).add(sd), sin(a).mul(gr).mul(k).add(sd))));
    // the tongues lean out and flicker; the foot is wide, the waist drawn in
    const waist = float(1.12).sub(sin(p.y.mul(Math.PI)).mul(0.2)).add(pow(p.y, 2).mul(0.22));
    const swell = waist.add(flow(1, 2.2).mul(0.26).mul(p.y.add(0.25)));
    mat.positionNode = vec3(p.x.mul(swell), p.y, p.z.mul(swell));
    const vY = varying(p.y); const vA = varying(a); const vL = varying(lv); const vG = varying(gr); const vS = varying(sd); const vT = varying(this.time.mul(sp)); const vE = varying(ed);
    mat.colorNode = Fn(() => {
      const c = vec3(cos(vA), 0, sin(vA));
      const n = mx_noise_float(vec3(c.x.mul(vG).mul(1.9), vY.mul(2.6).sub(vT).add(vS), c.z.mul(vG).mul(1.9).add(vS))).mul(0.52)
        .add(mx_noise_float(vec3(c.x.mul(vG).mul(5.2), vY.mul(5.2).sub(vT.mul(1.7)).add(vS), c.z.mul(vG).mul(5.2))).mul(0.32))
        .add(mx_noise_float(vec3(c.x.mul(vG).mul(12), vY.mul(10).sub(vT.mul(2.6)).add(vS), c.z.mul(vG).mul(12))).mul(0.16));
      // how deep inside the fire this point lies: full at the foot, torn into tongues above
      const deep = n.mul(0.95).add(float(0.86).sub(vY.mul(1.5))).sub(float(1).sub(vL).mul(1.7));
      const a0 = smoothstep(0, 0.035, deep);
      const rim = smoothstep(vE.mul(0.27).add(0.03), 0, deep); const white = smoothstep(0.055, 0.008, deep);
      const vein = smoothstep(0.05, 0, abs(n.sub(0.08))).mul(0.35).mul(float(1).sub(vY));
      const col = rgb(C.black).add(rgb(C.crimson).mul(rim.mul(rim).add(vein))).add(rgb(C.ember).mul(white.mul(0.7)));
      return vec4(col, a0.mul(0.97).mul(smoothstep(0, 0.02, vL)));
    })();
    return mat;
  }

  /** A tube of it. `behind`: only its far wall. */
  mesh(name: string, behind: boolean, order: number, o: { speed: number; grain: number; seed: number; edge: number }): Mesh {
    const m = piece(name, this.tube, behind ? this.behind : this.around, order);
    m.userData = { fireLevel: 0, fireSpeed: o.speed, fireGrain: o.grain, fireSeed: o.seed, fireEdge: o.edge } satisfies FireData;
    this.meshes.push(m);
    return m;
  }

  dispose(): void { this.behind.dispose(); this.around.dispose(); this.tube.dispose(); }
}

export function burn(m: Mesh, level: number): void {
  (m.userData as unknown as FireData).fireLevel = level;
  m.visible = level > 0.02;
}

// ---- the crescent -----------------------------------------------------------------------------------------------------------

/** Half the crescent's arc (radians) and its depth at the middle, for a leading edge of radius 1. */
const ARC = 1.38;
const DEEP = 0.5;
const inner = (k: number): number => 1 - DEEP * Math.pow(Math.cos((k * Math.PI) / 2), 0.72);

/** The crescent's blade: leading edge an arc of radius 1 bent towards +x, horns at +y and −y; `uv` = (along the arc, 0 at the edge … 1 inside). */
export function crescentBlade(): BufferGeometry {
  const n = 72; const pos: number[] = []; const across: number[] = []; const row: [number, number, number][][] = [];
  for (let i = 0; i <= n; i++) {
    const k = (i / n) * 2 - 1; const a = k * ARC; const ri = inner(k); const w = 1 - ri; const h = 0.12 * w / DEEP;
    const at = (r: number, z: number): [number, number, number] => {
      // the inner line is an arc of its own: every point of a rib keeps the rib's height
      const y = Math.sin(a); const x = Math.cos(a) - (1 - r) * (0.55 + 0.45 * Math.cos(a));
      return [x, y, z];
    };
    row.push([at(1, 0), at(1 - w * 0.34, h), at(ri, 0), at(1 - w * 0.34, -h)]);
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) {
    const a = row[i]![j]!; const b = row[i + 1]![j]!; const c = row[i + 1]![(j + 1) % 4]!; const d = row[i]![(j + 1) % 4]!;
    pos.push(...a, ...b, ...c, ...a, ...c, ...d);
    // 0 at the edge that leads, 1 at the inner line
    const e = [0, 0.34, 1, 0.34][j]!; const f1 = [0.34, 1, 0.34, 0][j]!; const u0 = i / n; const u1 = (i + 1) / n;
    across.push(u0, e, u1, e, u1, f1, u0, e, u1, f1, u0, f1);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(across), 2));
  return g;
}

/** The thin line along its leading edge. */
export function crescentEdge(): BufferGeometry {
  return new TubeGeometry(new CatmullRomCurve3(Array.from({ length: 33 }, (_, i) => { const a = ((i / 32) * 2 - 1) * ARC; return new Vector3(Math.cos(a), Math.sin(a), 0); })), 64, 0.011, 5, false);
}

/**
 * The flying cut, in its own frame: the leading edge is an arc of radius 1 bent towards +x, its horns at +y and −y. A blade of black
 * glass with a real thickness, a white-hot line along the edge, and a train of black fire streaming back from it.
 */
export class Crescent {
  readonly blade: Mesh; readonly edge: BufferGeometry; readonly train: Mesh; readonly sheen: Mesh;
  readonly level = f('ewaGetMoonbladeLevel'); readonly time = f('ewaGetMoonbladeTime'); readonly long = f('ewaGetMoonbladeLong', 1);

  constructor() {
    this.blade = piece('getsuga-blade', crescentBlade(), this.bladeMaterial(), 0);
    this.edge = crescentEdge();
    this.train = piece('getsuga-train', Crescent.trainGeometry(), this.trainMaterial(), 9);
    const g = new PlaneGeometry(3.2, 3.2);
    this.sheen = piece('getsuga-sheen', g, this.sheenMaterial(), 8);
  }

  /** (along the arc, 0 at the blade … 1 at the tips of the fire, which of the three sheets) in `uv` and `lane`. */
  private static trainGeometry(): BufferGeometry {
    const n = 56; const m = 22; const pos: number[] = []; const uvs: number[] = []; const idx: number[] = [];
    for (const lane of [-1, 0, 1]) {
      const base = pos.length / 3;
      for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) {
        const k = (i / n) * 2 - 1; const a = k * ARC; const t = j / m; const w = 1 - inner(k);
        const y = Math.sin(a) * (1 - 0.16 * t * t); const x0 = Math.cos(a) - w * 0.3;
        // longest behind the belly, shorter at the horns
        pos.push(x0 - t * (0.35 + 1.75 * Math.pow(Math.cos((k * Math.PI) / 2), 0.6)), y, lane * (0.05 + 0.34 * t));
        uvs.push(i / n, t);
        if (i < n && j < m) { const b = base + i * (m + 1) + j; idx.push(b, b + 1, b + m + 1, b + m + 1, b + 1, b + m + 2); }
      }
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    g.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2));
    g.setIndex(idx);
    return g;
  }

  /** Black glass: white-hot along the edge that leads, red light bleeding in from it, and slow red veins in the black. */
  private bladeMaterial(): MeshBasicNodeMaterial {
    const mat = overlay('getsuga-blade', false);
    const u = uv();
    mat.colorNode = Fn(() => {
      const flow = mx_noise_float(vec3(u.x.mul(7), u.y.mul(2.6).sub(this.time.mul(2.2)), 1)).mul(0.65).add(mx_noise_float(vec3(u.x.mul(21), u.y.mul(6).sub(this.time.mul(4)), 5)).mul(0.35));
      const hot = exp(u.y.mul(-34)); const bleed = exp(u.y.mul(-7.5)).mul(flow.mul(0.5).add(0.9));
      const vein = smoothstep(0.045, 0, abs(flow)).mul(smoothstep(1, 0.25, u.y)).mul(0.5);
      // the inner line tears into the train behind it
      const torn = smoothstep(0, 0.05, float(0.93).add(flow.mul(0.22)).sub(u.y));
      const back = smoothstep(0.78, 0.95, u.y).mul(0.5);
      const col = rgb(C.black).add(rgb(C.crimson).mul(bleed.add(vein).add(back))).add(vec3(3.2, 2.7, 2.2).mul(hot));
      return vec4(col, torn.mul(smoothstep(0, 0.25, this.level)));
    })();
    mat.depthWrite = true;
    return mat;
  }

  private trainMaterial(): MeshBasicNodeMaterial {
    const mat = overlay('getsuga-train', false);
    const p = N3(positionGeometry); const u = uv();
    const wave = mx_noise_float(vec3(u.x.mul(5), u.y.mul(1.6).sub(this.time.mul(5)), p.z.mul(7)));
    mat.positionNode = vec3(p.x.mul(mix(float(1), this.long, u.y)), p.y.add(wave.mul(0.13).mul(u.y)), p.z.add(wave.mul(0.16).mul(u.y)));
    const vZ = varying(p.z);
    mat.colorNode = Fn(() => {
      const n = mx_noise_float(vec3(u.x.mul(17), u.y.mul(1.8).sub(this.time.mul(6.5)), vZ.mul(9))).mul(0.55)
        .add(mx_noise_float(vec3(u.x.mul(43), u.y.mul(3.4).sub(this.time.mul(10)), vZ.mul(17))).mul(0.3))
        .add(mx_noise_float(vec3(u.x.mul(90), u.y.mul(7).sub(this.time.mul(14)), vZ.mul(17))).mul(0.15));
      const horn = smoothstep(0, 0.12, u.x).mul(smoothstep(1, 0.88, u.x));
      const deep = n.mul(0.9).add(float(0.82).sub(u.y.mul(1.45))).sub(float(1).sub(horn).mul(0.7)).sub(float(1).sub(this.level).mul(1.6));
      const rim = smoothstep(0.24, 0, deep); const white = smoothstep(0.05, 0.005, deep);
      const col = rgb(C.black).add(rgb(C.crimson).mul(rim.mul(rim))).add(rgb(C.ember).mul(white.mul(0.8)));
      return vec4(col, smoothstep(0, 0.035, deep).mul(0.96));
    })();
    return mat;
  }

  /** The red light it throws on the air round it. */
  private sheenMaterial(): MeshBasicNodeMaterial {
    const mat = overlay('getsuga-sheen', true);
    mat.colorNode = Fn(() => {
      const q = uv().sub(0.5).mul(3.2);
      const r = length(q); const a = atan(q.y, q.x);
      const arc = exp(abs(r.sub(1)).mul(-7)).mul(smoothstep(1.65, 0.9, abs(a)));
      const s = arc.mul(0.55).mul(this.level).mul(mx_noise_float(vec3(a.mul(4), r.mul(3).sub(this.time.mul(5)), this.time)).mul(0.25).add(0.85));
      return vec4(rgb(C.crimson), s.clamp(0, 1));
    })();
    return mat;
  }

  dispose(): void {
    this.edge.dispose();
    for (const m of [this.blade, this.train, this.sheen]) { m.geometry.dispose(); (m.material as MeshBasicNodeMaterial).dispose(); }
  }
}

// ---- the ink ---------------------------------------------------------------------------------------------------------------

/**
 * A card over the whole lens. `cut`: the picture goes black, one white line runs across it, and the black falls apart along that
 * line. `rays`: the strokes of an impact frame, black or white (`ink`), pointing at `focus`.
 */
export class Ink {
  readonly mesh: Mesh;
  /** 0..1 the black; 0..1 how far the line has run; how far (picture heights) the halves have parted */
  readonly black = f('ewaGetInkBlack'); readonly line = f('ewaGetInkLine'); readonly part = f('ewaGetInkPart');
  readonly rays = f('ewaGetInkRays'); readonly ink = f('ewaGetInkTone'); readonly seed = f('ewaGetInkSeed');
  /** the strokes' middle, in picture heights from the middle of the picture; the picture's width in heights */
  readonly fx = f('ewaGetInkX'); readonly fy = f('ewaGetInkY'); readonly aspect = f('ewaGetInkAspect', 1.78);

  constructor() {
    const mat = overlay('getsuga-ink', false);
    mat.depthTest = false;
    mat.colorNode = Fn(() => {
      const q = vec2(uv().x.sub(0.5).mul(this.aspect), uv().y.sub(0.5));
      // the line of the blow: from the upper right to the lower left
      const dx = float(0.843); const dy = float(0.537);
      const along = q.x.mul(dx).add(q.y.mul(dy)); const over = q.x.mul(dy.negate()).add(q.y.mul(dx));
      const ran = smoothstep(this.line.mul(2.4).sub(1.22), this.line.mul(2.4).sub(1.3), along.negate()).mul(step(0.001, this.line));
      const taper = float(1).sub(pow(abs(along).mul(0.9).clamp(0, 1), 3));
      const edge = abs(over).sub(this.part);
      const stroke = smoothstep(taper.mul(0.0085), taper.mul(0.0025), abs(edge)).mul(ran);
      const bleed = exp(abs(edge).mul(-38)).mul(ran).mul(0.75);
      const dark = this.black.mul(smoothstep(-0.002, 0.002, edge));
      const cutC = vec3(0.001, 0.001, 0.008).add(rgb(C.crimson).mul(bleed)).add(vec3(3.2, 3, 2.8).mul(stroke));
      const cutA = max(dark, max(stroke, bleed.mul(step(0.001, this.black.add(this.part)))));
      // the strokes
      const p = q.sub(vec2(this.fx, this.fy)); const r = length(p); const a = acos(p.y.div(r.max(1e-4)).clamp(-1, 1)).mul(step(0, p.x).mul(2).sub(1)).div(TAU);
      const cell = floor(a.mul(92)); const rnd = fract(sin(cell.mul(12.9898).add(this.seed.mul(78.233))).mul(43758.5453));
      const w = abs(fract(a.mul(92)).sub(0.5)); const from = rnd.mul(0.5).add(0.24);
      const ray = smoothstep(0, 0.35, r.sub(from)).mul(0.5).sub(w).mul(14).clamp(0, 1).mul(step(0.42, fract(rnd.mul(7.13)))).mul(this.rays);
      const col = mix(cutC, vec3(this.ink.mul(2.4)), ray);
      return vec4(col, max(cutA, ray).clamp(0, 1));
    })();
    this.mesh = piece('getsuga-ink', new PlaneGeometry(1, 1), mat, 40);
  }
}

// ---- the rings of dust -----------------------------------------------------------------------------------------------------

/** A wall of dust and wind running out over the ground from the blow. Flat on y 0, radius 1. */
export class ShockRing {
  readonly mesh: Mesh; readonly level = f('ewaGetRingLevel'); readonly time = f('ewaGetRingTime');
  constructor() {
    const mat = overlay('getsuga-ring', false);
    const g = new CylinderGeometry(1.06, 0.97, 1, 64, 4, true); g.translate(0, 0.5, 0);
    const p = N3(positionGeometry); const vY = varying(p.y); const vP = varying(N3(positionWorld));
    mat.colorNode = Fn(() => {
      const n = mx_noise_float(vec3(vP.x.mul(1.6), vP.y.mul(1.3).sub(this.time.mul(2)), vP.z.mul(1.6))).mul(0.5).add(0.5);
      const a = smoothstep(1, 0.1, vY).mul(n).mul(this.level);
      return vec4(mix(vec3(0.02, 0.012, 0.014), vec3(0.75, 0.05, 0.02), pow(float(1).sub(vY), 3).mul(n)), a.clamp(0, 1));
    })();
    this.mesh = piece('getsuga-ring', g, mat, 7);
  }
}
