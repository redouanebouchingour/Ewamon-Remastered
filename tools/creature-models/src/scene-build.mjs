// The cutscene set pieces: sculpt/scene/<id>.mjs -> packages/client/public/scene-models/<id>.glb + index.json (drawn by render stage/sceneProps.ts).
//
//   node src/scene-build.mjs <id …>          build those (index.json keeps the rest)
//   node src/scene-build.mjs --all           every sculpt/scene/*.mjs that does not start with `_`
//   node src/look.mjs scene/<id> --span 60 --centre 0,0,20 --out <scratch>/a.png      a quick look, no build
//
// Unlike a creature a piece keeps its real size: metres, Y up, front +Z, the origin at the foot's centre (a handheld: at the grip). Its joints
// are rigid parts: one node per joint at its pivot with one mesh, so a scene can turn a lens; there is no skin and there are no clips.
// COLOR_0 rgb linear, alpha = the glow mask; _GLOSS 0..1 = how polished the surface is.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { Document, Logger, NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { quantize, reorder, weld } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
import { PKG, ROOT } from './paths.mjs';

const SRC = join(PKG, 'sculpt/scene');
const OUT = join(ROOT, 'packages/client/public/scene-models');
/** A piece the lens stands beside, and the ones held up to it. */
const MAX_TRIANGLES = 6500;
const MAX_TOTAL = 1.5 * 1024 * 1024;
const linear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const yUp = ([x, y, z]) => [x, z, -y];
const round = (x) => Math.round(x * 1e3) / 1e3;

export const sources = () => readdirSync(SRC).filter((f) => f.endsWith('.mjs') && !f.startsWith('_')).map((f) => f.slice(0, -4));

export async function piece(id) {
  const mesh = (await import(`${pathToFileURL(join(SRC, `${id}.mjs`)).href}?t=${Date.now()}`)).build();
  if (mesh.triangles > MAX_TRIANGLES) throw new Error(`${mesh.triangles} triangles (max ${MAX_TRIANGLES})`);
  const k = 1 / mesh.unit; const doc = new Document().setLogger(new Logger(Logger.Verbosity.WARN)); const buffer = doc.createBuffer();
  const acc = (type, arr) => doc.createAccessor().setType(type).setArray(arr).setBuffer(buffer);
  const material = doc.createMaterial('scene').setBaseColorFactor([1, 1, 1, 1]).setRoughnessFactor(0.82).setMetallicFactor(0);
  const joints = { body: { at: [0, 0, 0], parent: null, basis: null }, ...mesh.joints }; const nodes = {}; const frames = {};
  const lo = [1e9, 1e9, 1e9]; const hi = [-1e9, -1e9, -1e9];
  const root = doc.createNode(id); doc.createScene().addChild(root);
  for (const [name, j] of Object.entries(joints)) {
    // the joint's world frame in the GLB's axes, rows its own x, y, z: the sculpt's z becomes +Y and its -y +Z, as for the whole piece
    const B = j.basis === null ? [[1, 0, 0], [0, 1, 0], [0, 0, 1]] : [yUp(j.basis[0]), yUp(j.basis[2]), yUp(j.basis[1]).map((c) => -c)]; const at = yUp(j.at).map((c) => c * k); frames[name] = { B, at };
    const node = doc.createNode(name); nodes[name] = node;
    if (j.parent === null) root.addChild(node); else {
      const p = frames[j.parent]; const d = at.map((c, i) => c - p.at[i]);
      node.setTranslation(p.B.map((a) => a[0] * d[0] + a[1] * d[1] + a[2] * d[2])).setRotation(quat(B.map((b) => p.B.map((a) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))));
      nodes[j.parent].addChild(node);
    }
    const map = new Map(); const idx = []; const P = []; const N = []; const C = []; const S = [];
    for (let t = 0; t < mesh.idx.length; t += 3) {
      if (mesh.skin[mesh.idx[t]][0][0] !== name) continue;
      for (let c = 0; c < 3; c++) {
        const i = mesh.idx[t + c];
        if (!map.has(i)) {
          map.set(i, map.size);
          const w = yUp([mesh.pos[i * 3], mesh.pos[i * 3 + 1], mesh.pos[i * 3 + 2]]).map((q) => q * k); w.forEach((q, a) => { lo[a] = Math.min(lo[a], q); hi[a] = Math.max(hi[a], q); });
          const d = w.map((q, a) => q - at[a]); const n = yUp([mesh.nrm[i * 3], mesh.nrm[i * 3 + 1], mesh.nrm[i * 3 + 2]]);
          P.push(...B.map((b) => b[0] * d[0] + b[1] * d[1] + b[2] * d[2])); N.push(...B.map((b) => b[0] * n[0] + b[1] * n[1] + b[2] * n[2]));
          C.push(linear(mesh.rgb[i * 3]), linear(mesh.rgb[i * 3 + 1]), linear(mesh.rgb[i * 3 + 2]), mesh.glow[i]); S.push(Math.round(mesh.gloss[i] * 255));
        }
        idx.push(map.get(i));
      }
    }
    if (idx.length === 0) continue;
    const prim = doc.createPrimitive().setAttribute('POSITION', acc('VEC3', new Float32Array(P))).setAttribute('NORMAL', acc('VEC3', new Float32Array(N))).setAttribute('COLOR_0', acc('VEC4', new Float32Array(C)))
      .setAttribute('_GLOSS', acc('SCALAR', new Uint8Array(S)).setNormalized(true)).setIndices(acc('SCALAR', new Uint32Array(idx))).setMaterial(material);
    node.addChild(doc.createNode(`${name}_mesh`).setMesh(doc.createMesh(`${name}_mesh`).addPrimitive(prim)));
  }
  await MeshoptEncoder.ready;
  await doc.transform(weld(), reorder({ encoder: MeshoptEncoder, target: 'size' }), quantize({ pattern: /^(POSITION|NORMAL|COLOR_0)$/, quantizePosition: 14, quantizeNormal: 8, quantizeColor: 8 }));
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  const io = new NodeIO().registerExtensions([EXTMeshoptCompression, KHRMeshQuantization]).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
  const bytes = Buffer.from(await io.writeBinary(doc));
  return { bytes, entry: { url: `${id}.glb`, bytes: bytes.length, hash: createHash('sha256').update(bytes).digest('hex').slice(0, 16), triangles: mesh.triangles, sizeM: hi.map((h, a) => round(h - lo[a])), parts: Object.keys(joints) } };
}

