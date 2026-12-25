/**
 * World effects: the bells of Skyrend (SPEC §3.28, §10.7.13; IMPLEMENTATION-NOTES "The bells of Skyrend"). Eight tall poles with a bronze bell on each, a
 * knitted sock over every bell until somebody pulls it off, a lamp under it once somebody lights it, a long streamer on every pole that lies in the
 * wind and turns with it, a perch with a board, and for a flier the wind itself: pale streaks going its way and a ring of moving air round each bell
 * that is still to be rung.
 *
 * The client says where things stand and what state they are in (`set`, `state`, `wind`, `targets`); nothing here knows the rules. The solid parts wear
 * the thrown orbs' material (vertex colours and a glow per vertex), the air is one overlay material: one new program, and hidden outside the town. No real
 * light: a lamp is glass that shines and a soft card. Written per frame without allocating.
 */
import {
  BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry, DoubleSide, DynamicDrawUsage, Float32BufferAttribute, Group, LatheGeometry, Mesh,
  MeshBasicNodeMaterial, NormalBlending, SphereGeometry, TorusGeometry, Vector2, Vector3,
} from 'three/webgpu';
import type { Material, Node, Object3D, PerspectiveCamera } from 'three/webgpu';
import { Fn, abs, attribute, length, mix, pow, smoothstep, varying, vec4 } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { forget } from '../forget.js';
import { LAYERS } from '../descriptors.js';
import { OVERLAY_ALPHA_CUT, overlayMrt } from '../sprites/overlayMrt.js';

/** Where a bell hangs: its pole's foot and the bell itself (world m). `size` 1 = a bell of 0.9 m. */
export interface BellSpot { readonly id: string; readonly x: number; readonly z: number; readonly foot: number; readonly y: number; readonly size: number }
export interface PerchSpot { readonly x: number; readonly z: number; readonly y: number; readonly yaw: number }
export type BellLook = 'sock' | 'bell' | 'lamp';

export const WIND_BELLS = Object.freeze({
  /** a streamer: its length and width (m), and its pieces */
  streamerM: 5.2, streamerW: 0.5, segs: 12,
  /** the streaks of wind round a flier: how many, the box they live in (m), their speed (m/s), length and width (m) */
  streaks: 34, boxM: 46, highM: 22, streakMps: 24, streakM: 6.5, streakW: 0.07,
  /** the ring of air round a bell to ring (m), its pieces */
  hoopM: 5, hoopSegs: 44,
  /** the turn of the wind takes this long to show (s) */
  turnS: 0.9,
});

const BRONZE = '#a9783c'; const BRONZE_DARK = '#6d4a26'; const WOOD = '#6a4a35'; const WOOD_PALE = '#8b6a4c'; const ROPE = '#cdbb96'; const IRON = '#3c3f46';
/** Eight socks, two wools each: what was left over that winter. */
const WOOL = [['#b23a35', '#f0e6d4'], ['#2f5f94', '#e8dcc4'], ['#d59a35', '#7a3b2e'], ['#8a4a78', '#ecd9d2'], ['#d9d0bd', '#b23a35'], ['#40566b', '#d59a35'], ['#a85a34', '#e8dcc4'], ['#b23a35', '#d59a35']] as const;
/** Sky, earth, fire, plum: no cream, which is snow from forty metres. */
const STREAMER = ['#2f5fa6', '#e09a2c', '#b0302c', '#6d3560'] as const;

const _c = new Color(); const _v = new Vector3(); const _s = new Vector3(); const _d = new Vector3();

