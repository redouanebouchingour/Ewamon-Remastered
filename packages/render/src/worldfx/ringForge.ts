/**
 * World effects: the ring anvil at the end of Cinderhold's lava jetty (SPEC §3.31, §10.7.14; IMPLEMENTATION-NOTES "The ring anvil"). A floor of basalt on piles in
 * the lava, a hearth with a hood that shows from the square, bellows, the anvil that came through the fire (black down one side, a corner gone), a water
 * bucket, a slate, and a rail along the jetty where the rings hang that people made. While somebody works: the ring itself, glowing by how hot it is and
 * turning under the hammer, and the hammer in their hand.
 *
 * The client says what stands how (`set`, `fire`, `iron`, `rail`, `hammer`); nothing here knows the rules. The solid parts wear the thrown orbs' material; coals and
 * iron share one material of their own whose heat is per object. No light of its own. Written per frame without allocating.
 */
import {
  BoxGeometry, Color, CylinderGeometry, Group, LatheGeometry, Mesh, MeshStandardNodeMaterial, Quaternion, SphereGeometry, TorusGeometry, Vector2, Vector3,
} from 'three/webgpu';
import type { BufferGeometry, Material, Node, Object3D } from 'three/webgpu';
import { attribute, float, mix, smoothstep, userData, vec3 } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { forget } from '../forget.js';
import { orbRingGeometry, readRingCode, ringPlaceAngles } from './orbRing.js';
import type { OrbRingLook } from './orbRing.js';
import { ORB_RADIUS_M, part } from './orbParts.js';

/** Where it all stands (world m); `y` = the jetty's deck. */
export interface RingForgeSpot {
  readonly y: number;
  readonly anvil: { readonly x: number; readonly z: number };
  readonly hearth: { readonly x: number; readonly z: number };
  readonly bellows: { readonly x: number; readonly z: number; readonly yaw: number };
  /** the rail, from its end by the anvil to its end by the shore */
  readonly rail: { readonly x0: number; readonly z0: number; readonly x1: number; readonly z1: number };
}

export const RING_FORGE_LOOK = Object.freeze({
  /** the iron on the anvil against an orb's ring, how far it leans back (rad), and the way it faces (rad, 0 = +z) */
  ironScale: 1.36, lean: 0.42, yaw: 0.5,
  /** over the deck (m): the anvil's face, the rail, the coals */
  faceM: 0.8, railM: 1.32, coalsM: 0.86,
  /** a ring on the rail against an orb's, and the way they face */
  railScale: 1.2, railYaw: 0.62, railOffM: 0.17,
  /** the iron turns to a place this fast (1/s), a blow shakes it for this long (s), a breath squeezes the bellows for this long (s) */
  turnRate: 11, joltS: 0.22, breathS: 0.85,
  /** the edges of the strip that can be walked, west and east of the anvil (m; the heightfield's own), and the height of the bar along them */
  stripW: 1.6, stripE: 0.88, barM: 0.46,
  /** the hammer's length (m) */
  hammerM: 0.42,
});

const BASALT = ['#2f2a2d', '#262225', '#383134', '#2b2629'] as const;
const KERB = '#57494c'; const BRICKS = ['#6b3a2c', '#5a3026', '#753f2e', '#4d2a23', '#62362a'] as const; const MORTAR = '#241c1b'; const BRICK_DARK = '#432620'; const IRON = '#2c2e35'; const IRON_LIGHT = '#5d626d'; const SOOT = '#121114'; const WOOD = '#553927'; const LEATHER = '#8a5a38'; const ROPE = '#cdbb96';

const at = (g: BufferGeometry, x: number, y: number, z: number): BufferGeometry => g.translate(x, y, z);
const box = (w: number, h: number, d: number, x: number, y: number, z: number, hex: string, glow = 0): BufferGeometry => part(at(new BoxGeometry(w, h, d), x, y, z), hex, glow);

