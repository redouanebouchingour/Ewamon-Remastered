/**
 * World effects: the night line of Stormrook (SPEC §3.33, §10.7.15; IMPLEMENTATION-NOTES "The night line"). Fourteen old posts with a glass on each arm, four of them with a coil, five
 * with somebody's lamp; a drum on the coil tower; the wire that hangs from post to post, the piece between the last knot and somebody's hand, and the lamps when they burn: one after the other, the
 * way the current goes.
 *
 * The client says what hangs where (`set`, `line`, `carry`, `light`); nothing here knows the rules. The solid parts wear the thrown orbs' material, the light round a lamp and on the
 * ground under it is the bells' air material: no program of its own, no real light. Written per frame without allocating.
 */
import {
  BoxGeometry, BufferAttribute, BufferGeometry, CylinderGeometry, DynamicDrawUsage, Float32BufferAttribute, Group, Mesh, SphereGeometry, TorusGeometry, Vector3,
} from 'three/webgpu';
import type { Material, PerspectiveCamera } from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { forget } from '../forget.js';
import { LAYERS } from '../descriptors.js';
import { part } from './orbParts.js';

export interface NightPost { readonly id: string; readonly x: number; readonly z: number; readonly y: number; readonly coil: boolean; readonly lamp: boolean }
export interface NightDrum { readonly x: number; readonly z: number; readonly y: number }

export const NIGHT_LINE = Object.freeze({
  /** the wire's height over a post's foot and over the drum's (m), how thick it is, how far it sags of its length, its pieces per span */
  wireM: 5.1, drumM: 1.25, wireR: 0.022, sag: 0.055, pieces: 16,
  /** from lamp to lamp the current takes this long (s); a lamp comes on in this long, with a flicker */
  stepS: 0.55, warmS: 0.5,
  /** other trainers' wires drawn at once */
  others: 6,
});

const WOOD = '#4f4239'; const WOOD_DARK = '#362d27'; const IRON = '#30343c'; const GLASS = '#7fa8a6'; const COPPER = '#a8653a'; const WIRE = '#1c1d22'; const LAMP = '#ffc46e';

const at = (g: BufferGeometry, x: number, y: number, z: number): BufferGeometry => g.translate(x, y, z);

function postGeometry(p: NightPost, i: number): BufferGeometry[] {
  const W = NIGHT_LINE.wireM; const lean = ((i * 37) % 7 - 3) * 0.006; const out: BufferGeometry[] = [];
  const add = (g: BufferGeometry, hex: string, glow = 0): void => { out.push(part(g.rotateZ(lean), hex, glow)); };
  add(at(new CylinderGeometry(0.085, 0.13, W + 0.75, 7), 0, (W + 0.35) / 2, 0), i % 3 === 0 ? WOOD_DARK : WOOD);
  add(at(new BoxGeometry(1.1, 0.1, 0.1), 0, W - 0.14, 0), WOOD_DARK);
  for (const x of [-0.46, 0.46]) { add(at(new CylinderGeometry(0.02, 0.02, 0.16, 5), x, W - 0.04, 0), IRON); add(at(new CylinderGeometry(0.055, 0.07, 0.13, 8), x, W + 0.02, 0), GLASS, 0.04); }
  add(at(new CylinderGeometry(0.05, 0.06, 0.12, 8), 0, W + 0.44, 0), GLASS, 0.04);
  for (const y of [0.9, 1.25]) add(at(new TorusGeometry(0.13, 0.014, 4, 9).rotateX(Math.PI / 2), 0, y, 0), IRON);
  if (p.coil) {
    // a coil as thick as a barrel, between two plates, where a hand can touch it
    for (let k = 0; k < 9; k++) add(at(new TorusGeometry(0.235, 0.036, 6, 16).rotateX(Math.PI / 2), 0, 1.72 + k * 0.088, 0), k % 2 === 0 ? COPPER : '#c07a48', 0.05);
    for (const y of [1.62, 2.52]) add(at(new CylinderGeometry(0.3, 0.3, 0.05, 10), 0, y, 0), IRON);
    add(at(new SphereGeometry(0.13, 10, 8), 0, W + 0.62, 0), COPPER, 0.08);
  }
  if (p.lamp) {
    // an arm, a hook, a tin hat and four wires round a pane that is dark until the line is on
    add(at(new BoxGeometry(0.62, 0.06, 0.06), 0.36, 3.5, 0), IRON); add(at(new CylinderGeometry(0.012, 0.012, 0.2, 4), 0.62, 3.38, 0), IRON);
    add(at(new CylinderGeometry(0.05, 0.24, 0.14, 9), 0.62, 3.26, 0), IRON); add(at(new CylinderGeometry(0.1, 0.1, 0.03, 9), 0.62, 2.86, 0), IRON);
    for (let k = 0; k < 4; k++) { const a = (k * Math.PI) / 2 + 0.4; add(at(new CylinderGeometry(0.008, 0.008, 0.36, 4), 0.62 + Math.cos(a) * 0.13, 3.05, Math.sin(a) * 0.13), IRON); }
  }
  for (const g of out) at(g, p.x, p.y, p.z);
  return out;
}

