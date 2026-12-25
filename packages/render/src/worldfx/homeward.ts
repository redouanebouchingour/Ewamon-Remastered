/**
 * World effects: the walk home in Vesperveil (SPEC §3.37, §10.7.17; IMPLEMENTATION-NOTES "The walk home"). A post with a cord of names beside each of seven doors, and at its foot the three things
 * that door is known by; a hook by the graveyard gate; and lanterns that nobody holds, at the height of a hand, with the sway of somebody walking.
 *
 * The client says where each lantern is and whether it burns (`own`, `others`, `hung`, `hook`); nothing here knows the rules. Everything solid wears the thrown orbs' material, the light round a lantern
 * and on the ground under it is the bells' air material: no program of its own, no real light. Written per frame without allocating.
 */
import { BoxGeometry, BufferAttribute, BufferGeometry, CylinderGeometry, DynamicDrawUsage, Group, Mesh, SphereGeometry, TorusGeometry } from 'three/webgpu';
import type { Material, PerspectiveCamera } from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { forget } from '../forget.js';
import { LAYERS } from '../descriptors.js';
import { part } from './orbParts.js';

export interface CordPost { readonly id: string; readonly x: number; readonly y: number; readonly z: number; readonly yaw: number; readonly signs: readonly string[] }
export interface LanternAt { readonly x: number; readonly y: number; readonly z: number; readonly lit: boolean }

export const HOMEWARD_LOOK = Object.freeze({
  /** a carried lantern's middle over the ground, and over the foot of a post (m) */
  handM: 0.92, hungM: 1.62, armM: 0.42,
  /** nearer to the lens than this and 0.8 (m) the glow round it gives way, down to this much of it */
  nearM: 2, nearK: 0.2,
  /** its candle comes and goes in this long (s) */
  warmS: 0.35,
  /** other people's lanterns drawn at once */
  others: 6,
});

const WOOD = '#4a3a33'; const WOOD_PALE = '#7a6450'; const IRON = '#2b2c33'; const CORD = '#c9b892'; const PAPER = ['#e6dcc4', '#d8ccb0', '#efe6d0', '#cdbf9f'] as const; const INK = '#3a3340';
const BRASS = '#c79a4a'; const TIN = '#a7adb8'; const STONE = '#837f86'; const LEATHER = '#5b3b2a'; const CLAY = '#a35b3c'; const LEAF = '#5f7f6a'; const GLASS = ['#9fc3d8', '#c9a7dc', '#d8c48f'] as const; const STRAW = '#b8954f';
const WAX = '#ffd49a'; const WAX_OUT = '#8d8173';

type G = BufferGeometry;
const at = (g: G, x: number, y: number, z: number): G => g.translate(x, y, z);
const box = (w: number, h: number, d: number, x: number, y: number, z: number, hex: string): G => part(at(new BoxGeometry(w, h, d), x, y, z), hex);
const cyl = (r0: number, r1: number, h: number, x: number, y: number, z: number, hex: string, seg = 8): G => part(at(new CylinderGeometry(r0, r1, h, seg), x, y, z), hex);

