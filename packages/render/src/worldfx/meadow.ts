/**
 * World effects: the meadow (render IMPLEMENTATION-NOTES "The ground comes alive"). A carpet of grass blades and drifts of
 * flowers round the camera, drawn straight from the zone's meadow map (`zone/meadow.ts`): three instanced draws (near
 * blades, far blades, flowers), one material, one program, nothing written per frame but a few uniforms.
 *
 * Every instance owns one cell of a square that repeats over the world with its own period; the vertex stage puts it in
 * the copy of the cell nearest the square's centre, which slides ahead of the camera. So the field is endless, stands
 * still in the world, and no buffer is ever rewritten. Height, cover, blade height, flowers and colour come from the map;
 * blades thin out with distance (each has its own random threshold, and those left grow wider), so nothing pops.
 *
 * They sway in the gust field the trees and the tall grass share (`materials/wind.ts` `gustField`), lean away from the
 * walkers (`SharedUniforms.push`), lie down under the zone's ground-cover discs (arena rings, revealed creatures), thin
 * out past the detail distance and hide where a pocket hall is entered.
 */
import {
  BufferAttribute, Color, DataTexture, DoubleSide, Group, HalfFloatType, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, Mesh,
  MeshStandardNodeMaterial, NoColorSpace, RedFormat, RGBAFormat, SRGBColorSpace, UnsignedByteType, Vector2, Vector3, Vector4,
} from 'three/webgpu';
import type { Node, NodeBuilder, PerspectiveCamera } from 'three/webgpu';
import {
  Fn, If, cameraPosition, cameraViewMatrix, float, length, max, mix, normalize, oneMinus, positionPrevious, pow, round, sin, smoothstep, step as stepNode, texture,
  transformNormalToView, uniform, uv, attribute, varyingProperty, vec2, vec3, vec4,
} from 'three/tsl';
import { cloudShade } from '../materials/clouds.js';
import { harvestBlend, harvestDrain, type SharedUniforms } from '../materials/harvest.js';
import { WEATHER_SURFACE } from '../materials/weatherSurface.js';
import { dimMoonEdge } from '../materials/moonEdge.js';
import { gustField, pushDisplace } from '../materials/wind.js';
import type { ZoneHandleImpl } from '../zone/builder.js';
import { detailState } from '../zone/detail.js';
import { MEADOW_RES, type MeadowStyle } from '../zone/meadow.js';
import { createPrng } from '../zone/prng.js';
import { COVER, scatterMaskFor, type ScatterMask } from '../zone/scatter.js';

/** One layer of the meadow: `cells`² instances over a square of `period` metres. */
export interface MeadowLayer { readonly cells: number; readonly period: number }

export const MEADOW = Object.freeze({
  /** close by: clumps of 8 two-segment blades; farther: clumps of 7 wide one-segment blades; flowers: two stems a cell */
  near: { cells: 80, period: 25 } as MeadowLayer,
  far: { cells: 88, period: 70 } as MeadowLayer,
  flowers: { cells: 42, period: 30 } as MeadowLayer,
  /** distances (m from the lens, at the adventure view's 44°): the near blades hand over to the far ones, which thin to nothing */
  handover: [12, 18] as const, fadeOut: [36, 66] as const, flowerOut: [20, 29] as const,
  /** how far past the detail distance the last blades stand (times it): the setting was measured for the view from above */
  detailReach: 2.2,
  /** the blades right before the lens shrink away (m) */
  lens: [0.9, 2.4] as const,
  /** the ground-cover discs' window: texels a side, metres a texel */
  maskRes: 96, maskCell: 0.42,
});

/** `step` for a constant edge, a constant value, or neither (three's types want nodes on both sides). */
const step = (edge: number | Node<'float'>, x: number | Node<'float'>): Node<'float'> => stepNode(typeof edge === 'number' ? float(edge) : edge, typeof x === 'number' ? float(x) : x) as Node<'float'>;

const TAU = Math.PI * 2;
const GOLDEN = 0.61803398875;

/** Blade vertices: `position` = root offset x, height 0..1, root offset z; `uv` = side × taper, blade random; `normal` = lean. */
class Blades {
  readonly pos: number[] = []; readonly uv: number[] = []; readonly nrm: number[] = []; readonly head: number[] = []; readonly idx: number[] = [];

