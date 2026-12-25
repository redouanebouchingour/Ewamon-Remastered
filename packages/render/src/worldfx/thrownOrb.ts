/**
 * Ewamon's thrown orbs (SPEC §10.7.8, §20.4.15; render IMPLEMENTATION-NOTES "Thrown orbs", "Orb designs"): the orbs a
 * trainer throws at roamers and in battle, and the aim's dotted arc. Every orb is the item icon in 3D: a faceted pentagon
 * gem set in a thick ring, the ring and its trim in the orb's own look (the spark orb's copper and rivets, the ember
 * orb's basalt and lava cracks, the verdant orb's vine wraps and leaves ...). Plain meshes on two
 * shared materials (vertex colours plus a per-vertex glow), two draws an orb, made the first time a kind is thrown: three
 * gives every `InstancedMesh` a program of its own, and a pair of them per kind was 64 programs and as many shadow variants
 * compiled before anyone could walk (IMPLEMENTATION-NOTES "Load time, the third round"). The client poses every orb each frame (`pose`, then `commit`); `open` 0..1 lifts the gem out of its ring
 * toward where the orb faces (the pull-in, the break-out). Lives under the world effects root (outside the zone's
 * material budget) and the battle arena's root, pre-compiled with them (`warmupObjects`). Zero allocation per frame
 * once a kind's orbs exist.
 */
import {
  BoxGeometry, Color, CylinderGeometry, DynamicDrawUsage, Group, InstancedMesh, Matrix4, Mesh, MeshStandardNodeMaterial, OctahedronGeometry, Quaternion,
  SphereGeometry, TorusGeometry, Vector3,
} from 'three/webgpu';
import type { BufferGeometry, Object3D } from 'three/webgpu';
import { attribute, float } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { forget } from '../forget.js';
import { GEM_GROW, GEM_LIFT, GEM_R, ORB_RADIUS_M, RING_R, TUBE_R, U, arc, gemGeometry, part, rimCone, ringParts, studs } from './orbParts.js';
import { orbRingGeometry, readRingCode } from './orbRing.js';

/** How many orbs of one kind can be in the world at once, and the arc's dots. */
export const ORB_SLOTS = 8;
export const ARC_DOTS = 36;
export { ORB_RADIUS_M };

/** The orbs with a design of their own (content's orb ids); any other id is drawn as the spark orb. */
export const ORB_KINDS = Object.freeze([
  'spark_orb', 'crest_orb', 'prism_orb', 'dusk_orb', 'ember_orb', 'tide_orb', 'verdant_orb', 'phantom_orb', 'mythos_orb', 'aether_orb',
] as const);
export type OrbKind = (typeof ORB_KINDS)[number];

/** One orb's pose this frame. */
export interface OrbPose {
  x: number; y: number; z: number;
  /** yaw (rad): the gem faces along it; the wobble's roll (rad) */
  yaw: number; roll: number;
  /** spin about its own axis while it flies (rad) */
  spin: number;
  /** the gem lifted out of the ring 0..1 */
  open: number;
  scale: number;
}

// ---- the shapes ----------------------------------------------------------------------------------------------------

interface Design { readonly gem: string; readonly gemGlow: number; readonly opal: boolean; body(): BufferGeometry[] }

const TOP = Math.PI / 2;
const OUT = RING_R + TUBE_R;

