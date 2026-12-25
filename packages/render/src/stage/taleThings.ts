/**
 * The small things of the side stories (content `TALE_POSTS` of kind `thing`): a clock, a sign, a lunch tin, a table laid for tea, a chair, a tent, a
 * book on a table. Like the townspeople's broom they have the attribute formats of the people's GLBs and wear their material, so nothing compiles when a
 * story puts one down. One geometry per kind; the origin is on the ground, the front looks along +z.
 */
import { Group, SkinnedMesh, Sphere, Vector3 } from 'three/webgpu';
import type { BufferGeometry, Material } from 'three/webgpu';
import { forget } from '../forget.js';
import { LAYERS } from '../descriptors.js';
import { personGeometry, stillSkeleton } from './broom.js';

export const TALE_THINGS = ['clock', 'sign', 'tin', 'tea2', 'tea3', 'chair', 'tent', 'book', 'mugs'] as const;
export type TaleThingKind = (typeof TALE_THINGS)[number];

type V = readonly [number, number, number];
/** Half the size of the box each kind fits in (m): the geometry is stored in −1 … 1. */
const SIZE: Readonly<Record<TaleThingKind, number>> = { clock: 2, sign: 2, tin: 0.4, tea2: 1, tea3: 1, chair: 1.2, tent: 2.4, book: 1.2, mugs: 1.2 };

// linear colours
const WOOD: V = [0.26, 0.14, 0.065]; const PALE: V = [0.47, 0.31, 0.16]; const DARK: V = [0.09, 0.05, 0.03]; const CHALK: V = [0.72, 0.68, 0.58];
const CHINA: V = [0.66, 0.66, 0.62]; const TEA: V = [0.2, 0.075, 0.02]; const BLUE: V = [0.08, 0.16, 0.32]; const BRASS: V = [0.5, 0.3, 0.07];
const TIN: V = [0.3, 0.33, 0.35]; const BREAD: V = [0.55, 0.36, 0.16]; const CANVAS: V = [0.42, 0.36, 0.25]; const INK: V = [0.025, 0.022, 0.03]; const RED: V = [0.34, 0.045, 0.035]; const ENAMEL: V = [0.03, 0.15, 0.6];

class Parts {
  readonly pos: number[] = []; readonly nrm: number[] = []; readonly col: number[] = []; readonly idx: number[] = [];
  constructor(private readonly s: number) {}
  face(pts: readonly V[], c: V): void {
    const [a, b, d] = [pts[0]!, pts[1]!, pts[2]!];
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; const w = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    const n = [u[1]! * w[2]! - u[2]! * w[1]!, u[2]! * w[0]! - u[0]! * w[2]!, u[0]! * w[1]! - u[1]! * w[0]!];
    const l = Math.hypot(n[0]!, n[1]!, n[2]!) || 1;
    const o = this.pos.length / 3;
    for (const p of pts) { this.pos.push(p[0] / this.s, p[1] / this.s, p[2] / this.s); this.nrm.push(n[0]! / l, n[1]! / l, n[2]! / l); this.col.push(c[0], c[1], c[2]); }
    for (let i = 2; i < pts.length; i++) this.idx.push(o, o + i - 1, o + i);
  }
  /** A box: its middle, its half sizes, turned by `yaw` and tipped back by `tip` about its middle. */
  box(m: V, h: V, c: V, yaw = 0, tip = 0): void {
    const at = (x: number, y: number, z: number): V => {
      const y1 = y * Math.cos(tip) - z * Math.sin(tip); const z1 = y * Math.sin(tip) + z * Math.cos(tip);
      return [m[0] + x * Math.cos(yaw) + z1 * Math.sin(yaw), m[1] + y1, m[2] - x * Math.sin(yaw) + z1 * Math.cos(yaw)];
    };
    const [x, y, z] = h; const shade = (k: number): V => [c[0] * k, c[1] * k, c[2] * k];
    this.face([at(-x, -y, z), at(x, -y, z), at(x, y, z), at(-x, y, z)], c); this.face([at(x, -y, -z), at(-x, -y, -z), at(-x, y, -z), at(x, y, -z)], shade(0.8));
    this.face([at(x, -y, z), at(x, -y, -z), at(x, y, -z), at(x, y, z)], shade(0.9)); this.face([at(-x, -y, -z), at(-x, -y, z), at(-x, y, z), at(-x, y, -z)], shade(0.9));
    this.face([at(-x, y, z), at(x, y, z), at(x, y, -z), at(-x, y, -z)], c); this.face([at(-x, -y, -z), at(x, -y, -z), at(x, -y, z), at(-x, -y, z)], shade(0.6));
  }
  /** A round thing with eight sides (or `N`), standing: r0 below, r1 above. `open`: no lid, but a rim this wide (m) and an inside `deep` (m), in its own colours. */
  tub(m: V, r0: number, r1: number, hy: number, c: V, top: V = c, N = 8, open: { readonly rim: number; readonly deep: number; readonly wall: V; readonly floor: V } | null = null): void {
    const ring = (r: number, y: number, i: number): V => { const a = ((i + 0.5) / N) * Math.PI * 2; return [m[0] + Math.sin(a) * r, m[1] + y, m[2] + Math.cos(a) * r]; };
    for (let i = 0; i < N; i++) this.face([ring(r0, -hy, i), ring(r0, -hy, i + 1), ring(r1, hy, i + 1), ring(r1, hy, i)], c);
    if (open === null) { this.face(Array.from({ length: N }, (_, i) => ring(r1, hy, i)), top); return; }
    const q = r1 - open.rim; const y = hy - open.deep;
    for (let i = 0; i < N; i++) { this.face([ring(r1, hy, i), ring(r1, hy, i + 1), ring(q, hy, i + 1), ring(q, hy, i)], top); this.face([ring(q, hy, i), ring(q, hy, i + 1), ring(q * 0.88, y, i + 1), ring(q * 0.88, y, i)], open.wall); }
    this.face(Array.from({ length: N }, (_, i) => ring(q * 0.88, y, i)), open.floor);
  }
}

