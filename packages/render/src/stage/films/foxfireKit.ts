/**
 * The set pieces of Foxfire Voltage's film (films/foxfire.ts): a storm over a shrine, its wet stone floor that gives back every
 * light, a path of torii gates, rain that can stand still, nine foxfires, and lightning laid out along paths worked out when the
 * film opens: the nine streaks, the nine strikes and the tree.
 */
import { BackSide, BoxGeometry, BufferAttribute, BufferGeometry, CylinderGeometry, FrontSide, InstancedMesh, PlaneGeometry, SphereGeometry, Vector4 } from 'three/webgpu';
import type { Mesh, MeshBasicNodeMaterial, Node } from 'three/webgpu';
import {
  Fn, abs, atan, attribute, cameraPosition, cos, cross, dot, exp, float, floor, fract, length, max, mix, mx_noise_float, normalWorldGeometry, normalize, positionGeometry, positionWorld,
  pow, reflect, sin, smoothstep, sqrt, step, uniform, userData, uv, varying, vec2, vec3, vec4,
} from 'three/tsl';
import { N, N3, f, overlay, piece, v3 } from '../cinemaKit.js';
import { rng } from '../signatureKit.js';
import { crisp } from './skinKit.js';

type F = Node<'float'>;
type V3 = Node<'vec3'>;
type V4 = Node<'vec4'>;
const TAU = Math.PI * 2;
export const NINE = 9;

/** What lights this night, shared by everything in it. */
export class StormLight {
  readonly level = f('ewaFoxLevel'); readonly time = f('ewaFoxTime');
  /** each foxfire: where it burns (world) and how bright (w) */
  readonly fires = Array.from({ length: NINE }, (_, i) => uniform(new Vector4()).setName(`ewaFoxFire${i}`));
  /** sheet lightning in the clouds 0..1, where in the sky it is (level) */
  readonly sheet = f('ewaFoxSheet'); readonly sheetAt = v3('ewaFoxSheetAt');
  /** the strike: where it stands (world), how bright its light is; the eye it opens in the clouds 0..1 */
  readonly strike = v3('ewaFoxStrike'); readonly glare = f('ewaFoxGlare'); readonly eye = f('ewaFoxEye');
  /** 1: the print of the blow: the sky pale, whatever stands before it black */
  readonly ink = f('ewaFoxInk');

  /** The light of the nine at a point: the sum of what each throws there. */
  near(p: V3, reach: number): F {
    let sum = N(float(0));
    for (const q of this.fires) { const v = q as unknown as V4; const d = p.sub(v.xyz); sum = N(sum.add(v.w.div(dot(d, d).mul(reach).add(1)))); }
    return sum;
  }
}

const BLUE = vec3(0.07, 0.5, 2.2); const PALE = vec3(1.1, 2.2, 3.4); const MIST = vec3(0.007, 0.014, 0.034);

// ---- the storm -----------------------------------------------------------------------------------------------------------------

