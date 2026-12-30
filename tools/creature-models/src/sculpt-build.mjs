// Turns a sculpt (sculpt/<id>.mjs, src/sculpt.mjs) into the static GLB build.mjs writes for a scad, plus its preview.
// The mesh keeps smooth normals and a colour per vertex, and carries its skin along: `_SKINJ` / `_SKINW` (four joints
// and weights per vertex) with the joint names in the mesh's extras. rig.mjs reads those instead of assign().
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { Document, NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { quantize, reorder, weld } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
import { withFire } from './fire.mjs';
import { frameOf } from './frames.mjs';
import { PKG, PREVIEW_DIR, REF_DIR, TRAINER_SET, sourceOf } from './paths.mjs';
import { render } from './sculpt.mjs';

export const SCULPT_DIR = join(PKG, TRAINER_SET ? 'sculpt/trainers' : 'sculpt');
export const sculptOf = (id) => { const f = join(SCULPT_DIR, `${sourceOf(id)}.mjs`); return existsSync(f) ? f : null; };

const srgbToLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);

export async function buildSculpt(id) {
  const mod = await import(`${pathToFileURL(sculptOf(id)).href}?t=${Date.now()}`);
  const mesh = sourceOf(id) === id ? mod.build() : mod.make({ ramps: (await import(pathToFileURL(join(SCULPT_DIR, '_versions.mjs')).href)).rampsOf(id, mod) });
  return packSculpt(id, mesh, mod.GROUND ?? null);
}

/** A built sculpt as its static GLB: placed (frames.mjs), its flames marked and given their loose licks (fire.mjs). `mesh` stays the sculpt's own, for the preview. */
export async function packSculpt(id, mesh, ground) {
  const flat = [];
  for (const i of mesh.idx) flat.push(mesh.pos[i * 3], mesh.pos[i * 3 + 1], mesh.pos[i * 3 + 2]);
  const frame = frameOf(flat, mesh.triangles, ground);
  const burning = TRAINER_SET ? mesh : withFire(id, mesh, frame.height);
  return { mesh, frame: { ...frame, triangles: burning.triangles }, burning: burning.burning, ...(await toGlb(burning, frame)) };
}

async function toGlb(mesh, frame) {
  const n = mesh.pos.length / 3;
  const k = 1 / frame.height;
  const P = new Float32Array(n * 3); const N = new Float32Array(n * 3); const C = new Float32Array(n * 4);
  const joints = [...new Set(mesh.skin.flatMap((w) => w.map(([j]) => j)))];
  const index = new Map(joints.map((j, i) => [j, i]));
  const SJ = new Uint8Array(n * 4); const SW = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    const [x, y, z] = [mesh.pos[i * 3], mesh.pos[i * 3 + 1], mesh.pos[i * 3 + 2]];
    P.set([(x - frame.cx) * k, (z - frame.minZ) * k, -(y - frame.cy) * k], i * 3);
    N.set([mesh.nrm[i * 3], mesh.nrm[i * 3 + 2], -mesh.nrm[i * 3 + 1]], i * 3);
    C.set([srgbToLinear(mesh.rgb[i * 3]), srgbToLinear(mesh.rgb[i * 3 + 1]), srgbToLinear(mesh.rgb[i * 3 + 2]), mesh.glow[i]], i * 4);
    // weights in fifteenths (17 / 255): fine enough for a smooth bend, and they compress to half
    let left = 255;
    mesh.skin[i].forEach(([j, w], s) => { const q = Math.min(left, Math.round(w * 15) * 17); if (q > 0) { SJ[i * 4 + s] = index.get(j); SW[i * 4 + s] = q; left -= q; } });
    SW[i * 4] += left;   // the rounding goes to the strongest joint
  }
  let lit = 0; let all = 0;
  for (let t = 0; t < mesh.idx.length; t += 3) {
    const [a, b, c] = [0, 1, 2].map((j) => mesh.idx[t + j] * 3);
    const e = [0, 1, 2].map((j) => P[b + j] - P[a + j]); const f = [0, 1, 2].map((j) => P[c + j] - P[a + j]);
    const area = Math.hypot(e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]);
    all += area; lit += (area * (mesh.glow[a / 3] + mesh.glow[b / 3] + mesh.glow[c / 3])) / 3;
  }
  const doc = new Document();
  const buffer = doc.createBuffer();
  const acc = (type, arr) => doc.createAccessor().setType(type).setArray(arr).setBuffer(buffer);
  const prim = doc.createPrimitive()
    .setAttribute('POSITION', acc('VEC3', P)).setAttribute('NORMAL', acc('VEC3', N)).setAttribute('COLOR_0', acc('VEC4', C))
    .setAttribute('_SKINJ', acc('VEC4', SJ)).setAttribute('_SKINW', acc('VEC4', SW))
    .setAttribute('_FIRE', mesh.fire ? acc('VEC4', Uint8Array.from(mesh.fire)).setNormalized(true) : null)
    .setIndices(acc('SCALAR', new Uint32Array(mesh.idx)))
    .setMaterial(doc.createMaterial('creature').setBaseColorFactor([1, 1, 1, 1]).setRoughnessFactor(0.75).setMetallicFactor(0));
  doc.createScene().addChild(doc.createNode('creature').setMesh(doc.createMesh('creature').addPrimitive(prim).setExtras({ skinJoints: joints })));
  await MeshoptEncoder.ready;
  await doc.transform(
    weld(),
    reorder({ encoder: MeshoptEncoder, target: 'size' }),
    quantize({ pattern: /^(POSITION|NORMAL|COLOR_0)$/, quantizePosition: 14, quantizeNormal: 10, quantizeColor: 8 }),
  );
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  const io = new NodeIO().registerExtensions([EXTMeshoptCompression, KHRMeshQuantization]).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
  return { bytes: Buffer.from(await io.writeBinary(doc)), glowShare: lit / all };
}

/** previews/<id>.png like the scads' (sprite | front | back), drawn by the sculpt's own renderer. */
export async function previewSculpt(id, mesh) {
  const S = 512;
  const raw = (input, i) => ({ input, raw: { width: S, height: S, channels: 3 }, left: i * S, top: 0 });
  const ref = join(REF_DIR, `${id}_front.png`);
  const shots = [[30, 10], [0, 5], [210, 10]].map(([yaw, pitch]) => render(mesh, { yaw, pitch, S }));
  const tiles = existsSync(ref) ? [{ input: await sharp(ref).resize(S, S).png().toBuffer(), left: 0, top: 0 }, ...shots.map((s, i) => raw(s, i + 1))] : shots.map(raw);
  await sharp({ create: { width: S * tiles.length, height: S, channels: 3, background: '#ffffff' } }).composite(tiles).png().toFile(join(PREVIEW_DIR, `${id}.png`));
}
