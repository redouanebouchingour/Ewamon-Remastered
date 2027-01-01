/**
 * The set pieces of Hollow Crescent (films/crescent.ts): a world of paper and ink. Everything stands on white, so nothing here adds
 * light: each piece is ink laid over the picture with ordinary blending. The white stays at 1 in linear light, under the bloom's
 * threshold, and the film opens the lens instead (`grade`): that is why the blacks on it stay black.
 *
 * Also here, for this film and its two neighbours (descent, soulchain): `Dye` (a body's own palette, borrowed and given back) and
 * `bodyHeight` (how tall a body really stands: the card's height counts the empty rim of its picture, 7.4 m for a 3.2 m Astaroth).
 */
import { BackSide, BufferAttribute, BufferGeometry, FrontSide, IcosahedronGeometry, Matrix4, PlaneGeometry, SkinnedMesh, SphereGeometry, Vector3 } from 'three/webgpu';
import type { Group, Mesh, MeshBasicNodeMaterial, Node } from 'three/webgpu';
import {
  Fn, abs, atan, attribute, cameraPosition, cos, dot, exp, float, floor, fract, length, max, min, mix, mx_noise_float, normalWorld, normalize, positionGeometry, positionLocal, positionWorld, pow, sin, smoothstep,
  step, userData, uv, varying, vec2, vec3, vec4,
} from 'three/tsl';
import type { CreatureBillboard } from '../../sprites/billboard.js';
import { FIRE_ATTRIBUTE } from '../../sprites/creatureFire.js';
import { LAYERS } from '../../descriptors.js';
import { N, N3, f, overlay, piece, v3 } from '../cinemaKit.js';

type F = Node<'float'>;
type V3 = Node<'vec3'>;

/** The film's three colours, linear. No blue in the crimson. */
export const INK = Object.freeze({ paper: [1, 0.972, 0.925] as const, black: [0.006, 0.005, 0.007] as const, crimson: [0.46, 0.004, 0.009] as const });
const rgb = (c: readonly [number, number, number]): V3 => vec3(c[0], c[1], c[2]) as unknown as V3;

// ---- what the films borrow of a body ------------------------------------------------------------------------------------------

interface Palette { satMul: number; lightMul: number; dissolve: number; typeColor: { r: number; g: number; b: number } }

/** A body's palette for the length of a film: how much colour and light its skin gives back (`rim`: the coloured light along its outline), and how far it is eaten away. */
export class Dye {
  private ud: Palette | null = null; private of: CreatureBillboard | null = null;
  private sat = 1; private light = 1; private gone = 0; private readonly rim = { r: 0, g: 0, b: 0 };

  set(bb: CreatureBillboard | null, sat: number, light: number, rim = 1, dissolve = -1): void {
    if (bb !== this.of) this.release();
    if (bb === null) return;
    if (this.ud === null) { this.of = bb; this.ud = bb.userDataRecord as unknown as Palette; this.sat = this.ud.satMul; this.light = this.ud.lightMul; this.gone = this.ud.dissolve; const c = this.ud.typeColor; this.rim.r = c.r; this.rim.g = c.g; this.rim.b = c.b; }
    this.ud.satMul = this.sat * sat; this.ud.lightMul = this.light * light;
    const c = this.ud.typeColor; c.r = this.rim.r * rim; c.g = this.rim.g * rim; c.b = this.rim.b * rim;
    if (dissolve >= 0) this.ud.dissolve = Math.max(this.gone, dissolve);
  }

  release(): void {
    if (this.ud !== null && this.of !== null && !this.of.isDisposed) { this.ud.satMul = this.sat; this.ud.lightMul = this.light; this.ud.dissolve = this.gone; const c = this.ud.typeColor; c.r = this.rim.r; c.g = this.rim.g; c.b = this.rim.b; }
    this.ud = null; this.of = null;
  }
}

const _s = new Vector3();
/** How tall a body stands (m): a 3D body is one metre before its scale. `or` without one (a card). */
export function bodyHeight(bb: CreatureBillboard | null, or: number): number {
  const m = bb?.rigPlayer?.mesh;
  if (m === undefined) return or;
  m.updateWorldMatrix(true, false);
  const y = _s.setFromMatrixColumn(m.matrixWorld, 1).length();
  return y > 0.2 && y < 6 ? y : or;
}

const _inv = new Matrix4();
/**
 * A second skin over a battler's 3D body: the same geometry on the same bones, drawn once more in a material of the film's own. The body
 * underneath is not touched. It has none while the battler is a flat card. The mesh is made when a body is first met (behind the band).
 */
