/**
 * What the cries are made of (cries.ts puts them together): the recordings that ship, measured; the kinds of throat a
 * creature can have; the melodies; and which creature has which throat where its row in SPECIES does not say.
 *
 * The numbers of `CLIPS` come from `tools/audio-pipeline/cc0-tools/cries.py --clips`. When a recording in the audio
 * sources is replaced, or its gain in the manifest, measure again.
 */
import type { TypeName } from '@ewa/core';

/** One recording: where in it the voice is, how high it sounds at its own speed and how loud with the manifest's gain. */
export interface CryClip {
  readonly id: string;
  /** which variant of the id (0-based) */
  readonly clip: number;
  /** the voice begins, is loudest, and is over (s into the recording) */
  readonly on: number;
  readonly peak: number;
  readonly off: number;
  /** how high it is heard (Hz): between the pitch and the brightness, by which clips are tuned to a body */
  readonly pitch: number;
  /** loudest 200 ms (LUFS), the manifest's gain included */
  readonly lufs: number;
}

const c = (id: string, clip: number, on: number, peak: number, off: number, pitch: number, lufs: number): CryClip => ({ id, clip, on, peak, off, pitch, lufs });

/** The names are what the recordings sound like; behind each, the original it was made from. */
export const CLIPS = {
  mew: c('cry_normal', 0, 0.01, 0.11, 0.50, 760, -19.8), // cute_09: a round little voice
  bark: c('cry_normal', 1, 0.01, 0.10, 0.22, 690, -22.1), // barking_01
  snarl: c('cry_fire', 0, 0.04, 0.08, 0.33, 416, -20.0), // monster_03: a growl that rises
  growl: c('cry_fire', 1, 0.01, 0.14, 0.39, 285, -19.2), // monster_09
  burble: c('cry_water', 0, 0.01, 0.16, 0.83, 1050, -22.2), // burble_01
  bubbles: c('cry_water', 1, 0.04, 0.14, 0.48, 1300, -22.6), // burble_02
  croak: c('cry_grass', 0, 0.07, 0.14, 0.32, 300, -20.4), // misc_04: a throat that rattles
  peep: c('cry_grass', 1, 0.09, 0.24, 0.35, 703, -20.6), // misc_08
  buzz: c('cry_electric', 0, 0.06, 0.26, 0.46, 1500, -25.2), // alien_01: a voice through a wire
  zap: c('cry_electric', 1, 0.01, 0.05, 0.49, 900, -19.9), // alien_08
  tick: c('cry_ice', 0, 0.01, 0.01, 0.18, 5200, -22.0), // alien_06: a click of glass
  glass: c('cry_ice', 1, 0.01, 0.33, 0.42, 3500, -23.3), // alien_10
  hup: c('cry_fighting', 0, 0.07, 0.17, 0.40, 560, -22.1), // grunt_05
  hum: c('cry_fighting', 1, 0.02, 0.24, 0.51, 222, -20.1), // grunt_02: a chest that hums upward
  hiss: c('cry_poison', 0, 0.01, 0.17, 0.49, 1400, -20.5), // spit_02
  slurp: c('cry_poison', 1, 0.04, 0.24, 0.35, 770, -22.9), // slime_08
  huff: c('cry_ground', 0, 0.10, 0.25, 0.42, 320, -20.1), // grunt_03
  moan: c('cry_ground', 1, 0.01, 0.54, 0.64, 200, -19.5), // grunt_07
  screech: c('cry_flying', 0, 0.01, 0.04, 0.79, 1145, -19.9), // scream_01
  scream: c('cry_flying', 1, 0.02, 0.05, 0.79, 845, -19.7), // scream_02
  whoop: c('cry_psychic', 0, 0.03, 0.24, 0.56, 500, -20.5), // misc_11: from the chest into the head
  ooh: c('cry_psychic', 1, 0.01, 0.10, 0.23, 460, -19.9), // weird_02: a smooth rising note
  chirr: c('cry_bug', 0, 0.00, 0.06, 0.28, 2500, -26.4), // bug_02: three quick clicks
  rasp: c('cry_bug', 1, 0.00, 0.08, 0.25, 3500, -26.1), // bug_07
  troll: c('cry_rock', 0, 0.02, 0.26, 0.52, 257, -20.3), // troll_01
  boulder: c('cry_rock', 1, 0.01, 0.13, 0.45, 300, -19.1), // monster_12
  shade: c('cry_ghost', 0, 0.06, 0.22, 0.93, 585, -20.7), // shade12
  sigh: c('cry_ghost', 1, 0.04, 0.48, 0.96, 1000, -21.1), // shade9: breath with a voice behind it
  roar: c('cry_dragon', 0, 0.12, 0.41, 0.79, 340, -21.2), // roar_05
  bellow: c('cry_dragon', 1, 0.04, 0.15, 0.73, 247, -23.5), // roar_06
  sneer: c('cry_dark', 0, 0.03, 0.08, 0.50, 1750, -19.4), // monster_16
  caw: c('cry_dark', 1, 0.04, 0.15, 0.34, 1036, -19.8), // roar_03
  clang: c('cry_steel', 0, 0.02, 0.19, 0.44, 700, -20.0), // a voice laid over struck metal
  gears: c('cry_steel', 1, 0.03, 0.24, 0.58, 630, -21.6), // weird_06
  sparkle: c('cry_fairy', 0, 0.01, 0.08, 0.35, 900, -18.4), // a chime that starts low
  chime: c('cry_fairy', 1, 0.03, 0.13, 0.28, 953, -20.2), // two short bells
  deep: c('cry_cosmic', 0, 0.16, 0.71, 1.18, 125, -20.2), // a slow swell under everything
  pulse: c('cry_cosmic', 1, 0.06, 0.23, 1.07, 196, -19.9), // four beats of a low tone
  yap: c('hurt_normal', 0, 0.01, 0.06, 0.20, 690, -21.3), // hurt_03
  yelp: c('hurt_fire', 0, 0.01, 0.05, 0.30, 1500, -20.7), // hurt_02: falls from the first moment
  gulp: c('hurt_water', 0, 0.01, 0.27, 0.32, 870, -25.0), // slime_02
  creak: c('hurt_grass', 0, 0.02, 0.20, 0.24, 2000, -30.0), // wood_squeak_02
  fizz: c('hurt_electric', 0, 0.01, 0.06, 0.24, 2700, -27.4), // alien_05
  chitter: c('hurt_ice', 0, 0.01, 0.11, 0.24, 2500, -22.9), // alien_12
  oof: c('hurt_fighting', 0, 0.01, 0.09, 0.29, 280, -21.9), // hurt_05
  blub: c('hurt_poison', 0, 0.01, 0.08, 0.18, 1000, -23.2), // slime_07
  grumble: c('hurt_ground', 0, 0.02, 0.33, 0.39, 215, -22.9), // grunt_08
  tweet: c('hurt_flying', 0, 0.01, 0.04, 0.27, 1470, -20.9), // misc_17
  wow: c('hurt_psychic', 0, 0.07, 0.16, 0.34, 450, -21.5), // weird_01: falls a third
  nip: c('hurt_bug', 0, 0.00, 0.10, 0.19, 2470, -23.3), // bug_12
  giant: c('hurt_rock', 0, 0.04, 0.26, 0.41, 262, -22.3), // giant4
  gasp: c('hurt_ghost', 0, 0.03, 0.19, 0.40, 840, -21.6), // shade14
  drake: c('hurt_dragon', 0, 0.01, 0.09, 0.29, 229, -21.2), // creature_hurt_01
  spit: c('hurt_dark', 0, 0.08, 0.27, 0.40, 2900, -28.3), // monster_14
  grind: c('hurt_steel', 0, 0.01, 0.19, 0.32, 252, -22.5), // monster_15
  aw: c('hurt_fairy', 0, 0.01, 0.05, 0.22, 700, -20.5), // cute_07
  dent: c('hurt_cosmic', 0, 0.08, 0.19, 0.38, 205, -21.5), // weird_05
  raid: c('raid_roar', 0, 0.10, 0.43, 1.45, 247, -15.6), // the roar of a raid
  whirr: c('move_electric', 1, 0.04, 0.04, 0.31, 480, -19.1), // three steps up
  mains: c('move_electric', 0, 0.01, 0.14, 0.53, 180, -19.0), // one steady tone
  arc: c('status_paralyze', 0, 0.01, 0.02, 0.72, 480, -19.3), // a held tone with a flutter
  yawn: c('status_sleep', 0, 0.01, 0.15, 0.79, 1000, -21.2), // a slide down, half asleep
  twinkle: c('status_heal', 0, 0.00, 0.33, 0.74, 1550, -23.2),
  dizzy: c('status_confuse', 0, 0.01, 0.01, 0.88, 660, -23.1),
  embers: c('status_burn', 0, 0.00, 0.07, 0.74, 2600, -21.9),
  thorns: c('move_grass', 0, 0.06, 0.06, 0.61, 1000, -28.6),
  frost: c('move_ice', 0, 0.00, 0.43, 0.59, 2800, -21.2),
  gravel: c('move_rock', 0, 0.01, 0.04, 0.42, 1500, -28.4),
  dust: c('move_ground', 1, 0.05, 0.47, 0.78, 500, -20.5),
  feathers: c('move_flying', 0, 0.01, 0.08, 0.78, 1800, -21.4),
  drool: c('status_poison', 0, 0.03, 0.09, 0.57, 640, -23.4),
  blade: c('move_steel', 0, 0.01, 0.17, 0.28, 3500, -20.6),
  dread: c('move_dark', 0, 0.01, 0.02, 0.79, 800, -21.2),
  haunt: c('move_ghost', 1, 0.01, 0.07, 0.72, 1150, -20.4),
  kettle: c('cry_kettle', 0, 0.02, 0.60, 1.22, 1500, -22.5), // made for it: breath, a low note that climbs, and then it holds
  lid: c('cry_kettle', 1, 0.00, 0.40, 0.64, 1240, -21.3), // thin enamel that the steam lifts and drops
  bite: c('impact_bug', 0, 0.00, 0.04, 0.28, 1580, -21.2), // small jaws, twice
} as const satisfies Readonly<Record<string, CryClip>>;
export type ClipName = keyof typeof CLIPS;

