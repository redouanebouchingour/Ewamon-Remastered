/** What the player sees of other trainers' Ewamon (scene/CompanyViews.ts): a team round their fire, a hand on a head, and a place to sit down. */
import { afterEach, describe, expect, it } from 'vitest';
import { Group, PerspectiveCamera } from 'three/webgpu';
import { uniform } from 'three/tsl';
import { campSeat, campWith } from '@ewa/content';
import { encodeCompany } from '@ewa/protocol';
import type { CampGuest } from '@ewa/protocol';
import { BillboardPool, CharacterPool, FollowerPool } from '@ewa/render';
import type { SpriteDescriptor } from '@ewa/render';
import { COMPANY, CompanyViews } from '../src/scene/CompanyViews';
import { InteractionTargets } from '../src/scene/interaction';

const desc = (id: string): SpriteDescriptor => {
  const f = { atlas: 'a-001', rect: [0, 0, 1, 1] as const, px: [0, 0, 1024, 1024] as const, footV: 0.08, aspect: 1 };
  return { id, front: f, back: f, heightM: 0.8, types: ['Grass'], isAlpha: false };
};
const guest = (n: number): CampGuest => [`00000000-0000-4000-8000-00000000000${n}`, ['mossling', 'rambull', 'geoboxer', 'bloomduck', 'ampmite', 'mufflo'][n % 6]!, 0, 2];
const company = (n: number, x = 0, z = 0): string => encodeCompany({ fire: campSeat('mire_route'), x, z, team: Array.from({ length: n }, (_v, i) => guest(i)) });

let done: (() => void) | null = null;
afterEach(() => { done?.(); done = null; });

function world(quality: 'low' | 'medium' | 'high' = 'high') {
  const cam = new PerspectiveCamera(44, 1.6, 0.5, 200); cam.position.set(0, 5, 12); cam.updateMatrixWorld(true);
  const sprites = new BillboardPool({ decoder: { decode: async (_u, c) => ({ width: c ? c[2] : 2048, height: c ? c[3] : 2048, close: () => undefined }) }, camera: cam });
  const actors = new CharacterPool({ harvestLevel: uniform(0), camera: cam, source: null });
  actors.setGround(() => 0);
  const followers = new FollowerPool(sprites, actors, cam);
  const people = new Map<string, { name: string; x: number; z: number; angle: number; moving: boolean }>();
  const add = (id: string, x: number, z: number): void => { people.set(id, { name: id, x, z, angle: 0, moving: false }); actors.spawn(id, { look: 'ranger_m', name: id, guildTag: '', isLocal: false }); followers.set(id, desc(`f:${id}`)); };
  const heard: string[] = []; const targets = new InteractionTargets(() => undefined); const parent = new Group(); const flames: number[] = [];
  const own = { at: null as { x: number; z: number; out: number } | null };
  const v = new CompanyViews({
    parent, targets, followers, actors, acquire: (d) => sprites.acquire(d), descriptor: (_s, key) => desc(key), leaseSprites: () => ({ release: () => undefined }), models: () => false,
    height: () => 0, passable: () => true, sound: (s) => heard.push(s), interactKey: () => 'E', quality: () => quality, trainer: (id) => people.get(id) ?? null, own: () => own.at, camera: () => cam.position, flame: () => flames.push(1),
  });
  const me = { x: 0, z: 9, free: true };
  const run = (s: number): void => {
    for (let t = 0; t < s; t += 1 / 60) {
      for (const [id, p] of people) { actors.setTransform(id, p.x, p.z, v.facing(id) ?? p.angle, p.moving, false); followers.setShown(id, !v.out(id)); }
      actors.update(1000 / 60); followers.update(1000 / 60); sprites.update(1000 / 60);
      v.frame(1000 / 60, me.x, me.z, 21, me.free); targets.step(me.x, me.z, false);
    }
  };
  done = () => { v.dispose(); followers.dispose(); actors.dispose(); };
  const teams = (): { id: string; out: number; sits: boolean }[] => (v.debug() as { teams: { id: string; out: number; sits: boolean }[] }).teams;
  return { v, add, people, run, me, own, targets, parent, heard, flames, teams, followers };
}

