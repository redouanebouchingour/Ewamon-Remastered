/**
 * §10.7.6 / §10.7.7 the sculpted people in the actor pool (node, no GPU), over a synthetic `CharacterSource` shaped like
 * the pipeline's output: manifest parsing and look resolution, bodies cloned per actor (shared geometry, own bones,
 * the one `'character'` material), the lighter bodies by camera distance, gait by measured speed with foot-matched time scales, looking round, facing
 * smoothing, emotes, tools put away while the hands are busy, nearest-N shadow casters, recycling, anchors, and an exact dispose.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import {
  AnimationClip, Bone, BufferAttribute, BufferGeometry, Group, Matrix4, MeshStandardNodeMaterial, NumberKeyframeTrack, PerspectiveCamera, QuaternionKeyframeTrack, Skeleton,
  Quaternion, SkinnedMesh, Vector3,
} from 'three/webgpu';
import type { Object3D , Mesh} from 'three/webgpu';
import { uniform } from 'three/tsl';
import { ACTOR_POOL_SIZE, BREAKDANCE_EMOTE, BREAKDANCE_MS, CHARACTER, FP_HEADLESS_SCALE, CharacterPool, EMOTE_CLIPS, EMOTE_POSES, RIDE_HIP_ABOVE_M, RIDE_SEAT_MAX_M, emoteMs } from '../src/stage/actors.js';
import { BIKE, SURF } from '../src/stage/mounts.js';
import { RIG } from '../src/sprites/creatureRig.js';
import type { CreatureModel, CreatureModelSource } from '../src/sprites/creatureModels.js';
import { parseCharacterSet, resolveLook, type CharacterSet, type CharacterSource, type ShapeTemplate } from '../src/stage/looks.js';

const person = (id: string, heightM: number) => ({ url: `${id}.glb`, bytes: 1, hash: 'abcdef0123456789', heightM, triangles: [27000, 7000, 2200], gait: { walk: 0.5, jog: 1.4, run: 1.9 } });
const MANIFEST = {
  version: 1,
  models: { witness: person('witness', 1.6), apprentice: person('apprentice', 1.3), bastion: person('bastion', 1.63), bastion_forge: person('bastion_forge', 1.63), flat: { ...person('flat', 0) } },
  looks: { casual_male: 'witness', casual3_male: 'apprentice', knight_male: 'bastion', 'knight_male:forge': 'bastion_forge', broken: 'no_such_model', squashed: 'flat' },
};

/** A shape template like GLTFLoader gives for a pipeline shape: Group → root bone chain + one SkinnedMesh. */
function shapeTemplate(id: string): ShapeTemplate {
  const body = (triangles: number): BufferGeometry => {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array([0, 0, 0, 0.4, 0, 0, 0, 1, 0]), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1]), 3));
    g.setAttribute('color', new BufferAttribute(new Float32Array(12).fill(0.5), 4));
    g.setAttribute('skinIndex', new BufferAttribute(new Uint8Array([0, 0, 0, 0, 1, 0, 0, 0, 2, 0, 0, 0]), 4));
    g.setAttribute('skinWeight', new BufferAttribute(new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]), 4));
    g.setIndex(Array.from({ length: triangles }, () => [0, 1, 2]).flat());
    return g;
  };
  const bone = (name: string, parent: Bone | null, x: number, y: number): Bone => { const b = new Bone(); b.name = name; b.position.set(x, y, 0); parent?.add(b); return b; };
  const root = bone('root', null, 0, 0);
  const thigh = bone('upperlegl', root, 0.05, 0.42);
  const spine = bone('spine', root, 0, 0.5);
  const chest = bone('chest', spine, 0, 0);
  const head = bone('head', chest, 0, 0.25);
  const hand = bone('wristr', chest, -0.2, 0);
  const prop = bone('prop_staff', hand, 0, 0);
  // both legs, for the poses that keep the feet where they are
  const shin = bone('lowerlegl', thigh, 0, -0.2); const footL = bone('footl', shin, 0, -0.18);
  const thighR = bone('upperlegr', root, -0.05, 0.42); const shinR = bone('lowerlegr', thighR, 0, -0.2); const footR = bone('footr', shinR, 0, -0.18);
  const bones = [root, thigh, spine, chest, head, hand, prop, shin, footL, thighR, shinR, footR];
  const scene = new Group();
  scene.add(root);
  // out of order on purpose: the pool sorts them, the most detailed first
  const bodies = [2, 9, 4].map((n) => { const m = new SkinnedMesh(body(n), new MeshStandardNodeMaterial()); m.name = `${id}:${n}`; scene.add(m); return m; });
  scene.updateMatrixWorld(true);
  for (const m of bodies) m.bind(new Skeleton(bones));
  return { id, scene, bodies: [bodies[1]!, bodies[2]!, bodies[0]!], clips: clips() };
}

function clips(): AnimationClip[] {
  // the clips move the head only: the mixer never writes the spine, so a pose the pool puts on it must be taken off again
  const sway = Math.sin(0.01);
  return ['idle', 'idle_look', 'walk', 'jog', 'run', 'wave', 'cheer', 'flinch', 'use'].map((n) => new AnimationClip(n, 1, [
    new NumberKeyframeTrack('head.position[y]', [0, 1], [0.25, 0.27]),
    new QuaternionKeyframeTrack('head.quaternion', [0, 0.5, 1], [0, 0, 0, 1, 0, sway, 0, Math.cos(0.01), 0, 0, 0, 1]),
  ]));
}

function source(over: Partial<CharacterSource> = {}): CharacterSource & { shapeCalls: string[]; disposed: number } {
  const shapeCalls: string[] = [];
  const s = {
    shapeCalls, disposed: 0,
    set: async () => parseCharacterSet(MANIFEST),
    shape: async (id: string) => { shapeCalls.push(id); return shapeTemplate(id); },
    dispose() { s.disposed++; },
    ...over,
  };
  return s;
}