export class Double {
  mesh: SkinnedMesh | null = null;
  private src: SkinnedMesh | null = null;
  constructor(private readonly root: Group, private readonly name: string, private readonly material: MeshBasicNodeMaterial, private readonly order: number, private readonly data: () => Record<string, unknown>) {}

  /** Puts it on `bb`'s body where that stands this frame; false (and hidden) without one. */
  wear(bb: CreatureBillboard | null, on: boolean): boolean {
    const src = bb?.rigPlayer?.mesh ?? null;
    if (src === null || !on) { if (this.mesh !== null) this.mesh.visible = false; return false; }
    if (src !== this.src) {
      this.mesh?.removeFromParent();
      const m = new SkinnedMesh(src.geometry, this.material); m.bind(src.skeleton, src.bindMatrix);
      m.name = `ewa:cinema:${this.name}`; m.frustumCulled = false; m.castShadow = m.receiveShadow = false; m.layers.set(LAYERS.fx); m.renderOrder = this.order; m.matrixAutoUpdate = false; m.userData = this.data();
      this.root.add(m); this.mesh = m; this.src = src;
    }
    const m = this.mesh!;
    src.updateWorldMatrix(true, false); this.root.updateWorldMatrix(true, false);
    m.matrix.multiplyMatrices(_inv.copy(this.root.matrixWorld).invert(), src.matrixWorld); m.matrixWorldNeedsUpdate = true; m.visible = true;
    return true;
  }

  release(): void { this.mesh?.removeFromParent(); this.mesh = null; this.src = null; }
}

/** How far from the ring's middle a film's sky stands at least (m): the battlers and all they throw fit in it, the zone's own lamps and trees do not. */
const ROOM = 4.5;
/** Shrinks a round sky to the smallest that holds the stage and the lens: what stands in the zone near by stays outside it. Returns its radius (m). */
export function fitSky(sky: Mesh, middle: Vector3, lens: Vector3, room = ROOM): number {
  const x = lens.x - middle.x; const z = lens.z - middle.z; const q = Math.hypot(x, z); let r = Math.max(room, (room + q + 0.45) / 2); const k = q > 0.01 ? Math.min(1, (r - room) / q) : 0;
  // a lens high up as well: it never leaves the shell
  r = Math.max(r, Math.hypot(q * (1 - k), lens.y - middle.y) + 0.5);
  sky.position.set(middle.x + x * k, middle.y, middle.z + z * k); sky.scale.setScalar(r);
  return r;
}

// ---- brushes --------------------------------------------------------------------------------------------------------------------

/**
 * One stroke of a loaded brush: `u` runs along it, `v` across (0..1). Bristles run its whole length; it is laid down up to `grow`,
 * runs dry towards its end by `dry`, and is lifted off again from its start by `lift`. Returns (how thick the ink lies, the bristle, the edge).
 */
function stroke(u: F, v: F, seed: F, grow: F, dry: F, lift: F, taper: F): Node<'vec3'> {
  const bristle = mx_noise_float(vec3(u.mul(2.1), v.mul(17), seed)).mul(0.62).add(mx_noise_float(vec3(u.mul(4.7), v.mul(51), seed.add(7))).mul(0.42)).toVar();
  const wide = mix(float(1), smoothstep(-0.012, 0.055, u).mul(float(1).sub(pow(u.clamp(0, 1), 2.4).mul(0.72))), taper);
  const off = abs(v.sub(0.5)).mul(2).add(mx_noise_float(vec3(u.mul(6.5), seed, 3)).mul(0.13)).add(bristle.mul(0.09));
  const inside = smoothstep(0, 0.05, wide.mul(0.93).sub(off));
  const wet = float(0.62).sub(smoothstep(0.22, 1, u).mul(dry).mul(1.15)).sub(smoothstep(0.55, 1, off.div(wide.max(0.05))).mul(0.2).mul(dry));
  const laid = smoothstep(0, 0.13, bristle.add(wet));
  const front = smoothstep(0, 0.025, grow.mul(1.16).sub(u).sub(0.04).add(bristle.mul(0.09))).mul(step(0.0005, grow));
  const kept = smoothstep(0, 0.14, u.sub(lift.mul(1.35)).add(bristle.mul(0.24)).add(0.14)).mul(float(1).sub(smoothstep(0.86, 1, lift)));
  return vec3(inside.mul(laid).mul(front).mul(kept), bristle, off.div(wide.max(0.05))) as unknown as Node<'vec3'>;
}