/** The sky as a colour along a line of sight: heavy cloud, hanging low and dragging, lit from inside. */
const clouds = (l: StormLight, d: V3): V3 => {
  const h = d.y; const flat = normalize(vec2(d.x, d.z)); const T = l.time;
  // a ceiling of cloud seen from below
  const p = vec2(d.x, d.z).div(h.max(0).add(0.13)).toVar(); const S = N3(l.strike).sub(cameraPosition); const sp = vec2(S.x, S.z).mul(0.1);
  const q = vec3(p.mul(0.75).add(vec2(T.mul(0.11), T.mul(0.04))), T.mul(0.05)); const n = mx_noise_float(q).mul(0.56).add(mx_noise_float(q.mul(2.3).add(4)).mul(0.3)).add(mx_noise_float(q.mul(5.6).add(9)).mul(0.14)).toVar();
  const thick = smoothstep(-0.45, 0.55, n); const ridge = smoothstep(0.13, 0, abs(n.add(0.04)));
  const base = mix(vec3(0.05, 0.085, 0.19), vec3(0.006, 0.01, 0.028), thick).mul(smoothstep(-0.06, 0.14, h).mul(0.75).add(0.25)).add(vec3(0.016, 0.035, 0.085).mul(exp(abs(h.sub(0.03)).mul(-11))));
  // lightning inside it: a patch that lights up from behind, its edges first
  const to = dot(flat, normalize(vec2(l.sheetAt.x, l.sheetAt.z))).mul(0.5).add(0.5); const patch = pow(to, 6).mul(smoothstep(-0.02, 0.2, h)).mul(l.sheet);
  const inner = vec3(0.24, 0.5, 1.25).mul(float(1).sub(thick).mul(1.2).add(ridge.mul(0.6)).add(0.1)).mul(patch.mul(1.6));
  // over the strike the cloud is drawn round into an eye
  const e = p.sub(sp); const er = length(e); const sw = atan(e.y, e.x).add(er.mul(1.6)).sub(T.mul(0.8)); const arm = pow(sin(sw.mul(3).add(n.mul(3))).mul(0.5).add(0.5), 2);
  const ring = exp(pow(er.sub(0.42).mul(3.2), 2).negate()); const wheel = ring.mul(arm.mul(0.9).add(0.25)).add(exp(er.mul(er).mul(-9)).mul(1.6)).mul(l.eye).mul(smoothstep(0.1, 0.5, h));
  const lit = vec3(0.16, 0.45, 1.3).mul(l.glare).mul(exp(er.mul(-0.75)).mul(0.9).add(0.1)).mul(float(1.1).sub(thick.mul(0.8))).mul(smoothstep(-0.05, 0.2, h));
  // a black line of cedars along the horizon
  const a = atan(flat.y, flat.x); const tree = abs(fract(a.mul(17).add(mx_noise_float(vec3(cos(a).mul(9), sin(a).mul(9), 2)).mul(1.4))).sub(0.5)); const top = mx_noise_float(vec3(cos(a).mul(4), sin(a).mul(4), 7)).mul(0.03).add(0.085).sub(tree.mul(0.085));
  const wood = smoothstep(0.006, -0.006, h.sub(top));
  const col = base.add(inner).add(vec3(0.2, 0.6, 1.7).mul(wheel)).add(lit);
  const pale = mix(mix(vec3(0.16, 0.46, 0.98), vec3(0.008, 0.06, 0.32), smoothstep(-0.1, 1.9, er.mul(0.62).add(n.mul(1.5)))), vec3(0.98, 1.05, 1.08), max(smoothstep(0.6, 0.1, er.add(n.mul(0.35))), exp(h.max(0).mul(-7.5)).mul(0.92)));
  return N3(mix(mix(col, pale, l.ink), mix(MIST, vec3(0.0015, 0.003, 0.008), smoothstep(-0.05, 0.01, h)).add(vec3(0.01, 0.03, 0.08).mul(l.glare).mul(float(1).sub(l.ink))), wood));
};

export class Storm {
  readonly mesh: Mesh;
  constructor(l: StormLight) {
    const mat = overlay('foxfire-storm', false); mat.side = BackSide; mat.depthWrite = true;
    mat.colorNode = Fn(() => vec4(clouds(l, N3(normalize(positionWorld.sub(cameraPosition)).toVar())), float(1).sub(pow(float(1).sub(l.level.clamp(0, 1)), 5))))();
    this.mesh = piece('foxfire-storm', new SphereGeometry(1, 48, 28), mat, -5);
  }
}

// ---- the stone -----------------------------------------------------------------------------------------------------------------

