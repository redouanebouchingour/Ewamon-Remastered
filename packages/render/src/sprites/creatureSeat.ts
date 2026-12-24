/**
 * Where a rider sits on a 3D creature (IMPLEMENTATION-NOTES "The rider on its back"): measured once per model, on its own rest
 * pose, the first time somebody rides it.
 *
 * - Front to back the seat is `SEAT.z` (behind the neck), or the species' own place in `SEAT_AT` where wings, crests or a
 *   long body put it elsewhere.
 * - Its height is read from the body: rays straight down over the rider's seat, the median of what they meet first, so a
 *   spine or a tuft between them does not lift the rider. Heads, crests, wings and tails are looked through unless the
 *   species is ridden there (`over`).
 * - The seat belongs to the trunk bone under it: `CreatureBillboard.seat` moves it with the clip that plays.
 */
import { Vector3 } from 'three/webgpu';
import type { Object3D, SkinnedMesh } from 'three/webgpu';
import type { CreatureRigTemplate } from './creatureRig.js';

export const SEAT = Object.freeze({
  /** Seat along the body, per metre of the 1 m model (+ = toward the nose): just behind the neck. */
  z: -0.11,
  /** The rays: this far to the sides and along (model units). */
  dx: 0.045,
  dz: 0.03,
  /** How far to the side the back is felt for the rider's legs. */
  side: [0.15, 0.24] as const,
});

/** A species' own seat along the body, and the parts (bone names) it sits on although a seat looks through them. */
export const SEAT_AT: Readonly<Record<string, { readonly z: number; readonly over?: RegExp }>> = Object.freeze({
  // on the shell, the mesa, the head: there is no back behind the neck, or it is no place to sit
  verdatide: { z: -0.02 },
  mesadrake: { z: 0.12 },
  hoarfrowl: { z: 0, over: /^(head|neck)/ },
  ravenmourne: { z: -0.02, over: /^(head|neck)/ },
  aonred: { z: -0.04, over: /^(head|neck|bird)/ },
  // slim ones: nearer to the middle, or the rider hangs in the tail
  rexaloft: { z: -0.07 },
  solpyre: { z: -0.015 },
});

/** Parts nobody sits on: the rays pass through them. */
const LOOK_THROUGH = /^(head|neck|jaw|eye|shut|happy|wince|ear|wing|wisp|crest|crown|point|plume|bird|ant|twig|tassel|tail|arm|fore|hand|leg|shin|foot|fire|spark|orb|flower|garden|gust|lamp|puff|fan|ruff)/;
/** Bones that carry a seat; anything else hands it to its nearest such parent. */
const TRUNK = /^(body|chest|spine\d*|head|root)$/;

export interface CreatureSeat {
  /** The seat on the resting 1 m model. */
  readonly y: number;
  readonly z: number;
  /** 0 = a back the legs hang down beside … 1 = one as flat as a table (a shell): they lie on it. */
  readonly wide: number;
  /** The bone it moves with, and its place in that bone's own space. */
  readonly bone: string;
  readonly local: Vector3;
}

const SEATS = new WeakMap<CreatureRigTemplate, CreatureSeat | null>();

/** The seat of a rigged body (`id`: its sprite id), measured once; null when no part of it lies under the seat. */
export function seatOfRig(t: CreatureRigTemplate, id: string): CreatureSeat | null {
  let s = SEATS.get(t);
  if (s === undefined) { s = measure(t, id); SEATS.set(t, s); }
  return s;
}