/** The anvil, its foot at the origin, its horn along −x: soot on the left half, and the corner by the heel gone. */
function anvilGeometry(): BufferGeometry[] {
  const F = RING_FORGE_LOOK.faceM;
  const body = (g: BufferGeometry): BufferGeometry[] => {
    const p = part(g, IRON_LIGHT); const pos = p.getAttribute('position'); const col = p.getAttribute('color'); const c = new Color();
    for (let i = 0; i < pos.count; i++) {
      // the side that lay in the fire: a ragged edge, not a seam
      const f = i - (i % 3); const x = (pos.getX(f) + pos.getX(f + 1) + pos.getX(f + 2)) / 3; const y = pos.getY(f);
      c.set(x + Math.sin(y * 21) * 0.05 < -0.02 ? SOOT : pos.getY(i) > F - 0.02 ? '#8d93a0' : IRON); col.setXYZ(i, c.r, c.g, c.b);
    }
    return [p];
  };
  return [
    part(at(new CylinderGeometry(0.3, 0.34, 0.42, 9), 0, 0.21, 0), WOOD), part(at(new TorusGeometry(0.315, 0.022, 5, 14).rotateX(Math.PI / 2), 0, 0.33, 0), IRON),
    ...body(at(new BoxGeometry(0.44, 0.08, 0.3, 4, 1, 1), 0, 0.46, 0)),
    ...body(at(new BoxGeometry(0.26, 0.16, 0.2, 4, 2, 1), 0, 0.57, 0)),
    ...body(at(new BoxGeometry(0.58, 0.15, 0.27, 8, 1, 1), -0.02, F - 0.075, 0)),
    // the heel, one corner short
    ...body(at(new BoxGeometry(0.1, 0.15, 0.16, 1, 1, 1), 0.32, F - 0.075, 0.055)),
    ...body(new CylinderGeometry(0.02, 0.115, 0.32, 9).rotateZ(Math.PI / 2).translate(-0.47, F - 0.09, 0)),
  ];
}