function camera(): PerspectiveCamera {
  const cam = new PerspectiveCamera(28, 16 / 9, 0.5, 400);
  cam.position.set(0, 20.49, 16.01); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
  return cam;
}

const flush = async (): Promise<void> => { for (let i = 0; i < 12; i++) await Promise.resolve(); };

async function readyPool(src = source()): Promise<{ pool: CharacterPool; src: ReturnType<typeof source> }> {
  const pool = new CharacterPool({ harvestLevel: uniform(0), camera: camera(), viewport: () => ({ w: 1280, h: 720 }), source: src });
  await pool.ready;
  return { pool, src };
}

/** Moves `id` in a straight line at `speed` m/s for `frames` × 16 ms. */
function walk(pool: CharacterPool, id: string, speed: number, frames: number, running = false): void {
  for (let i = 0; i < frames; i++) {
    const t = i * 0.016;
    pool.setTransform(id, speed * t, 0, Math.PI / 2, speed > 0, running);
    pool.update(16);
  }
}

describe('people.json and look resolution', () => {
  it('parses the people; another version / missing parts → null; looks on an unknown or unusable model are skipped', () => {
    const s = parseCharacterSet(MANIFEST)!;
    expect(Object.keys(s.looks).sort()).toEqual(['casual3_male', 'casual_male', 'knight_male', 'knight_male:forge']);
    expect(s.models.witness!.gait).toEqual({ walk: 0.5, jog: 1.4, run: 1.9 });
    expect(parseCharacterSet({ ...MANIFEST, version: 2 })).toBeNull();
    expect(parseCharacterSet({ version: 1, looks: {} })).toBeNull();
    expect(parseCharacterSet(null)).toBeNull();
  });

  it('resolves a variant, falls back to the base look for an unknown palette and to a deterministic base look otherwise', () => {
    const s = parseCharacterSet(MANIFEST) as CharacterSet;
    expect(resolveLook(s, 'knight_male:forge')).toMatchObject({ id: 'knight_male:forge', model: 'bastion_forge' });
    expect(resolveLook(s, 'knight_male:ember').id).toBe('knight_male');
    const a = resolveLook(s, 'spectator_3_1').id;
    expect(['casual3_male', 'casual_male', 'knight_male']).toContain(a);
    expect(resolveLook(s, 'spectator_3_1').id).toBe(a);
    // ids differing in their last character spread over the base looks (plain FNV-1a put them all on one)
    const picks = new Set(Array.from({ length: 6 }, (_, i) => resolveLook(s, `spectator_3_${i}`).id));
    expect(picks.size).toBeGreaterThan(1);
  });

  it('a crowd is six different characters, each in a coloured version, the same ones every time', () => {
    const s = parseCharacterSet(JSON.parse(readFileSync(new URL('../../client/public/people/people.json', import.meta.url), 'utf8')))!;
    for (const seed of ['castbot|Sentinel Cor', 'a|b', '', '3']) {
      const crowd = Array.from({ length: 6 }, (_, i) => resolveLook(s, `spectator_${seed}_${i}`));
      expect(crowd.every((c) => /:v\d+$/.test(c.id)), seed).toBe(true);
      expect(new Set(crowd.map((c) => c.model.replace(/-v\d+$/, ''))).size, seed).toBe(6);
      expect(crowd.map((c) => c.id)).toEqual(Array.from({ length: 6 }, (_, i) => resolveLook(s, `spectator_${seed}_${i}`).id));
    }
  });
});

