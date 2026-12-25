/**
 * What a move is made of (IMPLEMENTATION-NOTES "A move's matter"): beside the glow of its motion style (`vfx.ts` `style_*`, the same 14
 * motions for every type) each of the 19 types throws a few pieces of its own thing, big enough to name: flames, drops, leaves, forks
 * of lightning, stones, feathers. So Rock Throw, Ice Shard and Mud Shot, one motion in three colours before, are three things.
 *
 * One instanced `Sprite` of `SLOTS × PIECES` quads with one material, a child of the glow's, on its clock. A piece is a shape drawn in the
 * fragment (no texture), turned and lit by itself, solid or glowing (premultiplied, `worldfx/particles.ts` does the same). A spawn writes its
 * slot once, the vertex stage does the rest. Zero allocation per frame.
 */
import { Color, CustomBlending, DynamicDrawUsage, InstancedBufferAttribute, OneFactor, OneMinusSrcAlphaFactor, PointsNodeMaterial, Sprite, Vector3 } from 'three/webgpu';
import type { Node, UniformNode } from 'three/webgpu';
import {
  Discard, Fn, If, abs, atan, cameraPosition, cos, exp, float, floor, fract, instancedBufferAttribute, length, max, min, mix, sin, smoothstep, step, uv, varying, vec2, vec3, vec4,
} from 'three/tsl';
import type { MoveStyle, TypeName } from '../contracts.js';
import { LAYERS } from '../descriptors.js';
import { OVERLAY_ALPHA_CUT, overlayMrt } from '../sprites/overlayMrt.js';
import { hexToLinearInto } from '../sprites/typeColors.js';

/** The shapes, in the order the shader knows them. */
export const MATTER_SHAPES = ['burst', 'flame', 'drop', 'leaf', 'fork', 'crystal', 'fist', 'bubble', 'rock', 'feather', 'spiral', 'bug', 'ghost', 'claw', 'gear', 'heart', 'shade', 'planet'] as const;
export type MatterShape = (typeof MATTER_SHAPES)[number];

export interface Matter {
  readonly shape: MatterShape;
  /** sRGB; the second is what the shape shades or lights into */
  readonly color: string; readonly color2: string;
  /** Times the colour; over 1 it blooms. */
  readonly light: number;
  /** 0 adds light … 1 covers what is behind it. */
  readonly solid: number;
  /** Diameter (m) for a creature of 1.2 m, how many at a hit, and how they fall (m/s², negative rises). */
  readonly size: number; readonly count: number; readonly gravity: number;
  /** It keeps its own way up (a flame, a fist); others tumble. */
  readonly upright: boolean;
}
const M = (shape: MatterShape, color: string, color2: string, o: Partial<Omit<Matter, 'shape' | 'color' | 'color2'>> = {}): Matter => ({ shape, color, color2, light: 1, solid: 1, size: 0.4, count: 9, gravity: 2, upright: false, ...o });

