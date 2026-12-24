/**
 * The scene pass from fewer instructions (render `lighting/lean.ts`, `materials/depthTwin.ts`, `matrices.ts`): each piece gives what
 * three's own gave. The pure twins are compared number by number with three's formulas written out; the generated WGSL (no GPU:
 * `WGSLNodeBuilder` runs in node) shows that the costly forms are gone from the pixels.
 */
import { describe, expect, it } from 'vitest';
import { Group, Mesh, MeshStandardNodeMaterial, Object3D, PerspectiveCamera, PlaneGeometry, Scene, Texture, WGSLNodeBuilder, WebGPURenderer } from 'three/webgpu';
import type { Camera, Material, Node, NodeMaterial } from 'three/webgpu';
import { bool, mrt, output, velocity } from 'three/tsl';
import { SHADOW_DISK, cubePlace, installLeanVelocity } from '../src/lighting/lean.js';
import { DEPTH_TWIN_PASS, addDepthTwin, depthTwinOf, installDepthTwins } from '../src/materials/depthTwin.js';
import { createMaterialLibraryWith } from '../src/materials/library.js';
import { STILL_REFRESH, hiddenRoot, stillRoot } from '../src/matrices.js';

function nodeRenderer(): WebGPURenderer {
  const canvas = { style: {}, width: 1, height: 1, addEventListener(): void {}, removeEventListener(): void {}, getContext(): null { return null; } };
  return new WebGPURenderer({ canvas: canvas as never });
}

// ---- three's `getFace` and `getUV` (PMREMUtils), written out ----
function threeFace(x: number, y: number, z: number): number {
  const ax = Math.abs(x); const ay = Math.abs(y); const az = Math.abs(z);
  if (ax > az) return ax > ay ? (x > 0 ? 0 : 3) : y > 0 ? 1 : 4;
  return az > ay ? (z > 0 ? 2 : 5) : y > 0 ? 1 : 4;
}
function threeUv(x: number, y: number, z: number, f: number): [number, number] {
  const ax = Math.abs(x); const ay = Math.abs(y); const az = Math.abs(z);
  const p = f === 0 ? [z / ax, y / ax] : f === 1 ? [-x / ay, -z / ay] : f === 2 ? [-x / az, y / az] : f === 3 ? [-z / ax, y / ax] : f === 4 ? [-x / ay, z / ay] : [x / az, y / az];
  return [0.5 * (p[0]! + 1), 0.5 * (p[1]! + 1)];
}

describe('lean shading', () => {
  it('a direction lands on the face and the place three gives it', () => {
    let n = 0;
    for (let a = 0; a < 40; a++) for (let b = 0; b < 40; b++) {
      const t = (a / 40) * Math.PI * 2 + 0.013; const p = (b / 39) * Math.PI;
      const [x, y, z] = [Math.sin(p) * Math.cos(t), Math.cos(p), Math.sin(p) * Math.sin(t)];
      const f = threeFace(x, y, z); const [u, v] = threeUv(x, y, z, f);
      const [col, row, mu, mv] = cubePlace(x, y, z);
      expect(row * 3 + col, `${x}, ${y}, ${z}`).toBe(f);
      expect(mu).toBeCloseTo(u, 12); expect(mv).toBeCloseTo(v, 12);
      n++;
    }
    expect(n).toBe(1600);
  });

  it('the shadow disk turned by phi is three\'s disk worked out at phi', () => {
    for (const phi of [0, 0.4, 2, 5.9]) SHADOW_DISK.forEach(([x, y], i) => {
      const theta = i * 2.399963229728653 + phi; const r = Math.sqrt((i + 0.5) / 5);
      expect(x * Math.cos(phi) - y * Math.sin(phi)).toBeCloseTo(r * Math.cos(theta), 12);
      expect(x * Math.sin(phi) + y * Math.cos(phi)).toBeCloseTo(r * Math.sin(theta), 12);
    });
  });

  it('the motion vectors are made by the vertices: no matrix is multiplied in a pixel', () => {
    installLeanVelocity();
    const r = nodeRenderer();
    r.setMRT(mrt({ output, velocity }));
    const mesh = new Mesh(new PlaneGeometry(1, 1, 1, 1), new MeshStandardNodeMaterial());
    const b = new WGSLNodeBuilder(mesh, r as never) as WGSLNodeBuilder & { scene: Scene; camera: PerspectiveCamera; vertexShader: string; fragmentShader: string };
    b.scene = new Scene(); b.camera = new PerspectiveCamera();
    (r as unknown as { setRenderTarget(t: unknown): void }).setRenderTarget({ depthBuffer: true, textures: [new Texture(), new Texture()].map((t, i) => { t.name = i === 0 ? 'output' : 'velocity'; return t; }), texture: new Texture() });
    b.build();
    expect(b.fragmentShader).not.toMatch(/positionPrevious/);
    expect(b.vertexShader).toMatch(/positionPrevious/);
    expect(b.fragmentShader).not.toMatch(/modelViewMatrix/);
  });
});