/** The ten orbs, each after its item icon (packages/client/public/items/orbs). */
const DESIGNS: Readonly<Record<OrbKind, Design>> = {
  // copper-bound starter orb: a copper ring, a seam round its waist, rivets on both faces
  spark_orb: {
    gem: '#d58be4', gemGlow: 0.05, opal: false,
    body: () => [
      ...ringParts('#b5693f'),
      part(new TorusGeometry(OUT - U * 0.01, U * 0.022, 4, 36), '#6f3a20'),
      ...studs(8, 0, () => part(new SphereGeometry(U * 0.065, 6, 4), '#6e381e')),
    ],
  },
  // reinforced silver orb: brushed silver, a dial of raised ticks
  crest_orb: {
    gem: '#f2857a', gemGlow: 0.05, opal: false,
    body: () => [
      ...ringParts('#c6ccd6'),
      ...studs(12, 0, () => part(new BoxGeometry(U * 0.045, TUBE_R * 0.9, U * 0.05), '#68707d')),
      part(new TorusGeometry(OUT + U * 0.005, U * 0.03, 4, 40), '#e8ecf2'),
    ],
  },
  // polished gold orb with a faceted core: gold, a beaded inner rim, a fine outer rim, a glint on the gem
  prism_orb: {
    gem: '#e63b9b', gemGlow: 0.1, opal: false,
    body: () => [
      ...ringParts('#e0b04c'),
      ...studs(18, -TUBE_R * 0.55, () => part(new SphereGeometry(U * 0.034, 5, 4), '#fff0b4')),
      part(new TorusGeometry(OUT, U * 0.026, 4, 40), '#a87722'),
      part(new OctahedronGeometry(U * 0.07, 0).scale(0.6, 1, 0.6).translate(-GEM_R * 0.35, GEM_R * 0.38, GEM_R * 0.62), '#ffffff', 1.4),
    ],
  },
  // moonstone-set orb: midnight blue, a crescent moon on top, small stars on the faces
  dusk_orb: {
    gem: '#c5c8f6', gemGlow: 0.12, opal: false,
    body: () => [
      ...ringParts('#384071'),
      arc(0, OUT + U * 0.17, U * 0.17, U * 0.055, Math.PI * 1.25, Math.PI * 0.62, '#ece9ff', 0.7),
      ...studs(6, 0, () => part(new OctahedronGeometry(U * 0.045, 0).scale(1, 1, 0.5), '#ffffff', 0.9), Math.PI * 0.2, Math.PI * 0.6),
    ],
  },
  // magma-veined orb: black basalt, lava cracks across both faces, flames licking off the top
  ember_orb: {
    gem: '#ff7a1c', gemGlow: 0.55, opal: false,
    body: () => [
      ...ringParts('#2a2124'),
      ...studs(10, 0, (i) => part(new BoxGeometry(U * 0.026, TUBE_R * (1.2 + (i % 3) * 0.25), U * 0.05).rotateZ((i % 2 === 0 ? 1 : -1) * 0.35), '#ff6418', 1.3)),
      rimCone(TOP, U * 0.07, U * 0.24, 0, '#ffa12c', 1.3),
      rimCone(TOP + 0.45, U * 0.055, U * 0.17, 0.25, '#ff7a1c', 1.3),
      rimCone(TOP - 0.5, U * 0.05, U * 0.15, -0.3, '#ff7a1c', 1.3),
    ],
  },
  // pearl-crusted orb: sea-glass blue, pearls on the rim, a branch of pink coral
  tide_orb: {
    gem: '#59d0d4', gemGlow: 0.12, opal: false,
    body: () => {
      const pearl = (a: number, s: number, z: number): BufferGeometry => part(new SphereGeometry(U * s, 8, 6).translate(Math.cos(a) * OUT * 0.98, Math.sin(a) * OUT * 0.98, z), '#f6f3ec');
      const coral = (a: number, len: number, lean: number): BufferGeometry => {
        const g = new CylinderGeometry(U * 0.045, U * 0.06, len, 6).translate(0, len / 2, 0).rotateZ(lean - Math.PI / 2 + a);
        g.translate(Math.cos(-0.75) * OUT * 0.92, Math.sin(-0.75) * OUT * 0.92, TUBE_R * 0.4);
        return part(g, '#ee8b8b');
      };
      return [
        ...ringParts('#a7d3ea'),
        pearl(Math.PI * 0.82, 0.085, 0.02), pearl(Math.PI * 0.72, 0.055, TUBE_R * 0.6), pearl(Math.PI * 0.25, 0.06, TUBE_R * 0.5),
        coral(0, U * 0.3, -0.4), coral(0, U * 0.24, 0.5), coral(0, U * 0.2, 1.2),
      ];
    },
  },
  // vine-wrapped orb: mossy bark, vines wound round the ring, a sprout of two leaves on top
  verdant_orb: {
    gem: '#7bc443', gemGlow: 0.1, opal: false,
    body: () => {
      const wraps: BufferGeometry[] = [];
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2 + 0.3;
        const g = new TorusGeometry(TUBE_R * 1.06, U * 0.028, 4, 14).rotateY(Math.PI / 2 + 0.35).rotateZ(a + Math.PI / 2);
        g.translate(Math.cos(a) * RING_R, Math.sin(a) * RING_R, 0);
        wraps.push(part(g, '#3f7a2a'));
      }
      const leaf = (lean: number): BufferGeometry => {
        const g = new SphereGeometry(U * 0.15, 8, 5).scale(0.42, 1, 0.16).translate(0, U * 0.15, 0).rotateZ(lean);
        g.translate(0, OUT + U * 0.05, 0);
        return part(g, '#6cbb40');
      };
      return [
        ...ringParts('#57532f'),
        ...wraps,
        part(new CylinderGeometry(U * 0.02, U * 0.025, U * 0.1, 5).translate(0, OUT + U * 0.03, 0), '#3f7a2a'),
        leaf(0.7), leaf(-0.6),
      ];
    },
  },
  // wisp-bound orb: pewter, pale wisps curling off the rim
  phantom_orb: {
    gem: '#b6a8ec', gemGlow: 0.3, opal: false,
    body: () => [
      ...ringParts('#9b9ba8'),
      arc(-OUT * 0.78, OUT * 0.72, U * 0.22, U * 0.032, Math.PI * 1.1, 0.3, '#eceaf6', 0.55),
      arc(OUT * 0.82, OUT * 0.66, U * 0.18, U * 0.028, Math.PI * 1.2, 2.2, '#eceaf6', 0.55),
      arc(-OUT * 0.7, -OUT * 0.85, U * 0.16, U * 0.026, Math.PI, 3.6, '#eceaf6', 0.55),
    ],
  },
  // rune-etched orb: old gold, glowing runes round both faces, two horns
  mythos_orb: {
    gem: '#f2c8ff', gemGlow: 0.3, opal: true,
    body: () => [
      ...ringParts('#cfa246'),
      ...studs(16, 0, (i) => part(new BoxGeometry(U * (i % 2 === 0 ? 0.03 : 0.06), U * (i % 2 === 0 ? 0.09 : 0.03), U * 0.04), '#5fe6ee', 1.2)),
      rimCone(TOP + 0.5, U * 0.085, U * 0.42, 0.5, '#ead08a'),
      rimCone(TOP - 0.5, U * 0.085, U * 0.42, -0.5, '#ead08a'),
    ],
  },
  // iridescent ceremonial orb: a pearly ring shifting through pastel hues, four claws holding the gem
  aether_orb: {
    gem: '#e6dcff', gemGlow: 0.25, opal: true,
    body: () => {
      const ring = ringParts('#efe6ff');
      const r0 = ring[0]!;
      const pos = r0.getAttribute('position'); const col = r0.getAttribute('color');
      for (let i = 0; i < pos.count; i++) {
        _c.setHSL(((Math.atan2(pos.getY(i), pos.getX(i)) / (Math.PI * 2)) * 2 + 1) % 1, 0.8, 0.76);
        col.setXYZ(i, _c.r, _c.g, _c.b);
      }
      return [
        ...ring,
        ...studs(4, -TUBE_R * 0.7, () => part(new BoxGeometry(U * 0.09, TUBE_R * 1.5, U * 0.07).rotateX(-0.45), '#f4f6ff', 0.25)),
      ];
    },
  },
};

