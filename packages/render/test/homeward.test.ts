/** The walk home (worldfx/homeward.ts): what stands at a door, and lanterns that burn, go out and come back. */
import { describe, expect, it } from 'vitest';
import { Box3, PerspectiveCamera } from 'three/webgpu';
import type { Mesh } from 'three/webgpu';
import { ThrownOrbs } from '../src/worldfx/thrownOrb.js';
import { WindBells } from '../src/worldfx/windBells.js';
import { HOMEWARD_LOOK, HomewardFx } from '../src/worldfx/homeward.js';

const SIGNS = ['bell', 'step', 'broom', 'boots', 'rosemary', 'bowl', 'chime'] as const;
const fx = (): HomewardFx => { const o = new ThrownOrbs(); return new HomewardFx(o.material, new WindBells(o.material).air); };
const cam = new PerspectiveCamera(); cam.position.set(0, 6, 12);
const run = (f: HomewardFx, s: number): void => { for (let t = 0; t < s; t += 0.05) f.update(0.05, cam, 0); };
const verts = (f: HomewardFx): number => (f.root.getObjectByName('ewa:homeward:posts') as Mesh).geometry.getAttribute('position').count;

describe('the walk home', () => {
  it('has a thing of its own at the door for every sign, on either side of the post', () => {
    const f = fx(); f.set([{ id: 'a', x: 0, y: 0, z: 0, yaw: 0, signs: [] }], { x: 9, y: 0, z: 0 }); const bare = verts(f); const seen = new Set<number>();
    for (const s of SIGNS) { f.set([{ id: 'a', x: 0, y: 0, z: 0, yaw: 0, signs: [s] }], { x: 9, y: 0, z: 0 }); expect(verts(f), s).toBeGreaterThan(bare); seen.add(verts(f)); }
    expect(seen.size).toBeGreaterThan(4);
    // turned with its door, and no higher than a hand can reach over
    f.set([{ id: 'a', x: 4, y: 1, z: 2, yaw: Math.PI / 2, signs: ['bell', 'step', 'chime'] }], { x: 4, y: 1, z: 2 });
    const b = new Box3().setFromObject(f.root.getObjectByName('ewa:homeward:posts')!); expect(b.max.y).toBeLessThan(3.4); expect(b.min.y).toBeGreaterThan(0.9); expect(b.max.x).toBeGreaterThan(4.3);
    f.dispose();
  });

  it('carries a lantern at the height of a hand, whose candle goes and comes back', () => {
    const f = fx(); f.set([{ id: 'thatch', x: 0, y: 0, z: 0, yaw: 0, signs: ['step'] }], { x: 9, y: 0, z: 0 });
    f.own({ x: 1, y: 0.5, z: 0, lit: true }); f.hook(true); run(f, 0.2); expect(f.counts()).toEqual({ lanterns: 2, lit: 2 });
    f.own({ x: 1.2, y: 0.5, z: 0, lit: false }); run(f, HOMEWARD_LOOK.warmS + 0.1); expect(f.counts()).toEqual({ lanterns: 2, lit: 1 });
    f.own({ x: 1.2, y: 0.5, z: 0, lit: true }); run(f, HOMEWARD_LOOK.warmS + 0.1); expect(f.counts().lit).toBe(2);
    const m = f.root.children.find((o) => (o as Mesh).isMesh && o.visible && Math.abs(o.position.x - 1.2) < 0.01)!; expect(m.position.y).toBeGreaterThan(1.2); expect(m.position.y).toBeLessThan(1.6);
    f.own(null); f.hook(null); f.hung(['thatch', 'nowhere']); run(f, 0.1); expect(f.counts().lanterns).toBe(1);
    f.other(0, { x: 5, y: 0, z: 5, lit: true }); f.other(99, { x: 5, y: 0, z: 5, lit: true }); run(f, 0.1); expect(f.counts().lanterns).toBe(2);
    f.set([], null); expect(f.root.visible).toBe(false); expect(f.counts().lanterns).toBe(0);
    f.dispose();
  });

  it('does not lay its glow over everybody when it hangs right before the lens', () => {
    const f = fx(); f.set([], { x: 0, y: 0, z: 0 }); const eye = new PerspectiveCamera();
    const card = (d: number): number => { f.own({ x: 0, y: 0, z: 0, lit: true }); eye.position.set(0, HOMEWARD_LOOK.handM, d); f.update(0.05, eye, 0); return (f.root.getObjectByName('ewa:homeward:glow') as Mesh).geometry.getAttribute('aTint').getW(0); };
    expect(card(1)).toBeLessThan(card(6) * 0.3); expect(card(1)).toBeGreaterThan(0); expect(card(3)).toBeCloseTo(card(6), 5);
    f.dispose();
  });
});