describe('foliage in two steps', () => {
  it('every card surface has a depth twin that writes no colour and lies a hair behind; nothing else has one', async () => {
    const lib = createMaterialLibraryWith({ baseUrl: '/m/', source: { load: async () => new Texture() }, fetchJson: async () => { throw new Error('none'); } });
    await lib.ready;
    const leaf = lib.get('grove_leaf_canopy'); const wall = lib.get('timber'); const ground = lib.get('dirt');
    const twin = depthTwinOf(leaf as Material)!;
    expect(twin).not.toBeNull();
    expect(twin.colorWrite).toBe(false);
    expect(twin.depthWrite).toBe(true);
    expect(twin.polygonOffset && twin.polygonOffsetFactor > 0 && twin.polygonOffsetUnits > 0).toBe(true);
    expect(twin.side).toBe((leaf as Material).side);
    expect(twin.positionNode, 'the same wind').toBe((leaf as NodeMaterial).positionNode);
    expect(depthTwinOf(wall as Material)).toBeNull();
    expect(depthTwinOf(ground as Material)).toBeNull();
    lib.disposeAll();
  });

  it('the scene camera\'s lists draw every twin before the first card; no other camera, pass or override does', () => {
    const cam = new PerspectiveCamera(); const other = new PerspectiveCamera(); const scene = new Scene();
    const card = new MeshStandardNodeMaterial(); addDepthTwin(card, bool(true) as unknown as Node<'bool'>);
    const wall = new MeshStandardNodeMaterial();
    const drawn: string[] = [];
    let on = true;
    const gpu = {
      _currentRenderObjectFunction: (o: Object3D, _s: unknown, _c: unknown, _g: unknown, m: Material, _gr: unknown, _l: unknown, _cc: unknown, pass: string | null) => { drawn.push(`${o.name}${m === depthTwinOf(card) ? ':depth' : ''}${pass === null ? '' : `@${pass}`}`); },
      _renderObjects(this: typeof gpu, list: { object: Object3D; material: Material }[], c: Camera, s: Object3D, l: unknown, pass: string | null = null): void { for (const it of list) this._currentRenderObjectFunction(it.object, s, c, null, it.material, null, l, null, pass); },
    };
    installDepthTwins(gpu as unknown as WebGPURenderer, cam, () => on);
    const item = (name: string, material: Material): { object: Object3D; material: Material } => { const o = new Object3D(); o.name = name; return { object: o, material }; };
    const list = [item('wall', wall), item('leaf', card), item('grass', card)];
    const run = (c: Camera, pass: string | null = null): string[] => { drawn.length = 0; gpu._renderObjects(list, c, scene, null, pass); return [...drawn]; };
    expect(run(cam)).toEqual([`leaf:depth@${DEPTH_TWIN_PASS}`, `grass:depth@${DEPTH_TWIN_PASS}`, 'wall', 'leaf', 'grass']);
    expect(run(other)).toEqual(['wall', 'leaf', 'grass']);
    expect(run(cam, 'backSide')).toHaveLength(3);
    scene.overrideMaterial = wall;
    expect(run(cam)).toHaveLength(3);
    scene.overrideMaterial = null; on = false;
    expect(run(cam)).toHaveLength(3);
  });
});

describe('matrices only where something can have moved', () => {
  const scene = (): { s: Scene; zone: Group; tree: Object3D; touch: () => void } => {
    const s = new Scene(); s.matrixAutoUpdate = false;
    const zone = new Group(); const tree = new Object3D(); zone.add(tree); s.add(zone);
    const touch = stillRoot(zone);
    s.updateMatrixWorld();
    return { s, zone, tree, touch };
  };

  it('a still tree is walked when it is told, when a child joins, when a child shows, and after a while anyway', () => {
    const { s, zone, tree, touch } = scene();
    tree.position.x = 3; s.updateMatrixWorld();
    expect(tree.matrixWorld.elements[12], 'not walked').toBe(0);
    touch(); s.updateMatrixWorld();
    expect(tree.matrixWorld.elements[12]).toBe(3);
    const late = new Object3D(); late.position.x = 5; zone.add(late); s.updateMatrixWorld();
    expect(late.matrixWorld.elements[12]).toBe(5);
    late.visible = false; s.updateMatrixWorld(); late.position.x = 7; late.visible = true; s.updateMatrixWorld();
    expect(late.matrixWorld.elements[12], 'put somewhere and shown').toBe(7);
    tree.position.x = 4; for (let i = 0; i < STILL_REFRESH; i++) s.updateMatrixWorld();
    expect(tree.matrixWorld.elements[12], 'the net').toBe(4);
    tree.position.x = 9; zone.updateMatrixWorld(true);
    expect(tree.matrixWorld.elements[12], 'forced').toBe(9);
  });

  it('a hidden tree waits, and is whole in the first walk after it shows', () => {
    const s = new Scene(); s.matrixAutoUpdate = false;
    const fx = hiddenRoot(new Group()); const hand = new Object3D(); fx.add(hand); s.add(fx);
    fx.visible = false; hand.position.y = 2; s.updateMatrixWorld();
    expect(hand.matrixWorld.elements[13]).toBe(0);
    fx.position.y = 1; fx.visible = true; s.updateMatrixWorld();
    expect(hand.matrixWorld.elements[13]).toBe(3);
  });
});
