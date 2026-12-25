import { describe, expect, it } from 'vitest';
import { Group, Mesh, MeshStandardNodeMaterial, Object3D, PerspectiveCamera, PlaneGeometry, Scene, WGSLNodeBuilder, WebGPURenderer } from 'three/webgpu';
import { positionWorld, sin, vec4 } from 'three/tsl';
import { BESIDE_SLICE_MS, CompilePace, PACE_SLICE_MS, installCompilePace, installLatePipelines, installSharedPipelines, pacedBuildAsync } from '../src/compilePace.js';
import { createCloudTexture, prepareClouds } from '../src/lighting/skyClouds.js';
import { pullWanted, type CompileItem } from '../src/renderer.js';

type Builder = Parameters<typeof pacedBuildAsync>[0] & { scene: Scene; camera: PerspectiveCamera; vertexShader: string; fragmentShader: string; build(): unknown };

function rig() {
  const canvas = { style: {}, width: 1, height: 1, addEventListener(): void {}, removeEventListener(): void {}, getContext(): null { return null; } };
  const renderer = new WebGPURenderer({ canvas: canvas as never });
  const material = new MeshStandardNodeMaterial();
  material.colorNode = vec4(sin(positionWorld), 1);
  const mesh = new Mesh(new PlaneGeometry(), material);
  const make = (): Builder => { const b = new WGSLNodeBuilder(mesh, renderer as never) as unknown as Builder; b.scene = new Scene(); b.camera = new PerspectiveCamera(); return b; };
  return { renderer, make };
}

describe('shader builds beside the game', () => {
  it('a paced build writes the shader three writes, and pauses after every stage', async () => {
    const { make } = rig();
    const whole = make(); whole.build();
    let pauses = 0;
    const paced = make(); await pacedBuildAsync(paced, () => { pauses++; return Promise.resolve(); });
    expect(paced.fragmentShader).toBe(whole.fragmentShader);
    expect(paced.vertexShader).toBe(whole.vertexShader);
    expect(pauses).toBe(9);
  });

  it('only a background run waits for frames; a build somebody waits for goes three\'s own way', async () => {
    let background = false; let own = 0;
    const { make } = rig();
    const backend = { createNodeBuilder: () => { const b = make(); b.buildAsync = () => { own++; return Promise.resolve(b); }; return b; } };
    let clock = 0; let frames = 0;
    installCompilePace({ backend } as unknown as WebGPURenderer, () => background, new CompilePace(() => (clock += PACE_SLICE_MS), () => { frames++; return Promise.resolve(); }));
    const build = (): Promise<unknown> => (backend as unknown as { createNodeBuilder(o: unknown, r: unknown): Builder }).createNodeBuilder(null, null).buildAsync();
    await build();
    expect(own).toBe(1);
    expect(frames).toBe(0);
    background = true;
    await build();
    expect(own).toBe(1);
    expect(frames).toBeGreaterThan(5);
  });

  it('one slice is shared by builds and units: small ones follow each other within a frame', () => {
    let clock = 0; let frames = 0;
    const p = new CompilePace(() => clock, () => { frames++; return Promise.resolve(); });
    clock = PACE_SLICE_MS - 1; expect(p.pause()).toBeNull();
    clock = PACE_SLICE_MS; expect(p.pause()).not.toBeNull();
    expect(frames).toBe(1);
  });

  it('the hall the player just walked into is next, whatever stood before it', () => {
    const root = new Group(); const hall = new Group(); hall.visible = false; root.add(hall);
    const item = (parent: Object3D): CompileItem => { const o = new Object3D(); parent.add(o); return { object: o, owned: true }; };
    const items = [item(root), item(root), item(root), item(hall), item(hall)];
    const [, b, c, wall, floor] = items as [CompileItem, CompileItem, CompileItem, CompileItem, CompileItem];
    const hidden = new Set([wall, floor]);
    expect(pullWanted(items, 1, hidden)).toBe(false);
    hall.visible = true;
    expect(pullWanted(items, 1, hidden)).toBe(true);
    expect(items.slice(1)).toEqual([wall, b, c, floor]);
    expect(pullWanted(items, 2, hidden)).toBe(true);
    expect(items.slice(2)).toEqual([floor, b, c]);
    expect(pullWanted(items, 3, hidden)).toBe(false);
  });
});

