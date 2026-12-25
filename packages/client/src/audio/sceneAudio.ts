/**
 * The sound of an in-engine cutscene (`AudioDirector.scene`): a score made from single stems of the shipped themes,
 * stingers, recorded voices, and one switch that takes the world's sound away and gives it back.
 *
 *   stem source → clip gain ─┐
 *   ui stinger  → clip gain ─┴→ scene music → under-voice duck → master
 *   voice line  → clip gain ───→ voice ────────────────────────→ master
 *   sfx stinger → clip gain ───→ sfx (past the world's scene duck)
 *
 * The world is never stopped, only faded: its theme, threat, night and mood keep changing underneath, so `stopScene`
 * brings back whatever the zone plays by then, in phase. A scene that is paused holds its own sources (position kept)
 * and nothing else, so menus still sound. Loops are two queued sources, renewed as each one ends: they need no `step()`.
 *
 * Every call is safe without a manifest, a context or a file. Picture and subtitles must run on the scene's clock, not
 * on `ended`: a line that cannot play ends at once, and one in a suspended context ends when the context runs again.
 */
import type { StemName } from './AudioDirector';
import { EDGE_S } from './layers';
import type { AudioClipRef, AudioManifest, StemRef } from './manifest';
import { MIXER, dbToGain } from './mixer';

/** a url, or both encodings (the browser's one is chosen, like every other clip) */
export type SceneClipRef = string | (Pick<AudioClipRef, 'url' | 'urlFallback'> & { readonly durationSec?: number });
/** gain per stem, 0..4 (1 = as mastered; the derived stems sit 6 to 10 dB under base, so a lone one may want 2) */
export type StemGains = Readonly<Partial<Record<StemName, number>>>;

export interface SceneMusic {
  readonly themeId: string;
  /** the stems that sound; the others are silent */
  readonly stems: StemGains;
  /** fade in, and fade out of the music before it */
  readonly fadeMs: number;
}

export interface SceneVoice {
  /** the line's length; 0 until it is known (preload it, or pass a ref with `durationSec`) */
  readonly durationMs: number;
  /** loudness of the recording right now, 0..1, for mouths (independent of the volume sliders) */
  level(): number;
  stop(): void;
  /** resolves at the end, on stop, on stopScene, and at once when the line cannot play; never rejects */
  readonly ended: Promise<void>;
}

export interface SceneAudio {
  readonly running: boolean;
  readonly paused: boolean;
  /** Takes the world's music out and ducks its sfx. playMusic and playVoice do it too; call it for a silent opening. */
  begin(fadeMs?: number): void;
  /** the clips of a theme's stems (all of them by default), for `preload` */
  themeClips(themeId: string, stems?: readonly StemName[]): readonly AudioClipRef[];
  /** the clips of an sfx id, for `preload` */
  stingerClips(sfxId: string): readonly AudioClipRef[];
  /** Resolves when all are decoded or have failed. Without a context yet it resolves at once and loads nothing. */
  preload(clips: readonly SceneClipRef[]): Promise<void>;
  /** Starts (or crossfades to) a theme; the same theme only changes its stems. */
  playMusic(music: SceneMusic): void;
  /** Ramps the named stems; the others keep their level. A stem not yet playing joins in phase. */
  setSceneStems(gains: StemGains, ms: number): void;
  /** Plays an sfx id once, waiting for it to decode; false when it could not. Also works outside a scene. */
  playStinger(sfxId: string): Promise<boolean>;
  playVoice(clip: SceneClipRef): SceneVoice;
  /** Holds the scene's music, voices and stingers where they are. */
  pause(): void;
  resume(): void;
  /** Ends the scene: its sound fades out, the world's comes back. */
  stopScene(fadeMs: number): void;
}

