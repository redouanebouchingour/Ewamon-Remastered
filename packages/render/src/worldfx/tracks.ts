/**
 * World effects: the tracks of a roaming legendary (SPEC §3.32; IMPLEMENTATION-NOTES "Tracks"). A dozen prints that come from somewhere and go on toward
 * the next track, and between them what only this one leaves behind: nine burnt lines, a star stamped into the ground, petals of ice.
 *
 * Low solid shapes lying in the ground, one merged mesh a track on the thrown orbs' material (vertex colour and a glow per vertex): no program, no
 * texture and no light of its own. The client says where and which (`set`); nothing here moves, so a frame costs nothing.
 */
import { BoxGeometry, Color, Float32BufferAttribute, Group, Mesh, SphereGeometry } from 'three/webgpu';
import type { BufferGeometry, Material } from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { forget } from '../forget.js';

export interface TrackMark {
  readonly x: number;
  readonly z: number;
  /** the way it went (rad, atan2(dx, dz)) */
  readonly yaw: number;
  readonly species: string;
}

interface Look { readonly pad: number; readonly toes: number; readonly stride: number; readonly dark: string; readonly rim: string; readonly glow: number; readonly sign: 'lines' | 'star' | 'petals' }
/** By who made them; anybody else leaves a plain paw. */
const LOOKS: Readonly<Record<string, Look>> = {
  raikitsune: { pad: 0.15, toes: 4, stride: 0.62, dark: '#1d1a20', rim: '#6f8fc4', glow: 0.35, sign: 'lines' },
  sunjaw: { pad: 0.3, toes: 4, stride: 1.05, dark: '#4a2415', rim: '#a5512a', glow: 0.06, sign: 'star' },
  hyoryu: { pad: 0.26, toes: 3, stride: 1.2, dark: '#a9c6d8', rim: '#e8f4fb', glow: 0.12, sign: 'petals' },
};
const PLAIN: Look = { pad: 0.18, toes: 4, stride: 0.7, dark: '#2c241e', rim: '#5b4a3a', glow: 0, sign: 'star' };
/** Prints on either side of the middle, and how far they stand off the line they follow (m). */
const PRINTS = 6; const OFF_M = 0.24;

const _c = new Color();
function part(g: BufferGeometry, hex: string, glow: number): BufferGeometry {
  const p = g.index !== null ? g.toNonIndexed() : g;
  if (p !== g) g.dispose();
  p.deleteAttribute('uv');
  const n = p.getAttribute('position').count; const col = new Float32Array(n * 3);
  _c.set(hex);
  for (let i = 0; i < n; i++) { col[i * 3] = _c.r; col[i * 3 + 1] = _c.g; col[i * 3 + 2] = _c.b; }
  p.setAttribute('color', new Float32BufferAttribute(col, 3));
  p.setAttribute('ewaGlow', new Float32BufferAttribute(new Float32Array(n).fill(glow), 1));
  return p;
}

/** One track in the world: `height` seats every print on its own piece of ground. */
export function trackGeometry(m: TrackMark, height: (x: number, z: number) => number): BufferGeometry {
  const l = LOOKS[m.species] ?? PLAIN; const out: BufferGeometry[] = [];
  const fx = Math.sin(m.yaw); const fz = Math.cos(m.yaw);
  /** `a` ahead along the way, `s` to its left */
  const lay = (g: BufferGeometry, a: number, s: number, lift: number, hex: string, glow: number, turn = 0): void => {
    const x = m.x + fx * a + fz * s; const z = m.z + fz * a - fx * s; const e = 0.25;
    g.rotateY(m.yaw + turn);
    // it lies on the slope
    g.rotateX(Math.atan2(height(x, z - e) - height(x, z + e), 2 * e) * -1); g.rotateZ(Math.atan2(height(x + e, z) - height(x - e, z), 2 * e));
    g.translate(x, height(x, z) + lift, z);
    out.push(part(g, hex, glow));
  };
  const flat = (rx: number, rz: number, seg = 8): BufferGeometry => new SphereGeometry(1, seg, 4).scale(rx, 0.028, rz);
  for (let i = -PRINTS; i <= PRINTS; i++) {
    if (Math.abs(i) < 1) continue;
    const a = i * l.stride + (i % 2) * 0.05; const s = (((i % 2) + 2) % 2 === 0 ? 1 : -1) * (OFF_M + l.pad * 0.4);
    lay(flat(l.pad * 1.28, l.pad * 1.2), a, s, 0.004, l.rim, l.glow);
    lay(flat(l.pad, l.pad * 0.92), a, s, 0.016, l.dark, 0);
    for (let t = 0; t < l.toes; t++) {
      const w = (t / (l.toes - 1) - 0.5) * 1.7; const r = l.pad * 0.34;
      lay(flat(r, r * 1.35, 6), a + l.pad * (1.35 - Math.abs(w) * 0.35), s + w * l.pad * 0.85, 0.014, l.dark, 0);
    }
  }
  if (l.sign === 'lines') for (let k = 0; k < 9; k++) {
    const u = (k - 4) / 4; const long = 1.5 - Math.abs(u) * 0.5;
    lay(new BoxGeometry(0.055, 0.02, long).translate(0, 0, long / 2), -0.35, u * 0.5, 0.016, k % 2 === 0 ? l.dark : '#2f3550', k % 2 === 0 ? 0 : 0.5, u * -0.5);
  } else if (l.sign === 'star') for (let k = 0; k < 9; k++) {
    const g = (k / 9) * Math.PI * 2 + (k % 3) * 0.2; const long = 0.9 + ((k * 7) % 5) * 0.22;
    lay(new BoxGeometry(0.07, 0.022, long).translate(0, 0, long / 2 + 0.25), 0, 0, 0.012, l.dark, 0, g);
    lay(new BoxGeometry(0.04, 0.02, long * 0.5).translate(0, 0, long * 0.35), Math.cos(g) * long * 0.7, Math.sin(g) * long * 0.7, 0.012, l.dark, 0, g + 0.7);
  } else for (let k = 0; k < 7; k++) {
    const g = k * 2.4; const r = 0.25 + k * 0.13;
    lay(new SphereGeometry(1, 8, 5).scale(0.11, 0.03, 0.3).rotateX(-0.5 - (k % 3) * 0.25).translate(0, 0.09, 0), Math.cos(g) * r, Math.sin(g) * r, 0, k % 2 === 0 ? l.rim : '#c4e0f2', 0.22, g);
  }
  const g = mergeGeometries(out)!;
  for (const p of out) p.dispose();
  g.computeBoundingSphere();
  return g;
}

export class Tracks {
  readonly root = new Group();
  private readonly meshes: Mesh[] = [];

  constructor(private readonly material: Material) { this.root.name = 'ewa:tracks'; }

  get count(): number { return this.meshes.length; }

  set(marks: readonly TrackMark[], height: (x: number, z: number) => number): void {
    this.clear();
    for (const m of marks) {
      const mesh = new Mesh(trackGeometry(m, height), this.material);
      mesh.name = 'ewa:track'; mesh.castShadow = false; mesh.receiveShadow = true;
      this.root.add(mesh); this.meshes.push(mesh);
    }
  }

  clear(): void {
    for (const m of this.meshes) { forget(m); m.removeFromParent(); m.geometry.dispose(); }
    this.meshes.length = 0;
  }
  dispose(): void { this.clear(); }
}
