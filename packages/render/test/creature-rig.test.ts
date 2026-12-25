/**
 * Rigged 3D creature bodies (sprites/creatureRig.ts, IMPLEMENTATION-NOTES "Rigged creatures"), node, no GPU: a tiny
 * two-bone skinned template with named clips; the pool clones it per creature and the player picks the clip.
 */
import { describe, expect, it } from 'vitest';
import {
  AnimationClip, Bone, BufferAttribute, BufferGeometry, Frustum, Group, Matrix4, MeshStandardNodeMaterial, NumberKeyframeTrack, PerspectiveCamera,
  QuaternionKeyframeTrack, Scene, Skeleton, SkinnedMesh, Vector3,
} from 'three/webgpu';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { CreatureRigPlayer, RIG, evenSkeleton, splitClips, type CreatureRigTemplate } from '../src/sprites/creatureRig.js';
import { BillboardPool, type CreatureBillboard } from '../src/sprites/billboard.js';
import { CREATURE_MODEL, lengthFit, type CreatureModelSource } from '../src/sprites/creatureModels.js';
import type { SpriteDescriptor } from '../src/contracts.js';
import { LAYERS } from '../src/descriptors.js';

function template(names: readonly string[]): CreatureRigTemplate {
  const root = new Bone(); root.name = 'root';
  const head = new Bone(); head.name = 'head'; head.position.y = 0.5;
  root.add(head);
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array([0, 0, 0, 0.1, 0, 0, 0, 0.6, 0]), 3));
  g.setAttribute('skinIndex', new BufferAttribute(new Uint16Array([0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0]), 4));
  g.setAttribute('skinWeight', new BufferAttribute(new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]), 4));
  const mesh = new SkinnedMesh(g);
  const scene = new Group();
  scene.add(root, mesh);
  scene.updateMatrixWorld(true);
  mesh.bind(new Skeleton([root, head]), new Matrix4());
  // every clip moves the head on its own height, so the test can tell which one is playing
  const clips = names.map((n, i) => new AnimationClip(n, n === 'idle' ? 4 : n === 'walk' ? 1.2 : 0.3, [
    new NumberKeyframeTrack('head.position[x]', [0, n === 'idle' ? 4 : n === 'walk' ? 1.2 : 0.3], [i, i]),
  ]));
  return { scene, clips };
}

const ALL = ['idle', 'walk', 'idle_wave', 'lunge', 'faint', 'windup', 'enter'];
const player = (names = ALL): CreatureRigPlayer => new CreatureRigPlayer(template(names), new MeshStandardNodeMaterial(), {}, 'flowbot', 1, 2);
const step = (p: CreatureRigPlayer, s: number, moved = 0, dt = 1 / 30): void => { for (let t = 0; t < s; t += dt) p.update(dt, moved * dt); };

