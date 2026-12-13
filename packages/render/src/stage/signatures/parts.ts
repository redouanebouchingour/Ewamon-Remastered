/**
 * Parts several 3D signatures share (stage/signatures/*): a gauntleted fist, expanding rings and bursts.
 */
import { Group, Vector3 } from 'three/webgpu';
import type { Mesh } from 'three/webgpu';
import { alphaOf, easeOut, lerp, seg } from '../signatureKit.js';
import type { SigKit } from '../signatureKit.js';

/** A fist pointing +z of `group` (aim it with `group.lookAt`): knuckles, thumb, a cuff, a wrist, a glowing forearm. */
export interface Fist {
  readonly group: Group;
  readonly parts: readonly Mesh[];
  readonly shell: Mesh;
  readonly arm: Mesh;
}

export function buildFist(k: SigKit, name: string, o: { readonly skin: string; readonly knuckle: string; readonly rim: string; readonly cuff: string; readonly glow: string }): Fist {
  const group = new Group();
  group.name = name;
  const body = new Group();            // built along +x, turned so +x → +z
  body.rotation.y = -Math.PI / 2;
  group.add(body);
  const parts: Mesh[] = [];
  const fist = k.solidMesh(k.box, `${name}:fist`, o.skin, 1, o.rim, 4.5);
  fist.scale.set(0.26, 0.26, 0.24);
  parts.push(fist);
  for (let f = 0; f < 4; f++) {
    const fin = k.solidMesh(k.capsule, `${name}:finger:${f}`, o.knuckle, 1, o.rim, 5);
    fin.rotation.z = Math.PI / 2;
    fin.scale.set(0.1, 0.068, 0.068);
    fin.position.set(0.135, 0.01, -0.096 + f * 0.064);
    parts.push(fin);
  }
  const thumb = k.solidMesh(k.capsule, `${name}:thumb`, o.knuckle, 1, o.rim, 5);
  thumb.scale.set(0.16, 0.06, 0.06); thumb.position.set(0.06, -0.1, 0.12); thumb.rotation.y = 0.35;
  parts.push(thumb);
  const cuff = k.solidMesh(k.ring, `${name}:cuff`, o.cuff, 1.6, '#fff8e0', 3.5);
  cuff.rotation.y = Math.PI / 2;
  cuff.scale.set(0.15, 0.15, 0.5); cuff.position.set(-0.17, 0, 0);
  parts.push(cuff);
  const wrist = k.solidMesh(k.rod, `${name}:wrist`, o.skin, 0.6, o.rim, 3);
  wrist.scale.set(0.16, 0.12, 0.12); wrist.position.set(-0.2, 0, 0);
  parts.push(wrist);
  body.add(...parts);
  const arm = k.glowMesh(k.rod, `${name}:arm`, o.glow, 2.4, 0.9);
  arm.scale.set(0.5, 0.11, 0.11); arm.position.set(-0.5, 0, 0);
  const shell = k.glowMesh(k.ball, `${name}:shell`, o.glow, 1.8, 0.9);
  shell.scale.setScalar(0.26);
  body.add(arm, shell);
  group.visible = false;
  return { group, parts, shell, arm };
}

/** A ring or ball growing from r0 to r1 over [t0, t1] while it fades from `a`; hidden outside. */
export function grow(m: Mesh, t: number, t0: number, t1: number, r0: number, r1: number, a: number): void {
  const k = seg(t, t0, t1);
  m.scale.setScalar(Math.max(1e-4, lerp(r0, r1, easeOut(k))));
  alphaOf(m, t >= t0 && t < t1 ? (1 - k) * a : 0);
}

/** Like `grow`, flat on the ground (a torus lying down): radius only in x / y of the torus. */
export function growFlat(m: Mesh, t: number, t0: number, t1: number, r0: number, r1: number, a: number): void {
  const k = seg(t, t0, t1);
  const r = Math.max(1e-4, lerp(r0, r1, easeOut(k)));
  m.scale.set(r, r, 0.6);
  alphaOf(m, t >= t0 && t < t1 ? (1 - k) * a : 0);
}

/** A jagged bolt of `n` straight segments between two points, its kinks jittering in the camera's plane. */
export class Bolt {
  readonly segs: Mesh[] = [];
  private readonly pts: Vector3[] = [];

  constructor(k: SigKit, name: string, hex: string, gain: number, n = 5) {
    for (let i = 0; i < n; i++) this.segs.push(k.glowMesh(k.beam, `${name}:${i}`, hex, gain, 0.2));
    for (let i = 0; i <= n; i++) this.pts.push(new Vector3());
  }

  /** Lays the bolt from `a` to `b`; `seed` picks the kinks (change it to make the bolt flicker), `jit` is in metres. */
  set(a: Vector3, b: Vector3, camR: Vector3, camU: Vector3, seed: number, jit: number, r: number, alpha: number): void {
    const n = this.segs.length;
    for (let i = 0; i <= n; i++) {
      const p = this.pts[i]!.copy(a).lerp(b, i / n);
      if (i > 0 && i < n) {
        const h1 = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453;
        const h2 = Math.sin(seed * 39.3468 + i * 11.135) * 24634.6345;
        p.addScaledVector(camR, (h1 - Math.floor(h1) - 0.5) * 2 * jit).addScaledVector(camU, (h2 - Math.floor(h2) - 0.5) * 2 * jit);
      }
    }
    for (let i = 0; i < n; i++) {
      const m = this.segs[i]!;
      if (alpha <= 0.002) { alphaOf(m, 0); continue; }
      m.position.copy(this.pts[i]!);
      m.lookAt(this.pts[i + 1]!);
      m.scale.set(r, r, Math.max(1e-4, this.pts[i]!.distanceTo(this.pts[i + 1]!)));
      alphaOf(m, alpha);
    }
  }

  hide(): void { for (const m of this.segs) alphaOf(m, 0); }
}
