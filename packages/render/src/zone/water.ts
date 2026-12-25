/**
 * SPEC §10.5.6 — water surfaces. One mesh per heightfield water body: a 0.5 m grid at the body's level over its
 * extent (+1.5 m), keeping only cells where the plane is above the terrain somewhere (the bank clips the rest by
 * depth), with the build-time `depthBelow` attribute (level − terrain height, ≥ 0) that the library's water graph
 * turns into the shallow → deep tint (no depth-buffer read). `castShadow = false`, `receiveShadow = true`.
 */
import { BufferAttribute, BufferGeometry, Mesh, Vector3 } from 'three/webgpu';
import type { Material } from 'three/webgpu';
import type { HeightfieldData } from '../contracts.js';
import { WATER_DEPTH_ATTRIBUTE, linearRgb } from '../materials/graph.js';
import { surfaceDef, type SurfaceId } from '../materials/surfaces.js';
import { drain, type Steps } from '../steps.js';
import { heightClamped, waterAt, type WaterBody } from '../terrain/field.js';
import { boundsSteps } from './geo.js';

const _c = new Vector3();

/** Grid points a water step looks at. */
const WATER_POINTS = 24576;

export function buildWaterMesh(h: HeightfieldData, body: WaterBody, surface: SurfaceId, material: Material): Mesh | null {
  return drain(waterMeshSteps(h, body, surface, material));
}

/** `buildWaterMesh` as resumable steps (steps.ts): a yield every `WATER_POINTS` grid points measured, meshed or written. */
export function* waterMeshSteps(h: HeightfieldData, body: WaterBody, surface: SurfaceId, material: Material): Steps<Mesh | null> {
  const step = Math.min(0.5, h.step);
  const pad = 1.5;
  const x0 = body.x0 - pad; const x1 = body.x1 + pad; const z0 = body.z0 - pad; const z1 = body.z1 + pad;
  const nx = Math.round((x1 - x0) / step); const nz = Math.round((z1 - z0) / step);
  const level = body.level;
  const cols = nx + 1;
  const rows = Math.max(1, Math.floor(WATER_POINTS / cols));           // grid rows in a step
  const depth = new Float32Array(cols * (nz + 1));
  const measure = (from: number, to: number): void => {
    for (let j = from; j < to; j++) for (let i = 0; i <= nx; i++) depth[j * cols + i] = level - heightClamped(h, x0 + i * step, z0 + j * step);
  };
  for (let j = 0; j <= nz; j += rows) { measure(j, Math.min(nz + 1, j + rows)); yield 'water:depth'; }
  // the grid point of each vertex, and one more than the vertex of each grid point (0 = none yet)
  const at = new Uint32Array(cols * (nz + 1)); const vertex = new Uint32Array(cols * (nz + 1));
  const idx = new Uint32Array(nx * nz * 6);
  let n = 0; let ni = 0;
  const vtx = (k: number): number => {
    if (vertex[k] === 0) { at[n] = k; vertex[k] = ++n; }
    return vertex[k]! - 1;
  };
  const mesh = (from: number, to: number): void => {
    for (let j = from; j < to; j++) {
      for (let i = 0; i < nx; i++) {
        const k = j * cols + i;
        const d = Math.max(depth[k]!, depth[k + 1]!, depth[k + cols]!, depth[k + cols + 1]!);
        if (d <= 0.005) continue;
        // only over the water mask (dilated one sample): low ground elsewhere round the pond stays dry, as collision says
        if (!waterRound(h, x0 + (i + 0.5) * step, z0 + (j + 0.5) * step)) continue;
        const a = vtx(k); const b = vtx(k + 1); const c = vtx(k + cols); const e = vtx(k + cols + 1);
        idx[ni++] = a; idx[ni++] = c; idx[ni++] = b; idx[ni++] = b; idx[ni++] = c; idx[ni++] = e;
      }
    }
  };
  for (let j = 0; j < nz; j += rows) { mesh(j, Math.min(nz, j + rows)); yield 'water:cells'; }
  if (ni === 0) return null;
  const pos = new Float32Array(n * 3); const nrm = new Float32Array(n * 3); const uv = new Float32Array(n * 2);
  const col = new Float32Array(n * 3); const dep = new Float32Array(n);
  linearRgb(surfaceDef(surface).albedo, _c);
  const { x: r, y: g, z: b } = _c;
  const write = (from: number, to: number): void => {
    for (let v = from; v < to; v++) {
      const k = at[v]!; const i = k % cols; const j = (k - i) / cols;
      const x = x0 + i * step; const z = z0 + j * step;
      pos[v * 3] = x; pos[v * 3 + 1] = level; pos[v * 3 + 2] = z;
      nrm[v * 3 + 1] = 1;
      uv[v * 2] = x; uv[v * 2 + 1] = z;
      col[v * 3] = r; col[v * 3 + 1] = g; col[v * 3 + 2] = b;
      dep[v] = Math.max(0, depth[k]!);
    }
  };
  for (let v = 0; v < n; v += WATER_POINTS) { write(v, Math.min(n, v + WATER_POINTS)); yield 'water:write'; }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(pos, 3));
  geo.setAttribute('normal', new BufferAttribute(nrm, 3));
  geo.setAttribute('uv', new BufferAttribute(uv, 2));
  geo.setAttribute('color', new BufferAttribute(col, 3));
  geo.setAttribute(WATER_DEPTH_ATTRIBUTE, new BufferAttribute(dep, 1));
  geo.setIndex(new BufferAttribute(n > 65535 ? idx.slice(0, ni) : Uint16Array.from(idx.subarray(0, ni)), 1));
  yield* boundsSteps(geo, pos);
  const m = new Mesh(geo, material);
  m.name = `ewa:water:${body.id}`;
  m.castShadow = false;
  m.receiveShadow = true;
  return m;
}

/** Whether the mask has water at (x, z) or half a metre off it, corners included. */
function waterRound(h: HeightfieldData, x: number, z: number): boolean {
  if (waterAt(h, x, z)) return true;
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (waterAt(h, x + dx * 0.5, z + dz * 0.5)) return true;
  return false;
}