/** The director's side: the context, the clip cache and the nodes the scene plays into. */
export interface SceneAudioDeps {
  readonly ctx: () => AudioContext | null;
  readonly manifest: () => AudioManifest | null;
  readonly nodes: () => SceneNodes | null;
  readonly ramp: (p: AudioParam, v: number, ms: number) => void;
  readonly urlOf: (r: { readonly url: string; readonly urlFallback: string }) => string;
  readonly fetchBuffer: (url: string) => Promise<AudioBuffer | null>;
  /** requested before (decoded, on its way, or failed) */
  readonly known: (url: string) => boolean;
  readonly decoded: (url: string) => AudioBuffer | undefined;
  readonly forget: (url: string) => void;
  /** the voice slider and master are up */
  readonly voicesAudible: () => boolean;
}

export interface SceneNodes {
  readonly music: GainNode;
  /** after `music`: down while a line is spoken */
  readonly musicDuck: GainNode;
  readonly voice: GainNode;
  readonly sfx: GainNode;
  readonly worldMusic: GainNode;
  readonly worldSfx: GainNode;
  /** the surroundings: softer behind a scene, never gone (a scene in a wood is still in a wood) */
  readonly worldAmbience: GainNode;
}

export interface SceneAudioControl {
  readonly api: SceneAudio;
  /** the context or the manifest has just arrived: catches up with a scene that is already running */
  refresh(): void;
  dispose(): void;
}

interface Source { readonly src: AudioBufferSourceNode; readonly env: GainNode }

interface Clip {
  readonly buffer: AudioBuffer;
  readonly gain: GainNode;
  /** null: plays once */
  readonly loop: { readonly start: number; readonly end: number } | null;
  /** buffer position `from` sounds at context time `at` (held: `from` is where it stopped) */
  at: number;
  from: number;
  held: boolean;
  /** when the next loop iteration starts */
  nextAt: number;
  sources: Source[];
  readonly onEnd: () => void;
}

interface Line { clip: Clip | null; finish(): void }

const noop = (): void => undefined;
const clampGain = (g: number | undefined): number => (g !== undefined && Number.isFinite(g) ? Math.min(MIXER.scene.maxStemGain, Math.max(0, g)) : 0);

