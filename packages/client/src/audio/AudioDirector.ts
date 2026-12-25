/**
 * SPEC §20.7 — AudioDirector: the WebAudio graph (§20.7.1), the mixer (§20.7.2) and the director surface (§20.7.3).
 *
 *   stems → stem gain → theme door → music ─────────────────┐
 *   sfx → voice gain → air → panner ──────┬→ sfx ───────────┼→ master → compressor → destination
 *                                         └→ reverb send → convolver(zone IR) → sfx
 *   ui → ui ────────────────────────────────────────────────┤
 *   ui_stinger_* → stinger (the music slider) → world music ┤
 *   bed + layers (ambience.ts) → world (Surroundings) ──────┘
 *
 * A cutscene (`scene`, sceneAudio.ts) has its own music and voice buses into master, and two gains (world music, world
 * sfx) that take the graph above down while it runs. The voice bus follows the settings' `voices` slider by itself.
 *
 * The context is created on the first user gesture (pointerdown / keydown, once) and resumed; a gesture made before the
 * director existed counts too (unlock.ts). Before that every `play()` is a no-op.
 * SILENT PATH: with no manifest (`public/audio/manifest.json` absent: the pipeline has not run)
 * the director keeps every piece of state (theme, threat, night, duck, bus gains, reverb zone) and answers every call,
 * but fetches and plays nothing. Stems loop by double-scheduling two sources 200 ms ahead of the loop point (never
 * `loop = true`), all four of a theme started at the same `currentTime + 0.05`. A new theme shuts the door on the old one,
 * stops it, and opens again when its own files are there. A file that does not come is asked for again after a wait that
 * grows (`MIXER.refetch`). Voices: 24, per-id cooldown 40 ms,
 * per-id concurrency ≤ 4, a number per group (`MIXER.groups`); a full table gives up its least important, then its quietest
 * voice, never for a sound that matters less. What would arrive too soft to hear is not started. A sound whose file is still
 * on its way plays when it lands within a quarter of a second (`preload` asks for it before). `step()` runs per fixed step (ramps are
 * WebAudio automation; step does voice GC and loop scheduling) and allocates nothing.
 */
import { sameMood } from '../battle/mood';
import type { BattleMood } from '../battle/mood';
import { rumbleFor } from '../pad/rumble';
import { useSettingsStore } from '../state/settings';
import { createAmbience } from './ambience';
import type { Ambience } from './ambience';
import { FLAT_Q_DB, playLayer } from './layers';
import type { SoundLayer } from './layers';
import type { AudioManifest, DerivedStem, StemRef } from './manifest';
import { MIXER, airLowpassHz, dbToGain, distanceDb, nightGain, perceptual, sceneMusicGain } from './mixer';
import type { PlayOpts, SoundGroup } from './playOpts';
import { createSceneAudio } from './sceneAudio';
import type { SceneAudio, SceneNodes } from './sceneAudio';
import { newAudioContext, releaseAudioContext, unlockedAudioContext, wakeAudioContext } from './unlock';

export type { SceneAudio, SceneClipRef, SceneMusic, SceneVoice, StemGains } from './sceneAudio';

export type { Ambience } from './ambience';
export type { PlayOpts } from './playOpts';

/** `voice`: recorded cutscene lines (the browser's speech synthesis does not run through the graph); `world`: the surroundings */
export type Bus = 'master' | 'music' | 'sfx' | 'ui' | 'voice' | 'world';
export type ReverbKind = 'outdoor' | 'plaza' | 'interior' | 'cave';
export interface Vec3 { readonly x: number; readonly y: number; readonly z: number }

export interface AudioDirector {
  init(manifest: AudioManifest | null): Promise<void>;
  setTheme(themeId: string, crossfadeMs: number): void;
  setThreat(on: boolean): void;
  setNight(t01: number): void;
  setHarvested(on: boolean): void;
  /** Music that follows the battle: the player's side's hp band and Majin / Tenjin form (null: no battle, neutral). */
  setBattleMood(mood: BattleMood | null): void;
  duck(on: boolean): void;
  /** `opts`: a rate (played faster and higher: a bell's note), or more to say about it (`PlayOpts`); a sound at another rate counts as another sound. */
  play(sfxId: string, at: Vec3 | null, opts?: number | PlayOpts): void;
  /** Several layers that are one sound (a cry): they share a place, a priority and a group, and count as one. */
  playLayers(layers: readonly SoundLayer[], at: Vec3 | null, opts?: PlayOpts): void;
  /** Lets go of what still sounds under `key`: the moment it belonged to was passed over. */
  stop(key: string): void;
  /** Asks for the files of these ids, so that the first time is heard too. */
  preload(sfxIds: readonly string[]): void;
  /** Everything but the sound that is awaited holds its breath (an orb that wobbles), until it is let go. */
  hush(on: boolean): void;
  setListener(x: number, y: number, z: number, fx: number, fy: number, fz: number): void;
  setBus(bus: Bus, gain01: number): void;
  setReverbZone(kind: ReverbKind): void;
  step(): void;
  suspend(): void;
  resume(): void;
  // ---- additions ----
  /** The sound of an in-engine cutscene: score, stingers, voices. */
  readonly scene: SceneAudio;
  /** What the place itself sounds like: a bed and looped layers. */
  readonly ambience: Ambience;
  /** Arms context creation on the first pointerdown / keydown of `target`; at once when the app had its gesture. */
  armOnGesture(target: Pick<Window, 'addEventListener' | 'removeEventListener'>): void;
  /** Theme id of a zone (manifest.zoneThemes) or the biome name. */
  themeFor(zoneId: string, biome: string): string;
  readonly state: DirectorState;
  dispose(): void;
}