/** A part with the four attributes the shared material reads. `glow`: how much of its own light it has. */
function part(g: BufferGeometry, hex: string, glow = 0, stripe?: { readonly hex: string; readonly every: number }): BufferGeometry {
  const p = g.index !== null ? g.toNonIndexed() : g;
  p.deleteAttribute('uv');
  const n = p.getAttribute('position').count;
  const col = new Float32Array(n * 3); const gl = new Float32Array(n).fill(glow);
  const pos = p.getAttribute('position');
  for (let i = 0; i < n; i++) {
    // whole faces, so a stripe has an edge
    const f = i - (i % 3); const y = (pos.getY(f) + pos.getY(f + 1) + pos.getY(f + 2)) / 3;
    _c.set(stripe !== undefined && ((Math.floor(y / stripe.every) % 2) + 2) % 2 === 1 ? stripe.hex : hex);
    col[i * 3] = _c.r; col[i * 3 + 1] = _c.g; col[i * 3 + 2] = _c.b;
  }
  p.setAttribute('color', new Float32BufferAttribute(col, 3));
  p.setAttribute('ewaGlow', new Float32BufferAttribute(gl, 1));
  return p;
}
const at = (g: BufferGeometry, x: number, y: number, z: number): BufferGeometry => g.translate(x, y, z);

/** The bell, hanging from its own origin: crown, shoulder, waist, lip and a clapper. */
function bellGeometry(): BufferGeometry {
  const prof = [[0.001, -0.08], [0.1, -0.09], [0.2, -0.15], [0.25, -0.28], [0.27, -0.5], [0.33, -0.72], [0.45, -0.88], [0.47, -0.93], [0.4, -0.93], [0.29, -0.74], [0.2, -0.3]].map(([x, y]) => new Vector2(x, y));
  return mergeGeometries([
    part(new LatheGeometry(prof, 20), BRONZE, 0.05),
    part(at(new TorusGeometry(0.34, 0.022, 6, 24).rotateX(Math.PI / 2), 0, -0.7, 0), BRONZE_DARK),
    part(at(new TorusGeometry(0.262, 0.018, 6, 20).rotateX(Math.PI / 2), 0, -0.34, 0), BRONZE_DARK),
    part(at(new TorusGeometry(0.07, 0.025, 6, 10), 0, -0.03, 0), IRON),
    part(at(new CylinderGeometry(0.012, 0.012, 0.7, 5), 0, -0.55, 0), IRON),
    part(at(new SphereGeometry(0.075, 8, 6), 0, -0.93, 0), IRON),
  ])!;
}

/** A sock: ribbed cuff over the crown, a belly over the bell, a toe that hangs, and a bobble. */
function sockGeometry(a: string, b: string): BufferGeometry {
  const prof = [[0.001, 0.02], [0.17, 0.03], [0.2, -0.06], [0.17, -0.12], [0.3, -0.24], [0.36, -0.45], [0.42, -0.7], [0.53, -0.92], [0.5, -1.08], [0.3, -1.24], [0.12, -1.34], [0.001, -1.36]].map(([x, y]) => new Vector2(x, y));
  return mergeGeometries([
    part(new LatheGeometry(prof, 12), a, 0.03, { hex: b, every: 0.17 }),
    part(at(new SphereGeometry(0.13, 8, 6), 0, -1.45, 0), b, 0.03),
  ])!;
}

/** The lamp that hangs under a bell's lip: a little roof, four posts and a pane. */
function lampGeometry(): BufferGeometry {
  const posts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => part(at(new BoxGeometry(0.04, 0.46, 0.04), x! * 0.18, -1.36, z! * 0.18), IRON));
  return mergeGeometries([
    part(at(new CylinderGeometry(0.02, 0.02, 0.16, 5), 0, -1.02, 0), IRON),
    part(at(new CylinderGeometry(0.05, 0.31, 0.16, 4).rotateY(Math.PI / 4), 0, -1.1, 0), IRON),
    part(at(new BoxGeometry(0.42, 0.05, 0.42), 0, -1.6, 0), IRON),
    part(at(new BoxGeometry(0.31, 0.4, 0.31), 0, -1.37, 0), '#ffb35c', 3.4),
    ...posts,
  ])!;
}