/**
 * A melody: for each note the pause before it, its length (both in the creature's own beat), its height and its slide
 * (semitones). A line of evolutions keeps one, so a parent is heard in its child.
 */
export type Note = readonly [pause: number, length: number, semis: number, bend: number];
export const MOTIFS = {
  // one breath
  breath: [[0, 3.4, 0, 0]], // the recording says it all
  roar: [[0, 3.2, 0, -4]],
  screech: [[0, 2.6, 2, -5]],
  yawn: [[0, 3, 3, -7]],
  swell: [[0, 3, -3, 5]],
  // two
  rise: [[0, 0.8, 0, 1.5], [0.15, 1.3, 4, 2]],
  fall: [[0, 0.9, 3, -1], [0.15, 1.6, -1, -3]],
  beacon: [[0, 0.8, 0, -3.5], [0.15, 1.3, 5, -3.5]],
  bark: [[0, 0.9, 0, -2], [0.6, 1, 1, -3]],
  howl: [[0, 1, -4, 4], [0, 2.8, 2, -3]],
  hoot: [[0, 1, 0, -1], [0.7, 1.8, 0, -2]],
  grunt: [[0, 0.8, 1, -2], [0.3, 2, -2, -4]],
  ribbit: [[0, 0.8, 0, 1], [0.12, 1.2, -4, 3]],
  horn: [[0, 1.8, 0, 0], [0.25, 2.2, -5, 0]],
  trumpet: [[0, 0.7, -4, 3], [0.02, 2.6, 2, -1]],
  snap: [[0, 0.6, 3, -3], [0.1, 1.8, 0, -5]],
  kneel: [[0, 1.4, 5, -1], [0.05, 1.8, 0, -2]],
  // three
  bark3: [[0, 0.7, 0, -2], [0.35, 0.7, 0, -2], [0.35, 1.2, 2, -4]],
  quack: [[0, 0.9, 2, -1.5], [0.3, 0.8, 0, -1.5], [0.3, 0.8, -2, -2]],
  chirp: [[0, 0.6, 0, 3], [0.2, 0.6, 3, 3], [0.2, 1.1, 7, -2]],
  bounce: [[0, 0.7, 4, 1], [0.2, 0.6, 0, 1], [0.2, 1, 5, 1]],
  steps: [[0, 0.7, 0, 0], [0.12, 0.7, 5, 0], [0.12, 1.4, -4, 0]],
  query: [[0, 0.7, 0, 0], [0.12, 0.7, -3, 0], [0.12, 1.2, 4, 2]],
  caw: [[0, 1, 1, -2], [0.45, 1, 0, -2], [0.45, 1.3, -1, -3]],
  bubble: [[0, 0.7, -2, 3], [0.1, 0.7, 1, 3], [0.1, 1, 4, 3]],
  drum: [[0, 0.8, 0, -1], [0.5, 0.6, 0, -1], [0.1, 1.4, -3, -2]],
  sigh: [[0, 1.3, 4, -1], [0, 1.2, 1, -1], [0, 1.6, -2, -3]],
  // four
  trill: [[0, 0.55, 0, 0], [0.15, 0.55, 3, 0], [0.15, 0.55, 0, 0], [0.15, 1, 3, -2]],
  laugh: [[0, 0.6, 3, -2], [0.25, 0.6, 1, -2], [0.25, 0.6, 0, -2], [0.25, 1.2, -2, -4]],
  bleat: [[0, 0.7, 0, 0], [0.06, 0.55, 0.5, 0], [0.06, 0.55, 0, 0], [0.06, 1, -1, -2]],
  rattle: [[0, 0.5, 0, 0], [0.1, 0.5, 0, 0], [0.1, 0.5, 0, 0], [0.1, 1, 1, -2]],
  gallop: [[0, 0.5, 0, -1], [0.12, 0.8, 2, -1], [0.5, 0.5, 0, -1], [0.12, 1, 2, -2]],
} as const satisfies Readonly<Record<string, readonly Note[]>>;
export type MotifName = keyof typeof MOTIFS;