function drumGeometry(d: NightDrum): BufferGeometry[] {
  const out = [part(at(new CylinderGeometry(0.34, 0.34, 0.5, 14).rotateZ(Math.PI / 2), 0, 0.95, 0), COPPER, 0.03)];
  for (const x of [-0.29, 0.29]) out.push(part(at(new CylinderGeometry(0.52, 0.52, 0.06, 16).rotateZ(Math.PI / 2), x, 0.95, 0), WOOD), part(at(new CylinderGeometry(0.09, 0.09, 0.08, 8).rotateZ(Math.PI / 2), x * 1.1, 0.95, 0), IRON));
  for (const x of [-0.42, 0.42]) for (const z of [-0.3, 0.3]) out.push(part(new BoxGeometry(0.07, 1.05, 0.07).rotateX(z > 0 ? 0.28 : -0.28).translate(x, 0.48, z * 0.7), IRON));
  // the tally beside it: a board on two legs, a few lines in chalk
  out.push(part(at(new BoxGeometry(0.07, 1.6, 0.07), 1.35, 0.8, 0), WOOD), part(at(new BoxGeometry(0.07, 1.6, 0.07), 2.25, 0.8, 0), WOOD), part(at(new BoxGeometry(1.1, 0.82, 0.05), 1.8, 1.22, 0.03), '#23262c'), part(at(new BoxGeometry(1.24, 0.07, 0.2), 1.8, 1.67, 0.03), WOOD_DARK));
  for (let i = 0; i < 5; i++) out.push(part(at(new BoxGeometry(0.42 + ((i * 37) % 5) * 0.08, 0.03, 0.012), 1.7, 1.5 - i * 0.13, 0.062), i === 0 ? '#e2b04a' : '#d8d2c2'));
  for (const g of out) at(g, d.x, d.y, d.z);
  return out;
}

const _a = new Vector3(); const _b = new Vector3();

/** Writes one hanging span as a four-sided tube into `p`/`n` from `o` (floats) on; returns the next `o`. Zero allocation. */
function span(p: Float32Array, n: Float32Array, o: number, a: Vector3, b: Vector3, sag: number): number {
  const N = NIGHT_LINE.pieces; const R = NIGHT_LINE.wireR; const dx = b.x - a.x; const dz = b.z - a.z; const l = Math.hypot(dx, dz) || 1; const sx = -dz / l; const sz = dx / l;
  for (let i = 0; i < N; i++) {
    const u = i / N; const v = (i + 1) / N;
    const x0 = a.x + dx * u; const z0 = a.z + dz * u; const y0 = a.y + (b.y - a.y) * u - 4 * sag * u * (1 - u);
    const x1 = a.x + dx * v; const z1 = a.z + dz * v; const y1 = a.y + (b.y - a.y) * v - 4 * sag * v * (1 - v);
    for (let f = 0; f < 4; f++) {
      // up, side, down, side
      const uy = f === 0 ? 1 : f === 2 ? -1 : 0; const us = f === 1 ? 1 : f === 3 ? -1 : 0; const wy = f === 1 ? -1 : f === 3 ? 1 : 0; const ws = f === 0 ? 1 : f === 2 ? -1 : 0;
      const c0x = (us + ws) * R * sx; const c0z = (us + ws) * R * sz; const c0y = (uy + wy) * R; const c1x = (us - ws) * R * sx; const c1z = (us - ws) * R * sz; const c1y = (uy - wy) * R;
      p[o] = x0 + c0x; p[o + 1] = y0 + c0y; p[o + 2] = z0 + c0z; p[o + 3] = x1 + c0x; p[o + 4] = y1 + c0y; p[o + 5] = z1 + c0z; p[o + 6] = x1 + c1x; p[o + 7] = y1 + c1y; p[o + 8] = z1 + c1z;
      p[o + 9] = p[o]!; p[o + 10] = p[o + 1]!; p[o + 11] = p[o + 2]!; p[o + 12] = p[o + 6]!; p[o + 13] = p[o + 7]!; p[o + 14] = p[o + 8]!; p[o + 15] = x0 + c1x; p[o + 16] = y0 + c1y; p[o + 17] = z0 + c1z;
      for (let k = 0; k < 6; k++) { n[o + k * 3] = us * sx; n[o + k * 3 + 1] = uy; n[o + k * 3 + 2] = us * sz; }
      o += 18;
    }
  }
  return o;
}
const FLOATS = NIGHT_LINE.pieces * 4 * 18;