/** What stands at a post's foot or hangs from it: `k` = the side of the post, -1 or 1 (0: in front). */
const SIGNS: Readonly<Record<string, (slot: number) => G[]>> = {
  bell: (k) => [box(0.34, 0.035, 0.035, k * 0.16, 1.3, 0.05, IRON), cyl(0.045, 0.105, 0.15, k * 0.3, 1.19, 0.05, BRASS, 10), part(at(new SphereGeometry(0.028, 6, 5), k * 0.3, 1.1, 0.05), IRON)],
  step: (k) => [box(0.62, 0.13, 0.4, k * 0.52, 0.065, 0.02, STONE), box(0.46, 0.13, 0.26, k * 0.52 + 0.03, 0.195, -0.05, '#96929a')],
  broom: (k) => [part(new CylinderGeometry(0.016, 0.016, 1.15, 6).translate(0, 0.72, 0).rotateZ(k * -0.16 - 0.05).translate(k * 0.42, 0, -0.02), WOOD_PALE), part(new CylinderGeometry(0.035, 0.13, 0.3, 8).translate(0, 0.15, 0).rotateZ(k * -0.16 - 0.05).translate(k * 0.42, 0, -0.02), STRAW)],
  boots: (k) => [0, 1].flatMap((i) => [cyl(0.055, 0.06, 0.25, k * 0.42 + i * 0.16 - 0.08, 0.145, 0.06, LEATHER), box(0.105, 0.09, 0.23, k * 0.42 + i * 0.16 - 0.08, 0.045, 0.13 + i * 0.03, LEATHER)]),
  rosemary: (k) => [cyl(0.15, 0.11, 0.22, k * 0.46, 0.11, 0.08, CLAY, 10), ...Array.from({ length: 9 }, (_, i) => part(new CylinderGeometry(0.008, 0.024, 0.34 + (i % 3) * 0.07, 5).translate(0, 0.17, 0).rotateX(Math.sin(i * 2.4) * 0.42).rotateZ(Math.cos(i * 2.4) * 0.42).translate(k * 0.46, 0.2, 0.08), i % 4 === 0 ? '#7f8fb0' : LEAF))],
  bowl: (k) => [cyl(0.17, 0.12, 0.075, k * 0.44, 0.04, 0.14, TIN, 12), cyl(0.145, 0.145, 0.012, k * 0.44, 0.076, 0.14, '#d9cfbd', 12)],
  chime: (k) => [box(0.4, 0.03, 0.03, k * 0.2, 1.72, 0.04, IRON), ...Array.from({ length: 4 }, (_, i) => [cyl(0.004, 0.004, 0.18 + (i % 2) * 0.08, k * (0.1 + i * 0.09), 1.62 - (i % 2) * 0.04, 0.04, CORD, 4), part(at(new BoxGeometry(0.05, 0.13, 0.014).rotateY(i), k * (0.1 + i * 0.09), 1.46 - (i % 2) * 0.08, 0.04), GLASS[i % 3]!)]).flat()],
};

/** A post, its arm with the hook, the cord down its front, a slip of paper for every name. */
function postGeometry(p: CordPost, i: number): G[] {
  const out: G[] = [
    cyl(0.05, 0.07, 2.2, 0, 1.1, 0, i % 2 === 0 ? WOOD : '#54433a', 7), box(0.05, 0.05, HOMEWARD_LOOK.armM + 0.1, 0, 2.08, HOMEWARD_LOOK.armM / 2, WOOD), part(at(new TorusGeometry(0.03, 0.008, 4, 8), 0, 2.03, HOMEWARD_LOOK.armM), IRON),
    cyl(0.011, 0.011, 1.05, 0, 1.4, 0.078, CORD, 5),
  ];
  const slips = 4 + ((i * 5) % 4);
  for (let k = 0; k < slips; k++) {
    const y = 1.86 - k * (0.92 / slips); const s = k % 2 === 0 ? 1 : -1; const tilt = ((i * 7 + k * 3) % 5 - 2) * 0.07;
    out.push(part(new BoxGeometry(0.17, 0.075, 0.008).rotateZ(tilt).translate(s * 0.095, y, 0.092), PAPER[(i + k) % 4]!), part(new BoxGeometry(0.1, 0.014, 0.004).rotateZ(tilt).translate(s * 0.095, y, 0.098), INK));
  }
  // on the eldest slip of the house with the thatch somebody has drawn a bird
  if (p.id === 'thatch') out.push(part(new BoxGeometry(0.2, 0.1, 0.008).translate(-0.02, 0.86, 0.095), '#b9a67c'), part(new SphereGeometry(0.022, 6, 5).scale(1.4, 1, 0.2).translate(-0.05, 0.865, 0.101), INK), part(new BoxGeometry(0.03, 0.006, 0.004).rotateZ(0.6).translate(-0.085, 0.875, 0.101), INK));
  // what hangs has a side of its own; what stands goes left, right, and then in front
  let stood = 0;
  for (const id of p.signs) {
    if (id === 'bell' || id === 'chime') { out.push(...SIGNS[id]!(id === 'bell' ? -1 : 1)); continue; }
    const k = [-1, 1, 0][stood++] ?? 0; const gs = SIGNS[id]?.(k) ?? [];
    for (const g of gs) out.push(k === 0 ? at(g, 0, 0, 0.5) : g);
  }
  for (const g of out) at(g.rotateY(p.yaw), p.x, p.y, p.z);
  return out;
}