describe('CharacterPool: the people', () => {
  it('no source: decals and anchors only, no body, ready = false', async () => {
    const pool = new CharacterPool({ harvestLevel: uniform(0), camera: camera() });
    expect(await pool.ready).toBe(false);
    pool.spawn('a', { look: 'casual_male', name: 'A', guildTag: '', isLocal: true });
    expect(pool.hasModel('a')).toBe(false);
    expect(pool.decalMesh.count).toBe(1);
    pool.dispose();
  });

  it('one body per actor: shared geometry per person, own skeleton, the one character material, one load per person', async () => {
    const { pool, src } = await readyPool();
    pool.spawn('a', { look: 'casual_male', name: 'A', guildTag: '', isLocal: true });
    pool.spawn('b', { look: 'casual_male', name: 'B', guildTag: '', isLocal: false });
    pool.spawn('k', { look: 'knight_male:forge', name: 'K', guildTag: '', isLocal: false });
    await flush();
    expect(src.shapeCalls.sort()).toEqual(['bastion_forge', 'witness']);
    pool.update(16);
    const ma = pool.meshOf('a')!, mb = pool.meshOf('b')!, mk = pool.meshOf('k')!;
    expect(ma.geometry).toBe(mb.geometry);
    expect(ma.geometry).not.toBe(mk.geometry);
    expect(ma.skeleton).not.toBe(mb.skeleton);
    expect(ma.material).toBe(pool.material);
    expect(mk.material).toBe(pool.material);
    expect(ma.userData).toMatchObject({ sharp: 1, ewaActor: 'a' });
    expect(mb.userData).toMatchObject({ sharp: 0 });
    expect(pool.lookOf('k')).toBe('knight_male:forge');
    // the GLB is 1 m tall: the manifest's height scales it; the root is a child of the pool root
    const root = ma.parent!;
    expect(root.parent).toBe(pool.root);
    expect(root.scale.y).toBeCloseTo(1.6, 6);
    pool.dispose();
  });

  it('three bodies on one skeleton, one on show: lighter ones with the camera distance, without flicker on the border', async () => {
    const { pool } = await readyPool();
    const cam = new PerspectiveCamera(28, 16 / 9, 0.5, 400);
    pool.setCamera(cam);
    pool.spawn('a', { look: 'casual_male', name: 'A', guildTag: '', isLocal: false });
    await flush();
    const parent = pool.meshOf('a')!.parent!;
    const bodies = parent.children.filter((c) => (c as SkinnedMesh).isSkinnedMesh) as SkinnedMesh[];
    expect(new Set(bodies.map((b) => b.skeleton)).size).toBe(1);
    const at = (m: number): number => {
      cam.position.set(0, 0, m); pool.update(16);
      expect(bodies.filter((b) => b.visible)).toEqual([pool.meshOf('a')]);
      expect(bodies.filter((b) => b.castShadow).every((b) => b.visible)).toBe(true);
      return pool.lodOf('a');
    };
    const [near, far] = CHARACTER.lodM;
    expect(at(near * 0.5)).toBe(0);
    expect(pool.meshOf('a')!.geometry.index!.count).toBe(27);
    expect(at(near * 1.02)).toBe(0);                             // inside the slack: stays
    expect(at(near * 1.2)).toBe(1);
    expect(at(near * 0.98)).toBe(1);                             // and back again: stays
    expect(at(near * 0.8)).toBe(0);
    expect(at(far * 1.5)).toBe(2);
    expect(pool.stats().triangles).toBe(2);
    pool.dispose();
  });

  it('a person appears only after their first instance compiled, every body of it', async () => {
    const compiled: Object3D[] = [];
    let finish!: () => void;
    const pool = new CharacterPool({
      harvestLevel: uniform(0), camera: camera(), viewport: () => ({ w: 1280, h: 720 }), source: source(),
      compile: (o) => { compiled.push(o); o.traverse((n) => { if ((n as SkinnedMesh).isSkinnedMesh === true) expect(n.visible && (n as SkinnedMesh).castShadow).toBe(true); }); return new Promise((r) => { finish = r; }); },
    });
    await pool.ready;
    pool.spawn('b', { look: 'casual3_male', name: 'B', guildTag: '', isLocal: false });
    await flush();
    expect(pool.meshOf('b')).toBeNull();
    expect(compiled).toHaveLength(1);
    expect(compiled[0]!.parent).toBeNull();
    finish();
    await flush();
    expect(pool.meshOf('b')!.parent).toBe(compiled[0]);          // the compiled instance is the first actor's
    pool.update(16);
    expect(compiled[0]!.children.filter((c) => (c as SkinnedMesh).isSkinnedMesh && c.visible)).toHaveLength(1);
    // people share one layout and one bone count: the next person needs no build of their own and is there as soon as they load
    expect(pool.meshOf('b')!.skeleton.bones).toHaveLength(RIG.bones);
    pool.spawn('k', { look: 'knight_male', name: 'K', guildTag: '', isLocal: false });
    await flush();
    expect(pool.meshOf('k')).not.toBeNull();
    expect(compiled).toHaveLength(1);
    pool.dispose();
  });

  it('a pose of the pool on a joint no clip moves does not add up, and is gone when it ends', async () => {
    const { pool } = await readyPool();
    pool.spawn('a', { look: 'casual_male', name: 'A', guildTag: '', isLocal: false });
    await flush();
    pool.setMount('a', 'ride');
    pool.setSeat('a', 1);
    walk(pool, 'a', 0, 400);
    const spine = pool.meshOf('a')!.skeleton.bones.find((b) => b.name === 'spine')!;
    expect(2 * Math.acos(Math.min(1, Math.abs(spine.quaternion.w)))).toBeCloseTo(0.12, 2);   // the rider's lean, once
    pool.setMount('a', null);
    for (let i = 0; i < 200; i++) pool.update(16);
    expect(Math.abs(spine.quaternion.w)).toBeCloseTo(1, 4);
    pool.dispose();
  });

  it('creeping takes the hips down and leaves the feet on the ground, standing and walking, and is gone after', async () => {
    const { pool } = await readyPool();
    pool.spawn('a', { look: 'casual_male', name: 'A', guildTag: '', isLocal: false });
    await flush();
    const at = (name: string): Vector3 => { const m = pool.meshOf('a')!; m.parent!.updateMatrixWorld(true); return m.skeleton.bones.find((b) => b.name === name)!.getWorldPosition(new Vector3()); };
    for (let i = 0; i < 120; i++) pool.update(16);
    const hips = at('upperlegl').y; const foot = at('footl'); const head = at('head').y;
    pool.setCrouch('a', true);
    for (let i = 0; i < 120; i++) pool.update(16);
    expect(at('upperlegl').y).toBeLessThan(hips * 0.82);
    expect(at('head').y).toBeLessThan(head - hips * 0.18);
    expect(at('footl').distanceTo(foot)).toBeLessThan(0.05);
    walk(pool, 'a', 0, 60);
    expect(at('upperlegl').y).toBeLessThan(hips * 0.86);
    pool.setCrouch('a', false);
    for (let i = 0; i < 200; i++) pool.update(16);
    expect(at('upperlegl').y).toBeCloseTo(hips, 1);
    pool.dispose();
  });

  it('a tool in the hand is put away while the hands are busy and comes back', async () => {
    const { pool } = await readyPool();
    pool.spawn('a', { look: 'casual_male', name: 'A', guildTag: '', isLocal: false });
    await flush();
    walk(pool, 'a', 0, 4);
    expect(pool.propOf('a')).toBe(1);
    pool.setMount('a', 'ride'); pool.setSeat('a', 1);
    walk(pool, 'a', 0, 60);
    expect(pool.propOf('a')).toBeLessThan(0.01);
    pool.setMount('a', null);
    for (let i = 0; i < 120; i++) pool.update(16);
    expect(pool.propOf('a')).toBe(1);
    pool.setEmote('a', 2);                                       // a clip of their own knows what to do with it
    for (let i = 0; i < 40; i++) pool.update(16);
    expect(pool.propOf('a')).toBe(1);
    pool.dispose();
  });

  it('a standing person looks round now and then, each at their own time; walking ends it', async () => {
    const { pool } = await readyPool();
    for (const id of ['a', 'b']) pool.spawn(id, { look: 'casual_male', name: id, guildTag: '', isLocal: false });
    await flush();
    const rig = (id: string) => (pool as unknown as { byId: Map<string, { lookW: number }> }).byId.get(id)!;
    const first: Record<string, number> = {};
    for (let ms = 0; ms < 20_000; ms += 16) { pool.update(16); for (const id of ['a', 'b']) if (first[id] === undefined && rig(id).lookW > 0.3) first[id] = ms; }
    for (const id of ['a', 'b']) { expect(first[id]).toBeGreaterThan(CHARACTER.lookEveryS[0] * 1000 - 50); expect(first[id]).toBeLessThan(CHARACTER.lookEveryS[1] * 1000 + 1500); }
    expect(first.a).not.toBe(first.b);
    walk(pool, 'a', 2, 60);
    expect(rig('a').lookW).toBeLessThan(0.05);
    pool.dispose();
  });

  it('gait follows the measured speed: walk at 1 m/s, jog and run at the protocol speeds, timed to the ground on one clock; idle when still', async () => {
    const { pool } = await readyPool();
    pool.spawn('a', { look: 'casual_male', name: 'A', guildTag: '', isLocal: false });
    await flush();
    walk(pool, 'a', 0, 30);
    expect(pool.gaitOf('a')!.idle).toBeGreaterThan(0.95);
    walk(pool, 'a', 1.0, 60);
    let g = pool.gaitOf('a')!;
    expect(g.speed).toBeCloseTo(1.0, 1);
    expect(g.walk).toBeGreaterThan(0.9);
    walk(pool, 'a', 4.2, 60);
    g = pool.gaitOf('a')!;
    expect(g.jog).toBeGreaterThan(0.95);
    // the clock turns once per (the clip's toe speed × height × its 1 s): planted feet move with the ground, and every gait stands at the same moment
    type Clip = { time: number };
    const rig = (pool as unknown as { rigs: { id: string | null; slot: number; inst: { walk: Clip; jog: Clip; run: Clip } | null }[] }).rigs.find((r) => r.id === 'a')!;
    /** Turns of the clock and feet set down over one second at `v` m/s. */
    const second = (v: number): { turns: number; feet: number } => {
      let turns = 0; let feet = 0; let was = pool.gaitOf('a')!.stride; let fall = pool.footfalls(rig.slot);
      const x0 = pool.feetOf('a', new Vector3())!.x;
      for (let i = 1; i <= 100; i++) {
        pool.setTransform('a', x0 + v * i * 0.01, 0, Math.PI / 2, true, v > 5); pool.update(10);
        const now = pool.gaitOf('a')!.stride; turns += (now - was + 1) % 1; was = now;
        const f = pool.footfalls(rig.slot); if (f !== fall) { feet++; expect(f % 2).toBe(now < 0.5 ? 0 : 1); fall = f; }
        expect(rig.inst!.walk.time).toBeCloseTo(now, 6); expect(rig.inst!.jog.time).toBeCloseTo(now, 6); expect(rig.inst!.run.time).toBeCloseTo(now, 6);
      }
      return { turns, feet };
    };
    const jog = second(4.2);
    expect(jog.turns).toBeCloseTo(4.2 / (1.4 * 1.6), 1);
    expect(Math.abs(jog.feet - jog.turns * 2)).toBeLessThanOrEqual(1);
    walk(pool, 'a', 7.0, 60, true);
    expect(pool.gaitOf('a')!.run).toBeGreaterThan(0.95);
    expect(second(7).turns).toBeCloseTo(7 / (1.9 * 1.6), 1);
    // the flags alone do not animate: a `moving` actor that does not move stands
    for (let i = 0; i < 60; i++) { pool.setTransform('a', 0, 0, 0, true, true); pool.update(16); }
    expect(pool.gaitOf('a')!.idle).toBeGreaterThan(0.95);
    expect(pool.footfalls(rig.slot)).toBe(-1);
    pool.dispose();
  });

  it('facing turns smoothly along the shortest arc', async () => {
    const { pool } = await readyPool();
    pool.spawn('a', { look: 'casual_male', name: 'A', guildTag: '', isLocal: false });
    await flush();
    pool.setTransform('a', 0, 0, 3.0, false, false);
    pool.update(16);
    pool.setTransform('a', 0, 0, -3.0, false, false);
    pool.update(16);
    const y1 = pool.gaitOf('a')!.yaw;
    expect(Math.abs(y1)).toBeGreaterThan(3.0);                    // went through ±π, not back through 0
    for (let i = 0; i < 60; i++) pool.update(16);
    expect(pool.gaitOf('a')!.yaw).toBeCloseTo(-3.0, 3);
    expect(pool.meshOf('a')!.parent!.rotation.y).toBeCloseTo(-3.0, 3);
    pool.dispose();
  });

  it('an emote plays its clip over the blend while standing and yields to walking; it clears after 2 s', async () => {
    const { pool } = await readyPool();
    pool.spawn('a', { look: 'casual_male', name: 'A', guildTag: '', isLocal: false });
    await flush();
    pool.setEmote('a', 2);
    for (let i = 0; i < 40; i++) pool.update(16);
    expect(EMOTE_CLIPS[2]).toBe('cheer');
    expect(pool.gaitOf('a')!.emote).toBeGreaterThan(0.95);
    expect(pool.emoteOf('a').n).toBe(2);
    walk(pool, 'a', 2, 40);
    expect(pool.gaitOf('a')!.emote).toBeLessThan(0.05);
    for (let i = 0; i < 100; i++) pool.update(16);
    expect(pool.emoteOf('a').n).toBe(0);
    pool.dispose();
  });

  it('the breakdance (emote 7) runs 6 s and throws the body around; a hop lifts a villager; a hidden actor draws no body', async () => {
    const { pool } = await readyPool();
    pool.spawn('a', { look: 'casual_male', name: 'A', guildTag: '', isLocal: false });
    pool.spawn('b', { look: 'casual_male', name: 'B', guildTag: '', isLocal: false });
    await flush();
    pool.setTransform('a', 0, 0, 0, false, false);
    pool.setTransform('b', 3, 0, 0, false, false);
    pool.update(16);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- the instance root is private
    const root = (id: string) => (pool as any).byId.get(id).inst.root as { position: { y: number }; rotation: { x: number } };
    pool.setEmote('a', BREAKDANCE_EMOTE);
    pool.setHop('b', BREAKDANCE_MS);
    let lifted = 0;
    let flipped = false;
    let hopped = 0;
    for (let t = 0; t < 3000; t += 16) {
      pool.update(16);
      lifted = Math.max(lifted, root('a').position.y);
      if (Math.abs(root('a').rotation.x) > 3) flipped = true;
      hopped = Math.max(hopped, root('b').position.y);
    }
    expect(pool.emoteOf('a').n).toBe(BREAKDANCE_EMOTE);
    expect(lifted).toBeGreaterThan(1);
    expect(flipped).toBe(true);
    expect(hopped).toBeGreaterThan(0.2);
    for (let t = 0; t < 3300; t += 16) pool.update(16);
    expect(pool.emoteOf('a').n).toBe(0);
    pool.update(16);
    expect(root('a').position.y).toBeCloseTo(0);
    expect(root('a').rotation.x).toBe(0);
    pool.setHidden('b', true);
    pool.update(16);
    expect((pool as unknown as { byId: Map<string, { inst: { root: { visible: boolean } } }> }).byId.get('b')!.inst.root.visible).toBe(false);
    pool.dispose();
  });

  it('the emote wheel (8..14) plays each silly one for its own length, moves the body and leaves it upright', async () => {
    const { pool } = await readyPool();
    pool.spawn('a', { look: 'casual_male', name: 'A', guildTag: '', isLocal: false });
    await flush();
    pool.setTransform('a', 0, 0, 0, false, false);
    pool.update(16);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- the instance root is private
    const root = (id: string) => (pool as any).byId.get(id).inst.root as { position: { y: number }; rotation: { x: number; y: number; z: number } };
    for (const n of [8, 9, 10, 11, 12, 13, 14] as const) {
      expect(EMOTE_POSES[n], `emote ${n}`).not.toBeNull();
      expect(emoteMs(n)).toBeGreaterThan(2000);
      pool.setEmote('a', n);
      let moved = 0;
      for (let t = 0; t < emoteMs(n) - 200; t += 16) {
        pool.update(16);
        const r = root('a');
        moved = Math.max(moved, Math.abs(r.position.y), Math.abs(r.rotation.x), Math.abs(r.rotation.y), Math.abs(r.rotation.z));
      }
      expect(pool.emoteOf('a').n, `emote ${n} still on`).toBe(n);
      expect(moved, `emote ${n} moves`).toBeGreaterThan(0.05);
      for (let t = 0; t < 400; t += 16) pool.update(16);
      expect(pool.emoteOf('a').n, `emote ${n} over`).toBe(0);
      for (let t = 0; t < 600; t += 16) pool.update(16);
      expect(root('a').position.y).toBeCloseTo(0);
      expect(root('a').rotation.x).toBe(0);
      expect(root('a').rotation.z).toBe(0);
    }
    pool.dispose();
  });

  it('first person rides the emoting head (the bird looks down at the crank, six seven up, crying down then up) and shows the body headless', async () => {
    const { pool } = await readyPool();
    pool.spawn('a', { look: 'casual_male', name: 'A', guildTag: '', isLocal: false });
    await flush();
    pool.setTransform('a', 0, 0, 0, false, false);
    pool.setHidden('a', true);
    pool.update(16);
    const head = new Vector3(), pivot = new Vector3(), q = new Quaternion();
    expect(pool.emoteHead('a', head, pivot, q)).toBe(0);
    // the view's forward (the body faces +z at yaw 0) after the head's turn: left of it is +x, up is +y
    const view = (n: 12 | 13 | 14, atMs: number): Vector3 => {
      pool.setEmote('a', n);
      for (let t = 0; t < atMs; t += 16) pool.update(16);
      expect(pool.emoteHead('a', head, pivot, q), `emote ${n} weight`).toBeGreaterThan(0.9);
      return new Vector3(0, 0, 1).applyQuaternion(q);
    };
    expect(view(13, 800).y, 'the bird, eyes on the crank').toBeLessThan(-0.2);
    expect(view(12, 3200).y, 'six seven, the SIX SEVEEEN').toBeGreaterThan(0.2);
    expect(view(14, 1200).y, 'crying, face in the hands').toBeLessThan(-0.2);
    pool.setEmote('a', 0);
    for (let t = 0; t < 600; t += 16) pool.update(16);
    expect(view(14, 1900).y, 'crying, the wail').toBeGreaterThan(0.2);
    // the hands in view: the body draws while it emotes, its head shrunk away; hidden and whole again after
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- the instance is private
    const inst = (pool as any).byId.get('a').inst as { root: { visible: boolean }; head: { scale: Vector3 } };
    expect(inst.root.visible).toBe(true);
    expect(inst.head.scale.x).toBe(FP_HEADLESS_SCALE);
    for (let t = 0; t < 3000; t += 16) pool.update(16);
    expect(pool.emoteOf('a').n).toBe(0);
    expect(inst.root.visible).toBe(false);
    pool.setHidden('a', false);
    pool.update(16);
    expect(inst.head.scale.x).toBe(1);
    pool.dispose();
  });

  it('shadows from the nearest 12 people within range; bodies culled with distance', async () => {
    const { pool } = await readyPool();
    for (let i = 0; i < 20; i++) {
      pool.spawn(`n${i}`, { look: 'casual3_male', name: '', guildTag: '', isLocal: false });
      pool.setTransform(`n${i}`, 0, -i * 1.5, 0, false, false);          // ever farther from the camera
    }
    pool.spawn('far', { look: 'casual3_male', name: '', guildTag: '', isLocal: false });
    pool.setTransform('far', 0, -(CHARACTER.cullRangeM + 30), 0, false, false);
    await flush();
    pool.update(16);
    const casters = Array.from({ length: 20 }, (_, i) => pool.meshOf(`n${i}`)!.castShadow);
    expect(casters.filter(Boolean)).toHaveLength(CHARACTER.shadowCasters);
    expect(casters.slice(0, CHARACTER.shadowCasters).every(Boolean)).toBe(true);   // the nearest ones
    expect(pool.stats().shadowCasters).toBe(CHARACTER.shadowCasters);
    expect(pool.meshOf('far')!.parent!.visible).toBe(false);
    expect(pool.meshOf('far')!.castShadow).toBe(false);
    pool.dispose();
  });

  it('despawn recycles the body per person; the pool never grows past 48', async () => {
    const { pool } = await readyPool();
    pool.spawn('a', { look: 'casual3_male', name: '', guildTag: '', isLocal: false });
    await flush();
    const body = pool.meshOf('a')!;
    pool.despawn('a');
    expect(body.parent!.parent).toBeNull();
    pool.spawn('b', { look: 'casual3_male', name: '', guildTag: '', isLocal: false });
    expect(pool.meshOf('b')).toBe(body);
    expect(pool.capacity).toBe(ACTOR_POOL_SIZE);
    pool.dispose();
  });

  it('nameplate anchors sit above the look top, at the head joint', async () => {
    const { pool } = await readyPool();
    pool.spawn('a', { look: 'knight_male', name: 'A', guildTag: '', isLocal: false });
    await flush();
    pool.setTransform('a', 0, 0, 0, false, false);
    pool.update(16);
    const out = new Float32Array(4);
    expect(pool.projectHead('a', out, 0)).toBe(true);
    const feet = new Float32Array(2);
    const cam = camera();
    const p = new Vector3(0, 0, 0).project(cam);
    feet[1] = (-p.y * 0.5 + 0.5) * 720;
    expect(out[1]!).toBeLessThan(feet[1]!);                     // above the feet on screen
    const top = new Vector3(0, 1.63 + CHARACTER.headMarginM, 0).project(cam);
    expect(Math.abs(out[1]! - (-top.y * 0.5 + 0.5) * 720)).toBeLessThan(4);   // the idle clip lifts the head a little
    expect(pool.screenPositions(new Float32Array(8))).toBe(1);
    pool.dispose();
  });

  it('dispose is exact: material, decals and clone skeletons released once; the source disposes the templates', async () => {
    const { pool, src } = await readyPool();
    pool.spawn('a', { look: 'casual3_male', name: '', guildTag: '', isLocal: false });
    pool.spawn('b', { look: 'knight_male', name: '', guildTag: '', isLocal: false });
    await flush();
    pool.despawn('b');                                           // one clone in the free list, one live
    const events: string[] = [];
    pool.material.addEventListener('dispose', () => events.push('material'));
    pool.decalMesh.geometry.addEventListener('dispose', () => events.push('decal-geometry'));
    (pool.decalMesh.material as MeshStandardNodeMaterial).addEventListener('dispose', () => events.push('decal-material'));
    const skA = vi.spyOn(pool.meshOf('a')!.skeleton, 'dispose');
    const warm = pool.warmupMesh();
    let warmGeoms = 0;
    warm.traverse((o) => { if ((o as Mesh).isMesh === true) (o as Mesh).geometry.addEventListener('dispose', () => { warmGeoms++; }); });
    pool.dispose();
    pool.dispose();
    expect(events.sort()).toEqual(['decal-geometry', 'decal-material', 'material']);
    expect(skA).toHaveBeenCalledTimes(1);
    expect(warmGeoms).toBe(1);
    expect(src.disposed).toBe(1);
    expect(pool.root.parent).toBeNull();
  });

  it('the warm-up body is a skinned, vertex-coloured mesh with the shipped attribute formats on the character material', () => {
    const pool = new CharacterPool({ harvestLevel: uniform(0), camera: camera() });
    const w = pool.warmupMesh();
    const meshes: Mesh[] = [];
    w.traverse((o) => { if ((o as Mesh).isMesh === true) meshes.push(o as Mesh); });
    expect(meshes).toHaveLength(1);
    const body = meshes[0] as SkinnedMesh;
    expect(body.isSkinnedMesh).toBe(true);
    expect(body.geometry.getAttribute('color').array).toBeInstanceOf(Uint8Array);
    expect(body.geometry.getAttribute('skinIndex').array).toBeInstanceOf(Uint8Array);
    expect(body.material).toBe(pool.material);
    expect(body.castShadow).toBe(true);
    expect(pool.warmupMesh()).toBe(w);
    // exactly the layout of the shipped people (glTF component types and strides): they appear without a build of their own
    const glb = readFileSync(new URL('../../client/public/people/witness.glb', import.meta.url));
    const gltf = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)).toString()) as { accessors: { componentType: number; type: string; normalized?: boolean; bufferView: number }[]; bufferViews: { byteStride?: number }[]; meshes: { primitives: { attributes: Record<string, number> }[] }[]; skins: { joints: number[] }[] };
    const names: Record<string, string> = { POSITION: 'position', NORMAL: 'normal', COLOR_0: 'color', JOINTS_0: 'skinIndex', WEIGHTS_0: 'skinWeight' };
    const types: Record<number, string> = { 5120: 'Int8Array', 5121: 'Uint8Array', 5122: 'Int16Array' };
    const attributes = gltf.meshes[0]!.primitives[0]!.attributes;
    expect(Object.keys(attributes).map((k) => names[k]).sort()).toEqual(Object.keys(body.geometry.attributes).sort());
    for (const [k, i] of Object.entries(attributes)) {
      const a = gltf.accessors[i]!; const b = body.geometry.getAttribute(names[k]!) as BufferAttribute & { data?: { stride: number } };
      expect(b.array.constructor.name, k).toBe(types[a.componentType]);
      expect(b.itemSize, k).toBe(Number(a.type.slice(3)));
      expect(b.normalized, k).toBe(a.normalized ?? false);
      expect((b.data?.stride ?? b.itemSize) * (b.array as Uint8Array).BYTES_PER_ELEMENT, k).toBe(gltf.bufferViews[a.bufferView]!.byteStride);
    }
    expect(gltf.skins[0]!.joints.length).toBeLessThanOrEqual(RIG.bones);
    expect(body.skeleton.bones).toHaveLength(RIG.bones);
    pool.dispose();
  });
});