/** Each orb's gem colour (the light a struck creature turns to, the client's orb tint); a spark orb's for unknown ids. */
export const ORB_GEM_COLOR: Readonly<Record<string, string>> = Object.freeze(Object.fromEntries(ORB_KINDS.map((k) => [k, DESIGNS[k].gem])));
export const orbGemColor = (id: string): string => ORB_GEM_COLOR[id] ?? DESIGNS.spark_orb.gem;

// ---- the system ----------------------------------------------------------------------------------------------------

const _c = new Color();
const _m = new Matrix4();
const _g = new Matrix4();
const _q = new Quaternion();
const _q2 = new Quaternion();
const _p = new Vector3();
const _s = new Vector3();
const _axis = new Vector3();

/** Rings people made, kept at once; a room holds more people than that, their orbs do not fly together. */
export const RING_KINDS = 12;

interface KindMeshes { readonly kind: string; readonly bodyGeometry: BufferGeometry; readonly gemGeometry: BufferGeometry; readonly body: Mesh[]; readonly gem: Mesh[]; used: number }

function makeMaterial(name: string, rough: number, metal: number): MeshStandardNodeMaterial {
  const m = new MeshStandardNodeMaterial();
  const col = attribute('color', 'vec3');
  const glow = attribute('ewaGlow', 'float');
  m.colorNode = col;
  // a faint glow of its own (an orb reads at night and from the diorama's height), more where the design glows
  m.emissiveNode = col.mul(glow.add(0.1));
  m.roughnessNode = float(rough);
  m.metalnessNode = float(metal);
  m.name = name;
  m.userData = { ewaClass: 'emissive' };
  return m;
}

