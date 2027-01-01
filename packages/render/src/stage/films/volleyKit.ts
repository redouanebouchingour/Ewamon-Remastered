/**
 * The set pieces of the Vendetta Volley film (films/volley.ts): a ruined square at night under black rain, the city burning behind it,
 * searchlights in the smoke, the eye of a targeting scope, muzzle fire, explosions that turn from white to soot, and the skull that stands
 * in the last of them. Everything follows one warped clock, so the rain, the rounds and the smoke slow down together.
 */
import { BackSide, BoxGeometry, BufferAttribute, BufferGeometry, ConeGeometry, IcosahedronGeometry, LatheGeometry, PlaneGeometry, SphereGeometry, Vector2 } from 'three/webgpu';
import type { Matrix4, Mesh, Node } from 'three/webgpu';
import {
  Fn, abs, atan, attribute, cameraPosition, cos, cross, dot, exp, float, floor, fract, length, max, min, mix, mx_noise_float, normalWorld, normalize, positionGeometry, positionLocal,
  positionWorld, pow, sin, smoothstep, step, userData, uv, varying, vec2, vec3, vec4,
} from 'three/tsl';
import { N, N3, f, overlay, piece, v3 } from '../cinemaKit.js';
import { rng } from '../signatureKit.js';
import { dish, merged, onFloor, placed, skyAlpha } from './sunbreakerKit.js';

type F = Node<'float'>;
type V2 = Node<'vec2'>;
type V3 = Node<'vec3'>;
type V4 = Node<'vec4'>;
const TAU = Math.PI * 2;
const hash = (x: F): F => N(fract(sin(x.mul(12.9898)).mul(43758.5453)));

// ---- the burning city ------------------------------------------------------------------------------------------------------

/** A sphere seen from inside: smoke lit from below, two rows of broken houses against the fires, tracer fire climbing out of the streets. */
export class WarSky {
  readonly mesh: Mesh; readonly level = f('ewaWarLevel'); readonly time = f('ewaWarTime');
  /** the light of what explodes: where (unit), how bright; the blow's own frame: all of the sky one fire */
  readonly at = v3('ewaWarAt'); readonly boom = f('ewaWarBoom'); readonly flash = f('ewaWarFlash');

  constructor() {
    const mat = overlay('volley-sky', false); mat.side = BackSide;
    const vP = varying(positionLocal);
    mat.colorNode = Fn(() => {
      const d = normalize(vP).toVar(); const h = d.y; const a = atan(d.z, d.x); const c = vec3(cos(a), 0, sin(a));
      const near = dot(d, N3(this.at)).mul(0.5).add(0.5);
      // smoke: rolling banks, soot above, sodium orange where the fires are
      const q = vec3(c.x.mul(1.9), h.mul(3.1).sub(this.time.mul(0.05)), c.z.mul(1.9).add(this.time.mul(0.06)));
      const n = mx_noise_float(q).mul(0.55).add(mx_noise_float(q.mul(2.6).add(vec3(0, this.time.mul(-0.07), 0))).mul(0.3)).add(mx_noise_float(q.mul(6.1)).mul(0.15));
      const bank = smoothstep(-0.25, 0.55, n); const fires = mx_noise_float(c.mul(1.6).add(vec3(5, 0, 0))).mul(0.5).add(0.6).clamp(0, 1); const glowH = exp(h.max(0).mul(-4.6));
      const flick = sin(this.time.mul(7).add(a.mul(3))).mul(0.06).add(0.94);
      const soot = mix(vec3(0.016, 0.024, 0.036), vec3(0.055, 0.07, 0.088), bank);
      const fire = vec3(1.15, 0.33, 0.05).mul(glowH.mul(fires).mul(flick).mul(bank.mul(0.9).add(0.25)));
      const blast = vec3(1.9, 0.75, 0.16).mul(pow(near, 5).mul(this.boom).mul(bank.mul(0.8).add(0.35)));
      const out = soot.add(fire).add(blast).toVar();
      // tracer fire far off: dashes climbing along a few slanted lines
      for (let i = 0; i < 5; i++) {
        const x = sin(a.sub(i * 1.27 + 0.4)); const front = step(0, cos(a.sub(i * 1.27 + 0.4))); const lean = (i % 2 === 0 ? 1 : -1) * (0.35 + 0.12 * i);
        const off = x.sub(h.mul(lean)).add(h.mul(h).mul(0.25 * lean)); const dash = smoothstep(0.36, 0.5, fract(h.mul(11 + i).sub(this.time.mul(2.6 + 0.5 * i)))); const gate = smoothstep(0.1, 0.3, sin(this.time.mul(2.1 + i * 0.3).add(i * 2)));
        out.addAssign(vec3(2.6, 0.95, 0.22).mul(smoothstep(0.0042, 0.0012, abs(off)).mul(dash).mul(gate).mul(front).mul(smoothstep(0.62, 0.3, h)).mul(smoothstep(0.05, 0.12, h))));
      }
      // the houses: a far row in the haze, a near one black, their tops bitten off
      const row = (cells: number, seed: number, low: number, tall: number): readonly [F, F, F] => {
        const x = a.div(TAU).add(0.5).mul(cells); const id = floor(x); const fx = fract(x); const r = hash(N(id.add(seed))); const top = r.mul(tall).add(low).add(mx_noise_float(vec3(x.mul(4.2), seed, 0)).mul(0.03)).sub(smoothstep(0.35, 0.5, abs(fx.sub(0.5))).mul(hash(N(id.add(seed + 7)))).mul(0.06));
        const inside = smoothstep(-0.001, 0.003, top.sub(h)); const wx = fract(fx.mul(5)); const wy = fract(h.mul(44)); const wid = floor(fx.mul(5)).add(floor(h.mul(44)).mul(13)).add(id.mul(57));
        const win = step(0.28, wx).mul(step(wx, 0.72)).mul(step(0.22, wy)).mul(step(wy, 0.76)); return [N(inside), N(win), N(hash(N(wid.add(seed))))];
      };
      const far = row(44, 3, 0.1, 0.17); const close = row(23, 11, 0.05, 0.19);
      const burning = (w: readonly [F, F, F], k: number): F => N(w[1].mul(step(k, w[2])).mul(sin(this.time.mul(9).add(w[2].mul(90))).mul(0.25).add(0.75)));
      out.assign(mix(out, vec3(0.05, 0.034, 0.032).add(vec3(0.5, 0.15, 0.025).mul(glowH.mul(fires).mul(0.5))).add(vec3(1.5, 0.5, 0.08).mul(burning(far, 0.86))).add(blast.mul(0.18)), far[0]));
      out.assign(mix(out, vec3(0.007, 0.008, 0.011).add(vec3(1.9, 0.62, 0.09).mul(burning(close, 0.93))).add(blast.mul(0.05)), close[0]));
      // the print: one fire from rim to rim, its smoke standing out of the blow
      const s = mx_noise_float(d.mul(3.2).add(vec3(0, 0, 2))).mul(0.6).add(mx_noise_float(d.mul(9)).mul(0.4)); const hot = smoothstep(0.62, 1, near.add(s.mul(0.16)));
      out.assign(mix(out, mix(vec3(1.7, 0.2, 0.006), vec3(5.5, 2.3, 0.35), hot), this.flash));
      return vec4(out, skyAlpha(N(this.level)));
    })();
    this.mesh = piece('volley-sky', new SphereGeometry(1, 48, 28), mat, -6);
  }
}