/** The poles with their arms and stays, the perch and its board: they never move, so they are one draw. */
function postsGeometry(spots: readonly BellSpot[], perch: PerchSpot | null): BufferGeometry {
  const out: BufferGeometry[] = [];
  for (const b of spots) {
    const top = b.y + 0.35; const h = top - b.foot + 0.6;
    // the pole stands beside its bell, the arm reaches over it
    out.push(part(at(new CylinderGeometry(0.09, 0.15, h, 7), b.x - 1.05 * b.size, b.foot - 0.6 + h / 2, b.z), WOOD));
    out.push(part(at(new BoxGeometry(1.75 * b.size, 0.14, 0.14), b.x - 0.35 * b.size, top - 0.08, b.z), WOOD_PALE));
    out.push(part(at(new BoxGeometry(0.09, 0.95, 0.09).rotateZ(-0.8), b.x - 0.72 * b.size, top - 0.42, b.z), WOOD));
    out.push(part(at(new CylinderGeometry(0.02, 0.02, 0.32, 5), b.x, b.y + 0.12, b.z), ROPE));
    for (const [r, y] of [[0.115, 0.8], [0.11, 1.15]] as const) out.push(part(at(new TorusGeometry(r, 0.03, 5, 9).rotateX(Math.PI / 2), b.x - 1.05 * b.size, top - y, b.z), ROPE));
    // three stays to the ground, so a pole this tall is believed
    if (b.size <= 1) for (let k = 0; k < 3; k++) {
      const a = k * 2.094 + 0.5; const up = h * 0.62; const o = h * 0.2; const l = Math.hypot(up, o);
      const g = new CylinderGeometry(0.014, 0.014, l, 4); g.rotateZ(Math.atan2(o, up)); g.rotateY(-a);
      out.push(part(at(g, b.x - 1.05 + (Math.cos(a) * o) / 2, b.foot - 0.6 + up / 2, b.z + (Math.sin(a) * o) / 2), ROPE));
    }
  }
  if (perch !== null) {
    const p: BufferGeometry[] = [
      part(at(new CylinderGeometry(0.1, 0.13, 1.7, 7), 0, 0.75, 0), WOOD),
      part(at(new CylinderGeometry(0.075, 0.075, 2.3, 7).rotateZ(Math.PI / 2), 0, 1.55, 0), WOOD_PALE),
      part(at(new TorusGeometry(0.1, 0.035, 5, 10).rotateY(Math.PI / 2), -0.62, 1.55, 0), ROPE),
      part(at(new TorusGeometry(0.1, 0.035, 5, 10).rotateY(Math.PI / 2), 0.62, 1.55, 0), ROPE),
      // the board of names
      part(at(new BoxGeometry(0.09, 1.7, 0.09), 1.9, 0.8, 0), WOOD), part(at(new BoxGeometry(0.09, 1.7, 0.09), 2.9, 0.8, 0), WOOD),
      part(at(new BoxGeometry(1.3, 0.95, 0.07), 2.4, 1.3, 0.05), WOOD_PALE), part(at(new BoxGeometry(1.12, 0.76, 0.02), 2.4, 1.3, 0.095), '#2c3038'),
      part(at(new BoxGeometry(1.5, 0.08, 0.3), 2.4, 1.83, 0.05), WOOD),
    ];
    for (let i = 0; i < 6; i++) p.push(part(at(new BoxGeometry(0.5 + ((i * 37) % 5) * 0.09, 0.035, 0.012), 2.32, 1.57 - i * 0.105, 0.11), i === 0 ? '#e2b04a' : '#d8d2c2'));
    const g = mergeGeometries(p)!; g.rotateY(perch.yaw); g.translate(perch.x, perch.y, perch.z);
    out.push(g);
  }
  return mergeGeometries(out)!;
}

interface View {
  readonly s: BellSpot; readonly swing: Group; readonly bell: Mesh; readonly sock: Mesh; readonly lamp: Mesh;
  look: BellLook;
  /** how hard it swings, where in the swing, and how long since the sock came off (s; -1 = it has not, or long ago) */
  amp: number; ph: number; fall: number;
  /** the ring of air: 0..1 shown, wanted */
  hoop: number; want: number;
}

