import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three/webgpu';
import { LISTEN, listenAt, listenKeys, moodHeard } from '../src/stage/listening.js';
import type { Listening } from '../src/stage/listening.js';
import { ScenePlayer } from '../src/stage/scenePlayer.js';
import type { ScenePorts, StageAction, StageMood, StagePart, StageTimeline } from '../src/stage/scenePlayer.js';

type Act = StageAction & Record<string, unknown>;
type Line = StageTimeline['lines'][number];
const line = (n: number, who: string | null = 'npc', o: Partial<Line> = {}): Line => ({ start: 500 + n * 6000, end: 5500 + n * 6000, who, mood: null, over: false, ...o });
const timeline = (o: { lines?: Line[]; actions?: { at: number; action: Act }[]; paths?: StageTimeline['paths'] } = {}): StageTimeline => ({
  totalMs: 90_000, shots: [{ start: 0, end: 90_000, cam: { from: { pos: [0, 1.5, 4], look: [0, 1.5, 0] } } }],
  lines: o.lines ?? Array.from({ length: 12 }, (_, i) => line(i)), actions: o.actions ?? [], paths: o.paths ?? {},
});
const none = (): Listening => ({ nod: 0, lean: 0, start: 0 });
const all = (): boolean => true;

describe('listenKeys', () => {
  it('is sparing: some of the lines get something, never two at once, never at an even beat', () => {
    const keys = listenKeys(timeline(), 'you', all);
    expect(keys.length).toBeGreaterThanOrEqual(4);
    expect(keys.length).toBeLessThanOrEqual(8);
    const gaps = keys.slice(1).map((k, i) => k.at - (keys[i]!.at + keys[i]!.ms));
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(LISTEN.restMs);
    const starts = keys.slice(1).map((k, i) => Math.round(k.at - keys[i]!.at));
    expect(new Set(starts).size).toBe(starts.length);
    const sides = keys.filter((k) => k.kind === 'lean').map((k) => k.side);
    sides.slice(1).forEach((s, i) => expect(s).toBe(-sides[i]!));
    expect(listenKeys(timeline(), 'you', all)).toEqual(keys);
  });

  it('a nod is over before a page can stop the clock on it', () => {
    const tl = timeline();
    for (const k of listenKeys(tl, 'you', all).filter((q) => q.kind.startsWith('nod'))) {
      expect(tl.lines.some((l) => k.at > l.start && k.at < l.end && k.at + k.ms <= l.end + LISTEN.nodPastMs)).toBe(true);
    }
  });

  it('keeps out of the way of what the scene asks of the body', () => {
    const free = listenKeys(timeline(), 'you', all);
    const k = free[1]!;
    const clear = (tl: StageTimeline, from: number, to: number): boolean => listenKeys(tl, 'you', all).every((q) => q.at >= to || q.at + q.ms <= from);
    expect(clear(timeline({ actions: [{ at: k.at, action: { a: 'clip', who: 'you', clip: 'hand_over' } }] }), k.at, k.at + 3000)).toBe(true);
    expect(clear(timeline({ actions: [{ at: k.at, action: { a: 'face', who: 'you', toward: 0, ms: 600 } }] }), k.at, k.at + 600)).toBe(true);
    const walk = { start: k.at, end: k.at + 2000, from: [0, 0, 0] as const, to: [0, 0, 2] as const, run: false };
    expect(clear(timeline({ paths: { you: [walk] } }), k.at, k.at + 2000)).toBe(true);
    // a clip that loops has the body until the next one
    const kneels = timeline({ actions: [{ at: 0, action: { a: 'clip', who: 'you', clip: 'kneel', loop: true } }] });
    expect(listenKeys(kneels, 'you', all)).toEqual([]);
    const up = timeline({ actions: [{ at: 0, action: { a: 'clip', who: 'you', clip: 'kneel', loop: true } }, { at: 20_000, action: { a: 'clip', who: 'you', clip: 'idle' } }] });
    expect(listenKeys(up, 'you', all).length).toBeGreaterThan(0);
    expect(clear(up, 0, 20_000)).toBe(true);
    // somebody else's clips are their own
    expect(listenKeys(timeline({ actions: [{ at: k.at, action: { a: 'clip', who: 'npc', clip: 'point' } }] }), 'you', all)).toEqual(free);
  });

  it('nothing for a line they do not hear, a short one, or their own', () => {
    expect(listenKeys(timeline(), 'you', () => false)).toEqual([]);
    expect(listenKeys(timeline({ lines: [0, 1, 2, 3].map((i) => line(i, 'npc', { end: 1000 + i * 6000 })) }), 'you', all)).toEqual([]);
  });

  it('never nods along with a threat', () => {
    const stern = Array.from({ length: 12 }, (_, i) => line(i, 'npc', { mood: 'stern' }));
    const kinds = new Set(listenKeys(timeline({ lines: stern }), 'you', all).map((k) => k.kind));
    expect([...kinds]).toEqual(['lean']);
  });

  it('a start only where something strikes', () => {
    expect(listenKeys(timeline(), 'you', all).some((k) => k.kind === 'start')).toBe(false);
    const struck = listenKeys(timeline({ actions: [{ at: 7000, action: { a: 'mood', who: 'you', mood: 'shocked' } }] }), 'you', all).filter((k) => k.kind === 'start');
    expect(struck.map((k) => k.at)).toEqual([7060]);
    const heard = listenKeys(timeline({ lines: [line(0), line(1, 'npc', { mood: 'shocked' })] }), 'you', all).filter((k) => k.kind === 'start');
    expect(heard).toHaveLength(1);
  });
});