/** Everything that never moves, as one draw. */
function placeGeometry(s: RingForgeSpot): BufferGeometry {
  const out: BufferGeometry[] = []; const y = s.y;
  // the floor: slabs on piles, open where the jetty comes in
  const x0 = s.hearth.x - 1.7; const x1 = s.anvil.x + 2.3; const z0 = s.bellows.z - 1.1; const z1 = s.anvil.z + 1.15;
  const nx = 6; const nz = 4; const w = (x1 - x0) / nx; const d = (z1 - z0) / nz;
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
    const n = (i * 7 + k * 5) % 4; const drop = 0.035 + ((i * 3 + k) % 4) * 0.008;
    out.push(box(w - 0.05, 0.34, d - 0.05, x0 + (i + 0.5) * w, y - drop - 0.17, z0 + (k + 0.5) * d, BASALT[n]!));
  }
  out.push(box(x1 - x0 + 0.12, 0.12, z1 - z0 + 0.12, (x0 + x1) / 2, y - 0.42, (z0 + z1) / 2, '#1c181b'));
  for (const px of [x0 + 0.4, (x0 + x1) / 2, x1 - 0.4]) for (const pz of [z0 + 0.4, z1 - 0.4]) out.push(part(at(new CylinderGeometry(0.2, 0.26, 2.2, 7), px, y - 1.5, pz), '#1c181b'));
  // the strip that can be walked, and what says so: a kerb and a knee-high bar on either side, up to the anvil and the bucket
  for (const [kx, k1] of [[s.anvil.x - RING_FORGE_LOOK.stripW, z1 - 0.6], [s.anvil.x + RING_FORGE_LOOK.stripE, s.anvil.z - 0.5]] as const) {
    const k0 = z0 + 0.06; const len = k1 - k0; const bar = RING_FORGE_LOOK.barM; const posts = Math.max(1, Math.round(len / 1.1));
    out.push(box(0.16, 0.14, len, kx, y + 0.05, (k0 + k1) / 2, KERB), part(at(new CylinderGeometry(0.022, 0.022, len, 6).rotateX(Math.PI / 2), kx, y + bar, (k0 + k1) / 2), IRON_LIGHT));
    for (let i = 0; i <= posts; i++) { const pz = k0 + 0.05 + ((len - 0.1) * i) / posts; out.push(part(at(new CylinderGeometry(0.03, 0.036, bar, 6), kx, y + bar / 2, pz), IRON), part(at(new SphereGeometry(0.045, 6, 5), kx, y + bar + 0.01, pz), IRON_LIGHT)); }
  }
  // the hearth: a brick box, a rim, a hood on two posts and its pipe
  const { x: hx, z: hz } = s.hearth; const C = RING_FORGE_LOOK.coalsM;
  // brick by brick, in courses: the wall between them is mortar
  const H = C - 0.1; const rows = 6; const rh = H / rows;
  out.push(box(1.42, H, 0.92, hx, y + H / 2, hz, MORTAR));
  const course = (len: number, r: number, put: (u: number, w: number, hex: string) => void): void => {
    const bw = 0.27; let u = -len / 2 + (r % 2 === 0 ? 0 : -bw / 2); let i = 0;
    for (; u < len / 2 - 0.02; u += bw, i++) { const a = Math.max(-len / 2, u); const b = Math.min(len / 2, u + bw); if (b - a > 0.05) put((a + b) / 2, b - a - 0.02, BRICKS[(i * 3 + r * 7) % BRICKS.length]!); }
  };
  for (let r = 0; r < rows; r++) {
    const by = y + (r + 0.5) * rh;
    course(1.5, r, (u, bw, hex) => { for (const s1 of [-1, 1]) out.push(box(bw, rh - 0.022, 0.06, hx + u, by, hz + s1 * (0.475 + ((r * 5) % 3) * 0.004), hex)); });
    course(1, r + 1, (u, bw, hex) => { for (const s1 of [-1, 1]) out.push(box(0.06, rh - 0.022, bw, hx + s1 * (0.725 + ((r * 7) % 3) * 0.004), by, hz + u, hex)); });
  }
  for (const [w0, d0, ox, oz] of [[1.6, 0.14, 0, -0.45], [1.6, 0.14, 0, 0.45], [0.14, 0.8, -0.73, 0], [0.14, 0.8, 0.73, 0]] as const) out.push(box(w0, 0.16, d0, hx + ox, y + C - 0.02, hz + oz, BRICK_DARK));
  for (const o of [-0.68, 0.68]) out.push(box(0.08, 1.35, 0.08, hx + o, y + C + 0.55, hz + 0.42, IRON));
  out.push(part(at(new CylinderGeometry(0.24, 1.05, 0.75, 4).rotateY(Math.PI / 4).scale(1, 1, 0.72), hx, y + C + 1.55, hz + 0.1), IRON));
  // the hood's hem and its rivets
  for (const [w0, d0, ox, oz] of [[1.56, 0.05, 0, -0.44], [1.56, 0.05, 0, 0.64], [0.05, 1.1, -0.76, 0.1], [0.05, 1.1, 0.76, 0.1]] as const) out.push(box(w0, 0.1, d0, hx + ox, y + C + 1.2, hz + oz, IRON_LIGHT));
  for (let i = 0; i < 7; i++) for (const oz of [-0.47, 0.67]) out.push(part(at(new SphereGeometry(0.02, 5, 4), hx - 0.69 + i * 0.23, y + C + 1.2, hz + oz), SOOT));
  out.push(part(at(new CylinderGeometry(0.14, 0.14, 1.7, 8), hx, y + C + 2.7, hz + 0.1), SOOT), part(at(new CylinderGeometry(0.22, 0.22, 0.1, 8), hx, y + C + 3.6, hz + 0.1), IRON));
  // the anvil
  for (const g of anvilGeometry()) out.push(at(g, s.anvil.x, y, s.anvil.z));
  // the bucket and its water, a rack of irons
  const bx = s.anvil.x + 1.05; const bz = s.anvil.z - 0.1;
  out.push(part(at(new CylinderGeometry(0.25, 0.2, 0.42, 10, 1, true), bx, y + 0.2, bz), WOOD), part(at(new CylinderGeometry(0.2, 0.2, 0.02, 10), bx, y + 0.03, bz), WOOD));
  for (const h of [0.08, 0.32]) out.push(part(at(new TorusGeometry(0.235, 0.016, 5, 14).rotateX(Math.PI / 2), bx, y + h, bz), IRON));
  out.push(part(at(new CylinderGeometry(0.235, 0.235, 0.02, 12), bx, y + 0.35, bz), '#4f7f96'));
  // the slate: a frame, black stone, chalk
  const lx = s.anvil.x + 1.75; const lz = s.anvil.z - 1.65;
  const slate = [box(0.07, 1.5, 0.07, -0.48, 0.75, 0, WOOD), box(0.07, 1.5, 0.07, 0.48, 0.75, 0, WOOD), box(1.04, 0.07, 0.09, 0, 1.5, 0, WOOD), box(0.94, 0.78, 0.04, 0, 1.06, 0, '#24262b')];
  for (let i = 0; i < 5; i++) slate.push(box(0.09, 0.09, 0.012, -0.34, 1.33 - i * 0.14, -0.028, '#d8d2c2'), box(0.3 + ((i * 37) % 5) * 0.06, 0.028, 0.012, -0.05 + ((i * 37) % 5) * 0.03, 1.33 - i * 0.14, -0.028, '#d8d2c2'));
  for (const g of slate) out.push(at(g.rotateY(Math.PI / 2 + 0.25), lx, y, lz));
  // the rail along the jetty: posts, a bar, a cap on each post
  const R = RING_FORGE_LOOK.railM; const { x0: ax, z0: az, x1: cx, z1: cz } = s.rail; const len = Math.hypot(cx - ax, cz - az); const yaw = Math.atan2(cx - ax, cz - az);
  out.push(part(at(new CylinderGeometry(0.028, 0.028, len + 0.2, 6).rotateX(Math.PI / 2).rotateY(yaw), (ax + cx) / 2, y + R, (az + cz) / 2), IRON));
  for (let i = 0; i <= 3; i++) { const u = i / 3; out.push(part(at(new CylinderGeometry(0.04, 0.05, R + 0.7, 7), ax + (cx - ax) * u, y + (R - 0.7) / 2, az + (cz - az) * u), IRON), part(at(new SphereGeometry(0.06, 7, 5), ax + (cx - ax) * u, y + R + 0.02, az + (cz - az) * u), IRON_LIGHT)); }
  const g = mergeGeometries(out); for (const p of out) p.dispose();
  if (g === null) throw new Error('@ewa/render: the ring anvil did not merge');
  return g;
}