/** The square: wet stone broken by shells, pools that hold the light of the fires, rings where the rain falls in. Attacker at x 0, foe at x `foe`. */
export class Street {
  readonly mesh: Mesh; static readonly HALF = 8.2;
  readonly level = f('ewaStreetLevel'); readonly time = f('ewaStreetTime'); readonly foe = f('ewaStreetFoe', 5); readonly flash = f('ewaStreetFlash');
  /** the muzzles' light (at x 0) and what burns at the foe; how far that has torn the ground (m) */
  readonly gun = f('ewaStreetGun'); readonly fire = f('ewaStreetFire'); readonly burst = f('ewaStreetBurst');

  constructor() {
    const mat = onFloor(overlay('volley-street', false, false)); const vP = varying(positionLocal); const vW = varying(N3(positionWorld));
    mat.colorNode = Fn(() => {
      const x = vP.x.mul(Street.HALF).add(Street.HALF * 0.3); const z = vP.z.mul(Street.HALF); const p = vec2(x, z);
      const row = floor(z.div(0.42)); const g = vec2(x.div(0.62).add(fract(row.mul(0.5))), z.div(0.42)); const cell = fract(g); const r0 = hash(N(floor(g.x).add(row.mul(57))));
      const rough = mx_noise_float(vec3(p.mul(2.1), 1)).mul(0.6).add(mx_noise_float(vec3(p.mul(7), 2)).mul(0.4)); const gap = min(min(cell.x, float(1).sub(cell.x)).mul(0.62), min(cell.y, float(1).sub(cell.y)).mul(0.42)); const joint = smoothstep(0.035, 0.01, gap);
      const pool = smoothstep(0.04, 0.2, rough.add(mx_noise_float(vec3(p.mul(0.7), 6)).mul(0.5)));
      const stone = vec3(0.055, 0.058, 0.066).mul(r0.mul(0.6).add(0.55)).mul(rough.mul(0.5).add(1)).mul(float(1).sub(joint.mul(0.75)));
      // rain in the pools: rings that open and go
      const rg = p.mul(1.9); const rid = floor(rg); const rr = hash(N(rid.x.add(rid.y.mul(31)))); const age = fract(this.time.mul(1.7).add(rr)); const rc = fract(rg).sub(vec2(rr.mul(0.5).add(0.25), hash(N(rr.add(3))).mul(0.5).add(0.25)));
      const ring = smoothstep(0.035, 0, abs(length(rc).sub(age.mul(0.42)))).mul(float(1).sub(age));
      // what the wet throws back: the fires of the horizon, smeared towards the lens
      const v = normalize(cameraPosition.sub(vW)); const graze = pow(float(1).sub(v.y.clamp(0, 1)), 3);
      const smear = mx_noise_float(vec3(dot(vec2(vW.x, vW.z), vec2(v.z, v.x.negate())).mul(1.5), 1, 0)).mul(0.5).add(0.5).add(ring.mul(0.5)).add(rough.mul(0.1));
      const sheen = vec3(0.85, 0.24, 0.04).mul(smear.mul(smear)).mul(graze).mul(pool.mul(0.9).add(0.16));
      const dF = length(p.sub(vec2(this.foe, 0))); const dG = length(p.sub(vec2(0.9, 0)));
      const light = vec3(2.3, 0.95, 0.24).mul(exp(dG.mul(-0.75)).mul(this.gun).add(exp(dF.mul(-0.5)).mul(this.fire))).mul(stone.x.mul(7).add(pool.mul(0.12)));
      // the crater: torn stone, embers in the cracks
      const aF = atan(z, x.sub(this.foe)); const j = mx_noise_float(vec3(p.mul(1.9), 3)).mul(0.6); const spoke = abs(fract(aF.div(TAU).mul(10).add(j)).sub(0.5)); const in2 = smoothstep(this.burst, this.burst.mul(0.4), dF).mul(step(0.01, this.burst));
      const crack = smoothstep(dF.mul(0.03).add(0.08), 0, spoke.mul(dF.add(0.2))).mul(in2); const black = smoothstep(this.burst.mul(0.8), this.burst.mul(0.2), dF.add(rough)).mul(step(0.01, this.burst)).mul(0.8);
      const col = stone.mul(float(1).sub(pool.mul(0.55))).add(sheen).add(vec3(0.3, 0.33, 0.38).mul(ring.mul(pool).mul(0.35))).add(light).mul(float(1).sub(black.mul(float(1).sub(this.fire.mul(0.4)).clamp(0, 1)))).add(vec3(2.4, 0.5, 0.04).mul(crack.mul(this.fire.mul(0.7).add(0.25))));
      const edge = smoothstep(1, 0.94, length(vec2(vP.x, vP.z)));
      return vec4(mix(col, vec3(2.6, 0.62, 0.05).mul(stone.x.mul(9).add(0.25)).add(vec3(4, 2, 0.5).mul(exp(dF.mul(-0.8)))), this.flash), edge.mul(skyAlpha(N(this.level))));
    })();
    this.mesh = piece('volley-street', dish(), mat, -4);
  }
}

