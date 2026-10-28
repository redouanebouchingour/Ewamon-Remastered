// Builds creature models from scad/<id>.scad:
//   1. OpenSCAD (Manifold) exports a coloured 3MF (one base material per color() call).
//   2. The 3MF becomes a GLB: Z-up -> Y-up (faces +Z, three's front), 1 m tall, feet on y = 0, centred in x / z,
//      vertex colours (COLOR_0, linear), normals smoothed across edges under CREASE_DEG within one colour,
//      then weld -> reorder -> quantize -> EXT_meshopt_compression like tools/model-pipeline.
//      Written to packages/client/public/creature-models/<id>.glb.
//   3. previews/<id>.png: the sprite, the model from the front and from the back, side by side.
//
//   node src/build.mjs <id …>      build those
//   node src/build.mjs --all       build every scad/<id>.scad
//   node src/build.mjs --index     rewrite creature-models/index.json from the GLBs on disk
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Document, NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { quantize, reorder, weld } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
import { OUT_DIR, PREVIEW_DIR, REF_DIR, SCAD_DIR, WORK_DIR } from './paths.mjs';

const CREASE_DEG = 55;
const MAX_TRIANGLES = 40000;
const OPENSCAD = process.env.OPENSCAD ?? 'openscad';

const args = process.argv.slice(2);
mkdirSync(WORK_DIR, { recursive: true });
mkdirSync(OUT_DIR, { recursive: true });
mkdirSync(PREVIEW_DIR, { recursive: true });

if (args[0] === '--index') {
  writeIndex();
} else {
  const ids = args[0] === '--all'
    ? readdirSync(SCAD_DIR).filter((f) => f.endsWith('.scad') && f !== 'lib.scad').map((f) => f.slice(0, -5))
    : args;
  if (ids.length === 0) throw new Error('usage: build.mjs <id …> | --all | --index');
  let failed = 0;
  for (const id of ids) {
    try {
      await build(id);
    } catch (e) {
      failed++;
      console.error(`FAIL ${id}: ${e.message}`);
    }
  }
  writeIndex();
  if (failed > 0) process.exit(1);
}

async function build(id) {
  const scad = join(SCAD_DIR, `${id}.scad`);
  if (!existsSync(scad)) throw new Error(`no ${scad}`);
  const threeMf = join(WORK_DIR, `${id}.3mf`);
  runScad(['-o', threeMf, scad]);
  const mesh = read3mf(threeMf);
  if (mesh.tris.length / 3 > MAX_TRIANGLES) throw new Error(`${mesh.tris.length / 3} triangles (max ${MAX_TRIANGLES}): lower $fn`);
  if (mesh.colorOf.some((c) => c.default)) console.warn(`warn ${id}: some geometry has no color()`);
  const bytes = await toGlb(mesh);
  writeFileSync(join(OUT_DIR, `${id}.glb`), bytes);
  await preview(id, scad);
  console.log(`ok ${id}: ${mesh.tris.length / 3} triangles, ${(bytes.length / 1024).toFixed(0)} KiB -> previews/${id}.png`);
}

function runScad(extra) {
  try {
    execFileSync(OPENSCAD, ['--backend=Manifold', ...extra], { stdio: ['ignore', 'pipe', 'pipe'] });
  } catch (e) {
    const log = `${e.stdout ?? ''}${e.stderr ?? ''}`.split('\n').filter((l) => /ERROR|WARNING|error/i.test(l)).slice(0, 6).join('\n');
    throw new Error(`openscad failed\n${log}`);
  }
}