/** Two boards, a leather fold between them, a nozzle toward +z; the top board and the leather squash with the breath. */
function bellowsGeometry(): { readonly still: BufferGeometry; readonly fold: BufferGeometry } {
  const board = (y: number): BufferGeometry => part(at(new CylinderGeometry(0.34, 0.34, 0.05, 3).scale(1, 1, 1.35), 0, y, -0.1), WOOD);
  const fold = [0, 1, 2].map((i) => part(at(new CylinderGeometry(i === 1 ? 0.31 : 0.26, i === 1 ? 0.31 : 0.26, 0.12, 6).scale(1, 1, 1.3), 0, 0.06 + i * 0.12, -0.14), i === 1 ? LEATHER : '#6d452a'));
  return {
    still: mergeGeometries([box(0.12, 0.5, 0.5, -0.3, 0.25, -0.1, WOOD), box(0.12, 0.5, 0.5, 0.3, 0.25, -0.1, WOOD), at(board(0), 0, 0.5, 0), part(at(new CylinderGeometry(0.045, 0.07, 0.55, 7).rotateX(Math.PI / 2), 0, 0.56, 0.52), IRON)])!,
    fold: mergeGeometries([...fold, board(0.4), box(0.06, 0.06, 0.4, 0, 0.45, -0.62, WOOD)])!,
  };
}

