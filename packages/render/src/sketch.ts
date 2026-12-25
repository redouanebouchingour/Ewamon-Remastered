/**
 * The world in flat colours while its shaders compile (2026-12-25; IMPLEMENTATION-NOTES "The world remembers itself").
 *
 * A zone's meshes stand on the gate layer until their programs exist, so somebody who came back looked at a loading screen for as
 * long as the driver took, though the land stood long before. Every solid of the zone carries its surface's colour in its vertices (harvest
 * level 2 is drawn from them), so one small program can draw all of it: that colour, in the sun and sky of the hour, in the zone's fog. A
 * stand-in is a child of the mesh it stands for and shares its geometry and its place; it goes when the mesh leaves the gate. Leaves, grass,
 * water and glass have no stand-in: they grow in.
 */
import { Color, Mesh, MeshBasicNodeMaterial, Vector3 } from 'three/webgpu';
import type { BufferGeometry, DirectionalLight, HemisphereLight, Material, Node, Object3D } from 'three/webgpu';
import { float, mix, normalWorld, vec4, vertexColor } from 'three/tsl';
import { occlusionKeep, type OcclusionUniforms } from './materials/occlusion.js';
import { isSurfaceId, surfaceDef } from './materials/surfaces.js';
import { passUniform } from './perPass.js';

/** What the painted sky adds to the hemisphere light, per unit of `scene.environmentIntensity` (set against the finished picture). */
const SKY_SHARE = 0.2;

/** Whether `m` is a solid this can stand for: no card, no water, no glass, no light of its own. */
function solid(m: Material | undefined): boolean {
  if (m === undefined || m.transparent || m.alphaTest > 0) return false;
  const cls = (m.userData as { ewaClass?: string }).ewaClass;
  return cls === 'standard' || cls === 'physical';
}

/** The ground: it never steps aside for the lens. */
function isGround(m: Material): boolean {
  const id = (m.userData as { ewaSurface?: string }).ewaSurface;
  return id !== undefined && isSurfaceId(id) && surfaceDef(id).triplanar === true;
}

/** Meshes with the same key are drawn by the same pipeline. */
export function layoutKey(g: BufferGeometry): string {
  return `${Object.keys(g.attributes).sort().join()}|${g.index === null ? '' : g.index.array.BYTES_PER_ELEMENT}`;
}

export class Sketch {
  readonly material = new MeshBasicNodeMaterial();
  /** the same for what stands on the ground: between the lens and the trainer it steps aside, as the finished thing does */
  readonly standing = new MeshBasicNodeMaterial();
  /** for the parts of a mesh that wait for their own look: a house's panes, a stall's cloth */
  private readonly none = Object.assign(new MeshBasicNodeMaterial(), { visible: false, name: 'ewa:sketch-none' });
  private readonly toSun = passUniform(new Vector3(0, 1, 0));
  private readonly sunlight = passUniform(new Vector3());
  private readonly sky = passUniform(new Vector3());
  private readonly ground = passUniform(new Vector3());
  /** stand-ins by the mesh they stand for */
  private readonly of = new Map<Object3D, Mesh<BufferGeometry, Material | Material[]>>();
  private readonly tmp = new Vector3();
  private readonly tint = new Color();

  constructor(private readonly light: { readonly sun: DirectionalLight; readonly hemi: HemisphereLight; readonly sky: () => number }, occlusion?: OcclusionUniforms) {
    const n = normalWorld as unknown as Node<'vec3'>;
    const around = mix(this.ground, this.sky, n.y.mul(0.5).add(0.5)) as unknown as Node<'vec3'>;
    const flat = vec4(vertexColor().rgb.mul(around.add(this.sunlight.mul(n.dot(this.toSun).max(0)))) as unknown as Node<'vec3'>, float(1)) as unknown as Node<'vec4'>;
    for (const m of [this.material, this.standing]) { m.name = 'ewa:sketch'; m.userData = { ewaClass: 'fx' }; m.colorNode = flat; }
    if (occlusion !== undefined) this.standing.maskNode = occlusionKeep(occlusion);
    this.frame();
  }

  private flat(m: Material): Material { return isGround(m) ? this.material : this.standing; }

  get size(): number { return this.of.size; }

  /** Stands in for every solid of `root` that `waits`; returns how many pipelines that is (a handful of small ones). */
  show(root: Object3D, waits: (o: Object3D) => boolean): number {
    const found: Mesh[] = [];
    root.traverse((o) => {
      const x = o as Mesh;
      if (x.isMesh !== true || !waits(o) || x.geometry.getAttribute('color') === undefined || x.geometry.getAttribute('normal') === undefined) return;
      if (([x.material].flat() as (Material | undefined)[]).some(solid)) found.push(x);
    });
    const layouts = new Set<string>();
    for (const x of found) {
      const m = x.material as Material | Material[];
      const s = new Mesh<BufferGeometry, Material | Material[]>(x.geometry, Array.isArray(m) && !(m.every(solid) && m.every((k) => isGround(k) === isGround(m[0]!))) ? m.map((k) => (solid(k) ? this.flat(k) : this.none)) : this.flat([m].flat()[0]!));
      s.name = 'ewa:sketch';
      s.matrixAutoUpdate = s.matrixWorldAutoUpdate = false;
      s.matrixWorld = x.matrixWorld;   // the same place, not a copy of it
      s.frustumCulled = x.frustumCulled;
      const ball = (x as unknown as { boundingSphere?: unknown }).boundingSphere;
      if (ball !== undefined) (s as unknown as { boundingSphere: unknown }).boundingSphere = ball;   // a scatter mesh has its own
      x.add(s);
      this.of.set(x, s);
      layouts.add(`${layoutKey(x.geometry)}|${[s.material].flat().map((q) => (q === this.standing ? 1 : 0)).join('')}`);
    }
    return layouts.size;
  }

  /** The meshes of `o` are drawn themselves from now on. */
  lift(o: Object3D): void {
    if (this.of.size === 0) return;
    const out: Object3D[] = [];
    o.traverse((x) => { if (this.of.has(x)) out.push(x); });
    for (const x of out) { x.remove(this.of.get(x)!); this.of.delete(x); }
  }

  /** The hour's light, once per frame. */
  frame(): void {
    const { sun, hemi } = this.light;
    const put = (v: Vector3, c: Color, k: number): void => { v.set(c.r * k, c.g * k, c.b * k); };
    this.toSun.value.copy(this.tmp.subVectors(sun.position, sun.target.position).normalize());
    put(this.sunlight.value, sun.color, sun.intensity / Math.PI);
    const all = hemi.intensity / Math.PI + this.light.sky() * SKY_SHARE;
    put(this.sky.value, hemi.color, all);
    // the ground throws back what falls on it: half of the sky's light in its own colour
    put(this.ground.value, this.tint.copy(hemi.groundColor).lerp(hemi.color, 0.5), all);
  }

  /** Everything is drawn: the last stand-ins and what three holds for them. */
  dispose(): void {
    for (const [x, s] of this.of) x.remove(s);
    this.of.clear();
    this.material.dispose();
    this.standing.dispose();
    this.none.dispose();
  }
}
