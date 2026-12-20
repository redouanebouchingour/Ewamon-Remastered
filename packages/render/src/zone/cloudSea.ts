/**
 * SPEC §10.5.12 (2026-12-20): a region look's cloud sea (`REGION_LOOKS.cloud`, the Skywell Isles). One mesh per region:
 * a `cell`-metre grid at height `y` over the region's box, keeping only cells whose ground lies below `y` somewhere
 * (dilated one cell, so the carpet runs into the chasm walls; the walls above it clip it by depth). The material billows
 * the carpet in the vertex stage (two octaves of noise drifting with the wind), shades the crests bright and the troughs
 * blue-grey, and glows faintly so the sea reads in the chasms' shade and under the moon. Opaque, so the scene pass's
 * normal / velocity / mask targets take its own values (no overlay MRT). It never casts a shadow; it takes the walls'.
 * Nothing walks on it: the heightfield under it is the chasm, as content says.
 */
import { BufferAttribute, BufferGeometry, Mesh, MeshStandardNodeMaterial } from 'three/webgpu';
import type { Node } from 'three/webgpu';
import { clamp, float, mix, mx_noise_float, normalize, positionLocal, pow, smoothstep, transformNormalToView, uniform, varying, vec3 } from 'three/tsl';
import type { HeightfieldData } from '../contracts.js';
import type { SharedUniforms } from '../materials/harvest.js';
import { heightClamped } from '../terrain/field.js';

/** The look of the sea: billow height (m), three noise scales (1/m), drift (m/s), crest and trough colours, glow. */
export const CLOUD_SEA = Object.freeze({
  billowM: 6.5, scales: [0.045, 0.11, 0.26] as const, weights: [0.55, 0.32, 0.13] as const, driftMps: 0.9,
  crest: [1.0, 1.0, 1.0] as const, trough: [0.26, 0.31, 0.46] as const, glow: 0.12,
});

const MATERIALS = new WeakMap<object, MeshStandardNodeMaterial>();
const NO_UNIFORMS = {};

/** The cloud sea's material, one per shared-uniform group (like a library material: never disposed with a zone). */
export function cloudSeaMaterial(u: SharedUniforms | undefined): MeshStandardNodeMaterial {
  const key = u ?? NO_UNIFORMS;
  const hit = MATERIALS.get(key);
  if (hit !== undefined) return hit;
  const time = (u?.windTime ?? uniform(0)) as unknown as Node<'float'>;
  const drift = time.mul(CLOUD_SEA.driftMps);
  // the billow 0..1 at (x, z): three octaves drifting at their own pace, shaped so the crests round over
  const billowAt = (x: Node<'float'>, z: Node<'float'>): Node<'float'> => {
    let acc: Node<'float'> = float(0);
    CLOUD_SEA.scales.forEach((sc, k) => {
      const n = mx_noise_float(vec3(x.add(drift.mul(1 - k * 0.25)).mul(sc), z.add(drift.mul(0.35)).mul(sc), time.mul(0.006 * (k + 1)).add(k * 3.7)));
      acc = acc.add(n.mul(CLOUD_SEA.weights[k]!));
    });
    // the noise sits mostly in -0.5..0.5: stretch it so the sea has deep troughs and full crests
    return pow(clamp(acc.mul(1.1).add(0.5), 0, 1), float(0.8));
  };
  const p = positionLocal;
  const e = 0.9;
  const b0 = billowAt(p.x, p.z);
  const bx = billowAt(p.x.add(e), p.z);
  const bz = billowAt(p.x, p.z.add(e));
  // computed once a vertex: the lift, the lit normal of the billowed carpet, and the crest weight for the colour
  const lift = b0.mul(CLOUD_SEA.billowM);
  const nrm = normalize(vec3(b0.sub(bx).mul(CLOUD_SEA.billowM / e), 1, b0.sub(bz).mul(CLOUD_SEA.billowM / e)));
  const m = new MeshStandardNodeMaterial();
  m.name = 'ewa:cloud-sea';
  m.positionNode = p.add(vec3(0, lift, 0));
  m.normalNode = normalize(varying(transformNormalToView(nrm)));
  const crest = varying(smoothstep(float(0.2), float(0.75), b0));
  const col = mix(vec3(...CLOUD_SEA.trough), vec3(...CLOUD_SEA.crest), crest);
  m.colorNode = col;
  m.emissiveNode = col.mul(CLOUD_SEA.glow);
  m.roughness = 1;
  m.metalness = 0;
  MATERIALS.set(key, m);
  return m;
}

/** The sea over `box` at height `y` (null when no ground in the box lies below it). */
export function buildCloudSea(h: HeightfieldData, box: { readonly x0: number; readonly x1: number; readonly z0: number; readonly z1: number }, y: number, cell: number, u: SharedUniforms | undefined): Mesh | null {
  const x0 = Math.max(box.x0, h.originX); const x1 = Math.min(box.x1, h.originX + h.size);
  const z0 = Math.max(box.z0, h.originZ); const z1 = Math.min(box.z1, h.originZ + h.size);
  const nx = Math.floor((x1 - x0) / cell); const nz = Math.floor((z1 - z0) / cell);
  if (nx <= 0 || nz <= 0) return null;
  // a cell is cloud where any corner's ground is under the sea; then dilate one cell
  const low = new Uint8Array(nx * nz);
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const cx = x0 + i * cell; const cz = z0 + j * cell;
      const g = Math.min(heightClamped(h, cx, cz), heightClamped(h, cx + cell, cz), heightClamped(h, cx, cz + cell), heightClamped(h, cx + cell, cz + cell));
      if (g < y) low[j * nx + i] = 1;
    }
  }
  const keep = new Uint8Array(nx * nz);
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      let any = 0;
      for (let dj = -1; dj <= 1 && any === 0; dj++) for (let di = -1; di <= 1 && any === 0; di++) {
        const ii = i + di; const jj = j + dj;
        if (ii >= 0 && jj >= 0 && ii < nx && jj < nz) any = low[jj * nx + ii]!;
      }
      keep[j * nx + i] = any;
    }
  }
  const cols = nx + 1;
  const vtx = new Int32Array((nx + 1) * (nz + 1)).fill(-1);
  const pos: number[] = []; const nrm: number[] = []; const uv: number[] = []; const idx: number[] = [];
  const v = (i: number, j: number): number => {
    const k = j * cols + i;
    if (vtx[k]! >= 0) return vtx[k]!;
    const x = x0 + i * cell; const z = z0 + j * cell;
    vtx[k] = pos.length / 3;
    pos.push(x, y, z); nrm.push(0, 1, 0); uv.push(x, z);
    return vtx[k]!;
  };
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      if (keep[j * nx + i] === 0) continue;
      const a = v(i, j); const b = v(i + 1, j); const c = v(i, j + 1); const e = v(i + 1, j + 1);
      idx.push(a, c, b, b, c, e);
    }
  }
  if (idx.length === 0) return null;
  const n = pos.length / 3;
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(nrm), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(n > 65535 ? new BufferAttribute(new Uint32Array(idx), 1) : new BufferAttribute(new Uint16Array(idx), 1));
  g.computeBoundingSphere(); g.computeBoundingBox();
  // the billow lifts the carpet up to `billowM`: widen the bounds so the frustum test keeps the crests
  g.boundingBox!.max.y += CLOUD_SEA.billowM;
  g.boundingSphere!.radius += CLOUD_SEA.billowM;
  const mesh = new Mesh(g, cloudSeaMaterial(u));
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  return mesh;
}
