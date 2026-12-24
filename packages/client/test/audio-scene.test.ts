/**
 * Cutscene sound (`AudioDirector.scene`) and the sound unlock (`audio/unlock.ts`), on a fake AudioContext with a clock:
 * ramps land at once, sources end when the clock passes them, and `gainTo` multiplies the gains from a source to the
 * speakers, so a test can say how loud something really is.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createAudioDirector } from '../src/audio/AudioDirector';
import type { AudioDirector } from '../src/audio/AudioDirector';
import type { AudioClipRef, AudioManifest, StemRef } from '../src/audio/manifest';
import { MIXER, dbToGain, perceptual, sceneMusicGain } from '../src/audio/mixer';
import { installAudioUnlock } from '../src/audio/unlock';
import { DEFAULT_SETTINGS, useSettingsStore } from '../src/state/settings';

class FakeParam {
  value = 1;
  cancelScheduledValues(): void {}
  setValueAtTime(): void {}
  setTargetAtTime(v: number): void { this.value = v; }
  linearRampToValueAtTime(v: number): void { this.value = v; }
}

class FakeNode {
  readonly gain = new FakeParam();
  readonly frequency = new FakeParam();
  readonly Q = new FakeParam();
  readonly threshold = new FakeParam();
  readonly knee = new FakeParam();
  readonly ratio = new FakeParam();
  readonly attack = new FakeParam();
  readonly release = new FakeParam();
  readonly out: FakeNode[] = [];
  connect(to: FakeNode): FakeNode { this.out.push(to); return to; }
  disconnect(): void { this.out.length = 0; }
}

interface FakeBuffer { id: string; duration: number; length: number; numberOfChannels: number; sampleRate: number; getChannelData(): Float32Array }

class FakeSource extends FakeNode {
  buffer: FakeBuffer | null = null;
  onended: (() => void) | null = null;
  readonly playbackRate = new FakeParam();
  startAt = Infinity;
  offset = 0;
  endAt = Infinity;
  over = false;
  start(at = 0, offset = 0, dur = Infinity): void {
    this.startAt = at;
    this.offset = offset;
    this.endAt = at + Math.min(dur, this.buffer!.duration - offset);
  }
  stop(at = 0): void { this.endAt = Math.min(this.endAt, at); }
}

const RATE = 1000;

class FakeContext {
  static made: FakeContext[] = [];
  currentTime = 0;
  sampleRate = RATE;
  state = 'suspended';
  /** the browser refuses to run it (no real gesture yet) */
  blocked = false;
  readonly destination = new FakeNode();
  readonly listener = {};
  readonly sources: FakeSource[] = [];
  constructor() { FakeContext.made.push(this); }
  resume(): Promise<void> { if (!this.blocked && this.state !== 'closed') this.state = 'running'; return Promise.resolve(); }
  suspend(): Promise<void> { this.state = 'suspended'; return Promise.resolve(); }
  close(): Promise<void> { this.state = 'closed'; return Promise.resolve(); }
  createGain(): FakeNode { return new FakeNode(); }
  createDynamicsCompressor(): FakeNode { return new FakeNode(); }
  createBiquadFilter(): FakeNode { return new FakeNode(); }
  createConvolver(): FakeNode { return new FakeNode(); }
  createBuffer(_c: number, len: number): unknown { return { getChannelData: () => new Float32Array(len), duration: len / RATE }; }
  createBufferSource(): FakeSource { const s = new FakeSource(); this.sources.push(s); return s; }
  /** `loud` clips are a full-scale square, the others silence; a duration in the name (`line-4s`) sets the length */
  decodeAudioData(bytes: ArrayBuffer): Promise<FakeBuffer> {
    const id = new TextDecoder().decode(bytes);
    const duration = Number(/-(\d+)s/.exec(id)?.[1] ?? 20);
    const data = new Float32Array(duration * RATE).fill(id.startsWith('loud') ? 1 : 0);
    return Promise.resolve({ id, duration, length: data.length, numberOfChannels: 1, sampleRate: RATE, getChannelData: () => data });
  }
  /** Moves the clock and ends what is over, in order. */
  advance(sec: number): void {
    const to = this.currentTime + sec;
    for (;;) {
      const next = this.sources.filter((s) => !s.over && s.endAt <= to).sort((a, b) => a.endAt - b.endAt)[0];
      if (next === undefined) break;
      this.currentTime = Math.max(this.currentTime, next.endAt);
      next.over = true;
      next.onended?.();
    }
    this.currentTime = to;
  }
  /** what sounds now */
  sounding(): FakeSource[] { return this.sources.filter((s) => !s.over && s.startAt <= this.currentTime && s.endAt > this.currentTime); }
  playing(id: string): FakeSource[] { return this.sounding().filter((s) => s.buffer!.id === id); }
  gainTo(from: FakeNode): number {
    let g = 0;
    for (const n of from.out) g += n === this.destination ? 1 : n.gain.value * this.gainTo(n);
    return g;
  }
  /** loudness of a clip at the speakers */
  heard(id: string): number { return this.playing(id).reduce((a, s) => a + this.gainTo(s), 0); }
  position(id: string): number { const s = this.playing(id)[0]!; return s.offset + this.currentTime - s.startAt; }
}