/** A kind of throat: which recordings can be its voice, which melodies it sings, and what its mouth does to them. */
export interface Throat {
  readonly voices: readonly ClipName[];
  readonly motifs: readonly MotifName[];
  /** higher or lower than the size alone would say (a cricket is above a mouse) */
  readonly pitch: number;
  /** longer or shorter notes than the size alone would say */
  readonly length: number;
  /** the bell filter of its mouth, for a body of 1 m */
  readonly formant: readonly [hz: number, q: number, db: number];
  /** added to how fierce its numbers make it (-1..1) */
  readonly fierce: number;
  /** what lies under a giant of this kind; null for one that is low and clean enough by itself */
  readonly under: ClipName | null;
  /** every note swells instead of starting on its peak (a horn, not a bark) */
  readonly swells?: boolean;
}

const t = (voices: readonly ClipName[], motifs: readonly MotifName[], pitch: number, length: number, formant: readonly [number, number, number], fierce: number, under: ClipName | null): Throat => ({ voices, motifs, pitch, length, formant, fierce, under });

export const THROATS = {
  cute: t(['mew', 'aw', 'peep', 'chime'], ['rise', 'chirp', 'bounce', 'fall'], 1.12, 1, [1300, 2, 5], -0.25, 'moan'),
  hound: t(['bark', 'yap', 'snarl'], ['bark', 'bark3', 'howl'], 1.05, 1, [900, 2, 6], 0, 'bellow'),
  sheep: t(['mew', 'peep', 'aw'], ['bleat'], 0.95, 0.9, [1000, 4, 9], -0.2, 'moan'),
  weasel: t(['yelp', 'aw', 'tweet'], ['laugh', 'rattle', 'fall'], 1.45, 0.9, [1700, 3, 6], 0, 'moan'),
  bear: t(['snarl', 'growl', 'huff', 'croak'], ['grunt', 'roar', 'snap'], 0.75, 1.1, [550, 2, 6], 0.1, 'bellow'),
  beast: t(['growl', 'snarl', 'giant', 'huff'], ['roar', 'snap', 'grunt'], 0.9, 1.1, [700, 2, 5], 0.08, 'bellow'),
  boar: t(['huff', 'hup', 'croak'], ['drum', 'grunt', 'gallop'], 0.75, 0.9, [600, 3, 8], 0.05, 'moan'),
  elephant: t(['ooh', 'whoop'], ['trumpet'], 0.95, 1.15, [1250, 3, 10], -0.05, 'moan'),
  bird: t(['tweet', 'yelp', 'peep'], ['chirp', 'trill', 'bounce'], 1.55, 0.85, [2300, 2, 5], -0.1, 'whoop'),
  raptor: t(['screech', 'scream', 'tweet'], ['screech', 'snap', 'caw'], 1.25, 1.05, [2000, 2, 6], 0.1, 'roar'),
  crow: t(['caw', 'sneer', 'hup'], ['caw', 'bark'], 1.25, 1, [1400, 3, 9], 0.08, 'growl'),
  owl: t(['ooh', 'wow', 'shade'], ['hoot'], 0.8, 1.1, [480, 2, 8], -0.1, 'moan'),
  duck: t(['yap', 'slurp', 'aw'], ['quack'], 1, 1, [1250, 5, 12], -0.1, 'moan'),
  insect: t(['chirr', 'rasp', 'nip', 'chitter'], ['rattle', 'trill', 'gallop'], 2.6, 0.8, [3800, 2, 5], 0, 'sneer'),
  grub: t(['blub', 'slurp', 'gulp', 'nip'], ['bubble', 'ribbit', 'fall'], 1.4, 0.85, [1500, 2, 5], -0.15, 'croak'),
  shell: t(['nip', 'hiss', 'grind', 'chirr'], ['rattle', 'snap', 'drum'], 1.5, 0.9, [1800, 3, 6], 0.05, 'grind'),
  reptile: t(['hiss', 'drake', 'snarl', 'growl'], ['snap', 'screech', 'grunt'], 0.85, 1.05, [900, 2, 6], 0.1, 'bellow'),
  dragon: t(['roar', 'bellow', 'drake', 'growl'], ['roar', 'snap', 'grunt', 'howl'], 0.7, 1.2, [650, 1.5, 5], 0.15, 'raid'),
  serpent: t(['hiss', 'roar', 'sigh', 'bellow'], ['screech', 'yawn', 'snap'], 0.8, 1.25, [1200, 2, 6], 0.12, 'bellow'),
  snapper: t(['slurp', 'croak', 'sneer'], ['ribbit', 'laugh', 'snap'], 1, 1, [800, 3, 8], 0.1, 'bellow'),
  frog: t(['croak', 'slurp', 'blub'], ['ribbit', 'drum'], 0.6, 1, [700, 4, 10], -0.1, 'moan'),
  turtle: t(['troll', 'moan', 'grumble', 'wow'], ['yawn', 'swell', 'horn'], 0.7, 1.25, [420, 2, 6], -0.1, 'moan'),
  fish: t(['bubbles', 'burble', 'gulp', 'zap'], ['bubble', 'query', 'trill'], 1.3, 0.95, [1600, 2, 5], -0.05, 'pulse'),
  shark: t(['sneer', 'growl', 'caw'], ['snap', 'laugh'], 1, 1.05, [800, 2, 7], 0.2, 'bellow'),
  seal: t(['yap', 'bark', 'hup'], ['bark3', 'bark'], 0.9, 1.05, [800, 3, 8], -0.1, 'moan'),
  jelly: t(['burble', 'whoop', 'yawn'], ['bubble', 'swell', 'sigh'], 1.1, 1.2, [1100, 2, 5], -0.05, 'pulse'),
  spirit: t(['shade', 'sigh', 'gasp', 'wow'], ['sigh', 'swell', 'howl', 'yawn'], 1, 1.3, [900, 3, 6], 0, 'deep'),
  imp: t(['gasp', 'yelp', 'peep', 'caw'], ['laugh', 'query', 'fall'], 1.15, 0.95, [1500, 3, 7], 0.05, 'dread'),
  demon: t(['sneer', 'caw', 'boulder', 'gasp'], ['snap', 'laugh', 'grunt'], 0.95, 1.15, [750, 3, 7], 0.2, 'raid'),
  machine: t(['whirr', 'zap', 'gears', 'arc'], ['steps', 'query', 'trill'], 1, 0.9, [1800, 4, 7], 0, 'mains'),
  knight: t(['clang', 'gears', 'grind'], ['horn', 'drum', 'steps'], 0.95, 1.05, [1000, 4, 8], 0.08, 'mains'),
  stone: t(['troll', 'boulder', 'giant', 'dent'], ['grunt', 'drum', 'horn'], 0.8, 1.15, [380, 2, 7], 0.05, 'moan'),
  plant: t(['peep', 'croak', 'wow'], ['swell', 'rise', 'grunt'], 1, 1.05, [800, 2, 5], -0.08, 'moan'),
  mystic: t(['whoop', 'ooh', 'yawn', 'dizzy'], ['query', 'swell', 'kneel', 'sigh'], 1.05, 1.15, [1000, 4, 6], -0.05, 'pulse'),
  cosmic: t(['sparkle', 'yawn', 'whoop', 'chime'], ['kneel', 'query', 'sigh'], 1.15, 1.2, [1400, 4, 5], -0.08, 'deep'),
  fairy: t(['chime', 'sparkle', 'twinkle', 'aw'], ['chirp', 'bounce', 'trill'], 1.3, 0.95, [2200, 2, 5], -0.25, 'pulse'),
  // the lighthouse snails: a round pip that grows into a horn in the fog
  foghorn: { ...t(['hum', 'ooh'], ['beacon'], 0.4, 1.15, [420, 1.5, 7], -0.45, null), swells: true },
  // a marmot that is a kettle: it does not start, it comes to the boil
  kettle: { ...t(['kettle'], ['breath'], 1, 1, [1700, 1, 3], -0.3, null), swells: true },
  fighter: t(['hup', 'oof', 'hum', 'yap'], ['bark', 'grunt', 'drum', 'gallop'], 0.9, 0.95, [750, 2, 7], 0.12, 'boulder'),
} as const satisfies Readonly<Record<string, Throat>>;
export type ThroatName = keyof typeof THROATS;