/** Wet black flagstones: the nine fires, the strike and the sky stand in them upside down, broken by rings where drops fall. */
export class WetStone {
  readonly mesh: Mesh; readonly mid = v3('ewaFoxMid');
  /** how hard it rains on it 0..1; 0..1 the fern burnt round the strike, and how hot it is; the ring of the strike (m) and how high it stands */
  readonly rain = f('ewaFoxStoneRain'); readonly fern = f('ewaFoxFern'); readonly fernHeat = f('ewaFoxFernHeat'); readonly waveR = f('ewaFoxWaveR'); readonly wave = f('ewaFoxWave');
  static readonly HALF = 8.2;
  constructor(l: StormLight) {
    const mat = overlay('foxfire-stone', false); mat.polygonOffset = true; mat.polygonOffsetFactor = -4; mat.polygonOffsetUnits = -4; mat.side = FrontSide;
    mat.colorNode = Fn(() => {
      const w = N3(positionWorld); const T = l.time; const mid = vec2(this.mid.x, this.mid.z); const r = length(vec2(w.x, w.z).sub(mid)); const see = N3(normalize(w.sub(cameraPosition))).toVar();
      // the floor is flat to the eye, also where the mesh turns up at its edge
      const ground = vec2(cameraPosition.x, cameraPosition.z).add(vec2(see.x, see.z).mul(cameraPosition.y.sub(this.mid.y).div(see.y.negate().max(0.01)))); const at = mix(vec2(w.x, w.z), ground, step(4.9, r)).toVar(); const far = length(at.sub(mid));
      // flagstones
      const row = floor(at.y.div(1.05)); const cx = fract(at.x.div(1.5).add(row.mul(0.5))).sub(0.5).mul(1.5); const cy = fract(at.y.div(1.05)).sub(0.5).mul(1.05); const gap = float(0.75).sub(abs(cx)).min(float(0.525).sub(abs(cy))); const joint = smoothstep(0.03, 0.006, gap);
      const grain = mx_noise_float(vec3(at.mul(1.9), 2)).mul(0.6).add(mx_noise_float(vec3(at.mul(7), 5)).mul(0.4)); const puddle = smoothstep(-0.15, 0.25, mx_noise_float(vec3(at.mul(0.55), 8)).add(grain.mul(0.15)));
      // rings where the rain falls
      const rings = (k: number, sp: number, o: number): V3 => {
        const c = at.mul(k).add(o); const id = floor(c); const h1 = fract(sin(dot(id, vec2(127.1, 311.7))).mul(43758.5)); const beat = T.mul(sp).add(h1.mul(9)); const age = fract(beat); const h2 = fract(h1.mul(17.3).add(floor(beat).mul(0.37)));
        const v = fract(c).sub(0.5).sub(vec2(h2.sub(0.5), fract(h2.mul(7.7)).sub(0.5)).mul(0.5)); const d = length(v); const lip = exp(pow(d.sub(age.mul(0.42)).mul(30), 2).negate()).mul(pow(float(1).sub(age), 2)); return N3(vec3(normalize(v.add(1e-4)).mul(lip), lip));
      };
      const drip = rings(2.4, 1.9, 0).add(rings(3.7, 2.4, 5.3)).add(rings(1.5, 1.3, 11.7)).mul(this.rain).mul(exp(far.mul(-0.16))).toVar();
      const sd = at.sub(vec2(l.strike.x, l.strike.z)); const sr = length(sd); const swell = exp(pow(sr.sub(this.waveR).mul(2.4), 2).negate()).mul(this.wave).toVar();
      const tilt = vec2(mx_noise_float(vec3(at.mul(1.4), T.mul(0.5))), mx_noise_float(vec3(at.mul(1.4), T.mul(0.5).add(9)))).mul(mix(float(0.055), float(0.016), puddle)).add(drip.xy.mul(0.16)).add(normalize(sd.add(1e-4)).mul(swell).mul(0.35)).add(joint.mul(0.1));
      const back = N3(reflect(see, normalize(vec3(tilt.x, 1, tilt.y)))).toVar(); const from = vec3(at.x, this.mid.y, at.y);
      // every fire drawn out into a long streak towards the eye
      let sum = N3(vec3(0));
      for (const fire of l.fires) {
        const v = fire as unknown as V4; const to = v.xyz.sub(from); const along = dot(to, back).max(0.05); const off = to.sub(back.mul(along)); const size = float(0.05).add(along.mul(0.028));
        const e = length(vec3(off.x, off.y.mul(0.36), off.z)).div(size); sum = N3(sum.add(mix(BLUE, PALE, exp(e.mul(-1.5))).mul(exp(e.mul(-0.62)).mul(v.w))));
      }
      // the strike as a standing line
      const ls = N3(l.strike).sub(from); const fb = normalize(vec2(back.x, back.z)); const side = abs(ls.x.mul(fb.y).sub(ls.z.mul(fb.x))); const pole = exp(side.mul(-3.2)).mul(0.75).add(exp(side.mul(-17)).mul(1.6)).mul(step(0, dot(vec2(ls.x, ls.z), fb))).mul(l.glare);
      const fres = pow(float(1).sub(see.y.negate().clamp(0, 1)), 3).mul(0.85).add(0.15); const sky = vec3(0.03, 0.055, 0.13).add(vec3(0.1, 0.22, 0.56).mul(l.sheet));
      const wet = mix(float(0.55), float(1), puddle).mul(float(1).sub(joint.mul(0.5)));
      const pool = l.near(N3(from), 1.3); const lamp = vec3(0.03, 0.14, 0.5).mul(pool.mul(0.55)).add(vec3(0.08, 0.26, 0.8).mul(l.glare).mul(exp(sr.mul(-0.5))));
      const stone = vec3(0.016, 0.019, 0.03).mul(grain.mul(0.5).add(1)).add(lamp.mul(grain.mul(0.5).add(0.75)).mul(float(1).sub(joint.mul(0.6))));
      // the fern the lightning burns into the stone
      const fa = atan(sd.y, sd.x); const j = mx_noise_float(vec3(sd.mul(2.2), 1)).mul(0.9).add(mx_noise_float(vec3(sd.mul(6.3), 4)).mul(0.35)).add(mx_noise_float(vec3(sd.mul(15), 6)).mul(0.14)); const spoke = abs(fract(fa.div(TAU).mul(9).add(j.mul(0.75))).sub(0.5)); const twig = abs(fract(fa.div(TAU).mul(25).add(j.mul(1.4))).sub(0.5));
      const reach = this.fern.mul(3.6); const fern = smoothstep(sr.mul(0.012).add(0.03), 0, spoke.mul(sr.add(0.1))).add(smoothstep(0.045, 0, twig.mul(sr.add(0.1))).mul(smoothstep(0.35, 0.9, sr)).mul(0.65)).mul(smoothstep(reach, reach.mul(0.7), sr)).mul(step(0.01, this.fern));
      const col = stone.add(sum.mul(wet.mul(fres.mul(0.6).add(0.4)))).add(sky.mul(fres).mul(wet)).add(vec3(0.38, 0.85, 1.7).mul(pole.mul(wet))).add(vec3(0.35, 0.95, 2.2).mul(drip.z.mul(pool.mul(0.5).add(l.sheet.mul(0.7)).add(0.14)))).add(vec3(0.5, 1.2, 2.6).mul(fern.mul(this.fernHeat).mul(1.3))).add(vec3(0.3, 0.8, 1.8).mul(swell.mul(0.6)));
      const print = mix(vec3(0.006, 0.03, 0.14), vec3(0.85, 1.05, 1.14), wet.mul(fres.mul(0.5).add(pole.mul(0.22))).add(fern).add(swell).sub(grain.mul(0.18)).clamp(0, 1));
      // mist swallows it far off
      const fog = exp(far.sub(4).max(0).mul(-0.16)); const mist = MIST.add(vec3(0.02, 0.06, 0.16).mul(l.glare.add(l.sheet)));
      const floorC = mix(mix(mist, col, fog), mix(vec3(0.002, 0.008, 0.04), print, pow(fog, 2)), l.ink);
      return vec4(mix(floorC, clouds(l, see), smoothstep(-0.008, 0.002, see.y)), l.level.mul(smoothstep(WetStone.HALF, WetStone.HALF * 0.99, r)).mul(0.985));
    })();
    const g = new PlaneGeometry(2, 2, 48, 48); g.rotateX(-Math.PI / 2); const at = g.getAttribute('position');
    for (let i = 0; i < at.count; i++) { const r = Math.hypot(at.getX(i), at.getZ(i)); at.setY(i, Math.max(0, r - 0.6) * 0.9 + Math.max(0, Math.min(1, r) - 0.935) * 26); }
    this.mesh = piece('foxfire-stone', g, mat, -4);
  }
}