// ---- the ruins -------------------------------------------------------------------------------------------------------------

/** What is left of the houses round the square: fronts with empty windows, a fallen column, beams, rubble. Its own frame: x along the line to the foe, z away from the lens, y up (m), its middle the ring's. */
export class Ruins {
  readonly mesh: Mesh; readonly level = f('ewaRuinLevel'); readonly gun = f('ewaRuinGun'); readonly fire = f('ewaRuinFire'); readonly foe = v3('ewaRuinFoe'); readonly me = v3('ewaRuinMe'); readonly flash = f('ewaRuinFlash');
  constructor() {
    const mat = overlay('volley-ruins', false); mat.depthWrite = true; const vN = varying(N3(normalWorld)); const vW = varying(N3(positionWorld));
    mat.colorNode = Fn(() => {
      const n = normalize(vN); const v = normalize(cameraPosition.sub(vW)); const rough = mx_noise_float(vW.mul(2.7)).mul(0.5).add(mx_noise_float(vW.mul(9)).mul(0.3)).add(0.6);
      const lamp = (at: V3, k: F): F => { const t = at.sub(vW); const l = length(t); return N(max(dot(n, normalize(t)), 0).mul(float(7).div(l.mul(l).add(3))).mul(k)); };
      const rim = pow(float(1).sub(abs(dot(n, v)).clamp(0, 1)), 3); const back = max(dot(n, normalize(vec3(v.x.negate(), 0.35, v.z.negate()))), 0);
      const col = vec3(0.022, 0.026, 0.034).mul(rough).add(vec3(0.03, 0.036, 0.046).mul(max(n.y, 0))).add(vec3(0.9, 0.24, 0.035).mul(back.mul(0.3).add(rim.mul(0.16)))).add(vec3(1.3, 0.55, 0.15).mul(rough).mul(lamp(N3(this.me), N(this.gun)).mul(0.55).add(lamp(N3(this.foe), N(this.fire)).mul(0.9))));
      return vec4(mix(col, vec3(0.05, 0.006, 0.002).add(vec3(1.4, 0.3, 0.02).mul(rim.mul(0.35))), this.flash), skyAlpha(N(this.level)));
    })();
    this.mesh = piece('volley-ruins', Ruins.geometry(), mat, -3);
  }
  private static geometry(): BufferGeometry {
    const r = rng(0xca57); const parts: [BufferGeometry, Matrix4][] = [];
    const box = (x: number, y: number, z: number, w: number, h: number, d: number, yaw = 0, rz = 0, rx = 0): void => { parts.push([new BoxGeometry(w, h, d), placed(x, y, z, rx, yaw, rz)]); };
    // a front: piers and sills in a grid, whole at the foot and broken away towards a ragged top
    const front = (cx: number, cz: number, yaw: number, cols: number, floors: number, seed: number): void => {
      const q = rng(seed); const cw = 0.92; const fh = 1.25; const cs = Math.cos(yaw); const sn = Math.sin(yaw); const tall = Array.from({ length: cols + 1 }, (_, i) => Math.max(0.5, floors * (0.45 + 0.55 * q()) * (1 - 0.35 * Math.abs(i / cols - 0.4))));
      for (let i = 0; i <= cols; i++) { const u = (i - cols / 2) * cw; const h = tall[i]! * fh; box(cx + u * cs, h / 2, cz - u * sn, 0.3, h, 0.34, yaw, (q() - 0.5) * 0.02); if (q() < 0.5) box(cx + u * cs, h + 0.08, cz - u * sn, 0.2, 0.34, 0.24, yaw + q(), q() * 0.5); }
      for (let i = 0; i < cols; i++) for (let j = 0; j <= floors; j++) { const h = Math.min(tall[i]!, tall[i + 1]!); if (j > h - 0.1 + q() * 0.3) continue; const u = (i + 0.5 - cols / 2) * cw; const part = j + 1 > h ? 0.45 + 0.4 * q() : 1; box(cx + (u - (1 - part) * 0.4) * cs, j * fh + 0.16, cz - (u - (1 - part) * 0.4) * sn, cw * part, j === 0 ? 0.62 : 0.34, 0.3, yaw); }
    };
    front(-3.4, 7.0, 0.16, 5, 4, 5); front(1.9, 7.5, -0.05, 4, 3, 17); front(6.2, 5.6, -0.72, 4, 4, 29); front(-7.2, 3.9, 1.0, 4, 3, 41); front(8.1, 1.0, -1.45, 3, 3, 53); front(-8.0, -0.6, 1.62, 3, 4, 67);
    // a column on its side, two standing, and beams
    for (let i = 0; i < 3; i++) parts.push([new ConeGeometry(0.36, 9, 9, 1, true), placed(-0.9 + i * 0.95, 0.3, 6.0 + i * 0.12, 0, 0.2, Math.PI / 2, 1, 0.1, 1)]);
    box(-5.3, 0.9, 5.4, 0.16, 3.4, 0.16, 0.4, 0.75); box(3.9, 0.75, 6.3, 0.14, 3.0, 0.14, -0.3, -0.85, 0.2); box(6.9, 0.8, 3.4, 0.14, 2.8, 0.14, 0.9, 0.9);
    for (let i = 0; i < 74; i++) { const a = -0.25 + r() * (Math.PI + 0.5); const d = 5.0 + r() * 2.6; const s = 0.1 + r() * r() * 0.55; box(Math.cos(a) * d, s * 0.25, Math.sin(a) * d, s * (0.8 + r()), s * 0.8, s * (0.7 + r()), r() * 6, r() * 0.9, r() * 0.9); }
    return merged(parts);
  }
}