/** Per-mesh values of a stroke (`userData`). */
export interface StrokeData {
  inkColor: Vector3;
  /** 0..1 how far it is laid, how far it is lifted off again; how dry the brush runs; which stroke it is */
  inkGrow: number; inkLift: number; inkDry: number; inkSeed: number;
  /** how far it bows (share of its length); 1: it narrows to its end; 0..1 the share of black bristles in a colour */
  inkBend: number; inkTaper: number; inkMix: number;
}

export class Brushes {
  readonly material = overlay('crescent-brush', false);
  /** a strip along +x from 0 to 1, one wide */
  readonly strip = new PlaneGeometry(1, 1, 40, 1).translate(0.5, 0, 0);
  /** the crescent: its leading edge an arc of radius 1 bent towards +x, horns at +y and -y, laid from the upper horn to the lower */
  readonly arc = crescentStroke();

  constructor() {
    const col = userData('inkColor', 'vec3') as unknown as V3; const u1 = (n: string): F => userData(n, 'float') as unknown as F;
    const p = N3(positionGeometry); const q = uv();
    const bend = u1('inkBend');
    this.material.positionNode = vec3(p.x, p.y.add(sin(q.x.mul(Math.PI)).mul(bend)), p.z);
    this.material.colorNode = Fn(() => {
      const s = stroke(N(q.x), N(q.y), u1('inkSeed'), u1('inkGrow'), u1('inkDry'), u1('inkLift'), u1('inkTaper')).toVar();
      // ink pools along the edge and lies thinner between the bristles; a wet colour catches the light in one long streak
      const tone = float(0.86).add(s.y.mul(0.42)).sub(smoothstep(0.62, 0.95, s.z).mul(0.34));
      const strand = smoothstep(0.08, 0.3, mx_noise_float(vec3(q.x.mul(1.4), q.y.mul(23), u1('inkSeed').add(31)))).mul(u1('inkMix'));
      const shine = smoothstep(0.09, 0, abs(q.y.sub(0.3).add(s.y.mul(0.05)))).mul(u1('inkMix')).mul(0.34).mul(smoothstep(-0.1, 0.25, s.y));
      const c = mix(col.mul(tone), rgb(INK.black), strand).add(vec3(0.9, 0.5, 0.42).mul(shine));
      return vec4(c, s.x.clamp(0, 1));
    })();
  }

  mesh(name: string, o: { arc?: boolean; color: readonly [number, number, number]; seed: number; dry?: number; bend?: number; mix?: number; order?: number }): Mesh {
    const m = piece(name, o.arc === true ? this.arc : this.strip, this.material, o.order ?? 3);
    m.userData = { inkColor: new Vector3(...o.color), inkGrow: 0, inkLift: 0, inkDry: o.dry ?? 0.7, inkSeed: o.seed, inkBend: o.bend ?? 0, inkTaper: o.arc === true ? 0 : 1, inkMix: o.mix ?? 0 } satisfies StrokeData;
    return m;
  }

  dispose(): void { this.material.dispose(); this.strip.dispose(); this.arc.dispose(); }
}

/** Lays stroke `m`: `grow` of it down, `lift` of it gone again. */
export function lay(m: Mesh, grow: number, lift = 0): void {
  const d = m.userData as unknown as StrokeData;
  d.inkGrow = grow; d.inkLift = lift; m.visible = grow > 0.002 && lift < 0.999;
}

const ARC = 1.42;
function crescentStroke(): BufferGeometry {
  const n = 64; const m = 3; const pos: number[] = []; const uvs: number[] = []; const idx: number[] = [];
  for (let i = 0; i <= n; i++) {
    const k = 1 - (i / n) * 2; const a = k * ARC; const w = 0.5 * Math.pow(Math.max(0, Math.cos((k * Math.PI) / 2)), 0.62) * (1 - 0.18 * k);
    for (let j = 0; j <= m; j++) {
      const v = j / m; pos.push(Math.cos(a) - v * w * (0.62 + 0.38 * Math.cos(a)), Math.sin(a) * (1 - 0.1 * v), 0); uvs.push(i / n, v);
      if (i < n && j < m) { const b = i * (m + 1) + j; idx.push(b, b + 1, b + m + 1, b + m + 1, b + 1, b + m + 2); }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2)); g.setIndex(idx);
  return g;
}

// ---- figures in ink ----------------------------------------------------------------------------------------------------------------

/** Per-mesh values of a figure in ink: 0..1 how much of it is drawn; how light a place must be to be left white (high: all black); 0..1 how much of its red shows. */
export interface FigureData { inkOn: number; inkTone: number; inkRed: number }