// ---- the gates -----------------------------------------------------------------------------------------------------------------

/** Torii, 1 m high in their own frame (the opening looks along z): two leaning pillars, a tie, a lintel and a roof that turns up at its ends. */
export class Gates {
  /** the path behind the fox, and the one gate behind the foe: a shot through the one does not want the other before the lens */
  readonly path: InstancedMesh; readonly one: InstancedMesh; private readonly geometry = new BufferGeometry(); private readonly material: MeshBasicNodeMaterial;
  constructor(l: StormLight, count: number) {
    const pos: number[] = []; const nrm: number[] = []; const kind: number[] = [];
    const put = (g: BufferGeometry, k: number, bend = 0): void => { const s = g.toNonIndexed(); const p = s.getAttribute('position'); const n = s.getAttribute('normal'); for (let i = 0; i < p.count; i++) { const x = p.getX(i); pos.push(x, p.getY(i) + bend * x * x, p.getZ(i)); nrm.push(n.getX(i), n.getY(i), n.getZ(i)); kind.push(k); } g.dispose(); s.dispose(); };
    for (const s of [-1, 1]) {
      put(new CylinderGeometry(0.038, 0.046, 0.9, 14, 1).rotateZ(s * 0.045).translate(s * 0.4, 0.45, 0), 0);
      put(new CylinderGeometry(0.058, 0.062, 0.1, 14, 1).translate(s * 0.421, 0.05, 0), 1);
    }
    put(new BoxGeometry(0.98, 0.055, 0.042).translate(0, 0.7, 0), 0); put(new BoxGeometry(0.07, 0.12, 0.05).translate(0, 0.79, 0), 1);
    put(new BoxGeometry(1.14, 0.06, 0.075, 12, 1, 1).translate(0, 0.875, 0), 0, 0.09); put(new BoxGeometry(1.3, 0.045, 0.125, 14, 1, 1).translate(0, 0.925, 0), 1, 0.11);
    const g = this.geometry; g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(nrm), 3)); g.setAttribute('kind', new BufferAttribute(new Float32Array(kind), 1));
    const mat = overlay('foxfire-gates', false); mat.depthWrite = true; mat.side = FrontSide; const vK = varying(N(attribute('kind', 'float'))); const vN = varying(N3(normalWorldGeometry));
    mat.colorNode = Fn(() => {
      const w = N3(positionWorld); const n = normalize(vN); const see = normalize(cameraPosition.sub(w)); const grain = mx_noise_float(vec3(w.x.mul(5), w.y.mul(1.4), w.z.mul(5))).mul(0.35).add(0.9);
      const paint = mix(vec3(0.62, 0.05, 0.014), vec3(0.02, 0.018, 0.024), vK).mul(grain); let sum = N(float(0));
      for (const q of l.fires) { const v = q as unknown as V4; const d = v.xyz.sub(w); const dd = dot(d, d); sum = N(sum.add(v.w.mul(dot(n, d.div(sqrt(dd).max(0.01))).mul(0.5).add(0.5)).div(dd.mul(0.55).add(1)))); }
      const s = N3(l.strike).add(vec3(0, 3, 0)).sub(w); const key = dot(n, normalize(s)).max(0).mul(l.glare).mul(exp(length(s).mul(-0.13))); const top = n.y.mul(0.5).add(0.5); const rim = pow(float(1).sub(abs(dot(n, see)).clamp(0, 1)), 3);
      const col = paint.mul(vec3(0.05, 0.075, 0.16).mul(top.add(0.35)).add(vec3(0.35, 0.72, 1.35).mul(sum.mul(0.62))).add(vec3(1.8, 2.7, 4.3).mul(key)).add(vec3(0.4, 0.64, 1.28).mul(l.sheet.mul(top))))
        .add(vec3(0.08, 0.2, 0.55).mul(rim.mul(sum.mul(0.35).add(l.sheet.mul(0.55)).add(l.glare.mul(0.6)).add(0.06))));
      return vec4(mix(mix(MIST, col, exp(length(w.sub(cameraPosition)).mul(-0.045))), vec3(0.001, 0.004, 0.02).add(vec3(0.1, 0.3, 0.7).mul(rim.mul(rim))), l.ink), l.level);
    })();
    this.material = mat; const like = piece('foxfire-gates', g, mat, -2);
    const made = (name: string, n: number): InstancedMesh => { const m = new InstancedMesh(g, mat, n); m.name = `${like.name}-${name}`; m.layers.mask = like.layers.mask; m.frustumCulled = false; m.renderOrder = -2; m.visible = false; return m; };
    this.path = made('path', count); this.one = made('one', 1);
  }
  dispose(): void { this.geometry.dispose(); this.material.dispose(); this.path.dispose(); this.one.dispose(); }
}