  private vertex(x: number, t: number, z: number, side: number, rnd: number, lx: number, lz: number, h: readonly [number, number, number] = [0, 0, 0], part = 0): number {
    this.pos.push(x, t, z); this.uv.push(side, rnd); this.nrm.push(lx, 0, lz); this.head.push(h[0], h[1], h[2], part);
    return this.pos.length / 3 - 1;
  }

  /** One tapered blade of `segs` segments leaning (lx, lz) blade heights at its tip. */
  blade(x: number, z: number, lx: number, lz: number, rnd: number, segs: number, width = 1): void {
    let a = -1; let b = -1;
    for (let s = 0; s < segs; s++) {
      const t = s / segs;
      const w = width * (1 - t * t * 0.75);
      const l = this.vertex(x, t, z, -w, rnd, lx, lz); const r = this.vertex(x, t, z, w, rnd, lx, lz);
      if (s > 0) this.idx.push(a, b, r, a, r, l);
      a = l; b = r;
    }
    this.idx.push(a, b, this.vertex(x, 1, z, 0, rnd, lx, lz));
  }

  /** A flower: a thin stem and a head of `n` petals round a button, its vertices hung on the stem's tip. */
  flower(x: number, z: number, lx: number, lz: number, rnd: number, n: number): void {
    this.blade(x, z, lx, lz, rnd, 1, 0.34);
    // a leaf at the foot
    this.blade(x, z, -lx * 2 - 0.25, -lz * 2 + 0.2, rnd, 1, 0.8);
    const at = (r: number, a: number, y: number): readonly [number, number, number] => [Math.cos(a) * r, y, Math.sin(a) * r];
    // the petals: one fan whose rim runs round each blunt petal and dips between two (two points a petal; one makes a star)
    const hub = this.vertex(x, 1, z, 0, rnd, lx, lz, [0, 0, 0], 1);
    const rim = Array.from({ length: n * 3 }, (_, k) => {
      const a = ((Math.floor(k / 3) + [0, 0.27, 0.73][k % 3]!) / n) * TAU + rnd * 6;
      return this.vertex(x, 1, z, 0, rnd, lx, lz, k % 3 === 0 ? at(0.52, a, 0.06) : at(1, a, 0.2), 1);
    });
    for (let k = 0; k < rim.length; k++) this.idx.push(hub, rim[k]!, rim[(k + 1) % rim.length]!);
    const c = this.vertex(x, 1, z, 0, rnd, lx, lz, [0, 0.3, 0], 2);
    const ring = [0, 1, 2].map((k) => this.vertex(x, 1, z, 0, rnd, lx, lz, at(0.32, (k / 3) * TAU, 0.06), 2));
    for (let k = 0; k < 3; k++) this.idx.push(c, ring[k]!, ring[(k + 1) % 3]!);
  }

  build(layer: MeadowLayer, kind: number, seed: number): InstancedBufferGeometry {
    const g = new InstancedBufferGeometry();
    g.name = 'ewa:meadow';
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.pos), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(this.nrm), 3));
    g.setAttribute('uv', new BufferAttribute(new Float32Array(this.uv), 2));
    g.setAttribute('aHead', new BufferAttribute(new Float32Array(this.head), 4));
    g.setIndex(new BufferAttribute(new Uint16Array(this.idx), 1));
    const n = layer.cells * layer.cells;
    const cell = new Float32Array(n * 4); const rand = new Float32Array(n * 4);
    const p = createPrng(seed);
    const s = layer.period / layer.cells;
    // shuffled: any prefix of the instances is the same field, thinner (`instanceCount` is the quality lever)
    const order = Uint32Array.from({ length: n }, (_, k) => k);
    for (let k = n - 1; k > 0; k--) { const j = Math.floor(p.next() * (k + 1)); const t = order[k]!; order[k] = order[j]!; order[j] = t; }
    for (let k = 0; k < n; k++) {
      const c = order[k]! % layer.cells; const r = Math.floor(order[k]! / layer.cells);
      cell[k * 4] = (c + p.next()) * s; cell[k * 4 + 1] = (r + p.next()) * s; cell[k * 4 + 2] = layer.period; cell[k * 4 + 3] = kind;
      rand[k * 4] = p.next() * TAU; rand[k * 4 + 1] = p.next(); rand[k * 4 + 2] = p.next(); rand[k * 4 + 3] = p.next();
    }
    g.setAttribute('aCell', new InstancedBufferAttribute(cell, 4));
    g.setAttribute('aRand', new InstancedBufferAttribute(rand, 4));
    g.instanceCount = n;
    return g;
  }
}

