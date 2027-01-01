/**
 * The set pieces of the Chainbreaker film (films/chains.ts): a bottomless dark with one shaft of light in it, chains of gold out of every
 * side of that dark, a floor of cracked slabs, a ward of pale hexagons. The chains are one instanced mesh whose links are laid by
 * the film (hung between two points, then torn apart); how hot a link glows travels in an attribute.
 */
import { BackSide, BufferAttribute, BufferGeometry, CatmullRomCurve3, ConeGeometry, CylinderGeometry, DoubleSide, DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, PlaneGeometry, SphereGeometry, TubeGeometry, Vector3 } from 'three/webgpu';
import type { Mesh, MeshBasicNodeMaterial, Node } from 'three/webgpu';
import {
  Fn, If, abs, acos, atan, attribute, cameraPosition, cos, cross, dot, exp, float, floor, fract, length, max, min, mix, mx_noise_float, normalize, positionGeometry, positionLocal, positionWorld,
  pow, sin, smoothstep, step, uv, varying, vec2, vec3, vec4, normalWorld,
} from 'three/tsl';
import { LAYERS } from '../../descriptors.js';
import { N, N3, f, overlay, piece, v3 } from '../cinemaKit.js';
import { rng } from '../signatureKit.js';
import { dish, onFloor, skyAlpha } from './sunbreakerKit.js';

type F = Node<'float'>;
type V3 = Node<'vec3'>;
type V4 = Node<'vec4'>;
const TAU = Math.PI * 2;

// ---- the dark --------------------------------------------------------------------------------------------------------------

/** A sphere seen from inside: the walls of a shaft without a floor or a roof, barely lit, mist far down, a cold light a long way up. */
export class Abyss {
  readonly mesh: Mesh;
  readonly level = f('ewaAbyLevel'); readonly time = f('ewaAbyTime');
  /** 0..1: the red of the heart on the walls; how wide the light above stands open */
  readonly heart = f('ewaAbyHeart'); readonly open = f('ewaAbyOpen');
  /** the blow's frame: the walls go red and the light runs out of `at` (unit) */
  readonly flash = f('ewaAbyFlash'); readonly at = v3('ewaAbyAt');

  constructor() {
    const mat = overlay('chains-abyss', false);
    mat.side = BackSide;
    const vP = varying(positionLocal);
    mat.colorNode = Fn(() => {
      const d = normalize(vP).toVar(); const h = d.y; const a = atan(d.z, d.x);
      // rock walls, hewn in columns, lost in the dark below
      const c = vec3(cos(a), 0, sin(a));
      const col = abs(mx_noise_float(c.mul(4.2).add(vec3(0, h.mul(0.8), 0)))); const grain = mx_noise_float(c.mul(13).add(vec3(0, h.mul(5), 0))).mul(0.5).add(0.5);
      const ledge = smoothstep(0.42, 0.5, fract(h.mul(4.5).add(col.mul(1.4)).add(grain.mul(0.2)))).mul(0.5).add(0.5);
      const face = col.mul(1.5).add(0.12).mul(grain.mul(0.7).add(0.4)).mul(ledge);
      const up = smoothstep(-0.1, 0.95, h); const mist = mx_noise_float(vec3(cos(a).mul(1.7).add(this.time.mul(0.08)), h.mul(4).sub(this.time.mul(0.05)), sin(a).mul(1.7))).mul(0.5).add(0.5);
      const cold = vec3(0.062, 0.05, 0.058).mul(face).mul(up.mul(up).mul(1.7).add(0.03)).mul(this.open.mul(1.6).add(0.5));
      const red = vec3(0.62, 0.035, 0.008).mul(face.mul(exp(abs(h.sub(0.1)).mul(-3.2)))).mul(this.heart.mul(0.9).add(0.14));
      const low = vec3(0.3, 0.05, 0.012).mul(mist.mul(smoothstep(0.34, -0.05, h))).mul(this.heart.mul(0.5).add(0.2));
      const hole = smoothstep(float(0.985).sub(this.open.mul(0.05)), 1, h); const halo = exp(float(1).sub(h).mul(-9)).mul(this.open.mul(0.6).add(0.25));
      const out = cold.add(red).add(low).add(vec3(1.0, 0.86, 0.66).mul(hole.add(halo.mul(0.6)))).toVar();
      If(this.flash.greaterThan(0.001), () => {
        const A = N3(this.at); const R = normalize(cross(vec3(0, 1, 0), A)); const U = cross(A, R); const q = vec2(dot(d, R), dot(d, U)); const r = length(q); const s = atan(q.y, q.x);
        // the walls burst outwards: wedges of red and black, torn, out of the blow
        const n = mx_noise_float(vec3(cos(s).mul(3.4), sin(s).mul(3.4), 3)).mul(0.9).add(mx_noise_float(vec3(cos(s).mul(11), sin(s).mul(11), r.mul(1.5))).mul(0.5));
        const wedge = smoothstep(-0.02, 0.03, n.sub(r.mul(0.25)).add(0.12)); const core = exp(r.mul(-5.5));
        out.assign(mix(out, mix(vec3(0.03, 0.004, 0.003), vec3(3.4, 0.1, 0.012), wedge).add(vec3(7, 2.7, 0.6).mul(core)), this.flash));
      });
      return vec4(out, skyAlpha(N(this.level)));
    })();
    this.mesh = piece('chains-abyss', new SphereGeometry(1, 48, 32), mat, -6);
  }
}

