/**
 * The player's own Ewamon in the world (scene/CompanionViews.ts) with render's real follower, sprite and character pools and no GPU: who `E` is offered
 * for, that a hand comes and goes, that a step ends it, and that a camp gives the follower back.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { Group, PerspectiveCamera, Vector3 } from 'three/webgpu';
import { uniform } from 'three/tsl';
import type { CreatureInstance } from '@ewa/core';
import { UTOPIA_CAMPS, zone } from '@ewa/content';
import { BillboardPool, CharacterPool, DioramaRig, FollowerPool } from '@ewa/render';
import type { SpriteDescriptor } from '@ewa/render';
import { CompanionViews, IDLE } from '../src/scene/CompanionViews';
import type { CompanionFrame } from '../src/scene/CompanionViews';
import { InteractionTargets } from '../src/scene/interaction';
import { habitsOf } from '../src/companion/habits';

const desc = (id: string): SpriteDescriptor => {
  const f = { atlas: 'a-001', rect: [0, 0, 1, 1] as const, px: [0, 0, 1024, 1024] as const, footV: 0.08, aspect: 1 };
  return { id, front: f, back: f, heightM: 0.8, types: ['Grass'], isAlpha: false };
};
const creature = (n: number, speciesId: string): CreatureInstance => ({ id: `00000000-0000-4000-8000-00000000000${n}`, speciesId, nickname: null, level: 10, hp: 20, heldItem: null, isAlpha: false, ribbons: [], status: [] }) as unknown as CreatureInstance;

let done: (() => void) | null = null;
afterEach(() => { done?.(); done = null; });

function world(party: CreatureInstance[], stage = 3) {
  const cam = new PerspectiveCamera(44, 1.6, 0.5, 200); cam.position.set(0, 5, 12); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(true);
  const sprites = new BillboardPool({ decoder: { decode: async (_u, c) => ({ width: c ? c[2] : 2048, height: c ? c[3] : 2048, close: () => undefined }) }, camera: cam });
  const actors = new CharacterPool({ harvestLevel: uniform(0), camera: cam, source: null });
  actors.setGround(() => 0);
  actors.spawn('me', { look: 'ranger_m', name: '', guildTag: '', isLocal: true });
  const followers = new FollowerPool(sprites, actors, cam);
  followers.set('me', desc('f:me'));
  const rig = new DioramaRig(cam, { effects: () => ({ shake: true }) as never, feet: (id, o) => actors.feetOf(id, o) });
  const heard: string[] = []; const sent: string[] = []; const shown: string[] = [];
  const targets = new InteractionTargets(() => undefined);
  const parent = new Group();
  const v = new CompanionViews({
    parent, targets, followers, actors, rig,
    acquire: (d) => sprites.acquire(d), descriptor: (_s, key) => desc(key), leaseSprites: () => ({ release: () => undefined }), models: () => false,
    selfId: () => 'me', party: () => party, stage: () => stage, interactKey: () => 'E', height: () => 0, passable: () => true, water: () => false, person: () => null,
    sound: (s) => heard.push(s), dust: () => undefined, flame: () => undefined, dark: () => 1, still: () => false, camped: (t) => sent.push(t), petted: (id) => shown.push(id), onCamp: () => undefined, onPet: () => undefined,
  });
  v.onZone(zone('mire_route'));
  const f: CompanionFrame = { x: 0, z: 0, angle: 0, moving: false, free: true, out: true, hour: 14 };
  const run = (s: number, dx = 0, dz = 0): void => {
    for (let t = 0; t < s; t += 1 / 60) {
      f.x += dx / 60; f.z += dz / 60; f.moving = dx !== 0 || dz !== 0;
      if (f.moving) f.angle = Math.atan2(dx, dz);
      actors.setTransform('me', f.x, f.z, v.facing ?? f.angle, f.moving, false);
      followers.setShown('me', f.out && !v.camping);
      actors.update(1000 / 60); followers.update(1000 / 60); sprites.update(1000 / 60);
      v.frame(1000 / 60, f); targets.step(f.x, f.z, !f.free); rig.update(1000 / 60);
    }
  };
  done = () => { v.dispose(); followers.dispose(); actors.dispose(); };
  const place = (): Vector3 => followers.positionOf('me', new Vector3())!;
  return { v, f, run, targets, rig, followers, heard, sent, shown, place, parent };
}

describe('a hand on the one that walks along', () => {
  it('is offered when the player stands and faces it, takes a few seconds, and gives everything back', () => {
    const w = world([creature(1, 'mossling')]);
    w.run(2, 0, 3);
    expect(w.targets.current).toBeNull();                 // it is behind them
    // this one dawdles: they turn round and walk up to it, and it waits for them
    const p = w.place(); const l = Math.hypot(p.x - w.f.x, p.z - w.f.z);
    w.run((l - 1.1) / 3, ((p.x - w.f.x) / l) * 3, ((p.z - w.f.z) / l) * 3);
    expect(w.place().distanceTo(p)).toBeLessThan(0.3);
    w.run(0.6);
    expect(w.targets.current?.prompt).toMatchObject({ verb: 'Pet', target: 'Mossling' });
    w.v.activate(w.targets.current!.id, w.f);
    w.run(1.6);
    expect(w.v.petting).toBe(true);
    expect(w.rig.cine.k).toBeGreaterThan(0.9);
    expect(w.targets.current).toBeNull();
    const at = w.place();
    expect(Math.hypot(at.x - w.f.x, at.z - w.f.z)).toBeGreaterThan(0.45);
    w.run(8);
    expect(w.v.petting).toBe(false);
    expect(w.heard).toEqual(['mossling']);
    expect(w.rig.cine.k).toBe(0);
    expect(w.v.facing).toBeNull();
    w.run(2, 0, 4);
    expect(Math.hypot(w.place().x - w.f.x, w.place().z - w.f.z)).toBeLessThan(3);
  });

  it('a step ends it at once, and the camera goes home', () => {
    const w = world([creature(1, 'mossling')]);
    w.run(2, 0, 3); const p = w.place(); w.f.angle = Math.atan2(p.x - w.f.x, p.z - w.f.z); w.run(0.6);
    w.v.activate('companion:lead', w.f); w.run(1.5);
    w.run(0.1, 0, 3);
    expect(w.v.petting).toBe(false);
    w.run(1, 0, 3);
    expect(w.rig.cine.k).toBe(0);
  });
});

describe('standing about', () => {
  it('it does what it likes after a while, and comes along when its trainer goes', () => {
    const c = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => creature(n, 'mossling')).find((x) => !['water', 'people'].includes(habitsOf(x.id, x.speciesId).idle))!;
    const w = world([c]);
    w.run(1, 0, 3); w.run(IDLE.afterS + 1.5);
    expect(w.v.debug()).toMatchObject({ idle: habitsOf(c.id, c.speciesId).idle });
    w.run(3, 0, 4);
    expect(w.v.debug()).toMatchObject({ idle: null });
    expect(Math.hypot(w.place().x - w.f.x, w.place().z - w.f.z)).toBeLessThan(4);
  });

  it('its own habit ends when somebody calls it to a place, and it stays there', () => {
    const w = world([creature(1, 'mossling')]);
    w.run(1, 0, 3); w.run(IDLE.afterS + 1.5);
    expect(w.v.debug()).not.toMatchObject({ idle: null });
    // the bellows of Cinderhold take it, and the panel over them ends the habit a frame later
    const at = { x: w.f.x + 1.5, z: w.f.z + 1, yaw: 0 }; w.followers.hold('me', at, 'bellows'); w.f.free = false;
    w.run(4);
    expect(w.v.debug()).toMatchObject({ idle: null }); expect(w.followers.isHeld('me')).toBe(true); expect(Math.hypot(w.place().x - at.x, w.place().z - at.z)).toBeLessThan(0.05);
  });

  it('one that has only just met its trainer does nothing of its own', () => {
    const w = world([creature(1, 'mossling')], 0);
    w.run(1, 0, 3); w.run(IDLE.afterS + 3);
    expect(w.v.debug()).toMatchObject({ idle: null });
  });
});

describe('a camp', () => {
  it('everybody comes out, one can be petted where it lies, and walking off brings the follower back from its place', () => {
    const w = world([creature(1, 'mossling'), creature(2, 'glimfin'), creature(3, 'pyrecap')]);
    w.run(1, 0, 3);
    const n = w.parent.children.length;
    expect(w.v.sit('camp:mire_route', w.f.x, w.f.z - 2)).toBe(true);
    expect(w.v.sit('camp:mire_route', 0, 0)).toBe(false);
    expect(w.sent).toEqual(['camp:mire_route']);
    w.run(20);
    const camp = (w.v.debug() as { camp: { x: number; z: number; r: number; state: string }[] }).camp;
    expect(camp).toHaveLength(3);
    expect(w.parent.children.length).toBe(n + 3);
    const c = camp[1]!; const a = Math.atan2(c.x - w.f.x, c.z - w.f.z); const d = Math.hypot(c.x - w.f.x, c.z - w.f.z) - c.r - 0.7;
    if (d > 0) w.run(d / 2, Math.sin(a) * 2, Math.cos(a) * 2);
    w.run(0.6);
    expect(w.targets.current?.id).toBe('companion:camp');
    w.v.activate('companion:camp', w.f); w.run(1); expect(w.v.petting).toBe(true);
    w.run(8); expect(w.v.petting).toBe(false);
    w.run(4, 0, 4);
    expect(w.v.camping).toBe(false);
    expect(w.parent.children.length).toBe(n);
    expect(w.place()).not.toBeNull();
  });

  it('a battle breaks it up; nobody standing means no camp; Ewa Utopia has fires of its own', () => {
    const w = world([creature(1, 'mossling')]);
    w.run(1, 0, 3); w.v.sit('camp:mire_route', 0, 0); w.run(3);
    w.f.out = w.f.free = false; w.run(0.1);
    expect(w.v.camping).toBe(false);
    const x = world([{ ...creature(1, 'mossling'), hp: 0 }]);
    expect(x.v.sit('camp:mire_route', 0, 0)).toBe(false);
    x.v.onZone(zone('ewa_utopia'));
    const c = UTOPIA_CAMPS[0]!;
    x.targets.step(c.x + 1, c.z, false);
    expect(x.targets.current?.prompt).toMatchObject({ verb: 'Sit down' });
  });
});