export class WindBells {
  readonly root = new Group();
  readonly air: MeshBasicNodeMaterial;
  private views: View[] = [];
  private posts: Mesh | null = null;
  private readonly bellGeo = bellGeometry(); private readonly lampGeo = lampGeometry(); private readonly sockGeos: BufferGeometry[] = [];
  private readonly cloth: Mesh; private readonly clothPos: BufferAttribute; private readonly clothNor: BufferAttribute;
  private readonly fx: Mesh; private readonly fxPos: BufferAttribute; private readonly fxCol: BufferAttribute;
  private readonly seeds: Float32Array;
  private t = 0;
  /** which way the wind blows along x: the sign wanted, and where the turn is now (-1..1) */
  private to = -1; private dir = -1;
  private flier = false; private fx0 = 0; private fy0 = 0; private fz0 = 0; private fliers = 0; private travel = 0;
  private dark = 0;

  /** `solid`: the vertex-coloured material of the thrown orbs. */
  constructor(private readonly solid: Material, private readonly max = 8) {
    this.root.name = 'ewa:windbells';
    this.root.visible = false;
    // the streamers: one mesh, two faces a side
    const W = WIND_BELLS; const per = W.segs * 12;
    const cloth = new BufferGeometry();
    this.clothPos = new BufferAttribute(new Float32Array(max * per * 3), 3); this.clothNor = new BufferAttribute(new Float32Array(max * per * 3), 3);
    this.clothPos.setUsage(DynamicDrawUsage); this.clothNor.setUsage(DynamicDrawUsage);
    const col = new Float32Array(max * per * 3);
    for (let i = 0; i < max; i++) for (let k = 0; k < W.segs; k++) {
      _c.set(STREAMER[Math.floor(k / 3) % STREAMER.length]!);
      for (let v = 0; v < 12; v++) { const o = ((i * W.segs + k) * 12 + v) * 3; col[o] = _c.r; col[o + 1] = _c.g; col[o + 2] = _c.b; }
    }
    cloth.setAttribute('position', this.clothPos); cloth.setAttribute('normal', this.clothNor);
    cloth.setAttribute('color', new BufferAttribute(col, 3)); cloth.setAttribute('ewaGlow', new BufferAttribute(new Float32Array(max * per).fill(0.06), 1));
    this.cloth = new Mesh(cloth, solid); this.cloth.name = 'ewa:windbells:cloth'; this.cloth.frustumCulled = false; this.cloth.castShadow = false;
    // the air: the streaks, the rings, the lamps' cards
    const quads = W.streaks + max * W.hoopSegs + max;
    const g = new BufferGeometry(); const uv = new Float32Array(quads * 8); const idx: number[] = []; const kind = new Float32Array(quads * 4);
    for (let q = 0; q < quads; q++) {
      uv.set([0, 0, 1, 0, 0, 1, 1, 1], q * 8); idx.push(q * 4, q * 4 + 1, q * 4 + 2, q * 4 + 2, q * 4 + 1, q * 4 + 3);
      kind.fill(q >= W.streaks + max * W.hoopSegs ? 1 : q >= W.streaks ? 0.5 : 0, q * 4, q * 4 + 4);
    }
    this.fxPos = new BufferAttribute(new Float32Array(quads * 12), 3); this.fxCol = new BufferAttribute(new Float32Array(quads * 16), 4);
    this.fxPos.setUsage(DynamicDrawUsage); this.fxCol.setUsage(DynamicDrawUsage);
    g.setAttribute('position', this.fxPos); g.setAttribute('aTint', this.fxCol); g.setAttribute('uv', new BufferAttribute(uv, 2)); g.setAttribute('aKind', new BufferAttribute(kind, 1)); g.setIndex(idx);
    this.air = this.buildAir();
    this.fx = new Mesh(g, this.air); this.fx.name = 'ewa:windbells:air'; this.fx.frustumCulled = false; this.fx.castShadow = false; this.fx.receiveShadow = false;
    this.fx.layers.set(LAYERS.fx); this.fx.renderOrder = 8;
    this.seeds = new Float32Array(W.streaks * 3);
    for (let i = 0, s = 0x5c1e; i < this.seeds.length; i++) { s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff; this.seeds[i] = s / 0x7fffffff; }
    this.root.add(this.cloth, this.fx);
  }