export const TYPE_MATTER: Readonly<Record<TypeName, Matter>> = Object.freeze({
  Normal: M('burst', '#fff6df', '#e0b070', { size: 0.62, count: 4, gravity: 0, light: 1.1 }),
  Fire: M('flame', '#f04a0c', '#ffd873', { light: 1.35, solid: 0.8, size: 0.6, count: 10, gravity: -3.2, upright: true }),
  Water: M('drop', '#2f8fe6', '#e8f8ff', { solid: 0.85, size: 0.36, count: 14, gravity: 9, upright: true }),
  Grass: M('leaf', '#4fae35', '#b8e060', { size: 0.42, count: 13, gravity: 1.6 }),
  Electric: M('fork', '#ffd21e', '#ffffff', { light: 2, solid: 0.3, size: 0.8, count: 7, gravity: 0, upright: true }),
  Ice: M('crystal', '#8fdcf4', '#ffffff', { light: 1.1, solid: 0.8, size: 0.44, count: 11, gravity: 3 }),
  Fighting: M('fist', '#e8743a', '#ffe2c0', { size: 0.74, count: 3, gravity: 0, upright: true }),
  Poison: M('bubble', '#8d35b8', '#f0c8ff', { solid: 0.9, size: 0.42, count: 11, gravity: -1.8, upright: true }),
  Ground: M('rock', '#7a5230', '#c89a5c', { size: 0.3, count: 18, gravity: 9 }),
  Flying: M('feather', '#fbfdff', '#6f9fd8', { size: 0.62, count: 8, gravity: 0.7 }),
  Psychic: M('spiral', '#f0509c', '#ffd0ea', { light: 1.4, solid: 0.35, size: 0.62, count: 5, gravity: 0 }),
  Bug: M('bug', '#8fae20', '#f2f6c0', { size: 0.46, count: 9, gravity: -0.6, upright: true }),
  Rock: M('rock', '#8c7f6c', '#d8ccb4', { size: 0.52, count: 9, gravity: 10 }),
  Ghost: M('ghost', '#7a62c8', '#e6deff', { light: 1.05, solid: 0.85, size: 0.62, count: 5, gravity: -1.3, upright: true }),
  Dragon: M('claw', '#6a4cf0', '#d8ccff', { light: 1.8, solid: 0.35, size: 0.95, count: 3, gravity: 0, upright: true }),
  Steel: M('gear', '#76859a', '#f4f8fc', { size: 0.5, count: 7, gravity: 7 }),
  Fairy: M('heart', '#f45aa6', '#ffe4f2', { light: 1.05, solid: 1, size: 0.44, count: 9, gravity: -1.4, upright: true }),
  Dark: M('shade', '#130c1c', '#7a3fb0', { size: 0.66, count: 9, gravity: -0.4 }),
  Cosmic: M('planet', '#6f5cf0', '#ffe9a8', { light: 1.3, solid: 0.75, size: 0.5, count: 6, gravity: 0, upright: true }),
});

/** How the pieces move with each style: with it through the air, along the ground, from above, out of the ground, round it, or only at the hit. */
type Way = 'hit' | 'stream' | 'trail' | 'fall' | 'rise' | 'round';
const WAY: Readonly<Record<MoveStyle, Way>> = { slash: 'hit', bite: 'hit', punch: 'hit', tackle: 'hit', beam: 'stream', orb: 'stream', spray: 'stream', shard: 'stream', gust: 'stream', wave: 'trail', rain: 'fall', bolt: 'fall', erupt: 'rise', spin: 'round' };

export const SLOTS = 12;
export const PIECES = 26;
const COUNT = SLOTS * PIECES;

type F = Node<'float'>; type V2 = Node<'vec2'>; type V3 = Node<'vec3'>; type V4 = Node<'vec4'>;
const N = (x: unknown): F => x as F; const N3 = (x: unknown): V3 => x as V3;
const _a = new Vector3(); const _b = new Vector3(); const _o = new Vector3(); const _v = new Vector3(); const _c1 = new Color(); const _c2 = new Color();

export interface MatterAnchor { readonly feet: Vector3; readonly height: number }

export class MatterMarks {
  readonly object: Sprite;
  readonly material: PointsNodeMaterial;
  private readonly aO = this.mk(); private readonly aV = this.mk(); private readonly aC = this.mk(); private readonly aD = this.mk(); private readonly aM = this.mk();
  private readonly attrs = [this.aO, this.aV, this.aC, this.aD, this.aM];
  private readonly busy = new Float64Array(SLOTS).fill(-1);

  constructor(private readonly clock: UniformNode<'float', number>, private readonly sizeScale: UniformNode<'float', number>, private readonly rnd: () => number) {
    for (let i = 0; i < COUNT; i++) this.aO.array[i * 4 + 3] = -1e6;
    this.material = this.build();
    const s = new Sprite(this.material); s.count = COUNT; s.frustumCulled = false; s.layers.set(LAYERS.fx); s.renderOrder = 11; s.name = 'ewa:vfx-matter'; s.castShadow = s.receiveShadow = false;
    this.object = s;
  }