/** A clump of `n` blades spread over a disc of `r` metres, each leaning out its own way. */
function clump(b: Blades, n: number, r: number, segs: number, seed: number): Blades {
  const p = createPrng(seed);
  for (let k = 0; k < n; k++) {
    const a = k * TAU * GOLDEN + p.next(); const d = r * Math.sqrt((k + p.next()) / n);
    const la = p.next() * TAU; const lean = 0.12 + p.next() * 0.42;
    b.blade(Math.cos(a) * d, Math.sin(a) * d, Math.cos(la) * lean, Math.sin(la) * lean, p.next(), segs);
  }
  return b;
}

export function meadowGeometries(): { near: InstancedBufferGeometry; far: InstancedBufferGeometry; flowers: InstancedBufferGeometry } {
  const M = MEADOW;
  const near = clump(new Blades(), 8, (M.near.period / M.near.cells) * 0.75, 2, 0x51ad).build(M.near, 0, 0x1a);
  const far = clump(new Blades(), 7, (M.far.period / M.far.cells) * 0.75, 1, 0x9e3).build(M.far, 1, 0x2b);
  const f = new Blades();
  f.flower(-0.16, 0.05, 0.08, 0.05, 0.31, 6);
  f.flower(0.17, -0.09, -0.06, 0.1, 0.77, 5);
  return { near, far, flowers: f.build(M.flowers, 2, 0x3c) };
}

export interface MeadowDeps {
  readonly camera: PerspectiveCamera;
  readonly uniforms: SharedUniforms;
}

const _fwd = new Vector3();
const _c = new Color();

export class Meadow {
  readonly root = new Group();
  readonly material: MeshStandardNodeMaterial;
  private readonly geos = meadowGeometries();
  private readonly meshes: readonly Mesh[];
  private readonly ground: DataTexture;
  private readonly tint: DataTexture;
  private readonly discs: DataTexture;
  /** centre of the near square, of the far square */
  private readonly centres = uniform(new Vector4());
  private readonly centreF = uniform(new Vector2());
  /** tangents of the lens' half angles (across, up) */
  private readonly frame = uniform(new Vector2(1, 1));
  /** 1 / map size, texel (m), lens scale, 0..1 nightfall (the glow) */
  private readonly map = uniform(new Vector4(1, 1, 1, 0));
  /** the disc window: min x, min z, 1 / its size */
  private readonly window = uniform(new Vector3(0, 0, 1));
  private readonly petals = [0, 1, 2, 3].map(() => uniform(new Vector3(1, 1, 1)));
  private readonly glow = uniform(new Vector3());
  private readonly thin = uniform(1);
  private readonly petalTo = [0, 1, 2, 3].map(() => new Vector3(1, 1, 1));
  private readonly glowTo = new Vector3();
  private zone: ZoneHandleImpl | null = null;
  private mask: ScatterMask | null = null;
  private maskGeneration = -1;
  private maskX = NaN; private maskZ = NaN;
  private style: MeadowStyle | null = null;
  private on = true;
  private share = 1;
  private disposed = false;

  constructor(private readonly d: MeadowDeps) {
    this.root.name = 'ewa:meadow';
    const n = MEADOW_RES;
    const data = (t: DataTexture, name: string): DataTexture => {
      t.name = name; t.minFilter = LinearFilter; t.magFilter = LinearFilter; t.generateMipmaps = false; t.needsUpdate = true;
      return t;
    };
    this.ground = data(new DataTexture(new Uint16Array(n * n * 4), n, n, RGBAFormat, HalfFloatType), 'ewa:meadow-ground');
    this.tint = data(new DataTexture(new Uint8Array(n * n * 4), n, n, RGBAFormat, UnsignedByteType), 'ewa:meadow-tint');
    this.tint.colorSpace = SRGBColorSpace;
    this.discs = data(new DataTexture(new Uint8Array(MEADOW.maskRes ** 2).fill(255), MEADOW.maskRes, MEADOW.maskRes, RedFormat, UnsignedByteType), 'ewa:meadow-discs');
    this.discs.colorSpace = NoColorSpace;
    this.material = this.build();
    this.meshes = [this.geos.near, this.geos.far, this.geos.flowers].map((g, k) => {
      const m = new Mesh(g, this.material);
      m.name = `ewa:meadow:${['near', 'far', 'flowers'][k]!}`;
      m.frustumCulled = false; m.castShadow = false; m.receiveShadow = true;
      m.matrixAutoUpdate = false;
      m.renderOrder = -1;   // before the ground it hides: those pixels are then never shaded
      m.visible = false;
      this.root.add(m);
      return m;
    });
  }