function coalsGeometry(): BufferGeometry {
  const out: BufferGeometry[] = [part(at(new BoxGeometry(1.36, 0.08, 0.78), 0, -0.05, 0), '#2b1d1a')];
  for (let i = 0; i < 34; i++) { const a = i * 2.399; const r = Math.sqrt((i + 0.5) / 34); const s = 0.07 + ((i * 13) % 7) * 0.008; out.push(part(at(new SphereGeometry(s, 5, 4).scale(1, 0.75, 1), Math.cos(a) * r * 0.62, 0.02 + (1 - r) * 0.09, Math.sin(a) * r * 0.34), i % 3 === 0 ? '#3b2a26' : '#241a19')); }
  return mergeGeometries(out)!;
}

function hammerGeometry(): BufferGeometry {
  const L = RING_FORGE_LOOK.hammerM;
  return mergeGeometries([part(at(new CylinderGeometry(0.018, 0.022, L, 6), 0, L / 2 - 0.08, 0), WOOD), part(at(new LatheGeometry([[0.001, -0.11], [0.05, -0.11], [0.055, -0.03], [0.045, 0.04], [0.03, 0.11], [0.001, 0.11]].map(([x, y]) => new Vector2(x, y)), 8).rotateZ(Math.PI / 2), 0, L - 0.09, 0), IRON_LIGHT)])!;
}

const _q = new Quaternion(); const _q2 = new Quaternion(); const _v = new Vector3(); const Y = new Vector3(0, 1, 0); const X = new Vector3(1, 0, 0); const Z = new Vector3(0, 0, 1);
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

export class RingForgeFx {
  readonly root = new Group();
  /** coals and iron: dark, then red, orange, white by `userData.heat` (0..1) */
  readonly hot: MeshStandardNodeMaterial;
  private place: Mesh | null = null;
  private readonly coals: Mesh; private readonly ironMesh: Mesh; private readonly hammerMesh: Mesh; private readonly bellows = new Group(); private readonly fold: Mesh;
  private hung: Mesh | null = null;
  private spot: RingForgeSpot | null = null;
  private t = 0;
  private coalTo = 0; private ironTo = 0;
  private roll = 0; private rollTo = 0; private jolt = 0; private breath = -1;

  /** `solid`: the vertex-coloured material of the thrown orbs. */
  constructor(private readonly solid: Material) {
    this.root.name = 'ewa:ringforge'; this.root.visible = false;
    this.hot = this.buildHot();
    const mk = (g: BufferGeometry, m: Material, shadow: boolean): Mesh => { const x = new Mesh(g, m); x.castShadow = shadow; x.receiveShadow = true; x.userData.heat = 0; return x; };
    this.coals = mk(coalsGeometry(), this.hot, false);
    this.ironMesh = mk(orbRingGeometry({ metal: 'i', marks: [null, null, null, null, null], temper: '' }), this.hot, true); this.ironMesh.visible = false;
    this.hammerMesh = mk(hammerGeometry(), solid, true); this.hammerMesh.visible = false;
    const b = bellowsGeometry(); this.fold = mk(b.fold, solid, true); this.fold.position.y = 0.5;
    this.bellows.add(mk(b.still, solid, true), this.fold);
    this.root.add(this.coals, this.ironMesh, this.hammerMesh, this.bellows);
  }

  /** The zone has it (null: not this one). */
  set(s: RingForgeSpot | null): void {
    if (this.place !== null) { forget(this.place); this.place.removeFromParent(); this.place.geometry.dispose(); this.place = null; }
    this.spot = s; this.root.visible = s !== null;
    this.iron(null); this.rail([]); this.hammer(null, null); this.breath = -1; this.fire(0);
    if (s === null) return;
    this.place = new Mesh(placeGeometry(s), this.solid); this.place.castShadow = true; this.place.receiveShadow = true; this.place.name = 'ewa:ringforge:place';
    this.root.add(this.place);
    this.coals.position.set(s.hearth.x, s.y + RING_FORGE_LOOK.coalsM - 0.04, s.hearth.z);
    // the bellows blow at the coals from where the creature stands
    const dx = s.hearth.x - s.bellows.x; const dz = s.hearth.z - s.bellows.z; const l = Math.hypot(dx, dz) || 1;
    this.bellows.position.set(s.hearth.x - (dx / l) * 1.22, s.y, s.hearth.z - (dz / l) * 1.22); this.bellows.rotation.y = Math.atan2(dx, dz);
  }