/** The NPC-set bicycle like `tools/creature-models --npc` builds it: frame → wheels, crank → pedals, one skinned mesh. */
function bikeSource(asked: string[], missing = false): CreatureModelSource {
  const model = async (id: string): Promise<CreatureModel | null> => {
    asked.push(id);
    if (missing) return null;
    const bone = (name: string, x: number, y: number, z: number): Bone => { const b = new Bone(); b.name = name; b.position.set(x, y, z); return b; };
    const frame = bone('frame', 0, 0, 0);
    const wr = bone('wheel_rear', 0, 0.44, -0.6), wf = bone('wheel_front', 0, 0.44, 0.79), crank = bone('crank', 0, 0.49, 0);
    const pl = bone('pedal_l', 0.18, -0.13, 0), pr = bone('pedal_r', -0.18, 0.13, 0);
    frame.add(wr, wf, crank); crank.add(pl, pr);
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array([0, 0, 0, 0.1, 0, 0, 0, 1, 0]), 3));
    g.setAttribute('skinIndex', new BufferAttribute(new Uint16Array(12), 4));
    g.setAttribute('skinWeight', new BufferAttribute(new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]), 4));
    const mesh = new SkinnedMesh(g);
    const scene = new Group();
    scene.add(frame, mesh);
    scene.updateMatrixWorld(true);
    mesh.bind(new Skeleton([frame, wr, wf, crank, pl, pr]));
    return { geometry: g, matrix: new Matrix4(), rig: { scene, clips: [new AnimationClip('idle', 1, [])] } };
  };
  return { model, dispose: () => undefined };
}

