/**
 * One sound with everything `PlayOpts` can say about it, as WebAudio nodes:
 *
 *   source (rate, slide) -> formant -> highpass -> lowpass -> gain (level, edges) -> out
 *
 * The director plays every sound through `playLayer`; a cry (cries.ts) is a few of them at once (`playLayers`), in the
 * world and in the Dex alike. Nothing here knows about buses, places or voices: the caller connects `out` to those.
 * The numbers of an envelope come from `layerTimes`, which needs no context (the tests and the level measurement in
 * `tools/audio-pipeline/cc0-tools/cries.py` hold the same rules).
 */
import { dbToGain } from './mixer';
import type { PlayOpts } from './playOpts';

/** A sound that was cut short ends over at least this (s), and one that starts inside its recording begins over this. */
export const CUT_RELEASE_S = 0.008;
export const CUT_ATTACK_S = 0.003;
/**
 * Every other one begins over this. Chrome drops the first 24 samples of every webm it decodes, and with them the soft start the pipeline gave it: a bell began at a
 * third of full scale, an orb's wobble at almost half (measured 2026-12-25).
 */
export const EDGE_S = 0.001;
/** 12 dB per octave without a bump at the corner. WebAudio reads the Q of a lowpass and a highpass in dB. */
export const FLAT_Q_DB = -3.0103;

export interface LayerTimes {
  /** where in the recording it starts (s) */
  readonly fromS: number;
  /** how long it sounds (s), after the change of speed */
  readonly lengthS: number;
  readonly attackS: number;
  readonly releaseS: number;
}

/** What a recording of `bufferS` seconds becomes: a slide plays it at the mean of its two speeds. */
export function layerTimes(bufferS: number, opts: PlayOpts = {}): LayerTimes {
  const rate = opts.rate ?? 1;
  const speed = (rate + rate * (opts.bendTo ?? 1)) / 2;
  const fromS = Math.min(Math.max(0, opts.fromS ?? 0), bufferS);
  const whole = (bufferS - fromS) / speed;
  const lengthS = Math.max(0, Math.min(whole, opts.lengthS ?? whole));
  const cut = lengthS < whole - 1e-4;
  const attack = Math.max(opts.attackS ?? 0, fromS > 0 ? CUT_ATTACK_S : EDGE_S);
  const release = Math.max(opts.releaseS ?? 0, cut ? CUT_RELEASE_S : 0);
  // edges longer than the sound share it in proportion
  const squeeze = attack + release > lengthS ? lengthS / (attack + release) : 1;
  return { fromS, lengthS, attackS: attack * squeeze, releaseS: release * squeeze };
}

export interface PlayedLayer {
  readonly src: AudioBufferSourceNode;
  /** the layer's own level: fade this one to take the sound away */
  readonly gain: GainNode;
  /** context time at which it falls silent */
  readonly end: number;
}

/** Starts `buffer` at context time `at` (plus `opts.delayS`), `baseGainDb` being the manifest's gain. */
export function playLayer(ctx: BaseAudioContext, buffer: AudioBuffer, opts: PlayOpts, baseGainDb: number, out: AudioNode, at: number): PlayedLayer {
  const t = layerTimes(buffer.duration, opts);
  // a start in the past would swallow the attack: the ramp would already be under way
  const start = Math.max(at, ctx.currentTime) + (opts.delayS ?? 0);
  const end = start + t.lengthS;
  const rate = opts.rate ?? 1;

  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.playbackRate.value = rate;
  if (opts.bendTo !== undefined && opts.bendTo !== 1) {
    src.playbackRate.setValueAtTime(rate, start);
    src.playbackRate.linearRampToValueAtTime(rate * opts.bendTo, end);
  }

  const chain: AudioNode[] = [src];
  const filter = (type: BiquadFilterType, hz: number, q: number): BiquadFilterNode => {
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = hz;
    f.Q.value = q;
    chain.push(f);
    return f;
  };
  if (opts.formant !== undefined) filter('peaking', opts.formant.hz, opts.formant.q).gain.value = opts.formant.db;
  if (opts.highpassHz !== undefined) filter('highpass', opts.highpassHz, FLAT_Q_DB);
  if (opts.lowpassHz !== undefined) filter('lowpass', opts.lowpassHz, FLAT_Q_DB);

  const gain = ctx.createGain();
  const level = dbToGain(baseGainDb + (opts.gainDb ?? 0));
  // said once: full and then nothing at one and the same moment lets the first sample through at full in one start of ten (Chrome): a tick
  gain.gain.value = t.attackS > 0 ? 0 : level;
  if (t.attackS > 0) {
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(level, start + t.attackS);
  }
  if (t.releaseS > 0) {
    gain.gain.setValueAtTime(level, end - t.releaseS);
    gain.gain.linearRampToValueAtTime(0, end);
  }
  chain.push(gain, out);
  for (let i = 1; i < chain.length; i++) chain[i - 1]!.connect(chain[i]!);

  src.start(start, t.fromS);
  src.stop(end);
  return { src, gain, end };
}

/** One of the sounds that make up a cry. */
export interface SoundLayer {
  readonly id: string;
  readonly opts: PlayOpts;
}

/** The recording of an id's variant with the manifest's gain; undefined when it is not there (that layer stays silent). */
export type LayerSource = (id: string, clip: number) => { readonly buffer: AudioBuffer; readonly gainDb: number } | undefined;

/** Starts every layer whose recording is there, all counted from `at`. */
export function playLayers(ctx: BaseAudioContext, buffers: LayerSource, layers: readonly SoundLayer[], out: AudioNode, at: number): PlayedLayer[] {
  const from = Math.max(at, ctx.currentTime);
  const played: PlayedLayer[] = [];
  for (const { id, opts } of layers) {
    const found = buffers(id, opts.clip ?? 0);
    if (found !== undefined) played.push(playLayer(ctx, found.buffer, opts, found.gainDb, out, from));
  }
  return played;
}