/** Positions (flat xyz), triangle indices, and per-triangle colour index into colorOf. Item transforms applied. */
function read3mf(file) {
  const xml = execFileSync('unzip', ['-p', file, '3D/3dmodel.model'], { maxBuffer: 1 << 30 }).toString();
  const materials = new Map(); // pid -> [{ rgb, default }]
  for (const m of xml.matchAll(/<basematerials id="(\d+)">([\s\S]*?)<\/basematerials>/g)) {
    materials.set(m[1], [...m[2].matchAll(/<base name="([^"]*)" displaycolor="#([0-9A-Fa-f]{6})/g)]
      .map((b) => ({ rgb: hex(b[2]), default: b[1] === 'Default' })));
  }
  for (const m of xml.matchAll(/<m:colorgroup id="(\d+)">([\s\S]*?)<\/m:colorgroup>/g)) {
    materials.set(m[1], [...m[2].matchAll(/color="#([0-9A-Fa-f]{6})/g)].map((b) => ({ rgb: hex(b[1]), default: false })));
  }
  const objects = new Map();
  for (const o of xml.matchAll(/<object id="(\d+)"([^>]*)>([\s\S]*?)<\/object>/g)) {
    const objPid = /pid="(\d+)"/.exec(o[2])?.[1];
    const objP = /pindex="(\d+)"/.exec(o[2])?.[1] ?? '0';
    const v = [...o[3].matchAll(/<vertex x="([^"]+)" y="([^"]+)" z="([^"]+)"/g)].map((m) => [+m[1], +m[2], +m[3]]);
    const t = [...o[3].matchAll(/<triangle ([^>]*)\/>/g)].map((m) => {
      const a = Object.fromEntries([...m[1].matchAll(/(\w+)="([^"]+)"/g)].map((x) => [x[1], x[2]]));
      return [+a.v1, +a.v2, +a.v3, a.pid ?? objPid, a.p1 ?? objP];
    });
    objects.set(o[1], { v, t });
  }
  const items = [...xml.matchAll(/<item objectid="(\d+)"([^>]*)\/>/g)].map((m) => ({
    id: m[1],
    tf: /transform="([^"]+)"/.exec(m[2])?.[1].split(/\s+/).map(Number),
  }));
  const pos = [];
  const tris = [];
  const triColor = [];
  const colorOf = [];
  const colorKey = new Map();
  for (const item of items.length > 0 ? items : [...objects.keys()].map((id) => ({ id }))) {
    const obj = objects.get(item.id);
    if (!obj) continue;
    const base = pos.length / 3;
    for (const [x, y, z] of obj.v) {
      const f = item.tf;
      if (f) pos.push(x * f[0] + y * f[3] + z * f[6] + f[9], x * f[1] + y * f[4] + z * f[7] + f[10], x * f[2] + y * f[5] + z * f[8] + f[11]);
      else pos.push(x, y, z);
    }
    for (const [a, b, c, pid, p] of obj.t) {
      const mat = materials.get(pid)?.[+p] ?? { rgb: [0.98, 0.84, 0.17], default: true };
      const key = mat.rgb.join(',');
      if (!colorKey.has(key)) { colorKey.set(key, colorOf.length); colorOf.push(mat); }
      tris.push(base + a, base + b, base + c);
      triColor.push(colorKey.get(key));
    }
  }
  if (tris.length === 0) throw new Error('empty model');
  return { pos, tris, triColor, colorOf };
}

function hex(h) {
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
}

function srgbToLinear(c) {
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

async function toGlb({ pos, tris, triColor, colorOf }) {
  // Z-up -> Y-up: (x, y, z) -> (x, z, -y); the -Y-facing model then faces +Z.
  const n = pos.length / 3;
  const P = new Float64Array(pos.length);
  let min = [Infinity, Infinity, Infinity];
  let max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < n; i++) {
    const v = [pos[i * 3], pos[i * 3 + 2], -pos[i * 3 + 1]];
    for (let k = 0; k < 3; k++) { P[i * 3 + k] = v[k]; min[k] = Math.min(min[k], v[k]); max[k] = Math.max(max[k], v[k]); }
  }
  const s = 1 / (max[1] - min[1]);
  const off = [(min[0] + max[0]) / 2, min[1], (min[2] + max[2]) / 2];
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) P[i * 3 + k] = (P[i * 3 + k] - off[k]) * s;

  // Face normals (area-weighted) and, per position, the faces around it.
  const tCount = tris.length / 3;
  const fN = new Float64Array(tris.length);
  const keyOf = (i) => `${Math.round(P[i * 3] * 1e5)},${Math.round(P[i * 3 + 1] * 1e5)},${Math.round(P[i * 3 + 2] * 1e5)}`;
  const around = new Map();
  for (let t = 0; t < tCount; t++) {
    const [a, b, c] = [tris[t * 3], tris[t * 3 + 1], tris[t * 3 + 2]];
    const e1 = [0, 1, 2].map((k) => P[b * 3 + k] - P[a * 3 + k]);
    const e2 = [0, 1, 2].map((k) => P[c * 3 + k] - P[a * 3 + k]);
    fN[t * 3] = e1[1] * e2[2] - e1[2] * e2[1];
    fN[t * 3 + 1] = e1[2] * e2[0] - e1[0] * e2[2];
    fN[t * 3 + 2] = e1[0] * e2[1] - e1[1] * e2[0];
    for (const v of [a, b, c]) {
      const k = `${keyOf(v)}|${triColor[t]}`;
      if (!around.has(k)) around.set(k, []);
      around.get(k).push(t);
    }
  }
  const unit = (x, y, z) => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
  const cos = Math.cos((CREASE_DEG * Math.PI) / 180);
  const outP = new Float32Array(tris.length * 3);
  const outN = new Float32Array(tris.length * 3);
  const outC = new Float32Array(tris.length * 3);
  const linear = colorOf.map((c) => c.rgb.map(srgbToLinear));
  for (let t = 0; t < tCount; t++) {
    const me = unit(fN[t * 3], fN[t * 3 + 1], fN[t * 3 + 2]);
    for (let j = 0; j < 3; j++) {
      const v = tris[t * 3 + j];
      let acc = [0, 0, 0];
      for (const u of around.get(`${keyOf(v)}|${triColor[t]}`)) {
        const o = unit(fN[u * 3], fN[u * 3 + 1], fN[u * 3 + 2]);
        if (o[0] * me[0] + o[1] * me[1] + o[2] * me[2] >= cos) acc = [acc[0] + fN[u * 3], acc[1] + fN[u * 3 + 1], acc[2] + fN[u * 3 + 2]];
      }
      const nn = unit(...acc);
      const o = (t * 3 + j) * 3;
      for (let k = 0; k < 3; k++) {
        outP[o + k] = P[v * 3 + k];
        outN[o + k] = nn[k];
        outC[o + k] = linear[triColor[t]][k];
      }
    }
  }

  const doc = new Document();
  const buffer = doc.createBuffer();
  const prim = doc.createPrimitive()
    .setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(outP).setBuffer(buffer))
    .setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(outN).setBuffer(buffer))
    .setAttribute('COLOR_0', doc.createAccessor().setType('VEC3').setArray(outC).setBuffer(buffer))
    .setMaterial(doc.createMaterial('creature').setBaseColorFactor([1, 1, 1, 1]).setRoughnessFactor(0.75).setMetallicFactor(0));
  const mesh = doc.createMesh('creature').addPrimitive(prim);
  doc.createScene().addChild(doc.createNode('creature').setMesh(mesh));

  await MeshoptEncoder.ready;
  await doc.transform(
    weld(),
    reorder({ encoder: MeshoptEncoder, target: 'size' }),
    quantize({ quantizePosition: 14, quantizeNormal: 10, quantizeColor: 8 }),
  );
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
  const io = new NodeIO().registerExtensions([EXTMeshoptCompression, KHRMeshQuantization]).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
  return Buffer.from(await io.writeBinary(doc));
}

