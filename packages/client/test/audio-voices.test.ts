/**
 * Who is heard when there is too much to hear (`AudioDirector`): priorities, the share of a group, what is too soft to start, a file
 * that comes in late; and the surroundings (`ambience.ts`): layers that ease in and give their source back, room for what matters.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createAudioDirector } from '../src/audio/AudioDirector';
import type { AudioDirector } from '../src/audio/AudioDirector';
import type { AudioManifest } from '../src/audio/manifest';
import { MIXER, airLowpassHz, distanceDb } from '../src/audio/mixer';

interface Src { id: string; loop: boolean; stopped: boolean; at: number }

function fake() {
  const sources: Src[] = [];
  const nodes: { kind: string; gain: { value: number; targets: number[] } }[] = [];
  const param = () => {
    const p = { value: 0, targets: [] as number[], cancelScheduledValues() {}, setValueAtTime() {}, linearRampToValueAtTime() {}, setTargetAtTime(v: number) { p.targets.push(v); } };
    return p;
  };
  const node = (kind: string) => () => {
    const n = { kind, gain: param(), frequency: param(), Q: param(), threshold: param(), knee: param(), ratio: param(), attack: param(), release: param(), positionX: param(), positionY: param(), positionZ: param(), connect: (x: unknown) => x, disconnect() {} };
    nodes.push(n);
    return n;
  };
  const ctx = {
    currentTime: 1, sampleRate: 48000, state: 'running', destination: {}, listener: {},
    resume: () => Promise.resolve(), suspend: () => Promise.resolve(), close: () => Promise.resolve(),
    createGain: node('gain'), createDynamicsCompressor: node('comp'), createBiquadFilter: node('biquad'), createConvolver: node('conv'), createPanner: node('panner'),
    createBuffer: (_c: number, len: number) => ({ getChannelData: () => new Float32Array(len), duration: len / 48000 }),
    createBufferSource: () => {
      const s = { buffer: null as { id: string } | null, loop: false, stopped: false, at: -1, playbackRate: param(), connect: (x: unknown) => x, disconnect() {}, start(at: number) { s.at = at; sources.push(s as unknown as Src); }, stop() { s.stopped = true; }, get id() { return s.buffer?.id ?? ''; } };
      return s;
    },
    decodeAudioData: (b: ArrayBuffer) => Promise.resolve({ id: new TextDecoder().decode(b), duration: 1, length: 48000, sampleRate: 48000, numberOfChannels: 0 }),
  };
  return { ctx, sources, nodes };
}

const clip = (id: string) => ({ url: `/audio/${id}.webm`, urlFallback: '', durationSec: 1, bytes: 1, hash: '' });
const sfx = (id: string, max = 4, n = 1) => ({ [id]: { clips: Array.from({ length: n }, () => clip(id)), gainDb: 0, bus: id.startsWith('ui_') ? ('ui' as const) : ('sfx' as const), maxConcurrent: max } });
const many = Object.assign({}, ...Array.from({ length: 30 }, (_, i) => sfx(`s${i}`)));
const manifest = {
  version: 1, builtAt: '', themes: {}, zoneThemes: {},
  sfx: { ...many, ...sfx('hit'), ...sfx('loop_wind', 1) },
  ambience: { grove: { ...clip('grove'), loopStartSec: 0, loopEndSec: 1, lufs: -16 }, salt: { ...clip('salt'), loopStartSec: 0, loopEndSec: 1, lufs: -16 } },
} as unknown as AudioManifest;

const settle = async () => { for (let i = 0; i < 12; i++) await Promise.resolve(); await new Promise((r) => setTimeout(r, 0)); };

let f: ReturnType<typeof fake>;
let d: AudioDirector;
beforeEach(async () => {
  vi.stubGlobal('fetch', (url: string) => Promise.resolve({ ok: true, arrayBuffer: () => Promise.resolve(new TextEncoder().encode(url.replace(/^\/audio\/|\.webm$/g, '')).buffer) }));
  f = fake();
  d = createAudioDirector({ createContext: () => f.ctx as unknown as AudioContext });
  d.preload(Object.keys(manifest.sfx).filter((id) => id !== 'hit'));
  await d.init(manifest);
  const on = new Map<string, () => void>();
  d.armOnGesture({ addEventListener: (t: string, fn: () => void) => on.set(t, fn), removeEventListener: (t: string) => on.delete(t) } as unknown as Window);
  on.get('pointerdown')!();
  await settle();
});
afterEach(() => { d.dispose(); vi.unstubAllGlobals(); });

const live = () => f.sources.filter((s) => !s.loop && !s.stopped).map((s) => s.id);
// playLayer sets a stop time on every source: only an early stop is a stolen voice, so count what the director says
const step = () => { d.step(); return d.state.voices; };

describe('voices', () => {
  it('a full table gives up what matters least, never what matters more', () => {
    for (let i = 0; i < MIXER.voices; i++) d.play(`s${i}`, null, { priority: i === 3 ? 0 : 2 });
    expect(step()).toBe(MIXER.voices);
    d.play('s25', null, { priority: 1 });          // takes the one texture
    expect([step(), d.state.played, d.state.dropped]).toEqual([MIXER.voices, MIXER.voices + 1, 0]);
    d.play('s26', null, { priority: 1, gainDb: -6 });          // softer than all, and no more important
    expect([d.state.played, d.state.dropped]).toEqual([MIXER.voices + 1, 1]);
    d.play('s27', null, { priority: 3 });
    expect(d.state.played).toBe(MIXER.voices + 2);
  });

  it('a group keeps to its share', () => {
    for (let i = 0; i < 12; i++) d.play(`s${i}`, null, { group: 'step', priority: 0, gainDb: i });
    expect(step()).toBe(MIXER.groups.step);
    d.play('s20', null, { group: 'cry' });
    expect(step()).toBe(MIXER.groups.step + 1);
  });

  it('the layers of a cry are one of its group, and one that has to go goes whole', () => {
    const cry = (n: number) => Array.from({ length: 4 }, (_, i) => ({ id: `s${n * 4 + i}`, opts: { delayS: i * 0.1 } }));
    for (let n = 0; n < MIXER.groups.cry; n++) d.playLayers(cry(n), null, { key: `cry:${n}`, group: 'cry', gainDb: n === 1 ? -9 : 0 });
    expect(step()).toBe(MIXER.groups.cry * 4);
    d.playLayers(cry(MIXER.groups.cry), null, { key: 'cry:new', group: 'cry' });
    expect(step()).toBe(MIXER.groups.cry * 4);          // the softest made room with all four of its layers, nobody else lost one
    expect(d.state.dropped).toBe(0);
  });

  it('what would arrive too soft is not started, unless it matters', () => {
    d.setListener(0, 0, 0, 0, 0, -1);
    d.play('s1', { x: 58, y: 0, z: 0 }, { gainDb: -20 });
    expect(d.state.played).toBe(0);
    d.play('s1', { x: 58, y: 0, z: 0 }, { gainDb: -20, priority: 2 });
    expect(d.state.played).toBe(1);
  });

  it('a sound whose file is on its way still plays when it lands at once, and is let go when it is late', async () => {
    d.play('hit', null);
    expect(d.state.played).toBe(0);
    await settle();
    expect(d.state.played).toBe(1);
    const slow = createAudioDirector({ createContext: () => f.ctx as unknown as AudioContext });
    await slow.init(manifest);
    const on = new Map<string, () => void>();
    slow.armOnGesture({ addEventListener: (t: string, fn: () => void) => on.set(t, fn), removeEventListener() {} } as unknown as Window);
    on.get('pointerdown')!();
    slow.play('hit', null);
    f.ctx.currentTime += MIXER.lateS + 0.05;
    await settle();
    expect([slow.state.played, slow.state.dropped]).toEqual([0, 1]);
    slow.dispose();
  });

  it('layers are one sound: one cooldown for all of them', () => {
    const cry = [{ id: 's1', opts: { rate: 0.8 } }, { id: 's2', opts: { rate: 1.6, delayS: 0.1 } }];
    d.playLayers(cry, null, { key: 'cry', group: 'cry' });
    d.playLayers(cry, null, { key: 'cry', group: 'cry' });
    expect(d.state.played).toBe(2);
    expect(live()).toHaveLength(0);                 // all have their end set
    f.ctx.currentTime += 0.2;
    d.playLayers(cry, null, { key: 'cry', group: 'cry' });
    expect(d.state.played).toBe(4);
  });

  it('one throat says one thing at a time: the new word cuts the old one off', () => {
    const say = (id: string) => d.playLayers([{ id, opts: {} }], null, { key: 'cry:x', group: 'cry', cut: true });
    say('s1');
    f.ctx.currentTime += 0.1;
    say('s2');
    expect(d.state.played).toBe(2);
    expect(step()).toBe(2);          // the old one is on its way out
    f.ctx.currentTime += 0.1;
    expect(step()).toBe(1);
  });

  it('what was passed over is let go, and nothing else with it', () => {
    d.play('s1', null, { rate: 1.12, key: 'boss' }); d.play('s2', null);
    expect(step()).toBe(2);
    d.stop('boss');
    f.ctx.currentTime += 0.1;
    expect(step()).toBe(1);
    d.stop('boss');          // it was over: nothing to do
    d.play('s2', null, { key: 's2', cut: true });          // a sound with one voice may start over
    f.ctx.currentTime += 0.1;
    expect(step()).toBe(1);
    expect(d.state.played).toBe(3);
  });

  it('distance: nothing lost near, about 12 dB at 12 m, and the air takes the top off far away', () => {
    expect(distanceDb(3)).toBeCloseTo(0, 6);
    expect(distanceDb(12)).toBeCloseTo(-12.04, 1);
    expect(distanceDb(500)).toBe(distanceDb(60));
    expect(airLowpassHz(8)).toBeNull();
    expect(airLowpassHz(26)).toBeCloseTo(9000, 0);
    expect(airLowpassHz(300)).toBe(MIXER.air.floorHz);
  });
});

describe('the surroundings', () => {
  const loops = () => f.sources.filter((s) => s.loop && !s.stopped).map((s) => s.id).sort();

  it('a bed crosses into the next, a layer comes and gives its source back', async () => {
    const a = d.ambience;
    a.setBed('grove');
    a.layer('loop_wind', { gain: 0.5, lowpassHz: 800 });
    await settle();
    expect(loops()).toEqual(['grove', 'loop_wind']);
    a.setBed('salt');
    a.layer('loop_wind', { gain: 0 });
    await settle();
    expect(loops()).toEqual(['grove', 'loop_wind', 'salt']);          // still fading
    expect(a.state.layers()).toEqual({});
    f.ctx.currentTime += MIXER.ambience.idleS + 1.5;
    d.step();
    expect(loops()).toEqual(['salt']);
    expect(a.state.sources).toBe(1);
  });

  it('the same level again is no new ramp; an unknown layer and a missing bed are silence', async () => {
    const a = d.ambience;
    a.layer('loop_wind', { gain: 0.5 });
    await settle();
    const ramps = () => f.nodes.reduce((n, x) => n + x.gain.targets.length, 0);
    const n = ramps();
    for (let i = 0; i < 20; i++) a.layer('loop_wind', { gain: 0.5 + i * 0.0002 });
    expect(ramps()).toBe(n);
    a.layer('loop_nothing', { gain: 1 });
    a.setBed('nowhere');
    await settle();
    expect(loops()).toEqual(['loop_wind']);
  });

  it('makes room for what the player waits for, and holds its breath', async () => {
    d.ambience.setBed('grove');
    await settle();
    const down = () => f.nodes.flatMap((x) => x.gain.targets).filter((v) => v > 0 && v < 0.6);
    expect(down()).toEqual([]);
    d.play('s1', null, { priority: 3 });
    expect(down()).toHaveLength(1);
    d.hush(true);
    expect(d.ambience.state.hushed).toBe(true);
    expect(down().length).toBeGreaterThan(1);
    d.hush(false);
    expect(d.ambience.state.hushed).toBe(false);
  });
});