/** A body drawn with a brush: black where it is dark, one grey wash, paper where the light falls on bone and hair, and its own red. */
export function figureMaterial(): MeshBasicNodeMaterial {
  const m = overlay('crescent-figure', false);
  m.side = FrontSide; m.polygonOffset = true; m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -2;
  const on = userData('inkOn', 'float') as unknown as F; const tone = userData('inkTone', 'float') as unknown as F; const red = userData('inkRed', 'float') as unknown as F;
  const c = varying(attribute('color', 'vec4') as unknown as Node<'vec4'>); const fire = varying((attribute(FIRE_ATTRIBUTE, 'vec4') as unknown as Node<'vec4'>).x);
  const g = varying(N3(positionGeometry)); const n = varying(N3(normalWorld));
  m.colorNode = Fn(() => {
    const V = normalize(cameraPosition.sub(positionWorld)); const nn = normalize(n); const facing = abs(dot(nn, V));
    const lum = dot(c.rgb, vec3(0.3, 0.55, 0.15)); const rub = mx_noise_float(g.mul(vec3(34, 9, 34))).mul(0.09).add(mx_noise_float(g.mul(90)).mul(0.05));
    const lit = lum.mul(max(dot(nn, normalize(V.mul(0.6).add(vec3(0, 0.85, 0)))), 0).mul(0.95).add(0.12)).add(rub.mul(lum.add(0.25)));
    const white = smoothstep(tone.sub(0.025), tone.add(0.025), lit).mul(smoothstep(0.1, 0.24, facing)); const wash = smoothstep(tone.mul(0.42).sub(0.02), tone.mul(0.42).add(0.03), lit);
    const blood = smoothstep(0.24, 0.34, c.r.sub(max(c.g, c.b).mul(1.2))).mul(red);
    const ink = mix(mix(rgb(INK.black), vec3(0.1, 0.098, 0.1), wash), rgb(INK.paper), white);
    return vec4(mix(ink, rgb(INK.crimson).mul(1.35), blood), on.mul(step(fire, 0.001)));
  })();
  return m;
}

// ---- the paper ------------------------------------------------------------------------------------------------------------------

/** The white of the sheet with its fibres, the same for the sky and the floor: there is no horizon. */
const sheet = (p: V3): V3 => rgb(INK.paper).mul(float(0.985).add(mx_noise_float(p.mul(vec3(14, 90, 14))).mul(0.022)).add(mx_noise_float(p.mul(3)).mul(0.03))) as unknown as V3;

/**
 * The sky: a sheet of paper all round. `paint` washes three ranges of hills into it, one behind the other, from the side `from`
 * looks at; `tear` opens it along a crescent at `rip` and shows the red underneath; `red` turns the whole sheet crimson.
 */
export class Paper {
  readonly mesh: Mesh;
  readonly level = f('ewaCrePaperLevel'); readonly time = f('ewaCrePaperTime');
  readonly paint = f('ewaCrePaint'); readonly from = v3('ewaCrePaintFrom'); readonly spin = f('ewaCreSpin'); readonly faint = f('ewaCreFaint', 1);
  readonly tear = f('ewaCreTear'); readonly rip = v3('ewaCreRip'); readonly ripR = v3('ewaCreRipR'); readonly size = f('ewaCreRipSize', 0.6);
  readonly red = f('ewaCreRed');