/** The floor: great worn slabs, lit by the shaft of light and by the heart; they crack under the titan and break round the foe. Frame as the other floors: attacker at x 0, foe at x `foe`. */
export class Slabs {
  readonly mesh: Mesh; static readonly HALF = 8.2;
  readonly level = f('ewaSlabLevel'); readonly time = f('ewaSlabTime'); readonly heart = f('ewaSlabHeart'); readonly shaft = f('ewaSlabShaft'); readonly press = f('ewaSlabPress');
  readonly foe = f('ewaSlabFoe', 5); readonly burst = f('ewaSlabBurst'); readonly heat = f('ewaSlabHeat'); readonly flash = f('ewaSlabFlash'); readonly me = f('ewaSlabMe'); readonly reach = f('ewaSlabReach', 3);
  /** rings that run out of its feet with every beat of the heart (m), how bright */
  readonly pulse = f('ewaSlabPulse'); readonly beat = f('ewaSlabBeat');

  constructor() {
    const mat = onFloor(overlay('chains-slabs', false, false));
    const vP = varying(positionLocal);
    mat.colorNode = Fn(() => {
      const x = vP.x.mul(Slabs.HALF).add(Slabs.HALF * 0.3); const z = vP.z.mul(Slabs.HALF);
      const row = floor(z.div(1.15)); const gx = x.div(1.7).add(fract(row.mul(0.5))); const cell = vec2(fract(gx), fract(z.div(1.15))); const id = vec2(floor(gx), row);
      const rnd = fract(sin(dot(id, vec2(127.1, 311.7))).mul(43758.5));
      const rough = mx_noise_float(vec3(x.mul(3.1), z.mul(3.1), 1)).mul(0.5).add(mx_noise_float(vec3(x.mul(11), z.mul(11), 2)).mul(0.3)).add(0.6);
      const gap = min(min(cell.x, float(1).sub(cell.x)).mul(1.7), min(cell.y, float(1).sub(cell.y)).mul(1.15)); const joint = smoothstep(0.045, 0.012, gap.add(rough.mul(0.012)));
      const stone = rough.mul(rnd.mul(0.5).add(0.6)).mul(float(1).sub(joint.mul(0.85)));
      const mx = x.sub(this.me); const r0 = length(vec2(mx, z));
      const web = (cx: F, grow: F): F => {
        const q = vec2(x.sub(cx), z); const r = length(q); const a = atan(q.y, q.x); const j = mx_noise_float(vec3(q.mul(1.7), 1)).mul(0.6).add(mx_noise_float(vec3(q.mul(5.1), 4)).mul(0.25));
        const spoke = abs(fract(a.div(TAU).mul(9).add(j.mul(0.7))).sub(0.5)); const ring = abs(fract(r.mul(0.75).add(j.mul(0.5))).sub(0.5));
        return N(smoothstep(r.mul(0.03).add(0.07), 0, spoke.mul(r.add(0.15))).add(smoothstep(0.06, 0, ring).mul(smoothstep(0.1, 0.5, j.add(0.35))).mul(0.5)).mul(smoothstep(grow, grow.mul(0.45), r)).mul(step(0.01, grow)));
      };
      const cracks = web(N(float(0)), N(this.reach.mul(this.press))).mul(0.8).add(web(N(this.foe), N(this.burst))).clamp(0, 1);
      const light = exp(r0.mul(r0).mul(-0.11)).mul(this.shaft);
      const ember = exp(r0.mul(-0.55)).mul(this.heart); const wave = exp(abs(r0.sub(this.pulse)).mul(-3.4)).mul(this.beat);
      const col = vec3(0.02, 0.014, 0.014).add(vec3(0.5, 0.4, 0.3).mul(light.mul(stone))).add(vec3(0.95, 0.06, 0.012).mul(stone.mul(ember.add(wave.mul(0.8))))).mul(float(1).sub(cracks.mul(0.9)))
        .add(vec3(2.4, 0.3, 0.03).mul(cracks.mul(this.heat.add(this.heart.mul(0.35).mul(this.press))))).add(vec3(1.6, 0.12, 0.02).mul(joint.mul(ember.add(wave)).mul(0.8)));
      const hit = vec3(2.6, 0.13, 0.015).mul(stone.mul(0.6).add(0.5)).add(vec3(4, 2.2, 0.7).mul(exp(length(vec2(x.sub(this.foe), z)).mul(-0.9)))).mul(float(1).sub(cracks.mul(0.95)));
      const edge = smoothstep(1, 0.94, length(vec2(vP.x, vP.z)));
      return vec4(mix(col, hit, this.flash), edge.mul(skyAlpha(N(this.level))));
    })();
    this.mesh = piece('chains-slabs', dish(), mat, -4);
  }
}

