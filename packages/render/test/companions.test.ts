/**
 * A hand on its head (sprites/creatureTender.ts, `CharacterPool.setReach`, IMPLEMENTATION-NOTES "Companions"), node, no GPU: the shipped bodies and a
 * shipped person, standing as the game stands them. The creature looks its trainer in the face, the hand lies on it and not in it or beside it, nobody
 * stands in anybody, and when it is over every bone is back where its clip has it.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { PerspectiveCamera, Quaternion, Scene, Vector3 } from 'three/webgpu';
import type { Object3D, SkinnedMesh } from 'three/webgpu';
import { uniform } from 'three/tsl';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { SPECIES } from '@ewa/content';
import { BillboardPool, type CreatureBillboard } from '../src/sprites/billboard.js';
import { bodyShape, lengthFit, type CreatureModelSource } from '../src/sprites/creatureModels.js';
import { evenSkeleton, splitClips } from '../src/sprites/creatureRig.js';
import { CharacterPool } from '../src/stage/actors.js';
import { bodiesOf, parseCharacterSet, type CharacterSource } from '../src/stage/looks.js';
import type { SpriteDescriptor } from '../src/contracts.js';

const file = (p: string): Buffer => readFileSync(new URL(`../../client/public/${p}`, import.meta.url));
const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);
const load = async (p: string) => { const b = file(p); return loader.parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer, ''); };
const skinned = (root: Object3D): SkinnedMesh => { let m: SkinnedMesh | null = null; root.traverse((n) => { if (m === null && (n as SkinnedMesh).isSkinnedMesh === true) m = n as SkinnedMesh; }); return m!; };
const desc = (id: string, heightM: number): SpriteDescriptor => {
  const f = { atlas: 'a-001', rect: [0, 0, 1, 1] as const, px: [0, 0, 1024, 1024] as const, footV: 0.08, aspect: 1 };
  return { id: `f:${id}`, front: f, back: f, heightM, types: ['Normal'], isAlpha: false, model: id };
};
const settle = async (): Promise<void> => { for (let i = 0; i < 6; i++) await new Promise((r) => setTimeout(r, 0)); };

const bodies = new Set(readdirSync(new URL('../../client/public/creature-models/', import.meta.url)).map((f) => f.replace('.rig.glb', '')));
/** Every one of them when asked for (EWA_ALL=1, a minute); else one in nine and those that were hard. */
const HARD = ['glimfin', 'dreambud', 'glowtent', 'wickling', 'rimetusk', 'mossling', 'seedrift'];
const ALL = SPECIES.filter((s) => bodies.has(s.id));
const SOME = process.env['EWA_ALL'] === '1' ? ALL : ALL.filter((s, i) => i % 9 === 0 || HARD.includes(s.id));

