/**
 * The rider on a creature's back (sprites/creatureSeat.ts, IMPLEMENTATION-NOTES "The rider on its back"), node, no GPU: every
 * species a trainer can ride, with the shipped bodies and a shipped person, through the follower and character pools as the
 * game drives them. Their hips rest on the body, standing and in flight, whatever its clip does.
 */
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { PerspectiveCamera, Scene, Vector3 } from 'three/webgpu';
import type { Object3D, SkinnedMesh } from 'three/webgpu';
import { uniform } from 'three/tsl';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { FLYABLE_SPECIES, RIDEABLE_SPECIES, SPECIES } from '@ewa/content';
import { BillboardPool, CARD_SEAT } from '../src/sprites/billboard.js';
import { bodyShape, lengthFit, type CreatureModelSource } from '../src/sprites/creatureModels.js';
import { evenSkeleton, splitClips } from '../src/sprites/creatureRig.js';
import { SEAT_AT } from '../src/sprites/creatureSeat.js';
import { CharacterPool, RIDE_HIP_ABOVE_M, RIDE_SEAT_MAX_M } from '../src/stage/actors.js';
import { FollowerPool } from '../src/stage/followers.js';
import { bodiesOf, parseCharacterSet, type CharacterSource } from '../src/stage/looks.js';
import type { SpriteDescriptor } from '../src/contracts.js';

const file = (p: string): Buffer => readFileSync(new URL(`../../client/public/${p}`, import.meta.url));
const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);
const load = async (p: string) => { const b = file(p); return loader.parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer, ''); };
const skinned = (root: Object3D): SkinnedMesh => { let m: SkinnedMesh | null = null; root.traverse((n) => { if (m === null && (n as SkinnedMesh).isSkinnedMesh === true) m = n as SkinnedMesh; }); return m!; };

const RIDDEN = [...new Set([...RIDEABLE_SPECIES, ...FLYABLE_SPECIES])];
const heightOf = (id: string): number => SPECIES.find((s) => s.id === id)!.heightM;
const desc = (id: string, model = true): SpriteDescriptor => {
  const f = { atlas: 'a-001', rect: [0, 0, 1, 1] as const, px: [0, 0, 1024, 1024] as const, footV: 0.08, aspect: 1 };
  return { id: `f:${id}`, front: f, back: f, heightM: heightOf(id), types: ['Normal'], isAlpha: false, ...(model ? { model: id } : {}) };
};

describe('the rider on its back', () => {
  let actors: CharacterPool; let sprites: BillboardPool; let pool: FollowerPool;
  const scene = new Scene();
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
    cam.position.set(0, 5, 20); cam.updateMatrixWorld(true);
    sprites = new BillboardPool({ decoder: { decode: async (_u, c) => ({ width: c ? c[2] : 2048, height: c ? c[3] : 2048, close: () => undefined }) }, camera: cam, models });
    sprites.setModels(true);
    actors = new CharacterPool({ harvestLevel: uniform(0), camera: cam, source });
    actors.setGround(() => 0);
    await actors.ready;
    pool = new FollowerPool(sprites, actors, cam);
    scene.add(actors.root, pool.root);
    actors.spawn('me', { look: 'casual_male', name: '', guildTag: '', isLocal: true });
    for (let k = 0; k < 400 && actors.meshOf('me') === null; k++) await new Promise((r) => { setTimeout(r, 10); });
  });

  /** Rides `id` for a second and a half (a step forward first, so it faces +z), `lift` over the ground. */
  async function ride(id: string, lift: number): Promise<void> {
    pool.set('me', desc(id));
    await expect.poll(() => pool.billboardOf('me')!.hasBody).toBe(true);
    actors.setMount('me', 'ride'); pool.setRidden('me', true);
    actors.setLift('me', lift); pool.setCarryLift('me', lift);
    for (let k = 0; k < 90; k++) {
      actors.setTransform('me', 0, Math.min(1, k / 20), 0, false, false);
      actors.setSeat('me', pool.seatOf('me')!, pool.seatWideOf('me'));
      sprites.update(16.7); actors.update(16.7); pool.update(16.7);
      scene.updateMatrixWorld(true);
    }
  }
  /** The rider's seat (between the hip joints, less what a hip sits above it) and the nearest the creature's skin comes to it (m). */
  function gap(): number {
    const bones = actors.meshOf('me')!.skeleton.bones;
    const at = (n: string): Vector3 => bones.find((b) => b.name === n)!.getWorldPosition(new Vector3());
    const seat = at('upperlegl').add(at('upperlegr')).multiplyScalar(0.5);
    seat.y -= RIDE_HIP_ABOVE_M;
    const m = skinned(pool.billboardOf('me')!.object);
    const v = new Vector3(); let near = Infinity;
    for (let i = 0; i < m.geometry.getAttribute('position').count; i++) near = Math.min(near, m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld).distanceTo(seat));
    return near;
  }

  it.each(RIDDEN)('%s: the hips on its body, on the ground and in the air', async (id) => {
    await ride(id, 0);
    expect(gap()).toBeLessThan(0.12);
    const h = heightOf(id);
    const seat = pool.seatOf('me')!;
    expect(seat).toBeGreaterThan(0.28 * h);                       // on its back, not at its feet
    expect(seat).toBeLessThan(Math.min(RIDE_SEAT_MAX_M, 1.02 * h));
    // the creature stands so that the seat is under the rider, not half a body away
    const bb = pool.billboardOf('me')!;
    expect(Math.abs(bb.object.position.z + bb.seat(new Vector3()).z - 1)).toBeLessThan(0.12);
    expect(Math.abs(bb.object.position.z - 1)).toBeLessThan(0.45);
    if (FLYABLE_SPECIES.includes(id)) {
      await ride(id, 3);
      expect(pool.billboardOf('me')!.rigPlayer!.playing).toBe('fly');
      expect(gap()).toBeLessThan(0.12);
    }
    pool.setCarryLift('me', 0);
    pool.set('me', null);
  });

  it('on a back as broad as a shell the legs lie on it; elsewhere they hang down its flanks', async () => {
    const shin = (): number => {
      const y = (n: string): number => actors.meshOf('me')!.skeleton.bones.find((b) => b.name === n)!.getWorldPosition(new Vector3()).y;
      return y('lowerlegl') - y('footl');
    };
    await ride('petraptor', 0);
    const hanging = shin();
    expect(pool.seatWideOf('me')).toBeLessThan(0.2);
    pool.set('me', null);
    for (const id of ['verdatide', 'mesadrake']) {
      await ride(id, 0);
      expect(pool.seatWideOf('me')).toBeGreaterThan(0.7);
      expect(shin()).toBeLessThan(hanging * 0.4);
      pool.set('me', null);
    }
  });

  it('names only species that can be ridden', () => {
    for (const id of Object.keys(SEAT_AT)) expect(RIDDEN).toContain(id);
  });

  it('2D cards: the seat is a share of the card, over the middle of it', () => {
    pool.set('me', desc('blizzraak', false));
    const bb = pool.billboardOf('me')!;
    expect(bb.hasBody).toBe(false);
    expect(bb.seat(new Vector3()).toArray()).toEqual([0, bb.heightM * CARD_SEAT, 0]);
    expect(pool.seatWideOf('me')).toBe(0);
    pool.set('me', null);
  });
});