// ---- the chains ------------------------------------------------------------------------------------------------------------

/** One link along +x, its eye in the xy plane: length 1, 0.62 wide, thick and slightly flattened inside like cast gold. */
function link(along: number, round: number): BufferGeometry {
  const pts: Vector3[] = []; const n = 7; const hx = 0.5 - 0.31; const r = 0.245;
  for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + (i / n) * Math.PI; pts.push(new Vector3(hx + Math.cos(a) * r, Math.sin(a) * r, 0)); }
  for (let i = 0; i <= n; i++) { const a = Math.PI / 2 + (i / n) * Math.PI; pts.push(new Vector3(-hx + Math.cos(a) * r, Math.sin(a) * r, 0)); }
  const g = new TubeGeometry(new CatmullRomCurve3(pts, true, 'centripetal'), along, 0.088, round, true); g.deleteAttribute('uv');
  return g;
}

/** All the chains: `set` lays a link, `glow` heats it (0 cold … 1 white). Gold lit by the shaft from above and by the heart from where it stands. */
export class Links {
  readonly mesh: InstancedMesh;
  readonly heat: InstancedBufferAttribute;
  /** a few links with every curve in them, for the shot of one alone */
  readonly fine: InstancedMesh; readonly fineHeat: InstancedBufferAttribute;
  static readonly FINE = 5;
  readonly heartAt = v3('ewaLinkHeart'); readonly heart = f('ewaLinkHeat'); readonly key = f('ewaLinkKey', 1); readonly time = f('ewaLinkTime');
  /** the cracked link's own mark: how far (0..1) the crack has run across the instance whose heat is above 2 */
  readonly crack = f('ewaLinkCrack');