// ---- rain, light, smoke ------------------------------------------------------------------------------------------------------

/** Black rain in a box round the ring: streaks, or drops that hang in the air when the clock stands still (`still`). `lit` is how much of the guns' light is in them. */
export class Rain {
  static readonly COUNT = 1300;
  readonly mesh: Mesh; readonly level = f('ewaRainLevel'); readonly time = f('ewaRainTime'); readonly still = f('ewaRainStill'); readonly lit = f('ewaRainLit'); readonly middle = v3('ewaRainMid');
  constructor() {
    const n = Rain.COUNT; const pos = new Float32Array(n * 12); const sd = new Float32Array(n * 16); const idx: number[] = []; const r = rng(0x4a11);
    for (let i = 0; i < n; i++) { const s = [r(), r(), r(), r()]; for (let k = 0; k < 4; k++) { pos.set([k % 2 === 0 ? -1 : 1, k < 2 ? 0 : 1, 0], (i * 4 + k) * 3); sd.set(s, (i * 4 + k) * 4); } idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3); }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('seed', new BufferAttribute(sd, 4)); g.setIndex(idx);
    const mat = overlay('volley-rain', true); const p = N3(positionGeometry); const s = attribute('seed', 'vec4') as unknown as V4;
    const H = 8; const y = fract(s.y.sub(this.time.mul(s.w.mul(0.5).add(1.25)))).mul(H); const at = N3(this.middle).add(vec3(s.x.sub(0.5).mul(15).add(y.mul(0.09)), y, s.z.sub(0.5).mul(15)));
    const to = normalize(cameraPosition.sub(at)); const down = normalize(vec3(0.09, 1, 0)); const across = normalize(cross(down, to)); const long = mix(float(0.42), float(0.03), this.still).mul(s.w.mul(0.6).add(0.7)); const wide = mix(float(0.0052), float(0.014), this.still);
    mat.positionNode = at.add(across.mul(p.x).mul(wide)).add(down.mul(p.y).mul(long));
    const vq = varying(vec2(p.x, p.y)); const vd = varying(length(cameraPosition.sub(at))); const vs = varying(s.w);
    mat.colorNode = Fn(() => {
      const drop = smoothstep(1, 0.2, length(vec2(vq.x, vq.y.sub(0.5).mul(2)))); const streak = smoothstep(1, 0.1, abs(vq.x)).mul(smoothstep(0, 0.3, vq.y)).mul(smoothstep(1, 0.7, vq.y));
      const a = mix(streak.mul(0.55), drop.mul(0.9), this.still).mul(smoothstep(0.25, 0.7, vd)).mul(smoothstep(11, 5, vd)).mul(vs.mul(0.5).add(0.5)).mul(this.level);
      return vec4(mix(vec3(0.6, 0.72, 0.88), vec3(1.9, 1.05, 0.45), this.lit.clamp(0, 1)), a.mul(this.lit.mul(0.8).add(1)).clamp(0, 1));
    })();
    this.mesh = piece('volley-rain', g, mat, 12);
  }
}