function cup(p: Parts, x: number, y: number, z: number, full: boolean): void {
  p.tub([x, y + 0.008, z], 0.05, 0.075, 0.008, CHINA);
  if (full) p.tub([x, y + 0.05, z], 0.028, 0.045, 0.034, CHINA, TEA); else p.tub([x, y + 0.05, z], 0.045, 0.028, 0.034, CHINA);
  p.box([x + 0.055, y + 0.052, z], [0.012, 0.016, 0.005], CHINA);
}
function table(p: Parts, y: number, hx: number, hz: number, c: V): void {
  p.box([0, y - 0.02, 0], [hx, 0.02, hz], c);
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) p.box([sx * (hx - 0.05), (y - 0.04) / 2, sz * (hz - 0.05)], [0.025, (y - 0.04) / 2, 0.025], WOOD);
}

const BUILD: Readonly<Record<TaleThingKind, (p: Parts) => void>> = {
  clock: (p) => {
    p.box([0, 0.06, 0], [0.24, 0.06, 0.16], DARK); p.box([0, 0.72, 0], [0.18, 0.6, 0.12], WOOD); p.box([0, 1.52, 0], [0.24, 0.22, 0.15], WOOD);
    p.box([0, 1.77, 0], [0.27, 0.03, 0.18], DARK); p.box([0, 0.75, 0.122], [0.1, 0.42, 0.004], INK);
    // the weight and the bob, the face, two hands that do not agree
    p.box([-0.03, 0.86, 0.13], [0.02, 0.09, 0.012], BRASS); p.box([0.035, 0.6, 0.13], [0.03, 0.03, 0.01], BRASS); p.box([0.035, 0.84, 0.13], [0.005, 0.24, 0.004], BRASS);
    p.box([0, 1.52, 0.152], [0.17, 0.17, 0.006], CHALK); p.box([0, 1.58, 0.161], [0.008, 0.07, 0.003], INK); p.box([0.045, 1.52, 0.161], [0.05, 0.009, 0.003], INK);
  },
  sign: (p) => {
    p.box([-0.36, 0.55, 0], [0.035, 0.55, 0.035], WOOD); p.box([0.36, 0.55, 0], [0.035, 0.55, 0.035], WOOD);
    p.box([0, 0.96, 0.045], [0.52, 0.27, 0.02], PALE); p.box([0, 1.25, 0.03], [0.56, 0.02, 0.06], DARK);
    for (const [y, w, x] of [[1.11, 0.34, 0], [1.02, 0.42, 0.01], [0.94, 0.38, -0.03], [0.86, 0.4, 0], [0.78, 0.2, -0.16]] as const) p.box([x, y, 0.067], [w, 0.014, 0.002], INK);
  },
  tin: (p) => {
    p.box([0, 0.055, 0], [0.13, 0.055, 0.085], TIN); p.box([0, 0.112, 0.004], [0.115, 0.004, 0.07], DARK); p.box([-0.03, 0.125, 0.005], [0.06, 0.016, 0.05], BREAD, 0.2); p.box([-0.03, 0.142, 0.005], [0.058, 0.004, 0.048], CHALK, 0.2);
    // the lid stands open behind, with its dent
    p.box([0, 0.19, -0.1], [0.13, 0.08, 0.008], TIN, 0, -0.3); p.box([0.04, 0.2, -0.094], [0.035, 0.03, 0.006], DARK, 0, -0.3);
  },
  tea2: (p) => tea(p, false),
  tea3: (p) => tea(p, true),
  chair: (p) => {
    p.box([0, 0.44, 0], [0.22, 0.02, 0.21], PALE);
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) p.box([sx * 0.19, 0.21, sz * 0.18], [0.02, 0.21, 0.02], WOOD);
    p.box([-0.19, 0.7, -0.19], [0.02, 0.26, 0.02], WOOD); p.box([0.19, 0.7, -0.19], [0.02, 0.26, 0.02], WOOD); p.box([0, 0.86, -0.19], [0.19, 0.055, 0.012], PALE); p.box([0, 0.68, -0.19], [0.19, 0.03, 0.01], PALE);
    p.box([0, 0.475, 0], [0.19, 0.016, 0.18], BLUE);
  },
  tent: (p) => {
    // a ridge of canvas, mended twice, a flap folded back, and the flag of nobody in particular
    const w = 1.15; const h = 1.7; const d = 1.35; const roof = (k: number): V => [CANVAS[0] * k, CANVAS[1] * k, CANVAS[2] * k];
    p.face([[w, 0, d], [w, 0, -d], [0, h, -d], [0, h, d]], roof(1)); p.face([[-w, 0, -d], [-w, 0, d], [0, h, d], [0, h, -d]], roof(0.86)); p.face([[w, 0, -d], [-w, 0, -d], [0, h, -d]], roof(0.7));
    p.face([[w, 0, d - 0.02], [0.32, 0, d - 0.02], [0, h, d - 0.02]], roof(0.78)); p.face([[-0.32, 0, d - 0.02], [-w, 0, d - 0.02], [0, h, d - 0.02]], roof(0.72)); p.face([[-0.32, 0, d - 0.3], [0.32, 0, d - 0.3], [0, h - 0.1, d - 0.3]], INK);
    p.box([0, 0.95, d + 0.02], [0.025, 0.95, 0.025], WOOD); p.box([0.22, 1.77, d + 0.02], [0.2, 0.12, 0.006], RED);
    p.box([0.62, 0.86, 0.35], [0.16, 0.006, 0.14], PALE, 0.3, 0); p.box([1.32, 0.16, d - 0.3], [0.13, 0.16, 0.13], TIN);
  },
  book: (p) => {
    table(p, 0.76, 0.52, 0.32, PALE);
    p.box([0, 0.785, 0.02], [0.27, 0.025, 0.19], DARK); p.box([-0.125, 0.815, 0.02], [0.12, 0.012, 0.17], CHALK, 0, 0.04); p.box([0.125, 0.815, 0.02], [0.12, 0.012, 0.17], CHALK, 0, 0.04);
    for (let i = 0; i < 5; i++) { p.box([-0.125, 0.829, -0.09 + i * 0.05], [0.085, 0.002, 0.006], INK); p.box([0.125, 0.829, -0.09 + i * 0.05], [0.085, 0.002, 0.006], INK); }
    p.box([0.4, 0.768, 0.12], [0.028, 0.006, 0.02], BRASS); p.box([0.46, 0.768, 0.12], [0.028, 0.006, 0.02], BRASS);
  },
  // a kitchen in Skyrend: a low board by the wall with twelve places and eleven mugs. The twelfth has ears (content `data/mugs.ts`)
  mugs: (p) => {
    const at = (i: number): readonly [number, number] => [((i % 6) - (MUGS.empty % 6)) * MUGS.x, (Math.floor(i / 6) - Math.floor(MUGS.empty / 6)) * MUGS.z];
    const mx = (at(0)[0] + at(5)[0]) / 2; const mz = (at(0)[1] + at(6)[1]) / 2;
    p.box([mx, 0.01, mz], [MUGS.x * 3, 0.01, MUGS.z * 1.02], PALE); p.box([mx, 0.045, mz - MUGS.z * 0.98], [MUGS.x * 3, 0.045, 0.012], WOOD);
    for (let i = 0; i < 12; i++) if (i !== MUGS.empty) mug(p, at(i)[0], 0.02, at(i)[1], 0.6 + ((i * 37) % 11) * 0.12, i === 3 || i === 10);
  },
};