describe('work beside a page that is not the game yet', () => {
  it('a longer slice then, asked for at every pause', () => {
    let clock = 0; let beside = true;
    const p = new CompilePace(() => clock, () => Promise.resolve(), () => (beside ? BESIDE_SLICE_MS : PACE_SLICE_MS));
    clock = BESIDE_SLICE_MS - 1; expect(p.pause()).toBeNull();
    beside = false; expect(p.pause()).not.toBeNull();
  });

  it('the clouds worked out in pieces are the same clouds, and used once', async () => {
    let waits = 0;
    await prepareClouds(() => { waits++; return Promise.resolve(); });
    expect(waits).toBeGreaterThan(6);
    const early = createCloudTexture(); const plain = createCloudTexture();
    expect(early.image.data).not.toBe(plain.image.data);
    expect(Buffer.from(early.image.data as Uint8Array).equals(Buffer.from(plain.image.data as Uint8Array))).toBe(true);
  });
});

describe('a pipeline nobody asked for', () => {
  it('is asked for beside the frames while the world fills in; the picture\'s own quads and the flat look are built at once', () => {
    let later = false; const got: (unknown[] | null)[] = [];
    const backend = { createRenderPipeline: (_o: unknown, p: unknown[] | null) => { got.push(p); } };
    installLatePipelines({ backend } as unknown as WebGPURenderer, () => later, (m) => m === 'flat');
    const draw = (name: string, quad = false, p: unknown[] | null = null): void => { (backend.createRenderPipeline as (o: unknown, p: unknown[] | null) => void)({ object: { isQuadMesh: quad }, material: { name } }, p); };
    draw('bark'); later = true; draw('bark'); draw('flat'); draw('post', true);
    expect(got).toEqual([null, [], null, null]);
    const mine: unknown[] = []; draw('bark', false, mine);
    expect(got[4]).toBe(mine);
  });
});

describe('a pipeline two meshes share', () => {
  /** three's `Pipelines` as far as this goes: one per look; the backend answers `compileAsync` with a promise and a frame at once */
  const three = () => {
    const cache = new Map<string, object>(); const finish: (() => void)[] = []; let asked = 0;
    const backend = { createRenderPipeline: (_o: unknown, p: Promise<void>[] | null) => { asked++; if (p !== null) p.push(new Promise<void>((r) => { finish.push(r); })); } };
    const _pipelines = {
      getForRender(o: { object: Object3D; look: string; pipeline?: object }, p: Promise<void>[] | null = null): object {
        const have = cache.get(o.look); if (have !== undefined) return (o.pipeline = have);
        const made = {}; cache.set(o.look, made); o.pipeline = made; backend.createRenderPipeline(o, p); return made;
      },
    };
    const owed = installSharedPipelines({ backend, _pipelines } as unknown as WebGPURenderer);
    return { owed, get: (object: Object3D, look: string, p: Promise<void>[] | null) => _pipelines.getForRender({ object, look }, p), finish, asked: () => asked };
  };

  it('whoever asks second is not held up, and knows what it still waits for', async () => {
    const t = three(); const one = new Object3D(); const tree = new Object3D(); const leaves = new Object3D(); tree.add(leaves);
    const a: Promise<void>[] = []; const b: Promise<void>[] = [];
    t.get(one, 'leaves', a); t.get(leaves, 'leaves', b); t.get(leaves, 'depth', b);
    expect(t.asked()).toBe(2); expect(a).toHaveLength(1);
    expect(b).toHaveLength(1);                       // only what it asked for itself: the depth twin
    expect(t.owed(tree)).toHaveLength(2);
    t.finish[1]!(); await b[0]; await Promise.resolve();
    expect(t.owed(tree)).toEqual(a);                 // the twin is there, the leaves are not
    t.finish[0]!(); await a[0]; await Promise.resolve();
    expect(t.owed(tree)).toEqual([]);
  });

  it('what a frame builds itself is there at once, and what a frame draws waits for nothing', () => {
    const t = three(); const o = new Object3D(); const p = new Object3D();
    t.get(o, 'bark', null); t.get(o, 'bark', []);
    expect(t.owed(o)).toEqual([]);
    t.get(o, 'stone', []); t.get(p, 'stone', null);
    expect(t.owed(p)).toEqual([]);
  });
});