export function createSceneAudio(d: SceneAudioDeps): SceneAudioControl {
  let running = false;
  let paused = false;
  /** bumped by stopScene: what was still loading for the old scene never starts */
  let sceneGen = 0;
  let musicGen = 0;
  let wanted: { themeId: string; stems: Partial<Record<StemName, number>>; fadeMs: number } | null = null;
  let music: { readonly themeId: string; readonly clips: Map<StemName, Clip> } | null = null;
  const stingers = new Set<Clip>();
  const lines = new Set<Line>();
  const roundRobin = new Map<string, number>();
  /** decoded bytes of the clips this module brought into the cache, oldest load first */
  const owned = new Map<string, number>();

  // ---- clips ----
  function addSource(c: Clip, ctx: AudioContext, at: number, from: number, fadeIn: boolean): void {
    const src = ctx.createBufferSource();
    const env = ctx.createGain();
    src.buffer = c.buffer;
    src.connect(env);
    env.connect(c.gain);
    const s: Source = { src, env };
    if (fadeIn) {
      env.gain.value = 0;
      d.ramp(env.gain, 1, MIXER.scene.holdMs);
    } else if (c.loop === null) {
      // a loop's next turn has to meet the last one; anything else begins softly (`EDGE_S`)
      env.gain.setValueAtTime(0, at);
      env.gain.linearRampToValueAtTime(1, at + EDGE_S);
    }
    src.onended = () => {
      env.disconnect();
      c.sources = c.sources.filter((x) => x !== s);
      if (c.loop !== null) queueLoop(c);
      else c.onEnd();
    };
    if (c.loop !== null) {
      src.start(at, from, c.loop.end - from);
      c.nextAt = at + c.loop.end - from;
    } else {
      src.start(at, from);
    }
    c.sources.push(s);
  }

  /** The iteration after the last one queued. */
  function queueLoop(c: Clip): void {
    const ctx = d.ctx();
    if (ctx !== null && c.loop !== null) addSource(c, ctx, c.nextAt, c.loop.start, false);
  }

  function run(c: Clip, at: number, fadeIn: boolean): void {
    const ctx = d.ctx();
    if (ctx === null) return;
    c.held = false;
    c.at = at;
    addSource(c, ctx, at, c.from, fadeIn);
    queueLoop(c);
  }

  function createClip(buffer: AudioBuffer, out: GainNode, level: number, loop: Clip['loop'], onEnd: () => void): Clip {
    const gain = d.ctx()!.createGain();
    gain.gain.value = level;
    gain.connect(out);
    return { buffer, gain, loop, at: 0, from: 0, held: true, nextAt: 0, sources: [], onEnd };
  }

  function positionAt(c: Clip, t: number): number {
    const pos = c.held ? c.from : c.from + Math.max(0, t - c.at);
    if (c.loop === null || pos < c.loop.end) return pos;
    return c.loop.start + ((pos - c.loop.end) % (c.loop.end - c.loop.start));
  }

  /** Stops the sources at `ms` from now; the clip does not end by it (`onEnd` stays quiet). */
  function silence(c: Clip, ms: number): void {
    const t = (d.ctx()?.currentTime ?? 0) + ms / 1000;
    for (const s of c.sources) {
      s.src.onended = () => s.env.disconnect();
      try {
        s.src.stop(t);
      } catch (_e) {
        // already stopped
      }
    }
    c.sources = [];
  }

  function kill(c: Clip, fadeMs: number): void {
    d.ramp(c.gain.gain, 0, fadeMs);
    silence(c, fadeMs);
  }

  function hold(c: Clip): void {
    if (c.held) return;
    c.from = positionAt(c, d.ctx()?.currentTime ?? 0);
    c.held = true;
    for (const s of c.sources) d.ramp(s.env.gain, 0, MIXER.scene.holdMs);
    silence(c, MIXER.scene.holdMs);
  }

  function* clips(): Generator<Clip> {
    if (music !== null) yield* music.clips.values();
    yield* stingers;
    for (const l of lines) if (l.clip !== null) yield l.clip;
  }

  // ---- the clip cache ----
  async function load(ref: SceneClipRef): Promise<AudioBuffer | null> {
    if (d.ctx() === null) return null;
    const url = typeof ref === 'string' ? ref : d.urlOf(ref);
    const own = owned.has(url) || !d.known(url);
    const buf = await d.fetchBuffer(url);
    if (buf === null) {
      d.forget(url); // the next scene that wants it tries again
    } else if (own) {
      owned.delete(url);
      owned.set(url, buf.length * buf.numberOfChannels * 4);
    }
    return buf;
  }

  /** Drops the oldest scene clips over the cap (what still sounds keeps its buffer). */
  function trim(): void {
    let total = 0;
    for (const b of owned.values()) total += b;
    for (const [url, b] of owned) {
      if (total <= MIXER.scene.cacheBytes) return;
      total -= b;
      owned.delete(url);
      d.forget(url);
    }
  }

  // ---- the world under the scene ----
  function applyWorld(ms: number): void {
    const n = d.nodes();
    if (n === null) return;
    d.ramp(n.worldMusic.gain, running ? 0 : 1, ms);
    d.ramp(n.worldSfx.gain, running ? dbToGain(MIXER.scene.worldSfxDb) : 1, ms);
    d.ramp(n.worldAmbience.gain, running ? dbToGain(MIXER.ambience.sceneDb) : 1, ms);
  }

  function duckMusic(): void {
    const n = d.nodes();
    if (n === null) return;
    let spoken = false;
    for (const l of lines) if (l.clip !== null) spoken = true;
    const on = spoken && d.voicesAudible();
    const v = MIXER.scene.underVoice;
    d.ramp(n.musicDuck.gain, on ? dbToGain(v.db) : 1, on ? v.attackMs : v.releaseMs);
  }

  // ---- music ----
  const stemRefs = (themeId: string): Partial<Record<StemName, StemRef>> => d.manifest()?.themes[themeId]?.stems ?? {};
  const soundingStems = (): StemName[] => (wanted === null ? [] : (Object.keys(wanted.stems) as StemName[]).filter((n) => clampGain(wanted!.stems[n]) > 0));

  function stemClip(ref: StemRef, buf: AudioBuffer, out: GainNode): Clip {
    const end = ref.loopEndSec > ref.loopStartSec ? Math.min(ref.loopEndSec, buf.duration) : buf.duration;
    const start = ref.loopStartSec < end ? ref.loopStartSec : 0;
    return createClip(buf, out, 0, { start, end }, noop);
  }

  function startMusic(): void {
    const m = wanted;
    if (m === null || d.ctx() === null || d.manifest() === null) return;
    const gen = ++musicGen;
    const refs = stemRefs(m.themeId);
    const names = soundingStems().filter((n) => refs[n] !== undefined);
    void Promise.all(names.map((n) => load(refs[n]!))).then((bufs) => {
      const ctx = d.ctx();
      const out = d.nodes();
      if (gen !== musicGen || ctx === null || out === null) return;
      if (music !== null) for (const c of music.clips.values()) kill(c, m.fadeMs);
      const next = { themeId: m.themeId, clips: new Map<StemName, Clip>() };
      music = next;
      const at = ctx.currentTime + MIXER.startOffsetS;
      names.forEach((n, i) => {
        const buf = bufs[i] ?? null;
        if (buf === null) return;
        const c = stemClip(refs[n]!, buf, out.music);
        next.clips.set(n, c);
        d.ramp(c.gain.gain, clampGain(m.stems[n]), m.fadeMs);
        if (!paused) run(c, at, false);
      });
      // stems raised while these were loading
      for (const n of soundingStems()) if (!names.includes(n)) joinStem(n, m.fadeMs);
    });
  }

  /** Loads a stem of the playing theme and starts it where the others are. */
  function joinStem(name: StemName, ms: number): void {
    const m = music;
    if (m === null) return;
    const ref = stemRefs(m.themeId)[name];
    if (ref === undefined) return;
    void load(ref).then((buf) => {
      const ctx = d.ctx();
      const out = d.nodes();
      if (buf === null || ctx === null || out === null || music !== m || m.clips.has(name)) return;
      const at = ctx.currentTime + MIXER.startOffsetS;
      const lead = m.clips.values().next().value;
      const c = stemClip(ref, buf, out.music);
      if (lead !== undefined) c.from = Math.min(positionAt(lead, at), c.loop!.end - 0.001);
      m.clips.set(name, c);
      d.ramp(c.gain.gain, clampGain(wanted?.stems[name]), ms);
      if (!paused) run(c, at, false);
    });
  }

  // ---- voices ----
  function level(c: Clip | null): number {
    const ctx = d.ctx();
    if (c === null || c.held || ctx === null || ctx.currentTime < c.at) return 0;
    const data = c.buffer.getChannelData(0);
    const win = Math.max(1, Math.round(c.buffer.sampleRate * MIXER.scene.levelWindowS));
    const from = Math.max(0, Math.round(positionAt(c, ctx.currentTime) * c.buffer.sampleRate) - (win >> 1));
    const to = Math.min(data.length, from + win);
    let sum = 0;
    for (let i = from; i < to; i++) sum += data[i]! * data[i]!;
    return Math.min(1, Math.sqrt(sum / win) / MIXER.scene.levelFullRms);
  }

  const api: SceneAudio = {
    get running() {
      return running;
    },
    get paused() {
      return paused;
    },

    begin(fadeMs = MIXER.scene.worldFadeMs) {
      if (running) return;
      running = true;
      applyWorld(fadeMs);
    },

    themeClips(themeId, stems) {
      const refs = stemRefs(themeId);
      return (stems ?? (Object.keys(refs) as StemName[])).map((n) => refs[n]).filter((r) => r !== undefined);
    },

    stingerClips(sfxId) {
      return d.manifest()?.sfx[sfxId]?.clips ?? [];
    },

    async preload(refs) {
      await Promise.all(refs.map(load));
    },

    playMusic(m) {
      api.begin();
      const same = wanted !== null && wanted.themeId === m.themeId;
      const before = same ? Object.keys(wanted!.stems) : [];
      const stems: Partial<Record<StemName, number>> = { ...m.stems };
      for (const n of before as StemName[]) stems[n] ??= 0;
      wanted = { themeId: m.themeId, stems, fadeMs: m.fadeMs };
      if (same && music !== null && music.themeId === m.themeId) api.setSceneStems(stems, m.fadeMs);
      else startMusic();
    },

    setSceneStems(gains, ms) {
      if (wanted === null) return;
      Object.assign(wanted.stems, gains);
      if (music === null || music.themeId !== wanted.themeId) return; // still loading: it starts with these
      for (const n of Object.keys(gains) as StemName[]) {
        const c = music.clips.get(n);
        if (c !== undefined) d.ramp(c.gain.gain, clampGain(gains[n]), ms);
        else if (clampGain(gains[n]) > 0) joinStem(n, ms);
      }
    },

    async playStinger(sfxId) {
      const def = d.manifest()?.sfx[sfxId];
      if (def === undefined || def.clips.length === 0) return false;
      const gen = sceneGen;
      const i = (roundRobin.get(sfxId) ?? 0) % def.clips.length;
      roundRobin.set(sfxId, i + 1);
      const ref = def.clips[i]!;
      const buf = d.decoded(d.urlOf(ref)) ?? (await load(ref));
      const ctx = d.ctx();
      const out = d.nodes();
      if (buf === null || ctx === null || out === null || gen !== sceneGen) return false;
      // a ui stinger is score: on the ui bus it would drown, and it has to go silent with the music
      const c = createClip(buf, def.bus === 'ui' ? out.music : out.sfx, dbToGain(def.gainDb), null, () => stingers.delete(c));
      stingers.add(c);
      if (!paused) run(c, ctx.currentTime, false);
      return true;
    },

    playVoice(ref) {
      api.begin();
      const gen = sceneGen;
      let done = false;
      let resolve = noop;
      let buffer: AudioBuffer | null = null;
      const ended = new Promise<void>((r) => {
        resolve = r;
      });
      const line: Line = {
        clip: null,
        finish() {
          if (done) return;
          done = true;
          lines.delete(line);
          if (line.clip !== null) duckMusic();
          resolve();
        },
      };
      const start = (buf: AudioBuffer | null): void => {
        const ctx = d.ctx();
        const out = d.nodes();
        buffer = buf;
        if (done) return;
        if (buf === null || ctx === null || out === null || gen !== sceneGen) return line.finish();
        line.clip = createClip(buf, out.voice, 1, null, line.finish);
        if (!paused) run(line.clip, ctx.currentTime, false);
        duckMusic();
      };
      lines.add(line);
      const ready = d.decoded(typeof ref === 'string' ? ref : d.urlOf(ref));
      if (ready !== undefined || d.ctx() === null) start(ready ?? null);
      else void load(ref).then(start);
      return {
        get durationMs() {
          return 1000 * (buffer?.duration ?? (typeof ref === 'string' ? 0 : (ref.durationSec ?? 0)));
        },
        level: () => (done ? 0 : level(line.clip)),
        stop() {
          if (!done && line.clip !== null) kill(line.clip, MIXER.scene.holdMs);
          line.finish();
        },
        ended,
      };
    },

    pause() {
      if (paused || !running) return;
      paused = true;
      for (const c of clips()) hold(c);
    },

    resume() {
      if (!paused) return;
      paused = false;
      const ctx = d.ctx();
      if (ctx === null) return;
      const at = ctx.currentTime; // one time for all: the stems stay aligned
      for (const c of clips()) if (c.held) run(c, at, true);
    },

    stopScene(fadeMs) {
      sceneGen++;
      musicGen++;
      wanted = null;
      paused = false;
      for (const c of clips()) kill(c, fadeMs);
      music = null;
      stingers.clear();
      for (const l of [...lines]) l.finish();
      if (running) {
        running = false;
        applyWorld(fadeMs);
      }
      trim();
    },
  };

  return {
    api,
    refresh() {
      if (!running || d.ctx() === null) return;
      applyWorld(0);
      if (music === null) startMusic();
    },
    dispose() {
      api.stopScene(0);
    },
  };
}