const place = (o: Mesh, m: Matrix4): void => { o.matrix.copy(m); o.matrixWorldNeedsUpdate = true; };

export class ThrownOrbs {
  readonly object = new Group();
  /** the rings and their trim */
  readonly material: MeshStandardNodeMaterial;
  /** the gems: flat facets, glossier */
  readonly gemMaterial: MeshStandardNodeMaterial;
  private readonly kinds = new Map<string, KindMeshes>();
  private readonly fallback: KindMeshes;
  /** an orb in a ring somebody made: by kind and ring, the oldest makes room */
  private readonly made = new Map<string, KindMeshes>();
  /** the rings of the two sides of a battle (a ring's code, '' = the shop's); whoever poses for a side hands it in */
  readonly rings: [string, string] = ['', ''];
  private readonly dots: InstancedMesh;
  private dotsUsed = 0;
  private readonly dotColor = new Color();

  constructor() {
    this.object.name = 'ewa:thrown-orbs';
    this.material = makeMaterial('ewa:orb-ring', 0.38, 0.35);
    this.gemMaterial = makeMaterial('ewa:orb-gem', 0.12, 0.05);
    this.gemMaterial.flatShading = true;
    for (const k of ORB_KINDS) {
      const d = DESIGNS[k];
      const parts = d.body();
      const body = mergeGeometries(parts);
      if (body === null) throw new Error(`@ewa/render: the ${k} ring did not merge`);
      for (const p of parts) p.dispose();
      this.kinds.set(k, { kind: k, bodyGeometry: body, gemGeometry: gemGeometry(d.gem, d.gemGlow, d.opal), body: [], gem: [], used: 0 });
    }
    this.fallback = this.kinds.get('spark_orb')!;
    this.grow(this.fallback);   // both materials are in the scene from the start
    const dot = part(new SphereGeometry(0.06, 8, 6), '#ffffff', 0);
    this.dots = new InstancedMesh(dot, this.material, ARC_DOTS);
    this.dots.name = 'ewa:orb-arc';
    this.dots.instanceMatrix.setUsage(DynamicDrawUsage);
    this.dots.count = 0;
    this.dots.frustumCulled = false;
    this.dots.castShadow = false;
    for (let i = 0; i < ARC_DOTS; i++) this.dots.setColorAt(i, this.dotColor.set('#ffffff'));
    this.object.add(this.dots);
  }

  /** One more orb of a kind. */
  private grow(k: KindMeshes): void {
    k.body.push(this.piece(`ewa:orb:${k.kind}`, k.bodyGeometry, this.material));
    k.gem.push(this.piece(`ewa:orb-gem:${k.kind}`, k.gemGeometry, this.gemMaterial));
  }

  /** One orb's ring or gem, placed by its matrix alone. */
  private piece(name: string, g: BufferGeometry, m: MeshStandardNodeMaterial): Mesh {
    const x = new Mesh(g, m);
    x.name = name;
    x.matrixAutoUpdate = false;
    x.visible = false;
    x.frustumCulled = false;
    x.castShadow = true;
    x.receiveShadow = false;
    this.object.add(x);
    return x;
  }

  /** Starts a frame's poses (orbs and dots alike). */
  begin(): void {
    for (const k of this.kinds.values()) k.used = 0;
    for (const k of this.made.values()) k.used = 0;
    this.dotsUsed = 0;
  }

  /** The gem of kind `orb` in the ring `code`, made the first time it is seen. A code that is no ring is the shop's. */
  private inRing(orb: string, code: string): KindMeshes {
    const base = this.kinds.get(orb) ?? this.fallback;
    const key = `${base.kind}:${code}`;
    const have = this.made.get(key);
    if (have !== undefined) return have;
    const look = readRingCode(code);
    if (look === null) return base;
    if (this.made.size >= RING_KINDS) {
      const [old, gone] = [...this.made].find(([, m]) => m.used === 0) ?? [];
      if (gone !== undefined) { this.made.delete(old!); for (const m of [...gone.body, ...gone.gem]) { forget(m); m.removeFromParent(); } gone.bodyGeometry.dispose(); }
    }
    const k: KindMeshes = { kind: key, bodyGeometry: orbRingGeometry(look), gemGeometry: base.gemGeometry, body: [], gem: [], used: 0 };
    this.made.set(key, k);
    return k;
  }