/** A rotation whose rows are the turned axes, as a quaternion. */
function quat(R) {
  const m = (r, c) => R[c][r]; const t = m(0, 0) + m(1, 1) + m(2, 2);
  const q = t > -0.99 ? [m(2, 1) - m(1, 2), m(0, 2) - m(2, 0), m(1, 0) - m(0, 1), 1 + t] : [1, 0, 0, 0]; const l = Math.hypot(...q); return q.map((x) => x / l);
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const all = sources(); const ids = process.argv.includes('--all') ? all : process.argv.slice(2);
  if (ids.length === 0) throw new Error('usage: scene-build.mjs <id …> | --all');
  mkdirSync(OUT, { recursive: true });
  const file = join(OUT, 'index.json'); const old = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')).models : {}; const made = {};
  for (const id of ids) {
    const { bytes, entry } = await piece(id); made[id] = entry; writeFileSync(join(OUT, `${id}.glb`), bytes);
    console.log(`${id}: ${entry.triangles} triangles, ${(entry.bytes / 1024).toFixed(1)} KB, ${entry.sizeM.join(' x ')} m, parts ${entry.parts.join(' ')}`);
  }
  const models = Object.fromEntries(all.filter((id) => made[id] ?? old[id]).map((id) => [id, made[id] ?? old[id]]));
  writeFileSync(file, `${JSON.stringify({ version: 1, models }, null, 1)}\n`);
  const total = Object.values(models).reduce((a, m) => a + m.bytes, 0); console.log(`${Object.keys(models).length} pieces, ${(total / 1024).toFixed(0)} KB`);
  if (total > MAX_TOTAL) { console.error(`over the ${MAX_TOTAL} byte ceiling`); process.exit(1); }
}
