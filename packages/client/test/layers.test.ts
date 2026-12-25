/**
 * One sound as WebAudio nodes (audio/layers.ts): what a rate, a slide and a cut do to its length, that a cut never
 * clicks, the order of the filters, and that the layers of a cry start together.
 */
import { describe, expect, it } from 'vitest';
import { CUT_ATTACK_S, CUT_RELEASE_S, EDGE_S, FLAT_Q_DB, layerTimes, playLayer, playLayers } from '../src/audio/layers';
import { dbToGain } from '../src/audio/mixer';

type Event = readonly ['set' | 'ramp', number, number];
class Param {
  private v = 0;
  /** every value it was given by hand */
  readonly said: number[] = [];
  get value(): number { return this.v; }
  set value(x: number) { this.v = x; this.said.push(x); }
  readonly events: Event[] = [];
  setValueAtTime(v: number, t: number): void { this.events.push(['set', v, t]); }
  linearRampToValueAtTime(v: number, t: number): void { this.events.push(['ramp', v, t]); }
}
class Node {
  to: Node | null = null;
  readonly gain = new Param();
  readonly frequency = new Param();
  readonly Q = new Param();
  readonly playbackRate = new Param();
  type = '';
  buffer: unknown = null;
  started: readonly number[] = [];
  stopped = -1;
  constructor(readonly kind: string) {}
  connect(n: Node): Node { this.to = n; return n; }
  start(...a: number[]): void { this.started = a; }
  stop(t: number): void { this.stopped = t; }
}
const context = (currentTime = 0) => ({
  currentTime,
  createBufferSource: () => new Node('source'),
  createBiquadFilter: () => new Node('biquad'),
  createGain: () => new Node('gain'),
}) as unknown as BaseAudioContext;
const recording = (duration: number) => ({ duration }) as AudioBuffer;
const node = (n: unknown): Node => n as Node;
const chainOf = (src: unknown): Node[] => {
  const out: Node[] = [];
  for (let n: Node | null = node(src); n !== null; n = n.to) out.push(n);
  return out;
};

describe('layerTimes', () => {
  it('leaves a recording as it is without options, but for the first millisecond', () => {
    expect(layerTimes(0.6)).toEqual({ fromS: 0, lengthS: 0.6, attackS: EDGE_S, releaseS: 0 });
  });

  it('counts the length as it is heard: half as long at twice the speed, the mean of both speeds over a slide', () => {
    expect(layerTimes(0.6, { rate: 2 }).lengthS).toBeCloseTo(0.3, 9);
    expect(layerTimes(0.6, { rate: 1, bendTo: 0.5 }).lengthS).toBeCloseTo(0.8, 9);
    expect(layerTimes(0.6, { rate: 0.5, fromS: 0.1 }).lengthS).toBeCloseTo(1, 9);
    expect(layerTimes(0.6, { rate: 0.5, lengthS: 0.4 }).lengthS).toBeCloseTo(0.4, 9);
  });

  it('never plays past the end of the recording', () => {
    expect(layerTimes(0.6, { lengthS: 4 })).toEqual({ fromS: 0, lengthS: 0.6, attackS: EDGE_S, releaseS: 0 });
    expect(layerTimes(0.6, { fromS: 2 }).lengthS).toBe(0);
  });

  it('gives a cut sound soft edges, and longer ones only when asked', () => {
    expect(layerTimes(0.6, { lengthS: 0.3 })).toMatchObject({ attackS: EDGE_S, releaseS: CUT_RELEASE_S });
    expect(layerTimes(0.6, { fromS: 0.1 })).toMatchObject({ attackS: CUT_ATTACK_S, releaseS: 0 });
    expect(layerTimes(0.6, { fromS: 0.1, lengthS: 0.3, attackS: 0.05, releaseS: 0.1 })).toMatchObject({ attackS: 0.05, releaseS: 0.1 });
  });

  it('squeezes edges that are longer than the sound', () => {
    const t = layerTimes(1, { lengthS: 0.1, attackS: 0.1, releaseS: 0.3 });
    expect(t.attackS).toBeCloseTo(0.025, 9);
    expect(t.releaseS).toBeCloseTo(0.075, 9);
  });
});