describe('a team round somebody else\'s fire', () => {
  it('comes out, its trainer sits down with it, the fire burns; it is put away when they get up', () => {
    const w = world();
    w.add('kira', 0, 3); w.v.set('kira', company(4)); w.run(5);
    expect(w.teams()).toEqual([{ id: 'kira', fire: campSeat('mire_route'), out: 4, sits: true }]);
    expect(w.parent.children).toHaveLength(4);
    expect(w.v.out('kira')).toBe(true);
    expect(w.v.facing('kira')).toBeCloseTo(Math.PI);
    expect(w.flames.length).toBeGreaterThan(10);
    w.v.set('kira', '');
    expect(w.parent.children).toHaveLength(0);
    expect(w.v.facing('kira')).toBeNull();
  });

  it('never more bodies than the machine is asked for, the nearest first, and nothing far away', () => {
    for (const q of ['low', 'medium', 'high'] as const) {
      const w = world(q);
      w.add('kira', 0, 3); w.v.set('kira', company(4)); w.add('ash', 15, 3); w.v.set('ash', company(6, 15)); w.add('far', 60, 0); w.v.set('far', company(6, 60)); w.run(1);
      expect(w.parent.children, q).toHaveLength(COMPANY.bodies[q]);
      expect(w.teams().map((t) => t.out), q).toEqual(q === 'low' ? [2, 0, 0] : q === 'medium' ? [4, 0, 0] : [4, 2, 0]);
      done?.(); done = null;
    }
  });

  it('at the player\'s own fire three of them lie down behind their trainer, outside the player\'s team', () => {
    const w = world();
    w.own.at = { x: 0, z: 0, out: 2.4 };
    w.add('kira', 3, 0); w.v.set('kira', company(6)); w.run(12);
    expect(w.parent.children).toHaveLength(COMPANY.beside);
    for (const b of w.parent.children) expect(Math.hypot(b.position.x, b.position.z)).toBeGreaterThan(2.4);
  });

  it('something this version cannot read is nobody sitting there', () => {
    const w = world();
    w.add('kira', 0, 3);
    for (const bad of ['{', '[]', '["camp:x",0,0,[["",1]]]']) { w.v.set('kira', bad); w.run(0.2); expect(w.teams()).toEqual([]); }
  });
});

describe('sitting down there', () => {
  it('is offered by the fire, says with whom, and leaves the trainer their own prompt', () => {
    const w = world();
    w.add('kira', 0, 3); w.v.set('kira', company(2)); w.run(0.5);
    expect(w.targets.current).toBeNull();
    w.me.z = -3; w.run(0.2);
    expect(w.targets.current?.prompt).toMatchObject({ verb: 'Sit down', target: 'with kira' });
    expect(w.v.joined(w.targets.current!.id)).toEqual({ target: campWith('kira'), fire: campSeat('mire_route'), x: 0, z: 0 });
    w.own.at = { x: 0, z: 0, out: 2 }; w.run(0.2);
    expect(w.targets.current).toBeNull();
  });
});

describe('a hand', () => {
  it('on the one that walks with them: it comes, the hand is out, it says something, and it is over by itself', () => {
    const w = world();
    w.add('kira', 0, 3); w.run(1);
    w.v.petted('kira', guest(0)[0], 'mossling', 3); w.run(2);
    expect((w.v.debug() as { hands: unknown[] }).hands).toEqual([{ id: 'kira', at: -1, phase: 'run' }]);
    expect(w.v.facing('kira')).not.toBeNull();
    w.run(6);
    expect((w.v.debug() as { hands: unknown[] }).hands).toEqual([]);
    expect(w.heard).toEqual(['mossling']);
    expect(w.v.facing('kira')).toBeNull();
  });

  it('on one of the team at the fire; a step ends it; one that is not out is left alone', () => {
    const w = world();
    w.add('kira', 0, 3); w.v.set('kira', company(3)); w.run(4);
    w.v.petted('kira', guest(5)[0], 'mufflo', 1); w.run(0.1);
    expect((w.v.debug() as { hands: unknown[] }).hands).toEqual([]);
    w.v.petted('kira', guest(1)[0], 'rambull', 1); w.run(0.5);
    expect((w.v.debug() as { hands: { at: number }[] }).hands.map((h) => h.at)).toEqual([1]);
    w.people.get('kira')!.moving = true; w.run(0.1);
    expect((w.v.debug() as { hands: unknown[] }).hands).toEqual([]);
  });

  it('nobody near: nothing happens', () => {
    const w = world();
    w.v.petted('ghost', guest(0)[0], 'mossling', 1); w.run(0.1);
    expect((w.v.debug() as { hands: unknown[] }).hands).toEqual([]);
  });
});