describe('CharacterPool: the bicycle (mounts.ts)', () => {
  it('setMount puts the actor on the bike: loaded once, seated, wheels and crank turning with the ground; off again releases it', async () => {
    const asked: string[] = [];
    const pool = new CharacterPool({ harvestLevel: uniform(0), camera: camera(), viewport: () => ({ w: 1280, h: 720 }), source: source(), mounts: bikeSource(asked) });
    await pool.ready;
    pool.spawn('a', { look: 'casual_male', name: 'A', guildTag: '', isLocal: false });
    pool.spawn('b', { look: 'casual_male', name: 'B', guildTag: '', isLocal: false });
    await flush();
    pool.setMount('a', 'bike');
    pool.setMount('b', 'bike');
    pool.update(16);
    await flush();
    expect(asked).toEqual([BIKE.model]);                         // one load for every rider
    walk(pool, 'a', 0, 40);
    let m = pool.mountOf('a')!;
    expect(m).toMatchObject({ mount: 'bike', loaded: true });
    expect(m.weight).toBeGreaterThan(0.95);
    const bike = pool.bikeOf('a')!;
    expect(bike.root.scale.x).toBe(1);
    expect(bike.root.children[0]!.scale.x).toBeCloseTo(BIKE.heightM * BIKE.sizeK);
    // seated: this person's hips (0.42 of 1.6 m up) just above the saddle
    expect(pool.meshOf('a')!.parent!.position.y + 0.42 * 1.6).toBeCloseTo(BIKE.saddle[1] * BIKE.sizeK + BIKE.hipAboveM, 2);
    expect(bike.wheelA).toBe(0);
    walk(pool, 'a', 4, 60);
    expect(bike.wheelA).toBeGreaterThan(0);
    expect(bike.crankA).toBeGreaterThan(0);
    // the wheel spin is capped (eight spokes alias past it)
    const before = bike.wheelA;
    pool.setTransform('a', 100, 0, Math.PI / 2, true, true);
    pool.update(16);
    expect((bike.wheelA - before + Math.PI * 2) % (Math.PI * 2)).toBeLessThanOrEqual(BIKE.wheelMaxRad * 0.016 + 1e-9);
    pool.setMount('a', null);
    for (let i = 0; i < 60; i++) pool.update(16);
    m = pool.mountOf('a')!;
    expect(m).toMatchObject({ mount: null, loaded: false, weight: 0 });
    expect(bike.root.parent).toBeNull();
    // despawn lets the other rider's bike go too; a fresh rider reuses a freed body
    const bikeB = pool.bikeOf('b')!;
    pool.despawn('b');
    expect(bikeB.root.parent).toBeNull();
    pool.spawn('c', { look: 'casual_male', name: 'C', guildTag: '', isLocal: false });
    await flush();
    pool.setMount('c', 'bike');
    pool.update(16);
    expect(pool.bikeOf('c')).toBe(bikeB);                        // the last one freed
    expect(pool.mountOf('c')!.loaded).toBe(true);
    pool.dispose();
  });

  it('Ewa Utopia: mount `ride` sits the actor astride at the seat height it is given; off again it stands on the ground', async () => {
    const pool = new CharacterPool({ harvestLevel: uniform(0), camera: camera(), viewport: () => ({ w: 1280, h: 720 }), source: source() });
    await pool.ready;
    pool.spawn('a', { look: 'casual_male', name: 'A', guildTag: '', isLocal: false });
    await flush();
    pool.setMount('a', 'ride');
    pool.setSeat('a', 1.2);
    walk(pool, 'a', 0, 60);
    expect(pool.mountOf('a')).toMatchObject({ mount: 'ride', loaded: true });
    expect(pool.mountOf('a')!.weight).toBeGreaterThan(0.95);
    // the hips on the seat, not the feet: this person's are 0.42 of 1.6 m up
    const down = 0.42 * 1.6 - RIDE_HIP_ABOVE_M;
    expect(pool.meshOf('a')!.parent!.position.y).toBeCloseTo(1.2 - down, 1);
    expect(pool.bikeOf('a')).toBeNull();
    // whatever it is given, a seat is capped
    pool.setSeat('a', 9);
    walk(pool, 'a', 0, 2);
    expect(pool.meshOf('a')!.parent!.position.y).toBeLessThanOrEqual(RIDE_SEAT_MAX_M - down + 1e-6);
    pool.setMount('a', null);
    for (let i = 0; i < 90; i++) pool.update(16);
    expect(pool.mountOf('a')).toMatchObject({ mount: null, weight: 0 });
    expect(pool.meshOf('a')!.parent!.position.y).toBeCloseTo(0, 2);
    pool.dispose();
  });

  it('no bicycle model: the rider stays on foot with one warning', async () => {
    const asked: string[] = [];
    const warn = vi.fn();
    const pool = new CharacterPool({ harvestLevel: uniform(0), camera: camera(), viewport: () => ({ w: 1280, h: 720 }), source: source(), mounts: bikeSource(asked, true), warn });
    await pool.ready;
    pool.spawn('a', { look: 'casual_male', name: 'A', guildTag: '', isLocal: false });
    await flush();
    pool.setMount('a', 'bike');
    for (let i = 0; i < 3; i++) { pool.update(16); await flush(); }
    expect(pool.mountOf('a')).toMatchObject({ mount: 'bike', loaded: false, weight: 0 });
    expect(pool.meshOf('a')!.parent!.position.y).toBe(0);
    expect(asked).toEqual([BIKE.model]);
    expect(warn.mock.calls.filter((c) => String(c[0]).includes('bicycle'))).toHaveLength(1);
    pool.dispose();
  });

  it('BIKE / SURF heightM are the built model heights (frames.npc.json, cm)', () => {
    const frames = JSON.parse(readFileSync(new URL('../../../tools/creature-models/frames.npc.json', import.meta.url), 'utf8')) as Record<string, { height: number }>;
    expect(BIKE.heightM * 100).toBeCloseTo(frames[BIKE.model]!.height, 2);
    expect(SURF.heightM * 100).toBeCloseTo(frames[SURF.model]!.height, 2);
  });
});