  /** The loaded zone (null while none is): its map goes into the shared textures. */
  onZone(z: ZoneHandleImpl | null): void {
    this.zone = z !== null && z.meadow !== undefined && z.meadow.grows ? z : null;
    this.mask = this.zone === null ? null : scatterMaskFor(this.zone.group);
    this.maskGeneration = -1; this.style = null;
    const m = this.zone?.meadow;
    if (m === undefined) { for (const x of this.meshes) x.visible = false; return; }
    (this.ground.image.data as unknown as Uint16Array).set(m.ground); this.ground.needsUpdate = true;
    (this.tint.image.data as unknown as Uint8Array).set(m.tint); this.tint.needsUpdate = true;
    this.map.value.x = 1 / m.size; this.map.value.y = m.size / MEADOW_RES;
  }

  /** The share of the blades drawn: the quality preset's (`detailState.meadow`), taken over when it changes. */
  private setShare(s: number): void {
    this.share = s;
    for (const g of [this.geos.near, this.geos.far, this.geos.flowers]) g.instanceCount = Math.round(g.getAttribute('aCell').count * s);
  }

  setOn(on: boolean): void { this.on = on; }

  /**
   * A stand-in for the warm-up frame: a plain mesh keys its build by material and attribute layout, so this one compile
   * serves all three layers, and the first view of a zone (which always shows them) waits for nothing.
   */
  warmupObject(): Mesh {
    const m = new Mesh(this.geos.flowers, this.material);
    m.receiveShadow = true;
    return m;
  }

  /** Per frame: where the squares lie, the discs, the region's flower colours. Zero allocation. */
  update(dtS: number, focus: Vector3, daylight: number): void {
    const z = this.zone;
    const show = this.on && !this.disposed && z !== null && !z.disposed && (z.interiors === undefined || z.interiors.active === null);
    for (let i = 0; i < 3; i++) this.meshes[i]!.visible = show;
    if (!show) return;
    if (detailState.meadow !== this.share) this.setShare(detailState.meadow);
    const cam = this.d.camera;
    const e = cam.matrixWorld.elements;
    _fwd.set(-e[8]!, -e[9]!, -e[10]!);
    const flat = Math.hypot(_fwd.x, _fwd.z);
    const fx = flat > 1e-3 ? _fwd.x / flat : 0; const fz = flat > 1e-3 ? _fwd.z / flat : 0;
    // how far ahead of the lens the picture's middle meets the ground (a level view never does)
    const cx = e[12]!; const cz = e[14]!;
    const drop = Math.max(0.5, e[13]! - focus.y);
    const hit = _fwd.y < -0.02 ? (drop / -_fwd.y) * flat : Infinity;
    const ahead = (period: number): number => Math.min(period * 0.47, hit * 1.15);
    const a0 = ahead(MEADOW.near.period); const a1 = ahead(MEADOW.far.period); const a2 = ahead(MEADOW.flowers.period);
    this.centres.value.set(cx + fx * a0, cz + fz * a0, cx + fx * a1, cz + fz * a1);
    this.centreF.value.set(cx + fx * a2, cz + fz * a2);
    const half = Math.tan((cam.fov * Math.PI) / 360) / cam.zoom;
    this.frame.value.set(half * cam.aspect, half);
    this.map.value.z = half / Math.tan((22 * Math.PI) / 180);
    this.map.value.w = 1 - Math.min(1, Math.max(0, daylight * 1.6));
    this.syncDiscs(focus);
    this.syncStyle(z, focus, dtS);
  }

  private syncDiscs(focus: Vector3): void {
    const m = this.mask;
    if (m === null) return;
    const span = MEADOW.maskRes * MEADOW.maskCell;
    const moved = !(Math.hypot(focus.x - this.maskX, focus.z - this.maskZ) < span / 8);
    if (m.generation === this.maskGeneration && (!moved || m.count === 0)) return;
    if (moved) { this.maskX = focus.x; this.maskZ = focus.z; this.window.value.set(focus.x - span / 2, focus.z - span / 2, 1 / span); }
    this.maskGeneration = m.generation;
    m.rasterise(this.discs.image.data as unknown as Uint8Array, MEADOW.maskRes, this.window.value.x, this.window.value.y, MEADOW.maskCell, COVER.ground);
    this.discs.needsUpdate = true;
  }