  /** A zone's bells (empty: a zone without any, all hidden). */
  set(spots: readonly BellSpot[], perch: PerchSpot | null): void {
    for (const v of this.views) { forget(v.swing); v.swing.removeFromParent(); }
    if (this.posts !== null) { forget(this.posts); this.posts.removeFromParent(); this.posts.geometry.dispose(); this.posts = null; }
    this.views = [];
    this.root.visible = spots.length > 0;
    this.flier = false; this.fliers = 0;
    if (spots.length === 0) return;
    this.posts = new Mesh(postsGeometry(spots, perch), this.solid);
    this.posts.castShadow = true; this.posts.receiveShadow = true; this.posts.name = 'ewa:windbells:posts';
    this.root.add(this.posts);
    spots.slice(0, this.max).forEach((s, i) => {
      const swing = new Group(); swing.position.set(s.x, s.y, s.z); swing.scale.setScalar(s.size);
      const w = WOOL[i % WOOL.length]!;
      const mk = (g: BufferGeometry, on: boolean): Mesh => { const m = new Mesh(g, this.solid); m.castShadow = on; m.visible = false; swing.add(m); return m; };
      const v: View = { s, swing, bell: mk(this.bellGeo, true), sock: mk((this.sockGeos[i] ??= sockGeometry(w[0], w[1])), true), lamp: mk(this.lampGeo, false), look: 'bell', amp: 0, ph: i * 1.7, fall: -1, hoop: 0, want: 0 };
      this.root.add(swing); this.views.push(v); this.apply(v);
    });
  }

  /** What a bell wears. A sock that comes off falls. */
  state(id: string, look: BellLook): void {
    const v = this.views.find((q) => q.s.id === id);
    if (v === undefined || v.look === look) return;
    if (v.look === 'sock') v.fall = 0;
    v.look = look;
    this.apply(v);
  }

  /** Strikes a bell: it swings hard and slows down. `k`: how hard. */
  ring(id: string, k = 1): void { const v = this.views.find((q) => q.s.id === id); if (v !== undefined) { v.amp = Math.max(v.amp, 0.75 * k); v.ph = 0; } }

  /** Which way the wind blows along x (-1 west, 1 east): the streamers turn over, the bells stir. */
  wind(dir: -1 | 1): void { if (dir === this.to) return; this.to = dir; for (const v of this.views) v.amp = Math.max(v.amp, 0.16); }

  /** The bells that are still to ring get their ring of air (null: nobody is flying). */
  targets(ids: readonly string[] | null): void { for (const v of this.views) v.want = ids !== null && ids.includes(v.s.id) ? 1 : 0; }

  /** Somebody flies at (x, y, z): the wind is drawn round them. */
  fly(on: boolean, x = 0, y = 0, z = 0): void { this.flier = on; if (on) { this.fx0 = x; this.fy0 = y; this.fz0 = z; } }

  private apply(v: View): void { v.sock.visible = v.look === 'sock' || v.fall >= 0; v.bell.visible = v.look !== 'sock'; v.lamp.visible = v.look === 'lamp'; }