describe('playLayer', () => {
  it('plays a plain sound at the gain of the manifest, from now', () => {
    const out = new Node('out');
    const { src, end } = playLayer(context(3), recording(0.6), {}, -4, out as unknown as AudioNode, 3);
    expect(chainOf(src).map((n) => n.kind)).toEqual(['source', 'gain', 'out']);
    const [s, g] = chainOf(src);
    expect(s!.started).toEqual([3, 0]);
    expect(end).toBeCloseTo(3.6, 9);
    expect(s!.stopped).toBe(end);
    expect(g!.gain.events).toEqual([['set', 0, 3], ['ramp', dbToGain(-4), 3 + EDGE_S]]);
  });

  it('adds the delay and its own gain, slides linearly to the end and closes the edges', () => {
    const out = new Node('out');
    const { src, gain, end } = playLayer(context(), recording(1), { rate: 1.2, bendTo: 0.8, gainDb: 2, delayS: 0.1, fromS: 0.2, lengthS: 0.4, attackS: 0.02, releaseS: 0.1 }, -4, out as unknown as AudioNode, 10);
    const s = node(src);
    expect(end).toBeCloseTo(10.5, 9);
    expect(s.started[0]).toBeCloseTo(10.1, 9);
    expect(s.started[1]).toBe(0.2);
    expect(s.playbackRate.events.map((e) => e[0])).toEqual(['set', 'ramp']);
    expect(s.playbackRate.events[1]![1]).toBeCloseTo(0.96, 9);
    expect(s.playbackRate.events[1]![2]).toBeCloseTo(end, 9);
    const level = dbToGain(-2);
    const at = node(gain).gain.events;
    expect(at.map((e) => e[0])).toEqual(['set', 'ramp', 'set', 'ramp']);
    expect(at.map((e) => e[1])).toEqual([0, level, level, 0]);
    for (const [i, t] of [10.1, 10.12, 10.4, 10.5].entries()) expect(at[i]![2]).toBeCloseTo(t, 9);
  });

  it('says its first level once: twice at one moment lets the first sample through at full, which is a tick', () => {
    const { gain } = playLayer(context(), recording(1), { attackS: 0.003 }, -4, new Node('out') as unknown as AudioNode, 0);
    expect(node(gain).gain.said).toEqual([0]);
  });

  it('starts now when the moment has passed, with the whole attack', () => {
    const { src, gain } = playLayer(context(5), recording(1), { attackS: 0.05 }, 0, new Node('out') as unknown as AudioNode, 4);
    expect(node(src).started[0]).toBe(5);
    expect(node(gain).gain.events[1]![2]).toBeCloseTo(5.05, 9);
  });

  it('puts the filters in a row: formant, highpass, lowpass', () => {
    const { src } = playLayer(context(), recording(1), { formant: { hz: 900, q: 2, db: 6 }, highpassHz: 200, lowpassHz: 4000 }, 0, new Node('out') as unknown as AudioNode, 0);
    const chain = chainOf(src).filter((n) => n.kind === 'biquad');
    expect(chain.map((n) => [n.type, n.frequency.value, n.Q.value])).toEqual([['peaking', 900, 2], ['highpass', 200, FLAT_Q_DB], ['lowpass', 4000, FLAT_Q_DB]]);
    expect(chain[0]!.gain.value).toBe(6);
  });
});

describe('playLayers', () => {
  it('starts the layers together, and leaves out one whose recording is missing', () => {
    const asked: string[] = [];
    const played = playLayers(context(2), (id, clip) => {
      asked.push(`${id}/${clip}`);
      return id === 'gone' ? undefined : { buffer: recording(0.5), gainDb: -4 };
    }, [{ id: 'cry_fire', opts: { clip: 1 } }, { id: 'gone', opts: {} }, { id: 'cry_rock', opts: { delayS: 0.25 } }], new Node('out') as unknown as AudioNode, 1);
    expect(asked).toEqual(['cry_fire/1', 'gone/0', 'cry_rock/0']);
    expect(played.map((p) => node(p.src).started[0])).toEqual([2, 2.25]);
    expect(Math.max(...played.map((p) => p.end))).toBeCloseTo(2.75, 9);
  });
});