  constructor(readonly count: number) {
    const g = link(20, 6); const gf = link(72, 16);
    this.heat = new InstancedBufferAttribute(new Float32Array(count), 1); this.heat.setUsage(DynamicDrawUsage); g.setAttribute('heat', this.heat);
    this.fineHeat = new InstancedBufferAttribute(new Float32Array(Links.FINE), 1); this.fineHeat.setUsage(DynamicDrawUsage); gf.setAttribute('heat', this.fineHeat);
    const mat = overlay('chains-links', false); mat.transparent = false; mat.depthWrite = true;
    const heat = varying(attribute('heat', 'float') as unknown as F); const vN = varying(N3(normalWorld)); const vW = varying(N3(positionWorld)); const vL = varying(N3(positionGeometry));
    mat.colorNode = Fn(() => {
      const n = normalize(vN); const v = normalize(cameraPosition.sub(vW)); const near = smoothstep(9.5, 3.5, length(vW.sub(cameraPosition)));
      const top = max(dot(n, normalize(vec3(0.25, 0.95, 0.15))), 0); const hv = normalize(v.add(normalize(vec3(0.25, 0.95, 0.15)))); const spec = pow(max(dot(n, hv), 0), 34);
      const toH = N3(this.heartAt).sub(vW); const dH = length(toH); const red = max(dot(n, normalize(toH)), 0).mul(float(3).div(dH.mul(dH).add(1.5))); const rim = pow(float(1).sub(abs(dot(n, v)).clamp(0, 1)), 3);
      const worn = mx_noise_float(vL.mul(9)).mul(0.22).add(mx_noise_float(vL.mul(27)).mul(0.12)).add(0.86);
      // gold: a dark warm body, hard light, a second highlight from below like a polished thing
      const low = pow(max(dot(n, normalize(v.add(vec3(-0.5, -0.8, 0.3)))), 0), 12);
      const body = vec3(0.3, 0.135, 0.02).mul(top.mul(1.5).add(0.1)).mul(worn).add(vec3(1.9, 1.15, 0.36).mul(spec.mul(worn))).add(vec3(0.5, 0.2, 0.03).mul(low.mul(0.5))).add(vec3(0.55, 0.3, 0.07).mul(rim.mul(0.5)));
      const lit = body.mul(this.key).mul(near.mul(0.85).add(0.15)).add(vec3(1.5, 0.1, 0.015).mul(red.mul(this.heart).mul(worn)));
      const hot = heat.clamp(0, 1); const glow = mix(vec3(1.3, 0.07, 0.008), vec3(3, 1.35, 0.25), hot.mul(hot)).mul(hot).mul(rim.mul(0.6).add(0.75));
      // the crack: a jagged line across one leg of the chosen link, white in its depth
      const jag = mx_noise_float(vec3(vL.y.mul(16), vL.z.mul(16), 1)).mul(0.055).add(mx_noise_float(vec3(vL.y.mul(43), vL.z.mul(43), 4)).mul(0.022)); const own = step(2, heat); const q = abs(vL.x.add(0.04).sub(jag));
      const run = vL.y.mul(1.3).add(vL.z.mul(2.6)); const reach = this.crack.mul(1.5).sub(0.72); const along = smoothstep(reach.add(0.02), reach.sub(0.03), run).mul(own).mul(step(0.001, this.crack));
      const fork = abs(vL.x.add(0.02).add(vL.z.mul(0.9)).sub(jag.mul(1.6))); const line = smoothstep(0.014, 0.004, q).add(smoothstep(0.007, 0.002, fork).mul(0.8)).clamp(0, 1).mul(along); const spill = exp(q.mul(-15)).mul(along);
      const split = vec3(6, 4.2, 1.8).mul(line).add(vec3(2.6, 0.42, 0.03).mul(spill.mul(0.9)));
      return vec4(lit.add(mix(glow, vec3(0.5, 0.05, 0.006).mul(rim.add(0.3)), own)).add(split), 1);
    })();
    const made = (geo: BufferGeometry, n: number, name: string): InstancedMesh => {
      const m = new InstancedMesh(geo, mat, n); m.name = `ewa:cinema:${name}`; m.frustumCulled = false; m.castShadow = false; m.receiveShadow = false; m.layers.set(LAYERS.fx); m.renderOrder = 0; m.visible = false; m.instanceMatrix.setUsage(DynamicDrawUsage);
      return m;
    };
    this.mesh = made(g, count, 'chains-links'); this.fine = made(gf, Links.FINE, 'chains-fine');
  }
  dispose(): void { (this.mesh.material as MeshBasicNodeMaterial).dispose(); for (const m of [this.mesh, this.fine]) { m.geometry.dispose(); m.dispose(); } }
}

