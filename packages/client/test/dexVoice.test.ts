/**
 * The Dex's Listen button (audio/dexVoice.ts): it plays the species' own cry (cries.ts) out of the shipped recordings,
 * says so when there is nothing to play, and falls silent when hushed.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SPECIES } from '@ewa/content';
import { cryOf } from '../src/audio/cries';
import { hushEntry, playCry } from '../src/audio/dexVoice';
import { useSettingsStore } from '../src/state/settings';

const manifest = readFileSync(resolve(__dirname, '../public/audio/manifest.json'), 'utf8');
const duck = SPECIES.find((s) => s.id === 'smellduck')!;

class FakeSource {
  buffer: unknown = null;
  readonly playbackRate = param();
  started = false;
  stops = 0;
  connect(n: unknown): unknown { return n; }
  start(): void { this.started = true; }
  stop(): void { this.stops++; }
}
function param() {
  return { value: 0, setValueAtTime() {}, linearRampToValueAtTime() {} };
}
class FakeContext {
  /** the Dex opens one and keeps it */
  static made: FakeContext | null = null;
  state = 'suspended';
  currentTime = 0;
  destination = {};
  readonly sources: FakeSource[] = [];
  readonly gains: { gain: { value: number }; disconnected: boolean }[] = [];
  constructor() { FakeContext.made = this; }
  async resume(): Promise<void> { this.state = 'running'; }
  createBufferSource(): FakeSource { const s = new FakeSource(); this.sources.push(s); return s; }
  createBiquadFilter() { return { type: '', frequency: param(), Q: param(), gain: param(), connect: (n: unknown) => n }; }
  createGain() { const g = { gain: param(), disconnected: false, connect: (n: unknown) => n, disconnect() { this.disconnected = true; } }; this.gains.push(g); return g; }
  async decodeAudioData(): Promise<{ duration: number }> { return { duration: 1 }; }
}

const fetched: string[] = [];
const sfxAt = (sfx: number): void => useSettingsStore.setState((s) => ({ audio: { ...s.audio, master: 1, sfx } }));

beforeEach(() => {
  FakeContext.made?.sources.splice(0);
  FakeContext.made?.gains.splice(0);
  fetched.length = 0;
  vi.stubGlobal('AudioContext', FakeContext);
  vi.stubGlobal('fetch', async (url: string) => {
    fetched.push(url);
    return url.includes('manifest') ? new Response(manifest, { headers: { 'content-type': 'application/json' } }) : new Response(new Uint8Array(8));
  });
});
afterEach(() => {
  hushEntry();
  vi.unstubAllGlobals();
});

describe('playCry', () => {
  it('answers false when muted and without audio (first: the Dex has no context yet)', async () => {
    sfxAt(0);
    expect(await playCry(duck)).toBe(false);
    sfxAt(1);
    vi.stubGlobal('AudioContext', undefined);
    expect(await playCry(duck)).toBe(false);
  });

  it('plays every layer of the recipe, each from its own file', async () => {
    sfxAt(0.5);
    expect(await playCry(duck)).toBe(true);
    const ctx = FakeContext.made!;
    expect(ctx.sources.filter((s) => s.started)).toHaveLength(cryOf(duck).layers.length);
    for (const { id } of cryOf(duck).layers) expect(fetched.some((u) => u.includes(`/${id}_`)), id).toBe(true);
    expect(ctx.gains[0]!.gain.value).toBeCloseTo(0.25, 6);
  });

  it('stops when hushed, and a cry that was still loading never starts', async () => {
    sfxAt(1);
    await playCry(duck);
    const ctx = FakeContext.made!;
    const before = ctx.sources.map((s) => s.stops);
    hushEntry();
    expect(ctx.sources.map((s) => s.stops)).toEqual(before.map((n) => n + 1));
    expect(ctx.gains[0]!.disconnected).toBe(true);
    const late = playCry(duck);
    hushEntry();
    expect(await late).toBe(false);
    expect(ctx.sources).toHaveLength(cryOf(duck).layers.length);
  });
});