  constructor() {
    const mat = overlay('crescent-paper', false);
    mat.side = BackSide;
    const vP = varying(positionLocal);
    mat.colorNode = Fn(() => {
      const d = normalize(vP).toVar(); const h = d.y; const a = atan(d.z, d.x).add(this.spin);
      const paper = sheet(N3(d)).toVar();
      const order = float(0.5).sub(dot(normalize(vec3(d.x, 0, d.z)), N3(this.from)).mul(0.5));
      const c = vec2(cos(a), sin(a));
      const range = (seed: number, foot: number, tall: number, fine: number, late: number, dark: number, soft: number): F => {
        const ridge = float(foot).add(abs(mx_noise_float(vec3(c.mul(fine), seed))).mul(tall)).add(mx_noise_float(vec3(c.mul(fine * 3.4), seed + 4)).mul(tall * 0.24)).add(mx_noise_float(vec3(c.mul(fine * 11), seed + 9)).mul(tall * 0.06));
        const deep = ridge.sub(h);
        const drag = mx_noise_float(vec3(a.mul(7), h.mul(70), seed)).mul(0.5).add(0.5);
        const laid = smoothstep(0, 0.1, this.paint.mul(1.7).sub(late).sub(order).add(drag.mul(0.12)));
        const body = smoothstep(0, 0.008, deep.add(drag.mul(0.012))).mul(exp(deep.max(0).mul(-soft)).mul(0.86).add(exp(deep.max(0).mul(-soft * 7)).mul(0.3)));
        return N(body.mul(drag.mul(0.5).add(0.62)).mul(laid).mul(dark));
      };
      const ink = max(max(range(3.1, 0.16, 0.5, 1.5, 0.1, 0.34, 5), range(8.7, 0.07, 0.36, 2.3, 0.34, 0.62, 7)), range(15.3, -0.02, 0.22, 3.6, 0.62, 0.95, 9)).mul(this.faint).clamp(0, 1);
      // (the lens is open so wide that a thin wash would vanish: the ink is laid thicker than it should look)
      const hills = mix(paper, vec3(0.018, 0.018, 0.022), float(1).sub(pow(float(1).sub(ink), 3.2)).mul(0.985));
      // the tear, on its own plane: x to the right, y up
      const M = N3(this.rip); const R = N3(this.ripR); const front = step(0.15, dot(d, M));
      const px = dot(d, R).div(this.size); const py = dot(d, R.cross(M)).div(this.size);
      const tx = px.mul(0.94).add(py.mul(0.34)); const ty = py.mul(0.94).sub(px.mul(0.34));
      const jag = mx_noise_float(vec3(ty.mul(4.2), 2.2, 0)).mul(0.5).add(mx_noise_float(vec3(ty.mul(15), 6.1, step(0, tx).mul(9))).mul(0.24)).add(mx_noise_float(vec3(ty.mul(47), 1, step(0, tx).mul(9))).mul(0.1));
      const arc = float(1).sub(ty.mul(ty)).clamp(0, 1);
      const wide = pow(arc, 0.75).mul(this.tear).mul(0.5).mul(jag.mul(0.6).add(1))
        // it runs out to a point over the floor's far rim: cut off by it, the red would end in a straight line beside a small foe
        .mul(smoothstep(0.13, 0.5, h));
      const sd = abs(tx.sub(arc.mul(0.34)).add(0.18)).sub(wide);
      const open = smoothstep(0.006, -0.006, sd).mul(front).mul(step(0.004, this.tear)).mul(step(abs(ty), 1));
      // the torn fibre stands up along it, white, with its own shadow outside; inside, red with the dark of the edge on it
      const lip = smoothstep(float(0.07).add(jag.mul(0.09)).mul(this.tear.clamp(0.2, 1)), float(0.05).add(jag.mul(0.09)).mul(this.tear.clamp(0.2, 1)), sd).mul(front).mul(step(0.004, this.tear)).mul(smoothstep(1.02, 0.9, abs(ty)));
      const shade = exp(sd.max(0).mul(-7)).mul(smoothstep(0.03, 0.12, sd)).mul(this.tear.clamp(0, 1)).mul(front).mul(smoothstep(1.15, 0.7, abs(ty))).mul(0.42);
      const under = mx_noise_float(vec3(tx.mul(2.4), ty.mul(1.1).sub(this.time.mul(0.6)), 4)).mul(0.5).add(mx_noise_float(vec3(tx.mul(13), ty.mul(2).sub(this.time.mul(1.1)), 8)).mul(0.5));
      const blood = mix(vec3(0.95, 0.03, 0.012), vec3(0.075, 0.001, 0.002), smoothstep(-0.22, 0.42, under)).mul(smoothstep(0, -0.16, sd).mul(0.85).add(0.15));
      const fold = smoothstep(0, float(0.07).add(jag.mul(0.09)), sd);
      const torn = mix(mix(hills.mul(float(1).sub(shade)), mix(vec3(1, 0.98, 0.95), vec3(0.34, 0.33, 0.33), pow(fold, 2.2)), lip), blood, open);
      const col = mix(torn, mix(vec3(0.78, 0.012, 0.012), vec3(0.34, 0.002, 0.004), mx_noise_float(vec3(a.mul(5), h.mul(40), 2)).mul(0.5).add(0.35).clamp(0, 1)), this.red);
      // a daylight sky shows through a plain fade until its last step
      return vec4(col, float(1).sub(pow(float(1).sub(this.level.clamp(0, 1)), 3)));
    })();
    this.mesh = piece('crescent-paper', new SphereGeometry(1, 48, 28), mat, -5);
  }
}