  private mk(): InstancedBufferAttribute { const a = new InstancedBufferAttribute(new Float32Array(COUNT * 4), 4); a.setUsage(DynamicDrawUsage); return a; }

  /** Pieces of `type` for a move of `style` (null: it only lands) from `from` at `to` over `durMs`; returns when (s) the last is gone. */
  spawn(type: TypeName, style: MoveStyle | null, from: MatterAnchor | null, to: MatterAnchor | null, center: Vector3, durMs: number, now: number): number {
    const m = TYPE_MATTER[type]; const way: Way = style === null ? 'hit' : WAY[style]; const dur = durMs / 1000;
    const end = to ?? from; const start = from ?? to;
    const k = Math.min(2, Math.max(0.62, Math.sqrt((end?.height ?? 1.2) / 1.2)));
    const point = (a: MatterAnchor | null, h: number, out: Vector3): Vector3 => (a === null ? out.copy(center).setY(center.y + h) : out.copy(a.feet).setY(a.feet.y + h * a.height));
    let last = now;
    if (way !== 'hit') last = Math.max(last, this.write(m, way, Math.min(PIECES, Math.ceil(m.count * (way === 'stream' ? 0.6 : 1))), point(start, 0.62, _a), point(end, way === 'stream' ? 0.6 : 0, _b), k, now, dur, end?.height ?? 1.2));
    if (way === 'hit' || way === 'stream') last = Math.max(last, this.write(m, 'hit', m.count, point(start, 0.6, _a), point(end, 0.6, _b), k, now + dur * 0.55, dur, end?.height ?? 1.2));
    return last;
  }

