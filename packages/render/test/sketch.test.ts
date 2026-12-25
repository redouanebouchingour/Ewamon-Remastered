import { describe, expect, it } from 'vitest';
import { BufferAttribute, DirectionalLight, Group, HemisphereLight, Mesh, MeshStandardNodeMaterial, PlaneGeometry } from 'three/webgpu';
import type { Material, Object3D } from 'three/webgpu';
import { TERRAIN_EDGE_ATTRIBUTE } from '../src/materials/terrainEdge.js';
import { Sketch, Unready } from '../src/sketch.js';

const geo = (): PlaneGeometry => { const g = new PlaneGeometry(); g.setAttribute('color', new BufferAttribute(new Float32Array(12).fill(0.5), 3)); return g; };
const mat = (cls: string, over: Partial<MeshStandardNodeMaterial> = {}): MeshStandardNodeMaterial => Object.assign(new MeshStandardNodeMaterial(), { userData: { ewaClass: cls } }, over);
const sketch = (): Sketch => new Sketch({ sun: new DirectionalLight(), hemi: new HemisphereLight(), sky: () => 1 });
const standIns = (o: Object3D): Mesh[] => { const out: Mesh[] = []; o.traverse((x) => { if (x.name === 'ewa:sketch') out.push(x as Mesh); }); return out; };

describe('the world in flat colours', () => {
  it('stands in for what waits and is solid: no leaves, no water, nothing that is drawn already', () => {
    const root = new Group(); const at = (m: Material): Mesh => { const x = new Mesh(geo(), m); root.add(x); return x; };
    const wall = at(mat('standard')); at(mat('card', { alphaTest: 0.5 })); at(mat('water', { transparent: true })); at(mat('emissive')); const done = at(mat('standard'));
    const s = sketch(); const layouts = s.show(root, (o) => o !== done);
    expect(s.size).toBe(1);
    expect(standIns(root).map((x) => x.parent)).toEqual([wall]);
    expect(layouts).toBe(1);
    const one = standIns(wall)[0]!;
    expect(one.geometry).toBe(wall.geometry);
    expect(one.matrixWorld).toBe(wall.matrixWorld);
    expect(one.castShadow).toBe(false);
  });

  it('of a house it draws the walls and leaves the panes out', () => {
    const g = geo(); g.addGroup(0, 3, 0); g.addGroup(3, 3, 1);
    const root = new Group(); root.add(new Mesh(g, [mat('standard'), mat('emissive')]));
    const s = sketch(); s.show(root, () => true);
    const m = standIns(root)[0]!.material as unknown as Material[];
    expect(m.map((k) => k.visible)).toEqual([true, false]);
    expect(m[0]).toBe(s.standing);
  });

  it('a boulder in the ground\'s own surface steps aside for the lens, the ground does not', () => {
    const scoria = mat('standard'); scoria.userData['ewaSurface'] = 'cinder_scoria';
    const land = geo(); land.setAttribute(TERRAIN_EDGE_ATTRIBUTE, new BufferAttribute(new Float32Array(16), 4));
    const root = new Group(); const ground = new Mesh(land, scoria); const boulder = new Mesh(geo(), scoria); root.add(ground, boulder);
    const s = sketch(); expect(s.show(root, () => true)).toBe(2);
    expect(standIns(ground)[0]!.material).toBe(s.material);
    expect(standIns(boulder)[0]!.material).toBe(s.standing);
  });

  it('counts the vertex layouts; a unit that is ready loses its stand-ins, the end takes the rest', () => {
    const root = new Group(); const a = new Group(); const b = new Group(); root.add(a, b);
    a.add(new Mesh(geo(), mat('standard')), new Mesh(geo(), mat('physical')));
    const plain = geo(); plain.setIndex(null); b.add(new Mesh(plain, mat('standard')));
    const s = sketch();
    expect(s.show(root, () => true)).toBe(2);
    s.lift(a);
    expect(standIns(a)).toHaveLength(0);
    expect(standIns(b)).toHaveLength(1);
    s.dispose();
    expect(standIns(root)).toHaveLength(0);
    expect(s.size).toBe(0);
  });
});

describe('what the boot left out of the first picture', () => {
  /** rain (a live object itself), dust and a battle effect (warm objects; the live ones share their materials) */
  const boot = () => {
    const gated = new Set<Object3D>();
    const u = new Unready<{ object: Object3D }>((o) => gated.add(o), (o) => gated.delete(o));
    const warm = (): Mesh => new Mesh(new PlaneGeometry(), new MeshStandardNodeMaterial());
    const rain = warm(); const dust = warm(); const hit = warm(); const live = new Group();
    const of = (m: Mesh): Mesh => { const x = new Mesh(new PlaneGeometry(), m.material); live.add(x); return x; };
    const dusts = [of(dust), of(dust)]; const hits = [of(hit)]; of(warm());
    const items = [{ object: rain as Object3D }, { object: dust as Object3D }, { object: hit as Object3D }];
    u.add(items[0]!, true); u.add(items[1]!); u.add(items[2]!);
    return { u, gated, live, rain, dusts, hits, items };
  };

  it('each comes back when its own programs exist', () => {
    const b = boot(); b.u.hideLive([b.live]);
    expect(b.gated).toEqual(new Set([b.rain, ...b.dusts, ...b.hits]));
    b.u.done(b.items[1]!);
    expect(b.gated).toEqual(new Set([b.rain, ...b.hits]));
    b.u.done(b.items[0]!); b.u.done(b.items[2]!);
    expect(b.gated.size).toBe(0); expect(b.u.waiting).toHaveLength(0);
  });

  it('through a gate too soon: all of it is shown, and the rest is handed on once', () => {
    const b = boot(); b.u.hideLive([b.live]); b.u.done(b.items[1]!);
    expect(b.u.release()).toEqual([b.items[0], b.items[2]]);
    expect(b.gated.size).toBe(0);
    expect(b.u.release()).toEqual([]);
    b.u.hideLive([b.live]);
    expect(b.gated.size).toBe(0);
  });

  it('a boot whose zone never came gives the rain back too', () => {
    const b = boot(); expect(b.gated).toEqual(new Set([b.rain]));
    b.u.release(); expect(b.gated.size).toBe(0);
  });
});