// ---- the light -------------------------------------------------------------------------------------------------------------

/** The shaft of light from far above: a cone with dust turning in it. Stands on y 0, radius 1 at the foot, height 1. */
export class Shaft {
  readonly mesh: Mesh; readonly level = f('ewaShaftLevel'); readonly time = f('ewaShaftTime');
  constructor() {
    const mat = overlay('chains-shaft', true);
    const g = new CylinderGeometry(0.34, 1, 1, 40, 1, true); g.translate(0, 0.5, 0);
    const vP = varying(N3(positionGeometry)); const vW = varying(N3(positionWorld)); const vN = varying(N3(normalWorld));
    mat.colorNode = Fn(() => {
      const face = abs(dot(normalize(vN), normalize(cameraPosition.sub(vW)))).clamp(0, 1); const a = atan(vP.z, vP.x);
      const ray = mx_noise_float(vec3(cos(a).mul(4), 1, sin(a).mul(4)).add(vec3(0, this.time.mul(0.15), 0))).mul(0.5).add(0.5); const mote = mx_noise_float(vW.mul(2.3).add(vec3(0, this.time.mul(-0.5), 0))).mul(0.5).add(0.5);
      const s = pow(face, 2.2).mul(ray.mul(0.8).add(0.3)).mul(mote.mul(0.7).add(0.45)).mul(smoothstep(0, 0.25, vP.y)).mul(this.level);
      return vec4(vec3(0.82, 0.47, 0.25), s.clamp(0, 1));
    })();
    this.mesh = piece('chains-shaft', g, mat, 8);
  }
}

// ---- the ward --------------------------------------------------------------------------------------------------------------

/** The foe's ward: a shell of pale hexagons that comes up before the blow, bends, and bursts towards whoever looks through it. Opens along +z of the mesh; radius 1. */
export class Ward {
  readonly mesh: Mesh; readonly level = f('ewaWardLevel'); readonly time = f('ewaWardTime');
  /** 0..1 how far it has spread from its middle; 0..1 the strain in its middle; seconds since it broke; which way (along z) the pieces fly */
  readonly grow = f('ewaWardGrow'); readonly strain = f('ewaWardStrain'); readonly burst = f('ewaWardBurst');

