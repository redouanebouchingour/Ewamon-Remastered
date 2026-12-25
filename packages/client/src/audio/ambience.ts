/**
 * What the place itself sounds like (`AudioDirector.ambience`): one bed per kind of country, and looped layers over it (wind,
 * a brook, rain, a fire, the night), each with a level, a colour and, when it stands somewhere, a place.
 *
 *   loop → low-pass → high-pass → level → [panner] ─┐
 *   bed  → low-pass → level ────────────────────────┴→ duck → hush → scene → Surroundings slider → master
 *
 * `soundscape.ts` decides what is heard; this file only plays it. A loop is baked seamless by the pipeline, so its source loops by
 * itself and needs no `step()`. A layer at 0 gives its source back after a moment; a file is fetched when somebody first wants it.
 * Every call is safe without a manifest, a context or a file, and what was asked for before they came is played when they do.
 */
import { FLAT_Q_DB } from './layers';
import type { AudioManifest } from './manifest';
import { MIXER, dbToGain } from './mixer';

export interface LayerWant {
  /** 0..1.5 on the file's own level */
  readonly gain: number;
  readonly lowpassHz?: number;
  readonly highpassHz?: number;
  readonly rate?: number;
  /** where it stands; absent: all around */
  readonly at?: { readonly x: number; readonly y: number; readonly z: number } | null;
}

export interface Ambience {
  /** The bed of a biome (null: none): the old one goes while the new one comes. */
  setBed(biome: string | null, fadeMs?: number): void;
  /** How loud the bed is and how open, eased. */
  bedTone(gain: number, lowpassHz: number): void;
  /** A looped sfx id of the manifest at a level and a colour, eased. `gain` 0 lets it go. */
  layer(id: string, want: LayerWant): void;
  /** Lets every layer go (a zone left behind). */
  clearLayers(): void;
  /** The breath held: the surroundings (and the music a little) go down until it is let go. */
  hush(on: boolean): void;
  readonly state: AmbienceState;
}

export interface AmbienceState {
  readonly bed: string | null;
  readonly bedGain: number;
  readonly hushed: boolean;
  /** the layers that sound, with their wanted level */
  layers(): Readonly<Record<string, number>>;
  /** sources running */
  readonly sources: number;
}

export interface AmbienceDeps {
  readonly ctx: () => AudioContext | null;
  readonly manifest: () => AudioManifest | null;
  /** the node every layer plays into (the director owns the slider and the scene's duck after it) */
  readonly out: () => AudioNode | null;
  readonly urlOf: (r: { readonly url: string; readonly urlFallback: string }) => string;
  readonly fetchBuffer: (url: string) => Promise<AudioBuffer | null>;
  readonly forget: (url: string) => void;
}

interface Loop {
  /** `bed:<biome>` or the sfx id */
  readonly key: string;
  want: number;
  lowpassHz: number;
  highpassHz: number;
  rate: number;
  at: { x: number; y: number; z: number } | null;
  /** on top of `want`: the manifest's gain */
  base: number;
  easeS: number;
  /** context time it fell silent; the source goes `idleS` later */
  silentAt: number;
  loading: boolean;
  url: string | null;
  src: AudioBufferSourceNode | null;
  lp: BiquadFilterNode | null;
  hp: BiquadFilterNode | null;
  level: GainNode | null;
  pan: PannerNode | null;
}

export interface AmbienceControl {
  readonly api: Ambience;
  /** the context or the manifest has just arrived */
  refresh(): void;
  /** per fixed step: gives silent loops back; cheap, allocation-free */
  step(): void;
  /** a sound the player waits for: the surroundings make room */
  makeRoom(lengthS: number): void;
  dispose(): void;
}

const OPEN_HZ = 20000;
/** a change smaller than this share is not worth a ramp */
const EPS = 0.015;