const clip = (name: string): AudioClipRef => ({ url: `/audio/${name}.webm`, urlFallback: `/audio/${name}.m4a`, durationSec: 4, bytes: 1, hash: '0' });
const stem = (name: string): StemRef => ({ ...clip(name), loopStartSec: 1, loopEndSec: 19, lufs: -16 });
const theme = (t: string): AudioManifest['themes'][string] => ({ bpm: 90, derived: ['threat', 'biome', 'night'], stems: { base: stem(`${t}.base`), threat: stem(`${t}.threat`), biome: stem(`${t}.biome`), night: stem(`${t}.night`) } });
const MANIFEST: AudioManifest = {
  version: 1, builtAt: '', ambience: {}, zoneThemes: {}, themes: { grove: theme('grove'), rift: theme('rift') },
  sfx: {
    ui_stinger_thinning: { clips: [clip('thinning-3s')], gainDb: -6, bus: 'ui', maxConcurrent: 1 },
    hit: { clips: [clip('hit-2s')], gainDb: 0, bus: 'sfx', maxConcurrent: 4 },
  },
};

const flush = async (): Promise<void> => { for (let i = 0; i < 5; i++) await new Promise((r) => setTimeout(r, 0)); };
let failing: Set<string>;
let fetched: string[];

beforeEach(() => {
  failing = new Set();
  fetched = [];
  FakeContext.made = [];
  vi.stubGlobal('fetch', (url: string) => {
    fetched.push(url);
    if (failing.has(url)) return Promise.reject(new Error('offline'));
    return Promise.resolve({ ok: true, arrayBuffer: () => Promise.resolve(new TextEncoder().encode(url.replace(/^\/audio\/|\.webm$/g, '')).buffer) });
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  useSettingsStore.setState({ audio: DEFAULT_SETTINGS.audio });
});

function gestures(): { target: Window; fire(type: string): void; count(): number } {
  const on = new Map<string, Set<() => void>>();
  const target = {
    addEventListener: (t: string, f: () => void) => void (on.get(t) ?? on.set(t, new Set()).get(t)!).add(f),
    removeEventListener: (t: string, f: () => void) => void on.get(t)?.delete(f),
  } as unknown as Window;
  return { target, fire: (t) => { for (const f of [...(on.get(t) ?? [])]) f(); }, count: () => [...on.values()].reduce((a, s) => a + s.size, 0) };
}

/** A director at the settings' defaults, in a zone whose theme plays. */
async function world(): Promise<{ d: AudioDirector; ctx: FakeContext }> {
  const ctx = new FakeContext();
  const d = createAudioDirector({ createContext: () => ctx as unknown as AudioContext });
  const a = DEFAULT_SETTINGS.audio;
  for (const b of ['master', 'music', 'sfx', 'ui'] as const) d.setBus(b, a[b]);
  await d.init(MANIFEST);
  d.setTheme('grove', 0);
  const g = gestures();
  d.armOnGesture(g.target);
  g.fire('pointerdown');
  await flush();
  ctx.advance(0.1);
  return { d, ctx };
}

describe('zone themes', () => {
  it('the next theme stops the one before it: they share the stems\' gains', async () => {
    const { d, ctx } = await world();
    const before = ctx.sources.filter((x) => x.endAt > ctx.currentTime);
    expect(before.length).toBeGreaterThan(0);
    vi.useFakeTimers();
    d.setTheme('rift', 0);
    vi.advanceTimersByTime(1);
    vi.useRealTimers();
    await flush();
    for (const x of before) expect(x.endAt).toBeLessThanOrEqual(ctx.currentTime);
    expect(ctx.sources.some((x) => !before.includes(x) && x.endAt > ctx.currentTime + 1)).toBe(true);
  });
});

const MUSIC_DEFAULT = perceptual(0.8) * MIXER.music * sceneMusicGain(0.1);

describe('scene buses', () => {
  it('scene music has a floor under the music slider, and only 0 silences it', () => {
    expect(sceneMusicGain(0)).toBe(0);
    expect(sceneMusicGain(0.05)).toBeGreaterThanOrEqual(MIXER.scene.musicFloor);
    expect(sceneMusicGain(1)).toBeCloseTo(1, 9);
    expect(sceneMusicGain(0.5)).toBeGreaterThan(sceneMusicGain(0.1));
  });

  it('at default settings a score is far louder than the zone theme was, and voices sit above it', async () => {
    const { d, ctx } = await world();
    const zone = ctx.heard('grove.base');
    d.scene.playMusic({ themeId: 'rift', stems: { night: 1 }, fadeMs: 0 });
    await flush();
    ctx.advance(0.1);
    expect(ctx.heard('rift.night')).toBeCloseTo(MUSIC_DEFAULT, 6);
    expect(ctx.heard('rift.night')).toBeGreaterThan(zone * 30);
    d.scene.playVoice('/audio/line-4s.webm');
    await flush();
    expect(ctx.heard('line-4s')).toBeCloseTo(perceptual(0.8) * perceptual(0.8), 6);
    expect(ctx.heard('rift.night')).toBeCloseTo(MUSIC_DEFAULT * dbToGain(MIXER.scene.underVoice.db), 6);
    ctx.advance(5);
    expect(ctx.heard('rift.night')).toBeCloseTo(MUSIC_DEFAULT, 6);
  });

  it('is silent at music 0 and master 0; the voice follows the settings by itself', async () => {
    const { d, ctx } = await world();
    d.scene.playMusic({ themeId: 'rift', stems: { base: 1 }, fadeMs: 0 });
    const v = d.scene.playVoice('/audio/loud-9s.webm');
    await flush();
    ctx.advance(0.1);
    d.setBus('music', 0);
    expect(ctx.heard('rift.base')).toBe(0);
    expect(ctx.heard('loud-9s')).toBeGreaterThan(0);
    useSettingsStore.setState({ audio: { ...DEFAULT_SETTINGS.audio, voices: 0 } });
    expect(ctx.heard('loud-9s')).toBe(0);
    expect(v.level()).toBeGreaterThan(0); // the mouth still moves
    d.setBus('music', 0.1);
    useSettingsStore.setState({ audio: { ...DEFAULT_SETTINGS.audio, voices: 0.8 } });
    d.setBus('master', 0);
    expect(ctx.heard('rift.base') + ctx.heard('loud-9s')).toBe(0);
  });
});

describe('scene music', () => {
  it('plays only the stems asked for, loops without step(), and a raised stem joins in phase', async () => {
    const { d, ctx } = await world();
    d.scene.playMusic({ themeId: 'rift', stems: { night: 2 }, fadeMs: 0 });
    await flush();
    ctx.advance(0.1);
    expect(ctx.playing('rift.base')).toHaveLength(0);
    ctx.advance(30); // past the loop point (19 s, back to 1 s)
    expect(ctx.playing('rift.night')).toHaveLength(1);
    d.scene.setSceneStems({ base: 1, night: 0.5 }, 100);
    await flush();
    ctx.advance(0.1);
    expect(ctx.position('rift.base')).toBeCloseTo(ctx.position('rift.night'), 6);
    expect(ctx.heard('rift.night') / ctx.heard('rift.base')).toBeCloseTo(0.5, 6);
  });

  it('crossfades to another theme and leaves one playing', async () => {
    const { d, ctx } = await world();
    d.scene.playMusic({ themeId: 'grove', stems: { biome: 1 }, fadeMs: 0 });
    await flush();
    d.scene.playMusic({ themeId: 'rift', stems: { base: 1 }, fadeMs: 500 });
    await flush();
    ctx.advance(1);
    expect(ctx.heard('grove.biome')).toBe(0);
    expect(ctx.heard('rift.base')).toBeCloseTo(MUSIC_DEFAULT, 6);
  });

  it('a cue given while the last one still loads wins', async () => {
    const { d, ctx } = await world();
    d.scene.playMusic({ themeId: 'grove', stems: { threat: 1 }, fadeMs: 0 });
    d.scene.playMusic({ themeId: 'rift', stems: { base: 1 }, fadeMs: 0 });
    d.scene.setSceneStems({ night: 1 }, 0);
    await flush();
    ctx.advance(0.1);
    expect(ctx.heard('grove.threat')).toBe(0);
    expect(ctx.heard('rift.base')).toBeGreaterThan(0);
    expect(ctx.heard('rift.night')).toBeGreaterThan(0);
  });
});

describe('the world under a scene', () => {
  it('fades the zone theme out and ducks sfx, and stopScene gives both back exactly, in phase', async () => {
    const { d, ctx } = await world();
    d.play('hit', null);
    await flush();
    const before = { base: ctx.heard('grove.base'), biome: ctx.heard('grove.biome'), state: JSON.stringify(d.state) };
    const hitGain = perceptual(0.8) * MIXER.sfx * perceptual(0.8);
    d.scene.begin(300);
    expect(d.scene.running).toBe(true);
    expect(ctx.heard('grove.base')).toBe(0);
    d.play('hit', null);
    expect(ctx.heard('hit-2s')).toBeCloseTo(hitGain * dbToGain(MIXER.scene.worldSfxDb), 6);
    d.scene.playMusic({ themeId: 'rift', stems: { base: 1 }, fadeMs: 0 });
    await flush();
    ctx.advance(47); // nobody stepped the world for more than two loops
    d.scene.stopScene(300);
    d.step();
    ctx.advance(0.5);
    expect(d.scene.running).toBe(false);
    expect(ctx.heard('rift.base')).toBe(0);
    expect(ctx.playing('grove.base')).toHaveLength(1);
    expect(ctx.heard('grove.base')).toBeCloseTo(before.base, 9);
    expect(ctx.heard('grove.biome')).toBeCloseTo(before.biome, 9);
    // started at 0.05, plays to 19, then loops 1..19
    expect(ctx.position('grove.base')).toBeCloseTo(1 + ((ctx.currentTime - 0.05 - 19) % 18), 6);
    d.step();
    expect(JSON.stringify({ ...d.state, played: 0, dropped: 0, voices: 0 })).toBe(JSON.stringify({ ...JSON.parse(before.state), played: 0, dropped: 0, voices: 0 }));
  });

  it('what was loading for a stopped scene never starts', async () => {
    const { d, ctx } = await world();
    d.scene.playMusic({ themeId: 'rift', stems: { base: 1 }, fadeMs: 0 });
    const v = d.scene.playVoice('/audio/line-4s.webm');
    const s = d.scene.playStinger('hit');
    d.scene.stopScene(0);
    await v.ended;
    expect(await s).toBe(false);
    await flush();
    ctx.advance(0.1);
    expect(ctx.sounding().every((x) => x.buffer!.id.startsWith('grove'))).toBe(true);
  });
});

describe('stingers and voices', () => {
  it('a stinger sounds on its first call, although it was not decoded', async () => {
    const { d, ctx } = await world();
    expect(await d.scene.playStinger('hit')).toBe(true); // play() drops an undecoded sfx
    expect(ctx.heard('hit-2s')).toBeCloseTo(perceptual(0.8) * MIXER.sfx * perceptual(0.8), 6);
    expect(await d.scene.playStinger('ui_stinger_thinning')).toBe(true);
    expect(ctx.heard('thinning-3s')).toBeCloseTo(MUSIC_DEFAULT * dbToGain(-6), 6);
    expect(d.scene.running).toBe(false);
    expect(await d.scene.playStinger('no_such_id')).toBe(false);
  });

  it('a preloaded line starts at once, knows its length and level, and ends', async () => {
    const { d, ctx } = await world();
    await d.scene.preload(['/audio/loud-4s.webm']);
    const v = d.scene.playVoice('/audio/loud-4s.webm');
    let over = false;
    void v.ended.then(() => { over = true; });
    expect(v.durationMs).toBe(4000);
    expect(ctx.playing('loud-4s')).toHaveLength(1);
    ctx.advance(2);
    expect(v.level()).toBe(1);
    await flush();
    expect(over).toBe(false);
    ctx.advance(2.1);
    await v.ended;
    expect(v.level()).toBe(0);
  });

  it('stop ends a line, playing or still loading', async () => {
    const { d, ctx } = await world();
    const loading = d.scene.playVoice({ url: '/audio/line-4s.webm', urlFallback: '/audio/line-4s.m4a', durationSec: 4 });
    expect(loading.durationMs).toBe(4000);
    loading.stop();
    await loading.ended;
    await flush();
    expect(ctx.playing('line-4s')).toHaveLength(0);
    const playing = d.scene.playVoice('/audio/line-4s.webm');
    playing.stop();
    await playing.ended;
    ctx.advance(0.1);
    expect(ctx.playing('line-4s')).toHaveLength(0);
  });

  it('pause holds music and voice where they are; resume goes on from there', async () => {
    const { d, ctx } = await world();
    d.scene.playMusic({ themeId: 'rift', stems: { base: 1, night: 1 }, fadeMs: 0 });
    await d.scene.preload(['/audio/loud-9s.webm']);
    const v = d.scene.playVoice('/audio/loud-9s.webm');
    let over = false;
    void v.ended.then(() => { over = true; });
    await flush();
    ctx.advance(3);
    const at = ctx.position('rift.base');
    d.scene.pause();
    d.scene.pause();
    ctx.advance(60);
    await flush();
    expect(over).toBe(false);
    expect(v.level()).toBe(0);
    expect(ctx.sounding().filter((s) => !s.buffer!.id.startsWith('grove'))).toEqual([]);
    d.scene.resume();
    expect(ctx.position('rift.base')).toBeCloseTo(at, 6);
    expect(ctx.position('rift.night')).toBeCloseTo(at, 6);
    expect(ctx.position('loud-9s')).toBeCloseTo(3, 6);
    ctx.advance(6.1);
    await v.ended;
  });
});

describe('scene audio without its parts', () => {
  it('preload never rejects, a missing line ends at once, and a failed url is tried again', async () => {
    const { d } = await world();
    failing.add('/audio/gone.webm');
    await d.scene.preload(['/audio/gone.webm', '/audio/line-4s.webm']);
    const v = d.scene.playVoice('/audio/gone.webm');
    await v.ended;
    expect(v.durationMs).toBe(0);
    failing.clear();
    expect(fetched.filter((u) => u.includes('gone'))).toHaveLength(2);
    await d.scene.preload(['/audio/gone.webm']);
    expect(d.scene.playVoice('/audio/gone.webm').durationMs).toBe(20000);
  });

  it('is a no-op without a context or a manifest', async () => {
    for (const manifest of [null, MANIFEST]) {
      const d = createAudioDirector({ createContext: () => null });
      await d.init(manifest);
      await d.scene.preload([...d.scene.themeClips('rift'), ...d.scene.stingerClips('ui_stinger_thinning'), '/x.webm']);
      d.scene.playMusic({ themeId: 'rift', stems: { base: 1 }, fadeMs: 100 });
      d.scene.setSceneStems({ night: 1 }, 100);
      const v = d.scene.playVoice('/x.webm');
      await v.ended;
      expect([v.durationMs, v.level()]).toEqual([0, 0]);
      expect(await d.scene.playStinger('ui_stinger_thinning')).toBe(false);
      d.scene.pause();
      d.scene.resume();
      d.scene.stopScene(100);
      expect(d.scene.running).toBe(false);
      d.dispose();
    }
    expect(fetched).toEqual([]);
  });

  it('a scene that began before the sound was unlocked is scored from the gesture on', async () => {
    const ctx = new FakeContext();
    const d = createAudioDirector({ createContext: () => ctx as unknown as AudioContext });
    await d.init(MANIFEST);
    d.setTheme('grove', 0);
    d.scene.playMusic({ themeId: 'rift', stems: { base: 1 }, fadeMs: 0 });
    const g = gestures();
    d.armOnGesture(g.target);
    g.fire('keydown');
    await flush();
    ctx.advance(0.1);
    expect(ctx.heard('rift.base')).toBeGreaterThan(0);
    expect(ctx.heard('grove.base')).toBe(0);
  });

  it('disposing ends the lines', async () => {
    const { d } = await world();
    const v = d.scene.playVoice('/audio/line-4s.webm');
    await flush();
    d.dispose();
    await v.ended;
  });
});

describe('sound unlock', () => {
  it('a gesture before the director exists starts it at once, on the same context', async () => {
    vi.stubGlobal('AudioContext', FakeContext);
    const g = gestures();
    const reset = installAudioUnlock(g.target);
    g.fire('pointerdown');
    await flush();
    expect(FakeContext.made).toHaveLength(1);
    expect(g.count()).toBe(0);
    const d = createAudioDirector();
    d.setTheme('grove', 0);
    d.armOnGesture(g.target);
    expect(d.state.contextReady).toBe(true);
    await d.init(MANIFEST);
    await flush();
    const ctx = FakeContext.made[0]!;
    ctx.advance(0.1);
    expect(ctx.heard('grove.base')).toBeGreaterThan(0);
    // the next world (log out, log in) does not wait for another gesture
    d.dispose();
    const next = createAudioDirector();
    next.armOnGesture(g.target);
    expect(next.state.contextReady).toBe(true);
    expect(FakeContext.made).toHaveLength(2);
    next.dispose();
    reset();
  });

  it('without a gesture the director still waits for one', () => {
    vi.stubGlobal('AudioContext', FakeContext);
    const g = gestures();
    const reset = installAudioUnlock(g.target);
    const d = createAudioDirector();
    d.armOnGesture(g.target);
    expect(FakeContext.made).toHaveLength(0);
    g.fire('pointerdown');
    expect(d.state.contextReady).toBe(true);
    expect(FakeContext.made).toHaveLength(1);
    d.dispose();
    reset();
  });

  it('keeps listening while the browser does not accept the event as a gesture', async () => {
    vi.stubGlobal('AudioContext', class extends FakeContext { override blocked = true; });
    const g = gestures();
    const reset = installAudioUnlock(g.target);
    g.fire('keydown');
    await flush();
    expect(g.count()).toBe(3);
    FakeContext.made[0]!.blocked = false;
    g.fire('pointerup');
    await flush();
    expect([FakeContext.made.length, FakeContext.made[0]!.state, g.count()]).toEqual([1, 'running', 0]);
    reset();
  });

  it('never throws without an AudioContext, or when making one fails', () => {
    for (const impl of [undefined, class { constructor() { throw new Error('too many contexts'); } }]) {
      vi.stubGlobal('AudioContext', impl);
      const g = gestures();
      const reset = installAudioUnlock(g.target);
      expect(() => g.fire('pointerdown')).not.toThrow();
      const d = createAudioDirector();
      d.armOnGesture(g.target);
      expect(() => g.fire('pointerdown')).not.toThrow();
      expect(d.state.contextReady).toBe(false);
      d.dispose();
      reset();
    }
  });
});