/** A mesh of wires with room for `spans` of them. */
class Wires {
  readonly mesh: Mesh;
  private readonly p: BufferAttribute; private readonly n: BufferAttribute;
  private used = 0;
  constructor(solid: Material, spans: number, name: string) {
    const g = new BufferGeometry(); const v = (spans * FLOATS) / 3;
    this.p = new BufferAttribute(new Float32Array(spans * FLOATS), 3); this.n = new BufferAttribute(new Float32Array(spans * FLOATS), 3); this.p.setUsage(DynamicDrawUsage); this.n.setUsage(DynamicDrawUsage);
    const col = part(new BoxGeometry(1, 1, 1), WIRE).getAttribute('color'); const c = new Float32Array(v * 3);
    for (let i = 0; i < v; i++) { c[i * 3] = col.getX(0); c[i * 3 + 1] = col.getY(0); c[i * 3 + 2] = col.getZ(0); }
    g.setAttribute('position', this.p); g.setAttribute('normal', this.n); g.setAttribute('color', new BufferAttribute(c, 3)); g.setAttribute('ewaGlow', new Float32BufferAttribute(new Float32Array(v), 1));
    g.setDrawRange(0, 0);
    this.mesh = new Mesh(g, solid); this.mesh.name = name; this.mesh.frustumCulled = false; this.mesh.castShadow = false; this.mesh.visible = false;
  }
  begin(): void { this.used = 0; }
  add(a: Vector3, b: Vector3, sag: number): void {
    if ((this.used + 1) * FLOATS > this.p.array.length) return;
    span(this.p.array as Float32Array, this.n.array as Float32Array, this.used * FLOATS, a, b, sag); this.used += 1;
  }
  commit(): void { this.mesh.visible = this.used > 0; this.mesh.geometry.setDrawRange(0, (this.used * FLOATS) / 3); if (this.used > 0) { this.p.needsUpdate = true; this.n.needsUpdate = true; } }
  get count(): number { return this.used; }
}

export class NightLineFx {
  readonly root = new Group();
  private place: Mesh | null = null;
  private posts = new Map<string, NightPost>();
  private drum: NightDrum | null = null;
  private readonly own: Wires; private readonly hand: Wires; private readonly theirs: Wires;
  /** a pane per lamp, bright when it burns, and its two cards (round it, and on the ground) */
  private panes: { readonly id: string; readonly mesh: Mesh; readonly x: number; readonly y: number; readonly z: number; readonly ground: number; k: number; from: number }[] = [];
  private readonly glow: Mesh; private readonly gPos: BufferAttribute; private readonly gCol: BufferAttribute;
  private lit = false; private since = 0; private t = 0; private dark = 0;
  private order: readonly string[] = [];