  /** How hot the coals are, 0 (out) .. 1 (white). */
  fire(k: number): void { this.coalTo = Math.min(1, Math.max(0, k)); }

  /** The iron on the anvil (null: none) and how hot it is, 0..1. */
  iron(look: OrbRingLook | null, heat = 0): void {
    this.ironMesh.visible = look !== null && this.spot !== null;
    this.ironTo = Math.min(1, Math.max(0, heat));
    if (look === null) { this.ironMesh.userData.heat = 0; this.roll = 0; this.rollTo = 0; return; }
    this.ironMesh.geometry.dispose();
    this.ironMesh.geometry = orbRingGeometry(look);
  }

  /** Turns the iron so that a place (its first or its second half) lies under the hammer; null: upright again. */
  turnTo(place: number | null, half = 0): void {
    const a = place === null ? undefined : ringPlaceAngles(place)[half];
    this.rollTo = a === undefined ? 0 : wrap(Math.PI / 2 - a);
  }
  blow(): void { this.jolt = RING_FORGE_LOOK.joltS; }
  breathe(): void { this.breath = 0; }

  /** The middle of the iron, or of the coals (world). */
  ironAt(out: Vector3): Vector3 | null { return this.spot === null ? null : out.set(this.spot.anvil.x, this.spot.y + RING_FORGE_LOOK.faceM + ORB_RADIUS_M * RING_FORGE_LOOK.ironScale * 0.86, this.spot.anvil.z); }
  coalsAt(out: Vector3): Vector3 | null { return this.spot === null ? null : out.set(this.spot.hearth.x, this.spot.y + RING_FORGE_LOOK.coalsM + 0.05, this.spot.hearth.z); }

  /** The hammer at a wrist, along the forearm (null: put away). */
  hammer(wrist: Vector3 | null, along: Vector3 | null): void {
    this.hammerMesh.visible = wrist !== null && along !== null;
    if (wrist === null || along === null) return;
    this.hammerMesh.position.copy(wrist).addScaledVector(along, 0.07);
    this.hammerMesh.quaternion.setFromUnitVectors(Y, along);
  }

  /** The rings on the rail, from the anvil's end on (codes; one that is no ring leaves its hook empty). */
  rail(codes: readonly string[]): void {
    if (this.hung !== null) { forget(this.hung); this.hung.removeFromParent(); this.hung.geometry.dispose(); this.hung = null; }
    const s = this.spot; if (s === null) return;
    const L = RING_FORGE_LOOK; const { x0, z0, x1, z1 } = s.rail; const len = Math.hypot(x1 - x0, z1 - z0); const gap = 0.52; const parts: BufferGeometry[] = [];
    codes.slice(0, Math.floor(len / gap)).forEach((code, i) => {
      const look = readRingCode(code); if (look === null) return;
      // on the jetty's side of the bar, clear of its posts
      const u = (0.3 + i * gap) / len; const x = x0 + (x1 - x0) * u - ((z1 - z0) / len) * L.railOffM; const z = z0 + (z1 - z0) * u + ((x1 - x0) / len) * L.railOffM; const r = ORB_RADIUS_M * L.railScale;
      const top = s.y + L.railM; const g = orbRingGeometry(look);
      g.scale(L.railScale, L.railScale, L.railScale).rotateZ(((i * 37) % 7 - 3) * 0.03).rotateY(L.railYaw).translate(x, top - 0.16 - r * 0.95, z);
      parts.push(g, part(at(new CylinderGeometry(0.009, 0.009, 0.2, 4), x, top - 0.1, z), ROPE), part(new CylinderGeometry(0.012, 0.012, L.railOffM, 5).rotateZ(Math.PI / 2).rotateY(Math.atan2(x1 - x0, -(z1 - z0))).translate(x + ((z1 - z0) / len) * L.railOffM / 2, top, z - ((x1 - x0) / len) * L.railOffM / 2), IRON));
    });
    if (parts.length === 0) return;
    const g = mergeGeometries(parts); for (const p of parts) p.dispose();
    if (g === null) return;
    this.hung = new Mesh(g, this.solid); this.hung.castShadow = true; this.hung.receiveShadow = true; this.hung.name = 'ewa:ringforge:rail';
    this.root.add(this.hung);
  }