/**
 * The second voice over the first, from the type: `grit` roughens a fierce one, `tint` is only heard behind a gentle one.
 */
export const TYPE_COLOUR: Readonly<Record<TypeName, { readonly grit: ClipName; readonly tint: ClipName; readonly fierce: number }>> = {
  Normal: { grit: 'snarl', tint: 'mew', fierce: -0.05 },
  Fire: { grit: 'growl', tint: 'embers', fierce: 0.06 },
  Water: { grit: 'burble', tint: 'bubbles', fierce: 0 },
  Grass: { grit: 'croak', tint: 'creak', fierce: -0.04 },
  Electric: { grit: 'zap', tint: 'fizz', fierce: 0.02 },
  Ice: { grit: 'glass', tint: 'frost', fierce: 0 },
  Fighting: { grit: 'hup', tint: 'oof', fierce: 0.08 },
  Poison: { grit: 'hiss', tint: 'drool', fierce: 0.06 },
  Ground: { grit: 'huff', tint: 'dust', fierce: 0.03 },
  Flying: { grit: 'screech', tint: 'feathers', fierce: 0 },
  Psychic: { grit: 'ooh', tint: 'dizzy', fierce: -0.04 },
  Bug: { grit: 'rasp', tint: 'nip', fierce: 0 },
  Rock: { grit: 'boulder', tint: 'gravel', fierce: 0.03 },
  Ghost: { grit: 'gasp', tint: 'haunt', fierce: 0.04 },
  Dragon: { grit: 'bellow', tint: 'drake', fierce: 0.1 },
  Dark: { grit: 'sneer', tint: 'dread', fierce: 0.1 },
  Steel: { grit: 'grind', tint: 'blade', fierce: 0.03 },
  Fairy: { grit: 'gasp', tint: 'twinkle', fierce: -0.15 },
  Cosmic: { grit: 'whoop', tint: 'yawn', fierce: -0.04 },
};