  /** The petals, the glow and the blade width of the style under the focus; another region's ease in. */
  private syncStyle(z: ZoneHandleImpl, focus: Vector3, dtS: number): void {
    const s = z.meadow.styleAt(focus.x, focus.z);
    const first = this.style === null;
    if (s !== this.style) {
      this.style = s;
      s.petals.forEach((hex, i) => { _c.set(hex); this.petalTo[i]!.set(_c.r, _c.g, _c.b); });
      if (s.glow === null) this.glowTo.set(0, 0, 0); else { _c.set(s.glow); this.glowTo.set(_c.r, _c.g, _c.b); }
    }
    const k = first ? 1 : 1 - Math.exp(-Math.max(0, dtS) * 1.5);
    for (let i = 0; i < 4; i++) this.petals[i]!.value.lerp(this.petalTo[i]!, k);
    this.glow.value.lerp(this.glowTo, k);
    this.thin.value += (s.width - this.thin.value) * k;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.root.removeFromParent();
    for (const g of [this.geos.near, this.geos.far, this.geos.flowers]) g.dispose();
    this.material.dispose(); this.ground.dispose(); this.tint.dispose(); this.discs.dispose();
  }

  private build(): MeshStandardNodeMaterial {
    const M = MEADOW;
    const u = this.d.uniforms;
    type F = Node<'float'>; type V2 = Node<'vec2'>; type V3 = Node<'vec3'>; type V4 = Node<'vec4'>;
    const vColor = varyingProperty('vec3', 'vMeadowColor') as unknown as V3 & { assign(n: Node): void };
    const vNormal = varyingProperty('vec3', 'vMeadowNormal') as unknown as V3 & { assign(n: Node): void };
    const vGlow = varyingProperty('float', 'vMeadowGlow') as unknown as F & { assign(n: Node): void };
    const map = this.map as unknown as V4;
    const petals = this.petals as unknown as V3[];

    const place = Fn((_inputs: unknown, builder: NodeBuilder) => {
      const cell = attribute('aCell', 'vec4') as unknown as V4;
      const rnd = attribute('aRand', 'vec4') as unknown as V4;
      const head = attribute('aHead', 'vec4') as unknown as V4;
      const lean = attribute('normal', 'vec3') as unknown as V3;
      const raw = attribute('position', 'vec3') as unknown as V3;
      const t = raw.y;
      const isFar = step(0.5, cell.w).mul(step(cell.w, 1.5)).toVar();
      const isFlower = step(1.5, cell.w).toVar();
      // the copy of this cell nearest the layer's centre
      const c4 = this.centres as unknown as V4;
      const centre = mix(mix(c4.xy, c4.zw, isFar), this.centreF as unknown as V2, isFlower);
      const w = cell.xy.add(cell.z.mul(round(centre.sub(cell.xy).div(cell.z)))).toVar() as unknown as V2;

      const at = w.mul(map.x).add(0.5).toVar();
      const g = texture(this.ground, at).level(float(0)).toVar() as unknown as V4;
      // how much of this blade stands: the cover's ragged edge, the distance, the detail radius, the lens, the discs
      const root = vec3(w.x, g.x, w.y);
      const toCam = cameraPosition.sub(root).toVar() as unknown as V3;
      const near = length(toCam).toVar() as unknown as F;
      const dist = near.mul(map.z).toVar() as unknown as F;
      const edge = smoothstep(0, 0.6, g.y.add(rnd.z.sub(0.5).mul(0.7)));
      const hand = smoothstep(M.handover[0], M.handover[1], dist);
      const fade = mix(mix(oneMinus(hand), hand.mul(oneMinus(smoothstep(M.fadeOut[0], M.fadeOut[1], dist))), isFar), oneMinus(smoothstep(M.flowerOut[0], M.flowerOut[1], dist)), isFlower);
      // the detail distance: whole to its radius, then thinner and thinner to `detailReach` times that (never a ring)
      const fld = detailState.uniform as unknown as V4;
      const inDetail = oneMinus(smoothstep(fld.z.mul(0.8), fld.z.mul(M.detailReach), length(w.sub(fld.xy))));
      const stay = smoothstep(rnd.y, rnd.y.add(0.18), fade.mul(inDetail).mul(1.18));
      const blooms = mix(float(1), smoothstep(rnd.w, rnd.w.add(0.12), g.w), isFlower);
      const lens = smoothstep(M.lens[0], M.lens[1], near);
      const upright = edge.mul(stay).mul(blooms).mul(lens).toVar() as unknown as F;
      // and whether it is in the picture at all (half of every square is not): the rest is only worked out for those that are
      const v = cameraViewMatrix.mul(vec4(root, 1)).xyz.toVar() as unknown as V3;
      const ahead = v.z.negate();
      const frame = this.frame as unknown as V2;
      const seen = step(v.x.abs(), ahead.mul(frame.x).add(0.8)).mul(step(v.y.abs(), ahead.mul(frame.y).add(0.8)));
      const p = vec3(w.x, g.x.sub(5), w.y).toVar();
      vColor.assign(vec3(0, 0, 0)); vNormal.assign(vec3(0, 1, 0)); vGlow.assign(float(0));

      If(upright.mul(seen).greaterThan(0.02), () => {
        const tint = texture(this.tint, at).level(float(0)).toVar() as unknown as V4;
        const e = map.x.mul(map.y);
        const gx = texture(this.ground, at.add(vec2(e, 0))).level(float(0)).x.sub(g.x).div(map.y).toVar() as unknown as F;
        const gz = texture(this.ground, at.add(vec2(0, e))).level(float(0)).x.sub(g.x).div(map.y).toVar() as unknown as F;
        const win = this.window as unknown as V3;
        const mv = w.sub(win.xy).mul(win.z).toVar() as unknown as V2;
        const inWin = step(0, mv.x).mul(step(mv.x, 1)).mul(step(0, mv.y)).mul(step(mv.y, 1));
        const disc = mix(float(1), texture(this.discs, mv).level(float(0)).x, inWin);
        const drained = (harvestBlend(u, w) as F).toVar() as unknown as F;
        const stand = upright.mul(disc).mul(oneMinus(drained.mul(0.45))).toVar() as unknown as F;

        const cs = rnd.x.cos().toVar(); const sn = rnd.x.sin().toVar();
        const turn = (x: Node<'float'>, y: Node<'float'>): V2 => vec2(cs.mul(x).sub(sn.mul(y)), sn.mul(x).add(cs.mul(y))) as unknown as V2;
        const off = turn(raw.x, raw.z).toVar() as unknown as V2;
        const bladeRnd = uv().y;
        const H = g.z.mul(mix(float(0.62), float(1.3), rnd.z.mul(0.5).add(bladeRnd.mul(0.5)))).mul(mix(mix(float(1), float(1.12), isFar), float(1.75), isFlower)).mul(stand).toVar() as unknown as F;

        // the bend: its own lean, the gusts, the walkers
        const own = turn(lean.x, lean.z).mul(H);
        const gust = gustField(w, u).toVar() as unknown as F;
        const flutter = sin(u.windTime.mul(3.1).add(rnd.w.mul(40)).add(bladeRnd.mul(9))).mul(0.05);
        const wind = vec2(u.windDir.x, u.windDir.y).mul(gust.mul(0.62).add(0.08).add(flutter)).mul(H);
        const pushed = (u.push === undefined ? vec3(0, 0, 0) : pushDisplace(vec3(w.x.add(off.x), g.x, w.y.add(off.y)) as unknown as V3, u.push)).toVar() as unknown as V3;
        const shove = pushed.xz.mul(H.mul(3).min(1));
        const tt = t.mul(t);
        const sway = own.add(wind).toVar() as unknown as V2;
        const bend = sway.mul(tt).add(shove.mul(t));
        const drop = length(sway).div(max(H, float(0.001))).mul(0.28).mul(tt);
        const up = t.mul(oneMinus(drop)).mul(H).mul(oneMinus(pushed.y.abs().mul(1.9).min(0.75)));

        // the blade's width lies partly across the view, so few blades cover much and none vanishes edge-on
        const flat = normalize(vec2(toCam.z.negate(), toCam.x).add(vec2(1e-4, 0)));
        const ownSide = turn(float(1), bladeRnd.sub(0.5));
        const flip = step(0, ownSide.dot(flat)).mul(2).sub(1);
        const side = normalize(mix(ownSide.mul(flip), flat, 0.6));
        const width = mix(float(0.021), float(0.031), isFar).mul(dist.mul(0.04).add(0.72)).mul(this.thin).mul(stand.sqrt());
        const across = side.mul(uv().x).mul(width);

        // a flower's head: hung on the tip, tipped the way the stem leans, cupped by kind
        const drift = sin(w.x.mul(0.13).add(sin(w.y.mul(0.09)).mul(2.1))).add(sin(w.y.mul(0.17).sub(w.x.mul(0.05)).add(1.3))).mul(0.25).add(0.5).add(rnd.y.sub(0.5).mul(0.22)).clamp(0, 0.999).mul(4).toVar() as unknown as F;
        const cup = sin(drift.floor().mul(2.4)).mul(0.5).add(0.6);
        const headR = mix(float(0.042), float(0.068), rnd.z).mul(stand).mul(dist.mul(0.02).add(0.9));
        const hv = turn(head.x, head.z).mul(headR).toVar() as unknown as V2;
        const nod = hv.dot(sway).div(max(H, float(0.001))).negate();
        const headY = head.y.mul(cup).mul(2.2).mul(headR).add(nod.mul(1.2));

        const x = w.x.add(off.x).add(bend.x).add(across.x).add(hv.x);
        const zz = w.y.add(off.y).add(bend.y).add(across.y).add(hv.y);
        const y = g.x.add(gx.mul(off.x)).add(gz.mul(off.y)).add(up).add(headY).sub(0.02).sub(step(stand, 0.02).mul(0.5));
        p.assign(vec3(x, y, zz));

        // light: mostly the ground's own normal, rounded across the blade, so the field shades as one surface
        const part = head.w;
        const nrm = normalize(vec3(gx.negate(), 1, gz.negate()).add(vec3(side.x, 0, side.y).mul(uv().x.mul(0.16))).add(vec3(sway.x, 0, sway.y).mul(t.mul(0.4))));
        vNormal.assign(transformNormalToView(nrm));

        // colour: dark at the root, light at the tip and along the back of a gust; far off it settles on the ground's tone
        const far01 = smoothstep(10, 44, dist);
        const shade = mix(mix(float(0.55), float(1.04), pow(t, float(0.8))), float(0.9), far01);
        const green = tint.xyz.mul(shade).mul(rnd.w.mul(0.16).add(0.92)).mul(gust.mul(t).mul(0.22).add(1)).toVar() as unknown as V3;
        const rimed = mix(green, vec3(0.8, 0.86, 0.93), tint.w.mul(smoothstep(0.35, 1, t)).add((u.frost === undefined ? float(0) : (u.frost as unknown as F)).mul(0.5).mul(t)).min(0.9)) as unknown as V3;
        const petal = mix(mix(petals[0]!, petals[1]!, step(1, drift)), mix(petals[2]!, petals[3]!, step(3, drift)), step(2, drift));
        const petalShade = petal.mul(length(head.xz).mul(0.35).add(0.7));
        const button = mix(vec3(0.72, 0.4, 0.06), petal.mul(0.45), step(0.9, drift).mul(step(drift, 2)));
        // the weather and the clouds over it, once a blade: the fragment stage is left with the light
        const wet = mix(float(1), float(WEATHER_SURFACE.wetDarkAll), u.wetness.mul(oneMinus(drained)));
        const hue = mix(mix(rimed, petalShade, step(0.5, part)), button, step(1.5, part)) as unknown as V3;
        vColor.assign(harvestDrain(hue, drained).mul(cloudShade(u, drained, w)).mul(wet));
        vGlow.assign(mix(tt.mul(tt).mul(0.7), float(1), step(0.5, part)).mul(map.w).mul(oneMinus(drained)));
      });
      if ((builder as unknown as { needsPreviousData(): boolean }).needsPreviousData()) (positionPrevious as unknown as { assign(n: Node): void }).assign(p);
      return p;
    });

    const m = new MeshStandardNodeMaterial();
    m.name = 'ewa:meadow';
    m.positionNode = place() as unknown as Node<'vec3'>;
    m.colorNode = vec4(vColor, 1);
    m.normalNode = normalize(vNormal) as unknown as Node<'vec3'>;
    m.emissiveNode = (this.glow as unknown as V3).mul(vGlow);
    m.roughness = 0.92;
    dimMoonEdge(m, u.timeOfDay);
    m.metalness = 0;
    m.side = DoubleSide;
    return m;
  }
}