  private write(m: Matter, way: Way, n: number, a: Vector3, b: Vector3, k: number, t0: number, dur: number, tall: number): number {
    let slot = 0; for (let i = 1; i < SLOTS; i++) if (this.busy[i]! < this.busy[slot]!) slot = i;
    const O = this.aO.array as Float32Array; const V = this.aV.array as Float32Array; const C = this.aC.array as Float32Array; const D = this.aD.array as Float32Array; const S = this.aM.array as Float32Array;
    hexToLinearInto(m.color, _c1); hexToLinearInto(m.color2, _c2);
    const rnd = this.rnd; const shape = MATTER_SHAPES.indexOf(m.shape); const travel = Math.min(0.6, Math.max(0.12, dur * 0.5)); let gone = t0;
    const few = m.count <= 5;
    for (let j = 0; j < PIECES; j++) {
      const i = (slot * PIECES + j) * 4;
      if (j >= n) { O[i + 3] = -1e6; continue; }
      const u = n > 1 ? j / (n - 1) : 0.5; const ang = (j / n) * Math.PI * 2 + rnd() * 0.9; let birth = t0; let life = 0.62 + rnd() * 0.34; let grav = m.gravity; let drag = 1.6;
      switch (way) {
        case 'stream':
          birth += u * Math.min(0.28, dur * 0.4); life = travel; grav = 0; drag = 0.001;
          _o.set(a.x + (rnd() - 0.5) * 0.3, a.y + (rnd() - 0.5) * 0.3, a.z + (rnd() - 0.5) * 0.3); _v.copy(b).sub(_o).divideScalar(life); break;
        case 'trail':
          birth += u * dur * 0.6; _o.set(a.x + (b.x - a.x) * u + (rnd() - 0.5) * 0.5, b.y + 0.06, a.z + (b.z - a.z) * u + (rnd() - 0.5) * 0.5);
          _v.set((rnd() - 0.5) * 0.9, 1.6 + rnd() * 1.5, (rnd() - 0.5) * 0.9).multiplyScalar(k); break;
        case 'fall':
          birth += 0.1 * dur + u * dur * 0.5; life = 0.4 + rnd() * 0.12; grav = Math.max(4, m.gravity); drag = 0.001;
          _o.set(b.x + Math.cos(ang) * 0.75 * k * Math.sqrt(rnd()), b.y + tall * 0.7 + 1.5, b.z + Math.sin(ang) * 0.75 * k * Math.sqrt(rnd())); _v.set(0, -(_o.y - b.y - 0.5 * grav * life * life) / life, 0); break;
        case 'rise':
          birth += 0.4 * dur + u * 0.12; drag = 0.8; grav = Math.max(m.gravity, m.gravity < 0 ? m.gravity : 6);
          _o.set(b.x + Math.cos(ang) * 0.55 * k * Math.sqrt(rnd()), b.y + 0.05, b.z + Math.sin(ang) * 0.55 * k * Math.sqrt(rnd())); _v.set(Math.cos(ang) * 0.7, 3 + rnd() * 2, Math.sin(ang) * 0.7).multiplyScalar(k); break;
        case 'round':
          birth += 0.25 * dur + u * 0.25; life = 0.75; grav *= 0.25; drag = 1.1;
          _o.set(b.x + Math.cos(ang) * 0.75 * k, b.y + tall * (0.25 + 0.6 * rnd()), b.z + Math.sin(ang) * 0.75 * k); _v.set(-Math.sin(ang) * 2.4 - Math.cos(ang) * 0.9, 0.5, Math.cos(ang) * 2.4 - Math.sin(ang) * 0.9).multiplyScalar(k); break;
        default: {
          // a few big ones stay where the blow lands, many small ones fly from it
          const sp = (few ? 0.6 : 3.4) * (0.55 + rnd() * 0.75) * k; const up = rnd();
          // they start round the body, not all in its middle: apart from the first frame on
          _o.copy(b); if (!few) { const out = (0.28 + rnd() * 0.22) * k; _o.x += Math.cos(ang) * out; _o.y += (rnd() - 0.35) * 0.5 * k; _o.z += Math.sin(ang) * out; } if (few) { _o.x += Math.cos(ang) * 0.32 * k; _o.y += Math.sin(ang) * 0.3 * k * Math.min(1, tall); _o.z += Math.sin(ang * 1.7) * 0.2 * k; birth += u * 0.14; life = 0.5 + rnd() * 0.16; }
          _v.set(Math.cos(ang) * sp, (few ? 0 : 0.5 + up * 1.5) * sp * 0.8, Math.sin(ang) * sp); break;
        }
      }
      const turn = m.upright ? 0 : rnd() * 6.2 + 0.05; const lit = m.light * (0.9 + rnd() * 0.2);
      O[i] = _o.x; O[i + 1] = _o.y; O[i + 2] = _o.z; O[i + 3] = birth;
      V[i] = _v.x; V[i + 1] = _v.y; V[i + 2] = _v.z; V[i + 3] = life;
      C[i] = _c1.r * lit; C[i + 1] = _c1.g * lit; C[i + 2] = _c1.b * lit; C[i + 3] = m.size * k * (0.75 + rnd() * 0.5);
      D[i] = _c2.r * lit; D[i + 1] = _c2.g * lit; D[i + 2] = _c2.b * lit; D[i + 3] = m.solid;
      S[i] = drag; S[i + 1] = shape; S[i + 2] = grav; S[i + 3] = turn;
      gone = Math.max(gone, birth + life);
    }
    for (const at of this.attrs) { at.addUpdateRange(slot * PIECES * 4, PIECES * 4); at.needsUpdate = true; }
    this.busy[slot] = gone;
    return gone;
  }

  clear(): void { for (let i = 0; i < COUNT; i++) this.aO.array[i * 4 + 3] = -1e6; this.aO.clearUpdateRanges(); this.aO.needsUpdate = true; this.busy.fill(-1); }
  dispose(): void { this.object.removeFromParent(); this.material.dispose(); }