/** The board of mugs: how far apart they stand (m) and which place is free, in the front row. The free place is the thing's origin: there the twelfth sleeps. */
const MUGS = { x: 0.29, z: 0.3, empty: 8 } as const;
/** Blue enamel with a white rim, as big as the one with ears; `chip`: somebody dropped it. */
function mug(p: Parts, x: number, y: number, z: number, turn: number, chip: boolean): void {
  p.tub([x, y + 0.076, z], 0.104, 0.114, 0.076, ENAMEL, ENAMEL, 14, { rim: 0.002, deep: 0.135, wall: CHINA, floor: CHINA }); p.tub([x, y + 0.158, z], 0.119, 0.121, 0.008, CHINA, CHINA, 14, { rim: 0.013, deep: 0.13, wall: [0.36, 0.37, 0.38], floor: [0.16, 0.17, 0.19] });
  const c = Math.sin(turn); const s = Math.cos(turn); const at = (r: number, h: number): V => [x + c * r, y + h, z + s * r];
  p.box(at(0.165, 0.085), [0.012, 0.045, 0.014], ENAMEL, turn); p.box(at(0.137, 0.127), [0.012, 0.01, 0.036], ENAMEL, turn); p.box(at(0.137, 0.044), [0.012, 0.01, 0.036], ENAMEL, turn);
  for (let i = 0; i < 10; i++) { const a = turn + 0.55 + i * 0.52; const h = 0.026 + ((i * 53) % 11) * 0.011; const k = 0.0045 + 0.0012 * (i % 3); p.box([x + Math.sin(a) * (0.1025 + h * 0.066), y + h, z + Math.cos(a) * (0.1025 + h * 0.066)], [k, k, 0.003], CHINA, a); }
  if (chip) p.box([x + Math.sin(0.3) * 0.1, y + 0.02, z + Math.cos(0.3) * 0.1], [0.022, 0.016, 0.006], INK, 0.3);
}

