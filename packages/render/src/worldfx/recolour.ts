/**
 * World effects: bringing the colour back (SPEC §3.38, §10.7.18). Over each spot where an Ewamon used to live stands a tall, soft beam of pale light with a
 * pool of it on the ground, to be found from across a grey field; when its name is called the light opens wide once and is gone.
 *
 * All of it is the bells' air material (cards that glow): no program of its own, no real light. Written per frame without allocating.
 */
import { BufferAttribute, BufferGeometry, DynamicDrawUsage, Group, Mesh } from 'three/webgpu';
import type { Material, PerspectiveCamera } from 'three/webgpu';
import { LAYERS } from '../descriptors.js';

export interface MemorySpot { readonly x: number; readonly y: number; readonly z: number }

export const MEMORY_LIGHT = Object.freeze({
  /** spots of a place, the beam's height and width, the pool's radius (m) */
  spots: 4, beamH: 7, beamW: 0.8, poolM: 2.3,
  /** how long the opening takes (s), and how far the pool goes with it (m) */
  openS: 1.3, openM: 11,
  /** nearer to the lens than this the beam gives way (m) */
  nearM: 5,
});

interface Light { on: boolean; k: number; open: number; x: number; y: number; z: number }

export class MemoryLights {
  readonly root = new Group();
  private readonly lights: Light[] = Array.from({ length: MEMORY_LIGHT.spots }, () => ({ on: false, k: 0, open: -1, x: 0, y: 0, z: 0 }));
  private readonly pos: BufferAttribute;
  private readonly col: BufferAttribute;
  private readonly mesh: Mesh;
  private t = 0;

  constructor(air: Material) {
    this.root.name = 'ewa:memory-lights'; this.root.visible = false;
    const quads = MEMORY_LIGHT.spots * 2; const g = new BufferGeometry(); const uv = new Float32Array(quads * 8); const idx: number[] = [];
    for (let q = 0; q < quads; q++) { uv.set([0, 0, 1, 0, 0, 1, 1, 1], q * 8); idx.push(q * 4, q * 4 + 1, q * 4 + 2, q * 4 + 2, q * 4 + 1, q * 4 + 3); }
    this.pos = new BufferAttribute(new Float32Array(quads * 12), 3); this.col = new BufferAttribute(new Float32Array(quads * 16), 4);
    this.pos.setUsage(DynamicDrawUsage); this.col.setUsage(DynamicDrawUsage);
    g.setAttribute('position', this.pos); g.setAttribute('aTint', this.col); g.setAttribute('uv', new BufferAttribute(uv, 2)); g.setAttribute('aKind', new BufferAttribute(Float32Array.from({ length: quads * 4 }, (_, v) => Math.floor(v / 4) % 2), 1));   // the beam fades at its sides and ends, the pool is round
     g.setIndex(idx);
    this.mesh = new Mesh(g, air); this.mesh.name = 'ewa:memory-lights:air'; this.mesh.frustumCulled = false; this.mesh.castShadow = false; this.mesh.receiveShadow = false; this.mesh.layers.set(LAYERS.fx); this.mesh.renderOrder = 6;
    this.root.add(this.mesh);
  }

  /** The spots that wait to be called, by their number (null: nothing there). */
  set(spots: readonly (MemorySpot | null)[]): void {
    this.lights.forEach((l, i) => {
      const s = spots[i] ?? null;
      l.on = s !== null;
      if (s === null) { if (l.open < 0) l.k = 0; return; }
      l.x = s.x; l.y = s.y; l.z = s.z; l.open = -1;
    });
    this.root.visible = this.lights.some((l) => l.on || l.open >= 0);
  }

  /** The `i`th was called: its light opens and goes. */
  open(i: number): void { const l = this.lights[i]; if (l !== undefined) { l.on = false; l.open = 0; this.root.visible = true; } }

  update(dtS: number, camera: PerspectiveCamera, daylight: number): void {
    if (!this.root.visible) return;
    const dt = Math.min(0.1, Math.max(0, dtS)); this.t += dt;
    const p = this.pos.array as Float32Array; const c = this.col.array as Float32Array; const L = MEMORY_LIGHT;
    const day = 0.55 + 0.45 * Math.min(1, Math.max(0, daylight)); let any = false;
    for (let i = 0; i < this.lights.length; i++) {
      const l = this.lights[i]!; const at = i * 24; const tint = i * 32;
      if (l.open >= 0) { l.open += dt / L.openS; if (l.open >= 1) { l.open = -1; l.k = 0; } }
      l.k = l.on ? Math.min(1, l.k + dt * 1.6) : l.open >= 0 ? 1 : 0;
      if (l.k <= 0) { p.fill(0, at, at + 24); c.fill(0, tint, tint + 32); continue; }
      any = true;
      const o = Math.max(0, l.open); const gone = (1 - o) ** 1.6; const breath = 0.82 + 0.18 * Math.sin(this.t * 1.7 + i * 2.1);
      const dx = camera.position.x - l.x; const dz = camera.position.z - l.z; const h = Math.hypot(dx, dz) || 1; const rx = dz / h; const rz = -dx / h;
      const near = Math.min(1, Math.max(0.15, (h - 1.5) / L.nearM));
      // farther off the beam is wider, so it does not shrink to a hair across the field
      const w = (L.beamW + h * 0.012) * (1 + o * 1.6); const top = L.beamH * (1 + o * 0.5); const r = L.poolM + (L.openM - L.poolM) * (1 - (1 - o) ** 3) * (l.open >= 0 ? 1 : 0);
      const lo = l.y - top * 0.42; const hi = l.y + top; const gy = l.y + 0.07;
      p[at] = l.x - rx * w; p[at + 1] = lo; p[at + 2] = l.z - rz * w; p[at + 3] = l.x + rx * w; p[at + 4] = lo; p[at + 5] = l.z + rz * w;
      p[at + 6] = l.x - rx * w; p[at + 7] = hi; p[at + 8] = l.z - rz * w; p[at + 9] = l.x + rx * w; p[at + 10] = hi; p[at + 11] = l.z + rz * w;
      p[at + 12] = l.x - r; p[at + 13] = gy; p[at + 14] = l.z - r; p[at + 15] = l.x + r; p[at + 16] = gy; p[at + 17] = l.z - r;
      p[at + 18] = l.x - r; p[at + 19] = gy; p[at + 20] = l.z + r; p[at + 21] = l.x + r; p[at + 22] = gy; p[at + 23] = l.z + r;
      for (let k = 0; k < 8; k++) {
        const j = tint + k * 4; const pool = k >= 4; const a = l.k * gone * (pool ? 0.5 : 0.34 * near) * breath * day;
        c[j] = 1.5; c[j + 1] = 1.42; c[j + 2] = 1.12; c[j + 3] = a;
      }
    }
    this.root.visible = any;
    this.pos.needsUpdate = true; this.col.needsUpdate = true;
  }

  dispose(): void { this.root.removeFromParent(); this.mesh.geometry.dispose(); }
}