  update(dtS: number): void {
    const s = this.spot; if (s === null) return;
    const dt = Math.min(0.1, Math.max(0, dtS)); const L = RING_FORGE_LOOK; this.t += dt;
    const c = this.coals.userData; const w = this.ironMesh.userData;
    c.heat += (this.coalTo * (1 + 0.05 * Math.sin(this.t * 6.1) + 0.03 * Math.sin(this.t * 13.7)) - c.heat) * (1 - Math.exp(-dt * 3.2));
    w.heat += (this.ironTo - w.heat) * (1 - Math.exp(-dt * 4.5));
    if (this.breath >= 0) {
      this.breath += dt; const u = this.breath / L.breathS;
      // down in a rush, up slowly
      this.fold.scale.y = u >= 1 ? 1 : u < 0.35 ? 1 - 0.72 * Math.sin((u / 0.35) * (Math.PI / 2)) : 1 - 0.72 * Math.cos(((u - 0.35) / 0.65) * (Math.PI / 2));
      if (u >= 1) this.breath = -1;
    }
    if (!this.ironMesh.visible) return;
    this.roll = wrap(this.roll + wrap(this.rollTo - this.roll) * (1 - Math.exp(-dt * L.turnRate)));
    this.jolt = Math.max(0, this.jolt - dt); const j = this.jolt / L.joltS;
    this.ironAt(_v); _v.y -= 0.035 * j * Math.abs(Math.sin(j * 9));
    this.ironMesh.position.copy(_v); this.ironMesh.scale.setScalar(L.ironScale);
    _q.setFromAxisAngle(Y, L.yaw).multiply(_q2.setFromAxisAngle(X, -L.lean + 0.05 * j)).multiply(_q2.setFromAxisAngle(Z, this.roll));
    this.ironMesh.quaternion.copy(_q);
  }

  private buildHot(): MeshStandardNodeMaterial {
    const m = new MeshStandardNodeMaterial();
    const heat = userData('heat', 'float') as unknown as Node<'float'>; const col = attribute('color', 'vec3') as unknown as Node<'vec3'>;
    const red = vec3(0.62, 0.045, 0.012); const orange = vec3(1, 0.24, 0.03); const white = vec3(1, 0.78, 0.44);
    const glow = mix(mix(red, orange, smoothstep(0.3, 0.7, heat)), white, smoothstep(0.7, 1, heat));
    // a dark part stays darker, so the marks read on white iron too
    const shade = col.dot(vec3(0.3, 0.5, 0.2)).mul(1.5).add(0.3).min(1.15);
    m.colorNode = mix(col, glow, smoothstep(0.05, 0.4, heat).mul(0.85));
    m.emissiveNode = glow.mul(shade).mul(smoothstep(0.05, 0.95, heat).mul(1.7));
    m.roughnessNode = float(0.55); m.metalnessNode = float(0.2);
    m.name = 'ewa:ringforge-hot'; m.userData = { ewaClass: 'emissive' };
    return m;
  }

  /** Coals and iron are a program of their own; it compiles behind the first view of the town. */
  warmupObjects(): Object3D[] { const m = new Mesh(this.ironMesh.geometry, this.hot); m.castShadow = true; m.userData = { heat: 0, ewaCompileDeferred: true }; return [m]; }

  dispose(): void {
    this.set(null);
    for (const o of [this.coals, this.ironMesh, this.hammerMesh, this.fold]) o.geometry.dispose();
    this.hot.dispose(); this.root.removeFromParent();
  }
}
