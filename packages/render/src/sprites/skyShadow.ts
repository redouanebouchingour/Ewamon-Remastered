/**
 * The shadow of something long flying high over the ground (IMPLEMENTATION-NOTES "Wild lives"): a row of the pool's own contact decals that
 * winds along its way, wide at the shoulders, thin at the tail, each laid on the ground under it. No material or program of its own.
 */
import { Group, Mesh, Quaternion, Vector3 } from 'three/webgpu';
import { LAYERS } from '../descriptors.js';
import type { BillboardPool } from './billboard.js';
import { BILLBOARD } from './tables.js';

export const SKY_SHADOW = Object.freeze({ parts: 22, longM: 25, wideM: 5.2, waves: 1.15, swayM: 2.3 });
const FLAT = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2);

export class SkyShadow {
  readonly object = new Group();
  private readonly parts: { readonly mesh: Mesh; readonly ud: { shade: number; readonly ewaDecal: true } }[] = [];

  constructor(pool: Pick<BillboardPool, 'decalGeometry' | 'decalMaterial'>) {
    this.object.name = 'ewa:sky-shadow'; this.object.visible = false;
    for (let i = 0; i < SKY_SHADOW.parts; i++) {
      const ud = { shade: 0, ewaDecal: true as const };
      const mesh = new Mesh(pool.decalGeometry, pool.decalMaterial);
      mesh.userData = ud; mesh.quaternion.copy(FLAT); mesh.renderOrder = BILLBOARD.decalRenderOrder; mesh.layers.set(LAYERS.decals);
      mesh.castShadow = false; mesh.receiveShadow = false; mesh.name = 'ewa:sky-shadow';
      this.object.add(mesh); this.parts.push({ mesh, ud });
    }
  }

  /** Its head at (x, z), going `yaw` (0 faces +Z), `k` how dark (0 = away). `tS` winds the body. Allocates nothing. */
  place(x: number, z: number, yaw: number, k: number, tS: number, height: (x: number, z: number) => number): void {
    const on = k > 0.01; this.object.visible = on;
    if (!on) return;
    const S = SKY_SHADOW; const fx = Math.sin(yaw); const fz = Math.cos(yaw);
    for (let i = 0; i < this.parts.length; i++) {
      const u = i / (this.parts.length - 1); const back = u * S.longM; const sway = Math.sin(u * Math.PI * 2 * S.waves - tS * 2.4) * S.swayM * (0.25 + u);
      const px = x - fx * back + fz * sway; const pz = z - fz * back - fx * sway; const p = this.parts[i]!;
      const w = S.wideM * (i === 0 ? 0.72 : i === 3 ? 1.5 : 1 - u * 0.72);
      p.mesh.position.set(px, height(px, pz) + 0.05, pz); p.mesh.scale.set(w, w, 1); p.ud.shade = Math.min(1, k) * (0.95 - u * 0.35);
    }
  }

  dispose(): void { this.object.removeFromParent(); this.object.clear(); }
}