describe('a hand on its head', () => {
  let actors: CharacterPool; let sprites: BillboardPool; const scene = new Scene(); let tall = 0;
  beforeAll(async () => {
    const set = parseCharacterSet(JSON.parse(file('people/people.json').toString()))!;
    const source: CharacterSource = {
      set: async () => set, acting: async () => null, dispose: () => undefined,
      shape: async (id) => { const g = await load(`people/${set.models[id]!.url}`); return { id, scene: g.scene, bodies: bodiesOf(g.scene), clips: splitClips(g.animations) }; },
    };
    const models: CreatureModelSource = {
      dispose: () => undefined,
      model: async (id) => {
        const g = await load(`creature-models/${id}.rig.glb`);
        g.scene.updateMatrixWorld(true);
        const m = skinned(g.scene);
        evenSkeleton(m);
        return { geometry: m.geometry, matrix: m.matrixWorld.clone(), fit: lengthFit(m.geometry), shape: bodyShape(m.geometry), rig: { scene: g.scene, clips: splitClips(g.animations) } };
      },
    };
    const cam = new PerspectiveCamera(44, 1.6, 0.5, 200);
    cam.position.set(4, 1, 0); cam.updateMatrixWorld(true);
    sprites = new BillboardPool({ decoder: { decode: async (_u, c) => ({ width: c ? c[2] : 2048, height: c ? c[3] : 2048, close: () => undefined }) }, camera: cam, models });
    sprites.setModels(true);
    actors = new CharacterPool({ harvestLevel: uniform(0), camera: cam, source });
    actors.setGround(() => 0);
    scene.add(actors.root);
    actors.spawn('me', { look: 'ranger_m', name: '', guildTag: '', isLocal: true });
    await actors.ready;
    for (let i = 0; i < 400 && !actors.hasModel('me'); i++) { actors.update(16); await new Promise((r) => setTimeout(r, 5)); }
    tall = actors.heightOf('me')!;
  }, 60_000);

  const frame = (bb: CreatureBillboard, n: number, each?: () => void): void => { for (let i = 0; i < n; i++) { each?.(); sprites.update(1 / 60 * 1000); actors.update(1000 / 60); void bb; } };

  it('lies on the body, within the arm, and the creature looks at the face over it', async () => {
    const bad: string[] = []; const say: string[] = []; let far = 0;
    for (const sp of SOME) {
      const bb = sprites.acquire(desc(sp.id, sp.heightM));
      scene.add(bb.object);
      for (let i = 0; i < 200 && !bb.hasBody; i++) await settle();
      bb.rigPlayer!.setRestless(false);
      const z = 0.34 + Math.max(0.2, bb.frontM(1.5));
      actors.setTransform('me', 0, 0, 0, false, false);
      bb.setPosition(0, 0, z); bb.setHeading(Math.PI);
      const eye = new Vector3(); const hand = new Vector3(); const at = new Vector3();
      const t = bb.tender()!;
      frame(bb, 90, () => {
        eye.set(0, tall * 0.8 * (1 - 0.3 * actors.reachLowOf('me')), 0);
        t.look.copy(eye); t.lookW = 1;
        scene.updateMatrixWorld(true);
        if (bb.touch(0, 0, tall * 0.86, 0.62, at)) actors.setReach('me', at);
      });
      scene.updateMatrixWorld(true);
      actors.wristOf('me', false, hand);
      // its nose
      const root = bb.rigPlayer!.root; const head = root.getObjectByName('head');
      let off = 0;
      if (head !== undefined) {
        const rest = REST.get(sp.id) ?? (await restOf(sp.id)); REST.set(sp.id, rest);
        const nose = new Vector3(0, 0, 1).applyQuaternion(head.getWorldQuaternion(new Quaternion()).multiply(rest));
        const want = eye.clone().sub(head.getWorldPosition(new Vector3())).normalize();
        off = nose.angleTo(want);
      }
      const gap = hand.distanceTo(at); const away = Math.hypot(at.x, at.z);
      const line = `${sp.id} h${sp.heightM} z${z.toFixed(2)} at(${at.y.toFixed(2)},${at.z.toFixed(2)}) hand ${gap.toFixed(2)} nose ${off.toFixed(2)} low ${actors.reachLowOf('me').toFixed(2)}`;
      say.push(line);
      // the wrist lies 7 cm over the point; the shaggiest chest (Shagtusk's) is an arm too far by a hand
      if (gap > 0.4 || off > 0.55 || away < 0.12) bad.push(line);
      if (gap > 0.24) far++;
      actors.setReach('me', null);
      bb.object.removeFromParent(); bb.dispose();
    }
    if (process.env['EWA_ALL'] === '1') console.log(say.join('\n'));
    expect(bad).toEqual([]);
    expect(far / SOME.length).toBeLessThan(0.08);
  }, 240_000);

  it('gives every bone back', async () => {
    const bb = sprites.acquire(desc('mossling', 0.5)); scene.add(bb.object);
    for (let i = 0; i < 200 && !bb.hasBody; i++) await settle();
    const p = bb.rigPlayer!; p.setRestless(false); bb.setPosition(0, 0, 1);
    const t = bb.tender()!;
    t.look.set(3, 1, 1); t.lookW = 1; t.shut = 1; t.ears = 1; t.wag = 1; t.tilt = 0.3;
    for (let i = 0; i < 200; i++) sprites.update(16);
    t.lookW = t.shut = t.ears = t.wag = t.tilt = 0;
    sprites.update(16);
    const other = sprites.acquire({ ...desc('mossling', 0.5), id: 'f:mossling' }); scene.add(other.object);
    for (let i = 0; i < 200 && !other.hasBody; i++) await settle();
    const q = other.rigPlayer!; q.setRestless(false); other.setPosition(0, 0, 1);
    for (let i = 0; i < 201; i++) other.update(16);
    p.root.traverse((n) => {
      const m = q.root.getObjectByName(n.name);
      if (m === undefined || n.name === '') return;
      expect(n.quaternion.angleTo(m.quaternion), n.name).toBeLessThan(0.02);
      expect(n.scale.distanceTo(m.scale), n.name).toBeLessThan(0.02);
    });
  });
});

const REST = new Map<string, Quaternion>();
async function restOf(id: string): Promise<Quaternion> {
  const g = await load(`creature-models/${id}.rig.glb`);
  g.scene.updateMatrixWorld(true);
  return g.scene.getObjectByName('head')!.getWorldQuaternion(new Quaternion()).invert();
}