describe('listenAt', () => {
  it('comes from nothing and goes back to nothing without a jump, and depends on the clock alone', () => {
    const keys = [...listenKeys(timeline({ actions: [{ at: 40_000, action: { a: 'mood', who: 'you', mood: 'shocked' } }] }), 'you', all)];
    let before = none();
    let most = none();
    for (let t = 0; t < 90_000; t += 16) {
      const l = { ...listenAt(keys, t, none()) };
      expect(Math.abs(l.nod - before.nod)).toBeLessThan(0.03);
      expect(Math.abs(l.lean - before.lean)).toBeLessThan(0.05);
      expect(Math.abs(l.start - before.start)).toBeLessThan(0.2);
      most = { nod: Math.max(most.nod, l.nod), lean: Math.max(most.lean, Math.abs(l.lean)), start: Math.max(most.start, l.start) };
      before = l;
    }
    expect(most.nod).toBeGreaterThan(LISTEN.nodRad * 0.95);
    expect(most.nod).toBeLessThanOrEqual(LISTEN.nodRad);
    expect(most.lean).toBeCloseTo(1); expect(most.start).toBeCloseTo(1);
    expect(before).toEqual(none());
  });
  it('worry carries over, a smile or a stern look does not', () => {
    expect((['glad', 'stern', 'neutral', 'worried', 'sad', 'shocked', null] as (StageMood | null)[]).map(moodHeard)).toEqual(['neutral', 'neutral', 'neutral', 'worried', 'worried', 'shocked', 'neutral']);
  });
});

describe('a listener in the ScenePlayer', () => {
  interface Seen { look: Record<string, number[] | null>; mood: Record<string, string>; listen: Record<string, Listening | null>; place: Record<string, number[]> }
  function play(tl: StageTimeline, listens = true): { p: ScenePlayer; seen: Seen } {
    const seen: Seen = { look: {}, mood: {}, listen: {}, place: {} };
    const ports: ScenePorts = {
      camera: { pos: new Vector3(), look: new Vector3(), focus: new Vector3(), fov: 0, roll: 0, k: 0, free: false },
      cast: {
        place: (id, x, y, z, yaw) => { seen.place[id] = [x, y, z, yaw]; }, show: () => undefined, clip: () => undefined, turn: () => undefined,
        look: (id, at) => { seen.look[id] = at === null ? null : at.toArray(); },
        mood: (id, m) => { seen.mood[id] = m; }, talk: () => undefined,
        listen: (id, l) => { seen.listen[id] = l === null ? null : { ...l }; },
      },
      env: { time: () => undefined, weather: () => undefined, grey: () => undefined, grade: () => undefined },
      ground: () => 0, fx: () => undefined, shake: () => undefined, voice: () => null,
    };
    const who = (id: string, z: number): StagePart['cast'][number] => ({ id, kind: 'person', heightM: 1.7, at: [0, 0, z], yaw: 0, hidden: false, ...(id === 'you' && listens ? { listens: true } : {}) });
    const p = new ScenePlayer(ports);
    p.load({ timeline: tl, cast: [who('npc', 0), who('you', 2), who('far', 30)], frame: { x: 0, z: 0, yaw: 0 }, time: null, weather: null, harvest: null });
    return { p, seen };
  }

  it('keeps their eyes on the speaker through a breath, then lets go; anyone else lets go at once', () => {
    const { p, seen } = play(timeline({ lines: [line(0)] }));
    p.update(5000); expect(seen.look['you']).not.toBeNull();
    p.update(5800); expect(seen.look['you']).not.toBeNull();
    p.update(5500 + LISTEN.gazeHoldMs + 10); expect(seen.look['you']).toBeNull();
    const other = play(timeline({ lines: [line(0)] }), false);
    other.p.update(5800); expect(other.seen.look['you']).toBeNull();
    expect(other.seen.listen).toEqual({});
  });

  it('a look or a mood of the scene stands; a look let go of is a listener\'s again', () => {
    const { p, seen } = play(timeline({ lines: [line(0, 'npc', { mood: 'worried' }), line(1, 'npc', { mood: 'worried' }), line(2)], actions: [
      { at: 3000, action: { a: 'look', who: 'you', at: [5, 1, 5] } }, { at: 9000, action: { a: 'look', who: 'you', at: null } }, { at: 9000, action: { a: 'mood', who: 'you', mood: 'stern' } },
    ] }));
    p.update(600); expect(seen.mood['you']).toBe('neutral');
    p.update(2000); expect(seen.mood['you']).toBe('worried');
    p.update(4000); expect(seen.look['you']).toEqual([-5, 1, 5]);
    p.update(9500); expect(seen.look['you']![2]).toBeCloseTo(0);
    expect(seen.mood['you']).toBe('stern');
  });

  it('never moves off the mark, and hears nobody who is out of earshot', () => {
    const { p, seen } = play(timeline());
    const at = new Set<string>(); let moved = 0;
    for (let t = 0; t < 80_000; t += 100) { p.update(t); at.add(JSON.stringify(seen.place['you'])); const l = seen.listen['you']!; moved = Math.max(moved, l.nod + Math.abs(l.lean)); }
    expect(at.size).toBe(1);
    expect(moved).toBeGreaterThan(0.5);
    const away = play(timeline({ lines: Array.from({ length: 12 }, (_, i) => line(i, 'far')) }));
    for (let t = 0; t < 80_000; t += 100) { away.p.update(t); expect(away.seen.listen['you']).toEqual(none()); }
  });
});