function tea(p: Parts, three: boolean): void {
  table(p, 0.62, 0.42, 0.34, WOOD); p.box([0, 0.624, 0], [0.36, 0.004, 0.36], CHALK);
  // hers is by her, his stands by the other chair; the third has a chip and is anybody's
  cup(p, -0.16, 0.628, -0.2, true); cup(p, -0.02, 0.628, 0.21, !three);
  if (three) cup(p, 0.26, 0.628, 0.03, true);
  p.tub([0.12, 0.7, -0.09], 0.075, 0.055, 0.07, BLUE); p.box([0.12, 0.785, -0.09], [0.014, 0.014, 0.014], BRASS); p.box([0.21, 0.72, -0.09], [0.04, 0.012, 0.012], BLUE); p.box([0.035, 0.7, -0.09], [0.012, 0.04, 0.01], BLUE);
}

const made = new Map<TaleThingKind, { readonly g: BufferGeometry; users: number }>();

export class TaleThing {
  readonly object = new Group();
  private readonly mesh: SkinnedMesh;
  private disposed = false;

  constructor(readonly kind: TaleThingKind, material: Material) {
    let m = made.get(kind);
    if (m === undefined) {
      const p = new Parts(SIZE[kind]);
      BUILD[kind](p);
      made.set(kind, (m = { g: personGeometry(`ewa:tale:${kind}`, p.pos, p.nrm, p.col, p.idx), users: 0 }));
    }
    m.users++;
    const mesh = new SkinnedMesh(m.g, material);
    mesh.name = `ewa:tale:${kind}`;
    mesh.userData = { sharp: 0, ewaActor: 'tale' };
    mesh.receiveShadow = true; mesh.castShadow = kind !== 'tin';
    mesh.layers.enable(LAYERS.dynamicShadow);
    mesh.boundingSphere = new Sphere(new Vector3(0, 0.5, 0), 1.3);
    this.object.name = mesh.name;
    this.object.scale.setScalar(SIZE[kind]);
    stillSkeleton(mesh, this.object);
    this.mesh = mesh;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    forget(this.object);
    this.object.removeFromParent();
    this.mesh.skeleton.dispose();
    const m = made.get(this.kind);
    if (m !== undefined && --m.users === 0) { m.g.dispose(); made.delete(this.kind); }
  }
}