function hookGeometry(h: { readonly x: number; readonly y: number; readonly z: number }): G[] {
  const A = HOMEWARD_LOOK.armM;
  const out = [cyl(0.05, 0.075, 2.25, 0, 1.12, 0, IRON, 7), box(0.045, 0.045, A + 0.08, 0, 2.08, A / 2, IRON), part(at(new TorusGeometry(0.035, 0.009, 4, 8), 0, 2.03, A), IRON), cyl(0.2, 0.26, 0.16, 0, 0.06, 0, STONE, 9)];
  for (const g of out) at(g, h.x, h.y, h.z);
  return out;
}

/** The lantern, its middle at the origin: six iron ribs round a pane of wax that shines or does not. */
function lanternGeometry(lit: boolean): G {
  const out: G[] = [part(new CylinderGeometry(0.085, 0.105, 0.25, 6), lit ? WAX : WAX_OUT, lit ? 3 : 0), cyl(0.03, 0.15, 0.1, 0, 0.18, 0, IRON, 6), cyl(0.13, 0.13, 0.03, 0, -0.14, 0, IRON, 6), part(at(new TorusGeometry(0.06, 0.009, 4, 10), 0, 0.29, 0), IRON)];
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; out.push(cyl(0.007, 0.007, 0.27, Math.cos(a) * 0.115, 0, Math.sin(a) * 0.115, IRON, 4)); }
  // the slip that hangs from it, with nothing on it that anybody can read
  out.push(cyl(0.003, 0.003, 0.12, 0.09, -0.2, 0, CORD, 4), box(0.05, 0.1, 0.006, 0.09, -0.3, 0, PAPER[0]));
  const g = mergeGeometries(out); for (const p of out) p.dispose();
  if (g === null) throw new Error('@ewa/render: the lantern did not merge');
  return g;
}

interface Lamp { readonly mesh: Mesh; on: boolean; lit: boolean; k: number; x: number; y: number; z: number; ground: number; walk: number }

export class HomewardFx {
  readonly root = new Group();
  private place: Mesh | null = null;
  private posts = new Map<string, CordPost>();
  private hookAt: { readonly x: number; readonly y: number; readonly z: number } | null = null;
  private readonly litG = lanternGeometry(true); private readonly outG = lanternGeometry(false);
  /** own, hook, two on their doors, then the others' */
  private readonly lamps: Lamp[];
  private readonly glow: Mesh; private readonly gPos: BufferAttribute; private readonly gCol: BufferAttribute;
  private t = 0;

  /** `solid`: the thrown orbs' material; `air`: the bells' (cards that glow). */
  constructor(private readonly solid: Material, air: Material) {
    this.root.name = 'ewa:homeward'; this.root.visible = false;
    this.lamps = Array.from({ length: 4 + HOMEWARD_LOOK.others }, () => { const mesh = new Mesh(this.outG, solid); mesh.castShadow = false; mesh.visible = false; this.root.add(mesh); return { mesh, on: false, lit: false, k: 0, x: 0, y: 0, z: 0, ground: 0, walk: 0 }; });
    const quads = this.lamps.length * 2; const g = new BufferGeometry(); const uv = new Float32Array(quads * 8); const idx: number[] = [];
    for (let q = 0; q < quads; q++) { uv.set([0, 0, 1, 0, 0, 1, 1, 1], q * 8); idx.push(q * 4, q * 4 + 1, q * 4 + 2, q * 4 + 2, q * 4 + 1, q * 4 + 3); }
    this.gPos = new BufferAttribute(new Float32Array(quads * 12), 3); this.gCol = new BufferAttribute(new Float32Array(quads * 16), 4); this.gPos.setUsage(DynamicDrawUsage); this.gCol.setUsage(DynamicDrawUsage);
    g.setAttribute('position', this.gPos); g.setAttribute('aTint', this.gCol); g.setAttribute('uv', new BufferAttribute(uv, 2)); g.setAttribute('aKind', new BufferAttribute(new Float32Array(quads * 4).fill(1), 1)); g.setIndex(idx);
    this.glow = new Mesh(g, air); this.glow.name = 'ewa:homeward:glow'; this.glow.frustumCulled = false; this.glow.castShadow = false; this.glow.receiveShadow = false; this.glow.layers.set(LAYERS.fx); this.glow.renderOrder = 8;
    this.root.add(this.glow);
  }