export interface DirectorState {
  readonly silent: boolean;
  readonly contextReady: boolean;
  readonly theme: string | null;
  readonly threat: boolean;
  readonly night: number;
  readonly harvested: boolean;
  /** the battle's mood (null outside a battle) */
  readonly mood: BattleMood | null;
  readonly ducked: boolean;
  readonly reverb: ReverbKind;
  readonly buses: Readonly<Record<Bus, number>>;
  readonly voices: number;
  /** the most voices at once so far */
  readonly peak: number;
  readonly played: number;
  readonly dropped: number;
}

/** `db`: how loud it arrives (its gain and its distance); `priority`, `group`: `PlayOpts` */
interface Voice { id: string; src: AudioBufferSourceNode | null; gain: GainNode | null; panner: AudioNode | null; air: AudioNode | null; endsAt: number; db: number; priority: number; group: string; live: boolean; startedAt: number }

interface StemPlayer {
  readonly gain: GainNode;
  buffer: AudioBuffer | null;
  loopStart: number;
  loopEnd: number;
  /** context time the current iteration's loop end falls on */
  nextAt: number;
  scheduled: boolean;
  /** the theme that plays has this layer, or it is on its way (`joinStem`) */
  asked: boolean;
}

const NO_OPTS: PlayOpts = Object.freeze({});

export const STEMS = ['base', 'threat', 'biome', 'night'] as const;
export type StemName = (typeof STEMS)[number];

/** The music low-pass: the lower of a harvested zone's and a Majin form's (open otherwise). */
export function musicLowpassHz(harvested: boolean, mood: BattleMood | null): number {
  const harvestHz = harvested ? MIXER.harvestLowpass.hz : 22050;
  const majinHz = mood?.form === 'majin' ? MIXER.battleMood.majin.lowpassHz : 22050;
  return Math.min(harvestHz, majinHz);
}

/**
 * A stem's level: base and biome full, threat with the threat flag, night by the time of day (none once harvested),
 * then the battle's mood (MIXER.battleMood): low hp thins the biome stem, critical drops it and thins the base under a
 * louder threat, a Majin form swells the threat, a Tenjin form the biome stem.
 */
export function stemLevel(name: (typeof STEMS)[number], s: { readonly threat: boolean; readonly night: number; readonly harvested: boolean; readonly mood: BattleMood | null }): number {
  const bm = MIXER.battleMood;
  const m = s.mood;
  let g: number;
  switch (name) {
    case 'base':
      g = 1;
      break;
    case 'biome':
      g = 1;
      break;
    case 'threat':
      g = s.threat ? 1 : 0;
      break;
    case 'night':
      return s.harvested ? 0 : nightGain(s.night);
  }
  if (m === null || g === 0) return g;
  if (m.hp === 'low' && name === 'biome') g *= bm.low.biome;
  if (m.hp === 'critical') {
    if (name === 'base') g *= bm.critical.base;
    if (name === 'biome') g *= bm.critical.biome;
    if (name === 'threat') g *= bm.critical.threat;
  }
  if (m.form === 'majin' && name === 'threat') g *= bm.majin.threat;
  if (m.hall === 'held' && name === 'threat') g *= bm.held.threat;
  if (m.hall === 'turned' && (name === 'threat' || name === 'base')) g *= bm.turned[name];
  if (m.form === 'tenjin' && name === 'biome' && m.hp !== 'critical') g *= bm.tenjin.biome;
  return g;
}