  /** `solid`: the thrown orbs' material; `air`: the bells' (cards that glow). */
  constructor(private readonly solid: Material, air: Material, private readonly maxLamps = 8) {
    this.root.name = 'ewa:nightline'; this.root.visible = false;
    this.own = new Wires(solid, 16, 'ewa:nightline:own'); this.hand = new Wires(solid, 1, 'ewa:nightline:hand'); this.theirs = new Wires(solid, 16 * NIGHT_LINE.others, 'ewa:nightline:others');
    const quads = maxLamps * 2; const g = new BufferGeometry(); const uv = new Float32Array(quads * 8); const idx: number[] = [];
    for (let q = 0; q < quads; q++) { uv.set([0, 0, 1, 0, 0, 1, 1, 1], q * 8); idx.push(q * 4, q * 4 + 1, q * 4 + 2, q * 4 + 2, q * 4 + 1, q * 4 + 3); }
    this.gPos = new BufferAttribute(new Float32Array(quads * 12), 3); this.gCol = new BufferAttribute(new Float32Array(quads * 16), 4); this.gPos.setUsage(DynamicDrawUsage); this.gCol.setUsage(DynamicDrawUsage);
    g.setAttribute('position', this.gPos); g.setAttribute('aTint', this.gCol); g.setAttribute('uv', new BufferAttribute(uv, 2)); g.setAttribute('aKind', new BufferAttribute(new Float32Array(quads * 4).fill(1), 1)); g.setIndex(idx);
    this.glow = new Mesh(g, air); this.glow.name = 'ewa:nightline:glow'; this.glow.frustumCulled = false; this.glow.castShadow = false; this.glow.receiveShadow = false; this.glow.layers.set(LAYERS.fx); this.glow.renderOrder = 8;
    this.root.add(this.own.mesh, this.hand.mesh, this.theirs.mesh, this.glow);
  }

  /** The zone has it (null: not this one). */
  set(posts: readonly NightPost[], drum: NightDrum | null): void {
    if (this.place !== null) { forget(this.place); this.place.removeFromParent(); this.place.geometry.dispose(); this.place = null; }
    for (const p of this.panes) { forget(p.mesh); p.mesh.removeFromParent(); p.mesh.geometry.dispose(); }
    this.panes = []; this.posts = new Map(posts.map((p) => [p.id, p])); this.drum = drum; this.lit = false; this.order = [];
    this.root.visible = drum !== null;
    for (const w of [this.own, this.hand, this.theirs]) { w.begin(); w.commit(); }
    if (drum === null) return;
    const parts = [...posts.flatMap((p, i) => postGeometry(p, i)), ...drumGeometry(drum)];
    const g = mergeGeometries(parts); for (const p of parts) p.dispose();
    if (g === null) throw new Error('@ewa/render: the night line did not merge');
    this.place = new Mesh(g, this.solid); this.place.castShadow = true; this.place.receiveShadow = true; this.place.name = 'ewa:nightline:posts'; this.root.add(this.place);
    for (const p of posts) {
      if (!p.lamp || this.panes.length >= this.maxLamps) continue;
      const m = new Mesh(part(new CylinderGeometry(0.1, 0.12, 0.3, 9), LAMP, 3), this.solid); m.position.set(p.x + 0.62, p.y + 3.04, p.z); m.castShadow = false; m.visible = false; this.root.add(m);
      this.panes.push({ id: p.id, mesh: m, x: p.x + 0.62, y: p.y + 3.04, z: p.z, ground: p.y + 0.05, k: 0, from: 0 });
    }
  }

  /** Where the wire sits on a post, or comes off the drum. */
  private knot(id: string | null, out: Vector3): Vector3 | null {
    if (id === null) return this.drum === null ? null : out.set(this.drum.x, this.drum.y + NIGHT_LINE.drumM, this.drum.z);
    const p = this.posts.get(id); return p === undefined ? null : out.set(p.x, p.y + NIGHT_LINE.wireM + 0.1, p.z);
  }
  private hang(w: Wires, path: readonly string[]): void {
    let from: string | null = null;
    for (const id of path) { if (this.knot(from, _a) !== null && this.knot(id, _b) !== null) w.add(_a, _b, _a.distanceTo(_b) * NIGHT_LINE.sag); from = id; }
  }

  /** The player's own line, drum to last knot. */
  line(path: readonly string[]): void { this.order = path; this.own.begin(); this.hang(this.own, path); this.own.commit(); }
  /** Other trainers' lines as they are being strung. */
  others(paths: readonly (readonly string[])[]): void { this.theirs.begin(); for (const p of paths.slice(0, NIGHT_LINE.others)) this.hang(this.theirs, p); this.theirs.commit(); }

  /** The wire from the last knot (null: the drum) to a hand; `to` null = nobody carries one. */
  carry(last: string | null, to: Vector3 | null): void {
    this.hand.begin();
    if (to !== null && this.knot(last, _a) !== null) this.hand.add(_a, to, 0.25 + _a.distanceTo(to) * 0.035);
    this.hand.commit();
  }