async function preview(id, scad) {
  const shots = [];
  // Gimbal camera: rot x 75 tilts down onto the model; rot z picks the side (sprite fronts face the viewer's left).
  for (const [name, rz] of [['front', 30], ['back', -150]]) {
    const png = join(WORK_DIR, `${id}_${name}.png`);
    runScad(['-o', png, '--render', '--imgsize=1024,1024', '--viewall', '--autocenter', '--projection=p',
      '--colorscheme=Tomorrow', `--camera=0,0,0,80,0,${rz},0`, scad]);
    shots.push(await sharp(png).resize(512, 512).flatten({ background: '#ffffff' }).png().toBuffer());
  }
  const ref = join(REF_DIR, `${id}_front.png`);
  const tiles = existsSync(ref) ? [await sharp(ref).resize(512, 512).png().toBuffer(), ...shots] : shots;
  await sharp({ create: { width: 512 * tiles.length, height: 512, channels: 3, background: '#ffffff' } })
    .composite(tiles.map((input, i) => ({ input, left: i * 512, top: 0 })))
    .png()
    .toFile(join(PREVIEW_DIR, `${id}.png`));
}

function writeIndex() {
  const models = Object.fromEntries(readdirSync(OUT_DIR).filter((f) => f.endsWith('.glb')).sort()
    .map((f) => [f.slice(0, -4), { url: f, bytes: statSync(join(OUT_DIR, f)).size }]));
  writeFileSync(join(OUT_DIR, 'index.json'), `${JSON.stringify({ version: 1, heightMeters: 1, facing: '+z', models }, null, 2)}\n`);
}