/** A searchlight: a cone of lit smoke from its lamp at the origin along +z; radius 1, length 1. One material for all of them. */
export class Searchlights {
  readonly material = overlay('volley-searchlight', true); readonly geometry: BufferGeometry; readonly level = f('ewaLampLevel'); readonly time = f('ewaLampTime');
  constructor() {
    const g = new ConeGeometry(1, 1, 36, 1, true); g.rotateX(-Math.PI / 2); g.translate(0, 0, 0.5); this.geometry = g;
    const vP = varying(N3(positionGeometry)); const vW = varying(N3(positionWorld)); const vN = varying(N3(normalWorld));
    this.material.colorNode = Fn(() => {
      const face = abs(dot(normalize(vN), normalize(cameraPosition.sub(vW)))).clamp(0, 1); const smoke = mx_noise_float(vW.mul(0.9).add(vec3(this.time.mul(0.25), this.time.mul(-0.12), 0))).mul(0.6).add(mx_noise_float(vW.mul(2.6)).mul(0.3)).mul(0.5).add(0.55);
      const s = pow(face, 1.8).mul(smoke.mul(smoke).mul(1.5)).mul(smoothstep(1, 0.25, vP.z)).mul(smoothstep(0, 0.05, vP.z)).mul(this.level); return vec4(vec3(0.62, 0.74, 0.88), s.clamp(0, 1));
    })();
  }
  mesh(name: string): Mesh { return piece(name, this.geometry, this.material, 9); }
  dispose(): void { this.material.dispose(); this.geometry.dispose(); }
}

/** Per-mesh values of an explosion: 0 … 1 through its life, and a number that sets it apart. */
export interface BoomData { boomAge: number; boomSeed: number }
export function boom(m: Mesh, age: number): void { (m.userData as unknown as BoomData).boomAge = age; m.visible = age > 0 && age < 1; }

