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
  /**
   * Left and right, and nearness. Not 'HRTF': measured in Chrome (2026-12-25), its ear takes 5 dB off a sound before you between 2 and 5 kHz and 8 to 12 above that,
   * which is all of a small creature's voice and what tells gravel from turf; it costs a convolution per voice, and nothing placed is heard for
   * the seconds a busy machine needs to work it out.
   */
  panner: { panningModel: 'equalpower' as PanningModelType, distanceModel: 'inverse' as DistanceModelType, refDistance: 4, maxDistance: 60, rolloffFactor: 1.5 },
  reverbSend: { outdoor: 0.12, plaza: 0.18, interior: 0.35, cave: 0.5 },
  /** algorithmic IR lengths (s): exponentially decaying white noise generated once at boot */
  irSeconds: { outdoor: 0.5, plaza: 0.5, interior: 1.2, cave: 2.4 },
  voices: 24,
  perIdCooldownMs: 40,
  perIdConcurrency: 4,
  /** sounds of a group at once (`PlayOpts.group`; the layers of one count as one): a crowd's steps never take the whole table */
  groups: { step: 5, cry: 3, hit: 7, life: 6, ui: 6 },
  /** a sound whose file is still on its way plays when it arrives within this (s), and is let go after */
  lateS: 0.25,
  /** a file that did not come is asked for again after `firstS`, twice as long each time it fails again, at most `maxS` (s) */
  refetch: { firstS: 0.5, maxS: 30 },
  /** a sound that would arrive this far under its own level (dB, by distance and gain) is not started unless its priority is 2 or more */
  inaudibleDb: -42,
  /** air takes the top off what is far away: open up to `fromM`, an octave less every `octaveM`, never under `floorHz` */
  air: { fromM: 11, octaveM: 15, topHz: 18000, floorHz: 1800 },
  /**
   * The ears: on the line from the lens to the trainer, `pull` of the way to the lens and at most `maxM` from the trainer, so a step at
   * the trainer's feet is near whether the lens is 6 m or 34 m away, and left and right stay the picture's. `battleM`: the same from a ring's middle, near
   * enough that a blow weighs the same on either side of it.
   */
  ears: { pull: 0.6, maxM: 3.2, battleM: 2.6 },
  uiSfxDb: { hover: 0, click: -14, error: -10, toast: -12 },
  /** the surroundings (`Ambience`: the bed and its layers) at the Surroundings slider's full; the files are at -16 (beds) and -20 LUFS (layers) */
  world: dbToGain(-9),
  ambience: {
    /** a layer eases to a new level and colour with this time constant (s); a silent one gives its source back after `idleS` */
    easeS: 0.45,
    idleS: 3,
    /** a brook or a fire is wide: it carries further than a step does */
    panner: { refDistance: 6, rolloffFactor: 1, maxDistance: 60 },
    /** the bed of a new place comes in over this (ms) */
    bedFadeMs: 2600,
    /** beds and layers kept decoded that nobody hears (a bed is 23 MB) */
    keepIdle: 3,
    /** under a sound the player waits for (priority 3): down by this for its length, back over `releaseS` */
    important: { db: -7, attackS: 0.03, holdS: 0.35, releaseS: 0.9 },
    /** `hush`: everything holds its breath (the orb wobbles) */
    hush: { db: -17, musicDb: -6, attackS: 0.5, releaseS: 1.1 },
    /** behind a cutscene */
    sceneDb: -9,
  },
  /** a stinger is music: it follows the music slider (`sceneMusicGain`), silent at 0 */
  stinger: dbToGain(-7),
  /** decoded themes kept beside the one that plays (a theme is up to 60 MB decoded): the zone's under a battle and back */
  keepThemes: 2,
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

/** Gain (dB) of the panner's inverse law at `d` m: 0 up to refDistance. */
export function distanceDb(d: number): number {
  const p = MIXER.panner;
  const x = Math.min(p.maxDistance, Math.max(p.refDistance, d));
  return -20 * Math.log10((p.refDistance + p.rolloffFactor * (x - p.refDistance)) / p.refDistance);
}

/** The low-pass of the air at `d` m (Hz); null while it is open. */
export function airLowpassHz(d: number): number | null {
  const a = MIXER.air;
  if (!(d > a.fromM)) return null;
  return Math.max(a.floorHz, a.topHz * 2 ** (-(d - a.fromM) / a.octaveM));
}