const profile = (r: number, rise: number): (readonly [number, number])[] => [[0.6, 0], [1.4, 0], [2.4, 0], [3.3, 0], [3.44, 0.03], [3.52, 0.17], [3.92, 0.17], [4.3, 0.17], [5.2, 0.17 + rise * 0.18], [6.6, 0.17 + rise * 0.5], [r, 0.17 + rise]];
/** Lifts a lens that got under a `stageFloor` (its middle at `middle`, its flat part at height `y`) back over it. */
export function overFloor(lens: Vector3, middle: Vector3, y: number, rise = 1.1): void {
  const q = Math.hypot(lens.x - middle.x, lens.z - middle.z); if (q < 3) return;
  const up = q < 3.5 ? 0.17 : q < 4.3 ? 0.17 : q < 5.2 ? 0.17 + rise * 0.18 * ((q - 4.3) / 0.9) : q < 6.6 ? 0.17 + rise * (0.18 + 0.32 * ((q - 5.2) / 1.4)) : 0.17 + rise * (0.5 + 0.5 * ((q - 6.6) / 2));
  lens.y = Math.max(lens.y, y + up + 0.16);
}

/**
 * A round floor for a film (radius 1 = `r` metres): flat where the battlers stand, a step over the ring's stone curb, then a dish that
 * rises over the grass and the slopes round it. Heights are in metres (scale y stays 1).
 */
