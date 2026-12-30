/**
 * Fire that burns (sprites/creatureFire.ts, IMPLEMENTATION-NOTES "Fire that burns"), node, no GPU: the shipped bodies carry the marks the
 * material reads, and the pool gives a body with flames the material that burns and every other one the shared material.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BufferAttribute, BufferGeometry, Matrix4 } from 'three/webgpu';
import { describe, expect, it } from 'vitest';
import { BillboardPool } from '../src/sprites/billboard.js';
import { FIRE_ATTRIBUTE, hasFire } from '../src/sprites/creatureFire.js';
import type { CreatureModel } from '../src/sprites/creatureModels.js';

const ROOT = join(import.meta.dirname, '../../..');
const DIR = join(ROOT, 'packages/client/public/creature-models');

interface Gltf {
  readonly meshes: readonly { readonly primitives: readonly { readonly attributes: Readonly<Record<string, number>> }[] }[];
  readonly accessors: readonly { readonly componentType: number; readonly type: string; readonly normalized?: boolean; readonly count: number }[];
}
function gltf(url: string): Gltf {
  const b = readFileSync(join(DIR, url));
  return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString()) as Gltf;
}
const models = (JSON.parse(readFileSync(join(DIR, 'index.json'), 'utf8')) as { models: Record<string, { url: string }> }).models;

function body(fire: boolean): CreatureModel {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(9), 3));
  if (fire) g.setAttribute(FIRE_ATTRIBUTE, new BufferAttribute(new Uint8Array(12), 4, true));
  return { geometry: g, matrix: new Matrix4() };
}

describe('fire on the creatures', () => {
  it('is marked in the GLB of every creature fire.mjs lists, and of no other', async () => {
    const file = join(ROOT, 'tools/creature-models/src/fire.mjs');
    expect(existsSync(file)).toBe(true);
    const { FIRE } = (await import(/* @vite-ignore */ `file:///${file.replace(/\\/g, '/')}`)) as { FIRE: Record<string, unknown> };
    const marked: string[] = [];
    for (const [id, m] of Object.entries(models)) {
      const j = gltf(m.url); const at = j.meshes[0]!.primitives[0]!.attributes;
      if (at['_FIRE'] === undefined) continue;
      marked.push(id);
      // four normalized bytes: a filter or a quantize pass over them would shift the marks
      expect(j.accessors[at['_FIRE']], id).toMatchObject({ componentType: 5121, type: 'VEC4', normalized: true, count: j.accessors[at['POSITION']!]!.count });
      // position, normal, colour, bones, weights and the marks: WebGPU promises eight vertex buffers
      expect(Object.keys(at).length, id).toBeLessThanOrEqual(8);
    }
    expect(marked.sort()).toEqual(Object.keys(FIRE).sort());
  });

  it('draws a body with flames with the burning material, the rest with the shared one', () => {
    const pool = new BillboardPool();
    const [plain, burning] = [body(false), body(true)];
    expect([hasFire(plain.geometry), hasFire(burning.geometry)]).toEqual([false, true]);
    expect(pool.bodyMaterial(plain)).toBe(pool.modelMaterial);
    const m = pool.bodyMaterial(burning);
    expect(m).not.toBe(pool.modelMaterial);
    expect(pool.bodyMaterial(body(true))).toBe(m);   // one for all of them
    expect(m.positionNode).not.toBeNull();
    expect(pool.modelMaterial.positionNode).toBeNull();
    pool.dispose();
  });
});