export function createAmbience(d: AmbienceDeps): AmbienceControl {
  const loops = new Map<string, Loop>();
  let duck: GainNode | null = null;
  let hushGain: GainNode | null = null;
  let bed: string | null = null;
  let bedGain = 1;
  let bedLp = OPEN_HZ;
  let hushed = false;
  /** until when the room made for important sounds holds (context time) */
  let roomUntil = 0;
  let nextSweep = 0;
  /** decoded files nobody hears, oldest first */
  const idle: string[] = [];

  function nodes(): GainNode | null {
    const ctx = d.ctx();
    const out = d.out();
    if (ctx === null || out === null) return null;
    if (duck === null) {
      duck = ctx.createGain();
      hushGain = ctx.createGain();
      duck.connect(hushGain).connect(out);
      if (hushed) hushGain.gain.value = dbToGain(MIXER.ambience.hush.db);
    }
    return duck;
  }

  const ease = (p: AudioParam, v: number, tau: number): void => {
    const ctx = d.ctx();
    if (ctx !== null) p.setTargetAtTime(v, ctx.currentTime, tau);
  };

  function ref(key: string): { readonly url: string; readonly gain: number; readonly lengthS: number } | null {
    const m = d.manifest();
    if (m === null) return null;
    if (key.startsWith('bed:')) {
      const r = m.ambience[key.slice(4)];
      return r === undefined ? null : { url: d.urlOf(r), gain: 1, lengthS: r.loopEndSec };
    }
    const s = m.sfx[key];
    return s === undefined || s.clips.length === 0 ? null : { url: d.urlOf(s.clips[0]!), gain: dbToGain(s.gainDb), lengthS: s.clips[0]!.durationSec };
  }

  function wake(l: Loop): void {
    if (l.src !== null || l.loading || l.want <= 0) return;
    const to = nodes();
    const r = ref(l.key);
    if (to === null || r === null) return;
    l.loading = true;
    l.url = r.url;
    const i = idle.indexOf(r.url);
    if (i >= 0) idle.splice(i, 1);
    void d.fetchBuffer(r.url).then((buf) => {
      l.loading = false;
      const ctx = d.ctx();
      // unwanted by now, or the graph is gone: the file stays in the cache for the next time
      if (buf === null || ctx === null || l.want <= 0 || l.src !== null || loops.get(l.key) !== l) { if (buf === null) d.forget(r.url); else rest(r.url); return; }
      l.base = r.gain;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      // the AAC fallback decodes with a few milliseconds of nothing behind the loop
      if (r.lengthS > 0 && r.lengthS < buf.duration - 0.002) src.loopEnd = r.lengthS;
      src.playbackRate.value = l.rate;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = l.lowpassHz;
      lp.Q.value = FLAT_Q_DB;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = l.highpassHz;
      hp.Q.value = FLAT_Q_DB;
      const level = ctx.createGain();
      level.gain.value = 0;
      src.connect(lp).connect(hp).connect(level);
      if (l.at !== null) {
        const p = ctx.createPanner();
        p.panningModel = 'equalpower';
        p.distanceModel = 'inverse';
        p.refDistance = MIXER.ambience.panner.refDistance;
        p.maxDistance = MIXER.ambience.panner.maxDistance;
        p.rolloffFactor = MIXER.ambience.panner.rolloffFactor;
        p.positionX.value = l.at.x; p.positionY.value = l.at.y; p.positionZ.value = l.at.z;
        level.connect(p).connect(to);
        l.pan = p;
      } else {
        level.connect(to);
        l.pan = null;
      }
      // never from the same bar twice: two visits to a brook are not the same second of it
      src.start(ctx.currentTime, (ctx.currentTime * 7.31) % Math.max(0.01, buf.duration));
      l.src = src; l.lp = lp; l.hp = hp; l.level = level;
      ease(level.gain, l.want * l.base, l.easeS);
    });
  }

  /** Nobody hears this file: a few are kept, the oldest go. */
  function rest(url: string): void {
    if (idle.includes(url)) return;
    idle.push(url);
    while (idle.length > MIXER.ambience.keepIdle) d.forget(idle.shift()!);
  }

  function free(l: Loop): void {
    if (l.src !== null) {
      try {
        l.src.stop();
      } catch (_e) {
        // never started
      }
      l.src.disconnect(); l.lp!.disconnect(); l.hp!.disconnect(); l.level!.disconnect(); l.pan?.disconnect();
      if (l.url !== null) rest(l.url);
    }
    l.src = null; l.lp = null; l.hp = null; l.level = null; l.pan = null;
  }

  function set(key: string, want: number, lowpassHz: number, highpassHz: number, rate: number, at: LayerWant['at'], easeS: number): void {
    let l = loops.get(key);
    if (l === undefined) {
      if (want <= 0) return;
      l = { key, want: 0, lowpassHz, highpassHz, rate, at: at == null ? null : { x: at.x, y: at.y, z: at.z }, base: 1, easeS, silentAt: 0, loading: false, url: null, src: null, lp: null, hp: null, level: null, pan: null };
      loops.set(key, l);
    }
    const moved = (a: number, b: number): boolean => Math.abs(a - b) > EPS * Math.max(Math.abs(a), Math.abs(b), 0.02);
    if (moved(l.want, want) || (want === 0 && l.want !== 0)) {
      if (want === 0 && l.want > 0) l.silentAt = d.ctx()?.currentTime ?? 0;
      l.want = want;
      l.easeS = easeS;
      if (l.level !== null) ease(l.level.gain, want * l.base, easeS);
    }
    if (want <= 0) return;
    if (moved(l.lowpassHz, lowpassHz)) { l.lowpassHz = lowpassHz; if (l.lp !== null) ease(l.lp.frequency, lowpassHz, easeS); }
    if (moved(l.highpassHz, highpassHz)) { l.highpassHz = highpassHz; if (l.hp !== null) ease(l.hp.frequency, highpassHz, easeS); }
    if (moved(l.rate, rate)) { l.rate = rate; if (l.src !== null) ease(l.src.playbackRate, rate, 0.12); }
    if (at != null && l.at !== null && Math.hypot(l.at.x - at.x, l.at.y - at.y, l.at.z - at.z) > 0.25) {
      l.at.x = at.x; l.at.y = at.y; l.at.z = at.z;
      if (l.pan !== null) { ease(l.pan.positionX, at.x, 0.5); ease(l.pan.positionY, at.y, 0.5); ease(l.pan.positionZ, at.z, 0.5); }
    }
    wake(l);
  }

  const state: AmbienceState = {
    get bed() { return bed; },
    get bedGain() { return bedGain; },
    get hushed() { return hushed; },
    layers() {
      const o: Record<string, number> = {};
      for (const l of loops.values()) if (l.want > 0 && !l.key.startsWith('bed:')) o[l.key] = l.want;
      return o;
    },
    get sources() { let n = 0; for (const l of loops.values()) if (l.src !== null) n++; return n; },
  };

  const api: Ambience = {
    state,
    setBed(biome, fadeMs = MIXER.ambience.bedFadeMs) {
      if (biome === bed) return;
      const tau = fadeMs / 3000;
      if (bed !== null) set(`bed:${bed}`, 0, bedLp, 10, 1, null, tau);
      bed = biome;
      if (bed !== null) set(`bed:${bed}`, bedGain, bedLp, 10, 1, null, tau);
    },
    bedTone(gain, lowpassHz) {
      bedGain = gain;
      bedLp = lowpassHz;
      if (bed !== null) set(`bed:${bed}`, gain, lowpassHz, 10, 1, null, MIXER.ambience.easeS * 1.6);
    },
    layer(id, w) {
      set(id, Math.max(0, Number.isFinite(w.gain) ? w.gain : 0), w.lowpassHz ?? OPEN_HZ, w.highpassHz ?? 10, w.rate ?? 1, w.at ?? null, MIXER.ambience.easeS);
    },
    clearLayers() {
      for (const l of loops.values()) if (!l.key.startsWith('bed:')) set(l.key, 0, l.lowpassHz, l.highpassHz, l.rate, null, 0.25);
    },
    hush(on) {
      if (on === hushed) return;
      hushed = on;
      const h = MIXER.ambience.hush;
      if (nodes() !== null) ease(hushGain!.gain, on ? dbToGain(h.db) : 1, (on ? h.attackS : h.releaseS) / 3);
    },
  };

  return {
    api,
    refresh() {
      for (const l of loops.values()) wake(l);
    },
    step() {
      const ctx = d.ctx();
      if (ctx === null || ctx.currentTime < nextSweep) return;
      nextSweep = ctx.currentTime + 1;
      for (const l of loops.values()) if (l.want <= 0 && !l.loading && ctx.currentTime - l.silentAt > MIXER.ambience.idleS) { free(l); loops.delete(l.key); }
    },
    makeRoom(lengthS) {
      const ctx = d.ctx();
      if (ctx === null || nodes() === null || loops.size === 0) return;
      const m = MIXER.ambience.important;
      const t = ctx.currentTime;
      const until = t + m.attackS + Math.min(m.holdS, lengthS);
      if (until <= roomUntil) return;
      const g = duck!.gain;
      g.cancelScheduledValues(t);
      g.setTargetAtTime(dbToGain(m.db), t, m.attackS);
      g.setTargetAtTime(1, until, m.releaseS / 3);
      roomUntil = until;
    },
    dispose() {
      for (const l of loops.values()) free(l);
      loops.clear();
      duck?.disconnect(); hushGain?.disconnect();
      duck = null; hushGain = null;
    },
  };
}