export function stageFloor(r: number, rise = 1.1, segs = 56): BufferGeometry {
  const rings = profile(r, rise);
  const pos = [0, 0, 0]; const idx: number[] = [];
  rings.forEach(([q, y], k) => {
    for (let i = 0; i < segs; i++) {
      const a = (i / segs) * Math.PI * 2; pos.push((Math.cos(a) * q) / r, y, (Math.sin(a) * q) / r);
      const b = 1 + k * segs + i; const c = 1 + k * segs + ((i + 1) % segs);
      if (k === 0) idx.push(0, c, b); else idx.push(b - segs, c - segs, b, b, c - segs, c);
    }
  });
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

/** The paper under their feet. In its own frame the blow runs along +x (m from the middle); the battlers stand at `me` and `foe`. */
export class Sheet {
  static readonly R = 8.6;
  readonly mesh: Mesh;
  readonly level = f('ewaCreFloorLevel'); readonly red = f('ewaCreFloorRed');
  readonly me = f('ewaCreMe', -2); readonly foe = f('ewaCreFoe', 2); readonly h = f('ewaCreH', 2); readonly dh = f('ewaCreDh', 1.6);
  /** how far (m) the pool under the user reaches; how far along the line the crimson has run (m from the middle); the ink burst round the foe (m) */
  readonly pool = f('ewaCrePool'); readonly head = f('ewaCreHead', -9); readonly burst = f('ewaCreBurst');
  /** 0..1 the ground rushes by, and how far it has gone (m) */
  readonly rush = f('ewaCreRush'); readonly gone = f('ewaCreGone');

  constructor() {
    const mat = overlay('crescent-sheet', false, false);
    mat.polygonOffset = true; mat.polygonOffsetFactor = -4; mat.polygonOffsetUnits = -4;
    const vP = varying(positionLocal);
    mat.colorNode = Fn(() => {
      const x = vP.x.mul(Sheet.R); const z = vP.z.mul(Sheet.R);
      const paper = sheet(vec3(x.mul(0.12), 0.3, z.mul(0.12)) as unknown as V3);
      const wob = mx_noise_float(vec3(x.mul(1.7), z.mul(1.7), 1)).mul(0.5).add(mx_noise_float(vec3(x.mul(6), z.mul(6), 5)).mul(0.22)).toVar();
      // a blot that grows: nearly black in its middle, a darker line where it stopped, fingers running out of it
      const blot = (cx: F, r: F, k: number): F => {
        const p = vec2(x.sub(cx), z); const q = length(p); const an = atan(p.y, p.x);
        const e = r.mul(float(1).add(wob.mul(0.5)).add(pow(abs(sin(an.mul(k).add(wob.mul(3)))), 8).mul(0.35))).sub(q);
        return N(smoothstep(0, 0.05, e).mul(exp(e.max(0).mul(-3)).mul(0.05).add(0.95)).mul(step(0.01, r)));
      };
      const soft = (cx: F, r: F): F => N(exp(length(vec2(x.sub(cx), z.mul(1.25))).div(r).pow(2).mul(-2.6)).mul(0.62));
      const contact = max(soft(N(this.me), N(this.h.mul(0.3))), soft(N(this.foe), N(this.dh.mul(0.42))));
      const lines = smoothstep(0.24, 0.42, mx_noise_float(vec3(x.mul(0.34).add(this.gone.mul(0.34)), z.mul(8.5), 3)).add(mx_noise_float(vec3(x.mul(0.9).add(this.gone.mul(0.9)), z.mul(27), 8)).mul(0.3))).mul(this.rush).mul(smoothstep(3.4, 2.4, length(vec2(x, z))));
      const ink = max(max(contact, lines), max(blot(N(this.me), N(this.pool), 5), blot(N(this.foe), N(this.burst), 7)));
      // the crimson the crescent leaves: one stroke along the line, torn at its rims
      const run = x.sub(this.me); const len = this.foe.sub(this.me).add(2.5);
      const s = stroke(N(run.div(len)), N(z.div(this.h.mul(0.34)).add(0.5).add(wob.mul(0.1))), N(float(5.5)), N(this.head.sub(this.me).div(len).clamp(0, 1)), N(float(0.75)), N(float(0)), N(float(0.4)));
      const base = mix(mix(paper, vec3(0.007, 0.007, 0.009), float(1).sub(pow(float(1).sub(ink.clamp(0, 1)), 3))), rgb(INK.crimson).mul(s.y.mul(0.4).add(0.9)), s.x.clamp(0, 1).mul(step(0, run)));
      const flood = mix(vec3(0.66, 0.008, 0.01), vec3(0.01, 0.002, 0.003), ink.clamp(0, 1));
      return vec4(mix(base, flood, this.red), float(1).sub(pow(float(1).sub(this.level.clamp(0, 1)), 3)).mul(smoothstep(1, 0.985, length(vec2(vP.x, vP.z)))));
    })();
    this.mesh = piece('crescent-sheet', stageFloor(Sheet.R), mat, -4);
  }
}

// ---- ink in the air -------------------------------------------------------------------------------------------------------------

/** Ink let go in water: a slow curling cloud on a card, for a breath and for what a paw throws up. `mistLevel`, `mistAge` (0..1), `mistSeed`, per mesh. */
export class Mist {
  readonly material = overlay('crescent-mist', false);
  readonly geometry = new PlaneGeometry(2, 2);
  constructor() {
    const u1 = (n: string): F => userData(n, 'float') as unknown as F; const lv = u1('mistLevel'); const age = u1('mistAge'); const sd = u1('mistSeed');
    this.material.colorNode = Fn(() => {
      const q = uv().sub(0.5).mul(2); const r = length(q);
      const w = vec2(mx_noise_float(vec3(q.mul(1.6), sd.add(age.mul(0.9)))), mx_noise_float(vec3(q.mul(1.6).add(5.2), sd.add(age.mul(0.9)))));
      const n = mx_noise_float(vec3(q.mul(1.9).add(w.mul(1.5)), sd.add(3))).mul(0.62).add(mx_noise_float(vec3(q.mul(5.2).add(w.mul(2.6)), sd.add(age))).mul(0.34)).add(mx_noise_float(vec3(q.mul(13).add(w.mul(4)), sd)).mul(0.13));
      const deep = n.add(float(0.62).sub(r.mul(mix(float(1.5), float(0.95), age)))).sub(age.mul(0.42)).mul(lv);
      return vec4(mix(vec3(0.05, 0.048, 0.055), rgb(INK.black), smoothstep(0.1, 0.45, deep)), smoothstep(0, 0.34, deep).mul(0.93).mul(smoothstep(1, 0.8, r)));
    })();
  }
  mesh(name: string, seed: number): Mesh { const m = piece(name, this.geometry, this.material, 6); m.userData = { mistLevel: 0, mistAge: 0, mistSeed: seed }; return m; }
  dispose(): void { this.material.dispose(); this.geometry.dispose(); }
}
export function breathe(m: Mesh, level: number, age: number): void { const d = m.userData as { mistLevel: number; mistAge: number }; d.mistLevel = level; d.mistAge = age; m.visible = level > 0.01 && age < 1; }

/** A drop of ink, drawn out along +y as it flies. */
export const dropGeometry = (): BufferGeometry => { const g = new IcosahedronGeometry(1, 1); const p = g.getAttribute('position'); for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y < 0) { const k = 1 - 0.75 * y * y; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } } g.computeVertexNormals(); return g; };

// ---- over the lens -----------------------------------------------------------------------------------------------------------------

/**
 * A card over the whole picture: the cut itself, one crimson stroke as wide as the frame (`sweep` lays it, `lift` takes it off), and
 * the ink that hits the glass (`spat`: how much of it has, `drip`: how far it has run down). `white`: the stroke in white, on the crimson frame.
 */