  update(dtS: number, camera: PerspectiveCamera, daylight: number): void {
    if (!this.root.visible) return;
    const dt = Math.min(0.1, Math.max(0, dtS));
    this.t += dt; this.dark = 1 - Math.min(1, Math.max(0, daylight));
    const step = (2 * dt) / WIND_BELLS.turnS;
    this.dir += Math.min(step, Math.max(-step, this.to - this.dir));
    for (const v of this.views) {
      v.ph += dt * 4.4 / Math.sqrt(v.s.size); v.amp *= Math.exp(-dt * 0.55); v.hoop += (v.want - v.hoop) * (1 - Math.exp(-dt * 5));
      const breeze = v.look === 'sock' ? 0.05 : 0.03;
      v.swing.rotation.z = Math.sin(v.ph) * v.amp - this.dir * breeze * (1 + 0.5 * Math.sin(this.t * 1.9 + v.ph));
      v.swing.rotation.x = Math.sin(this.t * 1.3 + v.s.x) * 0.02;
      if (v.fall >= 0) {
        // off it comes: up a little, over, and down on the wind
        v.fall += dt; const f = v.fall;
        v.sock.position.set(this.dir * 3.4 * f, 1.1 * f - 4.2 * f * f, 0.3 * f); v.sock.rotation.set(f * 1.7, f * 2.3, -this.dir * f * 3.2);
        const k = Math.max(0, 1 - Math.max(0, f - 1.1) / 0.8); v.sock.scale.setScalar(Math.max(0.001, k));
        if (f > 1.9) { v.fall = -1; v.sock.position.set(0, 0, 0); v.sock.rotation.set(0, 0, 0); v.sock.scale.setScalar(1); this.apply(v); }
      }
    }
    this.drawCloth();
    this.drawAir(dt, camera);
  }

  /** The streamers: a chain from the pole's top that hangs when the wind turns and lies on it when it blows. */
  private drawCloth(): void {
    const W = WIND_BELLS; const p = this.clothPos.array as Float32Array; const n = this.clothNor.array as Float32Array; const seg = W.streamerM / W.segs;
    let o = 0; const blow = Math.abs(this.dir); const s = this.dir < 0 ? -1 : 1;
    for (let i = 0; i < this.max; i++) {
      const v = this.views[i];
      if (v === undefined) { p.fill(0, o, o + W.segs * 36); o += W.segs * 36; continue; }
      let x = v.s.x - 1.05 * v.s.size; let y = v.s.y + 0.62; let z = v.s.z;
      for (let k = 0; k < W.segs; k++) {
        const f = k / W.segs; const wave = Math.sin(this.t * 7 - k * 0.85 + i * 2) * (0.12 + 0.4 * f) * (0.35 + 0.65 * blow);
        const droop = 0.22 + 1.25 * (1 - blow) + 0.12 * Math.sin(this.t * 2.3 + i);
        const nx = x + s * Math.cos(droop) * seg; const ny = y - Math.sin(droop) * seg + wave * 0.16; const nz = z + wave * seg * 0.9;
        const w0 = W.streamerW * (1 - 0.35 * f) * 0.5; const w1 = W.streamerW * (1 - 0.35 * (f + 1 / W.segs)) * 0.5;
        o = quad(p, n, o, x, y, z, nx, ny, nz, w0, w1);
        x = nx; y = ny; z = nz;
      }
    }
    this.clothPos.needsUpdate = true; this.clothNor.needsUpdate = true;
  }

