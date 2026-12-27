// The people of the game: packages/client/public/people/ from the sculpted, rigged trainers (glb/trainers/<id>.rig.glb).
//
//   node src/people.mjs            every person of the cast (sculpt/trainers/cast.mjs) + people.json
//   node src/people.mjs <id …>     those again (the manifest is always rewritten whole)
//
// What it does to a rig, without touching its skeleton or clips:
//   - stands it on its feet: the build centres a model on its bounding box, a scarf or a staff would push the body off its spot
//   - two lighter bodies next to the full one (LODS), as extra skinned meshes on the same skeleton that share its vertices and
//     only bring an index of their own: `body`, `body_lod1`, `body_lod2`
//   - measures how fast each gait moves over the ground (the planted toe), so the game plays the clip at the speed the feet need
// people.json: { version, acting: { url, bytes, hash } (the shared acting clips, acting.mjs), models: { id: { url, bytes, hash, heightM, triangles, gait, eyeM (how high the eyes stand) } }, looks: { look: id } }
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from 'meshoptimizer';
import { CAST, LOOK_OF, SCALE_OF } from '../sculpt/trainers/cast.mjs';
import { eyeShare, writeActing } from './acting.mjs';
import { PKG, ROOT } from './paths.mjs';

const sourceOf = (id) => id.replace(/-v\d+$/, '');

const IN = join(PKG, 'glb/trainers');
const OUT = join(ROOT, 'packages/client/public/people');
/** Metres per sculpt unit: a grown-up's bare head (z 41) stands at 1.56 m, so a 1 m creature reaches the chest. */
export const UNIT_M = 0.038;
/** Triangles and the error allowed (share of the body's height) for the lighter bodies. */
export const LODS = [{ name: 'body_lod1', triangles: 7000, error: 0.012 }, { name: 'body_lod2', triangles: 2200, error: 0.05 }];

await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions([EXTMeshoptCompression, KHRMeshQuantization]).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const frames = JSON.parse(readFileSync(join(PKG, '.cache/trainers/frames.json'), 'utf8'));

async function person(id) {
  const doc = await io.readBinary(new Uint8Array(readFileSync(join(IN, `${id}.rig.glb`))));
  const root = doc.getRoot(); const scene = root.listScenes()[0]; const frame = frames[id];
  if (!frame) throw new Error(`${id}: not in .cache/trainers/frames.json (node src/build.mjs --trainers ${id})`);
  const mod = await import(pathToFileURL(join(PKG, 'sculpt/trainers', `${sourceOf(id)}.mjs`)).href);
  const k = 1 / frame.height;
  const gait = Object.fromEntries(['walk', 'jog', 'run'].map((n) => [n, round(groundSpeed(doc, n))]));

  const bodyNode = root.listNodes().find((n) => n.getMesh() !== null); const mesh = bodyNode.getMesh(); const prim = mesh.listPrimitives()[0];
  bodyNode.setName('body'); mesh.setName('skin');
  const joint = root.listSkins()[0].listJoints()[0];
  const stand = doc.createNode('stand').setTranslation([frame.cx * k, 0, -frame.cy * k]);
  scene.removeChild(joint); stand.addChild(joint); scene.addChild(stand);

  const P = Float32Array.from({ length: prim.getAttribute('POSITION').getCount() * 3 }); const el = []; const n = P.length / 3;
  const A = new Float32Array(n * 7);
  for (let i = 0; i < n; i++) {
    prim.getAttribute('POSITION').getElement(i, el); P.set(el.slice(0, 3), i * 3);
    prim.getAttribute('NORMAL').getElement(i, el); A.set(el.slice(0, 3), i * 7);
    prim.getAttribute('COLOR_0').getElement(i, el); A.set([...el.slice(0, 3).map((c) => c ** (1 / 2.2)), el[3]], i * 7 + 3);
  }
  const full = new Uint32Array(prim.getIndices().getArray()); const triangles = [full.length / 3];
  let from = full;
  for (const l of LODS) {
    const [idx] = MeshoptSimplifier.simplifyWithAttributes(from, P, 3, A, 7, [0.25, 0.25, 0.25, 0.6, 0.6, 0.6, 0.3], null, Math.min(from.length, l.triangles * 3), l.error, ['Prune']);
    const lod = prim.clone().setIndices(doc.createAccessor().setType('SCALAR').setArray(n < 65536 ? new Uint16Array(idx) : new Uint32Array(idx)).setBuffer(root.listBuffers()[0]));
    scene.addChild(doc.createNode(l.name).setMesh(doc.createMesh(`skin_${l.name}`).addPrimitive(lod)).setSkin(root.listSkins()[0]).setTranslation(bodyNode.getTranslation()).setScale(bodyNode.getScale()));
    triangles.push(idx.length / 3); from = new Uint32Array(idx);
  }
  const bytes = Buffer.from(await io.writeBinary(doc));
  writeFileSync(join(OUT, `${id}.glb`), bytes);
  const heightM = Math.round(frame.height * UNIT_M * (mod.SCALE ?? 1) * (SCALE_OF[sourceOf(id).replace(/_[a-z]+$/, '')] ?? 1) * 1e4) / 1e4;
  return { url: `${id}.glb`, bytes: bytes.length, hash: createHash('sha256').update(bytes).digest('hex').slice(0, 16), heightM, triangles, gait, eyeM: round(heightM * eyeShare(bytes)) };
}
const round = (x) => Math.round(x * 1e4) / 1e4;