describe('rigged creature bodies (creatureRig.ts)', () => {
  it('splitClips cuts the one baked timeline into its named clips, every track keyed at both ends', () => {
    // rig.mjs's layout: idle 0..2, a 0.1 s gap, lunge 2.1..2.4; the x track is sparse (resampled), the quaternion one constant
    const all = new AnimationClip('clips', 2.4, [
      new NumberKeyframeTrack('head.position[x]', [0, 1, 2, 2.1, 2.4], [0, 4, 0, 10, 13]),
      new QuaternionKeyframeTrack('root.quaternion', [0], [0, 0, 0, 1]),
    ]);
    all.userData = { ewaClips: { idle: [0, 2], lunge: [2.1, 2.4] } };
    const other = new AnimationClip('plain', 1, []);
    const out = splitClips([all, other]);
    expect(out.map((c) => c.name)).toEqual(['idle', 'lunge', 'plain']);
    const [idle, lunge] = out;
    expect(idle!.duration).toBeCloseTo(2);
    expect(Array.from(idle!.tracks[0]!.times)).toEqual([0, 1, 2]);
    expect(Array.from(idle!.tracks[0]!.values)).toEqual([0, 4, 0]);
    expect(lunge!.duration).toBeCloseTo(0.3);
    expect(Array.from(lunge!.tracks[0]!.values).map((v) => Math.round(v * 1e4) / 1e4)).toEqual([10, 13]);
    // the constant track is in every clip, held at its value from start to end
    expect(lunge!.tracks[1]!).toBeInstanceOf(QuaternionKeyframeTrack);
    expect(Array.from(lunge!.tracks[1]!.values)).toEqual([0, 0, 0, 1, 0, 0, 0, 1]);
    expect(out[2]).toBe(other);
  });

  it('a clone of the template per body (own bones and skeleton, shared geometry), idling', () => {
    const t = template(ALL);
    const mat = new MeshStandardNodeMaterial();
    const ud = { hurt: 0 };
    const a = new CreatureRigPlayer(t, mat, ud, 'a', 1, 2);
    const b = new CreatureRigPlayer(t, mat, ud, 'b', 1, 2);
    expect(a.mesh).not.toBe(b.mesh);
    expect(a.mesh.skeleton).not.toBe(b.mesh.skeleton);
    expect(a.mesh.geometry).toBe(b.mesh.geometry);
    expect(a.mesh.material).toBe(mat);
    expect(a.mesh.userData).toBe(ud);
    expect(a.clipNames).toEqual(ALL);
    expect(a.playing).toBe('idle');
    a.dispose(); b.dispose();
  });

  it('every body of a rig culls with the rest-pose sphere, grown for the clips, whatever clip it appears in', () => {
    const t = template(ALL);
    const a = new CreatureRigPlayer(t, new MeshStandardNodeMaterial(), {}, 'a', 1, 2);
    const b = new CreatureRigPlayer(t, new MeshStandardNodeMaterial(), {}, 'b', 1, 2);
    b.setPose('windup', 250);   // the head 5 m off: a first-frame measure would take this pose for the body's size
    step(a, 0.1); step(b, 0.1);
    const rest = t.scene.children.find((n) => (n as SkinnedMesh).isSkinnedMesh === true) as SkinnedMesh;
    rest.geometry.computeBoundingSphere();
    expect(a.mesh.boundingSphere).not.toBe(b.mesh.boundingSphere);
    expect(a.mesh.boundingSphere!.equals(b.mesh.boundingSphere!)).toBe(true);
    expect(a.mesh.boundingSphere!.radius).toBeGreaterThan(rest.geometry.boundingSphere!.radius * (RIG.boundsPad - 0.01));
    expect(a.mesh.boundingSphere!.radius).toBeLessThan(0.6 * RIG.boundsPad);
    a.dispose(); b.dispose();
  });

  it('walks while the feet move, idles when they stop', () => {
    const p = player();
    step(p, 0.5, 2.5);
    expect(p.playing).toBe('walk');
    step(p, 1, 0);
    expect(p.playing).toBe('idle');
    p.dispose();
  });

  it('in the air a flier loops its fly clip whatever its speed; a rig without one keeps walking (Ewa Utopia free flight)', () => {
    const p = player([...ALL, 'fly']);
    expect(p.canFly).toBe(true);
    p.setFlying(true);
    step(p, 0.5, 0);
    expect(p.playing).toBe('fly');
    step(p, 0.5, 12);
    expect(p.playing).toBe('fly');
    p.setFlying(false);
    step(p, 0.5, 0);
    expect(p.playing).toBe('idle');
    p.dispose();
    const q = player();
    expect(q.canFly).toBe(false);
    q.setFlying(true);
    step(q, 0.5, 0);
    expect(q.playing).toBe('walk');
    q.dispose();
  });

  it('a battle pose plays its clip once, stretched to the ms, then the loop returns; faint holds', () => {
    const p = player();
    p.setPose('lunge', 600);
    expect(p.playing).toBe('lunge');
    step(p, 0.4);
    expect(p.playing).toBe('lunge');       // 0.3 s clip over 600 ms
    step(p, 0.3);
    expect(p.playing).toBe('idle');
    p.setPose('faint', 900);
    step(p, 2);
    expect(p.playing).toBe('faint');
    p.setPose('idle', 0);
    expect(p.playing).toBe('idle');
    p.setPose('celebrate', 600);           // no clip: the loop keeps going
    expect(p.playing).toBe('idle');
    p.dispose();
  });

  it('a windup with no follow-up holds, then gives way; setFaint scrubs the faint clip', () => {
    const p = player();
    p.setPose('windup', 250);
    step(p, 0.25 + RIG.windupHoldS * 0.5);
    expect(p.playing).toBe('windup');
    step(p, RIG.windupHoldS);
    expect(p.playing).toBe('idle');
    p.setFaint(0.5);
    expect(p.playing).toBe('faint');
    step(p, 3);
    expect(p.playing).toBe('faint');
    p.setFaint(0);
    expect(p.playing).toBe('idle');
    p.dispose();
  });

  it('fidgets now and then while idling, never while walking', () => {
    const p = player();
    const seen = new Set<string>();
    for (let t = 0; t < RIG.fidgetS[0] + RIG.fidgetS[1] + 1; t += 1 / 30) { p.update(1 / 30, 0); seen.add(p.playing!); }
    expect(seen.has('idle_wave')).toBe(true);
    const w = player();
    const walking = new Set<string>();
    for (let t = 0; t < 20; t += 1 / 30) { w.update(1 / 30, 2.5 / 30); walking.add(w.playing!); }
    expect(walking.has('idle_wave')).toBe(false);
    p.dispose(); w.dispose();
  });

  it('asleep it loops its sleep clip without a fidget, wakes for a clip it is asked for and sleeps on; a rig without one goes on idling', () => {
    const p = player([...ALL, 'sleep']);
    const seen = new Set<string>();
    p.setAsleep(true); p.update(1 / 30, 0);
    for (let t = 0; t < 30; t += 1 / 30) { p.update(1 / 30, 0); seen.add(p.playing!); }
    expect([...seen]).toEqual(['sleep']);
    expect(p.play('idle_wave')).toBe(true); p.update(1 / 30, 0); expect(p.playing).toBe('idle_wave');
    for (let t = 0; t < 3; t += 1 / 30) p.update(1 / 30, 0);
    expect(p.playing).toBe('sleep');
    p.setAsleep(false); p.update(1 / 30, 0); expect(p.playing).toBe('idle');
    const w = player(); w.setAsleep(true); w.update(1 / 30, 0); expect(w.playing).toBe('idle');
    p.dispose(); w.dispose();
  });

  it('keeps still in a cutscene, and still plays what the scene asks of it', () => {
    const p = player();
    p.setRestless(false);
    for (let t = 0; t < 30; t += 1 / 30) { p.setRestless(false); p.update(1 / 30, 0); expect(p.playing).toBe('idle'); }
    p.play('idle_wave');
    p.setRestless(false); p.update(1 / 30, 0);
    expect(p.playing).toBe('idle_wave');
    p.dispose();
    // one it had begun by itself ends
    const q = player();
    for (let t = 0; q.playing !== 'idle_wave' && t < 20; t += 1 / 30) q.update(1 / 30, 0);
    expect(q.playing).toBe('idle_wave');
    q.setRestless(false);
    expect(q.playing).toBe('idle');
    q.dispose();
  });

  it('the pool plays a rigged body in place of the static mesh, and drops it when models go off', async () => {
    const t = template(ALL);
    const src: CreatureModelSource = { model: () => Promise.resolve({ geometry: new BufferGeometry(), matrix: new Matrix4(), rig: t }), dispose: () => {} };
    // no atlas bound: the card waits, the body does not
    const pool = new BillboardPool({ models: src });
    const frame = { atlas: 'a-001', rect: [0, 0, 1, 1], px: [0, 0, 8, 8], footV: 0.05, aspect: 1 } as const;
    const d = { id: 'w:1', front: frame, back: frame, heightM: 1, types: ['Electric'], isAlpha: false, model: 'flowbot' } as unknown as SpriteDescriptor;
    const b = pool.acquire(d);
    pool.setModels(true);
    await new Promise((r) => setTimeout(r, 0));
    expect(b.hasBody).toBe(true);
    expect(b.rigPlayer?.playing).toBe('idle');
    for (let i = 0; i < 40; i++) { pool.update(50); expect(b.object.children[2]!.position.y).toBe(0); }   // no card bob on top of the clips
    b.setPose('lunge', 300);
    expect(b.rigPlayer?.playing).toBe('lunge');
    pool.setModels(false);
    expect(b.rigPlayer).toBeNull();
    b.dispose(); pool.dispose();
  });

  it('lengthFit: only a body longer than the limit shrinks, to exactly that length', () => {
    const box = (h: number, l: number): BufferGeometry => {
      const g = new BufferGeometry();
      g.setAttribute('position', new BufferAttribute(new Float32Array([0, 0, 0, 0.4, h, l, 0, 0, l]), 3));
      return g;
    };
    expect(lengthFit(box(1, 1.6))).toBe(1);
    expect(lengthFit(box(1, 2.2))).toBeCloseTo(CREATURE_MODEL.maxLength / 2.2, 5);
    expect(lengthFit(box(0.5, 1.1))).toBeCloseTo(CREATURE_MODEL.maxLength / 2.2, 5);
    expect(lengthFit(new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(9), 3)))).toBe(1);
  });

  it('evenSkeleton: every rig carries the same bone count (one skinned program for all), its pose and its clones unchanged', () => {
    const t = template(ALL);
    let mesh: SkinnedMesh | null = null;
    t.scene.traverse((n) => { if ((n as SkinnedMesh).isSkinnedMesh === true) mesh = n as SkinnedMesh; });
    const m = mesh as unknown as SkinnedMesh;
    const before = m.skeleton;
    const n = before.bones.length;
    t.scene.updateMatrixWorld(true);
    before.update();
    const own = Array.from(before.boneMatrices!.slice(0, n * 16));
    evenSkeleton(m);
    expect(m.skeleton.bones).toHaveLength(RIG.bones);
    expect(m.skeleton.boneInverses).toHaveLength(RIG.bones);
    expect(m.skeleton.bones.slice(0, n)).toEqual(before.bones);
    m.skeleton.update();
    expect(Array.from(m.skeleton.boneMatrices!.slice(0, n * 16))).toEqual(own);
    const c = cloneSkinned(t.scene);
    c.traverse((x) => { if ((x as SkinnedMesh).isSkinnedMesh === true) { const sk = (x as SkinnedMesh).skeleton; expect(sk.bones).toHaveLength(RIG.bones); expect(sk.bones.every((b) => b !== undefined && !m.skeleton.bones.includes(b))).toBe(true); } });
    // a second call changes nothing
    const once = m.skeleton;
    evenSkeleton(m);
    expect(m.skeleton).toBe(once);
  });

  it('preloadModels loads a battle\'s bodies one after another, so a switch-in stands in its body at once', async () => {
    const asked: string[] = [];
    const land = new Map<string, () => void>();
    const src: CreatureModelSource = {
      model: (id) => { asked.push(id); return new Promise((r) => land.set(id, () => r({ geometry: new BufferGeometry(), matrix: new Matrix4(), rig: template(ALL) }))); },
      dispose: () => {},
    };
    const pool = new BillboardPool({ models: src });
    const tick = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
    const frame = { atlas: 'a-001', rect: [0, 0, 1, 1], px: [0, 0, 8, 8], footV: 0.05, aspect: 1 } as const;
    const put = (model: string): CreatureBillboard => { const x = pool.acquire({ id: `b:${model}`, front: frame, back: frame, heightM: 1, types: ['Fire'], isAlpha: false, model } as unknown as SpriteDescriptor); x.setModelScope('battle'); return x; };
    // cards in battle: nothing loads
    await pool.preloadModels(['a', 'b'], 'battle');
    expect(asked).toEqual([]);
    pool.setModels(true, 'battle');
    const done = pool.preloadModels(['a', 'b', 'c'], 'battle');
    await tick();
    expect(asked).toEqual(['a']);
    land.get('a')!(); await tick();
    expect(asked).toEqual(['a', 'b']);
    const a = put('a');
    expect(a.hasBody).toBe(true);
    // a creature may ask for one that is on its way (it waits for it) or still in line (it loads now, once)
    const b = put('b');
    const c = put('c');
    expect(asked).toEqual(['a', 'b', 'c']);
    expect([b.hasBody, c.hasBody]).toEqual([false, false]);
    land.get('c')!(); land.get('b')!(); await done;
    await tick();
    expect(asked).toEqual(['a', 'b', 'c']);
    expect([b.hasBody, c.hasBody]).toEqual([true, true]);
    for (const x of [a, b, c]) x.dispose();
    pool.dispose();
  });

  it('a battler whose body is still on its way enters when it lands, not as a card; too late, the card enters', async () => {
    const land = new Map<string, (rigged: boolean) => void>();
    const src: CreatureModelSource = {
      model: (id) => new Promise((r) => land.set(id, (rigged) => r(rigged ? { geometry: new BufferGeometry(), matrix: new Matrix4(), rig: template(ALL) } : null))),
      dispose: () => {},
    };
    const pool = new BillboardPool({ models: src });
    pool.setModels(true, 'battle');
    const tick = (): Promise<void> => new Promise((r) => setTimeout(r, 0));
    const frame = { atlas: 'a-001', rect: [0, 0, 1, 1], px: [0, 0, 8, 8], footV: 0.05, aspect: 1 } as const;
    const put = (model: string): CreatureBillboard => {
      const x = pool.acquire({ id: `b:${model}`, front: frame, back: frame, heightM: 1, types: ['Fire'], isAlpha: false, model } as unknown as SpriteDescriptor);
      x.setModelScope('battle');
      return x;
    };
    const decal = (b: CreatureBillboard): boolean => b.object.children[1]!.visible;
    const run = (b: CreatureBillboard, ms: number): void => { for (let t = 0; t < ms; t += 50) b.update(50); };
    const a = put('a');
    a.setPose('enter', 450);
    run(a, 800);
    expect([a.hasBody, a.object.children[0]!.visible, decal(a)]).toEqual([false, false, false]);
    land.get('a')!(true); await tick();
    expect([a.hasBody, a.rigPlayer?.playing]).toEqual([true, 'enter']);
    run(a, 200);   // the entrance's dissolve has begun to clear
    expect(decal(a)).toBe(true);
    run(a, 1200);
    expect(a.rigPlayer?.playing).toBe('idle');
    // no body after all: the held entrance still ends
    const b = put('b');
    b.setPose('enter', 450);
    land.get('b')!(false); await tick();
    expect(b.hasBody).toBe(false);
    // another pose (it is hit) or the wait's end shows it as it is; the body then takes over without a second entrance
    const c = put('c');
    c.setPose('enter', 450);
    run(c, 1600);
    land.get('c')!(true); await tick();
    run(c, 1000);
    expect([c.hasBody, c.rigPlayer?.playing]).toEqual([true, 'idle']);
    for (const x of [a, b, c]) x.dispose();
    pool.dispose();
  });

  it('setRigAwake(false) holds a far body in its pose: no mixer step until it wakes', async () => {
    const t = template(ALL);
    const src: CreatureModelSource = { model: () => Promise.resolve({ geometry: new BufferGeometry(), matrix: new Matrix4(), rig: t }), dispose: () => {} };
    const pool = new BillboardPool({ models: src });
    const frame = { atlas: 'a-001', rect: [0, 0, 1, 1], px: [0, 0, 8, 8], footV: 0.05, aspect: 1 } as const;
    const d = { id: 'p:1', front: frame, back: frame, heightM: 1, types: ['Grass'], isAlpha: false, model: 'flowbot' } as unknown as SpriteDescriptor;
    const b = pool.acquire(d);
    pool.setModels(true);
    await new Promise((r) => setTimeout(r, 0));
    const rp = b.rigPlayer!;
    let steps = 0;
    const real = rp.update.bind(rp);
    rp.update = (dt: number, moved: number): void => { steps++; real(dt, moved); };
    expect(b.rigIsAwake).toBe(true);
    b.setRigAwake(false);
    for (let i = 0; i < 10; i++) pool.update(50);
    expect(steps).toBe(0);
    b.setRigAwake(true);
    pool.update(50);
    expect(steps).toBe(1);
    // one far off steps every third frame, by the time and the way of all three
    const got: [number, number][] = [];
    rp.update = (dt: number, moved: number): void => { got.push([dt, moved]); real(dt, moved); };
    b.setRigRate(3);
    for (let i = 1; i <= 9; i++) { b.setPosition(i * 0.1, 0, 0); pool.update(20); }
    expect(got).toHaveLength(3);
    for (const [dt, moved] of got) { expect(dt).toBeCloseTo(0.06, 5); expect(moved).toBeCloseTo(0.3, 5); }
    // nor does it need a shadow of its own there; a pooled body goes back with one
    const mask = rp.mesh.layers.mask;
    b.setCasts(false);
    expect(rp.mesh.layers.mask).toBe(mask & ~(1 << LAYERS.dynamicShadow));
    b.setCasts(true);
    expect(rp.mesh.layers.mask).toBe(mask);
    b.setCasts(false);
    b.dispose(); pool.dispose();
  });

  it('a body swapped in away from the origin keeps culling bounds around itself, updated before its first render', async () => {
    // the switch-in order of a battle or a follower: the body is built (a model already loaded, or landing between
    // frames) and the frame hook updates it before any render ran `updateMatrixWorld` on it
    const t = template(ALL);
    const src: CreatureModelSource = { model: () => Promise.resolve({ geometry: new BufferGeometry(), matrix: new Matrix4(), rig: t }), dispose: () => {} };
    const pool = new BillboardPool({ models: src });
    pool.setModels(true);
    const frame = { atlas: 'a-001', rect: [0, 0, 1, 1], px: [0, 0, 8, 8], footV: 0.05, aspect: 1 } as const;
    const scene = new Scene();
    const arena = new Group();
    arena.position.set(140, 3, -90);
    scene.add(arena);
    scene.updateMatrixWorld(true);
    const camera = new PerspectiveCamera(40, 16 / 9, 0.1, 400);
    const at = new Vector3(140 + 6, 3, -90 - 4);
    for (const [k, landsLater] of [[1, false], [2, true]] as const) {
      const d = { id: `b:${k}`, front: frame, back: frame, heightM: 1.4, types: ['Electric'], isAlpha: false, model: 'flowbot' } as unknown as SpriteDescriptor;
      const b = pool.acquire(d);
      if (landsLater) await new Promise((r) => setTimeout(r, 0));
      b.setPoseAxis(-1, 0.5);
      b.setPosition(6, 0, -4);
      arena.add(b.object);
      if (!landsLater) await new Promise((r) => setTimeout(r, 0));
      expect(b.rigPlayer).not.toBeNull();
      pool.update(16);                         // the frame hook, before the render
      scene.updateMatrixWorld();               // the render's own matrix pass
      camera.position.set(at.x + 3, at.y + 2, at.z + 4);
      camera.lookAt(at.x, at.y + 0.6, at.z);
      camera.updateMatrixWorld(true);
      const frustum = new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      const mesh = b.rigPlayer!.mesh;
      expect(frustum.intersectsObject(mesh)).toBe(true);
      const s = mesh.boundingSphere!.clone().applyMatrix4(mesh.matrixWorld);
      expect(s.center.distanceTo(at)).toBeLessThan(2);
      expect(s.radius).toBeGreaterThan(0.3);
      b.dispose();
    }
    pool.dispose();
  });
});