  /** The zone has it (null: not this one). */
  set(posts: readonly CordPost[], hook: { readonly x: number; readonly y: number; readonly z: number } | null): void {
    if (this.place !== null) { forget(this.place); this.place.removeFromParent(); this.place.geometry.dispose(); this.place = null; }
    for (const l of this.lamps) { l.on = false; l.k = 0; l.mesh.visible = false; }
    this.posts = new Map(posts.map((p) => [p.id, p])); this.hookAt = hook; this.root.visible = hook !== null;
    if (hook === null) return;
    const parts = [...posts.flatMap((p, i) => postGeometry(p, i)), ...hookGeometry(hook)];
    const g = mergeGeometries(parts); for (const p of parts) p.dispose();
    if (g === null) throw new Error('@ewa/render: the cords did not merge');
    this.place = new Mesh(g, this.solid); this.place.castShadow = true; this.place.receiveShadow = true; this.place.name = 'ewa:homeward:posts'; this.root.add(this.place);
  }

  private put(i: number, on: boolean, x: number, y: number, z: number, ground: number, lit: boolean): void {
    const l = this.lamps[i]; if (l === undefined) return;
    if (!on) { l.on = false; return; }
    // the sway of a hand goes with the way it went
    if (l.on) l.walk += Math.min(0.5, Math.hypot(x - l.x, z - l.z)); else l.k = lit ? 1 : 0;
    l.on = true; l.lit = lit; l.x = x; l.y = y; l.z = z; l.ground = ground;
  }

  /** The lantern behind the player: its place on the ground (null: there is none). */
  own(l: LanternAt | null): void { if (l === null) this.put(0, false, 0, 0, 0, 0, false); else this.put(0, true, l.x, l.y + HOMEWARD_LOOK.handM, l.z, l.y, l.lit); }
  /** One hangs on the hook by the gate, burning or not (null: it is out). */
  hook(lit: boolean | null): void { const h = this.hookAt; if (h === null || lit === null) this.put(1, false, 0, 0, 0, 0, false); else this.put(1, true, h.x, h.y + HOMEWARD_LOOK.hungM, h.z + HOMEWARD_LOOK.armM, h.y, lit); }
  /** Lanterns that are home, on the cords of these doors (the first two). */
  hung(doors: readonly string[], lit = true): void {
    for (let i = 0; i < 2; i++) {
      const p = this.posts.get(doors[i] ?? ''); const A = HOMEWARD_LOOK.armM;
      if (p === undefined) this.put(2 + i, false, 0, 0, 0, 0, false); else this.put(2 + i, true, p.x + Math.sin(p.yaw) * A, p.y + HOMEWARD_LOOK.hungM, p.z + Math.cos(p.yaw) * A, p.y, lit);
    }
  }
  /** The `i`th of the lanterns behind other people (null: none). */
  other(i: number, l: LanternAt | null): void { if (i >= HOMEWARD_LOOK.others) return; if (l === null) this.put(4 + i, false, 0, 0, 0, 0, false); else this.put(4 + i, true, l.x, l.y + HOMEWARD_LOOK.handM, l.z, l.y, l.lit); }