/** How fast the ground passes under the planted toe in clip `name`, in body heights per second at time scale 1. */
export function groundSpeed(doc, name) {
  const root = doc.getRoot(); const anim = root.listAnimations()[0]; const [a, b] = anim.getExtras().ewaClips[name];
  const ch = new Map(); for (const c of anim.listChannels()) ch.set(`${c.getTargetNode().getName()}.${c.getTargetPath()}`, c.getSampler());
  const val = (node, path, t, rest) => {
    const s = ch.get(`${node.getName()}.${path}`); if (!s) return rest;
    const T = s.getInput().getArray(); const out = s.getOutput(); let i = 0; while (i < T.length - 2 && T[i + 1] <= t) i++;
    const u = T.length < 2 ? 0 : Math.max(0, Math.min(1, (t - T[i]) / (T[i + 1] - T[i] || 1))); const p = out.getElement(i, []); const q = T.length < 2 ? p : out.getElement(i + 1, []);
    const flip = path === 'rotation' && p.reduce((x, y, j) => x + y * q[j], 0) < 0 ? -1 : 1; const v = p.map((x, j) => x + (flip * q[j] - x) * u);
    if (path !== 'rotation') return v; const l = Math.hypot(...v); return v.map((x) => x / l);
  };
  const turn = ([x, y, z, w], v) => { const c = [y * v[2] - z * v[1] + w * v[0], z * v[0] - x * v[2] + w * v[1], x * v[1] - y * v[0] + w * v[2]]; return [v[0] + 2 * (y * c[2] - z * c[1]), v[1] + 2 * (z * c[0] - x * c[2]), v[2] + 2 * (x * c[1] - y * c[0])]; };
  const at = (toe, t) => { let p = [0, 0, 0]; for (let nd = toe; nd?.propertyType === 'Node'; nd = nd.getParentNode()) { const r = val(nd, 'rotation', t, nd.getRotation()); const m = val(nd, 'translation', t, nd.getTranslation()); p = turn(r, p).map((x, j) => x + m[j]); } return p; };
  // the median over the moments the foot stands flat (toe and ankle both at their lowest): as it lands and as it rolls off over the toe, the toe is slower
  const N = 240; const pace = [];
  for (const s of ['toesl', 'toesr']) {
    const toe = root.listNodes().find((x) => x.getName() === s); const pts = Array.from({ length: N + 1 }, (_, i) => at(toe, a + ((b - a) * i) / N)); const low = Math.min(...pts.map((p) => p[1]));
    const ankle = Array.from({ length: N + 1 }, (_, i) => at(toe.getParentNode(), a + ((b - a) * i) / N)[1]); const sole = Math.min(...ankle);
    for (let i = 0; i < N; i++) if (pts[i][1] < low + 0.02 && pts[i + 1][1] < low + 0.02 && ankle[i] < sole + 0.004 && ankle[i + 1] < sole + 0.004) { const v = ((pts[i][2] - pts[i + 1][2]) * N) / (b - a); if (v > 0) pace.push(v); }
  }
  if (pace.length === 0) throw new Error(`${name}: no planted toe`);
  return pace.sort((x, y) => x - y)[pace.length >> 1];
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  mkdirSync(OUT, { recursive: true });
  const file = join(OUT, 'people.json'); const old = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')).models : {};
  const only = process.argv.slice(2).filter((x) => !x.startsWith('--')); const models = {};
  for (const id of CAST) {
    if (only.length > 0 && !only.includes(id) && old[id]) { models[id] = old[id]; continue; }
    models[id] = await person(id); const m = models[id];
    console.log(`${id}: ${m.triangles.join(' / ')} triangles, ${(m.bytes / 1024).toFixed(0)} KB, ${m.heightM} m, gait ${m.gait.walk} / ${m.gait.jog} / ${m.gait.run}`);
  }
  for (const f of readdirSync(OUT)) if (f.endsWith('.glb') && !models[f.slice(0, -4)]) { rmSync(join(OUT, f)); console.log(`removed ${f}`); }
  for (const [look, id] of Object.entries(LOOK_OF)) if (!models[id]) throw new Error(`look '${look}' wears '${id}', which is not in the cast`);
  writeFileSync(file, `${JSON.stringify({ version: 1, acting: writeActing(), models, looks: LOOK_OF }, null, 1)}\n`);
}