/** Explosions: a ball that is white for an instant, boils orange and goes out as soot. Radius about 1. */
export class Booms {
  readonly material = overlay('volley-boom', false); readonly geometry = new IcosahedronGeometry(1, 9); readonly time = f('ewaBoomTime');
  constructor() {
    const age = userData('boomAge', 'float') as unknown as F; const sd = userData('boomSeed', 'float') as unknown as F; const p = N3(positionGeometry);
    const q = p.mul(1.5).add(vec3(sd, sd.mul(1.7).sub(age.mul(1.1)), sd.mul(0.6))); const n0 = abs(mx_noise_float(q)).mul(0.62).add(abs(mx_noise_float(q.mul(2.3))).mul(0.3)).add(abs(mx_noise_float(q.mul(5))).mul(0.13));
    this.material.positionNode = p.mul(float(0.62).add(n0.mul(1.15))).add(vec3(0, age.mul(age).mul(0.35), 0));
    const vQ = varying(q); const vH = varying(n0); const vA = varying(age); const vW = varying(N3(positionWorld)); const vP = varying(p);
    this.material.colorNode = Fn(() => {
      const fine = mx_noise_float(vQ.mul(4.2)).mul(0.5).add(mx_noise_float(vQ.mul(9)).mul(0.3)); const face = abs(dot(normalize(vP), normalize(cameraPosition.sub(vW)))).clamp(0, 1);
      // the folds are hot, the crests go out first
      const heat = float(1.12).sub(vA.mul(1.75)).sub(vH.mul(1.15)).add(fine.mul(0.28)).add(vP.y.mul(-0.16)).add(smoothstep(0.09, 0, vA).mul(0.7));
      const col = mix(mix(mix(vec3(0.012, 0.011, 0.013), vec3(0.075, 0.03, 0.02), smoothstep(-0.55, -0.05, heat)), vec3(1.5, 0.2, 0.012), smoothstep(0.0, 0.34, heat)), mix(vec3(1.9, 0.58, 0.06), vec3(2.3, 1.5, 0.6), smoothstep(0.85, 1.35, heat)), smoothstep(0.3, 0.72, heat));
      const a = smoothstep(vA.mul(1.25).sub(0.5), vA.mul(1.25).sub(0.18), face.add(fine.mul(0.35)).sub(vA.mul(0.22))).mul(smoothstep(0.05, 0.3, face)).mul(smoothstep(1, 0.8, vA));
      return vec4(col, a.clamp(0, 1));
    })();
  }
  mesh(name: string, seed: number, order = 6): Mesh { const m = piece(name, this.geometry, this.material, order); m.userData = { boomAge: 0, boomSeed: seed } satisfies BoomData; return m; }
  dispose(): void { this.material.dispose(); this.geometry.dispose(); }
}

/** The fire at a muzzle: a torn star on a card turned to the lens, new with every shot. */
export interface MuzzleData { muzLevel: number; muzSeed: number }
export class Muzzles {
  readonly material = overlay('volley-muzzle', true); readonly geometry = new PlaneGeometry(2, 2);
  constructor() {
    const lv = userData('muzLevel', 'float') as unknown as F; const sd = userData('muzSeed', 'float') as unknown as F;
    this.material.colorNode = Fn(() => {
      const q = uv().sub(0.5).mul(2); const r = length(q); const a = atan(q.y, q.x).add(sd.mul(2.3)); const n = mx_noise_float(vec3(cos(a).mul(2.2), sin(a).mul(2.2), sd)).mul(0.5).add(mx_noise_float(vec3(cos(a).mul(7), sin(a).mul(7), sd.add(r))).mul(0.3));
      const star = pow(abs(cos(a.mul(2.5))), 5).mul(0.55).add(0.3).add(n.mul(0.5)); const s = smoothstep(star, star.mul(0.2), r); const core = exp(r.mul(r).mul(-22)); const halo = exp(r.mul(-3.4)).mul(0.4).mul(smoothstep(1, 0.6, r));
      return vec4(mix(vec3(2.2, 0.62, 0.06), vec3(3.4, 2.7, 1.5), core.add(s.mul(s).mul(0.5)).clamp(0, 1)), s.mul(0.8).add(core).add(halo).mul(lv).clamp(0, 1));
    })();
  }
  mesh(name: string): Mesh { const m = piece(name, this.geometry, this.material, 15); m.userData = { muzLevel: 0, muzSeed: 0 } satisfies MuzzleData; return m; }
  static fire(m: Mesh, level: number, seed: number): void { const u = m.userData as unknown as MuzzleData; u.muzLevel = level; u.muzSeed = seed; m.visible = level > 0.004; }
  dispose(): void { this.material.dispose(); this.geometry.dispose(); }
}

// ---- the skull -------------------------------------------------------------------------------------------------------------

/** How far outside the emblem's bone this point lies (negative inside), x, and how deep in its sockets, y. `q` in heights of the skull, 0 its middle. */
function skull(q: V2): V2 {
  const x = abs(q.x); const y = q.y;
  const dome = length(vec2(x.mul(0.9), y.sub(0.19))).sub(0.31); const temple = length(vec2(x.sub(0.2), y.sub(0.06))).sub(0.17); const cheek = length(vec2(x.sub(0.19), y.add(0.075))).sub(0.105);
  // the upper jaw runs out into five teeth, the outer ones a beast's fangs
  const foot = abs(x.div(0.078).sub(floor(x.div(0.078).add(0.5)))); const end = float(-0.365).sub(step(0.117, x).mul(0.15)).add(foot.mul(foot).mul(mix(float(0.13), float(0.42), step(0.117, x)))); const teeth = max(x.sub(float(0.205).add(y.add(0.16).mul(0.14))), max(y.add(0.02), end.sub(y)));
  const bone = min(min(dome, temple), min(cheek, teeth));
  // sockets under a brow that comes down to the nose
  const ex = x.sub(0.158); const ey = y.sub(0.045); const eye = max(length(vec2(ex.mul(0.86), ey.mul(1.05))).sub(0.108), ey.sub(ex.mul(0.62)).sub(0.03));
  const nose = max(x.sub(y.add(0.055).mul(-0.42)), y.add(0.165).negate());
  const slot = max(abs(x.sub(floor(x.div(0.078)).mul(0.078)).sub(0.039)).sub(0.0085), y.add(0.215));
  // an old crack down the brow
  const crack = max(abs(q.x.add(0.07).sub(abs(fract(y.mul(9)).sub(0.5)).mul(0.07)).sub(y.sub(0.3).mul(0.35))).sub(y.sub(0.2).mul(0.045)), float(0.27).sub(y)); const hole = min(min(min(eye, nose), slot), crack);
  return vec2(bone, hole) as unknown as V2;
}

