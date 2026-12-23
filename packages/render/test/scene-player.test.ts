import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three/webgpu';
import { SCENE, ScenePlayer } from '../src/stage/scenePlayer.js';
import { lensAt } from '../src/stage/sceneStage.js';
import type { ScenePorts, StageAction, StagePart, StageTimeline } from '../src/stage/scenePlayer.js';

interface Seen { place: Record<string, { x: number; y: number; z: number; yaw: number; moving: boolean }>; show: Record<string, number>; clip: Record<string, [string | null, number]>; look: Record<string, number[] | null>; mood: Record<string, string>; talk: Record<string, number>; time: number | null; grey: unknown[] | null; grade: number[]; fx: string[]; shakes: number }

function stage(): { seen: Seen; ports: ScenePorts } {
  const seen: Seen = { place: {}, show: {}, clip: {}, look: {}, mood: {}, talk: {}, time: null, grey: null, grade: [], fx: [], shakes: 0 };
  const ports: ScenePorts = {
    camera: { pos: new Vector3(), look: new Vector3(), focus: new Vector3(), fov: 0, roll: 0, k: 0, free: false },
    cast: {
      place: (id, x, y, z, yaw, moving) => { seen.place[id] = { x, y, z, yaw, moving }; },
      show: (id, k) => { seen.show[id] = k; },
      clip: (id, n, s) => { seen.clip[id] = [n, s]; },
      turn: (id, part, axis, rad) => { seen.clip[`${id}.${part}.${axis}`] = [null, rad]; },
      look: (id, at) => { seen.look[id] = at === null ? null : at.toArray(); },
      mood: (id, m) => { seen.mood[id] = m; },
      talk: (id, o) => { seen.talk[id] = o; },
    },
    env: { time: (t) => { seen.time = t; }, weather: () => undefined, grey: (...a) => { seen.grey = a; }, grade: (e, v) => { seen.grade = [e, v]; } },
    ground: () => 2,
    fx: (k) => { seen.fx.push(k); },
    shake: () => { seen.shakes++; },
    voice: () => 0.5,
  };
  return { seen, ports };
}

type Act = StageAction & Record<string, unknown>;
const person = (id: string, at: [number, number, number], yaw = 0) => ({ id, kind: 'person' as const, heightM: 1.7, at, yaw, hidden: false });
const still = (p: [number, number, number]) => [{ start: 0, end: 0, from: p, to: p, run: false }];
const tl = (o: Partial<StageTimeline> & { actions?: { at: number; action: Act }[] }): StageTimeline => ({
  totalMs: 10_000, shots: [{ start: 0, end: 10_000, cam: { from: { pos: [0, 1.5, 4], look: [0, 1.5, 0] } } }], lines: [], actions: [], paths: {}, ...o,
});
const part = (o: Partial<StagePart>): StagePart => ({ timeline: tl({}), cast: [person('a', [0, 0, 0]), person('b', [0, 0, 3], Math.PI)], frame: { x: 100, z: 50, yaw: 0 }, time: null, weather: null, harvest: null, ...o });

