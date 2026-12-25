/** The night line of Stormrook (worldfx/nightLine.ts): what hangs, where it hangs from, and the lamps coming on in the order the current goes. */
import { describe, expect, it } from 'vitest';
import { PerspectiveCamera, Vector3 } from 'three/webgpu';
import type { Mesh } from 'three/webgpu';
import { ThrownOrbs } from '../src/worldfx/thrownOrb.js';
import { WindBells } from '../src/worldfx/windBells.js';
import { NIGHT_LINE, NightLineFx } from '../src/worldfx/nightLine.js';

const POSTS = [{ id: 'a', x: 10, z: 0, y: 0, coil: false, lamp: true }, { id: 'b', x: 20, z: 0, y: 1, coil: false, lamp: false }, { id: 'c', x: 30, z: 0, y: 0, coil: true, lamp: false }, { id: 'd', x: 40, z: 0, y: 0, coil: false, lamp: true }] as const;
const make = (): NightLineFx => { const o = new ThrownOrbs(); const f = new NightLineFx(o.material, new WindBells(o.material).air); f.set(POSTS, { x: 0, z: 0, y: 0 }); return f; };
const cam = new PerspectiveCamera(); cam.position.set(20, 10, 30);
const run = (f: NightLineFx, s: number, day: number): void => { for (let t = 0; t < s; t += 0.05) f.update(0.05, cam, day); };

describe('the night line', () => {
  it('hangs from the drum over post after post, and sags', () => {
    const f = make(); f.line(['a', 'b', 'c']);
    expect(f.counts()).toMatchObject({ own: 3, lamps: 0 });
    const g = (f.root.getObjectByName('ewa:nightline:own') as Mesh).geometry; const p = g.getAttribute('position');
    expect(g.drawRange.count).toBe(3 * NIGHT_LINE.pieces * 24);
    let low = Infinity; for (let i = NIGHT_LINE.pieces * 24; i < 2 * NIGHT_LINE.pieces * 24; i++) low = Math.min(low, p.getY(i));
    expect(low).toBeLessThan(NIGHT_LINE.wireM + 0.1);
    expect(f.knotAt('b', new Vector3())!.y).toBeCloseTo(1 + NIGHT_LINE.wireM + 0.1);
    f.line([]); expect(f.counts().own).toBe(0);
    f.dispose();
  });

  it('has one wire in the hand, and lets go of it', () => {
    const f = make();
    f.carry(null, new Vector3(3, 1, 0)); expect(f.counts().hand).toBe(1);
    f.carry('a', null); expect(f.counts().hand).toBe(0);
    f.others([['a'], ['a', 'b'], ['nobody']]); expect(f.counts().others).toBe(3);
    f.dispose();
  });

  it('lights the lamps one after the other, and only when it is dark', () => {
    const f = make(); f.line(['a', 'b', 'c', 'd']); f.light(true, true);
    run(f, NIGHT_LINE.stepS + NIGHT_LINE.warmS + 0.1, 0); expect(f.counts().lamps).toBe(1);
    run(f, 4 * NIGHT_LINE.stepS + NIGHT_LINE.warmS, 0); expect(f.counts().lamps).toBe(2);
    const pane = f.root.children.find((c) => (c as Mesh).isMesh && c.position.x > 9 && c.position.x < 12)!;
    expect(pane.visible).toBe(true);
    run(f, 0.2, 1); expect(pane.visible).toBe(false);
    f.light(false); expect(f.counts().lamps).toBe(0);
    f.light(true); expect(f.counts().lamps).toBe(2);
    f.set([], null); expect(f.root.visible).toBe(false);
    f.dispose();
  });
});