/** The mark of the move, on a card turned to the lens: black bone in the print of the blow (`print`), then smoke that holds its shape while fire looks out of its sockets and lets go of it (`age` 0 … 1). */
export class SkullCloud {
  readonly mesh: Mesh; readonly level = f('ewaSkullLevel'); readonly print = f('ewaSkullPrint'); readonly age = f('ewaSkullAge'); readonly time = f('ewaSkullTime');
  constructor() {
    const mat = overlay('volley-skull', false);
    mat.colorNode = Fn(() => {
      const q0 = uv().sub(0.5).mul(1.32).toVar(); const t = this.time;
      const w1 = mx_noise_float(vec3(q0.mul(2.4).add(vec2(0, t.mul(-0.7))), t.mul(0.35))); const w2 = mx_noise_float(vec3(q0.mul(2.4).add(vec2(7, t.mul(-0.7))), t.mul(0.35))); const f1 = mx_noise_float(vec3(q0.mul(6.5).add(vec2(3, t.mul(-1.3))), t.mul(0.6))); const f2 = mx_noise_float(vec3(q0.mul(6.5).add(vec2(11, t.mul(-1.3))), t.mul(0.6)));
      const k = float(1).sub(this.print); const warp = vec2(w1, w2).mul(this.age.mul(0.24).add(0.035)).add(vec2(f1, f2).mul(this.age.mul(0.07).add(0.018))).mul(k); const q = vec2(q0.x, q0.y.add(0.03)).add(warp);
      const s = skull(q as unknown as V2); const soft = mix(float(0.006), this.age.mul(0.11).add(0.03), k);
      const bone = smoothstep(soft, soft.negate(), s.x); const hole = smoothstep(soft.mul(0.7), soft.mul(-0.7), s.y).mul(bone);
      // smoke round it, lit from underneath
      const puff = mx_noise_float(vec3(q0.mul(3.1).add(vec2(1, t.mul(-0.9))), t.mul(0.4))).mul(0.5).add(mx_noise_float(vec3(q0.mul(8).add(vec2(5, t.mul(-1.6))), t)).mul(0.3)); const halo = smoothstep(0.2, -0.1, s.x.add(puff.mul(0.3))).mul(0.5).mul(k);
      const relief = f1.sub(mx_noise_float(vec3(q0.mul(6.5).add(vec2(3, t.mul(-1.3).add(0.14))), t.mul(0.6)))).mul(1.7).add(0.45).clamp(0, 1.4); const inner = smoothstep(0, -0.16, s.x); const under = smoothstep(0.5, -0.5, q0.y);
      const smoke = vec3(0.012, 0.011, 0.013).add(vec3(0.34, 0.095, 0.02).mul(relief.mul(under.mul(0.9).add(0.12)))).add(vec3(0.06, 0.062, 0.072).mul(relief.mul(inner)));
      const burn = vec3(2.8, 0.85, 0.08).mul(f2.mul(0.5).add(0.9)).add(vec3(1.3, 1.1, 0.5).mul(smoothstep(0, -0.07, s.y))); const lip = exp(abs(s.y).mul(-26)).mul(bone).mul(0.75).add(exp(abs(s.x).mul(-20)).mul(0.35));
      const live = mix(smoke, burn, hole).add(vec3(1.9, 0.42, 0.03).mul(lip).mul(float(1).sub(this.age.mul(0.75)))); const col = mix(live, mix(vec3(0.012, 0.002, 0.001), vec3(6.5, 3.6, 0.9), hole), this.print);
      const a = mix(max(bone, halo).mul(smoothstep(1, 0.45, this.age.add(puff.mul(0.35)))), bone.mul(float(1).sub(hole)), this.print).mul(this.level).mul(smoothstep(0.655, 0.52, max(abs(q0.x), abs(q0.y))));
      return vec4(col, a.clamp(0, 1));
    })();
    this.mesh = piece('volley-skull', new PlaneGeometry(1, 1), mat, 5);
  }
}

// ---- the scope -------------------------------------------------------------------------------------------------------------

