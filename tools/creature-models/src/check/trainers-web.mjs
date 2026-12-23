// The sculpted trainers for a plain web page: node src/check/trainers-web.mjs <out dir> <id ...>
// Each glb/trainers/<id>.rig.glb without its meshopt compression (a page's policy may refuse the decoder's wasm), as base64 in <out>/<id>.json.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import { PKG } from '../paths.mjs';

const [out, ...ids] = process.argv.slice(2);
await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
const io = new NodeIO().registerExtensions([EXTMeshoptCompression, KHRMeshQuantization]).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
for (const id of ids) {
  const doc = await io.readBinary(new Uint8Array(readFileSync(join(PKG, 'glb/trainers', `${id}.rig.glb`))));
  doc.getRoot().listExtensionsUsed().filter((x) => x.extensionName === 'EXT_meshopt_compression').forEach((x) => x.dispose());
  const bytes = Buffer.from(await io.writeBinary(doc));
  writeFileSync(join(out, `${id}.json`), JSON.stringify([{ id, glb: bytes.toString('base64') }]));
  console.log(id, `${(bytes.length / 1024).toFixed(0)} KB`);
}