export function createAudioDirector(opts: { readonly createContext?: () => AudioContext | null } = {}): AudioDirector {
  let manifest: AudioManifest | null = null;
  let ctx: AudioContext | null = null;
  let armed: { target: Pick<Window, 'addEventListener' | 'removeEventListener'>; fn: () => void } | null = null;
  // graph
  let master: GainNode | null = null;
  let music: GainNode | null = null;
  let sfxBus: GainNode | null = null;
  let uiBus: GainNode | null = null;
  let reverbSend: GainNode | null = null;
  let convolver: ConvolverNode | null = null;
  let duckGain: GainNode | null = null;
  let lowpass: BiquadFilterNode | null = null;
  let sceneNodes: SceneNodes | null = null;
  let worldBus: GainNode | null = null;
  let stingerBus: GainNode | null = null;
  let ambienceIn: GainNode | null = null;
  let hushMusic: GainNode | null = null;
  /** After the stems' own gains, which follow the night, danger and the battle at all times: only this says whether the theme is heard. */
  let themeDoor: GainNode | null = null;
  let doorOpen = false;
  const irs = new Map<ReverbKind, AudioBuffer>();
  const stems = new Map<StemName, StemPlayer>();
  /** what each stem plays now (a loop and the next one queued behind it): a new theme stops the old one's, they share its gain */
  const themeSources = new Set<AudioBufferSourceNode>();
  const buffers = new Map<string, Promise<AudioBuffer | null>>();
  const decoded = new Map<string, AudioBuffer>();
  const lastPlayed = new Map<string, number>();
  const voices: Voice[] = [];
  for (let i = 0; i < MIXER.voices; i++) voices.push({ id: '', src: null, gain: null, panner: null, air: null, endsAt: 0, db: 0, priority: 0, group: '', live: false, startedAt: 0 });
  const roundRobin = new Map<string, number>();
  let useFallback = false;
  let listenerX = 0;
  let listenerZ = 0;
  let listenerY = 0;
  /** bumped per startTheme call: only the latest call starts sources (the first gesture reaches startTheme twice, via ensureContext and init) */
  let themeGen = 0;
  /** when the theme that plays was started (context time); null while its layers are on their way */
  let themeAt: number | null = null;
  /** the old theme on its way out: the next one starts when this fires */
  let swap: ReturnType<typeof setTimeout> | undefined;
  /** files that did not come: how often in a row, and until when they are not asked for again (context time) */
  const missed = new Map<string, { readonly times: number; readonly until: number }>();

  const st = {
    silent: true, contextReady: false, theme: null as string | null, threat: false, night: 0, harvested: false, mood: null as BattleMood | null, ducked: false,
    reverb: 'outdoor' as ReverbKind, buses: { master: 1, music: 1, sfx: 1, ui: 1, voice: 1, world: 1 } as Record<Bus, number>, voices: 0, peak: 0, played: 0, dropped: 0,
  };

  const now = (): number => (ctx !== null ? ctx.currentTime : 0);
  const ramp = (p: AudioParam, v: number, ms: number): void => {
    if (ctx === null) return;
    const t = ctx.currentTime;
    p.cancelScheduledValues(t);
    p.setValueAtTime(p.value, t);
    p.linearRampToValueAtTime(v, t + Math.max(0.001, ms / 1000));
  };

  function makeIr(c: AudioContext, seconds: number): AudioBuffer {
    const len = Math.max(1, Math.floor(c.sampleRate * seconds));
    const buf = c.createBuffer(2, len, c.sampleRate);
    let seed = 0x9e3779b9;
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        seed = (seed * 1664525 + 1013904223) >>> 0; // deterministic LCG white noise
        const n = (seed / 0xffffffff) * 2 - 1;
        d[i] = n * Math.exp((-6.9 * i) / len); // −60 dB at the end
      }
    }
    return buf;
  }

  function buildGraph(c: AudioContext): void {
    master = c.createGain();
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = MIXER.compressor.threshold;
    comp.knee.value = MIXER.compressor.knee;
    comp.ratio.value = MIXER.compressor.ratio;
    comp.attack.value = MIXER.compressor.attack;
    comp.release.value = MIXER.compressor.release;
    master.connect(comp).connect(c.destination);
    duckGain = c.createGain();
    music = c.createGain();
    lowpass = c.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.value = 22050;
    lowpass.Q.value = MIXER.harvestLowpass.q;
    const worldMusic = c.createGain();
    hushMusic = c.createGain();
    lowpass.connect(music).connect(duckGain).connect(hushMusic).connect(worldMusic).connect(master);
    sfxBus = c.createGain();
    sfxBus.connect(master);
    const worldSfx = c.createGain();
    worldSfx.connect(sfxBus);
    const sceneMusic = c.createGain();
    const musicDuck = c.createGain();
    sceneMusic.connect(musicDuck).connect(master);
    const voice = c.createGain();
    voice.connect(master);
    worldBus = c.createGain();
    worldBus.connect(master);
    ambienceIn = c.createGain();
    ambienceIn.connect(worldBus);
    sceneNodes = { music: sceneMusic, musicDuck, voice, sfx: sfxBus, worldMusic, worldSfx, worldAmbience: ambienceIn };
    uiBus = c.createGain();
    uiBus.connect(master);
    stingerBus = c.createGain();
    stingerBus.connect(worldMusic);
    reverbSend = c.createGain();
    convolver = c.createConvolver();
    reverbSend.connect(convolver).connect(worldSfx);
    for (const k of ['outdoor', 'plaza', 'interior', 'cave'] as const) irs.set(k, makeIr(c, MIXER.irSeconds[k]));
    themeDoor = c.createGain();
    themeDoor.gain.value = 0;
    themeDoor.connect(lowpass);
    for (const name of STEMS) {
      const g = c.createGain();
      g.gain.value = 0;
      g.connect(themeDoor);
      stems.set(name, { gain: g, buffer: null, loopStart: 0, loopEnd: 0, nextAt: 0, scheduled: false, asked: false });
    }
    applyBuses();
    applyReverb();
    applyHarvest();
    applyStemTargets(0);
  }

  function applyBuses(): void {
    if (ctx === null) return;
    master!.gain.value = MIXER.master * perceptual(st.buses.master);
    music!.gain.value = MIXER.music * perceptual(st.buses.music);
    sfxBus!.gain.value = MIXER.sfx * perceptual(st.buses.sfx);
    uiBus!.gain.value = MIXER.ui * perceptual(st.buses.ui);
    worldBus!.gain.value = MIXER.world * perceptual(st.buses.world);
    stingerBus!.gain.value = MIXER.stinger * sceneMusicGain(st.buses.music);
    sceneNodes!.music.gain.value = MIXER.music * sceneMusicGain(st.buses.music);
    sceneNodes!.voice.gain.value = MIXER.voice * perceptual(st.buses.voice);
  }
  function applyReverb(): void {
    if (ctx === null) return;
    reverbSend!.gain.value = MIXER.reverbSend[st.reverb];
    convolver!.buffer = irs.get(st.reverb) ?? null;
  }
  function applyHarvest(ms = 400): void {
    if (ctx === null) return;
    ramp(lowpass!.frequency, musicLowpassHz(st.harvested, st.mood), ms);
  }
  function stemTarget(name: StemName): number {
    return stemLevel(name, st);
  }
  function applyStemTargets(ms: number): void {
    if (ctx === null) return;
    for (const name of STEMS) {
      ramp(stems.get(name)!.gain.gain, stemTarget(name), ms);
      joinStem(name);
    }
  }

  function ensureContext(): void {
    if (ctx !== null) return;
    const make = opts.createContext ?? (() => unlockedAudioContext() ?? newAudioContext());
    ctx = make();
    if (ctx === null) return;
    buildGraph(ctx);
    st.contextReady = true;
    void ctx.resume().catch(() => undefined);
    if (typeof document !== 'undefined') {
      const probe = document.createElement('audio');
      useFallback = probe.canPlayType('audio/webm; codecs=opus') === '';
    }
    if (st.theme !== null) startTheme(st.theme, 0);
    scene.refresh();
    ambience.refresh();
    if (manifest !== null) for (const id of wanted) preloadId(id);
  }

  const waits = (url: string): boolean => now() < (missed.get(url)?.until ?? 0);

  async function load(c: AudioContext, url: string): Promise<AudioBuffer | null> {
    try {
      const res = await fetch(url, { priority: 'low' } as RequestInit);
      return res.ok ? await c.decodeAudioData(await res.arrayBuffer()) : null;
    } catch (_e) {
      return null; // no network, or a file cut short
    }
  }

  /**
   * The decoded file, or null: it did not come. That is not kept: who still wants it asks again, and is told null until its wait is over.
   * `atOnce`: do not wait (a scene asks once for a line, not eight times a second).
   */
  function fetchBuffer(url: string, atOnce = false): Promise<AudioBuffer | null> {
    const hit = buffers.get(url);
    if (hit !== undefined) return hit;
    if (ctx === null || (!atOnce && waits(url))) return Promise.resolve(null);
    const p = load(ctx, url).then((buf) => {
      if (buf !== null) {
        decoded.set(url, buf);
        missed.delete(url);
        return buf;
      }
      const times = (missed.get(url)?.times ?? 0) + 1;
      missed.set(url, { times, until: now() + Math.min(MIXER.refetch.maxS, MIXER.refetch.firstS * 2 ** (times - 1)) });
      if (buffers.get(url) === p) buffers.delete(url);
      return null;
    });
    buffers.set(url, p);
    return p;
  }

  const urlOf = (r: { readonly url: string; readonly urlFallback: string }): string => (useFallback ? r.urlFallback : r.url);

  function stemSource(p: StemPlayer): AudioBufferSourceNode {
    const src = ctx!.createBufferSource();
    src.buffer = p.buffer;
    src.connect(p.gain);
    themeSources.add(src);
    src.onended = () => { themeSources.delete(src); src.disconnect(); };
    return src;
  }

  /** Ends what plays. */
  function stopTheme(): void {
    for (const s of themeSources) s.stop();
    for (const p of stems.values()) {
      p.buffer = null;
      p.nextAt = 0;
    }
    doorOpen = false;
  }

  /** The theme that starts at `at` comes in over `ms`. */
  function openDoor(at: number, ms: number): void {
    if (ctx === null) return;
    doorOpen = true;
    const g = themeDoor!.gain;
    g.cancelScheduledValues(ctx.currentTime);
    g.setValueAtTime(0, at);
    g.linearRampToValueAtTime(1, at + Math.max(0.001, ms / 1000));
  }

  function startTheme(themeId: string, fadeMs: number): void {
    if (ctx === null || manifest === null) return;
    const theme = manifest.themes[themeId];
    if (theme === undefined) return;
    const gen = ++themeGen;
    // tolerate a theme that ships fewer than four layers: an absent layer simply stays silent
    const refs: Partial<Record<StemName, StemRef>> = theme.stems;
    const derived = theme.derived ?? [];
    // a layer nobody hears yet stays on the server until it is wanted: `threat` out in the world, `night` by day (0.4 MB each)
    themeAt = null;
    for (const n of STEMS) stems.get(n)!.asked = n === 'base' || stemTarget(n) > 0;
    void Promise.all(STEMS.map((n) => {
      const r = refs[n];
      return r !== undefined && stems.get(n)!.asked ? fetchBuffer(urlOf(r)) : Promise.resolve(null);
    })).then((bufs) => {
      if (ctx === null || st.theme !== themeId || gen !== themeGen) return;
      const at = ctx.currentTime + MIXER.startOffsetS;
      themeAt = at;
      stopTheme();
      keepTheme(themeId);
      const baseLoaded = (bufs[0] ?? null) !== null;
      STEMS.forEach((n, i) => {
        const p = stems.get(n)!;
        const r = refs[n];
        // a layer derived from base (CC0 ingest) is a filtered copy meant to sit under it: never play it alone
        const orphan = n !== 'base' && !baseLoaded && derived.includes(n);
        p.buffer = r !== undefined && !orphan ? (bufs[i] ?? null) : null;
        p.loopStart = r?.loopStartSec ?? 0;
        p.loopEnd = r !== undefined && r.loopEndSec > r.loopStartSec ? r.loopEndSec : (p.buffer?.duration ?? 0);
        p.scheduled = false;
        p.asked = p.buffer !== null;        // what did not come joins later (`step`)
        if (p.buffer !== null) {
          stemSource(p).start(at, 0, p.loopEnd);
          p.nextAt = at + p.loopEnd;
          if (!doorOpen) openDoor(at, fadeMs);
        }
      });
      for (const n of STEMS) joinStem(n);   // wanted while the others were on their way
    });
  }

  /** Decoded themes, the last played at the end: the ones left behind go (a walk through all the zones kept half a gigabyte). */
  const themesKept: string[] = [];
  function keepTheme(themeId: string): void {
    const i = themesKept.indexOf(themeId);
    if (i >= 0) themesKept.splice(i, 1);
    themesKept.push(themeId);
    while (themesKept.length > MIXER.keepThemes + 1) {
      const refs = manifest?.themes[themesKept.shift()!]?.stems as Partial<Record<StemName, StemRef>> | undefined;
      for (const n of STEMS) {
        const r = refs?.[n];
        if (r !== undefined) forget(urlOf(r));
      }
    }
  }

  /** Fetches a layer that is to be heard now and lets it in where it would be had it started with the others. */
  function joinStem(name: StemName): void {
    if (ctx === null || manifest === null || themeAt === null || stemTarget(name) <= 0) return;
    const p = stems.get(name)!;
    if (p.asked) return;
    const theme = st.theme === null ? undefined : manifest.themes[st.theme];
    const r = (theme?.stems as Partial<Record<StemName, StemRef>> | undefined)?.[name];
    if (r === undefined || waits(urlOf(r)) || (theme?.derived?.includes(name as DerivedStem) === true && stems.get('base')!.buffer === null)) return;
    p.asked = true;
    const gen = themeGen;
    void fetchBuffer(urlOf(r)).then((buf) => {
      if (ctx === null || gen !== themeGen || themeAt === null) return;
      if (buf === null) {
        p.asked = false;
        return;
      }
      p.buffer = buf;
      p.loopStart = r.loopStartSec;
      p.loopEnd = r.loopEndSec > r.loopStartSec ? r.loopEndSec : buf.duration;
      const at = ctx.currentTime + MIXER.startOffsetS;
      const played = at - themeAt;
      const from = played < p.loopEnd ? played : p.loopStart + ((played - p.loopEnd) % (p.loopEnd - p.loopStart));
      stemSource(p).start(at, from, p.loopEnd - from);
      p.nextAt = at + p.loopEnd - from;
      if (!doorOpen) openDoor(at, MIXER.battleSwapMs);
    });
  }

  /** Double-scheduling: the next iteration from loopStart is queued 200 ms before the current one ends. */
  function scheduleLoops(): void {
    if (ctx === null) return;
    const t = ctx.currentTime;
    for (const name of STEMS) {
      const p = stems.get(name)!;
      if (p.buffer === null || p.nextAt <= 0) continue;
      if (p.nextAt - t > MIXER.scheduleAheadS) continue;
      const span = p.loopEnd - p.loopStart;
      if (!(span > 0)) continue;
      const src = stemSource(p); // alloc-ok: one source per stem per 16–64 s loop
      // no step for a while (a scene that stops the world's clock): pick the loop up where it would be by now
      const late = p.nextAt < t ? (t - p.nextAt) % span : 0;
      const at = Math.max(p.nextAt, t);
      src.start(at, p.loopStart + late, span - late);
      p.nextAt = at + span - late;
    }
  }

  function freeVoice(v: Voice): void {
    try {
      v.src?.stop();
    } catch (_e) {
      // already stopped
    }
    v.src?.disconnect();
    v.gain?.disconnect();
    v.air?.disconnect();
    v.panner?.disconnect();
    v.src = null;
    v.gain = null;
    v.air = null;
    v.panner = null;
    v.live = false;
    v.id = '';
  }

  const forget = (url: string): void => {
    buffers.delete(url);
    decoded.delete(url);
  };

  /** asked for before there was a context or a manifest */
  const wanted = new Set<string>();
  function preloadId(id: string): void {
    for (const c of manifest?.sfx[id]?.clips ?? []) void fetchBuffer(urlOf(c));
  }

  /** Fades out whatever sounds under `key` (the slots are free a moment later). */
  function letGo(key: string): void {
    const t = now();
    for (const v of voices) {
      if (!v.live || v.id !== key || v.gain === null) continue;
      const g = v.gain.gain;
      if (typeof g.cancelAndHoldAtTime === 'function') g.cancelAndHoldAtTime(t);
      else g.cancelScheduledValues(t);
      g.setTargetAtTime(0, t, 0.012);
      try {
        v.src?.stop(t + 0.07);
      } catch (_e) {
        // it was over
      }
      v.id = '';
      v.group = '';
      v.endsAt = t + 0.08;
    }
  }

  /** The cooldown and the count of a sound: whether another one may start. */
  function admitted(key: string, sfxId: string): boolean {
    const def = manifest?.sfx[sfxId];
    if (ctx === null || def === undefined) return false;
    if (now() - (lastPlayed.get(key) ?? -1e9) < MIXER.perIdCooldownMs / 1000) return false;
    let same = 0;
    for (const v of voices) if (v.live && v.id === key) same++;
    return same < Math.min(MIXER.perIdConcurrency, def.maxConcurrent > 0 ? def.maxConcurrent : MIXER.perIdConcurrency);
  }

  /** A voice for a sound that arrives at `db`: a free one, else that of the least important and then the softest; null when all of them matter more. */
  function voiceFor(key: string, db: number, priority: number, group: SoundGroup | null): Voice | null {
    let free: Voice | null = null;
    let worst: Voice | null = null;
    let worstOfGroup: Voice | null = null;
    let inGroup = 0;
    let joins = false;
    const under = (a: Voice, b: Voice | null): boolean => b === null || a.priority < b.priority || (a.priority === b.priority && a.db < b.db);
    for (const v of voices) {
      if (!v.live) {
        free ??= v;
        continue;
      }
      if (under(v, worst)) worst = v;
      if (group === null || v.group !== group) continue;
      if (v.id === key) joins = true;
      else if (under(v, worstOfGroup)) worstOfGroup = v;
      // the layers of one sound are one of the group: counted at the first of them
      let first = true;
      for (const o of voices) {
        if (o === v) break;
        if (o.live && o.id === v.id) { first = false; break; }
      }
      if (first) inGroup++;
    }
    const give = group !== null && !joins && inGroup >= MIXER.groups[group] ? worstOfGroup : free === null ? worst : null;
    if (give === null) return free;
    if (give.priority > priority || (give.priority === priority && give.db > db)) return null;
    // half a cry is no cry: one that has to go goes whole
    const gone = give.id;
    if (give === worstOfGroup) for (const v of voices) if (v.live && v.id === gone) freeVoice(v);
    if (give.live) freeVoice(give);
    return give;
  }

  /** `late`: it waited for its file. `admit`: the cooldown and the count of `key` are asked here (a layer's were asked for all of them). */
  function start(sfxId: string, at: Vec3 | null, o: PlayOpts, key: string, late: boolean, admit: boolean): void {
    if (ctx === null || manifest === null) return; // before the first gesture / silent path: a no-op
    const def = manifest.sfx[sfxId];
    if (def === undefined || def.clips.length === 0) return;
    if (admit && !admitted(key, sfxId)) return;
    const t = now();
    const rr = o.clip ?? roundRobin.get(sfxId) ?? 0;
    const url = urlOf(def.clips[rr % def.clips.length]!);
    const buf = decoded.get(url);
    if (buf === undefined) {
      if (late) return;
      if (admit) lastPlayed.set(key, t);
      if (o.clip === undefined) roundRobin.set(sfxId, rr + 1);
      const place = at === null ? null : { x: at.x, y: at.y, z: at.z }; // the caller's may be a scratch vector
      void fetchBuffer(url).then((b) => {
        if (b === null || now() - t > MIXER.lateS) st.dropped++;
        else start(sfxId, place, { ...o, clip: rr }, key, true, false);
      });
      return;
    }
    const stinger = sfxId.startsWith('ui_stinger_');
    const ui = def.bus === 'ui' || sfxId.startsWith('ui_');
    const placed = at !== null && !ui;
    const dist = placed ? Math.hypot(at.x - listenerX, at.y - listenerY, at.z - listenerZ) : 0;
    const priority = o.priority ?? 1;
    const db = def.gainDb + (o.gainDb ?? 0) + (placed ? distanceDb(dist) : 0);
    if (db < MIXER.inaudibleDb && priority < 2) return;
    const slot = voiceFor(key, db, priority, o.group ?? null);
    if (slot === null) {
      st.dropped++;
      return;
    }
    if (o.clip === undefined) roundRobin.set(sfxId, rr + 1);
    const ofPlace = o.bus === 'world';
    let out: AudioNode = stinger ? stingerBus! : ui ? uiBus! : ofPlace ? ambienceIn! : sceneNodes!.worldSfx;
    if (placed) {
      const p = ctx.createPanner();
      p.panningModel = MIXER.panner.panningModel;
      p.distanceModel = MIXER.panner.distanceModel;
      p.refDistance = MIXER.panner.refDistance;
      p.maxDistance = MIXER.panner.maxDistance;
      p.rolloffFactor = MIXER.panner.rolloffFactor;
      p.positionX.value = at.x;
      p.positionY.value = at.y;
      p.positionZ.value = at.z;
      p.connect(out);
      if (!ofPlace) p.connect(reverbSend!); // the room answers on the effects' slider
      slot.panner = p;
      out = p;
      const hz = airLowpassHz(dist);
      if (hz !== null) {
        const air = ctx.createBiquadFilter();
        air.type = 'lowpass';
        air.frequency.value = hz;
        air.Q.value = FLAT_Q_DB;
        air.connect(p);
        slot.air = air;
        out = air;
      }
    }
    const played = playLayer(ctx, buf, o, def.gainDb, out, t);
    slot.id = key;
    slot.src = played.src;
    slot.gain = played.gain;
    slot.db = db;
    slot.priority = priority;
    slot.group = o.group ?? '';
    slot.live = true;
    slot.startedAt = t;
    slot.endsAt = played.end + 0.02;
    if (admit) lastPlayed.set(key, t);
    st.played++;
    if (priority >= 3) ambience.makeRoom(played.end - t);
  }

  const ambience = createAmbience({ ctx: () => ctx, manifest: () => manifest, out: () => ambienceIn, urlOf, fetchBuffer, forget });

  const scene = createSceneAudio({
    ctx: () => ctx,
    manifest: () => manifest,
    nodes: () => sceneNodes,
    ramp,
    urlOf,
    fetchBuffer: (url) => fetchBuffer(url, true),
    known: (url) => buffers.has(url),
    decoded: (url) => decoded.get(url),
    forget,
    voicesAudible: () => st.buses.voice > 0 && st.buses.master > 0,
  });

  const director: AudioDirector = {
    get state() {
      return st;
    },

    scene: scene.api,
    ambience: ambience.api,

    async init(m) {
      manifest = m;
      st.silent = m === null;
      if (m !== null && ctx !== null) {
        // ui clips decode eagerly; music stems stream-decode per theme
        for (const [id, s] of Object.entries(m.sfx)) if (s.bus === 'ui') for (const c of s.clips) void fetchBuffer(urlOf(c)).then(() => id);
        if (st.theme !== null) startTheme(st.theme, 0);
        scene.refresh();
        ambience.refresh();
        for (const id of wanted) preloadId(id);
        wanted.clear();
      }
    },

    armOnGesture(target) {
      if (armed !== null || ctx !== null) return;
      const start = (): void => {
        ensureContext();
        if (manifest !== null) void director.init(manifest);
      };
      if (opts.createContext === undefined && unlockedAudioContext() !== null) return start();
      const fn = (): void => {
        target.removeEventListener('pointerdown', fn);
        target.removeEventListener('keydown', fn);
        armed = null;
        start();
      };
      armed = { target, fn };
      target.addEventListener('pointerdown', fn);
      target.addEventListener('keydown', fn);
    },

    themeFor(zoneId, biome) {
      return manifest?.zoneThemes[zoneId] ?? biome;
    },

    setTheme(themeId, crossfadeMs) {
      if (st.theme === themeId) return;
      st.theme = themeId;
      themeAt = null;
      themeGen++;                // what was still on its way for another theme stays out
      if (ctx === null || manifest === null) return;
      // the running stems go out and are ended; the new theme's come in together once their files are there
      ramp(themeDoor!.gain, 0, crossfadeMs);
      clearTimeout(swap);
      swap = setTimeout(() => {
        stopTheme();
        startTheme(themeId, crossfadeMs);
      }, crossfadeMs);
    },

    setThreat(on) {
      if (st.threat === on) return;
      st.threat = on;
      if (ctx === null) return;
      ramp(stems.get('threat')!.gain.gain, stemTarget('threat'), MIXER.threatRampMs);
      joinStem('threat');
    },

    setNight(t01) {
      st.night = t01;
      if (ctx === null) return;
      const g = stems.get('night')!.gain.gain;
      const v = stemTarget('night');
      if (Math.abs(g.value - v) > 0.002) g.setTargetAtTime(v, ctx.currentTime, 0.5);
      joinStem('night');
    },

    setHarvested(on) {
      if (st.harvested === on) return;
      st.harvested = on;
      applyHarvest();
      if (ctx === null) return;
      ramp(stems.get('night')!.gain.gain, stemTarget('night'), 400);
      joinStem('night');
    },

    setBattleMood(mood) {
      if (sameMood(st.mood, mood)) return;
      st.mood = mood;
      applyHarvest(MIXER.battleMood.rampMs);
      applyStemTargets(MIXER.battleMood.rampMs);
    },

    duck(on) {
      if (st.ducked === on) return;
      st.ducked = on;
      if (ctx === null) return;
      ramp(duckGain!.gain, on ? dbToGain(MIXER.duck.db) : 1, on ? MIXER.duck.attackMs : MIXER.duck.releaseMs);
    },

    play(sfxId, at, opts) {
      rumbleFor(sfxId); // a controller in hand shakes with it, also before the sound is unlocked
      const o = typeof opts === 'number' ? { rate: opts } : opts ?? NO_OPTS;
      const key = o.key ?? (o.rate === undefined || o.rate === 1 ? sfxId : `${sfxId}@${o.rate}`);
      if (o.cut === true) letGo(key);
      start(sfxId, at, o, key, false, true);
    },

    stop: letGo,

    playLayers(layers, at, opts = NO_OPTS) {
      const first = layers[0];
      if (first === undefined) return;
      const key = opts.key ?? first.id;
      if (opts.cut === true) letGo(key);
      // one sound: the cooldown and the count are its key's, not each layer's
      if (!admitted(key, first.id)) return;
      for (const l of layers) {
        const o = l.opts;
        start(l.id, at, {
          ...o, gainDb: (o.gainDb ?? 0) + (opts.gainDb ?? 0), delayS: (o.delayS ?? 0) + (opts.delayS ?? 0), rate: (o.rate ?? 1) * (opts.rate ?? 1),
          priority: opts.priority ?? o.priority ?? 1, ...(opts.group === undefined ? {} : { group: opts.group }),
        }, key, false, false);
      }
      lastPlayed.set(key, now());
    },

    preload(ids) {
      for (const id of ids) {
        if (ctx === null || manifest === null) wanted.add(id);
        else preloadId(id);
      }
    },

    hush(on) {
      ambience.api.hush(on);
      if (ctx === null) return;
      const h = MIXER.ambience.hush;
      hushMusic!.gain.setTargetAtTime(on ? dbToGain(h.musicDb) : 1, ctx.currentTime, (on ? h.attackS : h.releaseS) / 3);
    },

    setListener(x, y, z, fx, fy, fz) {
      // an AudioParam throws on a non-finite value; a camera that has not been posed yet keeps the last listener
      if (!Number.isFinite(x + y + z + fx + fy + fz)) return;
      listenerX = x;
      listenerY = y;
      listenerZ = z;
      if (ctx === null) return;
      const l = ctx.listener;
      if (l.positionX !== undefined) {
        l.positionX.value = x; l.positionY.value = y; l.positionZ.value = z;
        l.forwardX.value = fx; l.forwardY.value = fy; l.forwardZ.value = fz;
        l.upX.value = 0; l.upY.value = 1; l.upZ.value = 0;
      }
    },

    setBus(bus, gain01) {
      st.buses[bus] = Math.min(1, Math.max(0, gain01));
      applyBuses();
    },

    setReverbZone(kind) {
      if (st.reverb === kind) return;
      st.reverb = kind;
      applyReverb();
    },

    step() {
      if (ctx === null) return;
      const t = ctx.currentTime;
      let n = 0;
      for (let i = 0; i < voices.length; i++) {
        const v = voices[i]!;
        if (!v.live) continue;
        if (t >= v.endsAt) freeVoice(v);
        else n++;
      }
      st.voices = n;
      if (n > st.peak) st.peak = n;
      for (let i = 0; i < STEMS.length; i++) joinStem(STEMS[i]!); // one whose file did not come
      scheduleLoops();
      ambience.step();
    },

    suspend() {
      if (ctx !== null && ctx.state === 'running') void ctx.suspend().catch(() => undefined);
    },

    resume() {
      // not only 'suspended': iOS Safari says 'interrupted' after a call or a locked screen
      if (ctx !== null && ctx.state !== 'running' && ctx.state !== 'closed') wakeAudioContext(ctx);
    },

    dispose() {
      if (armed !== null) {
        armed.target.removeEventListener('pointerdown', armed.fn);
        armed.target.removeEventListener('keydown', armed.fn);
        armed = null;
      }
      offVoices();
      clearTimeout(swap);
      scene.dispose();
      ambience.dispose();
      for (const v of voices) if (v.live) freeVoice(v);
      if (ctx !== null) {
        releaseAudioContext(ctx);
        void ctx.close().catch(() => undefined);
      }
      ctx = null;
      st.contextReady = false;
    },
  };
  const offVoices = useSettingsStore.subscribe((s) => s.audio.voices, (v) => director.setBus('voice', v), { fireImmediately: true });
  return director;
}