export interface CryOverride {
  readonly throat?: ThroatName;
  readonly voice?: ClipName;
  readonly motif?: MotifName;
  /** the second voice before the types' own */
  readonly colour?: ClipName;
  /** exactly these second voices and nothing of the types; an empty list for a voice with nothing behind it */
  readonly only?: readonly ClipName[];
  /** added to how fierce it is */
  readonly fierce?: number;
  /** its own notes are this many times as long as its size asks (not passed on to later stages) */
  readonly length?: number;
  /** its own voice is this many times as high as its size asks: a kettle whistles where a marmot would grumble (not passed on either) */
  readonly tune?: number;
}
const o = (throat: ThroatName, voice?: ClipName, motif?: MotifName, more: CryOverride = {}): CryOverride => ({ throat, ...(voice === undefined ? {} : { voice }), ...(motif === undefined ? {} : { motif }), ...more });

/**
 * What the row does not say: that Smellduck is a duck. An entry counts for the whole line that grows from it; a later
 * stage may add its own (the voice and the melody stay the line's). A creature without one gets the throat of its types.
 */
export const CRY_OVERRIDES: Readonly<Record<string, CryOverride>> = {
  bramblecub: o('bear', 'snarl', 'grunt'),
  cindercap: o('reptile', 'hup', 'grunt'),
  glimfin: o('fish', 'zap', 'bubble'),
  smellduck: o('duck', 'yap', 'quack'),
  budwing: o('dragon', 'wow', 'howl'),
  fennorange: o('hound', 'aw', 'bounce'),
  glimp: o('fairy', 'chime', 'chirp'),
  shiveruff: o('hound', 'whoop', 'howl'),
  auroracle: { fierce: -0.15, colour: 'twinkle' },
  pebblit: o('stone', 'gears', 'snap'),
  prismolith: { fierce: -0.2, colour: 'chime' },
  nettlewisp: o('spirit', 'peep', 'sigh'),
  ampmite: o('insect', 'chirr', 'trill'),
  gustuff: o('sheep', 'peep', 'bleat'),
  brookrawl: o('shell', 'hup', 'gallop', { colour: 'burble' }),
  zaptus: o('mystic', 'dizzy', 'query'),
  grubolt: o('shell', 'clang', 'snap'),
  embrock: o('reptile', 'gears', 'swell'),
  mudbub: o('frog', 'croak', 'ribbit'),
  mufflo: o('sheep', 'mew', 'bleat'),
  stormchick: o('raptor', 'screech', 'caw'),
  scalewisp: o('dragon', 'roar', 'screech'),
  tidalfang: o('serpent', 'shade', 'yawn'),
  glacifang: o('dragon', 'whoop', 'roar'),
  mossling: o('turtle', 'wow', 'kneel'),
  slushpup: o('seal', 'yap', 'bark'),
  frofloe: { throat: 'beast' },
  glowtent: o('jelly', 'drool', 'swell'),
  snapling: o('snapper', 'slurp', 'laugh'),
  seedrift: o('bird', 'yawn', 'bounce'),
  coldplate: o('knight', 'gears', 'drum'),
  wickling: o('spirit', 'gasp', 'swell'),
  dreambud: o('mystic', 'yawn', 'sigh'),
  shardling: o('knight', 'clang', 'horn'),
  murkrat: o('weasel', 'blub', 'rattle', { fierce: 0.15 }),
  pebfist: o('stone', 'boulder', 'grunt'),
  flampling: o('raptor', 'sparkle', 'rise'),
  resilian: o('insect', 'chitter', 'gallop'),
  resilithorn: { throat: 'plant', voice: 'croak', colour: 'chitter' },
  rimeidol: o('imp', 'sigh', 'query'),
  darkone: o('demon', 'snarl', 'snap'),
  darkyon: { fierce: -0.25, colour: 'dread' },
  aonred: { fierce: 0.1, colour: 'zap' },
  nerohat: o('spirit', 'gasp', 'hoot'),
  tidespine: o('reptile', 'growl', 'snap'),
  fibrostis: o('stone', 'huff', 'hoot'),
  alloylark: o('raptor', 'scream', 'trill'),
  hexroach: o('shell', 'bite', 'rattle', { fierce: 0.1 }),
  scraphog: o('boar', 'huff', 'drum'),
  coalette: o('reptile', 'snarl', 'bark3'),
  ripshell: o('turtle', 'troll', 'drum', { colour: 'clang' }),
  bloomsprite: o('fairy', 'sparkle', 'bounce'),
  umbrit: o('spirit', 'shade', 'fall'),
  acier: o('knight', 'grind', 'steps', { fierce: 0.1 }),
  miscarmen: o('mystic', 'whoop', 'kneel'),
  moflame: o('hound', 'roar', 'howl'),
  yahit: o('fighter', 'oof', 'gallop'),
  serpyre: o('serpent', 'roar', 'snap'),
  wraithtide: o('spirit', 'shade', 'sigh', { colour: 'burble' }),
  flowbot: o('machine', 'whirr', 'steps'),
  kygra: o('shark', 'shade', 'horn'),
  raidori: o('beast', 'growl', 'gallop', { colour: 'arc' }),
  malice: o('imp', 'peep', 'laugh'),
  hollowmane: o('demon', 'hup', 'laugh'),
  dustcub: o('bear', 'huff', 'gallop'),
  badlander: { fierce: 0.15, colour: 'sneer' },
  lawlander: { fierce: -0.2, colour: 'hup' },
  veilpup: o('hound', 'shade', 'howl'),
  castlemaw: o('bear', 'huff', 'laugh', { colour: 'clang', fierce: 0.1 }),
  cryptorb: o('machine', 'gears', 'query'),
  ultraze: { fierce: 0.2, colour: 'growl' },
  vysion: { fierce: -0.35, colour: 'arc' },
  puffinch: o('bird', 'tweet', 'chirp'),
  corvlet: o('crow', 'caw', 'caw'),
  ravenmourne: { fierce: 0.15 },
  augurvane: { throat: 'owl', fierce: -0.3 },
  sproutgrub: o('grub', 'blub', 'fall'),
  mantleaf: { throat: 'insect', fierce: 0.1 },
  snowlet: o('owl', 'ooh', 'hoot'),
  tuskling: o('elephant', 'whoop', 'trumpet'),
  scorpit: o('shell', 'hiss', 'rattle'),
  shalewing: o('raptor', 'scream', 'screech'),
  twinklit: o('cosmic', 'sparkle', 'kneel'),
  meteorb: o('stone', 'arc', 'horn'),
  gravelwisp: o('spirit', 'dizzy', 'yawn', { colour: 'dust' }),
  gnashfin: o('shark', 'slurp', 'snap'),
  kindlegrub: o('grub', 'gulp', 'rise'),
  pyremoth: { throat: 'insect' },
  joeyjab: o('fighter', 'hup', 'bark'),
  burrowyrm: o('dragon', 'croak', 'drum'),
  dondon: o('fighter', 'hup', 'drum', { colour: 'zap' }),
  blotkit: o('weasel', 'aw', 'fall'),
  // a bat that is an umbrella
  gampire: o('imp', 'gasp', 'trill', { colour: 'feathers' }),
  // two notes up, all three: a bubbling pip, the same one rounder, and at last a horn far out in the fog
  periwick: o('foghorn', 'hum', 'beacon', { only: ['bubbles'] }),
  glowhelk: { length: 1.15 },
  beaconch: { only: [], fierce: -0.3, length: 1.9 },
  // a pup asleep in a mug, one long yawn; grown up it is the kettle, and whistles when somebody comes
  marmug: o('cute', 'yawn', 'breath', { only: ['sigh'], fierce: -0.1, length: 1.35 }),
  marmettle: { throat: 'kettle', voice: 'kettle', only: ['lid'], fierce: -0.1, length: 1.3, tune: 2.9 },
  // legends
  titanox: o('beast', 'raid', 'snap', { fierce: 0.2 }),
  vespera: o('cosmic', 'dizzy', 'swell'),
  necrion: o('spirit', 'moan', 'kneel'),
  voltaura: o('cosmic', 'gasp', 'laugh', { colour: 'zap' }),
  voidraxis: o('serpent', 'troll', 'howl', { colour: 'whoop' }),
  sunjaw: o('beast', 'growl', 'laugh', { fierce: 0.1 }),
  raikitsune: o('hound', 'dizzy', 'howl', { colour: 'zap' }),
  bankaiser: o('knight', 'grind', 'grunt', { colour: 'gasp', fierce: 0.1 }),
  zenryu: o('dragon', 'drake', 'kneel'),
  hyoryu: o('dragon', 'bellow', 'sigh', { colour: 'frost', fierce: -0.15 }),
  astaroth: o('demon', 'boulder', 'horn', { colour: 'sneer' }),
  lumyth: o('cosmic', 'whoop', 'chirp', { colour: 'twinkle' }),
  noxmyth: o('demon', 'shade', 'kneel', { colour: 'deep' }),
  elemutt: o('hound', 'yap', 'rise'),
  kelvyre: o('hound', 'snarl', 'bark3', { colour: 'glass', fierce: 0.1 }),
};
