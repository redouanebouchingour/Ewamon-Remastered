/**
 * SPEC §20.7.2 — the mixer table, every value the engine ships. Pure numbers + the two pure curves the director
 * uses (night stem gain over timeOfDay, perceptual bus gain); asserted by audio.test.ts.
 */

export const dbToGain = (db: number): number => 10 ** (db / 20);

export const MIXER = {
  master: 1.0,
  compressor: { threshold: -12, knee: 6, ratio: 4, attack: 0.003, release: 0.25 },
  music: dbToGain(-6),   // 0.501
  sfx: dbToGain(-3),     // 0.708
  ui: dbToGain(-8),      // 0.398
  /** music while a dialogue or modal is open: −9 dB relative, 250 ms attack, 600 ms release, linear ramps */
  duck: { db: -9, attackMs: 250, releaseMs: 600 },
  /** world ↔ battle theme crossfade */
  battleSwapMs: 400,
  threatRampMs: 400,
  handoverCrossfadeMs: 400,
  /** recorded cutscene voices: mastered at -16 LUFS, played as they are under the settings' voices slider */
  voice: 1,
  /** cutscene sound (`AudioDirector.scene`, sceneAudio.ts) */
  scene: {
    /** the least slider gain of scene music while the music slider is above 0 (`sceneMusicGain`) */
    musicFloor: 0.5,
    /** world music fades out over this, and world sfx drop by `worldSfxDb`, when a scene begins without its own fade */
    worldFadeMs: 800,
    worldSfxDb: -12,
    /** scene music while a line is spoken */
    underVoice: { db: -6, attackMs: 150, releaseMs: 500 },
    /** fade of a paused, resumed or stopped source: no click */
    holdMs: 30,
    maxStemGain: 4,
    /** mouth level: RMS over this window, 1 at `levelFullRms` (a stressed vowel at -16 LUFS) */
    levelWindowS: 0.04,
    levelFullRms: 0.3,
    /** decoded scene clips kept after a scene (oldest dropped first): a minute of stereo music is 23 MB */
    cacheBytes: 96 * 1024 * 1024,
  },
  /** harvested zone: every stem low-passed */
  harvestLowpass: { hz: 1200, q: 0.7 },
  /**
   * Music that follows the battle (`setBattleMood`): the player's active battler at or under `lowAt` of its max hp
   * thins the biome stem, at or under `criticalAt` drops it and thins the base under a louder threat; a Majin form
   * low-passes every stem at `majinLowpassHz` with the threat swelled, a Tenjin form swells the biome stem. Gains
   * are multipliers of the stem's usual level; every change ramps over `rampMs`.
   */
  battleMood: {
    lowAt: 0.5,
    criticalAt: 0.25,
    rampMs: 900,
    low: { biome: 0.45 },
    critical: { base: 0.55, biome: 0, threat: 1.2 },
    majin: { threat: 1.3, lowpassHz: 1400 },
    tenjin: { biome: 1.25 },
    /** a leader's hall: the threat stem half back until the turning point, then all of it */
    held: { threat: 0.45 },
    turned: { threat: 1.35, base: 1.1 },
  },
  panner: { panningModel: 'HRTF' as PanningModelType, distanceModel: 'inverse' as DistanceModelType, refDistance: 4, maxDistance: 60, rolloffFactor: 1.5 },
  reverbSend: { outdoor: 0.12, plaza: 0.18, interior: 0.35, cave: 0.5 },
  /** algorithmic IR lengths (s): exponentially decaying white noise generated once at boot */
  irSeconds: { outdoor: 0.5, plaza: 0.5, interior: 1.2, cave: 2.4 },
  voices: 24,
  perIdCooldownMs: 40,
  perIdConcurrency: 4,
  uiSfxDb: { hover: 0, click: -14, error: -10, toast: -12 },
  ambienceDb: -12,
  /** stems are scheduled this far ahead of their loop point (two alternating sources, never loop = true) */
  scheduleAheadS: 0.2,
  /** all four stems of a theme start together at currentTime + this */
  startOffsetS: 0.05,
  /** document.hidden → music suspends after this (sfx already stop) */
  hiddenSuspendMs: 2000,
} as const;

function smoothstep(e0: number, e1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

/**
 * Night stem gain = smoothstep(0.78, 0.82, t) · (1 − smoothstep(0.20, 0.24, t)), wrapping so night is [0.80, 0.22).
 * Written as the max of the two halves of the wrapped window (the literal product is 0 everywhere: the two factors
 * are never both non-zero on a single [0, 1) day), which is what "wrapping" asks for.
 */
export function nightGain(t01: number): number {
  const t = ((t01 % 1) + 1) % 1;
  const evening = smoothstep(0.78, 0.82, t);
  const morning = 1 - smoothstep(0.2, 0.24, t);
  return t >= 0.5 ? evening : morning;
}

/** Settings sliders are linear 0..1, applied as gain² (perceptual). */
export function perceptual(gain01: number): number {
  const g = Math.min(1, Math.max(0, gain01));
  return g * g;
}

/**
 * Slider gain of scene music. The music slider ships at 0.1, which is -40 dB as a perceptual gain: right for a theme that
 * loops under hours of play, silence for a score. So the slider moves scene music between `musicFloor` and 1, and only 0
 * is silent: 0 -> 0, 0.1 -> 0.505, 0.5 -> 0.625, 1 -> 1. Master (also silent at 0) is its own node after it.
 */
export function sceneMusicGain(music01: number): number {
  const p = perceptual(music01);
  return p === 0 ? 0 : MIXER.scene.musicFloor + (1 - MIXER.scene.musicFloor) * p;
}

/** The reverb kind of a zone: story zones are caves / shrines, towns have a plaza, routes are outdoor. */
export function reverbKindFor(kind: 'town' | 'route' | 'story' | 'wild', biome: string): 'outdoor' | 'plaza' | 'interior' | 'cave' {
  if (kind === 'story' || biome === 'shrine' || biome === 'rift') return 'cave';
  return kind === 'town' ? 'plaza' : 'outdoor';
}