  update(dtS: number, camera: PerspectiveCamera, daylight: number): void {
    if (!this.root.visible) return;
    const dt = Math.min(0.1, Math.max(0, dtS)); this.t += dt; const dark = 1 - Math.min(1, Math.max(0, daylight));
    const p = this.gPos.array as Float32Array; const c = this.gCol.array as Float32Array; const cx = camera.position.x; const cy = camera.position.y; const cz = camera.position.z;
    for (let i = 0; i < this.lamps.length; i++) {
      const l = this.lamps[i]!; const step = dt / HOMEWARD_LOOK.warmS;
      l.k = l.on && l.lit ? Math.min(1, l.k + step) : Math.max(0, l.k - step);
      l.mesh.visible = l.on;
      if (l.on) {
        // carried ones rise and fall with the steps; the ones on a hook hang still, or nearly
        const carried = i === 0 || i >= 4; const s = Math.sin(l.walk * 4.4); const drift = Math.sin(this.t * 1.1 + i * 2);
        l.mesh.geometry = l.k > 0.5 ? this.litG : this.outG;
        l.mesh.position.set(l.x, l.y + (carried ? Math.abs(s) * 0.045 + drift * 0.012 : 0), l.z);
        l.mesh.rotation.set(carried ? s * 0.09 : drift * 0.02, i * 1.3, carried ? drift * 0.05 : drift * 0.03);
      }
      const q = i * 2;
      if (!l.on || l.k <= 0) { p.fill(0, q * 12, q * 12 + 24); c.fill(0, q * 16, q * 16 + 32); continue; }
      const y = l.mesh.position.y; const f = l.k * (1 + 0.05 * Math.sin(this.t * 9 + i * 3) + 0.03 * Math.sin(this.t * 23 + i));
      const dx = cx - l.x; const dz = cz - l.z; const h = Math.hypot(dx, dz) || 1; const rx = dz / h; const rz = -dx / h; const r = 0.42 + 0.3 * dark + Math.hypot(h, cy - y) * 0.012 * dark; const w = 2.6; const gy = l.ground + 0.05;
      // close before the lens the card would lie over the whole picture and everybody in it
      const near = Math.min(1, Math.max(HOMEWARD_LOOK.nearK, (Math.hypot(h, cy - y) - 0.8) / HOMEWARD_LOOK.nearM));
      const o = q * 12;
      p[o] = l.x - rx * r; p[o + 1] = y - r; p[o + 2] = l.z - rz * r; p[o + 3] = l.x + rx * r; p[o + 4] = y - r; p[o + 5] = l.z + rz * r; p[o + 6] = l.x - rx * r; p[o + 7] = y + r; p[o + 8] = l.z - rz * r; p[o + 9] = l.x + rx * r; p[o + 10] = y + r; p[o + 11] = l.z + rz * r;
      p[o + 12] = l.x - w; p[o + 13] = gy; p[o + 14] = l.z - w; p[o + 15] = l.x + w; p[o + 16] = gy; p[o + 17] = l.z - w; p[o + 18] = l.x - w; p[o + 19] = gy; p[o + 20] = l.z + w; p[o + 21] = l.x + w; p[o + 22] = gy; p[o + 23] = l.z + w;
      for (let k = 0; k < 8; k++) { const j = q * 16 + k * 4; const low = k >= 4; c[j] = (low ? 1.1 : 2) * f; c[j + 1] = (low ? 0.68 : 1.3) * f; c[j + 2] = (low ? 0.32 : 0.66) * f; c[j + 3] = (low ? 0.36 * dark : (0.1 + 0.55 * dark) * near) * l.k; }
    }
    this.gPos.needsUpdate = true; this.gCol.needsUpdate = true;
  }

  /** Lanterns there are, and those that burn (tests, inspection). */
  counts(): { readonly lanterns: number; readonly lit: number } { return { lanterns: this.lamps.filter((l) => l.on).length, lit: this.lamps.filter((l) => l.on && l.k >= 1).length }; }

  dispose(): void { this.set([], null); this.litG.dispose(); this.outG.dispose(); this.glow.geometry.dispose(); this.root.removeFromParent(); }
}