  constructor() {
    const mat = overlay('chains-ward', false);
    const p = N3(positionGeometry); const c = attribute('centre', 'vec3') as unknown as V3; const sd = attribute('seed', 'vec4') as unknown as V4; const e = attribute('inset', 'float') as unknown as F;
    const ang = acos(c.z.clamp(-1, 1)); const b = this.burst.sub(ang.mul(0.05)).max(0);
    const axis = normalize(vec3(sd.x.sub(0.5), sd.y.sub(0.5), sd.z.sub(0.5)).add(vec3(0.01, 0.02, 0.03))); const turn = b.mul(sd.x.mul(11).add(4)); const cs = cos(turn); const sn = sin(turn);
    const shown = smoothstep(ang.mul(0.8), ang.mul(0.8).add(0.2), this.grow.mul(1.5)); const v = p.mul(shown).mul(float(1).sub(smoothstep(0.55, 1.2, b)));
    const spun = v.mul(cs).add(cross(axis, v).mul(sn)).add(axis.mul(dot(axis, v)).mul(float(1).sub(cs)));
    const push = c.mul(vec3(1, 1, 1)).mul(sin(this.time.mul(70).add(sd.y.mul(TAU))).mul(this.strain.mul(0.02))).sub(vec3(0, 0, 1).mul(this.strain.mul(0.2).mul(exp(ang.mul(ang).mul(-9)))));
    const out = vec3(c.x.mul(1.5), c.y.mul(1.4).add(0.3), float(-1.5).sub(sd.w.mul(1.9))).add(vec3(sd.x.sub(0.5), sd.z.sub(0.5), 0).mul(1.2));
    mat.positionNode = c.add(spun).add(push).add(out.mul(float(1).sub(exp(b.mul(-2.2))).mul(0.9))).add(vec3(0, -0.9, 0).mul(b.mul(b)));
    const vE = varying(e); const vA = varying(ang); const vT = varying(turn); const vB = varying(b); const vD = varying(sd); const vC = varying(c);
    mat.colorNode = Fn(() => {
      const edge = smoothstep(0.02, 0.004, vE); const inner = exp(vE.mul(-26)); const scan = sin(vC.y.mul(34).sub(this.time.mul(9))).mul(0.5).add(0.5);
      const front = smoothstep(0.16, 0, abs(vA.mul(0.8).sub(this.grow.mul(1.5)))).mul(step(this.grow, 0.99)); const hot = exp(vA.mul(vA).mul(-7)).mul(this.strain);
      const glint = pow(abs(sin(vT.mul(1.3).add(vD.y.mul(TAU)))), 14).mul(smoothstep(0, 0.02, vB));
      const col = mix(vec3(0.24, 0.46, 0.66), vec3(0.95, 1.45, 1.75), edge.add(front).add(glint).clamp(0, 1)).add(vec3(2.6, 0.9, 0.25).mul(hot));
      const a = edge.mul(0.9).add(inner.mul(0.17)).add(scan.mul(0.05)).add(0.045).add(front.mul(0.5)).add(hot.mul(0.6)).add(glint.mul(0.35)).mul(this.level).mul(smoothstep(1.2, 0.5, vB));
      return vec4(col, a.clamp(0, 1));
    })();
    this.mesh = piece('chains-ward', Ward.geometry(), mat, 14);
  }