describe('CharacterPool: the surf pose (mounts.ts SURF)', () => {
  it('on open water the actor stands side-on on a floating board, held off walking; on land the board goes; a bike gives way to it', async () => {
    const asked: string[] = [];
    const pool = new CharacterPool({ harvestLevel: uniform(0), camera: camera(), viewport: () => ({ w: 1280, h: 720 }), source: source(), mounts: bikeSource(asked) });
    await pool.ready;
    let sea = true;
    pool.setGround(() => 0.5, (x) => sea && x < 50);
    pool.spawn('a', { look: 'casual_male', name: 'A', guildTag: '', isLocal: false });
    await flush();
    pool.setMount('a', 'bike');
    walk(pool, 'a', 0, 2);
    await flush();
    walk(pool, 'a', 2, 60);
    expect(asked).toEqual(expect.arrayContaining([SURF.model, BIKE.model]));
    expect(pool.onWater('a')).toBe(true);
    const r = (pool as unknown as { rigs: { id: string | null; surfW: number; mountW: number; walkW: number; board: { root: { visible: boolean; position: Vector3; parent: unknown } } | null }[] }).rigs.find((x) => x.id === 'a')!;
    expect(r.surfW).toBeGreaterThan(0.95);
    expect(r.mountW).toBeLessThan(0.05);                         // no bike on the water
    expect(r.walkW).toBeLessThan(0.05);                          // the board carries the surfer: no walk cycle
    const board = r.board!;
    expect(board.root.visible).toBe(true);
    // the board floats round the water level; the body stands on its deck, knees bent, turned side-on
    expect(Math.abs(board.root.position.y - (0.5 - SURF.sinkM))).toBeLessThanOrEqual(SURF.bobM + 1e-6);
    const body = pool.meshOf('a')!.parent!;
    expect(body.position.y - board.root.position.y).toBeCloseTo(SURF.deckM - SURF.crouchM, 1);
    const fwd = new Vector3(0, 0, 1).applyQuaternion(body.quaternion);
    const heading = new Vector3(Math.sin(Math.PI / 2), 0, Math.cos(Math.PI / 2));
    expect(Math.abs(fwd.dot(heading))).toBeLessThan(0.15);       // facing across the board, not along it
    // ashore: the board blends away and is freed; the bike comes back
    sea = false;
    walk(pool, 'a', 2, 80);
    expect(r.board).toBeNull();
    expect(board.root.parent).toBeNull();
    expect(r.mountW).toBeGreaterThan(0.95);
    pool.dispose();
  });
});