  private drawAir(dt: number, camera: PerspectiveCamera): void {
    const W = WIND_BELLS; const p = this.fxPos.array as Float32Array; const c = this.fxCol.array as Float32Array;
    const cx = camera.position.x; const cy = camera.position.y; const cz = camera.position.z;
    this.fliers += ((this.flier ? 1 : 0) - this.fliers) * (1 - Math.exp(-dt * 3));
    this.travel += this.dir * W.streakMps * dt;
    let q = 0;
    const put = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, w: number, r: number, g: number, b: number, a: number): void => {
      // a ribbon from a to b, turned to the camera
      _d.set(bx - ax, by - ay, bz - az); _v.set(cx - ax, cy - ay, cz - az); _s.crossVectors(_d, _v); const l = _s.length() || 1; _s.multiplyScalar((w * 0.5) / l);
      const i = q * 12; p[i] = ax - _s.x; p[i + 1] = ay - _s.y; p[i + 2] = az - _s.z; p[i + 3] = ax + _s.x; p[i + 4] = ay + _s.y; p[i + 5] = az + _s.z;
      p[i + 6] = bx - _s.x; p[i + 7] = by - _s.y; p[i + 8] = bz - _s.z; p[i + 9] = bx + _s.x; p[i + 10] = by + _s.y; p[i + 11] = bz + _s.z;
      for (let k = 0; k < 4; k++) { const j = (q * 4 + k) * 4; c[j] = r; c[j + 1] = g; c[j + 2] = b; c[j + 3] = a; }
      q++;
    };
    const lit = 1 - 0.55 * this.dark; const blow = Math.abs(this.dir);
    for (let i = 0; i < W.streaks; i++) {
      const sx = this.seeds[i * 3]!; const sy = this.seeds[i * 3 + 1]!; const sz = this.seeds[i * 3 + 2]!; const box = W.boxM;
      const mod = (v: number): number => ((v % box) + box) % box;
      const x = this.fx0 + mod(sx * box + this.travel * (0.8 + 0.4 * sy) - this.fx0) - box / 2; const z = this.fz0 + mod(sz * box - this.fz0) - box / 2;
      const y = this.fy0 + (sy - 0.42) * W.highM + Math.sin(this.t * 0.8 + sx * 20) * 0.4;
      const far = Math.min(1, Math.max(0, (1 - Math.abs(x - this.fx0) / (box / 2)) * 4)) * Math.min(1, Math.max(0, (1 - Math.abs(z - this.fz0) / (box / 2)) * 4));
      const a = this.fliers * far * blow * (0.35 + 0.4 * sz); const len = W.streakM * (0.6 + 0.8 * sx) * (this.dir < 0 ? -1 : 1);
      put(x, y, z, x + len, y + 0.15, z, W.streakW * (1 + sz), lit, lit, lit * 1.02, a);
    }
    for (let i = 0; i < this.max; i++) {
      const v = this.views[i];
      // the ring stands upright and faces whoever looks
      const h = v?.hoop ?? 0; const yaw = v === undefined ? 0 : Math.atan2(cx - v.s.x, cz - v.s.z); const ex = Math.cos(yaw); const ez = -Math.sin(yaw);
      for (let k = 0; k < W.hoopSegs; k++) {
        if (v === undefined || h < 0.01) { q = blank(p, c, q); continue; }
        const g = k / W.hoopSegs; const g1 = (k + 1.15) / W.hoopSegs; const spin = this.t * 0.9 * (this.dir < 0 ? -1 : 1);
        // two strands that slip past each other, brighter where the air runs
        const strand = k % 2; const run = 0.5 + 0.5 * Math.sin((g * 3 + (strand === 0 ? -1 : 1) * this.t * 0.7) * Math.PI * 2);
        const r = (W.hoopM * (strand === 0 ? 0.86 : 0.98) + Math.sin(this.t * 2 + g * 12) * 0.12) * (0.55 + 0.45 * h); const cyy = v.s.y - 0.45 * v.s.size;
        const a0 = g * Math.PI * 2 + spin; const a1 = g1 * Math.PI * 2 + spin + 0.1;
        put(v.s.x + ex * Math.cos(a0) * r, cyy + Math.sin(a0) * r, v.s.z + ez * Math.cos(a0) * r, v.s.x + ex * Math.cos(a1) * r, cyy + Math.sin(a1) * r, v.s.z + ez * Math.cos(a1) * r,
          0.26 + 0.2 * run, lit, lit * 0.98, lit * 0.93, h * (0.3 + 0.6 * run));
      }
    }
    for (let i = 0; i < this.max; i++) {
      const v = this.views[i];
      if (v === undefined || v.look !== 'lamp') { q = blank(p, c, q); continue; }
      const y = v.s.y - 1.37 * v.s.size; const d = Math.hypot(cx - v.s.x, cy - y, cz - v.s.z);
      // a card that never shrinks to nothing: a lamp is a star from across the town
      const r = (0.55 + 0.35 * this.dark) * v.s.size + d * 0.017 * this.dark; const flick = 1 + 0.05 * Math.sin(this.t * 9 + i * 3) + 0.04 * Math.sin(this.t * 14.3 + i);
      put(v.s.x, y - r, v.s.z, v.s.x, y + r, v.s.z, r * 2, 2.2 * flick, 1.35 * flick, 0.62 * flick, 0.14 + 0.62 * this.dark);
    }
    this.fxPos.needsUpdate = true; this.fxCol.needsUpdate = true;
  }

  private buildAir(): MeshBasicNodeMaterial {
    const m = new MeshBasicNodeMaterial();
    const uv = varying(attribute('uv', 'vec2') as unknown as Node<'vec2'>); const tint = varying(attribute('aTint', 'vec4') as unknown as Node<'vec4'>); const kind = varying(attribute('aKind', 'float') as unknown as Node<'float'>);
    m.colorNode = Fn(() => {
      const across = smoothstep(0, 0.5, uv.x).mul(smoothstep(1, 0.5, uv.x));
      const ends = smoothstep(0, 0.35, uv.y).mul(smoothstep(1, 0.65, uv.y));
      const r = length(uv.sub(0.5).mul(2)).clamp(0, 1);
      const card = pow(abs(r.oneMinus()), 2.2);
      // a streak fades at both ends, the pieces of a ring lie end to end, a lamp's card is round
      const shape = mix(mix(across.mul(ends), across, kind.mul(2).clamp(0, 1)), card, kind.sub(0.5).mul(2).clamp(0, 1));
      return vec4(tint.xyz, tint.w.mul(shape));
    })() as unknown as Node<'vec4'>;
    m.transparent = true; m.blending = NormalBlending; m.depthWrite = false; m.depthTest = true; m.side = DoubleSide; m.fog = false;
    m.mrtNode = overlayMrt(true); m.alphaTest = OVERLAY_ALPHA_CUT; m.name = 'ewa:windbells-air'; m.userData = { ewaClass: 'fx' };
    return m;
  }

  /** Only the air is a program of its own; the rest wears the orbs'. Nobody flies in the first seconds. */
  warmupObjects(): Object3D[] { const m = new Mesh(this.fx.geometry, this.air); m.userData.ewaCompileDeferred = true; return [m]; }

  dispose(): void {
    this.set([], null);
    this.bellGeo.dispose(); this.lampGeo.dispose(); for (const g of this.sockGeos) g?.dispose();
    this.cloth.geometry.dispose(); this.fx.geometry.dispose(); this.air.dispose();
    this.root.removeFromParent();
  }
}