export class Glass {
  readonly mesh: Mesh;
  readonly sweep = f('ewaCreSweep'); readonly lift = f('ewaCreSweepLift'); readonly white = f('ewaCreSweepWhite'); readonly flip = f('ewaCreFlip', 1);
  readonly spat = f('ewaCreSpat'); readonly drip = f('ewaCreDrip'); readonly dry = f('ewaCreSpatDry'); readonly aspect = f('ewaCreAspect', 1.78);

  constructor() {
    const mat = overlay('crescent-glass', false);
    mat.depthTest = false;
    mat.colorNode = Fn(() => {
      const q = vec2(uv().x.sub(0.5).mul(this.aspect).mul(this.flip), uv().y.sub(0.5));
      // the stroke rides a great circle whose middle lies under the picture: in at the lower left, over the top, out at the right
      const c = q.sub(vec2(0.22, -0.92)); const r = length(c); const an = atan(c.x, c.y);
      const u = an.add(1.02).div(2.16); const wide = float(0.2).add(sin(u.clamp(0, 1).mul(Math.PI)).mul(0.27));
      const s = stroke(N(u), N(r.sub(1.06).div(wide).add(0.5)), N(float(2.7)), N(this.sweep), N(float(0.92)), N(this.lift), N(float(0.35))).toVar();
      const strand = smoothstep(0.12, 0.34, mx_noise_float(vec3(u.mul(1.2), r.mul(34), 5)));
      const sheen = smoothstep(0.05, 0, abs(r.sub(1.06).div(wide).add(0.19).add(s.y.mul(0.05)))).mul(smoothstep(-0.05, 0.3, s.y));
      const red = mix(rgb(INK.crimson).mul(s.y.mul(0.5).add(0.95)), rgb(INK.black), strand.mul(0.8)).add(vec3(0.8, 0.36, 0.3).mul(sheen.mul(0.42)));
      const cut = mix(red, vec3(1, 0.98, 0.95).mul(s.y.mul(0.1).add(0.98)), this.white);
      // drops on the glass: three sizes, each with a rim it dried to and a tail where it runs
      const drops = (cells: number, seed: number, big: number, share: number, rim: number): Node<'vec2'> => {
        const g = q.mul(cells).add(seed + 0.37); const id = floor(g); const fr = fract(g).sub(0.5);
        const h1 = fract(sin(dot(id, vec2(127.1, 311.7)).add(seed)).mul(43758.5453)); const h2 = fract(h1.mul(57.31)); const h3 = fract(h1.mul(191.7));
        const at = fr.sub(vec2(h2.sub(0.5).mul(0.5), h3.sub(0.5).mul(0.3).add(0.12)));
        const rad = h2.mul(h2).mul(big).add(big * 0.28); const on = step(float(1).sub(this.spat.mul(share)), h1).mul(step(rim, length(id.add(0.5).sub(seed + 0.37).div(cells).mul(vec2(0.8, 1.2)))));
        const run = this.drip.mul(h3).mul(step(0.55, h2)).mul(0.62);
        const y = at.y.add(at.y.negate().clamp(0, run)); const an2 = atan(at.y, at.x);
        const e = rad.mul(float(1).add(mx_noise_float(vec3(cos(an2).mul(1.7), sin(an2).mul(1.7), h1.mul(40))).mul(0.55))).mul(mix(float(1), float(0.42), smoothstep(0, 0.05, at.y.negate().sub(rad.mul(0.6))))).sub(length(vec2(at.x, y)));
        return vec2(smoothstep(0, 0.012, e).mul(on), step(0.72, h3)) as unknown as Node<'vec2'>;
      };
const d1 = drops(2.6, 3.1, 0.2, 0.55, 0.56).toVar(); const d2 = drops(6.3, 9.4, 0.22, 0.45, 0.42).toVar(); const d3 = drops(15, 21.2, 0.17, 0.26, 0.2).toVar();
      // the big ones keep to the rim of the glass
      const spots = max(max(d1.x, d2.x), d3.x).mul(float(1).sub(this.dry));
      const tint = min(d1.x.mul(d1.y).add(d2.x.mul(d2.y)).add(d3.x.mul(d3.y)), 1);
      const spotC = mix(rgb(INK.black), rgb(INK.crimson), tint);
      return vec4(mix(spotC, cut, s.x.clamp(0, 1)), max(s.x, spots).clamp(0, 1));
    })();
    this.mesh = piece('crescent-glass', new PlaneGeometry(1, 1), mat, 40);
  }
}