  private build(): PointsNodeMaterial {
    const m = new PointsNodeMaterial(); const at = (a: InstancedBufferAttribute): V4 => instancedBufferAttribute(a) as unknown as V4;
    const O = at(this.aO); const V = at(this.aV); const C = at(this.aC); const D = at(this.aD); const S = at(this.aM);
    const age = this.clock.sub(O.w); const life = max(V.w, float(1e-4)); const k = N(age.div(life)); const alive = step(float(0), age).mul(step(age, life));
    const drag = max(S.x, float(1e-3));
    m.positionNode = O.xyz.add(V.xyz.mul(float(1).sub(exp(drag.mul(age).negate())).div(drag))).add(vec3(0, S.z.mul(age).mul(age).mul(-0.5), 0));
    // a piece pops up a little too large, holds, and shrinks away
    const pop = smoothstep(0, 0.1, k).mul(mix(float(1.25), float(1), smoothstep(0.1, 0.25, k))).mul(smoothstep(1, 0.7, k));
    // near the lens a piece keeps to a share of the picture: one that flew past it filled a quarter of the frame
    const far = max(length(cameraPosition.sub(O.xyz.add(V.xyz.mul(age)))), float(0.2));
    m.sizeNode = min(C.w, far.mul(0.12)).mul(pop).mul(alive).mul(this.sizeScale);
    const vS = varying(N(S.y)); const vA = varying(N(S.w.add(step(0.01, S.w).mul(age).mul(fract(S.w.mul(7.31)).sub(0.5)).mul(9)))); const vKv = varying(k);
    const c1 = varying(N3(C.rgb)); const c2 = varying(N3(D.rgb)); const solid = varying(N(D.w)); const vSeed = varying(N(fract(O.w.mul(17.17).add(O.x.mul(3.1)))));
    m.colorNode = Fn(() => {
      const p0 = uv().sub(0.5) as V2; const cs = cos(vA); const sn = sin(vA); const p = vec2(p0.x.mul(cs).sub(p0.y.mul(sn)), p0.x.mul(sn).add(p0.y.mul(cs))) as V2;
      // variables of their own, made before the branches: a node two branches share is worked out inside the first one, and is 0 in the other
      const x = N(p.x.toVar()); const y = N(p.y.toVar()); const ax = N(abs(x).toVar()); const ay = N(abs(y).toVar()); const r = N(length(p).toVar()); const th = N(atan(y, x).toVar()); const vK = N(vKv.toVar()); const seed = N(vSeed.toVar());
      const cov = float(0).toVar(); const tone = float(0).toVar();          // how much of the piece is here; 0 its colour … 1 its second (and past 0 down: its shade)
      const inside = (d: F | number, s = 0.03): F => N(smoothstep(s, -s, d as F));
      const is = (n: number): Node<'bool'> => abs(vS.sub(n)).lessThan(0.5) as Node<'bool'>;
      If(is(0), () => {                                                     // burst: a jagged star, white in the middle
        const e = abs(fract(th.div(Math.PI * 2).mul(8).add(seed)).sub(0.5)).mul(2); const R = mix(float(0.19), float(0.49), e.pow(2.4)); cov.assign(inside(r.sub(R), 0.022)); tone.assign(smoothstep(0.42, 0.16, r).oneMinus().mul(1).clamp(0, 1));
      }).ElseIf(is(1), () => {                                              // flame: a tongue that licks, its heart bright
        const t = N(y.add(0.46).div(0.92).clamp(0, 1)); const w = sin(t.pow(0.55).mul(Math.PI)).mul(0.3).mul(t.oneMinus().mul(0.5).add(0.6)); const o = sin(t.mul(5.5).sub(vK.mul(16)).add(seed.mul(6))).mul(0.1).mul(t);
        const dx = abs(x.sub(o)); cov.assign(smoothstep(w, w.mul(0.72), dx)); tone.assign(smoothstep(w.mul(0.72), 0, dx).mul(smoothstep(0.78, 0.1, t)));
      }).ElseIf(is(2), () => {                                              // drop: round below, a point above, a light on its cheek
        const up = N(y.add(0.12)); const w = mix(float(0.27), float(0), smoothstep(0, 0.56, up).pow(0.8)); const d = y.lessThan(-0.12).select(length(vec2(x, up)).sub(0.27), ax.sub(w)); cov.assign(inside(N(d)));
        tone.assign(inside(length(vec2(x.add(0.09), y.add(0.1))).sub(0.06)).add(smoothstep(0.1, 0.27, length(vec2(x, up))).mul(0.3)));
      }).ElseIf(is(3), () => {                                              // leaf: a blade with a rib and veins
        const w = y.mul(2.1).pow2().oneMinus().max(0).mul(0.2); cov.assign(inside(ax.sub(w).max(ay.sub(0.46)))); const rib = smoothstep(0.022, 0.008, ax); const vein = smoothstep(0.75, 0.95, sin(y.sub(ax.mul(0.9)).mul(46)));
        tone.assign(rib.add(vein.mul(0.45)).add(x.greaterThan(0).select(float(0.22), float(-0.18))));
      }).ElseIf(is(4), () => {                                              // fork: a bolt in three breaks, with a branch
        const z = abs(fract(y.mul(1.7).add(seed)).sub(0.5)).sub(0.25).mul(0.62); const d = abs(x.sub(z)); const br = abs(x.sub(z).sub(y.sub(0.02).mul(-0.75))).add(step(0.02, y).mul(9)).add(step(y, -0.34).mul(9));
        cov.assign(smoothstep(0.075, 0.03, d).max(smoothstep(0.05, 0.015, br)).mul(smoothstep(0.5, 0.43, ay))); tone.assign(smoothstep(0.04, 0.01, d));
      }).ElseIf(is(5), () => {                                              // crystal: a long six-sided prism, one side in the light
        const d = max(ax.mul(1.75), ax.mul(1.05).add(ay)).sub(0.45); cov.assign(inside(N(d))); tone.assign(x.greaterThan(ay.mul(-0.12).add(0.04)).select(float(-0.25), float(0.55)).add(smoothstep(0.03, 0.0, abs(x.sub(0.04))).mul(0.6)).add(smoothstep(-0.07, 0, d).mul(0.35)));
      }).ElseIf(is(6), () => {                                              // fist: four knuckles and a thumb
        const q = abs(vec2(x, y.add(0.02))).sub(vec2(0.25, 0.21)); const box = length(max(q, 0)).add(min(max(q.x, q.y), 0)).sub(0.1); const bump = abs(sin(x.add(0.35).mul(Math.PI / 0.175))).mul(0.045); const d = N(box.sub(step(0.05, y).mul(bump)));
        cov.assign(inside(d, 0.018)); const gap = smoothstep(0.022, 0.008, abs(fract(x.add(0.35).div(0.175)).sub(0.5)).sub(0.5).abs().mul(0.175)).mul(step(-0.04, y)); const thumb = smoothstep(0.02, 0.006, abs(y.add(0.05))).mul(step(-0.22, x));
        tone.assign(smoothstep(-0.2, 0.3, y).mul(0.8).sub(gap.mul(1.1)).sub(thumb.mul(1.1)).sub(smoothstep(-0.035, -0.005, d).mul(1.1)));
      }).ElseIf(is(7), () => {                                              // bubble: a skin, a little filling, a light
        cov.assign(smoothstep(0.075, 0.02, abs(r.sub(0.36))).max(inside(r.sub(0.36)).mul(0.42)).max(inside(length(vec2(x.add(0.13), y.sub(0.14))).sub(0.07)))); tone.assign(inside(length(vec2(x.add(0.13), y.sub(0.14))).sub(0.07)).add(smoothstep(0.05, 0, abs(r.sub(0.36))).mul(0.5)));
      }).ElseIf(is(8), () => {                                              // rock: broken faces
        const w = N(th.add(Math.PI).div(Math.PI / 3)); const f = floor(w); const R = float(0.37).div(cos(fract(w).sub(0.5).mul(Math.PI / 3))).mul(cos(th.mul(2).add(seed.mul(9))).mul(0.1).add(0.98)); cov.assign(inside(r.sub(R), 0.018)); const n = fract(sin(f.mul(12.98).add(seed.mul(7))).mul(43758.5));
        tone.assign(mix(float(-0.45), float(0.75), n).add(y.sub(x).mul(0.5)).sub(smoothstep(-0.05, 0, r.sub(R)).mul(0.5)));
      }).ElseIf(is(9), () => {                                              // feather: a curved vane, its shaft, its barbs
        const cx = N(x.add(y.mul(y).mul(0.55)).sub(0.05)); const w = y.mul(2.05).pow2().oneMinus().max(0).pow(0.6).mul(0.14); cov.assign(inside(abs(cx).sub(w).max(ay.sub(0.47)))); const barb = smoothstep(0.55, 0.95, sin(y.sub(abs(cx).mul(1.1)).mul(62)));
        tone.assign(barb.mul(0.7).add(smoothstep(0.1, -0.45, y).mul(0.35)).sub(smoothstep(0.02, 0.006, abs(cx)).mul(0.5)));
      }).ElseIf(is(10), () => {                                             // spiral: two arms winding in
        const a = fract(th.div(Math.PI * 2).mul(2).add(r.mul(5.2)).add(vK.mul(2.4))); const band = smoothstep(0.3, 0.16, abs(a.sub(0.5))); cov.assign(band.mul(smoothstep(0.49, 0.42, r)).max(inside(r.sub(0.05)))); tone.assign(smoothstep(0.14, 0.02, abs(a.sub(0.5))).mul(0.8).add(smoothstep(0.4, 0.05, r).mul(0.4)));
      }).ElseIf(is(11), () => {                                             // bug: a striped body between beating wings
        const bd = length(vec2(x.mul(2.5), y.add(0.03).mul(1.35))).sub(0.36); const beat = sin(vK.mul(90).add(seed.mul(9))).mul(0.07); const wg = length(vec2(ax.sub(0.24).mul(1.25), y.sub(0.13).sub(ax.mul(0.4)).add(beat).mul(2.7))).sub(0.24); const b = inside(N(bd)); const w = inside(N(wg));
        cov.assign(b.max(w.mul(0.72))); tone.assign(b.greaterThan(0.5).select(step(0, sin(y.mul(48))).mul(-0.9).add(0.15), float(1)));
      }).ElseIf(is(12), () => {                                             // ghost: a hood with two eyes, its hem trailing
        const head = length(vec2(x, y.sub(0.13))).sub(0.27); const hem = sin(x.mul(26).add(vK.mul(12))).mul(0.045); const body = max(ax.sub(mix(float(0.27), float(0.2), smoothstep(0.1, -0.4, y))), max(y.sub(0.13), y.negate().sub(0.38).add(hem))); const d = min(head, body);
        const eye = length(vec2(ax.sub(0.1).mul(1.3), y.sub(0.13))).sub(0.062); cov.assign(inside(N(d)).mul(smoothstep(-0.55, 0.05, y).mul(0.7).add(0.3)).max(inside(N(eye)))); tone.assign(inside(N(eye)).mul(-3).add(smoothstep(0.2, -0.05, length(vec2(x.add(0.05), y.sub(0.22)))).mul(0.5)));
      }).ElseIf(is(13), () => {                                             // claw: three rakes, drawn from top to bottom
        const run = smoothstep(0, 0.3, vK); const c = float(0).toVar(); const h = float(0).toVar();
        for (const o of [-0.22, 0, 0.22]) { const cx = N(x.sub(o).sub(y.mul(0.32)).add(y.mul(y).mul(0.45))); const w = y.mul(2.1).pow2().oneMinus().max(0).mul(0.062); c.assign(c.max(smoothstep(w, w.mul(0.6), abs(cx)))); h.assign(h.max(smoothstep(w.mul(0.5), 0, abs(cx)))); }
        cov.assign(c.mul(step(float(0.5).sub(run), y))); tone.assign(h);
      }).ElseIf(is(14), () => {                                             // gear: eight teeth and a bore, brushed light across it
        const R = float(0.33).add(smoothstep(-0.25, 0.25, sin(th.mul(8))).mul(0.11)); cov.assign(inside(r.sub(R), 0.02).mul(inside(float(0.12).sub(r), 0.02))); tone.assign(abs(sin(th.add(0.6))).pow(3).mul(1.1).sub(0.2).sub(smoothstep(0.05, 0, abs(r.sub(0.24))).mul(0.4)));
      }).ElseIf(is(15), () => {                                             // heart
        const hx = N(ax.div(0.82)); const hy = N(y.add(0.45).div(0.82)); const lobe = length(vec2(hx.sub(0.25), hy.sub(0.75))).sub(0.3536); const m0 = max(hx.add(hy), 0).mul(0.5); const low = min(length(vec2(hx, hy.sub(1))), length(vec2(hx.sub(m0), hy.sub(m0)))).mul(step(hy, hx).mul(2).sub(1)); cov.assign(inside(N(hx.add(hy).greaterThan(1).select(lobe, low)), 0.03)); tone.assign(inside(length(vec2(x.add(0.15), y.sub(0.14))).sub(0.075)).add(smoothstep(0, 0.4, y).mul(0.25)));
      }).ElseIf(is(16), () => {                                             // shade: a black thing with a violet edge that eats the light
        const R = float(0.33).add(sin(th.mul(4).add(seed.mul(9)).add(vK.mul(7))).mul(0.06)).add(sin(th.mul(7).sub(vK.mul(9))).mul(0.045)); cov.assign(inside(r.sub(R), 0.035)); tone.assign(smoothstep(0.62, 0.98, r.div(R)));
      }).Else(() => {                                                       // planet: a banded ball in its ring
        const tl = vec2(x.mul(0.94).add(y.mul(0.34)), y.mul(0.94).sub(x.mul(0.34))); const ball = r.sub(0.25); const re = N(length(vec2(tl.x, tl.y.mul(3.4)))); const ring = smoothstep(0.055, 0.02, abs(re.sub(0.44))).mul(step(tl.y, 0).max(step(0.25, r))); const b = inside(ball);
        cov.assign(b.max(ring)); tone.assign(ring.greaterThan(0.4).select(float(1), step(0.2, sin(tl.y.mul(34))).mul(0.35).add(y.sub(x).mul(0.8))));
      });
      Discard(cov.lessThan(Math.max(0.02, OVERLAY_ALPHA_CUT)));
      const lit = mix(c1, c2, tone.clamp(0, 1)).mul(tone.min(0).mul(0.72).add(1).max(0.08));
      return vec4(lit.mul(cov), cov.mul(solid).clamp(0, 1));
    })();
    m.transparent = true; m.blending = CustomBlending; m.blendSrc = OneFactor; m.blendDst = OneMinusSrcAlphaFactor; m.blendSrcAlpha = OneFactor; m.blendDstAlpha = OneMinusSrcAlphaFactor;
    m.depthWrite = false; m.depthTest = true; m.sizeAttenuation = true; m.fog = false; m.mrtNode = overlayMrt(true); m.name = 'ewa:vfx-matter'; m.userData = { ewaClass: 'fx' };
    return m;
  }
}