  /** Adds one orb of kind `orb` (a content orb id; an unknown one is a spark orb) this frame, in the ring `ring` ('' = the shop's own for that kind). */
  pose(p: OrbPose, orb: string, ring = ''): void {
    const k = ring === '' ? (this.kinds.get(orb) ?? this.fallback) : this.inRing(orb, ring);
    if (k.used >= ORB_SLOTS) return;
    const i = k.used++;
    if (k.body[i] === undefined) this.grow(k);
    const sc = Math.max(0.001, p.scale);
    // body: yaw (the gem faces along it), then the wobble's roll, then the flight's tumble about the throw's right axis
    _q.setFromAxisAngle(_axis.set(0, 1, 0), p.yaw);
    _q2.setFromAxisAngle(_axis.set(0, 0, 1), p.roll);
    _q.multiply(_q2);
    _q2.setFromAxisAngle(_axis.set(1, 0, 0), p.spin);
    _q.multiply(_q2);
    _m.compose(_p.set(p.x, p.y, p.z), _q, _s.set(sc, sc, sc));
    place(k.body[i]!, _m);
    // the gem lifts out of its ring toward where the orb faces, and grows a little
    const open = Math.min(1, Math.max(0, p.open));
    if (open > 0) {
      const g = 1 + GEM_GROW * open;
      _g.makeScale(g, g, g).setPosition(0, 0, GEM_LIFT * open);
      _m.multiply(_g);
    }
    place(k.gem[i]!, _m);
  }

  /** Adds one dot of the aim's arc at (x, y, z), `k` 0..1 its size (the far dots shrink). */
  dot(x: number, y: number, z: number, k: number, color: string): void {
    if (this.dotsUsed >= ARC_DOTS) return;
    const i = this.dotsUsed++;
    const sc = Math.max(0.2, Math.min(1.2, k));
    _m.compose(_p.set(x, y, z), _q.identity(), _s.set(sc, sc, sc));
    this.dots.setMatrixAt(i, _m);
    this.dots.setColorAt(i, this.dotColor.set(color));
  }

  /** Ends the frame: shows what was posed. */
  commit(): void {
    for (const k of this.kinds.values()) this.show(k);
    for (const k of this.made.values()) this.show(k);
    this.dots.count = this.dotsUsed;
    this.dots.visible = this.dotsUsed > 0;
    if (this.dotsUsed > 0) {
      this.dots.instanceMatrix.needsUpdate = true;
      if (this.dots.instanceColor !== null) this.dots.instanceColor.needsUpdate = true;
    }
  }

  private show(k: KindMeshes): void {
    for (let i = 0; i < k.body.length; i++) { k.body[i]!.visible = i < k.used; k.gem[i]!.visible = i < k.used; }
  }

  /** How many orbs of each kind were posed in the last committed frame (tests, inspection). */
  counts(): Record<string, number> {
    const out: Record<string, number> = {};
    for (const [id, k] of [...this.kinds, ...this.made]) { let n = 0; for (const b of k.body) if (b.visible) n++; if (n > 0) out[id] = n; }
    return out;
  }

  /** Every orb and dot gone (a zone change). */
  clear(): void {
    this.begin();
    this.commit();
  }

  /** The warm-up objects: one ring, one gem (every kind has the same attributes, so the same programs), and a dot. */
  warmupObjects(): Object3D[] {
    const ring = new Mesh(this.fallback.bodyGeometry, this.material); const gem = new Mesh(this.fallback.gemGeometry, this.gemMaterial);
    ring.castShadow = true; gem.castShadow = true;
    const out: Object3D[] = [ring, gem];
    const d = new InstancedMesh(this.dots.geometry, this.material, 1);
    d.setMatrixAt(0, _m.identity());
    d.setColorAt(0, this.dotColor.set('#ffffff'));
    out.push(d);
    for (const o of out) o.userData.ewaCompileDeferred = true;   // nobody throws in the first seconds: they compile behind the first view
    return out;
  }

  dispose(): void {
    for (const k of this.kinds.values()) { k.bodyGeometry.dispose(); k.gemGeometry.dispose(); }
    for (const k of this.made.values()) k.bodyGeometry.dispose();
    this.dots.geometry.dispose();
    this.material.dispose();
    this.gemMaterial.dispose();
    this.object.removeFromParent();
  }
}