function blank(p: Float32Array, c: Float32Array, q: number): number { p.fill(0, q * 12, q * 12 + 12); c.fill(0, q * 16, q * 16 + 16); return q + 1; }

/** Two triangles and their backs from (x, y, z) to (X, Y, Z), upright, `w0` and `w1` half as wide. */
function quad(p: Float32Array, n: Float32Array, o: number, x: number, y: number, z: number, X: number, Y: number, Z: number, w0: number, w1: number): number {
  const dx = X - x; const dz = Z - z; const l = Math.hypot(dx, dz) || 1; const nx = -dz / l; const nz = dx / l;
  const tri = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, cx: number, cy: number, cz: number, s: number): void => {
    p[o] = ax; p[o + 1] = ay; p[o + 2] = az; p[o + 3] = bx; p[o + 4] = by; p[o + 5] = bz; p[o + 6] = cx; p[o + 7] = cy; p[o + 8] = cz;
    for (let k = 0; k < 3; k++) { n[o + k * 3] = nx * s; n[o + k * 3 + 1] = 0.35; n[o + k * 3 + 2] = nz * s; }
    o += 9;
  };
  tri(x, y - w0, z, X, Y - w1, Z, X, Y + w1, Z, 1); tri(x, y - w0, z, X, Y + w1, Z, x, y + w0, z, 1);
  tri(x, y - w0, z, X, Y + w1, Z, X, Y - w1, Z, -1); tri(x, y - w0, z, x, y + w0, z, X, Y + w1, Z, -1);
  return o;
}