  /** The lamps burn (or not). `inOrder`: they come on now, one after the other along the line; else they burn already. */
  light(on: boolean, inOrder = false): void {
    this.lit = on; this.since = this.t;
    for (const p of this.panes) { const i = this.order.indexOf(p.id); p.from = inOrder ? (i < 0 ? this.order.length : i + 1) * NIGHT_LINE.stepS : 0; if (!on) p.k = 0; else if (!inOrder) p.k = 1; }
  }

  /** Where a post's knot is (world), for sparks and sounds. */
  knotAt(id: string, out: Vector3): Vector3 | null { return this.knot(id, out); }

  update(dtS: number, camera: PerspectiveCamera, daylight: number): void {
    if (!this.root.visible) return;
    const dt = Math.min(0.1, Math.max(0, dtS)); this.t += dt; this.dark = 1 - Math.min(1, Math.max(0, daylight));
    const p = this.gPos.array as Float32Array; const c = this.gCol.array as Float32Array; const cx = camera.position.x; const cy = camera.position.y; const cz = camera.position.z;
    for (let i = 0; i < this.maxLamps; i++) {
      const l = this.panes[i]; const q = i * 2;
      if (l !== undefined && this.lit && this.t - this.since >= l.from) l.k = Math.min(1, l.k + dt / NIGHT_LINE.warmS);
      // they burn when it is dark: by day they are glass
      const night = Math.min(1, Math.max(0, (this.dark - 0.2) / 0.25));
      if (l !== undefined) l.mesh.visible = l.k * night > 0.05;
      if (l === undefined || l.k * night <= 0) { p.fill(0, q * 12, q * 12 + 24); c.fill(0, q * 16, q * 16 + 32); continue; }
      // it catches, drops, and holds
      const start = l.k < 1 ? 0.35 + 0.65 * Math.abs(Math.sin(l.k * 11)) : 1; const f = night * l.k * start * (1 + 0.025 * Math.sin(this.t * 11 + i * 2));
      const dx = cx - l.x; const dz = cz - l.z; const h = Math.hypot(dx, dz) || 1; const rx = dz / h; const rz = -dx / h; const d = Math.hypot(h, cy - l.y);
      const r = 0.5 + 0.35 * this.dark + d * 0.014 * this.dark;
      const card = (o: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number, ex: number, ey: number, ez: number, fx: number, fy: number, fz: number): void => { p[o] = ax; p[o + 1] = ay; p[o + 2] = az; p[o + 3] = bx; p[o + 4] = by; p[o + 5] = bz; p[o + 6] = ex; p[o + 7] = ey; p[o + 8] = ez; p[o + 9] = fx; p[o + 10] = fy; p[o + 11] = fz; };
      card(q * 12, l.x - rx * r, l.y - r, l.z - rz * r, l.x + rx * r, l.y - r, l.z + rz * r, l.x - rx * r, l.y + r, l.z - rz * r, l.x + rx * r, l.y + r, l.z + rz * r);
      const g = 3.4;
      card((q + 1) * 12, l.x - g, l.ground, l.z - g, l.x + g, l.ground, l.z - g, l.x - g, l.ground, l.z + g, l.x + g, l.ground, l.z + g);
      for (let k = 0; k < 8; k++) { const j = q * 16 + k * 4; const low = k >= 4; c[j] = (low ? 1.1 : 2.1) * f; c[j + 1] = (low ? 0.66 : 1.35) * f; c[j + 2] = (low ? 0.27 : 0.62) * f; c[j + 3] = (low ? 0.34 * this.dark : 0.12 + 0.6 * this.dark) * l.k * night; }
    }
    this.gPos.needsUpdate = true; this.gCol.needsUpdate = true;
  }

  /** Lamps that burn, and spans that hang (tests, inspection). */
  counts(): { readonly lamps: number; readonly own: number; readonly hand: number; readonly others: number } { return { lamps: this.panes.filter((p) => p.k >= 1).length, own: this.own.count, hand: this.hand.count, others: this.theirs.count }; }

  dispose(): void { this.set([], null); for (const w of [this.own, this.hand, this.theirs]) w.mesh.geometry.dispose(); this.glow.geometry.dispose(); this.root.removeFromParent(); }
}