describe('ScenePlayer', () => {
  it('the frame: forward is where the anchor faces, right is its right hand, up is from the ground', () => {
    const { ports } = stage();
    const p = new ScenePlayer(ports);
    p.load(part({}));
    expect(p.spot([0, 1, 5], 0, new Vector3()).toArray()).toEqual([100, 3, 55]);
    expect(p.spot([2, 0, 0], 0, new Vector3()).toArray()).toEqual([98, 2, 50]);
    p.load(part({ frame: { x: 0, z: 0, yaw: Math.PI / 2 } }));
    const f = p.spot([1, 0, 5], 0, new Vector3());
    expect(f.x).toBeCloseTo(5); expect(f.z).toBeCloseTo(1);
    expect(p.spot({ on: 'a', at: 'head', off: [0, 0.1, 0] }, 0, new Vector3()).y).toBeCloseTo(2 + 1.7 * SCENE.head + 0.1);
  });

  it('is a pure function of the clock: seeking back and forth gives the same picture', () => {
    const { seen, ports } = stage();
    const p = new ScenePlayer(ports);
    const walk = { start: 1000, end: 3000, from: [0, 0, 0] as const, to: [0, 0, 4] as const, run: false };
    p.load(part({ time: 0.5, timeline: tl({
      paths: { a: [...still([0, 0, 0]), walk], b: still([0, 0, 3]) },
      actions: [
        { at: 0, action: { a: 'env', time: 0.7, ms: 4000 } },
        { at: 500, action: { a: 'clip', who: 'b', clip: 'point' } },
        { at: 2000, action: { a: 'show', who: 'b', on: false, ms: 1000 } },
        { at: 3000, action: { a: 'face', who: 'a', toward: [5, 0, 4], ms: 400 } },
      ],
      shots: [{ start: 0, end: 10_000, cam: { from: { pos: [0, 1, 6], look: { on: 'a', at: 'head' } }, via: [{ pos: [3, 2, 4], look: [0, 1, 0] }], to: { pos: [0, 1, -6], look: [0, 1, 0], fov: 40 } } }],
    }) }));
    const snap = (t: number): string => { p.update(t); return JSON.stringify([seen.place, seen.show, seen.clip, seen.look, seen.time, ports.camera.pos.toArray(), ports.camera.look.toArray(), ports.camera.fov]); };
    const first = [500, 2500, 3200, 9000].map(snap);
    expect([9000, 3200, 2500, 500].map(snap).reverse()).toEqual(first);
    p.update(2000);
    expect(seen.place.a).toMatchObject({ x: 100, y: 2, z: 52, moving: true });
    p.update(2500);
    expect(seen.show.b).toBeCloseTo(0.5);
    expect(seen.clip.b).toEqual(['point', 2]);
    p.update(9000);
    expect(seen.place.a!.yaw).toBeCloseTo(-Math.PI / 2);        // its right is -x
  });

  it('the speaker talks and gestures, whoever is near looks at them, a voice over moves no mouth', () => {
    const { seen, ports } = stage();
    const p = new ScenePlayer(ports);
    p.load(part({ timeline: tl({ lines: [
      { start: 100, end: 1100, who: 'a', mood: 'worried', over: false },
      { start: 2000, end: 3000, who: 'a', mood: null, over: true },
    ] }) }));
    p.update(600);
    expect(seen.talk).toEqual({ a: 0.5, b: 0 });
    expect(seen.clip.a![0]).toBe('talk_a');
    expect(seen.mood).toEqual({ a: 'worried', b: 'neutral' });
    expect(seen.look.b![1]).toBeCloseTo(2 + 1.7 * SCENE.head);
    p.update(2500);
    expect(seen.talk).toEqual({ a: 0, b: 0 });
    expect(seen.look.b).toBeNull();
  });

  it('one-shots fire once as the clock passes, never on a seek; the rest goes to the client with the seek told', () => {
    const { seen, ports } = stage();
    const p = new ScenePlayer(ports);
    const cues: [string, boolean][] = [];
    p.onCue = (a, skipped) => cues.push([a.a, skipped]);
    p.load(part({ timeline: tl({ actions: [
      { at: 0, action: { a: 'sfx', id: 'x' } },
      { at: 100, action: { a: 'fx', fx: 'burst', at: [0, 0, 0] } },
      { at: 5000, action: { a: 'fx', fx: 'dust', at: [0, 0, 0] } },
      { at: 5000, action: { a: 'shake', amount: 0.1, ms: 200 } },
      { at: 5000, action: { a: 'release' } },
    ] }) }));
    for (const t of [0, 50, 100, 150, 9000, 9016]) p.update(t);
    expect(seen.fx).toEqual(['burst']);
    expect(seen.shakes).toBe(0);
    expect(cues).toEqual([['sfx', false], ['release', true]]);
  });

  it('the grey spreads from its spot and ends everywhere, over what was there', () => {
    const { seen, ports } = stage();
    const p = new ScenePlayer(ports);
    p.load(part({ harvest: 1, timeline: tl({ actions: [{ at: 1000, action: { a: 'grey', to: 2, at: [0, 0, 4], ms: 2000 } }] }) }));
    p.update(500);
    expect(seen.grey).toEqual([1, 1, 0, 0, Infinity]);
    p.update(2000);
    expect(seen.grey).toEqual([2, 1, 100, 54, SCENE.greyReachM / 4]);
    p.update(3000);
    expect(seen.grey![4]).toBe(Infinity);
  });

  it('the lens stays over the ground, its focus stays with the cast, and stop lets go of it', () => {
    const { ports } = stage();
    const p = new ScenePlayer(ports);
    p.load(part({ timeline: tl({ shots: [{ start: 0, end: 10_000, cam: { from: { pos: [0, -3, 6], look: [0, 1, -200] } } }] }) }));
    p.update(0);
    expect(ports.camera.pos.y).toBeCloseTo(2 + SCENE.clearanceM);
    expect(ports.camera.focus.z).toBeGreaterThan(48);
    expect([ports.camera.k, ports.camera.free]).toEqual([1, true]);
    p.stop();
    expect([ports.camera.k, ports.camera.free, p.playing]).toEqual([0, false, false]);
  });
});

describe('the scene lens', () => {
  it('a close-up softens the background, a wide shot is sharp throughout', () => {
    expect(lensAt(1.5)).toMatchObject({ focusM: 1.5, strength: 1 });
    expect(lensAt(20).strength).toBe(0);
    expect(lensAt(4).strength).toBeGreaterThan(lensAt(6).strength);
  });
});