  /** A hexagon tiling laid over a cap of the sphere round +z, every tile six triangles. */
  private static geometry(): BufferGeometry {
    const r = rng(0x4e8); const s = 0.17; const pos: number[] = []; const cen: number[] = []; const sd: number[] = []; const ins: number[] = [];
    const lay = (x: number, y: number): Vector3 => { const a = Math.hypot(x, y); if (a < 1e-6) return new Vector3(0, 0, 1); return new Vector3((x / a) * Math.sin(a), (y / a) * Math.sin(a), Math.cos(a)); };
    for (let i = -7; i <= 7; i++) for (let j = -7; j <= 7; j++) {
      const cx = s * 1.5 * i; const cy = s * Math.sqrt(3) * (j + (i & 1) * 0.5); if (Math.hypot(cx, cy) > 1.12) continue;
      const c = lay(cx, cy); const q = [r(), r(), r(), r()]; const at = Array.from({ length: 6 }, (_, k) => lay(cx + s * 0.96 * Math.cos((k / 6) * TAU), cy + s * 0.96 * Math.sin((k / 6) * TAU)));
      for (let k = 0; k < 6; k++) for (const [v, d] of [[at[k]!, 0], [at[(k + 1) % 6]!, 0], [c, s * 0.83]] as const) { pos.push(v.x - c.x, v.y - c.y, v.z - c.z); cen.push(c.x, c.y, c.z); sd.push(...q); ins.push(d); }
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('centre', new BufferAttribute(new Float32Array(cen), 3)); g.setAttribute('seed', new BufferAttribute(new Float32Array(sd), 4)); g.setAttribute('inset', new BufferAttribute(new Float32Array(ins), 1));
    return g;
  }
}

/** The pressure that runs from the fist: a hollow cone of torn air along +z, its point at the knuckles; radius 1, length 1. */
export class Thrust {
  readonly mesh: Mesh; readonly level = f('ewaThrustLevel'); readonly time = f('ewaThrustTime');
  constructor() {
    const mat = overlay('chains-thrust', true); mat.side = DoubleSide;
    const g = new ConeGeometry(1, 1, 40, 10, true); g.rotateX(Math.PI / 2); g.translate(0, 0, -0.5);
    const p = N3(positionGeometry); const a = atan(p.y, p.x); const t = p.z.negate(); const tear = mx_noise_float(vec3(cos(a).mul(2.2), sin(a).mul(2.2), t.mul(2.6).sub(this.time.mul(9))));
    const wide = pow(t, 0.55).div(t.max(0.02)); mat.positionNode = vec3(p.x.mul(wide).mul(tear.mul(0.25).add(1)), p.y.mul(wide).mul(tear.mul(0.25).add(1)), p.z);
    const vA = varying(a); const vT = varying(t);
    mat.colorNode = Fn(() => {
      const n = mx_noise_float(vec3(cos(vA).mul(6), sin(vA).mul(6), vT.mul(3).sub(this.time.mul(11)))).mul(0.6).add(mx_noise_float(vec3(cos(vA).mul(17), sin(vA).mul(17), vT.mul(4).sub(this.time.mul(15)))).mul(0.4));
      const s = smoothstep(0.02, 0.5, n.add(float(0.42).sub(vT.mul(0.55)))).mul(smoothstep(1, 0.35, vT)).mul(smoothstep(0, 0.04, vT));
      return vec4(mix(vec3(1.7, 0.14, 0.02), vec3(3, 1.7, 0.6), smoothstep(0.35, 0, vT).mul(s)), s.mul(this.level).clamp(0, 1));
    })();
    this.mesh = piece('chains-thrust', g, mat, 11);
  }
}

/** Dust and smoke on cards before the lens: nothing of a shape, only what hangs in the air after the blow. */
export class Haze {
  readonly mesh: Mesh; readonly level = f('ewaHazeLevel'); readonly time = f('ewaHazeTime'); readonly aspect = f('ewaHazeAspect', 1.78); readonly fx = f('ewaHazeX'); readonly fy = f('ewaHazeY');
  /** 0..1: the edges of the picture close in (a heart that beats) */
  readonly close = f('ewaHazeClose');
  constructor() {
    const mat = overlay('chains-haze', false); mat.depthTest = false;
    mat.colorNode = Fn(() => {
      const q = vec2(uv().x.sub(0.5).mul(this.aspect), uv().y.sub(0.5)); const r = length(q.sub(vec2(this.fx, this.fy)));
      const n = mx_noise_float(vec3(q.mul(2.3), this.time.mul(0.5))).mul(0.6).add(mx_noise_float(vec3(q.mul(5.5).add(vec2(this.time.mul(-0.5), 0)), this.time.mul(0.7))).mul(0.4)).mul(0.5).add(0.5);
      const low = smoothstep(0.35, -0.6, q.y); const dust = n.mul(n).mul(low).mul(this.level); const rim = smoothstep(0.5, 1.15, length(q.mul(vec2(0.95, 1.5)))).mul(this.close);
      const a = max(dust, rim).clamp(0, 1); return vec4(mix(vec3(0.5, 0.2, 0.1).mul(exp(r.mul(-1.6)).mul(1.5).add(0.3)), vec3(0.1, 0.003, 0.002), rim.div(a.max(0.001)).clamp(0, 1)), a);
    })();
    this.mesh = piece('chains-haze', new PlaneGeometry(1, 1), mat, 41);
  }
}