// ---- the rain ------------------------------------------------------------------------------------------------------------------

/** Rain all round the lens: streaks while it falls, drops that hang in the air when time stands still, each with the light caught in it. */
export class Rain {
  static readonly COUNT = 2600;
  readonly mesh: Mesh; readonly level = f('ewaFoxRainLevel'); readonly fall = f('ewaFoxRainFall');
  /** 0 falling … 1 hanging */
  readonly still = f('ewaFoxRainStill');
  constructor(l: StormLight) {
    const n = Rain.COUNT; const pos = new Float32Array(n * 12); const sd = new Float32Array(n * 16); const idx: number[] = []; const r = rng(0x7a19);
    for (let i = 0; i < n; i++) { const s = [r(), r(), r(), r()]; for (let c = 0; c < 4; c++) { pos.set([c % 2 === 0 ? -1 : 1, c < 2 ? -1 : 1, 0], (i * 4 + c) * 3); sd.set(s, (i * 4 + c) * 4); } const b = i * 4; idx.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('seed', new BufferAttribute(sd, 4)); g.setIndex(idx);
    const mat = crisp(overlay('foxfire-rain', true)); const p = N3(positionGeometry); const s = attribute('seed', 'vec4') as unknown as V4; const C = N3(cameraPosition); const B = float(9);
    // a box of rain that goes with the lens, every drop keeping its own place in the world
    const home = vec3(s.x, s.y, s.z).mul(B).sub(vec3(this.fall.mul(0.05), this.fall.mul(s.w.mul(0.35).add(0.85)), 0)); const at = fract(home.sub(C).div(B)).sub(0.5).mul(B).add(C).add(vec3(0, 0.6, 0));
    const to = at.sub(C); const down = normalize(vec3(0.05, 1, 0)); const look = normalize(to); const acr = normalize(cross(down, look)); const upS = normalize(cross(look, acr));
    const drop = s.w.mul(s.w).mul(0.012).add(0.0065); const len = mix(float(0.2).add(s.w.mul(0.16)), drop, this.still); const wide = mix(float(0.0045), drop, this.still);
    mat.positionNode = at.add(acr.mul(p.x).mul(wide)).add(normalize(mix(down, upS, this.still)).mul(p.y).mul(len));
    const vq = varying(vec2(p.x, p.y)); const vl = varying(l.near(N3(at), 0.9)); const vd = varying(length(to)); const vy = varying(at.y.sub(l.strike.y)); const vg = varying(exp(length(vec2(at.x.sub(l.strike.x), at.z.sub(l.strike.z))).mul(-0.35)).mul(l.glare));
    mat.colorNode = Fn(() => {
      const streak = exp(vq.x.mul(vq.x).mul(-3)).mul(smoothstep(1, 0.2, abs(vq.y))); const r0 = length(vq); const z = sqrt(max(float(1).sub(r0.mul(r0)), 0));
      // a drop is a lens: a dark heart, a bright rim under it, a glint above
      const rim = smoothstep(1, 0.86, r0).mul(pow(r0, 3)).mul(vq.y.mul(-0.5).add(0.75)); const glint = exp(length(vq.sub(vec2(-0.32, 0.42))).mul(-9)).mul(2.2); const bead = rim.add(glint).add(z.mul(0.06));
      const s0 = mix(streak.mul(0.34), bead, this.still); const light = vl.mul(0.85).add(vg.mul(1.6)).add(l.sheet.mul(0.45)).add(0.13); const near = smoothstep(0.25, 0.7, vd).mul(smoothstep(4.6, 3, vd));
      return vec4(mix(vec3(0.3, 0.7, 1.5), vec3(0.9, 1.7, 2.6), glint.clamp(0, 1)).mul(light), s0.mul(near).mul(this.level).mul(smoothstep(0, 0.05, vy)).clamp(0, 1));
    })();
    this.mesh = piece('foxfire-rain', g, mat, 14);
  }
}

// ---- the nine ------------------------------------------------------------------------------------------------------------------

/** Per-mesh values of a foxfire (`userData`): how much of it burns, what sets it apart, how hard it is blown along the picture's x. */
export interface WispData { foxLevel: number; foxSeed: number; foxLean: number }

/** Foxfire: a cold flame with a white seed in it and a soft light round it, on a card that stands towards the lens. */
export class Wisps {
  readonly time = f('ewaFoxWispTime'); private readonly material = crisp(overlay('foxfire-wisp', true)); private readonly geometry = new PlaneGeometry(2, 2);
  constructor() {
    const lv = N(userData('foxLevel', 'float')); const sd = N(userData('foxSeed', 'float')); const ln = N(userData('foxLean', 'float'));
    this.material.colorNode = Fn(() => {
      const q = uv().sub(0.5).mul(2); const T = this.time; const y = q.y.add(0.16).toVar(); const up = y.max(0); const n = mx_noise_float(vec3(q.x.mul(3.4), y.mul(2.3).sub(T.mul(2.9)).add(sd.mul(7)), sd.mul(5))).mul(0.6).add(mx_noise_float(vec3(q.x.mul(8), y.mul(5).sub(T.mul(5)).add(sd.mul(3)), sd)).mul(0.4)).toVar();
      const x = q.x.add(n.mul(up).mul(0.55)).sub(ln.mul(up)).toVar();
      // a drop below, a tongue above that frays and lets go of its tip
      const half = mix(sqrt(max(float(0.05).sub(y.mul(y)), 0)), float(0.224).mul(pow(float(1).sub(up.div(0.95)).clamp(0, 1), 1.25)), step(0, y)); const deep = half.sub(abs(x)).add(n.mul(0.07).mul(up.mul(2).clamp(0, 1))).toVar();
      const body = smoothstep(0, 0.05, deep); const edge = smoothstep(0.1, 0.015, deep).mul(body); const heart = exp(length(vec2(q.x, q.y.add(0.12).mul(0.8))).mul(-9.5)); const halo = pow(float(1).sub(length(q)).clamp(0, 1), 3);
      const col = BLUE.mul(body.mul(0.55).add(edge.mul(0.8))).add(PALE.mul(heart.mul(1.3).add(smoothstep(0.09, 0.17, deep).mul(0.5)))).add(vec3(0.03, 0.2, 0.75).mul(halo.mul(0.8)));
      return vec4(col, lv.clamp(0, 1));
    })();
  }
  mesh(i: number): Mesh { const m = piece(`foxfire-wisp${i}`, this.geometry, this.material, 12); m.userData = { foxLevel: 0, foxSeed: i * 1.37, foxLean: 0 } satisfies WispData; return m; }
  dispose(): void { this.material.dispose(); this.geometry.dispose(); }
}

// ---- lightning -----------------------------------------------------------------------------------------------------------------

/** Per-mesh values of a web of lightning (`userData`): its light, how far it has run along its paths (0..1+), how long it is behind its head, how white. */
export interface WebData { webLevel: number; webHead: number; webTail: number; webHeat: number }

/** Lightning along paths: ribbons turned to the lens, laid down when the film opens (world), and then only lit. */
export class Webs {
  readonly time = f('ewaFoxWebTime'); private readonly material: MeshBasicNodeMaterial; private readonly meshes: Mesh[] = [];
  constructor() {
    const mat = crisp(overlay('foxfire-web', true)); const lv = N(userData('webLevel', 'float')); const hd = N(userData('webHead', 'float')); const tl = N(userData('webTail', 'float')); const ht = N(userData('webHeat', 'float'));
    const p = N3(positionGeometry); const t = N3(attribute('toward', 'vec3')); const a = attribute('lane', 'vec4') as unknown as V4;   // (side, along, half width, seed)
    const grow = 3.6; const to = cameraPosition.sub(p); mat.positionNode = p.add(normalize(cross(normalize(t), normalize(to))).mul(a.x).mul(a.z).mul(grow).mul(length(to).div(3.4).clamp(0.16, 1.25)));
    const vs = varying(a.x); const vu = varying(a.y); const vr = varying(a.w);
    mat.colorNode = Fn(() => {
      const on = smoothstep(hd, hd.sub(0.03), vu).mul(smoothstep(hd.sub(tl.mul(1.5)), hd.sub(tl.mul(0.4)), vu)); const beat = fract(sin(floor(this.time.mul(24)).add(vr.mul(31)).mul(12.9898)).mul(43758.5)).mul(0.5).add(0.6);
      const x = abs(vs).mul(grow); const core = smoothstep(1, 0.5, x); const glow = exp(x.mul(-1.15)).mul(smoothstep(3.6, 2, x)); const tip = exp(abs(vu.sub(hd)).mul(-26)).mul(1.4); const k = ht.clamp(0, 1);
      const col = mix(mix(vec3(0.16, 0.12, 0.9), vec3(0.14, 0.75, 2.4), k), vec3(1.8, 2.7, 3.6), k.mul(0.8)).mul(core.add(tip.mul(core))).add(mix(vec3(0.05, 0.05, 0.5), vec3(0.06, 0.38, 1.7), k).mul(glow.mul(0.85)));
      return vec4(col, on.mul(lv).mul(beat).clamp(0, 1));
    })();
    this.material = mat;
  }
  /** A web with room for `strands` paths of `points` points. */
  mesh(name: string, strands: number, points: number): Mesh {
    const n = strands * points * 2; const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('toward', new BufferAttribute(new Float32Array(n * 3).fill(1), 3)); g.setAttribute('lane', new BufferAttribute(new Float32Array(n * 4), 4));
    const idx: number[] = []; for (let s = 0; s < strands; s++) for (let i = 0; i < points - 1; i++) { const b = (s * points + i) * 2; idx.push(b, b + 1, b + 2, b + 2, b + 1, b + 3); } g.setIndex(idx);
    const m = piece(`foxfire-${name}`, g, this.material, 11); m.userData = { webLevel: 0, webHead: 0, webTail: 1, webHeat: 1 } satisfies WebData; this.meshes.push(m); return m;
  }
  /** Lays path `s` of `m` through `pts` (x, y, z, along 0..1, half width, ...). */
  static lay(m: Mesh, s: number, points: number, pts: Float32Array, seed: number): void {
    const g = m.geometry; const P = g.getAttribute('position') as BufferAttribute; const T = g.getAttribute('toward') as BufferAttribute; const L = g.getAttribute('lane') as BufferAttribute;
    for (let i = 0; i < points; i++) {
      const o = i * 5; const a = Math.max(0, i - 1) * 5; const b = Math.min(points - 1, i + 1) * 5; const k = (s * points + i) * 2;
      const tx = pts[b]! - pts[a]!; const ty = pts[b + 1]! - pts[a + 1]!; const tz = pts[b + 2]! - pts[a + 2]!; const l = Math.hypot(tx, ty, tz) || 1;
      for (let c = 0; c < 2; c++) { P.setXYZ(k + c, pts[o]!, pts[o + 1]!, pts[o + 2]!); T.setXYZ(k + c, tx / l + 1e-5, ty / l + 1e-5, tz / l); L.setXYZW(k + c, c === 0 ? -1 : 1, pts[o + 3]!, pts[o + 4]!, seed); }
    }
  }
  static done(m: Mesh): void { for (const n of ['position', 'toward', 'lane']) m.geometry.getAttribute(n).needsUpdate = true; }
  dispose(): void { this.material.dispose(); for (const m of this.meshes) m.geometry.dispose(); }
}
export function light(m: Mesh, level: number, head: number, tail: number, heat: number): void { const d = m.userData as unknown as WebData; d.webLevel = level; d.webHead = head; d.webTail = tail; d.webHeat = heat; m.visible = level > 0.003; }

// ---- the card over the lens ------------------------------------------------------------------------------------------------------

/** The dark of the picture's edges, and its white. */
export class Blink {
  readonly mesh: Mesh; readonly white = f('ewaFoxWhite'); readonly dark = f('ewaFoxDark');
  constructor() {
    const mat = crisp(overlay('foxfire-blink', false)); mat.depthTest = false;
    mat.colorNode = Fn(() => { const r = length(uv().sub(0.5).mul(vec2(1.5, 1))); const a = max(this.white, this.dark.mul(smoothstep(0.3, 0.85, r))); return vec4(vec3(1.5, 2.1, 2.9).mul(this.white.div(a.max(1e-3)).clamp(0, 1)), a.clamp(0, 1)); })();
    this.mesh = piece('foxfire-blink', new PlaneGeometry(1, 1), mat, 40);
  }
}
