/** The cutscene set pieces (stage/sceneProps.ts), node, no GPU: a synthetic source hands out a small piece with a joint. */
import { readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { BufferAttribute, BufferGeometry, Group, Mesh } from 'three/webgpu';
import type { Object3D } from 'three/webgpu';
import { LAYERS } from '../src/descriptors.js';
import { createSharedUniforms } from '../src/materials/harvest.js';
import { ScenePropStage, type ScenePropSource } from '../src/stage/sceneProps.js';

function piece(): Object3D {
  const tri = (): Mesh => {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]), 3));
    return new Mesh(g);
  };
  const scene = new Group();
  const body = new Group(); body.name = 'body'; body.add(tri());
  const disc = new Group(); disc.name = 'disc'; disc.position.y = 2; disc.add(tri());
  body.add(disc); scene.add(body);
  return scene;
}

function source(): ScenePropSource & { asked: string[] } {
  const asked: string[] = [];
  return { asked, piece: async (m) => { asked.push(m); if (m === 'broken') throw new Error('no'); return m === 'missing' ? null : piece(); } };
}

const settle = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
const meshes = (o: Object3D): Mesh[] => { const out: Mesh[] = []; o.traverse((n) => { if ((n as Mesh).isMesh) out.push(n as Mesh); }); return out; };

describe('cutscene set pieces (sceneProps.ts)', () => {
  it('shows nothing until the model has loaded and compiled, then the piece with the shared material', async () => {
    let release = (): void => undefined;
    const compiled: Object3D[] = [];
    const s = new ScenePropStage({ baseUrl: null, uniforms: createSharedUniforms(), source: source(), compile: (o) => { compiled.push(o); return new Promise((r) => { release = r; }); } });
    const parent = new Group();
    const p = s.add('lens', 'great_lens', parent);
    expect(p.object.parent).toBe(parent);
    await settle();
    expect(compiled).toHaveLength(1);
    expect(p.object.children).toHaveLength(0);
    expect(s.partOf('lens', 'disc')).toBeNull();
    release(); await settle();
    const ms = meshes(p.object);
    expect(ms).toHaveLength(2);
    for (const m of ms) {
      expect(m.material).toBe(s.material);
      expect(m.castShadow && m.receiveShadow).toBe(true);
      expect(m.layers.isEnabled(LAYERS.dynamicShadow)).toBe(true);
      expect(m.geometry.getAttribute('color').itemSize).toBe(4);
      expect(m.geometry.getAttribute('_gloss').itemSize).toBe(1);
    }
    s.dispose();
  });

  it('a preloaded model is there at once, is fetched once, and each copy turns its own joint', async () => {
    const src = source();
    const s = new ScenePropStage({ baseUrl: null, uniforms: createSharedUniforms(), source: src });
    await s.preload(['great_lens', 'great_lens']);
    expect(s.ready('great_lens')).toBe(true);
    const parent = new Group();
    s.add('a', 'great_lens', parent); s.add('b', 'great_lens', parent);
    expect(src.asked).toEqual(['great_lens']);
    s.partOf('a', 'disc')!.rotation.x = 1;
    expect(s.partOf('b', 'disc')!.rotation.x).toBeCloseTo(0);
    expect(s.partOf('a', 'wheel')).toBeNull();
    expect(s.partOf('c', 'disc')).toBeNull();
    s.dispose();
    expect(parent.children).toHaveLength(0);
  });

  it('a piece taken away while it loads never appears; a missing or broken one stays empty and is reported', async () => {
    const said: string[] = [];
    const s = new ScenePropStage({ baseUrl: null, uniforms: createSharedUniforms(), source: source(), warn: (m) => said.push(m) });
    const parent = new Group();
    const gone = s.add('x', 'hedgerow', parent);
    gone.dispose();
    const none = s.add('y', 'missing', parent); const bad = s.add('z', 'broken', parent);
    await settle();
    expect(gone.object.children).toHaveLength(0);
    expect(none.object.children).toHaveLength(0);
    expect(bad.object.children).toHaveLength(0);
    expect(said.join(' | ')).toMatch(/missing.*broken/);
    s.dispose();
  });

  it('a piece in a hand is marked to keep its colour, a standing one is not', async () => {
    const s = new ScenePropStage({ baseUrl: null, uniforms: createSharedUniforms(), source: source() });
    const parent = new Group();
    const held = s.add('a', 'great_lens', parent, true); const stands = s.add('b', 'great_lens', parent);
    await settle();
    const marks = (o: { traverse(f: (x: { userData: Record<string, unknown> }) => void): void }): boolean[] => { const out: boolean[] = []; o.traverse((x) => out.push(x.userData['ewaHeld'] === true)); return out.slice(1); };
    expect(marks(held.object).every(Boolean)).toBe(true);
    expect(marks(stands.object).some(Boolean)).toBe(false);
    s.dispose();
  });

  it('without a url there are no pieces, and nothing throws', async () => {
    const s = new ScenePropStage({ baseUrl: null, uniforms: createSharedUniforms() });
    const p = s.add('x', 'hedgerow', new Group());
    await s.preload(['hedgerow']);
    expect(p.object.children).toHaveLength(0);
    s.dispose(); s.dispose();
  });

  it('the material reads the harvest level and its wave', () => {
    const u = createSharedUniforms();
    const s = new ScenePropStage({ baseUrl: null, uniforms: u });
    const seen = new Set<unknown>();
    const walk = (n: unknown): void => { if (n === null || typeof n !== 'object' || seen.has(n)) return; seen.add(n); for (const v of Object.values(n)) if (typeof v === 'object') walk(v); };
    walk(s.material.colorNode);
    expect(seen.has(u.harvestLevel)).toBe(true);
    expect(seen.has(u.harvestWave)).toBe(true);
    s.dispose();
  });
});

describe('the built pieces (public/scene-models)', () => {
  const dir = fileURLToPath(new URL('../../client/public/scene-models/', import.meta.url));
  const index = JSON.parse(readFileSync(`${dir}index.json`, 'utf8')) as { version: number; models: Record<string, { url: string; bytes: number; triangles: number; sizeM: number[]; parts: string[] }> };

  it('index.json names every file with its size on disk, and every piece has a body', () => {
    expect(index.version).toBe(1);
    for (const m of Object.values(index.models)) {
      expect(statSync(`${dir}${m.url}`).size).toBe(m.bytes);
      expect(m.parts[0]).toBe('body');
      expect(m.triangles).toBeLessThanOrEqual(6500);
    }
  });

  it('the pieces the script names are there, in real metres, with the joints the scenes turn', () => {
    const size = (id: string): number[] => index.models[id]!.sizeM;
    expect(size('hedgerow')[0]).toBeGreaterThan(5.8);
    expect(size('grove_stone')[1]).toBeCloseTo(1.9, 1);
    expect(size('orb_wall').slice(0, 2)).toEqual([4.992, 3.2]);
    for (const id of ['attestor', 'assay_token', 'name_card', 'parcel']) expect(Math.max(...size(id))).toBeLessThan(0.3);
    expect(index.models.great_lens!.parts).toContain('disc');
    expect(index.models.ledger_lectern!.parts).toContain('page');
    for (const id of ['hedgerow_end', 'grey_year_memorial', 'granary_sacks', 'field_lens', 'old_chart', 'old_rod']) expect(index.models[id]).toBeDefined();
  });
});
