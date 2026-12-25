/**
 * Guards the two three.js internals `ScatterMesh` (`src/zone/instancing.ts`, IMPLEMENTATION-NOTES "Handover II") relies
 * on, so a three upgrade fails here, loudly, instead of in a crossing:
 *
 * 1. `RenderObject.getMaterialCacheKey` adds `object.uuid` for `isInstancedMesh || count > 1` and otherwise keys a
 *    render object by the material and the geometry's attribute layout. A `ScatterMesh` (a plain `Mesh` whose instance
 *    data are geometry attributes) therefore shares one node build per material × layout.
 * 2. `NodeMaterial.setupVertex` builds the local position through `this.setupPosition(builder)`, and the builder carries
 *    the object's geometry. `installScatterInstancing` prepends the instance transform there.
 *
 * Both are checked against real WGSL node builds (no GPU: `WGSLNodeBuilder` runs in node) and three's own
 * `RenderObject` key code. `THREE_CHECKED` pins the revision these checks were last read against: a new revision fails
 * the first test until someone re-reads the two places above (and the other internals renderer.ts wraps, listed below)
 * and bumps it.
 */
import { describe, expect, it } from 'vitest';
import { InstancedMesh, Mesh, MeshStandardNodeMaterial, NodeMaterial, PerspectiveCamera, PlaneGeometry, REVISION, Scene, Sphere, WGSLNodeBuilder, WebGPURenderer } from 'three/webgpu';
import type { Material, Object3D } from 'three/webgpu';
import RenderObject from 'three/src/renderers/common/RenderObject.js';
import { ScatterMatrices, ScatterMesh, installScatterInstancing, scatterColors } from '../src/zone/instancing.js';

/** The three revision every check below was last verified against. */
const THREE_CHECKED = '186';

/** A renderer that never touches a GPU or the DOM: enough for `WGSLNodeBuilder` to emit shader text. */
function nodeRenderer(): WebGPURenderer {
  const canvas = { style: {}, width: 1, height: 1, addEventListener(): void {}, removeEventListener(): void {}, getContext(): null { return null; } };
  return new WebGPURenderer({ canvas: canvas as never });
}

function build(o: Object3D, r: WebGPURenderer): { vertex: string; fragment: string } {
  const b = new WGSLNodeBuilder(o, r as never) as WGSLNodeBuilder & { scene: Scene; camera: PerspectiveCamera; vertexShader: string; fragmentShader: string };
  b.scene = new Scene();
  b.camera = new PerspectiveCamera();
  b.build();
  return { vertex: b.vertexShader, fragment: b.fragmentShader };
}

/** three's own material cache key for `object` drawn with `material` (no renderer state needed beyond a context id). */
function materialKey(object: Object3D & { geometry: unknown }, material: Material): number {
  const ro = Object.create((RenderObject as unknown as { prototype: object }).prototype) as { getMaterialCacheKey(): number };
  Object.assign(ro, { object, material, geometry: object.geometry, renderer: null, context: { id: 0 }, clippingContextCacheKey: '' });
  return ro.getMaterialCacheKey();
}

function scatter(material: Material, capacity: number, instances: number, tinted: boolean): ScatterMesh {
  const part = new PlaneGeometry(1, 1, 1, 1);
  const m = new ScatterMesh(part, material, new ScatterMatrices(capacity), tinted ? scatterColors(capacity) : null, new Sphere());
  m.instances = instances;
  return m;
}

describe('three internals ScatterMesh relies on', () => {
  it(`three is r${THREE_CHECKED}, the revision these checks were read against`, () => {
    expect(REVISION, [
      `three is r${REVISION}; ScatterMesh and renderer.ts were checked against r${THREE_CHECKED}. Re-read before bumping THREE_CHECKED:`,
      '- RenderObject.getMaterialCacheKey: object.uuid only for isInstancedMesh || count > 1 (ScatterMesh shares builds)',
      '- NodeMaterial.setupVertex -> this.setupPosition(builder), builder.geometry (the scatter transform, instancing.ts)',
      '- renderer.ts wraps NodeManager.getForRenderAsync / delete, Pipelines.delete / getForRender, RenderContexts.get (H4, Handover II)',
      'then run the handover-hitch spec and the harness A/B shots.',
    ].join('\n')).toBe(THREE_CHECKED);
  });

  it('an InstancedMesh is keyed by its uuid, a ScatterMesh by material and layout only', () => {
    const mat = new MeshStandardNodeMaterial();
    const part = new PlaneGeometry(1, 1, 1, 1);
    const i1 = new InstancedMesh(part, mat, 8);
    const i2 = new InstancedMesh(part, mat, 8);
    // the reason ScatterMesh exists: if this ever holds, InstancedMesh shares builds again and ScatterMesh can go
    expect(materialKey(i1, mat), 'three no longer keys an InstancedMesh by uuid: ScatterMesh may be unnecessary').not.toBe(materialKey(i2, mat));
    const a = scatter(mat, 64, 10, false);
    const b = scatter(mat, 256, 200, false);
    expect(a.count).toBe(1);
    expect((a as unknown as { isInstancedMesh?: boolean }).isInstancedMesh).toBeUndefined();
    expect(materialKey(a, mat), 'two ScatterMeshes of one material and layout no longer share a key').toBe(materialKey(b, mat));
    // the layout is part of the key: a tinted draw keys apart from an untinted one
    expect(materialKey(scatter(mat, 64, 10, true), mat)).not.toBe(materialKey(a, mat));
  });

  it('setupVertex still goes through setupPosition with the object geometry on the builder', () => {
    const src = String((NodeMaterial.prototype as unknown as { setupVertex: () => unknown }).setupVertex);
    expect(src, 'NodeMaterial.setupVertex no longer calls this.setupPosition: the scatter transform is never applied').toMatch(/this\.setupPosition\(\s*builder\s*\)/);
    const mesh = new Mesh(new PlaneGeometry(), new MeshStandardNodeMaterial());
    const b = new WGSLNodeBuilder(mesh, nodeRenderer() as never) as WGSLNodeBuilder & { geometry: unknown };
    expect(b.geometry, 'NodeBuilder.geometry is not the object geometry: the scatter transform cannot see ewaInstM0').toBe(mesh.geometry);
  });

  it('a real WGSL build applies the instance transform to a ScatterMesh and to nothing else', () => {
    installScatterInstancing();
    const r = nodeRenderer();
    const mat = new MeshStandardNodeMaterial();
    const s = build(scatter(mat, 64, 10, true), r);
    for (const n of ['ewaInstM0', 'ewaInstM1', 'ewaInstM2', 'ewaInstM3', 'ewaInstColor']) expect(s.vertex, `${n} not read by the vertex stage`).toContain(n);
    expect(s.vertex).toMatch(/mat4x4<f32>\(\s*ewaInstM0/);
    // the same material on a plain mesh: untouched
    const plain = build(new Mesh(new PlaneGeometry(1, 1, 1, 1), new MeshStandardNodeMaterial()), r);
    expect(plain.vertex).not.toContain('ewaInstM0');
    // two scatter draws of one material and layout compile to the same program, whatever their buffers hold
    const t1 = build(scatter(mat, 64, 10, false), r);
    const t2 = build(scatter(mat, 512, 300, false), r);
    expect(t1.vertex).toBe(t2.vertex);
    expect(t1.fragment).toBe(t2.fragment);
  });
});