function measure(t: CreatureRigTemplate, id: string): CreatureSeat | null {
  let found: SkinnedMesh | null = null;
  t.scene.traverse((n) => { if (found === null && (n as SkinnedMesh).isSkinnedMesh === true) found = n as SkinnedMesh; });
  if (found === null) return null;
  const mesh = found as SkinnedMesh;
  t.scene.updateMatrixWorld(true);
  const at = SEAT_AT[id] ?? SEAT_AT[id.split('_')[0]!];
  const z0 = at?.z ?? SEAT.z;
  const g = mesh.geometry;
  const n = g.getAttribute('position').count;
  const si = g.getAttribute('skinIndex');
  const sw = g.getAttribute('skinWeight');
  const bones = mesh.skeleton.bones;
  const through = bones.map((b) => LOOK_THROUGH.test(b.name) && at?.over?.test(b.name) !== true);
  const p = new Float32Array(n * 3);
  const own = new Uint16Array(n);
  const v = new Vector3();
  for (let i = 0; i < n; i++) {
    let w = -1;
    for (let k = 0; k < 4; k++) { const x = sw.getComponent(i, k); if (x > w) { w = x; own[i] = si.getComponent(i, k); } }
    if (through[own[i]!] === true) continue;
    mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld);
    p[i * 3] = v.x; p[i * 3 + 1] = v.y; p[i * 3 + 2] = v.z;
  }
  // the triangles near the seat, once
  const index = g.index;
  const count = index === null ? n : index.count;
  const tris: number[] = [];
  for (let k = 0; k < count; k += 3) {
    const i = index === null ? k : index.getX(k); const j = index === null ? k + 1 : index.getX(k + 1); const l = index === null ? k + 2 : index.getX(k + 2);
    if (through[own[i]!] === true || through[own[j]!] === true || through[own[l]!] === true) continue;
    const za = p[i * 3 + 2]!; const zb = p[j * 3 + 2]!; const zc = p[l * 3 + 2]!;
    if (Math.max(za, zb, zc) < z0 - SEAT.dz || Math.min(za, zb, zc) > z0 + SEAT.dz) continue;
    tris.push(i, j, l);
  }
  let hit = -1;
  const top = (x: number, z: number): number => {
    let y = -Infinity;
    for (let k = 0; k < tris.length; k += 3) {
      const h = heightAt(p, tris[k]!, tris[k + 1]!, tris[k + 2]!, x, z);
      if (h > y) { y = h; hit = own[tris[k]!]!; }
    }
    return y;
  };
  const tops: { readonly y: number; readonly bone: number }[] = [];
  for (let a = -1; a <= 1; a++) {
    for (let b = -1; b <= 1; b++) {
      const y = top(a * SEAT.dx, z0 + b * SEAT.dz);
      if (y > -Infinity) tops.push({ y, bone: hit });
    }
  }
  if (tops.length === 0) return null;
  tops.sort((a, b) => a.y - b.y);
  const mid = tops[tops.length >> 1]!;
  // how fast it falls away to the sides (the gentler side, at the steeper reach: a spike or a shoulder close by is no table)
  let fall = 0;
  for (const x of SEAT.side) fall = Math.max(fall, (mid.y - Math.max(top(-x, z0), top(x, z0))) / x);
  let carrier: Object3D = bones[mid.bone]!;
  while (!TRUNK.test(carrier.name) && carrier.parent !== null && (carrier.parent as Object3D & { isBone?: boolean }).isBone === true) carrier = carrier.parent;
  return { y: mid.y, z: z0, wide: 1 - Math.min(1, Math.max(0, fall)), bone: carrier.name, local: carrier.worldToLocal(new Vector3(0, mid.y, z0)) };
}

/** Where the vertical through (x, z) meets the triangle; -Infinity when it misses. */
function heightAt(p: Float32Array, i: number, j: number, k: number, x: number, z: number): number {
  const ax = p[i * 3]!, az = p[i * 3 + 2]!; const bx = p[j * 3]!, bz = p[j * 3 + 2]!; const cx = p[k * 3]!, cz = p[k * 3 + 2]!;
  const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
  if (Math.abs(d) < 1e-12) return -Infinity;
  const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d;
  const w = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d;
  if (u < 0 || w < 0 || u + w > 1) return -Infinity;
  return u * p[i * 3 + 1]! + w * p[j * 3 + 1]! + (1 - u - w) * p[k * 3 + 1]!;
}