/** The eye behind the gun: a card over the lens, black round a round field, a burning reticle that closes on its mark (`lock` 0 … 1). */
export class Scope {
  readonly mesh: Mesh; readonly level = f('ewaScopeLevel'); readonly lock = f('ewaScopeLock'); readonly time = f('ewaScopeTime'); readonly aspect = f('ewaScopeAspect', 1.78); readonly fx = f('ewaScopeX'); readonly fy = f('ewaScopeY');
  constructor() {
    const mat = overlay('volley-scope', false); mat.depthTest = false;
    mat.colorNode = Fn(() => {
      const q = vec2(uv().x.sub(0.5).mul(this.aspect), uv().y.sub(0.5)); const r = length(q); const m = q.sub(vec2(this.fx, this.fy)); const rm = length(m); const am = atan(m.y, m.x);
      const line = (d: F, w: number): F => N(smoothstep(w, w * 0.35, abs(d)));
      const spin = this.time.mul(1.2).mul(float(1).sub(this.lock)); const size = mix(float(0.33), float(0.155), this.lock);
      const arc = line(N(rm.sub(size)), 0.0042).mul(step(0.18, abs(fract(am.add(spin).div(TAU).mul(4)).sub(0.5)))); const ring2 = line(N(rm.sub(size.mul(1.32))), 0.002).mul(step(0.5, fract(am.sub(spin.mul(1.7)).div(TAU).mul(36))));
      const cross1 = max(line(N(m.x), 0.0016).mul(step(0.045, abs(m.y))), line(N(m.y), 0.0016).mul(step(0.045, abs(m.x)))).mul(0.65); const dot1 = smoothstep(0.0065, 0.003, rm);
      const tick = line(N(abs(fract(m.x.mul(26)).sub(0.5)).sub(0.5).div(26)), 0.0014).mul(step(abs(m.y), 0.011)).mul(step(0.05, abs(m.x))).add(line(N(abs(fract(m.y.mul(26)).sub(0.5)).sub(0.5).div(26)), 0.0014).mul(step(abs(m.x), 0.011)).mul(step(0.05, abs(m.y))));
      // four corners that snap shut round the mark
      const b = mix(float(0.42), float(0.2), this.lock); const k = vec2(abs(m.x).sub(b), abs(m.y).sub(b.mul(0.82))); const corner = max(line(N(k.x), 0.0032).mul(step(k.y, 0.001)).mul(step(-0.055, k.y)), line(N(k.y), 0.0032).mul(step(k.x, 0.001)).mul(step(-0.055, k.x)));
      const rim = line(N(r.sub(0.465)), 0.004).add(line(N(r.sub(0.44)), 0.0014).mul(step(0.5, fract(atan(q.y, q.x).div(TAU).mul(90)))));
      const scan = sin(uv().y.mul(430)).mul(0.5).add(0.5).mul(0.07); const sweep = smoothstep(0.05, 0, abs(fract(uv().y.add(this.time.mul(0.9))).sub(0.5))).mul(0.06);
      const ink = arc.add(ring2.mul(0.7)).add(cross1).add(dot1).add(tick.mul(0.8)).add(corner).add(rim.mul(0.8)).clamp(0, 1); const tube = smoothstep(0.452, 0.475, r); const shade = smoothstep(0.2, 0.47, r).mul(0.55);
      const hot = mix(vec3(1.9, 0.62, 0.07), vec3(2.9, 0.16, 0.03), smoothstep(0.85, 1, this.lock)); const dark = max(tube, shade.add(scan));
      const a = max(dark, ink).add(sweep).clamp(0, 1); return vec4(mix(vec3(0.006, 0.005, 0.005).add(vec3(0.5, 0.15, 0.02).mul(sweep.add(scan.mul(0.6)))), hot, ink.mul(float(1).sub(smoothstep(0.47, 0.48, r)))), a.mul(this.level));
    })();
    this.mesh = piece('volley-scope', new PlaneGeometry(1, 1), mat, 40);
  }
}

// ---- brass and lead -----------------------------------------------------------------------------------------------------------

/** A spent case, standing on y 0, 1 tall, open at its mouth; and a round, along +z, its point at z 0, 1 long. */
export const caseGeometry = (): BufferGeometry => new LatheGeometry([[0, 0], [0.15, 0], [0.19, 0.015], [0.19, 0.06], [0.155, 0.085], [0.155, 0.12], [0.185, 0.15], [0.18, 0.7], [0.14, 0.79], [0.14, 1], [0.12, 1], [0.12, 0.8], [0.15, 0.7], [0.15, 0.2], [0, 0.2]].map(([x, y]) => new Vector2(x, y)), 22);
export const roundGeometry = (): BufferGeometry => { const g = new LatheGeometry([[0, 0], [0.045, 0.05], [0.09, 0.16], [0.13, 0.34], [0.145, 0.5], [0.145, 0.66], [0.158, 0.67], [0.158, 0.72], [0.145, 0.73], [0.145, 0.92], [0.12, 1], [0, 1]].map(([x, y]) => new Vector2(x, y)), 18); g.rotateX(-Math.PI / 2); return g; };
